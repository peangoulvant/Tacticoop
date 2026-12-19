import { describe, expect, it } from 'vitest';
import { defaultConfig, type GameConfig } from '../../config/game.config';
import type { MissionState } from '../../core/game.types';
import type { Contact } from '../../detection/contact.types';
import {
  deployableHexes,
  deployedDecoy,
  expireDecoys,
  isDeployableHex,
  observedDecoys,
} from '../decoy.service';
import type { Decoy } from '../decoy.types';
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

/** Configuration d'essai : les paramètres des leurres prennent ces valeurs ; la touche reste sûre. */
function withDecoys(patch: Partial<GameConfig['combat']['decoys']>): GameConfig {
  const hit = sureHit(40);
  return {
    ...hit,
    combat: { ...hit.combat, decoys: { ...defaultConfig.combat.decoys, ...patch } },
  };
}

const diverts = withDecoys({ diversionProbability: 1 });
const fails = withDecoys({ diversionProbability: 0 });

function decoy(id: string, side: Decoy['side'], col: number, patch: Partial<Decoy> = {}): Decoy {
  return {
    id,
    ownerId: 'owner',
    side,
    weapon: 'missile',
    shipClass: 'fremm',
    position: { col, row: 4 },
    lastCycle: 3,
    testedProjectileIds: [],
    ...patch,
  };
}

function mission(
  decoys: Decoy[],
  projectiles: Projectile[],
  units: Unit[] = [],
  cycle = 1,
): MissionState {
  return {
    ...missionOf({ map: openSea(16, 9), units, cycle }),
    decoys,
    projectiles,
    nextLaunchNumber: 10,
  };
}

/** Missile hostile lancé de (12, 4) vers (4, 4) : il passe par les cases (11, 4) puis (10, 4)… */
function hostileMissile(patch: Partial<Projectile> = {}): Projectile {
  return aProjectile({
    side: 'hostile',
    position: { col: 12, row: 4 },
    aimedHex: { col: 4, row: 4 },
    route: rowRoute(4, 12, 4),
    ...patch,
  });
}

function eventTypes(events: ReturnType<typeof progressProjectiles>['events']) {
  return events.map((e) => e.type);
}

describe('hexagone de déploiement (AB-60)', () => {
  const unit = makeUnit('a', 'friend', 'fremm', { col: 5, row: 4 });
  const map = openSea(16, 9);

  it('accepte l’eau à 1 ou 2 hexagones, refuse sous l’unité, plus loin ou hors carte', () => {
    expect(isDeployableHex(map, unit, { col: 6, row: 4 }, defaultConfig)).toBe(true);
    expect(isDeployableHex(map, unit, { col: 7, row: 4 }, defaultConfig)).toBe(true);
    expect(isDeployableHex(map, unit, { col: 5, row: 4 }, defaultConfig)).toBe(false);
    expect(isDeployableHex(map, unit, { col: 8, row: 4 }, defaultConfig)).toBe(false);
    expect(isDeployableHex(map, unit, { col: 99, row: 4 }, defaultConfig)).toBe(false);
  });

  it('liste 18 hexagones en mer ouverte (anneaux de 6 et de 12) et suit la portée paramétrée', () => {
    expect(deployableHexes(map, unit, defaultConfig)).toHaveLength(18);
    const wide = withDecoys({ deployRange: 3 });
    expect(deployableHexes(map, unit, wide)).toHaveLength(36);
  });

  it('exclut la terre', () => {
    const land = {
      ...map,
      terrain: map.terrain.map((t, i) => (i === 4 * 16 + 6 ? ('mountain' as const) : t)),
    };
    expect(isDeployableHex(land, unit, { col: 6, row: 4 }, defaultConfig)).toBe(false);
  });
});

describe('durée de vie (AB-60)', () => {
  const fremm = makeUnit('a', 'friend', 'fremm', { col: 5, row: 4 });

  it('existe le cycle du déploiement et les deux suivants, puis disparaît à la clôture du troisième', () => {
    const placed = deployedDecoy('L-F001', fremm, 'torpedo', { col: 6, row: 4 }, 4, defaultConfig);
    expect(placed).toMatchObject({ id: 'L-F001', weapon: 'torpedo', lastCycle: 6, side: 'friend' });
    const at = (cycle: number) => expireDecoys(mission([placed], [], [], cycle)).decoys;
    expect(at(4)).toHaveLength(1);
    expect(at(5)).toHaveLength(1);
    expect(at(6)).toHaveLength(0);
  });

  it('suit la durée paramétrée', () => {
    const placed = deployedDecoy(
      'L-F001',
      fremm,
      'missile',
      { col: 6, row: 4 },
      1,
      withDecoys({ lifetimeCycles: 1 }),
    );
    expect(placed.lastCycle).toBe(1);
  });
});

describe('diversion d’un projectile (G-09 §4, AB-60)', () => {
  it('retire le projectile et le leurre quand le test réussit, et l’annonce au joueur', () => {
    const start = mission([decoy('D-a-1', 'friend', 10)], [hostileMissile()]);
    const { state, events } = progressProjectiles(start, diverts);
    expect(state.projectiles).toEqual([]);
    expect(state.decoys).toEqual([]);
    expect(events).toEqual([
      {
        type: 'DECOY_DIVERTED',
        cycle: 1,
        projectileId: 'P-1',
        decoyId: 'D-a-1',
        weapon: 'missile',
        shipClass: 'fremm',
      },
    ]);
  });

  it('garde le leurre et le projectile après un échec, et ne retient qu’un test par couple', () => {
    const start = mission(
      [decoy('D-a-1', 'friend', 11)],
      [hostileMissile({ route: rowRoute(4, 12, 0) })],
    );
    const first = progressProjectiles(start, fails);
    expect(first.state.projectiles).toHaveLength(1);
    expect(first.state.decoys[0]?.testedProjectileIds).toEqual(['P-1']);
    // Un projectile qui repasse sur le leurre n'est pas testé de nouveau, même avec 100 %.
    const again = progressProjectiles(
      {
        ...first.state,
        projectiles: [{ ...first.state.projectiles[0]!, position: { col: 12, row: 4 } }],
      },
      diverts,
    );
    expect(again.state.decoys).toHaveLength(1);
    expect(again.state.projectiles[0]?.position.col).not.toBe(12);
  });

  it('laisse un autre leurre tester le même projectile', () => {
    const start = mission(
      [
        decoy('D-a-1', 'friend', 11, { testedProjectileIds: ['P-1'] }),
        decoy('D-b-1', 'friend', 11),
      ],
      [hostileMissile()],
    );
    const { state } = progressProjectiles(start, diverts);
    expect(state.projectiles).toEqual([]);
    expect(state.decoys.map((d) => d.id)).toEqual(['D-a-1']);
  });

  it('teste le plus proche d’abord, puis par identifiant à égale distance, jusqu’à la première réussite', () => {
    const wide = withDecoys({ diversionProbability: 1, effectRadius: 1 });
    // Le missile passe en (11, 4) : « z » y est posé (distance 0), « a » à 1 hexagone.
    const nearest = mission(
      [
        decoy('D-a-1', 'friend', 11, { position: { col: 11, row: 3 } }),
        decoy('D-z-1', 'friend', 11),
      ],
      [hostileMissile()],
    );
    expect(progressProjectiles(nearest, wide).state.decoys.map((d) => d.id)).toEqual(['D-a-1']);
    const tie = mission(
      [decoy('D-z-1', 'friend', 11), decoy('D-a-1', 'friend', 11)],
      [hostileMissile()],
    );
    expect(progressProjectiles(tie, wide).state.decoys.map((d) => d.id)).toEqual(['D-z-1']);
  });

  it('n’agit que sur le type compatible : un leurre antitorpille laisse passer un missile', () => {
    const start = mission(
      [decoy('D-a-1', 'friend', 11, { weapon: 'torpedo' })],
      [hostileMissile()],
    );
    const { state } = progressProjectiles(start, diverts);
    expect(state.projectiles).toHaveLength(1);
    expect(state.decoys[0]?.testedProjectileIds).toEqual([]);
  });

  it('dévie aussi une torpille avec un leurre antitorpille', () => {
    const torpedo = aProjectile({
      weapon: 'torpedo',
      side: 'hostile',
      position: { col: 12, row: 4 },
      route: rowRoute(4, 12, 4),
      autonomyLeft: 6,
    });
    const start = mission([decoy('D-a-1', 'friend', 11, { weapon: 'torpedo' })], [torpedo]);
    const { state, events } = progressProjectiles(start, diverts);
    expect(state.projectiles).toEqual([]);
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'DECOY_DIVERTED', weapon: 'torpedo' }),
    );
  });

  it('ignore les projectiles de son propre camp', () => {
    const own = aProjectile({
      position: { col: 12, row: 4 },
      aimedHex: { col: 4, row: 4 },
      route: rowRoute(4, 12, 4),
    });
    const { state } = progressProjectiles(mission([decoy('D-a-1', 'friend', 11)], [own]), diverts);
    expect(state.projectiles).toHaveLength(1);
    expect(state.decoys[0]?.testedProjectileIds).toEqual([]);
  });

  it('ne teste que l’hexagone du leurre quand le rayon vaut 0, et son voisinage avec un rayon de 1', () => {
    const start = mission(
      [decoy('D-a-1', 'friend', 11, { position: { col: 11, row: 3 } })],
      [hostileMissile()],
    );
    expect(progressProjectiles(start, diverts).state.projectiles).toHaveLength(1);
    expect(
      progressProjectiles(start, withDecoys({ diversionProbability: 1, effectRadius: 1 })).state
        .projectiles,
    ).toEqual([]);
  });

  it('annonce « signal perdu » sans rien révéler quand un leurre hostile détourne un tir allié', () => {
    const shooter = makeUnit('shooter', 'friend', 'fremm', { col: 0, row: 0 });
    const friendMissile = aProjectile({
      launcherId: 'shooter',
      position: { col: 4, row: 4 },
      aimedHex: { col: 12, row: 4 },
      route: rowRoute(4, 4, 12),
    });
    const start = mission([decoy('D-h-1', 'hostile', 5)], [friendMissile], [shooter]);
    const { state, events } = progressProjectiles(start, diverts);
    expect(state.projectiles).toEqual([]);
    expect(events).toEqual([
      {
        type: 'PROJECTILE_SIGNAL_LOST',
        cycle: 1,
        unitId: 'shooter',
        projectileId: 'P-1',
        weapon: 'missile',
        shipClass: 'fremm',
      },
    ]);
    const missed = progressProjectiles(start, fails);
    expect(eventTypes(missed.events)).toEqual([]);
  });

  it('passe avant la défense active : un missile dévié ne consomme aucune munition de défense', () => {
    const defender = {
      ...makeUnit('def', 'friend', 'frigate_da', { col: 9, row: 4 }),
      defenseAmmo: 6,
    };
    const start = mission([decoy('D-a-1', 'friend', 11)], [hostileMissile()], [defender]);
    const { state, events } = progressProjectiles(start, diverts);
    expect(state.units[0]?.defenseAmmo).toBe(6);
    expect(eventTypes(events)).not.toContain('INTERCEPTION_ATTEMPTED');
    const failed = progressProjectiles(start, fails);
    expect(failed.state.units[0]?.defenseAmmo).toBe(5);
  });

  it('précède l’impact : un missile dévié ne touche pas sa cible', () => {
    const victim = makeUnit('victim', 'friend', 'frigate_da', { col: 10, row: 4 });
    const start = mission(
      [decoy('D-a-1', 'friend', 11)],
      [hostileMissile({ aimedHex: { col: 10, row: 4 }, route: rowRoute(4, 12, 10) })],
      [victim],
    );
    expect(progressProjectiles(start, diverts).state.units[0]?.hp).toBe(100);
    expect(progressProjectiles(start, fails).state.units[0]?.hp).toBe(60);
  });
});

describe('ce qu’un camp connaît des leurres (AB-60)', () => {
  const units = [makeUnit('a', 'friend', 'fremm', { col: 4, row: 4 })];

  it('montre toujours ses propres leurres, même loin de toute unité', () => {
    const state = mission([decoy('D-a-1', 'friend', 15)], [], units);
    expect(observedDecoys(state, 'friend', defaultConfig)).toEqual([
      {
        id: 'D-a-1',
        side: 'friend',
        weapon: 'missile',
        position: { col: 15, row: 4 },
        source: { shipClass: 'fremm' },
        cyclesLeft: 3,
      },
    ]);
  });

  it('ne montre un leurre hostile qu’à 3 hexagones ou moins d’une unité, sans exposer l’interne', () => {
    const near = mission(
      [decoy('D-h-1', 'hostile', 7, { testedProjectileIds: ['P-4'] })],
      [],
      units,
    );
    expect(observedDecoys(near, 'friend', defaultConfig)).toEqual([
      {
        id: 'D-h-1',
        side: 'hostile',
        weapon: 'missile',
        position: { col: 7, row: 4 },
        source: null,
        cyclesLeft: 3,
      },
    ]);
    const far = mission([decoy('D-h-1', 'hostile', 8)], [], units);
    expect(observedDecoys(far, 'friend', defaultConfig)).toEqual([]);
  });
});

describe('cycles restants d’un leurre (AB-60)', () => {
  const units = [makeUnit('a', 'friend', 'fremm', { col: 4, row: 4 })];

  it('compte le cycle courant : 3 le cycle du déploiement, 1 le dernier cycle', () => {
    const placed = deployedDecoy(
      'L-F001',
      units[0]!,
      'missile',
      { col: 6, row: 4 },
      4,
      defaultConfig,
    );
    const left = (cycle: number) =>
      observedDecoys(mission([placed], [], units, cycle), 'friend', defaultConfig)[0]?.cyclesLeft;
    expect([left(4), left(5), left(6)]).toEqual([3, 2, 1]);
  });

  it('suit la durée paramétrée', () => {
    const placed = deployedDecoy(
      'L-F001',
      units[0]!,
      'missile',
      { col: 6, row: 4 },
      1,
      withDecoys({ lifetimeCycles: 5 }),
    );
    expect(
      observedDecoys(mission([placed], [], units, 1), 'friend', defaultConfig)[0]?.cyclesLeft,
    ).toBe(5);
  });
});

describe('source d’un leurre pour le camp qui l’observe (AB-60)', () => {
  const units = [makeUnit('a', 'friend', 'fremm', { col: 4, row: 4 })];
  const hostileDecoy = decoy('D-h-1', 'hostile', 6, { ownerId: 'h1', shipClass: 'submarine' });
  const contact = (patch: Partial<Contact>): Contact =>
    ({
      kind: 'identified',
      id: 'C-1',
      cycle: 1,
      targetType: 'submarine',
      position: { col: 9, row: 9 },
      source: 'h1',
      ...patch,
    }) as Contact;

  it('donne la classe du bâtiment pour son propre leurre', () => {
    const state = mission([decoy('D-a-1', 'friend', 8, { shipClass: 'frigate_da' })], [], units);
    expect(observedDecoys(state, 'friend', defaultConfig)[0]?.source).toEqual({
      shipClass: 'frigate_da',
    });
  });

  it('reste inconnue tant que le déployeur adverse n’est pas identifié', () => {
    const state = { ...mission([hostileDecoy], [], units), friendContacts: [] };
    expect(observedDecoys(state, 'friend', defaultConfig)[0]?.source).toBeNull();
    const other = { ...state, friendContacts: [contact({ source: 'h2' })] };
    expect(observedDecoys(other, 'friend', defaultConfig)[0]?.source).toBeNull();
    const suspect = {
      ...state,
      friendContacts: [{ kind: 'suspect', id: 'C-2', cycle: 1, zone: [], source: 'h1' } as Contact],
    };
    expect(observedDecoys(suspect, 'friend', defaultConfig)[0]?.source).toBeNull();
  });

  it('donne le type, jamais la classe, quand un contact identifié désigne le déployeur, même ancien', () => {
    const state = {
      ...mission([hostileDecoy], [], units),
      friendContacts: [contact({ cycle: 1 })],
    };
    const [seen] = observedDecoys({ ...state, cycle: 5 }, 'friend', defaultConfig);
    expect(seen?.source).toEqual({ targetType: 'submarine' });
    expect(JSON.stringify(seen)).not.toContain('h1');
  });

  it('suit les contacts de l’IA pour le camp hostile', () => {
    const state = {
      ...mission(
        [decoy('D-a-1', 'friend', 8, { ownerId: 'a', shipClass: 'fremm' })],
        [],
        [makeUnit('h1', 'hostile', 'fremm', { col: 9, row: 4 })],
      ),
      hostileContacts: [contact({ source: 'a', targetType: 'frigate' })],
    };
    expect(observedDecoys(state, 'hostile', defaultConfig)[0]?.source).toEqual({
      targetType: 'frigate',
    });
  });
});
