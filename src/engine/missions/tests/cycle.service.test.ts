import { defaultConfig, type ShipClass } from '../../config/game.config';
import type { MissionState } from '../../core/game.types';
import { createRng } from '../../core/rng.service';
import type { Hex } from '../../map/hex.service';
import {
  aProjectile,
  makeUnit,
  missionOf,
  openSea,
  rowRoute,
  sureHit,
} from '../../combat/tests/combat-fixture.model';
import type { Projectile } from '../../combat/projectile.types';
import { createUnit, type Unit } from '../../units/unit.model';
import { closeCycle, resolveCycleEnd } from '../cycle.service';
import { determineOutcome } from '../outcome.service';
import { initialSetup } from '../setup.service';
import { initialIdCounters } from '../../core/entity-id.service';

const SIZE = 9;

function make(id: string, shipClass: ShipClass, position: Hex): Unit {
  return createUnit(id, 'friend', shipClass, position, defaultConfig, {
    ammoFactor: 1,
    movementCap: null,
  });
}

/** Escorte en pleine mer : A en (0,4), B en (8,4), porte-avions placé sur `carrierAt`. */
function escort(carrierAt: Hex): MissionState {
  return {
    status: 'in_progress',
    setup: initialSetup(),
    map: { width: SIZE, height: SIZE, terrain: Array(SIZE * SIZE).fill('sea') },
    start: { col: 0, row: 4 },
    goal: { col: 8, row: 4 },
    cycle: 3,
    carrierNavigation: { mode: 'continue', waypoint: null, orderUsed: false },
    outcome: null,
    outcomeCause: null,
    friendContacts: [],
    nextContactNumber: 1,
    hostileContacts: [],
    nextHostileContactNumber: 1,
    projectiles: [],
    decoys: [],
    nextLaunchNumber: 1,
    idCounters: initialIdCounters(),
    losses: [],
    rngState: 1,
    units: [make('carrier', 'carrier', carrierAt), make('a', 'fremm', { col: 2, row: 2 })],
  };
}

describe('résolution des phases de fin de cycle', () => {
  it('fait naviguer le porte-avions sans jamais déclarer la fin de la mission', () => {
    const { state, events } = resolveCycleEnd(escort({ col: 7, row: 4 }), defaultConfig);
    expect(state.units.find((u) => u.id === 'carrier')!.position).toEqual({ col: 8, row: 4 });
    expect(state.outcome).toBeNull();
    expect(events.map((e) => e.type)).toEqual(['CARRIER_MOVED']);
  });
});

describe('expiration des leurres à la clôture (AB-60)', () => {
  const decoy = (id: string, lastCycle: number) => ({
    id,
    ownerId: 'owner',
    side: 'friend' as const,
    weapon: 'missile' as const,
    shipClass: 'fremm' as const,
    position: { col: 2, row: 2 },
    lastCycle,
    testedProjectileIds: [],
  });

  it('retire les leurres dont le dernier cycle est celui qui se clôt, sans rien annoncer', () => {
    const start = { ...escort({ col: 7, row: 4 }), decoys: [decoy('D-a-3', 3), decoy('D-a-4', 4)] };
    const { state, events } = resolveCycleEnd(start, defaultConfig);
    expect(state.decoys.map((d) => d.id)).toEqual(['D-a-4']);
    expect(events.map((e) => e.type)).toEqual(['CARRIER_MOVED']);
  });
});

describe('détermination du résultat', () => {
  it('donne la victoire quand le porte-avions est en B, sinon rien', () => {
    expect(determineOutcome(escort({ col: 8, row: 4 }))).toEqual({
      outcome: 'victory',
      cause: 'carrier_arrived',
    });
    expect(determineOutcome(escort({ col: 7, row: 4 }))).toBeNull();
  });

  it('ne décide rien en lutte navale (pas de porte-avions ni de point B)', () => {
    const navalCombat: MissionState = {
      ...escort({ col: 8, row: 4 }),
      goal: null,
      carrierNavigation: null,
      setup: { ...initialSetup(), mission: 'naval_combat' },
      units: [
        make('a', 'fremm', { col: 2, row: 2 }),
        { ...make('h', 'fremm', { col: 9, row: 9 }), side: 'hostile' },
      ],
    };
    expect(determineOutcome(navalCombat)).toBeNull();
  });

  it("ne change pas l'état qu'on lui donne", () => {
    const mission = escort({ col: 8, row: 4 });
    const before = structuredClone(mission);
    determineOutcome(mission);
    expect(mission).toEqual(before);
  });
});

describe('clôture du cycle : navigation, puis résultat, puis suite', () => {
  it("décide la fin après la navigation : l'arrivée se produit pendant la résolution, pas avant", () => {
    const mission = escort({ col: 7, row: 4 });
    // Avant la clôture, le porte-avions n'est pas en B : aucun résultat n'est encore décidé.
    expect(determineOutcome(mission)).toBeNull();
    const { state, events } = closeCycle(mission, defaultConfig);
    expect(events.map((e) => e.type)).toEqual(['CARRIER_MOVED', 'MISSION_WON']);
    expect(state.outcome).toBe('victory');
  });

  it("n'ouvre pas de cycle suivant après la victoire", () => {
    const { state, events } = closeCycle(escort({ col: 7, row: 4 }), defaultConfig);
    expect(state.cycle).toBe(3);
    expect(events.some((e) => e.type === 'CYCLE_STARTED')).toBe(false);
  });

  it('ouvre le cycle suivant quand la mission continue, après la navigation', () => {
    const { state, events } = closeCycle(escort({ col: 2, row: 4 }), defaultConfig);
    expect(state.outcome).toBeNull();
    expect(state.cycle).toBe(4);
    expect(events.map((e) => e.type)).toEqual(['CARRIER_MOVED', 'CYCLE_STARTED']);
  });

  it('ne prolonge jamais une mission déjà terminée', () => {
    const won: MissionState = { ...escort({ col: 8, row: 4 }), outcome: 'victory' };
    const { state, events } = closeCycle(won, defaultConfig);
    expect(state).toBe(won);
    expect(events).toEqual([]);
  });
});

describe('veille en fin de cycle (G-08, chronologie)', () => {
  /** Lutte navale : un détecteur allié, un sous-marin hostile adjacent en mer côtière, cycle 3. */
  function withHostileInRange(seed: number): MissionState {
    return {
      ...escort({ col: 0, row: 4 }),
      goal: null,
      carrierNavigation: null,
      map: { width: SIZE, height: SIZE, terrain: Array(SIZE * SIZE).fill('coastal_sea') },
      rngState: createRng(seed).state(),
      units: [
        make('a', 'frigate_da', { col: 4, row: 4 }),
        createUnit('h', 'hostile', 'submarine', { col: 5, row: 4 }, defaultConfig, {
          ammoFactor: 1,
          movementCap: null,
        }),
      ],
    };
  }

  it('détecte après le déplacement du porte-avions, avant l’ouverture du cycle suivant', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const mission = { ...withHostileInRange(seed), goal: escort({ col: 0, row: 4 }).goal };
      const withCarrier: MissionState = {
        ...mission,
        carrierNavigation: { mode: 'continue', waypoint: null, orderUsed: false },
        units: [make('carrier', 'carrier', { col: 6, row: 2 }), ...mission.units],
      };
      const { events } = closeCycle(withCarrier, defaultConfig);
      const types = events.map((e) => e.type);
      if (types.includes('CONTACT_DETECTED')) {
        expect(types.indexOf('CARRIER_MOVED')).toBeLessThan(types.indexOf('CONTACT_DETECTED'));
        expect(types.indexOf('CONTACT_DETECTED')).toBeLessThan(types.indexOf('CYCLE_STARTED'));
        return;
      }
    }
    throw new Error('aucune détection obtenue');
  });

  it('enregistre le cycle clos dans le contact et dans l’événement', () => {
    for (let seed = 1; seed <= 100; seed++) {
      // Lutte navale : un navire allié et un hostile restent en jeu, la mission continue.
      const navalCombat: MissionState = {
        ...withHostileInRange(seed),
        setup: { ...initialSetup(), mission: 'naval_combat' },
      };
      const { state, events } = closeCycle(navalCombat, defaultConfig);
      const detected = events.filter((e) => e.type === 'CONTACT_DETECTED');
      if (detected.length > 0) {
        expect(detected[0]).toMatchObject({ contactId: 'C-1', cycle: 3 });
        expect(state.friendContacts.map((c) => [c.id, c.cycle])).toEqual([['C-1', 3]]);
        expect(state.cycle).toBe(4);
        return;
      }
    }
    throw new Error('aucune détection obtenue');
  });

  it('détecte aussi quand la mission se termine pendant ce cycle (AB-01)', () => {
    const mission = escort({ col: 7, row: 4 });
    const result = closeCycle(mission, defaultConfig);
    expect(result.state.outcome).toBe('victory');
    expect(result.state.rngState).toBe(mission.rngState);
  });
});

describe('réparation automatique du porte-avions (D-06, AB-55)', () => {
  /** Escorte dont le porte-avions, en (4,4), a ces composants hors service. */
  function crippled(...down: Unit['disabledComponents']): MissionState {
    const mission = escort({ col: 4, row: 4 });
    return {
      ...mission,
      units: mission.units.map((u) =>
        u.id === 'carrier' ? { ...u, disabledComponents: down } : u,
      ),
    };
  }
  const carrierOf = (mission: MissionState) => mission.units.find((u) => u.id === 'carrier')!;
  const hurt = (mission: MissionState, ...down: Unit['disabledComponents']): MissionState => ({
    ...mission,
    units: mission.units.map((u) => (u.id === 'carrier' ? { ...u, disabledComponents: down } : u)),
  });

  it('immobilise le porte-avions en fin de cycle, sans le défaire', () => {
    const { state, events } = resolveCycleEnd(crippled('propeller-shaft'), defaultConfig);
    expect(carrierOf(state).position).toEqual({ col: 4, row: 4 });
    expect(events.map((e) => e.type)).not.toContain('CARRIER_MOVED');
    expect(state.outcome).toBeNull();
  });

  it('le répare à l’ouverture du cycle suivant, l’annonce, puis il navigue en fin de ce cycle', () => {
    const { state: next, events } = closeCycle(crippled('propeller-shaft'), defaultConfig);
    expect(next.cycle).toBe(4);
    expect(carrierOf(next).position).toEqual({ col: 4, row: 4 });
    expect(carrierOf(next).disabledComponents).toEqual([]);
    expect(carrierOf(next).lastSpecialActionCycle.repair).toBe(4);
    expect(events.map((e) => e.type).slice(-2)).toEqual(['CYCLE_STARTED', 'COMPONENT_REPAIRED']);
    expect(events.at(-1)).toMatchObject({
      unitId: 'carrier',
      shipClass: 'carrier',
      component: 'propeller-shaft',
      cycle: 4,
    });
    const after = closeCycle(next, defaultConfig).state;
    expect(carrierOf(after).position).not.toEqual({ col: 4, row: 4 });
  });

  it('répare la coque quand elle est seule hors service', () => {
    const { state } = closeCycle(crippled('hull'), defaultConfig);
    expect(carrierOf(state).disabledComponents).toEqual([]);
  });

  it('un seul composant par réparation : l’arbre de transmission d’abord, la coque après la récupération', () => {
    // Porte-avions loin de B : il ne peut pas arriver pendant le test.
    const start = hurt(escort({ col: 0, row: 4 }), 'hull', 'propeller-shaft');
    const first = closeCycle(start, defaultConfig).state;
    expect(carrierOf(first).disabledComponents).toEqual(['hull']);
    const second = closeCycle(first, defaultConfig).state;
    expect(second.cycle).toBe(5);
    expect(carrierOf(second).disabledComponents).toEqual(['hull']);
    const third = closeCycle(second, defaultConfig).state;
    expect(third.cycle).toBe(6);
    expect(carrierOf(third).disabledComponents).toEqual([]);
  });

  it('le délai de récupération vaut aussi pour lui : une nouvelle panne attend la fin du délai', () => {
    const repaired = closeCycle(crippled('propeller-shaft'), defaultConfig).state;
    const again = hurt(repaired, 'propeller-shaft');
    const stuck = closeCycle(again, defaultConfig);
    expect(stuck.state.cycle).toBe(5);
    expect(carrierOf(stuck.state).disabledComponents).toEqual(['propeller-shaft']);
    expect(carrierOf(stuck.state).position).toEqual(carrierOf(again).position);
    const freed = closeCycle(stuck.state, defaultConfig).state;
    expect(freed.cycle).toBe(6);
    expect(carrierOf(freed).disabledComponents).toEqual([]);
  });

  it('le délai est paramétrable : sans récupération, une nouvelle panne est réparée aussitôt', () => {
    const instant = {
      ...defaultConfig,
      specialActions: { ...defaultConfig.specialActions, repair: { cooldownCycles: 0 } },
    };
    const repaired = closeCycle(crippled('propeller-shaft'), instant).state;
    const next = closeCycle(hurt(repaired, 'propeller-shaft'), instant).state;
    expect(carrierOf(next).disabledComponents).toEqual([]);
  });

  it('ne répare pas les composants des autres unités, ni un porte-avions intact', () => {
    const mission = crippled('propeller-shaft');
    const withDamagedEscort: MissionState = {
      ...mission,
      units: mission.units.map((u) =>
        u.id === 'a' ? { ...u, disabledComponents: ['propeller-shaft' as const] } : u,
      ),
    };
    const next = closeCycle(withDamagedEscort, defaultConfig).state;
    expect(next.units.find((u) => u.id === 'a')!.disabledComponents).toEqual(['propeller-shaft']);
    const intact = closeCycle(crippled(), defaultConfig);
    expect(carrierOf(intact.state).lastSpecialActionCycle.repair).toBeUndefined();
    expect(intact.events.map((e) => e.type)).not.toContain('COMPONENT_REPAIRED');
  });

  it('la coque du porte-avions lui coûte des PV jusqu’à sa réparation, une seule fois ici', () => {
    const start = crippled('hull');
    const { state } = closeCycle(start, defaultConfig);
    expect(carrierOf(state).hp).toBe(carrierOf(start).hp - defaultConfig.combat.hullDisabledHpLoss);
    expect(carrierOf(state).disabledComponents).toEqual([]);
  });
});

describe('coque hors service à la clôture du cycle (AB-54)', () => {
  /** Lutte navale : la FREMM alliée et la frégate hostile, avec leurs PV et leurs pannes. */
  function navalCombat(friend: Partial<Unit>, hostile: Partial<Unit>): MissionState {
    return missionOf({
      map: openSea(12, 9),
      units: [
        { ...makeUnit('a', 'friend', 'fremm', { col: 2, row: 4 }), ...friend },
        { ...makeUnit('h', 'hostile', 'frigate_da', { col: 11, row: 4 }), ...hostile },
      ],
    });
  }
  const hullOut = { disabledComponents: ['hull' as const] };
  const loss = defaultConfig.combat.hullDisabledHpLoss;

  it('retire les PV une fois par clôture, puis ouvre le cycle suivant', () => {
    const { state, events } = closeCycle(navalCombat({ ...hullOut, hp: 60 }, {}), defaultConfig);
    expect(state.units.find((u) => u.id === 'a')!.hp).toBe(60 - loss);
    expect(state.cycle).toBe(2);
    const types = events.map((e) => e.type);
    expect(types.indexOf('HULL_DAMAGED')).toBeLessThan(types.indexOf('CYCLE_STARTED'));
  });

  it('ne touche pas une coque en service', () => {
    const { state, events } = closeCycle(navalCombat({ hp: 60 }, {}), defaultConfig);
    expect(state.units.find((u) => u.id === 'a')!.hp).toBe(60);
    expect(events.map((e) => e.type)).not.toContain('HULL_DAMAGED');
  });

  it('la dernière unité alliée détruite par sa coque fait perdre la mission', () => {
    const { state, events } = closeCycle(navalCombat({ ...hullOut, hp: 5 }, {}), defaultConfig);
    expect(state.outcome).toBe('defeat');
    expect(state.outcomeCause).toBe('all_units_destroyed');
    expect(events.map((e) => e.type)).toContain('HULL_DAMAGED');
  });

  it('le dernier navire hostile détruit par sa coque fait gagner la mission, sans événement de coque', () => {
    // Déjà activé : l'unité hostile ne se répare pas à la clôture, la coque seule la détruit.
    const hostile = { ...hullOut, hp: 5, activation: 'activated' as const };
    const { state, events } = closeCycle(navalCombat({}, hostile), defaultConfig);
    expect(state.outcome).toBe('victory');
    expect(state.outcomeCause).toBe('hostile_fleet_destroyed');
    expect(events.map((e) => e.type)).not.toContain('HULL_DAMAGED');
  });

  it('la défaite prévaut quand les deux camps perdent leur dernière unité ensemble', () => {
    const { state } = closeCycle(
      navalCombat({ ...hullOut, hp: 5 }, { ...hullOut, hp: 5 }),
      defaultConfig,
    );
    expect(state.outcome).toBe('defeat');
  });
});

describe('projectiles à la clôture du cycle (AB-57)', () => {
  /** Lutte navale : une frégate alliée et un navire hostile, activations achevées, projectiles donnés. */
  function withProjectiles(projectiles: Projectile[]): MissionState {
    const done = (unit: Unit): Unit => ({ ...unit, activation: 'activated' });
    const units = [
      done(makeUnit('friend-a', 'friend', 'frigate_da', { col: 0, row: 4 })),
      done(makeUnit('hostile-a', 'hostile', 'frigate_da', { col: 2, row: 4 })),
    ];
    return { ...missionOf({ map: openSea(16, 9), units }), projectiles, nextLaunchNumber: 10 };
  }

  it('fait avancer un missile à la clôture, sans aucune activation du joueur', () => {
    const missile = aProjectile({ route: rowRoute(4, 0, 5), aimedHex: { col: 5, row: 4 } });
    const { state } = resolveCycleEnd(withProjectiles([missile]), defaultConfig);
    expect(state.projectiles.map((p) => p.position)).toEqual([{ col: 2, row: 4 }]);
  });

  it('fait avancer une torpille à la clôture, d’un pas', () => {
    const torpedo = aProjectile({
      weapon: 'torpedo',
      route: rowRoute(4, 0, 5),
      aimedHex: { col: 5, row: 4 },
      autonomyLeft: 5,
    });
    const { state } = resolveCycleEnd(withProjectiles([torpedo]), defaultConfig);
    expect(state.projectiles.map((p) => p.position)).toEqual([{ col: 1, row: 4 }]);
  });

  it('ne change rien sans projectile en vol', () => {
    const { state } = resolveCycleEnd(withProjectiles([]), defaultConfig);
    expect(state.projectiles).toEqual([]);
  });

  it('rend les événements des unités ennemies jouées à la clôture (leur progression est au journal)', () => {
    const friend = {
      ...makeUnit('friend-a', 'friend', 'fremm', { col: 4, row: 4 }),
      activation: 'activated' as const,
    };
    const hostile = makeUnit('hostile-a', 'hostile', 'fremm', { col: 9, row: 4 });
    const base = missionOf({ map: openSea(16, 9), units: [friend, hostile] });
    const state: MissionState = {
      ...base,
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
    const { events } = resolveCycleEnd(state, defaultConfig);
    expect(events.map((e) => e.type)).toContain('PROJECTILE_DETECTED');
  });

  it('résout l’impact de clôture avant le résultat : la dernière unité hostile détruite fait gagner', () => {
    const missile = aProjectile({ route: rowRoute(4, 0, 2), aimedHex: { col: 2, row: 4 } });
    const { state, events } = closeCycle(withProjectiles([missile]), sureHit(500));
    expect(events.map((e) => e.type)).toContain('PROJECTILE_IMPACT');
    expect(state.units.some((u) => u.side === 'hostile')).toBe(false);
    expect(state.outcome).toBe('victory');
  });
});

describe('interactions de clôture : arrivée en B, coque, projectiles et leurres', () => {
  /** Ordre des événements de la clôture, pour vérifier la chronologie des phases. */
  const typesOf = (events: { type: string }[]) => events.map((e) => e.type);

  it('la coque est appliquée avant le résultat : le porte-avions arrivé en B mais détruit par sa coque fait perdre (AB-54)', () => {
    const start = escort({ col: 7, row: 4 });
    const carrier = start.units.find((u) => u.id === 'carrier')!;
    const worn = { ...carrier, hp: 1, disabledComponents: ['hull' as const] };
    const { state, events } = closeCycle(
      { ...start, units: start.units.map((u) => (u.id === 'carrier' ? worn : u)) },
      defaultConfig,
    );
    expect(state.outcome).toBe('defeat');
    expect(state.outcomeCause).toBe('carrier_destroyed');
    const types = typesOf(events);
    expect(types).not.toContain('CYCLE_STARTED');
    expect(types.indexOf('CARRIER_MOVED')).toBeLessThan(types.indexOf('HULL_DAMAGED'));
  });

  it('le missile de clôture frappe le porte-avions arrivé en B avant le résultat : défaite (AB-57)', () => {
    const missile = aProjectile({
      side: 'hostile',
      launcherId: 'h',
      position: { col: 6, row: 4 },
      aimedHex: { col: 8, row: 4 },
      route: rowRoute(4, 6, 8),
    });
    const { state, events } = closeCycle(
      { ...escort({ col: 7, row: 4 }), projectiles: [missile], nextLaunchNumber: 2 },
      sureHit(500),
    );
    expect(state.outcome).toBe('defeat');
    expect(state.outcomeCause).toBe('carrier_destroyed');
    const types = typesOf(events);
    expect(types).not.toContain('CYCLE_STARTED');
    expect(types.indexOf('CARRIER_MOVED')).toBeLessThan(types.indexOf('PROJECTILE_IMPACT'));
  });

  it('un leurre à son dernier cycle agit encore pendant la clôture, puis disparaît (AB-60)', () => {
    const done = (unit: Unit): Unit => ({ ...unit, activation: 'activated' });
    const base = missionOf({
      map: openSea(16, 9),
      units: [
        done(makeUnit('friend-a', 'friend', 'frigate_da', { col: 1, row: 4 })),
        done(makeUnit('hostile-a', 'hostile', 'frigate_da', { col: 8, row: 4 })),
      ],
    });
    const decoy = {
      id: 'L-F001',
      ownerId: 'friend-a',
      side: 'friend' as const,
      weapon: 'missile' as const,
      shipClass: 'frigate_da' as const,
      position: { col: 3, row: 4 },
      lastCycle: base.cycle,
      testedProjectileIds: [],
    };
    const missile = aProjectile({
      side: 'hostile',
      launcherId: 'hostile-a',
      position: { col: 5, row: 4 },
      aimedHex: { col: 1, row: 4 },
      route: rowRoute(4, 5, 1),
    });
    const config = sureHit(500);
    config.combat.decoys.diversionProbability = 1;
    const { state, events } = closeCycle(
      { ...base, decoys: [decoy], projectiles: [missile], nextLaunchNumber: 2 },
      config,
    );
    const types = typesOf(events);
    expect(types).toContain('DECOY_DIVERTED');
    expect(types).not.toContain('PROJECTILE_IMPACT');
    expect(state.units.find((u) => u.id === 'friend-a')!.hp).toBe(
      defaultConfig.ships.frigate_da.maxHp,
    );
    expect(state.projectiles).toEqual([]);
    expect(state.decoys).toEqual([]);
    expect(state.cycle).toBe(base.cycle + 1);
  });
});
