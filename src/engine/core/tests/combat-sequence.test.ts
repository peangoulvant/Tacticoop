import { describe, expect, it } from 'vitest';
import {
  aProjectile,
  identified,
  makeUnit,
  missionOf,
  openSea,
  rowRoute,
  sureHit,
} from '../../combat/tests/combat-fixture.model';
import { defaultConfig, type GameConfig } from '../../config/game.config';
import type { Unit } from '../../units/unit.model';
import { executeCommand } from '../execute-command.service';
import type { CommandResult, GameCommand, MissionState } from '../game.types';

/** Une unité hostile déjà activée ne réagit pas : la séquence se limite à l'activation et aux projectiles. */
function inactive(unit: Unit): Unit {
  return { ...unit, activation: 'activated' };
}

function mission(units: Unit[], patch: Partial<MissionState> = {}): MissionState {
  return { ...missionOf({ map: openSea(16, 9), units }), ...patch };
}

function run(state: MissionState, command: GameCommand, config: GameConfig = defaultConfig) {
  return executeCommand(state, command, config);
}

function accepted(result: CommandResult) {
  if (!result.ok || result.state.status !== 'in_progress') throw new Error('commande refusée');
  return { state: result.state, events: result.events };
}

const endActivation: GameCommand = { type: 'END_ACTIVATION', unitId: 'fremm' };

/** Missile hostile en vol de (0,4) vers la case (2,4), où se trouve la cible alliée. */
const hostileMissile = aProjectile({
  side: 'hostile',
  launcherId: 'gone',
  route: rowRoute(4, 0, 2),
  aimedHex: { col: 2, row: 4 },
});

const sweepCommand: GameCommand = { type: 'SWEEP', unitId: 'fremm' };

describe('progression après chaque action exécutée (G-06.6, AB-58)', () => {
  /** Une FREMM alliée dont c'est l'activation, une seconde à activer (le cycle ne se clôt pas), un ennemi inactif. */
  function start(patch: Partial<MissionState> = {}, fremm?: Unit): MissionState {
    const mine = fremm ?? makeUnit('fremm', 'friend', 'fremm', { col: 2, row: 4 });
    const other = makeUnit('b', 'friend', 'fremm', { col: 1, row: 8 });
    const h = inactive(makeUnit('h', 'hostile', 'frigate_da', { col: 14, row: 0 }));
    return mission([mine, other, h], patch);
  }
  const inFlight = (): Partial<MissionState> => ({
    projectiles: [aProjectile({ route: rowRoute(4, 0, 8) })],
  });

  it('un projectile lancé avance dès la progression de l’action de tir (AB-58)', () => {
    const h = inactive(makeUnit('h', 'hostile', 'frigate_da', { col: 9, row: 4 }));
    const fremm = makeUnit('fremm', 'friend', 'fremm', { col: 2, row: 4 });
    const other = makeUnit('b', 'friend', 'fremm', { col: 1, row: 8 });
    const base = mission([fremm, other, h], {
      friendContacts: [identified('C-1', { col: 9, row: 4 }, 'h')],
    });
    const fired = accepted(
      run(base, { type: 'FIRE', unitId: 'fremm', weapon: 'missile', target: { contactId: 'C-1' } }),
    );
    expect(fired.state.projectiles[0]!.position).toEqual({ col: 4, row: 4 });
    // La fin de l'activation ne le fait pas avancer de nouveau (AB-58).
    const done = accepted(run(fired.state, endActivation));
    expect(done.state.projectiles[0]!.position).toEqual({ col: 4, row: 4 });
  });

  it.each([
    [
      'un déplacement',
      { type: 'CHANGE_DESTINATION', unitId: 'fremm', destination: { col: 2, row: 6 } },
    ],
    ['un balayage', sweepCommand],
  ] as [string, GameCommand][])('%s fait progresser les projectiles en vol', (_name, command) => {
    const done = accepted(run(start(inFlight()), command));
    expect(done.state.projectiles[0]!.position).toEqual({ col: 2, row: 4 });
  });

  it('une réparation fait progresser les projectiles en vol', () => {
    const damaged = {
      ...makeUnit('fremm', 'friend', 'fremm', { col: 2, row: 4 }),
      disabledComponents: ['hull' as const],
    };
    const done = accepted(
      run(start(inFlight(), damaged), { type: 'REPAIR', unitId: 'fremm', component: 'hull' }),
    );
    expect(done.state.projectiles[0]!.position).toEqual({ col: 2, row: 4 });
  });

  it('une action refusée est sans effet : elle ne rend aucun état, donc rien ne progresse', () => {
    const refused = run(start(inFlight()), {
      type: 'FIRE',
      unitId: 'fremm',
      weapon: 'missile',
      target: { contactId: 'C-9' },
    });
    expect(refused).toMatchObject({ ok: false, error: { code: 'FIRE_REFUSED' } });
  });

  it('plusieurs actions d’une activation font progresser plusieurs fois', () => {
    const swept = accepted(run(start(inFlight()), sweepCommand)).state;
    const moved = accepted(
      run(swept, { type: 'CHANGE_DESTINATION', unitId: 'fremm', destination: { col: 2, row: 6 } }),
    ).state;
    expect(moved.projectiles[0]!.position).toEqual({ col: 4, row: 4 });
  });

  it('la fin d’une activation ne fait pas progresser, même sans réaction ennemie', () => {
    const done = accepted(run(start(inFlight()), endActivation));
    expect(done.state.projectiles[0]!.position).toEqual({ col: 0, row: 4 });
  });

  it('la fin anticipée avec une activation en cours ne progresse qu’à la clôture (AB-57, AB-58)', () => {
    const fremm = {
      ...makeUnit('fremm', 'friend', 'fremm', { col: 2, row: 7 }),
      activation: 'in_progress' as const,
      hasMoved: true,
    };
    const closed = accepted(run(start(inFlight(), fremm), { type: 'END_CYCLE_EARLY' }));
    // Une seule progression, celle de la clôture : pas de progression de fin d'activation.
    expect(closed.state.cycle).toBe(2);
    expect(closed.state.projectiles[0]!.position).toEqual({ col: 2, row: 4 });
  });

  it('la fin anticipée sans activation en cours fait quand même progresser à la clôture (AB-57)', () => {
    const closed = accepted(run(start(inFlight()), { type: 'END_CYCLE_EARLY' }));
    expect(closed.state.projectiles[0]!.position).toEqual({ col: 2, row: 4 });
  });

  it('les actions de la réaction ennemie font aussi progresser (mêmes règles pour les deux camps)', () => {
    const h = makeUnit('h', 'hostile', 'frigate_da', { col: 14, row: 0 });
    const fremm = makeUnit('fremm', 'friend', 'fremm', { col: 2, row: 4 });
    const other = makeUnit('b', 'friend', 'fremm', { col: 1, row: 8 });
    const base = mission([fremm, other, h], inFlight());
    const done = accepted(run(base, endActivation));
    // L'ennemi balaie, puis se déplace : deux actions, deux progressions de 2 cases.
    expect(done.state.projectiles[0]!.position.col).toBeGreaterThan(2);
  });
});

describe('unité détruite en cours d’activation (G-06.2.7, AB-58)', () => {
  /** Missile hostile à 2 cases de la FREMM : la progression qui suit son action le fait arriver. */
  const incoming = (): Partial<MissionState> => ({ projectiles: [hostileMissile] });

  it('son activation est achevée d’office : la réaction ennemie a lieu, la mission continue', () => {
    const fremm = { ...makeUnit('fremm', 'friend', 'fremm', { col: 2, row: 4 }), hp: 10 };
    const other = makeUnit('b', 'friend', 'fremm', { col: 1, row: 8 });
    const h = makeUnit('h', 'hostile', 'frigate_da', { col: 14, row: 0 });
    const { state, events } = accepted(
      run(mission([fremm, other, h], incoming()), sweepCommand, sureHit(40)),
    );
    expect(state.units.some((u) => u.id === 'fremm')).toBe(false);
    expect(events.map((e) => e.type)).toContain('PROJECTILE_IMPACT');
    // L'ennemi disponible a réagi, sans qu'il y ait eu de « Terminer l'activation ».
    expect(state.units.find((u) => u.id === 'h')!.activation).toBe('activated');
    expect(state.outcome).toBeNull();
    expect(state.cycle).toBe(1);
  });

  it('sans autre unité à activer, le cycle se clôt', () => {
    const fremm = { ...makeUnit('fremm', 'friend', 'fremm', { col: 2, row: 4 }), hp: 10 };
    const other = {
      ...makeUnit('b', 'friend', 'fremm', { col: 1, row: 8 }),
      activation: 'activated' as const,
    };
    const h = inactive(makeUnit('h', 'hostile', 'frigate_da', { col: 14, row: 0 }));
    const { state } = accepted(
      run(mission([fremm, other, h], incoming()), sweepCommand, sureHit(40)),
    );
    expect(state.cycle).toBe(2);
  });

  it('la dernière unité alliée détruite : défaite, sans réaction ennemie', () => {
    const fremm = { ...makeUnit('fremm', 'friend', 'fremm', { col: 2, row: 4 }), hp: 10 };
    const h = makeUnit('h', 'hostile', 'frigate_da', { col: 14, row: 0 });
    const { state, events } = accepted(
      run(mission([fremm, h], incoming()), sweepCommand, sureHit(40)),
    );
    expect(state.outcome).toBe('defeat');
    expect(state.units.find((u) => u.id === 'h')!.activation).toBe('available');
    expect(events.at(-1)).toEqual({ type: 'MISSION_LOST', cycle: 1, cause: 'all_units_destroyed' });
  });
});

describe('fin de mission : contrôle à la fin de l’activation (G-13.1, AB-58)', () => {
  /** Une action (balayage), dont la progression règle le sort du projectile, puis la fin d'activation. */
  function actThenEnd(start: MissionState, config = sureHit(40)) {
    const acted = accepted(run(start, sweepCommand, config));
    const ended = accepted(run(acted.state, endActivation, config));
    return { acted, ended };
  }

  it('lutte navale : la destruction du dernier ennemi n’interrompt pas l’activation, elle est déclarée à sa fin', () => {
    const fremm = makeUnit('fremm', 'friend', 'fremm', { col: 2, row: 7 });
    const last = {
      ...inactive(makeUnit('h', 'hostile', 'frigate_da', { col: 3, row: 4 })),
      hp: 10,
    };
    const start = mission([fremm, last], {
      projectiles: [
        aProjectile({
          position: { col: 1, row: 4 },
          aimedHex: { col: 3, row: 4 },
          route: rowRoute(4, 1, 3),
        }),
      ],
    });
    const { acted, ended } = actThenEnd(start);
    expect(acted.state.outcome).toBeNull();
    expect(acted.events.map((e) => e.type)).toContain('PROJECTILE_IMPACT');
    expect(ended.state.outcome).toBe('victory');
    expect(ended.state.outcomeCause).toBe('hostile_fleet_destroyed');
    expect(ended.state.cycle).toBe(1);
    expect(ended.events.map((e) => e.type)).toEqual(['MISSION_WON']);
  });

  it('l’unité peut encore agir après la destruction du dernier ennemi, avant la déclaration', () => {
    const fremm = makeUnit('fremm', 'friend', 'fremm', { col: 2, row: 7 });
    const last = {
      ...inactive(makeUnit('h', 'hostile', 'frigate_da', { col: 3, row: 4 })),
      hp: 10,
    };
    const base = mission([fremm, last], {
      projectiles: [
        aProjectile({
          position: { col: 1, row: 4 },
          aimedHex: { col: 3, row: 4 },
          route: rowRoute(4, 1, 3),
        }),
      ],
    });
    const moved = accepted(
      run(
        base,
        { type: 'CHANGE_DESTINATION', unitId: 'fremm', destination: { col: 2, row: 5 } },
        sureHit(40),
      ),
    );
    expect(moved.state.outcome).toBeNull();
    expect(run(moved.state, sweepCommand, sureHit(40)).ok).toBe(true);
  });

  it('les commandes sont refusées après la déclaration, et les projectiles en vol restent gelés (AB-02)', () => {
    const fremm = makeUnit('fremm', 'friend', 'fremm', { col: 2, row: 7 });
    const last = {
      ...inactive(makeUnit('h', 'hostile', 'frigate_da', { col: 3, row: 4 })),
      hp: 10,
    };
    const other = aProjectile({
      id: 'P-2',
      launchNumber: 2,
      position: { col: 0, row: 0 },
      route: rowRoute(0, 0, 8),
      aimedHex: { col: 8, row: 0 },
    });
    const start = mission([fremm, last], {
      projectiles: [
        aProjectile({
          position: { col: 1, row: 4 },
          aimedHex: { col: 3, row: 4 },
          route: rowRoute(4, 1, 3),
        }),
        other,
      ],
    });
    const { ended } = actThenEnd(start);
    expect(ended.state.outcome).toBe('victory');
    expect(ended.state.projectiles.map((p) => p.id)).toEqual(['P-2']);
    const frozen = ended.state.projectiles[0]!.position;
    const refused = run(ended.state, { type: 'END_CYCLE_EARLY' });
    expect(refused).toMatchObject({ ok: false, error: { code: 'MISSION_ENDED' } });
    expect(ended.state.projectiles[0]!.position).toEqual(frozen);
  });

  it('lutte navale : la destruction de la dernière unité alliée déclare la défaite', () => {
    const fremm = { ...makeUnit('fremm', 'friend', 'fremm', { col: 2, row: 4 }), hp: 10 };
    const h = inactive(makeUnit('h', 'hostile', 'frigate_da', { col: 12, row: 4 }));
    const { state, events } = accepted(
      run(mission([fremm, h], { projectiles: [hostileMissile] }), sweepCommand, sureHit(40)),
    );
    expect(state.outcome).toBe('defeat');
    expect(state.outcomeCause).toBe('all_units_destroyed');
    expect(state.units.map((u) => u.id)).toEqual(['h']);
    expect(events.at(-1)).toEqual({ type: 'MISSION_LOST', cycle: 1, cause: 'all_units_destroyed' });
  });

  it('escorte : la destruction du porte-avions déclare la défaite à la fin de l’activation', () => {
    const carrier = { ...makeUnit('carrier', 'friend', 'carrier', { col: 2, row: 4 }), hp: 10 };
    const escortShip = makeUnit('fremm', 'friend', 'fremm', { col: 2, row: 8 });
    const h = inactive(makeUnit('h', 'hostile', 'frigate_da', { col: 12, row: 0 }));
    const base = mission([carrier, escortShip, h], { projectiles: [hostileMissile] });
    const escort: MissionState = {
      ...base,
      setup: { ...base.setup, mission: 'escort' },
      goal: { col: 15, row: 4 },
      carrierNavigation: { mode: 'continue', waypoint: null, orderUsed: false },
    };
    const { ended } = actThenEnd(escort);
    expect(ended.state.outcome).toBe('defeat');
    expect(ended.state.outcomeCause).toBe('carrier_destroyed');
  });

  it('une mission qui continue n’est pas déclarée terminée', () => {
    const fremm = makeUnit('fremm', 'friend', 'fremm', { col: 2, row: 4 });
    const h = inactive(makeUnit('h', 'hostile', 'frigate_da', { col: 9, row: 8 }));
    const other = makeUnit('b', 'friend', 'fremm', { col: 1, row: 8 });
    const { state } = accepted(run(mission([fremm, h, other]), endActivation));
    expect(state.outcome).toBeNull();
    expect(state.outcomeCause).toBeNull();
  });
});
