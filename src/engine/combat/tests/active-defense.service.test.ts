import { describe, expect, it } from 'vitest';
import { defaultConfig, type GameConfig } from '../../config/game.config';
import type { MissionState } from '../../core/game.types';
import { progressProjectiles } from '../projectile-progress.service';
import type { Projectile } from '../projectile.types';
import {
  aProjectile,
  makeUnit,
  missionOf,
  openSea,
  rowRoute,
  sureHit,
} from './combat-fixture.model';

type Unit = ReturnType<typeof makeUnit>;

/** Configuration d'essai : la défense active prend ces valeurs ; la touche reste sûre. */
function withDefense(patch: Partial<GameConfig['combat']['activeDefense']>): GameConfig {
  const hit = sureHit(40);
  return {
    ...hit,
    combat: {
      ...hit.combat,
      activeDefense: { ...defaultConfig.combat.activeDefense, ...patch },
    },
  };
}

const intercepts = withDefense({ interceptionProbability: 1 });
const fails = withDefense({ interceptionProbability: 0 });

/** Bâtiment avec ses munitions de défense (`makeUnit` n'en donne pas). */
function ship(
  id: string,
  side: Unit['side'],
  col: number,
  patch: Partial<Unit> = {},
  row = 4,
): Unit {
  return { ...makeUnit(id, side, 'frigate_da', { col, row }), defenseAmmo: 6, ...patch };
}

/** Mission en mer ouverte au cycle `cycle`. */
function mission(units: Unit[], projectiles: Projectile[], cycle = 1): MissionState {
  return { ...missionOf({ map: openSea(16, 9), units, cycle }), projectiles, nextLaunchNumber: 10 };
}

/** Missile hostile lancé de (12, 4) vers (4, 4) : il passe à 2 hexagones d'une frégate en (8, 4). */
function hostileMissile(patch: Partial<Projectile> = {}): Projectile {
  return aProjectile({
    side: 'hostile',
    position: { col: 12, row: 4 },
    aimedHex: { col: 4, row: 4 },
    route: rowRoute(4, 12, 4),
    ...patch,
  });
}

function unitOf(state: MissionState, id: string): Unit {
  return state.units.find((u) => u.id === id)!;
}

function eventTypes(events: ReturnType<typeof progressProjectiles>['events']) {
  return events.map((e) => e.type);
}

describe('défense active automatique (G-09 §5, AB-59)', () => {
  it('détruit le missile quand l’interception réussit, consomme une munition et l’annonce', () => {
    const start = mission(
      [ship('def', 'friend', 8)],
      [hostileMissile({ position: { col: 11, row: 4 }, route: rowRoute(4, 11, 4) })],
    );
    const { state, events } = progressProjectiles(start, intercepts);
    expect(state.projectiles).toEqual([]);
    expect(unitOf(state, 'def').defenseAmmo).toBe(5);
    expect(events.filter((e) => e.type === 'INTERCEPTION_ATTEMPTED')).toEqual([
      {
        type: 'INTERCEPTION_ATTEMPTED',
        cycle: 1,
        unitId: 'def',
        shipClass: 'frigate_da',
        projectileId: 'P-1',
        intercepted: true,
      },
    ]);
    expect(eventTypes(events)).not.toContain('PROJECTILE_IMPACT');
  });

  it('laisse le missile poursuivre quand la tentative échoue, mais consomme la munition', () => {
    const start = mission([ship('def', 'friend', 8)], [hostileMissile()]);
    const { state, events } = progressProjectiles(start, fails);
    expect(state.projectiles).toHaveLength(1);
    expect(unitOf(state, 'def').defenseAmmo).toBe(5);
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'INTERCEPTION_ATTEMPTED', intercepted: false }),
    );
  });

  it('ne tente qu’une fois chaque missile par cycle, puis de nouveau au cycle suivant (G-09.9.11)', () => {
    const start = mission(
      [ship('def', 'friend', 8)],
      [hostileMissile({ route: rowRoute(4, 12, 0) })],
    );
    const first = progressProjectiles(start, fails).state;
    const sameCycle = progressProjectiles(first, fails).state;
    expect(unitOf(sameCycle, 'def').defenseAmmo).toBe(5);
    const nextCycle = progressProjectiles({ ...sameCycle, cycle: 2 }, fails).state;
    expect(unitOf(nextCycle, 'def').defenseAmmo).toBe(4);
    expect(unitOf(nextCycle, 'def').defenseAttempts).toEqual({ cycle: 2, projectileIds: ['P-1'] });
  });

  it('respecte le plafond d’engagements du bâtiment par cycle (G-09.9.10)', () => {
    const missiles = [
      hostileMissile({ id: 'P-1', launchNumber: 1 }),
      hostileMissile({
        id: 'P-2',
        launchNumber: 2,
        position: { col: 12, row: 3 },
        route: rowRoute(3, 12, 4),
      }),
    ];
    const start = mission([ship('def', 'friend', 8)], missiles);
    const capped = progressProjectiles(
      start,
      withDefense({ interceptionProbability: 0, maxEngagementsPerCycle: 1 }),
    );
    expect(unitOf(capped.state, 'def').defenseAmmo).toBe(5);
    const open = progressProjectiles(
      start,
      withDefense({ interceptionProbability: 0, maxEngagementsPerCycle: 2 }),
    );
    expect(unitOf(open.state, 'def').defenseAmmo).toBe(4);
  });

  it('n’intervient plus quand le stock est épuisé', () => {
    const start = mission([ship('def', 'friend', 8, { defenseAmmo: 0 })], [hostileMissile()]);
    const { events } = progressProjectiles(start, intercepts);
    expect(eventTypes(events)).not.toContain('INTERCEPTION_ATTEMPTED');
  });

  it.each([['sensors'], ['weapon-system']] as const)(
    'exige que le composant « %s » soit en service (G-09.9.8)',
    (component) => {
      const down = ship('def', 'friend', 8, { disabledComponents: [component] });
      const { state } = progressProjectiles(mission([down], [hostileMissile()]), intercepts);
      expect(unitOf(state, 'def').defenseAmmo).toBe(6);
      expect(state.projectiles).toHaveLength(1);
    },
  );

  it('n’engage qu’un missile à portée de protection, détecté par un autre bâtiment suffit (G-09-C2)', () => {
    const near = ship('spotter', 'friend', 8, { defenseAmmo: 0 });
    const far = ship('def', 'friend', 8, {}, 8);
    const { state } = progressProjectiles(mission([near, far], [hostileMissile()]), intercepts);
    expect(unitOf(state, 'def').defenseAmmo).toBe(6);
    const reach = withDefense({ interceptionProbability: 1, protectionRange: 5 });
    const covered = progressProjectiles(mission([near, far], [hostileMissile()]), reach);
    expect(unitOf(covered.state, 'def').defenseAmmo).toBe(5);
  });

  it('n’engage pas un missile que personne n’a identifié (G-09.9.6)', () => {
    const lone = ship('def', 'friend', 8);
    const blind = { ...intercepts, combat: { ...intercepts.combat, projectileDetectionRange: 0 } };
    const { state } = progressProjectiles(mission([lone], [hostileMissile()]), blind);
    expect(unitOf(state, 'def').defenseAmmo).toBe(6);
  });

  it('ne tente jamais d’intercepter une torpille', () => {
    const torpedo = aProjectile({
      weapon: 'torpedo',
      side: 'hostile',
      position: { col: 12, row: 4 },
      route: rowRoute(4, 12, 4),
      autonomyLeft: 6,
    });
    const { state } = progressProjectiles(
      mission([ship('def', 'friend', 10)], [torpedo]),
      intercepts,
    );
    expect(unitOf(state, 'def').defenseAmmo).toBe(6);
  });

  it('fait tenter le plus proche d’abord, jusqu’à la première réussite (G-09.10.2)', () => {
    const units = [ship('a', 'friend', 8), ship('z', 'friend', 9)];
    const { state, events } = progressProjectiles(mission(units, [hostileMissile()]), intercepts);
    expect(events.filter((e) => e.type === 'INTERCEPTION_ATTEMPTED')).toEqual([
      expect.objectContaining({ unitId: 'z', intercepted: true }),
    ]);
    expect(unitOf(state, 'a').defenseAmmo).toBe(6);
    const failing = progressProjectiles(mission(units, [hostileMissile()]), fails);
    const order = failing.events.flatMap((e) =>
      e.type === 'INTERCEPTION_ATTEMPTED' ? [e.unitId] : [],
    );
    expect(order).toEqual(['z', 'a']);
  });

  it('départage deux bâtiments à égale distance par leur identifiant', () => {
    // (8, 2) et (8, 6) sont à 4 hexagones du missile en (11, 4) ; l'éclaireur, sans munitions, l'identifie.
    const units = [
      ship('b', 'friend', 8, {}, 2),
      ship('a', 'friend', 8, {}, 6),
      ship('scout', 'friend', 10, { defenseAmmo: 0 }, 3),
    ];
    const wide = withDefense({ interceptionProbability: 0, protectionRange: 5 });
    const { events } = progressProjectiles(mission(units, [hostileMissile()]), wide);
    const order = events.flatMap((e) => (e.type === 'INTERCEPTION_ATTEMPTED' ? [e.unitId] : []));
    expect(order).toEqual(['a', 'b']);
  });

  it('s’applique aussi au camp hostile, sans annoncer la tentative ; le tir ami est annoncé « signal perdu » avec la classe du lanceur', () => {
    const friendMissile = aProjectile({
      launcherId: 'shooter',
      position: { col: 4, row: 4 },
      aimedHex: { col: 12, row: 4 },
      route: rowRoute(4, 4, 12),
    });
    const defender = ship('h', 'hostile', 8);
    const shooter = ship('shooter', 'friend', 0, {}, 0);
    const lost = progressProjectiles(mission([defender, shooter], [friendMissile]), intercepts);
    expect(unitOf(lost.state, 'h').defenseAmmo).toBe(5);
    expect(lost.state.projectiles).toEqual([]);
    expect(lost.events).toEqual([
      {
        type: 'PROJECTILE_SIGNAL_LOST',
        cycle: 1,
        projectileId: 'P-1',
        weapon: 'missile',
        shipClass: 'frigate_da',
      },
    ]);
    const missed = progressProjectiles(mission([defender, shooter], [friendMissile]), fails);
    expect(unitOf(missed.state, 'h').defenseAmmo).toBe(5);
    expect(eventTypes(missed.events)).toEqual([]);
  });

  it('précède l’impact : un missile intercepté ne touche pas sa cible', () => {
    const victim = ship('victim', 'friend', 10);
    const start = mission(
      [victim],
      [hostileMissile({ route: rowRoute(4, 12, 10), aimedHex: { col: 10, row: 4 } })],
    );
    const { state } = progressProjectiles(start, intercepts);
    expect(unitOf(state, 'victim').hp).toBe(100);
    const hit = progressProjectiles(start, fails);
    expect(unitOf(hit.state, 'victim').hp).toBe(60);
  });
});
