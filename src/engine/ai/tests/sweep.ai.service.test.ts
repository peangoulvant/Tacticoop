import { describe, expect, it } from 'vitest';
import { defaultConfig } from '../../config/game.config';
import type { Contact } from '../../detection/contact.types';
import { observeHostile } from '../../detection/observation.service';
import { shouldSweep } from '../sweep.ai.service';
import { makeUnit, missionOf, openSea } from './mission-fixture.model';

const CONTACT: Contact = {
  kind: 'suspect',
  id: 'C-1',
  cycle: 1,
  zone: [{ col: 3, row: 3 }],
  source: 'friend-x',
};

const IDENTIFIED: Contact = {
  kind: 'identified',
  id: 'C-2',
  cycle: 1,
  targetType: 'frigate',
  position: { col: 8, row: 5 },
  source: 'friend-x',
};

function decide(patch: {
  cycle?: number;
  swept?: number;
  contacts?: Contact[];
  ship?: 'fremm' | 'carrier';
}) {
  const base = makeUnit('hostile-a', 'hostile', patch.ship ?? 'fremm', { col: 5, row: 5 });
  const unit =
    patch.swept === undefined ? base : { ...base, lastSpecialActionCycle: { sweep: patch.swept } };
  const mission = {
    ...missionOf({ map: openSea(12, 12), units: [unit], cycle: patch.cycle ?? 1 }),
    hostileContacts: patch.contacts ?? [],
  };
  const observation = observeHostile(mission);
  return shouldSweep(observation, observation.units[0]!, defaultConfig);
}

describe("politique de balayage de l'IA (AB-40, PROPOSÉ)", () => {
  it('balaie quand l’action est disponible et qu’aucun navire n’est identifié', () => {
    expect(decide({})).toBe(true);
  });

  it('balaie même avec une zone de veille seule : l’IA ne tire pas sur une zone, il faut l’identifier (AB-58)', () => {
    expect(decide({ contacts: [CONTACT] })).toBe(true);
  });

  it('ne balaie pas quand un navire a déjà été identifié ce cycle', () => {
    expect(decide({ contacts: [IDENTIFIED] })).toBe(false);
  });

  it('balaie quand le navire identifié est ancien : il faut le rebalayer (AB-46)', () => {
    expect(decide({ cycle: 2, contacts: [IDENTIFIED] })).toBe(true);
  });

  it('ne balaie pas pendant la récupération (un cycle après le balayage)', () => {
    expect(decide({ cycle: 4, swept: 3 })).toBe(false);
    expect(decide({ cycle: 5, swept: 3 })).toBe(true);
  });

  it('ne balaie pas sans capteurs : les mêmes conditions que le joueur', () => {
    expect(decide({ ship: 'carrier' })).toBe(false);
  });
});
