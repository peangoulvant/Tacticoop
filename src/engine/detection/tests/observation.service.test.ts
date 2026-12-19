import { defaultConfig, type ShipClass } from '../../config/game.config';
import type { MissionState } from '../../core/game.types';
import type { Hex } from '../../map/hex.service';
import { initialSetup } from '../../missions/setup.service';
import { createUnit, type Side, type Unit } from '../../units/unit.model';
import type { Contact } from '../contact.types';
import { observeFriend, observeHostile } from '../observation.service';
import { initialIdCounters } from '../../core/entity-id.service';

function make(id: string, side: Side, shipClass: ShipClass, position: Hex): Unit {
  return createUnit(id, side, shipClass, position, defaultConfig, {
    ammoFactor: 1,
    movementCap: null,
  });
}

/** Mission avec deux unités alliées et deux unités hostiles : aucune n'est détectée. */
function missionWithHostiles(): MissionState {
  return {
    status: 'in_progress',
    setup: initialSetup(),
    map: { width: 9, height: 9, terrain: Array(81).fill('sea') },
    start: { col: 0, row: 4 },
    goal: { col: 8, row: 4 },
    cycle: 2,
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
    units: [
      make('carrier', 'friend', 'carrier', { col: 0, row: 4 }),
      make('a', 'friend', 'fremm', { col: 2, row: 2 }),
      make('H001', 'hostile', 'frigate_da', { col: 5, row: 4 }),
      make('H002', 'hostile', 'submarine', { col: 6, row: 6 }),
    ],
  };
}

describe('projection du camp ami : contacts', () => {
  const zone = [{ col: 5, row: 4 }];
  const contact: Contact = { kind: 'suspect', id: 'C-1', cycle: 1, zone, source: 'H001' };

  it('transmet les contacts du camp ami, sans unité hostile', () => {
    const observation = observeFriend({ ...missionWithHostiles(), friendContacts: [contact] });
    expect(observation.contacts).toEqual([{ kind: 'suspect', id: 'C-1', cycle: 1, zone }]);
    expect(observation.units.every((u) => u.side === 'friend')).toBe(true);
  });

  it('retire la cible interne de chaque contact et marque « ancien » un identifié antérieur au cycle', () => {
    const identified = (id: string, cycle: number): Contact => ({
      kind: 'identified',
      id,
      cycle,
      targetType: 'submarine',
      position: { col: 6, row: 6 },
      source: 'H002',
    });
    const observation = observeFriend({
      ...missionWithHostiles(),
      cycle: 3,
      friendContacts: [contact, identified('C-2', 2), identified('C-3', 3)],
    });
    expect(JSON.stringify(observation)).not.toContain('source');
    // Le navire identifié révèle son identifiant (AB-63) ; la zone suspecte n'en porte aucun, et
    // le navire H001, jamais identifié, reste absent de toute la projection.
    expect(JSON.stringify(observation)).not.toContain('H001');
    expect(observation.contacts).toMatchObject([
      { id: 'C-1' },
      { id: 'C-2', stale: true, unitId: 'H002' },
      { id: 'C-3', stale: false, unitId: 'H002' },
    ]);
    expect(observation.contacts[0]).not.toHaveProperty('unitId');
    // Une zone passive n'est jamais « ancienne » (AB-27).
    expect(observation.contacts[0]).not.toHaveProperty('stale');
  });

  it("n'expose aucun contact quand il n'y en a pas", () => {
    expect(observeFriend(missionWithHostiles()).contacts).toEqual([]);
  });
});

describe('projection du camp ami', () => {
  it("ne contient que les unités amies : aucune unité hostile n'est détectée", () => {
    const observation = observeFriend(missionWithHostiles());
    expect(observation.units.map((u) => u.id)).toEqual(['carrier', 'a']);
  });

  it("ne révèle ni l'identifiant ni la position d'une unité hostile, où que ce soit", () => {
    const text = JSON.stringify(observeFriend(missionWithHostiles()));
    expect(text).not.toContain('H001');
    expect(text).not.toContain('H002');
    expect(text).not.toContain('"side":"hostile"');
  });

  it('expose ses leurres, et ceux de l’adversaire seulement à portée d’une unité, sans l’interne (AB-60)', () => {
    const base = missionWithHostiles();
    const ally = base.units.find((u) => u.id === 'a')!;
    const decoy = (id: string, side: 'friend' | 'hostile', col: number) => ({
      id,
      ownerId: 'owner',
      side,
      weapon: 'missile' as const,
      shipClass: 'fremm' as const,
      position: { col, row: ally.position.row },
      lastCycle: 3,
      testedProjectileIds: ['P-9'],
    });
    const mission = {
      ...base,
      decoys: [
        decoy('D-own', 'friend', ally.position.col + 9),
        decoy('D-near', 'hostile', ally.position.col + 3),
        decoy('D-far', 'hostile', ally.position.col + 4),
      ],
    };
    const { decoys } = observeFriend(mission);
    expect(decoys.map((d) => d.id)).toEqual(['D-own', 'D-near']);
    expect(JSON.stringify(decoys)).not.toContain('P-9');
  });

  it('garde ce que le joueur connaît : carte, points A et B, cycle, navigation', () => {
    const mission = missionWithHostiles();
    const observation = observeFriend(mission);
    expect(observation).toMatchObject({
      map: mission.map,
      start: mission.start,
      goal: mission.goal,
      cycle: 2,
      outcome: null,
      carrierNavigation: mission.carrierNavigation,
    });
  });

  it("ne modifie pas l'état réel", () => {
    const mission = missionWithHostiles();
    const before = structuredClone(mission);
    observeFriend(mission);
    expect(mission).toEqual(before);
  });
});

describe('projection du camp hostile', () => {
  it('ne contient que les unités hostiles : jamais les positions réelles des alliés', () => {
    const observation = observeHostile(missionWithHostiles());
    expect(observation.units.map((u) => u.id)).toEqual(['H001', 'H002']);
    const text = JSON.stringify(observation);
    expect(text).not.toContain('"id":"a"');
    expect(text).not.toContain('"id":"carrier"');
  });

  const aiContact: Contact = {
    kind: 'identified',
    id: 'C-1',
    cycle: 1,
    targetType: 'frigate',
    position: { col: 2, row: 2 },
    source: 'a',
  };

  it('donne à l’IA ses propres contacts, sans cible interne, avec l’état « ancien » (AB-35)', () => {
    const observation = observeHostile({ ...missionWithHostiles(), hostileContacts: [aiContact] });
    expect(observation.contacts).toEqual([
      {
        kind: 'identified',
        id: 'C-1',
        cycle: 1,
        targetType: 'frigate',
        position: { col: 2, row: 2 },
        stale: true,
        unitId: 'a',
      },
    ]);
    // L'unité alliée identifiée n'est jamais une unité connue de l'IA : seulement un contact.
    expect(observation.units.every((u) => u.side === 'hostile')).toBe(true);
    expect(JSON.stringify(observation)).not.toContain('"source"');
  });

  it('garde les contacts des deux camps séparés', () => {
    const state = {
      ...missionWithHostiles(),
      friendContacts: [
        { kind: 'suspect', id: 'C-1', cycle: 2, zone: [{ col: 5, row: 4 }], source: 'H001' },
      ] satisfies Contact[],
      hostileContacts: [aiContact],
    };
    expect(observeFriend(state).contacts.map((c) => c.kind)).toEqual(['suspect']);
    expect(observeHostile(state).contacts.map((c) => c.kind)).toEqual(['identified']);
    // Ce que l'IA a appris n'apparaît jamais dans la projection du joueur.
    expect(JSON.stringify(observeFriend(state))).not.toContain('"targetType"');
  });
});
