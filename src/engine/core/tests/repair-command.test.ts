import { describe, expect, it } from 'vitest';
import { makeUnit, missionOf, openSea } from '../../combat/tests/combat-fixture.model';
import { defaultConfig, type ComponentKind, type GameConfig } from '../../config/game.config';
import { cooldownRemaining } from '../../units/special-action.service';
import type { Unit } from '../../units/unit.model';
import { executeCommand } from '../execute-command.service';
import type { CommandResult, GameCommand, MissionState } from '../game.types';
import { repair } from '../unit-commands.service';

/*
 * « Réparer » (AB-54) : une action spéciale qui remet en service, à coup sûr, un composant choisi
 * hors service, avec un délai de récupération d'un cycle. Elle ne rend jamais de PV. Un refus ne
 * consomme rien.
 */

/** Mission en mer ouverte : la FREMM alliée `a` avec ces pannes, 40 PV perdus, et un navire hostile. */
function mission(down: ComponentKind[] = ['sensors', 'hull'], cycle = 1): MissionState {
  const fremm = makeUnit('a', 'friend', 'fremm', { col: 3, row: 4 });
  return missionOf({
    map: openSea(16, 9),
    cycle,
    units: [
      { ...fremm, hp: 70, disabledComponents: down },
      makeUnit('b', 'friend', 'frigate_da', { col: 3, row: 7 }),
      makeUnit('hostile-1', 'hostile', 'frigate_da', { col: 9, row: 4 }),
    ],
  });
}

const repairSensors: GameCommand = { type: 'REPAIR', unitId: 'a', component: 'sensors' };

function run(state: MissionState, command: GameCommand, config = defaultConfig): CommandResult {
  return executeCommand(state, command, config);
}

function accepted(state: MissionState, command: GameCommand, config = defaultConfig) {
  const result = run(state, command, config);
  if (!result.ok || result.state.status !== 'in_progress') throw new Error('commande refusée');
  return { state: result.state, events: result.events };
}

function refusalCode(state: MissionState, command: GameCommand): string {
  const result = run(state, command);
  if (result.ok) throw new Error('commande acceptée');
  return result.error.code;
}

function unitOf(state: MissionState, id = 'a'): Unit {
  return state.units.find((u) => u.id === id)!;
}

describe('réparation acceptée', () => {
  it('remet en service le seul composant choisi, sans rendre de PV', () => {
    const { state } = accepted(mission(), repairSensors);
    expect(unitOf(state).disabledComponents).toEqual(['hull']);
    expect(unitOf(state).hp).toBe(70);
  });

  it('consomme le créneau tactique, engage l’activation et lance la récupération', () => {
    const { state } = accepted(mission(), repairSensors);
    expect(unitOf(state)).toMatchObject({
      activation: 'in_progress',
      lastSpecialActionCycle: { repair: 1 },
    });
    expect(cooldownRemaining(unitOf(state), 'repair', 2, defaultConfig)).toBe(1);
    expect(cooldownRemaining(unitOf(state), 'repair', 3, defaultConfig)).toBe(0);
  });

  it('annonce la réparation d’une unité alliée au journal', () => {
    const { events } = accepted(mission(), repairSensors);
    expect(events).toEqual([
      {
        type: 'COMPONENT_REPAIRED',
        cycle: 1,
        unitId: 'a',
        shipClass: 'fremm',
        component: 'sensors',
      },
    ]);
  });

  it('peut réparer n’importe quel composant, même quand l’unité ne peut plus tirer ni balayer', () => {
    for (const component of ['propeller-shaft', 'sensors', 'weapon-system', 'hull'] as const) {
      const down: ComponentKind[] = ['propeller-shaft', 'sensors', 'weapon-system', 'hull'];
      const { state } = accepted(mission(down), { type: 'REPAIR', unitId: 'a', component });
      expect(unitOf(state).disabledComponents).toEqual(down.filter((c) => c !== component));
    }
  });

  it('rend le déplacement à l’unité dans la même activation', () => {
    const stuck = mission(['propeller-shaft']);
    const move: GameCommand = {
      type: 'CHANGE_DESTINATION',
      unitId: 'a',
      destination: { col: 4, row: 4 },
    };
    expect(refusalCode(stuck, move)).toBe('PROPELLER_SHAFT_DISABLED');
    const { state } = accepted(stuck, {
      type: 'REPAIR',
      unitId: 'a',
      component: 'propeller-shaft',
    });
    expect(run(state, move).ok).toBe(true);
  });
});

describe('réparation de l’IA', () => {
  it('s’exécute comme pour le joueur, mais sans événement au journal (AB-41)', () => {
    const base = mission();
    const hostile = unitOf(base, 'hostile-1');
    const damaged: MissionState = {
      ...base,
      units: base.units.map((u) =>
        u === hostile ? { ...u, disabledComponents: ['hull' as const] } : u,
      ),
    };
    const result = repair(
      damaged,
      { unitId: 'hostile-1', component: 'hull' },
      defaultConfig,
      'hostile',
    );
    if (!result.ok || result.state.status !== 'in_progress') throw new Error('refusée');
    expect(unitOf(result.state, 'hostile-1').disabledComponents).toEqual([]);
    expect(result.events).toEqual([]);
  });

  it('le joueur ne peut pas réparer une unité hostile : elle lui est inconnue', () => {
    expect(refusalCode(mission(), { type: 'REPAIR', unitId: 'hostile-1', component: 'hull' })).toBe(
      'UNIT_NOT_FOUND',
    );
  });
});

describe('réparation refusée, sans rien consommer', () => {
  it('un composant en service : rien à réparer', () => {
    const state = mission(['hull']);
    expect(refusalCode(state, repairSensors)).toBe('COMPONENT_NOT_DISABLED');
    expect(unitOf(state).lastSpecialActionCycle).toEqual({});
  });

  it('une unité intacte : aucun composant hors service', () => {
    expect(refusalCode(mission([]), repairSensors)).toBe('NOTHING_TO_REPAIR');
  });

  it('une seule action spéciale par activation', () => {
    const { state } = accepted(mission(), repairSensors);
    expect(refusalCode(state, { type: 'REPAIR', unitId: 'a', component: 'hull' })).toBe(
      'SPECIAL_ACTION_USED',
    );
  });

  it('la récupération d’un cycle : indisponible au cycle suivant, de nouveau possible ensuite', () => {
    const { state } = accepted(mission(), repairSensors);
    const reopen = (cycle: number): MissionState => ({
      ...state,
      cycle,
      units: state.units.map((u) => ({ ...u, activation: 'available' })),
    });
    const hull: GameCommand = { type: 'REPAIR', unitId: 'a', component: 'hull' };
    expect(refusalCode(reopen(2), hull)).toBe('ON_COOLDOWN');
    expect(run(reopen(3), hull).ok).toBe(true);
  });

  it('le délai de récupération est paramétrable', () => {
    const instant: GameConfig = {
      ...defaultConfig,
      specialActions: { ...defaultConfig.specialActions, repair: { cooldownCycles: 0 } },
    };
    const { state } = accepted(mission(), repairSensors, instant);
    const next: MissionState = {
      ...state,
      cycle: 2,
      units: state.units.map((u) => ({ ...u, activation: 'available' })),
    };
    expect(run(next, { type: 'REPAIR', unitId: 'a', component: 'hull' }, instant).ok).toBe(true);
  });

  it('une autre unité en cours d’activation, ou une mission terminée', () => {
    const base = mission();
    const busy: MissionState = {
      ...base,
      units: base.units.map((u) => (u.id === 'b' ? { ...u, activation: 'in_progress' } : u)),
    };
    expect(refusalCode(busy, repairSensors)).toBe('ACTIVATION_IN_PROGRESS');
    expect(refusalCode({ ...base, outcome: 'defeat' }, repairSensors)).toBe('MISSION_ENDED');
  });

  it('le porte-avions n’a aucune action', () => {
    const base = mission();
    const withCarrier: MissionState = {
      ...base,
      units: [
        ...base.units,
        {
          ...makeUnit('carrier', 'friend', 'carrier', { col: 0, row: 0 }),
          disabledComponents: ['hull'],
        },
      ],
    };
    expect(refusalCode(withCarrier, { type: 'REPAIR', unitId: 'carrier', component: 'hull' })).toBe(
      'UNIT_NOT_ACTIVABLE',
    );
  });
});

describe('créneaux : la réparation et les autres actions (AB-58)', () => {
  const sweepCommand: GameCommand = { type: 'SWEEP', unitId: 'a' };
  const moveCommand: GameCommand = {
    type: 'CHANGE_DESTINATION',
    unitId: 'a',
    destination: { col: 4, row: 4 },
  };

  it('une réparation puis un balayage dans la même activation : créneaux distincts', () => {
    const repaired = accepted(mission(['hull']), { ...repairSensors, component: 'hull' }).state;
    expect(run(repaired, sweepCommand).ok).toBe(true);
  });

  it('un balayage puis une réparation dans la même activation', () => {
    const swept = accepted(mission(['hull']), sweepCommand).state;
    expect(run(swept, { ...repairSensors, component: 'hull' }).ok).toBe(true);
  });

  it('une réparation puis un déplacement, et inversement : ordre libre', () => {
    const repairedFirst = accepted(mission(['hull']), { ...repairSensors, component: 'hull' });
    expect(run(repairedFirst.state, moveCommand).ok).toBe(true);
    const movedFirst = accepted(mission(['hull']), moveCommand);
    expect(run(movedFirst.state, { ...repairSensors, component: 'hull' }).ok).toBe(true);
  });

  it('la réparation de l’arbre de transmission rend le déplacement de nouveau possible', () => {
    const state = mission(['propeller-shaft']);
    expect(refusalCode(state, moveCommand)).toBe('PROPELLER_SHAFT_DISABLED');
    const repaired = accepted(state, { ...repairSensors, component: 'propeller-shaft' }).state;
    expect(run(repaired, moveCommand).ok).toBe(true);
  });

  it('la réparation des capteurs rend le balayage de nouveau possible', () => {
    const state = mission(['sensors']);
    expect(refusalCode(state, sweepCommand)).toBe('SENSORS_DISABLED');
    expect(run(accepted(state, repairSensors).state, sweepCommand).ok).toBe(true);
  });

  it('le déplacement, le balayage et la réparation : trois actions dans une activation', () => {
    const swept = accepted(mission(['hull']), sweepCommand).state;
    const moved = accepted(swept, moveCommand).state;
    const repaired = run(moved, { ...repairSensors, component: 'hull' });
    expect(repaired.ok).toBe(true);
  });

  it('un refus ne prend aucun créneau : un tir refusé laisse la réparation possible', () => {
    const state = mission(['hull']);
    const noTarget: GameCommand = {
      type: 'FIRE',
      unitId: 'a',
      weapon: 'missile',
      target: { contactId: 'C-9' },
    };
    expect(run(state, noTarget).ok).toBe(false);
    expect(run(state, { ...repairSensors, component: 'hull' }).ok).toBe(true);
  });
});
