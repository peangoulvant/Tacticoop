import {
  entityId,
  entityNumber,
  initialIdCounters,
  isEntityId,
  takeEntityId,
} from '../entity-id.service';

/*
 * Identifiants stables (AB-63) : format canonique, reconnaissance stricte, compteurs par type et par
 * camp qui ne reviennent jamais en arrière.
 */

describe('format des identifiants', () => {
  it.each([
    ['unit', 'friend', 1, 'F001'],
    ['unit', 'hostile', 12, 'H012'],
    ['missile', 'friend', 3, 'MSL-F003'],
    ['missile', 'hostile', 3, 'MSL-H003'],
    ['torpedo', 'friend', 7, 'TPL-F007'],
    ['torpedo', 'hostile', 100, 'TPL-H100'],
    ['decoy', 'friend', 2, 'L-F002'],
    ['decoy', 'hostile', 2, 'L-H002'],
  ] as const)('%s du camp %s numéro %i : %s', (kind, side, number, expected) => {
    expect(entityId(kind, side, number)).toBe(expected);
    expect(entityNumber(kind, side, expected)).toBe(number);
  });

  it('dépasse trois chiffres sans tronquer', () => {
    expect(entityId('unit', 'friend', 1234)).toBe('F1234');
    expect(entityNumber('unit', 'friend', 'F1234')).toBe(1234);
  });
});

describe('reconnaissance stricte', () => {
  it.each(['F000', 'F01', 'F0001', 'f001', 'F-001', 'F001 ', 'F1.0', 'H001', 'MSL-F001', '', 'x'])(
    'refuse « %s » comme unité alliée',
    (id) => {
      expect(entityNumber('unit', 'friend', id)).toBeNull();
    },
  );

  it('ne confond ni les types ni les camps', () => {
    expect(entityNumber('missile', 'friend', 'TPL-F001')).toBeNull();
    expect(entityNumber('missile', 'friend', 'MSL-H001')).toBeNull();
    expect(entityNumber('decoy', 'friend', 'L-H001')).toBeNull();
    expect(isEntityId('missile', 'MSL-H001')).toBe(true);
    expect(isEntityId('missile', 'TPL-H001')).toBe(false);
    expect(isEntityId('unit', 42)).toBe(false);
    expect(isEntityId('unit', null)).toBe(false);
  });
});

describe('compteurs', () => {
  it('commencent à 1 pour chaque camp et chaque type', () => {
    expect(initialIdCounters()).toEqual({
      friend: { missile: 1, torpedo: 1, decoy: 1 },
      hostile: { missile: 1, torpedo: 1, decoy: 1 },
    });
  });

  it('avancent indépendamment par type et par camp, sans muter l’entrée', () => {
    const start = initialIdCounters();
    const first = takeEntityId(start, 'missile', 'friend');
    const second = takeEntityId(first.counters, 'missile', 'friend');
    const hostile = takeEntityId(second.counters, 'missile', 'hostile');
    const torpedo = takeEntityId(hostile.counters, 'torpedo', 'friend');
    const decoy = takeEntityId(torpedo.counters, 'decoy', 'friend');
    expect([first.id, second.id, hostile.id, torpedo.id, decoy.id]).toEqual([
      'MSL-F001',
      'MSL-F002',
      'MSL-H001',
      'TPL-F001',
      'L-F001',
    ]);
    expect(start).toEqual(initialIdCounters());
    expect(decoy.counters).toEqual({
      friend: { missile: 3, torpedo: 2, decoy: 2 },
      hostile: { missile: 2, torpedo: 1, decoy: 1 },
    });
  });
});
