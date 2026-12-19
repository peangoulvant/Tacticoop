import * as engine from '../../../engine';
import {
  SAVE_SCHEMA_VERSION,
  SaveErrorCode,
  parseSave,
  serializeSave,
} from '../save-format.service';

/*
 * Identifiants stables et sauvegarde (schemaVersion 16, AB-63, AB-66) : les compteurs sont
 * persistés et cohérents avec l'état et le journal, donc aucun numéro n'est réattribué après un
 * rechargement ; une sauvegarde d'un schéma antérieur est refusée, sans migration.
 */

const SAVED_AT = new Date('2026-12-01T12:00:00.000Z');

type Tampered = any; // eslint-disable-line @typescript-eslint/no-explicit-any

function launched(): engine.MissionState {
  let current: engine.GameState = { status: 'preparation', setup: engine.initialSetup() };
  for (const command of [
    { type: 'SELECT_MISSION', mission: 'escort' },
    { type: 'ADD_SHIP', shipClass: 'fremm' },
    { type: 'ADD_SHIP', shipClass: 'submarine' },
    { type: 'LAUNCH_MISSION', seed: 4 },
  ] as engine.GameCommand[]) {
    const result = engine.executeCommand(current, command, engine.defaultConfig);
    if (!result.ok) throw new Error(result.error.message);
    current = result.state;
  }
  if (current.status !== 'in_progress') throw new Error('mission non lancée');
  return current;
}

function parseTampered(
  mutate: (save: Tampered) => void,
  state = launched(),
  events: engine.GameEvent[] = [],
) {
  const save = JSON.parse(serializeSave(state, events, SAVED_AT));
  mutate(save);
  return parseSave(JSON.stringify(save));
}

function expectInvalid(result: ReturnType<typeof parseSave>, detail: RegExp): void {
  expect(result).toMatchObject({ ok: false, code: SaveErrorCode.INVALID_DATA });
  expect(result.ok ? '' : result.detail).toMatch(detail);
}

describe('identifiants au lancement', () => {
  it('numérote les unités dans l’ordre du déploiement : le porte-avions prend F001 en escorte', () => {
    const state = launched();
    expect(state.units.map((u) => [u.id, u.shipClass])).toEqual([
      ['F001', 'carrier'],
      ['F002', 'fremm'],
      ['F003', 'submarine'],
      ...state.units
        .filter((u) => u.side === 'hostile')
        .map((u, i) => [`H00${i + 1}`, u.shipClass]),
    ]);
    expect(state.idCounters).toEqual({
      friend: { missile: 1, torpedo: 1, decoy: 1 },
      hostile: { missile: 1, torpedo: 1, decoy: 1 },
    });
  });
});

describe('aller-retour des compteurs', () => {
  const used: engine.IdCounters = {
    friend: { missile: 4, torpedo: 2, decoy: 3 },
    hostile: { missile: 1, torpedo: 6, decoy: 1 },
  };

  it('relit les compteurs à l’identique : la suite des numéros reprend où elle s’était arrêtée', () => {
    const state = { ...launched(), idCounters: used };
    const result = parseSave(serializeSave(state, [], SAVED_AT));
    expect(result.ok && result.save.state.idCounters).toEqual(used);
  });
});

describe('refus des sauvegardes incompatibles', () => {
  it('refuse une sauvegarde du schéma précédent, sans migration', () => {
    const result = parseTampered((s) => (s.schemaVersion = SAVE_SCHEMA_VERSION - 1));
    expect(result).toMatchObject({ ok: false, code: SaveErrorCode.UNSUPPORTED_VERSION });
  });

  it.each([
    ['des compteurs absents', (s: Tampered) => delete s.state.idCounters],
    ['un compteur nul', (s: Tampered) => (s.state.idCounters.friend.missile = 0)],
    ['un compteur fractionnaire', (s: Tampered) => (s.state.idCounters.hostile.decoy = 1.5)],
    ['un camp manquant', (s: Tampered) => delete s.state.idCounters.hostile],
    [
      'un compteur au-delà des entiers sûrs',
      (s: Tampered) => (s.state.idCounters.friend.missile = 1e300),
    ],
    [
      'un compteur non incrémentable',
      (s: Tampered) => (s.state.idCounters.hostile.torpedo = Number.MAX_SAFE_INTEGER),
    ],
    ['un type manquant', (s: Tampered) => delete s.state.idCounters.friend.torpedo],
  ])('refuse %s', (_name, mutate) => {
    expectInvalid(parseTampered(mutate), /compteurs/);
  });
});

describe('aucune réattribution après suppression ou rechargement', () => {
  const projectile = (
    id: string,
    weapon: engine.WeaponKind,
    side: engine.Side,
  ): engine.Projectile => ({
    id,
    launchNumber: 1,
    weapon,
    side,
    launcherId: side === 'friend' ? 'F002' : 'H001',
    launchCycle: 1,
    position: { col: 10, row: 10 },
    aimedHex: { col: 12, row: 10 },
    targetId: null,
    onSuspectZone: true,
    route: [
      { col: 11, row: 10 },
      { col: 12, row: 10 },
    ],
    tracking: false,
    heading: weapon === 'torpedo' ? { q: 1, r: 0 } : null,
    autonomyLeft: weapon === 'torpedo' ? 3 : null,
    detected: false,
  });

  it('refuse un compteur qui ne dépasse pas le numéro d’un projectile encore en vol', () => {
    const state = {
      ...launched(),
      nextLaunchNumber: 2,
      projectiles: [projectile('MSL-F003', 'missile', 'friend')],
    };
    const tooLow = {
      ...state,
      idCounters: { ...state.idCounters, friend: { ...state.idCounters.friend, missile: 3 } },
    };
    expectInvalid(
      parseTampered(() => undefined, tooLow),
      /compteur d’identifiants/,
    );
    const ok = {
      ...state,
      idCounters: { ...state.idCounters, friend: { ...state.idCounters.friend, missile: 4 } },
    };
    expect(parseTampered(() => undefined, ok).ok).toBe(true);
  });

  it('refuse un compteur revenu en arrière alors que le journal cite un projectile disparu', () => {
    const fired: engine.GameEvent = {
      type: 'SHOT_FIRED',
      cycle: 1,
      unitId: 'F002',
      shipClass: 'fremm',
      weapon: 'missile',
      projectileId: 'MSL-F001',
      contactId: 'C-1',
    };
    // Le projectile a disparu de l'état, mais son numéro est dans le journal : le compteur le dépasse.
    expectInvalid(
      parseTampered(() => undefined, launched(), [fired]),
      /journal/,
    );
    const advanced = {
      ...launched(),
      idCounters: {
        ...launched().idCounters,
        friend: { ...launched().idCounters.friend, missile: 2 },
      },
    };
    expect(parseTampered(() => undefined, advanced, [fired]).ok).toBe(true);
  });

  it('refuse un leurre disparu de l’état mais cité par le journal, quand son numéro est réutilisable', () => {
    const deployed: engine.GameEvent = {
      type: 'DECOY_DEPLOYED',
      cycle: 1,
      unitId: 'F002',
      shipClass: 'fremm',
      weapon: 'missile',
      decoyId: 'L-F001',
      hex: { col: 3, row: 3 },
    };
    expectInvalid(
      parseTampered(() => undefined, launched(), [deployed]),
      /journal/,
    );
  });
});

describe('unicité des identifiants de projectile', () => {
  it('refuse deux projectiles de même identifiant, même avec des numéros de lancement distincts', () => {
    const base = launched();
    const make = (launchNumber: number): engine.Projectile => ({
      id: 'MSL-F001',
      launchNumber,
      weapon: 'missile',
      side: 'friend',
      launcherId: 'F002',
      launchCycle: 1,
      position: { col: 10, row: 10 },
      aimedHex: { col: 12, row: 10 },
      targetId: null,
      onSuspectZone: true,
      route: [
        { col: 11, row: 10 },
        { col: 12, row: 10 },
      ],
      tracking: false,
      heading: null,
      autonomyLeft: null,
      detected: false,
    });
    const state = {
      ...base,
      nextLaunchNumber: 3,
      projectiles: [make(1), make(2)],
      idCounters: { ...base.idCounters, friend: { ...base.idCounters.friend, missile: 2 } },
    };
    expectInvalid(
      parseTampered(() => undefined, state),
      /identifiants de projectile en double/,
    );
  });
});

describe('formes d’identifiant refusées', () => {
  it.each([
    ['une unité sans lettre de camp', (s: Tampered) => (s.state.units[1].id = '002')],
    ['une unité alliée avec la lettre hostile', (s: Tampered) => (s.state.units[1].id = 'H002')],
    ['un ancien identifiant', (s: Tampered) => (s.state.units[1].id = 'friend-fremm-1')],
  ])('refuse %s', (_name, mutate) => {
    expect(parseTampered(mutate).ok).toBe(false);
  });
});

describe('identifiant de l’unité dans les événements du porte-avions et du signal perdu (AB-63, schéma 16)', () => {
  const order: engine.GameEvent = {
    type: 'CARRIER_ORDERED',
    order: { kind: engine.CarrierOrderKind.CONTINUE },
    cycle: 1,
    unitId: 'F001',
  };
  const moved: engine.GameEvent = {
    type: 'CARRIER_MOVED',
    from: { col: 0, row: 0 },
    to: { col: 1, row: 0 },
    cycle: 1,
    unitId: 'F001',
  };
  const lost: engine.GameEvent = {
    type: 'PROJECTILE_SIGNAL_LOST',
    cycle: 1,
    unitId: 'F002',
    projectileId: 'MSL-F001',
    weapon: 'missile',
    shipClass: 'fremm',
  };
  const advanced = () => {
    const base = launched();
    return {
      ...base,
      idCounters: { ...base.idCounters, friend: { ...base.idCounters.friend, missile: 2 } },
    };
  };

  it('relit ces événements', () => {
    for (const event of [order, moved, lost]) {
      const result = parseSave(serializeSave(advanced(), [event], SAVED_AT));
      expect(result.ok && result.save.events).toEqual([event]);
    }
  });

  it('refuse ces événements sans identifiant d’unité', () => {
    for (const event of [order, moved, lost]) {
      const without = { ...event } as Partial<typeof event>;
      delete (without as { unitId?: string }).unitId;
      expectInvalid(
        parseTampered(() => undefined, advanced(), [without as engine.GameEvent]),
        /événement/,
      );
    }
  });

  it.each(['H001', 'F1', 'MSL-F001', 42])('refuse l’identifiant d’unité %s', (id) => {
    for (const event of [order, moved, lost]) {
      expectInvalid(
        parseTampered(() => undefined, advanced(), [{ ...event, unitId: id } as engine.GameEvent]),
        /événement/,
      );
    }
  });

  it('refuse une sauvegarde de version 15, sans migration (AB-66)', () => {
    expect(
      parseTampered((save) => {
        save.schemaVersion = 15;
      }),
    ).toMatchObject({ ok: false, code: SaveErrorCode.UNSUPPORTED_VERSION });
  });
});
