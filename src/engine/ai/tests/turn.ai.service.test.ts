import { describe, expect, it } from 'vitest';
import { defaultConfig, type GameConfig } from '../../config/game.config';
import { observeFriend } from '../../detection/observation.service';
import { plannedRoute } from '../../units/carrier-movement.service';
import { resolveCycleEnd } from '../../missions/cycle.service';
import type { MissionState } from '../../core/game.types';
import { hexDistance } from '../../map/hex.service';
import { playRemainingHostileActivations, reactToFriendActivation } from '../turn.ai.service';
import type { Unit } from '../../units/unit.model';
import { makeUnit, missionOf, openSea } from './mission-fixture.model';

function hostileTrio() {
  return [
    makeUnit('hostile-a', 'hostile', 'fremm', { col: 30, row: 5 }),
    makeUnit('hostile-b', 'hostile', 'frigate_da', { col: 30, row: 17 }),
    makeUnit('hostile-c', 'hostile', 'frigate_asm', { col: 30, row: 28 }),
  ];
}

/** Lutte navale 35 × 35 : un navire allié très loin (aucun contact possible) et trois hostiles. */
function farMission(): MissionState {
  return missionOf({
    map: openSea(35, 35),
    units: [makeUnit('friend-a', 'friend', 'fremm', { col: 1, row: 1 }), ...hostileTrio()],
  });
}

function unitOf(mission: MissionState, id: string) {
  return mission.units.find((u) => u.id === id)!;
}

describe("réaction de l'IA après une activation alliée (AB-39)", () => {
  it('active une seule unité ennemie : balayage, déplacement vers son objectif, activation achevée', () => {
    const before = farMission();
    const after = reactToFriendActivation(before, defaultConfig).state;
    const played = after.units.filter((u) => u.side === 'hostile' && u.activation === 'activated');
    expect(played.map((u) => u.id)).toEqual(['hostile-a']);
    const unit = unitOf(after, 'hostile-a');
    expect(unit.hasMoved).toBe(true);
    expect(unit.lastSpecialActionCycle.sweep).toBe(1);
    expect(hexDistance(unit.position, unitOf(before, 'hostile-a').position)).toBe(3);
    expect(unitOf(after, 'hostile-b')).toEqual(unitOf(before, 'hostile-b'));
  });

  it('ne touche ni aux unités alliées ni aux contacts du joueur', () => {
    const before = farMission();
    const after = reactToFriendActivation(before, defaultConfig).state;
    expect(unitOf(after, 'friend-a')).toEqual(unitOf(before, 'friend-a'));
    expect(after.friendContacts).toEqual(before.friendContacts);
    expect(after.nextContactNumber).toBe(before.nextContactNumber);
  });

  it('est passée sans effet quand aucune unité ennemie n’est disponible', () => {
    const idle = farMission();
    const spent = {
      ...idle,
      units: idle.units.map((u) =>
        u.side === 'hostile' ? { ...u, activation: 'activated' as const } : u,
      ),
    };
    expect(reactToFriendActivation(spent, defaultConfig).state).toBe(spent);
  });

  it('balaie avec les mêmes règles que le joueur : un navire allié à portée est identifié, côté IA seulement', () => {
    const sure: GameConfig = {
      ...defaultConfig,
      ships: {
        ...defaultConfig.ships,
        fremm: {
          ...defaultConfig.ships.fremm,
          detection: { ...defaultConfig.ships.fremm.detection!, sweepProbability: 1 },
        },
      },
    };
    const mission = missionOf({
      map: openSea(20, 9),
      units: [
        makeUnit('friend-a', 'friend', 'frigate_da', { col: 7, row: 4 }),
        makeUnit('hostile-a', 'hostile', 'fremm', { col: 10, row: 4 }),
      ],
    });
    const after = reactToFriendActivation(mission, sure).state;
    expect(after.hostileContacts).toHaveLength(1);
    expect(after.hostileContacts[0]).toMatchObject({
      kind: 'identified',
      targetType: 'frigate',
      source: 'friend-a',
    });
    expect(after.friendContacts).toEqual([]);
    // Le joueur ne voit aucun contact : la frégate hostile, qui tire ensuite (AB-58), n'est connue
    // de lui que par ses projectiles détectés.
    expect(observeFriend(after).contacts).toEqual([]);
  });

  it('un contact reçu détourne l’unité vers lui ; une zone seule la fait balayer pour l’identifier (AB-58)', () => {
    const mission = {
      ...farMission(),
      hostileContacts: [
        {
          kind: 'suspect' as const,
          id: 'C-1',
          cycle: 1,
          zone: [{ col: 20, row: 5 }],
          source: 'friend-a',
        },
      ],
    };
    const after = reactToFriendActivation(mission, defaultConfig).state;
    const unit = unitOf(after, 'hostile-a');
    expect(unit.lastSpecialActionCycle.sweep).toBe(1);
    expect(hexDistance(unit.position, { col: 20, row: 5 })).toBe(7);
  });
});

describe('clôture du cycle (G-06.4.4, AB-39)', () => {
  it('toutes les unités ennemies encore disponibles jouent, une fois chacune', () => {
    const after = playRemainingHostileActivations(farMission(), defaultConfig).state;
    const hostile = after.units.filter((u) => u.side === 'hostile');
    expect(hostile.every((u) => u.activation === 'activated')).toBe(true);
    expect(hostile.every((u) => u.lastSpecialActionCycle.sweep === 1)).toBe(true);
  });

  it('une unité déjà activée ce cycle ne rejoue pas (aucune réactivation)', () => {
    const before = reactToFriendActivation(farMission(), defaultConfig).state;
    const after = playRemainingHostileActivations(before, defaultConfig).state;
    expect(unitOf(after, 'hostile-a').position).toEqual(unitOf(before, 'hostile-a').position);
  });

  it('joue avant la navigation du porte-avions : une unité qui libère la route la laisse passer', () => {
    // Escorte 9 × 9 : le porte-avions (mouvement 2) va de (0,4) vers B ; un hostile occupe la 2e case de sa route.
    const base: MissionState = {
      ...missionOf({
        kind: 'escort',
        map: openSea(9, 9),
        goal: { col: 8, row: 4 },
        units: [makeUnit('carrier', 'friend', 'carrier', { col: 0, row: 4 })],
      }),
      carrierNavigation: { mode: 'continue', waypoint: null, orderUsed: false },
    };
    const route = plannedRoute(base, defaultConfig)!;
    const blocker = route[2]!;
    const mission = {
      ...base,
      // En récupération de balayage : sinon il identifierait le porte-avions voisin et resterait près de lui.
      units: [
        ...base.units,
        {
          ...makeUnit('hostile-a', 'hostile', 'fremm', blocker),
          lastSpecialActionCycle: { sweep: 1 },
        },
      ],
    };
    const { state } = resolveCycleEnd(mission, defaultConfig);
    expect(unitOf(state, 'carrier').position).toEqual(blocker);
    expect(unitOf(state, 'hostile-a').position).not.toEqual(blocker);
  });
});

describe('l’IA face à ses propres pannes (AB-54)', () => {
  /** Lutte navale lointaine : `hostile-a` a ces composants hors service. */
  function crippled(...down: Unit['disabledComponents']): MissionState {
    const mission = farMission();
    return {
      ...mission,
      units: mission.units.map((u) =>
        u.id === 'hostile-a' ? { ...u, disabledComponents: down } : u,
      ),
    };
  }

  it('sans arbre de transmission, l’unité le répare d’abord, puis se déplace dans la même activation (AB-58)', () => {
    const before = crippled('propeller-shaft');
    const unit = unitOf(reactToFriendActivation(before, defaultConfig).state, 'hostile-a');
    expect(unit.disabledComponents).toEqual([]);
    expect(unit.lastSpecialActionCycle.repair).toBe(1);
    expect(unit.hasMoved).toBe(true);
    expect(unit.activation).toBe('activated');
  });

  it('sans arbre de transmission ni système d’armements, elle répare les armements d’abord et ne se déplace pas', () => {
    const before = crippled('propeller-shaft', 'weapon-system');
    const unit = unitOf(reactToFriendActivation(before, defaultConfig).state, 'hostile-a');
    expect(unit.disabledComponents).toEqual(['propeller-shaft']);
    expect(unit.hasMoved).toBe(false);
    expect(unit.position).toEqual(unitOf(before, 'hostile-a').position);
    expect(unit.activation).toBe('activated');
  });

  it('sans capteurs, l’unité ne balaie pas', () => {
    const unit = unitOf(
      reactToFriendActivation(crippled('sensors'), defaultConfig).state,
      'hostile-a',
    );
    expect(unit.lastSpecialActionCycle.sweep).toBeUndefined();
    expect(unit.hasMoved).toBe(true);
  });
});

describe('l’IA répare ses propres unités (AB-55)', () => {
  /** `hostile-a`, coque et capteurs hors service, avec ces champs en plus. */
  function damaged(patch: Partial<Unit> = {}): MissionState {
    const mission = farMission();
    return {
      ...mission,
      units: mission.units.map((u) =>
        u.id === 'hostile-a'
          ? { ...u, disabledComponents: ['sensors' as const, 'hull' as const], ...patch }
          : u,
      ),
    };
  }

  it('répare le composant prioritaire quand son action spéciale n’a pas de meilleur emploi', () => {
    // Capteurs hors service : ni balayage ni tir, l'action reste pour la réparation.
    const unit = unitOf(reactToFriendActivation(damaged(), defaultConfig).state, 'hostile-a');
    expect(unit.disabledComponents).toEqual(['sensors']);
    expect(unit.lastSpecialActionCycle.repair).toBe(1);
    expect(unit.activation).toBe('activated');
  });

  it('balaie puis répare dans la même activation : créneaux de détection et tactique distincts (AB-58)', () => {
    const unit = unitOf(
      reactToFriendActivation(damaged({ disabledComponents: ['hull'] }), defaultConfig).state,
      'hostile-a',
    );
    expect(unit.lastSpecialActionCycle.sweep).toBe(1);
    expect(unit.lastSpecialActionCycle.repair).toBe(1);
    expect(unit.disabledComponents).toEqual([]);
  });

  it('ne répare qu’un composant par activation, et pas pendant la récupération', () => {
    const first = reactToFriendActivation(damaged(), defaultConfig).state;
    const nextCycle: MissionState = {
      ...first,
      cycle: 2,
      units: first.units.map((u) => ({ ...u, activation: 'available' })),
    };
    const second = unitOf(reactToFriendActivation(nextCycle, defaultConfig).state, 'hostile-a');
    expect(second.disabledComponents).toEqual(['sensors']);
    expect(second.lastSpecialActionCycle.repair).toBe(1);
  });

  it('une unité intacte ne répare pas', () => {
    const unit = unitOf(reactToFriendActivation(farMission(), defaultConfig).state, 'hostile-a');
    expect(unit.lastSpecialActionCycle.repair).toBeUndefined();
  });
});

describe('événements de la progression déclenchée par l’IA (AB-58)', () => {
  it('rend les événements des projectiles qui suivent ses actions, jamais les siens propres', () => {
    const near = missionOf({
      map: openSea(20, 9),
      units: [
        makeUnit('friend-a', 'friend', 'fremm', { col: 4, row: 4 }),
        makeUnit('hostile-a', 'hostile', 'fremm', { col: 9, row: 4 }),
      ],
    });
    const withContact: MissionState = {
      ...near,
      hostileContacts: [
        {
          kind: 'identified',
          id: 'C-1',
          cycle: 1,
          targetType: 'frigate',
          position: { col: 4, row: 4 },
          source: 'friend-a',
        },
      ],
      nextHostileContactNumber: 2,
    };
    const { state, events } = reactToFriendActivation(withContact, defaultConfig);
    expect(state.nextLaunchNumber).toBeGreaterThan(1);
    expect(events.map((e) => e.type)).toContain('PROJECTILE_DETECTED');
    expect(events.map((e) => e.type)).not.toContain('SHOT_FIRED');
  });

  it('une réaction sans unité disponible ne rend aucun événement', () => {
    const idle = farMission();
    const spent = {
      ...idle,
      units: idle.units.map((u) =>
        u.side === 'hostile' ? { ...u, activation: 'activated' as const } : u,
      ),
    };
    expect(reactToFriendActivation(spent, defaultConfig)).toEqual({ state: spent, events: [] });
  });
});

describe('attaque ou défense, jamais les deux dans une activation (AB-58)', () => {
  /** Frégate hostile à 5 cases d'un allié identifié ce cycle : elle peut tirer. */
  function inRange(down: Unit['disabledComponents'] = [], hostileCol = 10): MissionState {
    const base = missionOf({
      map: openSea(20, 9),
      units: [
        makeUnit('friend-a', 'friend', 'fremm', { col: 2, row: 4 }),
        {
          ...makeUnit('hostile-a', 'hostile', 'fremm', { col: hostileCol, row: 4 }),
          disabledComponents: down,
        },
      ],
    });
    return {
      ...base,
      hostileContacts: [
        {
          kind: 'identified' as const,
          id: 'C-1',
          cycle: 1,
          targetType: 'frigate' as const,
          position: { col: 2, row: 4 },
          source: 'friend-a',
        },
      ],
      nextHostileContactNumber: 2,
    };
  }

  it('sans panne, elle tire', () => {
    const after = reactToFriendActivation(inRange(), defaultConfig).state;
    expect(after.projectiles).toHaveLength(1);
    expect(unitOf(after, 'hostile-a').lastSpecialActionCycle.repair).toBeUndefined();
  });

  it('un composant qui bloque le déplacement est réparé : elle ne tire pas dans cette activation', () => {
    const after = reactToFriendActivation(inRange(['propeller-shaft']), defaultConfig).state;
    const unit = unitOf(after, 'hostile-a');
    expect(unit.lastSpecialActionCycle.repair).toBe(1);
    expect(after.projectiles).toHaveLength(0);
    expect(unit.lastSpecialActionCycle.fire_missile).toBeUndefined();
  });

  it('un composant qui ne bloque rien (coque) n’empêche pas le tir, et n’est pas réparé ce cycle', () => {
    const after = reactToFriendActivation(inRange(['hull']), defaultConfig).state;
    expect(after.projectiles).toHaveLength(1);
    expect(unitOf(after, 'hostile-a').disabledComponents).toEqual(['hull']);
  });

  it('une zone de veille seule : elle balaie, identifie, puis tire dans la même activation', () => {
    const sure: GameConfig = {
      ...defaultConfig,
      ships: {
        ...defaultConfig.ships,
        fremm: {
          ...defaultConfig.ships.fremm,
          detection: { ...defaultConfig.ships.fremm.detection!, sweepProbability: 1 },
        },
      },
    };
    // À 5 cases : dans la portée de balayage (6), et dans celle du missile (8).
    const base = inRange([], 7);
    const zoneOnly: MissionState = {
      ...base,
      hostileContacts: [
        { kind: 'suspect', id: 'C-1', cycle: 1, zone: [{ col: 2, row: 4 }], source: 'friend-a' },
      ],
    };
    const after = reactToFriendActivation(zoneOnly, sure).state;
    const unit = unitOf(after, 'hostile-a');
    expect(unit.lastSpecialActionCycle.sweep).toBe(1);
    expect(unit.lastSpecialActionCycle.fire_missile).toBe(1);
    expect(after.projectiles).toHaveLength(1);
  });
});
