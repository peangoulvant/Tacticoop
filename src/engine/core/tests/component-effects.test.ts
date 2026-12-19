import { describe, expect, it } from 'vitest';
import { identified, makeUnit, missionOf, openSea } from '../../combat/tests/combat-fixture.model';
import { COMPONENT_KINDS, defaultConfig, type ComponentKind } from '../../config/game.config';
import { observeFriend } from '../../detection/observation.service';
import { resolveWatch } from '../../detection/watch-sensor.service';
import { specialActionBlocker } from '../../missions/activation.service';
import type { Unit } from '../../units/unit.model';
import { executeCommand } from '../execute-command.service';
import type { CommandResult, GameCommand, MissionState } from '../game.types';

/*
 * Effets des composants hors service (AB-54) : arbre de transmission = aucun déplacement, capteurs =
 * ni veille ni balayage, système d'armements = aucun tir. Un refus ne consomme rien.
 */

/** Mission en mer ouverte : la FREMM `a` (avec ses pannes) en (3,4), un navire hostile en (6,4). */
function mission(down: ComponentKind[] = []): MissionState {
  const base = missionOf({
    map: openSea(16, 9),
    units: [
      { ...makeUnit('a', 'friend', 'fremm', { col: 3, row: 4 }), disabledComponents: down },
      makeUnit('hostile-1', 'hostile', 'frigate_da', { col: 6, row: 4 }),
    ],
  });
  return {
    ...base,
    friendContacts: [identified('C-1', { col: 6, row: 4 }, 'hostile-1')],
    nextContactNumber: 2,
  };
}

const move: GameCommand = {
  type: 'CHANGE_DESTINATION',
  unitId: 'a',
  destination: { col: 4, row: 4 },
};
const sweepCommand: GameCommand = { type: 'SWEEP', unitId: 'a' };
const fireMissile: GameCommand = {
  type: 'FIRE',
  unitId: 'a',
  weapon: 'missile',
  target: { contactId: 'C-1' },
};
const fireTorpedo: GameCommand = { ...fireMissile, weapon: 'torpedo' };

function run(state: MissionState, command: GameCommand): CommandResult {
  return executeCommand(state, command, defaultConfig);
}

/** Code d'erreur du refus, en vérifiant au passage que la commande est bien refusée. */
function refusalCode(state: MissionState, command: GameCommand): string {
  const result = run(state, command);
  if (result.ok) throw new Error('commande acceptée');
  return result.error.code;
}

describe('arbre de transmission hors service : aucun déplacement', () => {
  it('refuse le déplacement avec son motif, sans rien consommer', () => {
    const state = mission(['propeller-shaft']);
    expect(refusalCode(state, move)).toBe('PROPELLER_SHAFT_DISABLED');
    const unit = state.units[0] as Unit;
    expect(unit.hasMoved).toBe(false);
    expect(unit.activation).toBe('available');
  });

  it('laisse l’unité balayer, tirer et terminer son activation', () => {
    const state = mission(['propeller-shaft']);
    expect(run(state, sweepCommand).ok).toBe(true);
    expect(run(state, fireMissile).ok).toBe(true);
    expect(run(state, { type: 'END_ACTIVATION', unitId: 'a' }).ok).toBe(true);
  });

  it('accepte le déplacement quand les trois autres composants sont hors service', () => {
    expect(run(mission(['sensors', 'weapon-system', 'hull']), move).ok).toBe(true);
  });
});

describe('capteurs hors service : ni balayage ni veille', () => {
  it('refuse le balayage avec son motif, sans rien consommer', () => {
    const state = mission(['sensors']);
    expect(refusalCode(state, sweepCommand)).toBe('SENSORS_DISABLED');
    expect((state.units[0] as Unit).lastSpecialActionCycle).toEqual({});
  });

  it('laisse l’unité se déplacer et tirer sur un contact connu', () => {
    const state = mission(['sensors']);
    expect(run(state, move).ok).toBe(true);
    expect(run(state, fireMissile).ok).toBe(true);
  });

  it('la veille ne compte plus l’unité comme détecteur, mais elle reste détectable', () => {
    const sure = {
      ...defaultConfig,
      ships: {
        ...defaultConfig.ships,
        fremm: {
          ...defaultConfig.ships.fremm,
          detection: { ...defaultConfig.ships.fremm.detection!, watchProbability: 1 },
        },
        frigate_da: {
          ...defaultConfig.ships.frigate_da,
          detection: { ...defaultConfig.ships.frigate_da.detection!, watchProbability: 1 },
        },
      },
    };
    const healthy = resolveWatch({ ...mission(), friendContacts: [] }, sure).state;
    expect(healthy.friendContacts).toHaveLength(1);
    expect(healthy.hostileContacts).toHaveLength(1);
    const blind = resolveWatch({ ...mission(['sensors']), friendContacts: [] }, sure).state;
    expect(blind.friendContacts).toHaveLength(0);
    expect(blind.hostileContacts).toHaveLength(1);
  });
});

describe('système d’armements hors service : aucun tir', () => {
  it.each([fireMissile, fireTorpedo])('refuse le tir (%o), stock et action intacts', (command) => {
    const state = mission(['weapon-system']);
    expect(refusalCode(state, command)).toBe('WEAPON_SYSTEM_DISABLED');
    const unit = state.units[0] as Unit;
    expect(unit.missiles).toBe(defaultConfig.ships.fremm.missiles);
    expect(unit.lastSpecialActionCycle).toEqual({});
    expect(state.projectiles).toEqual([]);
  });

  it('laisse l’unité se déplacer et balayer', () => {
    const state = mission(['weapon-system']);
    expect(run(state, move).ok).toBe(true);
    expect(run(state, sweepCommand).ok).toBe(true);
  });
});

describe('ordre des motifs', () => {
  const blocker = (unit: Unit, kind: Parameters<typeof specialActionBlocker>[2], cycle = 1) =>
    specialActionBlocker([unit], unit, kind, cycle, defaultConfig);
  const fremm = makeUnit('a', 'friend', 'fremm', { col: 3, row: 4 });

  it('la panne passe après l’unité, l’action utilisée et la récupération', () => {
    const down = [...COMPONENT_KINDS];
    expect(blocker({ ...fremm, disabledComponents: down, activation: 'activated' }, 'sweep')).toBe(
      'ALREADY_ACTIVATED',
    );
    const swept = { ...fremm, disabledComponents: down, lastSpecialActionCycle: { sweep: 1 } };
    // Même cycle : le créneau de détection est pris ; cycle suivant : le balayage récupère.
    expect(blocker(swept, 'sweep')).toBe('SPECIAL_ACTION_USED');
    expect(blocker(swept, 'sweep', 2)).toBe('ON_COOLDOWN');
  });

  it('la panne se dit avant le stock vide', () => {
    const empty = { ...fremm, missiles: 0, disabledComponents: ['weapon-system' as const] };
    expect(blocker(empty, 'fire_missile')).toBe('WEAPON_SYSTEM_DISABLED');
    expect(blocker({ ...empty, disabledComponents: [] }, 'fire_missile')).toBe('NO_AMMO');
  });

  it('un composant sans rapport ne bloque rien', () => {
    const hull = { ...fremm, disabledComponents: ['hull' as const] };
    expect(blocker(hull, 'sweep')).toBeNull();
    expect(blocker(hull, 'fire_missile')).toBeNull();
  });
});

describe('la projection du joueur', () => {
  it('garde l’état des composants de ses unités', () => {
    const units = observeFriend(mission(['sensors', 'hull']), defaultConfig).units;
    expect(units[0]?.disabledComponents).toEqual(['sensors', 'hull']);
  });
});
