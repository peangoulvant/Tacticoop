import * as engine from '../../../engine';
import { SaveErrorCode, parseSave, serializeSave } from '../save-format.service';

/*
 * Sauvegarde des projectiles, des pertes et des événements de combat (schemaVersion 7, AB-47 à
 * AB-49) : aller-retour fidèle, et refus d'un contenu incohérent.
 */

const SAVED_AT = new Date('2026-11-17T12:00:00.000Z');

/** Lance une mission de lutte navale, puis y pose un projectile en vol et une perte. */
/** Compteurs après un lancement de chaque type et de chaque camp : couvrent les numéros 001 cités. */
const USED_COUNTERS: engine.IdCounters = {
  friend: { missile: 2, torpedo: 2, decoy: 2 },
  hostile: { missile: 2, torpedo: 2, decoy: 2 },
};

function combatMission(): engine.MissionState {
  let current: engine.GameState = { status: 'preparation', setup: engine.initialSetup() };
  for (const command of [
    { type: 'SELECT_MISSION', mission: 'naval_combat' },
    { type: 'ADD_SHIP', shipClass: 'fremm' },
    { type: 'ADD_SHIP', shipClass: 'submarine' },
    { type: 'LAUNCH_MISSION', seed: 5 },
  ] as engine.GameCommand[]) {
    const result = engine.executeCommand(current, command, engine.defaultConfig);
    if (!result.ok) throw new Error(result.error.message);
    current = result.state;
  }
  if (current.status !== 'in_progress') throw new Error('mission non lancée');
  const projectile: engine.Projectile = {
    id: 'TPL-H001',
    launchNumber: 3,
    weapon: 'torpedo',
    side: 'hostile',
    launcherId: 'H050',
    launchCycle: 1,
    position: { col: 10, row: 10 },
    aimedHex: { col: 12, row: 10 },
    targetId: 'F001',
    onSuspectZone: false,
    route: [
      { col: 11, row: 10 },
      { col: 12, row: 10 },
    ],
    tracking: false,
    heading: { q: 1, r: 0 },
    autonomyLeft: 3,
    detected: true,
  };
  return {
    ...current,
    projectiles: [projectile],
    nextLaunchNumber: 4,
    idCounters: USED_COUNTERS,
    losses: [
      {
        unitId: 'H050',
        side: 'hostile',
        shipClass: 'frigate_da',
        cycle: 1,
        position: { col: 3, row: 2 },
        destroyedBy: 'friend',
      },
    ],
  };
}

type Tampered = any; // eslint-disable-line @typescript-eslint/no-explicit-any

function parseTampered(mutate: (save: Tampered) => void, events: engine.GameEvent[] = []) {
  const save = JSON.parse(serializeSave(combatMission(), events, SAVED_AT));
  mutate(save);
  return parseSave(JSON.stringify(save));
}

function expectInvalid(result: ReturnType<typeof parseSave>, detail: RegExp): void {
  expect(result).toMatchObject({ ok: false, code: SaveErrorCode.INVALID_DATA });
  expect(result.ok ? '' : result.detail).toMatch(detail);
}

describe('aller-retour du combat', () => {
  it('relit à l’identique les projectiles en vol et les pertes', () => {
    const state = combatMission();
    const result = parseSave(serializeSave(state, [], SAVED_AT));
    expect(result.ok && result.save.state).toEqual(state);
  });

  it('retrouve les épaves après une reprise (AB-52)', () => {
    const state = combatMission();
    const result = parseSave(serializeSave(state, [], SAVED_AT));
    expect(result.ok && engine.observeFriend(result.save.state).wrecks).toEqual([
      { position: { col: 3, row: 2 }, side: 'hostile' },
    ]);
  });

  it('relit une mission perdue avec sa cause', () => {
    const lost: engine.MissionState = {
      ...combatMission(),
      outcome: 'defeat',
      outcomeCause: 'all_units_destroyed',
    };
    const result = parseSave(serializeSave(lost, [], SAVED_AT));
    expect(result.ok && [result.save.state.outcome, result.save.state.outcomeCause]).toEqual([
      'defeat',
      'all_units_destroyed',
    ]);
  });

  it('relit le journal du combat', () => {
    const events: engine.GameEvent[] = [
      {
        type: 'SHOT_FIRED',
        cycle: 1,
        unitId: 'F001',
        shipClass: 'fremm',
        weapon: 'missile',
        projectileId: 'MSL-F001',
        contactId: 'C-1',
      },
      {
        type: 'SHOT_FIRED',
        cycle: 1,
        unitId: 'F001',
        shipClass: 'fremm',
        weapon: 'torpedo',
        projectileId: 'TPL-F001',
        contactId: 'C-2',
        hex: { col: 3, row: 3 },
      },
      {
        type: 'PROJECTILE_DETECTED',
        cycle: 1,
        projectileId: 'TPL-H001',
        weapon: 'torpedo',
        position: { col: 4, row: 4 },
      },
      {
        type: 'PROJECTILE_IMPACT',
        cycle: 1,
        projectileId: 'TPL-H001',
        weapon: 'torpedo',
        result: 'destroyed',
        victim: { side: 'friend', unitId: 'F001', shipClass: 'fremm' },
      },
      {
        type: 'PROJECTILE_IMPACT',
        cycle: 1,
        projectileId: 'MSL-F001',
        weapon: 'missile',
        result: 'hit',
        victim: { side: 'hostile' },
      },
      { type: 'PROJECTILE_NEUTRALISED', cycle: 1, projectileId: 'MSL-F001', weapon: 'missile' },
      { type: 'MISSION_LOST', cycle: 2, cause: 'carrier_destroyed' },
    ];
    const result = parseSave(serializeSave(combatMission(), events, SAVED_AT));
    expect(result.ok && result.save.events).toEqual(events);
  });

  it('accepte un contact dont la cible a été détruite depuis (zone de veille non expirée)', () => {
    const state = combatMission();
    const withContact: engine.MissionState = {
      ...state,
      hostileContacts: [],
      friendContacts: [
        { kind: 'suspect', id: 'C-1', cycle: 1, zone: [{ col: 20, row: 20 }], source: 'H050' },
      ],
      nextContactNumber: 2,
    };
    expect(parseSave(serializeSave(withContact, [], SAVED_AT)).ok).toBe(true);
  });
});

describe('refus d’un combat incohérent', () => {
  it.each([
    ['une arme inconnue', (s: Tampered) => (s.state.projectiles[0].weapon = 'canon'), /arme/],
    ['un camp inconnu', (s: Tampered) => (s.state.projectiles[0].side = 'neutre'), /camp/],
    ['un identifiant altéré', (s: Tampered) => (s.state.projectiles[0].id = 'P-9'), /identifiant/],
    [
      'une trajectoire hors carte',
      (s: Tampered) => (s.state.projectiles[0].route = [{ col: 99, row: 0 }]),
      /trajectoire/,
    ],
    [
      'une position hors carte',
      (s: Tampered) => (s.state.projectiles[0].position = { col: 99, row: 0 }),
      /trajectoire/,
    ],
    [
      'un cap illisible',
      (s: Tampered) => (s.state.projectiles[0].heading = { q: 5, r: 0 }),
      /état invalide/,
    ],
    [
      'une autonomie négative',
      (s: Tampered) => (s.state.projectiles[0].autonomyLeft = -1),
      /état invalide/,
    ],
    [
      'un drapeau illisible',
      (s: Tampered) => (s.state.projectiles[0].detected = 'oui'),
      /état invalide/,
    ],
    [
      'un compteur de lancement dépassé',
      (s: Tampered) => (s.state.nextLaunchNumber = 3),
      /compteur/,
    ],
    ['un compteur nul', (s: Tampered) => (s.state.nextLaunchNumber = 0), /compteur/],
    ['des projectiles illisibles', (s: Tampered) => (s.state.projectiles = {}), /projectiles/],
    ['une perte sans case', (s: Tampered) => (s.state.losses[0].position = null), /perte/],
    [
      'une perte hors de la carte',
      (s: Tampered) => (s.state.losses[0].position = { col: 999, row: 0 }),
      /perte/,
    ],
    ['une perte sans auteur', (s: Tampered) => (s.state.losses[0].destroyedBy = 'autre'), /perte/],
    ['une perte illisible', (s: Tampered) => (s.state.losses = [{ unitId: 4 }]), /perte/],
    [
      'une perte en double',
      (s: Tampered) => s.state.losses.push({ ...s.state.losses[0] }),
      /double/,
    ],
  ])('refuse %s', (_name, mutate, detail) => {
    expectInvalid(parseTampered(mutate), detail);
  });

  it('refuse une perte dont l’unité est encore en jeu', () => {
    expectInvalid(
      parseTampered((s) => (s.state.losses[0].unitId = s.state.units[0].id)),
      /perte/,
    );
  });

  it('refuse un résultat sans cause, une cause sans résultat, ou une cause d’un autre résultat', () => {
    expectInvalid(
      parseTampered((s) => (s.state.outcome = 'victory')),
      /cause/,
    );
    expectInvalid(
      parseTampered((s) => (s.state.outcomeCause = 'carrier_arrived')),
      /cause/,
    );
    expectInvalid(
      parseTampered((s) => {
        s.state.outcome = 'defeat';
        s.state.outcomeCause = 'hostile_fleet_destroyed';
      }),
      /cause/,
    );
  });

  it('accepte le composant hors service d’une unité alliée touchée, et le refuse ailleurs (AB-54)', () => {
    const friend: engine.GameEvent = {
      type: 'PROJECTILE_IMPACT',
      cycle: 1,
      projectileId: 'MSL-F001',
      weapon: 'missile',
      result: 'hit',
      victim: { side: 'friend', unitId: 'F001', shipClass: 'fremm' },
      componentDisabled: 'sensors',
    };
    const roundTrip = parseSave(serializeSave(combatMission(), [friend], SAVED_AT));
    expect(roundTrip.ok && roundTrip.save.events).toEqual([friend]);
    const tamper = (mutate: (e: Tampered) => void) =>
      parseTampered((s) => mutate(s.events[0]), [structuredClone(friend)]);
    expectInvalid(
      tamper((e) => (e.componentDisabled = 'radar')),
      /événement/,
    );
    expectInvalid(
      tamper((e) => (e.victim = { side: 'hostile' })),
      /événement/,
    );
    expectInvalid(
      tamper((e) => (e.result = 'missed')),
      /événement/,
    );
  });

  it('fait l’aller-retour des événements de réparation et de coque, et refuse leurs altérations (AB-54)', () => {
    const repaired: engine.GameEvent = {
      type: 'COMPONENT_REPAIRED',
      cycle: 2,
      unitId: 'F001',
      shipClass: 'fremm',
      component: 'weapon-system',
    };
    const hull: engine.GameEvent = {
      type: 'HULL_DAMAGED',
      cycle: 2,
      unitId: 'F001',
      shipClass: 'fremm',
      hpLost: 10,
      destroyed: false,
    };
    const result = parseSave(serializeSave(combatMission(), [repaired, hull], SAVED_AT));
    expect(result.ok && result.save.events).toEqual([repaired, hull]);
    const tamper = (event: engine.GameEvent, mutate: (e: Tampered) => void) =>
      parseTampered((s) => mutate(s.events[0]), [structuredClone(event)]);
    expectInvalid(
      tamper(repaired, (e) => (e.component = 'radar')),
      /événement/,
    );
    expectInvalid(
      tamper(hull, (e) => (e.destroyed = 'oui')),
      /événement/,
    );
    expectInvalid(
      tamper(hull, (e) => (e.hpLost = -1)),
      /événement/,
    );
  });

  it('fait l’aller-retour des tentatives d’interception, et refuse leurs altérations (AB-59)', () => {
    const attempted: engine.GameEvent = {
      type: 'INTERCEPTION_ATTEMPTED',
      cycle: 2,
      unitId: 'F001',
      shipClass: 'frigate_da',
      projectileId: 'MSL-H001',
      intercepted: true,
    };
    const lost: engine.GameEvent = {
      type: 'PROJECTILE_SIGNAL_LOST',
      cycle: 2,
      unitId: 'F002',
      projectileId: 'MSL-H001',
      weapon: 'missile',
      shipClass: 'fremm',
    };
    const result = parseSave(serializeSave(combatMission(), [attempted, lost], SAVED_AT));
    expect(result.ok && result.save.events).toEqual([attempted, lost]);
    expectInvalid(
      parseTampered((s) => (s.events[0].shipClass = 'yacht'), [structuredClone(lost)]),
      /événement/,
    );
    const tamper = (mutate: (e: Tampered) => void) =>
      parseTampered((s) => mutate(s.events[0]), [structuredClone(attempted)]);
    expectInvalid(
      tamper((e) => (e.intercepted = 'oui')),
      /événement/,
    );
    expectInvalid(
      tamper((e) => (e.projectileId = 'missile')),
      /événement/,
    );
  });

  it('refuse des munitions de défense ou des tentatives d’interception altérées (AB-59)', () => {
    expectInvalid(
      parseTampered((s) => (s.state.units[0].defenseAmmo = -1)),
      /valeurs numériques/,
    );
    expectInvalid(
      parseTampered((s) => (s.state.units[0].defenseAttempts = { cycle: 1, projectileIds: ['x'] })),
      /interception/,
    );
    expectInvalid(
      parseTampered(
        (s) =>
          (s.state.units[0].defenseAttempts = {
            cycle: 1,
            projectileIds: ['MSL-H001', 'MSL-H001'],
          }),
      ),
      /interception/,
    );
    expectInvalid(
      parseTampered((s) => delete s.state.units[0].defenseAttempts),
      /interception/,
    );
  });

  it('fait l’aller-retour des leurres en place et refuse leurs altérations (AB-60)', () => {
    const decoy: engine.Decoy = {
      id: 'L-F001',
      ownerId: 'F001',
      side: 'friend',
      weapon: 'torpedo',
      shipClass: 'fremm',
      position: { col: 4, row: 4 },
      lastCycle: 4,
      testedProjectileIds: ['TPL-H001'],
    };
    const state = { ...combatMission(), decoys: [decoy] };
    const result = parseSave(serializeSave(state, [], SAVED_AT));
    expect(result.ok && result.save.state.decoys).toEqual([decoy]);
    const tamper = (mutate: (d: Tampered) => void) =>
      parseSave(
        JSON.stringify(
          (() => {
            const save = JSON.parse(serializeSave(state, [], SAVED_AT));
            mutate(save.state.decoys[0]);
            return save;
          })(),
        ),
      );
    expectInvalid(
      tamper((d) => (d.weapon = 'canon')),
      /leurre/,
    );
    expectInvalid(
      tamper((d) => (d.position = { col: 99, row: 0 })),
      /leurre/,
    );
    expectInvalid(
      tamper((d) => (d.testedProjectileIds = ['x'])),
      /testés/,
    );
    expectInvalid(
      tamper((d) => (d.testedProjectileIds = ['TPL-H001', 'TPL-H001'])),
      /testés/,
    );
    expectInvalid(
      tamper((d) => (d.lastCycle = 0)),
      /leurre/,
    );
    expectInvalid(
      tamper((d) => delete d.ownerId),
      /leurre/,
    );
    expectInvalid(
      parseTampered((s) => (s.state.decoys = [s.state.decoys[0] ?? decoy, decoy, decoy])),
      /leurre/,
    );
    expectInvalid(
      parseTampered((s) => delete s.state.decoys),
      /leurres illisibles/,
    );
  });

  it('refuse des stocks de leurres altérés et fait l’aller-retour des événements de leurre (AB-60)', () => {
    expectInvalid(
      parseTampered((s) => (s.state.units[0].decoys = { missile: -1, torpedo: 0 })),
      /stocks de leurres/,
    );
    expectInvalid(
      parseTampered((s) => delete s.state.units[0].decoys),
      /stocks de leurres/,
    );
    const deployed: engine.GameEvent = {
      type: 'DECOY_DEPLOYED',
      cycle: 2,
      unitId: 'F001',
      shipClass: 'fremm',
      weapon: 'missile',
      decoyId: 'L-F001',
      hex: { col: 3, row: 3 },
    };
    const diverted: engine.GameEvent = {
      type: 'DECOY_DIVERTED',
      cycle: 2,
      projectileId: 'TPL-H001',
      decoyId: 'L-F001',
      weapon: 'torpedo',
      shipClass: 'fremm',
    };
    const result = parseSave(serializeSave(combatMission(), [deployed, diverted], SAVED_AT));
    expect(result.ok && result.save.events).toEqual([deployed, diverted]);
    expectInvalid(
      parseTampered((s) => (s.events[0].weapon = 'canon'), [structuredClone(deployed)]),
      /événement/,
    );
    expectInvalid(
      parseTampered((s) => (s.events[0].projectileId = 'x'), [structuredClone(diverted)]),
      /événement/,
    );
  });

  it('refuse un événement de combat altéré', () => {
    const bad: engine.GameEvent = {
      type: 'PROJECTILE_IMPACT',
      cycle: 1,
      projectileId: 'MSL-F001',
      weapon: 'missile',
      result: 'hit',
      victim: { side: 'hostile' },
    };
    const tamper = (mutate: (e: Tampered) => void) =>
      parseTampered((s) => mutate(s.events[0]), [structuredClone(bad)]);
    expectInvalid(
      tamper((e) => (e.result = 'grazed')),
      /événement/,
    );
    expectInvalid(
      tamper((e) => (e.victim = { side: 'hostile', type: 'frigate' })),
      /événement/,
    );
    expectInvalid(
      tamper((e) => (e.victim = { side: 'friend' })),
      /événement/,
    );
    expectInvalid(
      tamper((e) => (e.projectileId = 'X-1')),
      /événement/,
    );
    expectInvalid(
      tamper((e) => (e.weapon = 'canon')),
      /événement/,
    );
  });

  it('refuse une fin de mission sans cause connue dans le journal', () => {
    const lost: engine.GameEvent = { type: 'MISSION_LOST', cycle: 1, cause: 'all_units_destroyed' };
    expectInvalid(
      parseTampered((s) => (s.events[0].cause = 'abandon'), [lost]),
      /événement/,
    );
  });
});

/**
 * Escorte perdue par le moteur : une torpille ennemie, certaine de toucher et de détruire, atteint
 * le porte-avions immobilisé à la clôture du cycle (AB-03.2).
 */
function carrierDestroyedMission(): engine.MissionState {
  let current: engine.GameState = { status: 'preparation', setup: engine.initialSetup() };
  for (const command of [
    { type: 'SELECT_MISSION', mission: 'escort' },
    { type: 'ADD_SHIP', shipClass: 'fremm' },
    { type: 'LAUNCH_MISSION', seed: 5 },
  ] as engine.GameCommand[]) {
    const result = engine.executeCommand(current, command, engine.defaultConfig);
    if (!result.ok) throw new Error(result.error.message);
    current = result.state;
  }
  if (current.status !== 'in_progress' || !current.carrierNavigation) {
    throw new Error('mission non lancée');
  }
  const carrier = current.units.find((u) => u.shipClass === 'carrier');
  if (!carrier) throw new Error('porte-avions absent');
  const config = structuredClone(engine.defaultConfig);
  config.combat.weapons.torpedo.impactProbability = 1;
  config.combat.weapons.torpedo.damage = { min: carrier.hp, max: carrier.hp };
  const torpedo: engine.Projectile = {
    id: 'TPL-H001',
    launchNumber: 1,
    weapon: 'torpedo',
    side: 'hostile',
    launcherId: 'H001',
    launchCycle: 1,
    position: { col: carrier.position.col - 1, row: carrier.position.row },
    aimedHex: carrier.position,
    targetId: carrier.id,
    onSuspectZone: false,
    route: [carrier.position],
    tracking: false,
    heading: null,
    autonomyLeft: 3,
    detected: false,
  };
  const staged: engine.MissionState = {
    ...current,
    carrierNavigation: { ...current.carrierNavigation, mode: 'stop' },
    projectiles: [torpedo],
    nextLaunchNumber: 2,
    idCounters: USED_COUNTERS,
  };
  const result = engine.executeCommand(staged, { type: 'END_CYCLE_EARLY' }, config);
  if (!result.ok || result.state.status !== 'in_progress') throw new Error('clôture refusée');
  return result.state;
}

describe('escorte perdue par la destruction du porte-avions (AB-03.2)', () => {
  it('relit à l’identique la mission, qui reste terminée', () => {
    const lost = carrierDestroyedMission();
    expect([lost.outcome, lost.outcomeCause]).toEqual(['defeat', 'carrier_destroyed']);
    expect(lost.units.some((u) => u.shipClass === 'carrier')).toBe(false);
    const result = parseSave(serializeSave(lost, [], SAVED_AT));
    expect(result.ok && result.save.state).toEqual(lost);
    const refused =
      result.ok &&
      engine.executeCommand(result.save.state, { type: 'END_CYCLE_EARLY' }, engine.defaultConfig);
    expect(refused).toMatchObject({ ok: false, error: { code: 'MISSION_ENDED' } });
  });

  it.each([
    [
      'sans issue : la mission est en cours',
      (s: Tampered) => ((s.state.outcome = null), (s.state.outcomeCause = null)),
    ],
    [
      'avec une autre cause de défaite',
      (s: Tampered) => (s.state.outcomeCause = 'all_escorts_destroyed'),
    ],
    ['sans perte du porte-avions consignée', (s: Tampered) => (s.state.losses = [])],
  ])('refuse un porte-avions absent %s', (_label, mutate) => {
    const save = JSON.parse(serializeSave(carrierDestroyedMission(), [], SAVED_AT));
    mutate(save);
    expectInvalid(parseSave(JSON.stringify(save)), /porte-avions incohérent/);
  });
});

/**
 * Combat joué par le moteur : balayage et tir de la FREMM, leurre de la frégate DA, puis deux clôtures de cycle (l'IA joue à
 * chaque clôture). Renvoie chaque état sans activation en cours avec le journal cumulé à cet instant.
 */
function playedCombat(distance = 2): {
  snapshots: { state: engine.MissionState; events: engine.GameEvent[] }[];
  config: engine.GameConfig;
} {
  let current: engine.GameState = { status: 'preparation', setup: engine.initialSetup() };
  for (const command of [
    { type: 'SELECT_MISSION', mission: 'naval_combat' },
    { type: 'ADD_SHIP', shipClass: 'fremm' },
    { type: 'ADD_SHIP', shipClass: 'frigate_da' },
    { type: 'LAUNCH_MISSION', seed: 5 },
  ] as engine.GameCommand[]) {
    const result = engine.executeCommand(current, command, engine.defaultConfig);
    if (!result.ok) throw new Error(result.error.message);
    current = result.state;
  }
  if (current.status !== 'in_progress') throw new Error('mission non lancée');
  const fremm = current.units.find((u) => u.shipClass === 'fremm');
  const hostile = current.units.find((u) => u.side === 'hostile');
  if (!fremm || !hostile) throw new Error('unités absentes');
  // Un ennemi à `distance` cases de la FREMM : le balayage l'identifie, la torpille l'atteint.
  const target = { col: fremm.position.col + distance, row: fremm.position.row };
  const config = structuredClone(engine.defaultConfig);
  const detection = config.ships.fremm.detection;
  if (detection) detection.sweepProbability = 1;
  Object.assign(config.combat.weapons.torpedo, {
    impactProbability: 1,
    componentFailureProbability: 1,
    damage: { min: 20, max: 20 },
  });
  let mission: engine.MissionState = {
    ...current,
    units: current.units.map((u) => (u.id === hostile.id ? { ...u, position: target } : u)),
  };
  const events: engine.GameEvent[] = [];
  const snapshots: { state: engine.MissionState; events: engine.GameEvent[] }[] = [];
  const play = (command: engine.GameCommand) => {
    const result = engine.executeCommand(mission, command, config);
    if (!result.ok || result.state.status !== 'in_progress')
      throw new Error(`${command.type} refusé`);
    mission = result.state;
    events.push(...result.events);
    if (!mission.units.some((u) => u.activation === 'in_progress')) {
      snapshots.push({ state: mission, events: [...events] });
    }
  };
  const unitId = fremm.id;
  play({ type: 'SWEEP', unitId });
  const [candidate] = engine.shotCandidates(
    mission,
    mission.units.find((u) => u.id === unitId)!,
    'torpedo',
    config,
  );
  if (!candidate) throw new Error('aucune cible de tir');
  play({ type: 'FIRE', unitId, weapon: 'torpedo', target: { contactId: candidate.contactId } });
  // Le tir prend le créneau tactique de la FREMM : le leurre est déployé par la frégate DA.
  play({ type: 'END_ACTIVATION', unitId });
  const escort = mission.units.find((u) => u.shipClass === 'frigate_da')!;
  const [hex] = engine.deployableHexes(mission.map, escort, config);
  if (!hex) throw new Error('aucun hexagone de leurre');
  play({ type: 'DEPLOY_DECOY', unitId: escort.id, weapon: 'missile', hex });
  play({ type: 'END_ACTIVATION', unitId: escort.id });
  play({ type: 'END_CYCLE_EARLY' });
  play({ type: 'END_CYCLE_EARLY' });
  return { snapshots, config };
}

describe('combat joué par le moteur', () => {
  it('relit à l’identique chaque état sans activation en cours, journal compris', () => {
    const { snapshots } = playedCombat();
    expect(snapshots.length).toBeGreaterThan(1);
    // Le scénario exerce bien le combat : tir, leurre et clôtures sont au journal.
    const types = snapshots.at(-1)!.events.map((e) => e.type);
    expect(types).toEqual(
      expect.arrayContaining(['SWEEP_PERFORMED', 'SHOT_FIRED', 'DECOY_DEPLOYED', 'CYCLE_STARTED']),
    );
    for (const { state, events } of snapshots) {
      const result = parseSave(serializeSave(state, events, SAVED_AT));
      expect(result.ok ? null : result.detail).toBeNull();
      expect(result.ok && [result.save.state, result.save.events]).toEqual([state, events]);
    }
  });
});

describe('cap d’une torpille : six directions voisines (AB-47)', () => {
  it.each([
    ['un cap nul (0, 0)', { q: 0, r: 0 }],
    ['un cap diagonal (1, 1)', { q: 1, r: 1 }],
    ['un cap diagonal (−1, −1)', { q: -1, r: -1 }],
    ['un cap non entier', { q: 0.5, r: 0 }],
  ])('refuse %s', (_name, heading) => {
    expectInvalid(
      parseTampered((s) => (s.state.projectiles[0].heading = heading)),
      /état invalide/,
    );
  });

  it('accepte chacune des six directions comme cap', () => {
    for (const direction of engine.AXIAL_DIRECTIONS) {
      const result = parseTampered((s) => (s.state.projectiles[0].heading = { ...direction }));
      expect(result.ok).toBe(true);
    }
  });
});

/** Fait du projectile de la sauvegarde un missile valide : ligne droite jusqu'à la case visée. */
function asMissile(p: Tampered): void {
  p.weapon = 'missile';
  p.id = 'MSL-H001';
  p.heading = null;
  p.autonomyLeft = null;
  p.tracking = false;
  p.targetId = null;
}

describe('invariants des projectiles selon leur arme (AB-47)', () => {
  it('relit un missile valide', () => {
    expect(parseTampered((s) => asMissile(s.state.projectiles[0])).ok).toBe(true);
  });

  it.each([
    ['un cap', (p: Tampered) => (p.heading = { q: 1, r: 0 })],
    ['une autonomie', (p: Tampered) => (p.autonomyLeft = 3)],
    ['un autodirecteur', (p: Tampered) => ((p.tracking = true), (p.targetId = 'x'))],
    ['une cible désignée', (p: Tampered) => (p.targetId = 'F001')],
    ['aucun trajet restant', (p: Tampered) => (p.route = [])],
    [
      'une ligne qui n’arrive pas à la case visée',
      (p: Tampered) => (p.aimedHex = { col: 3, row: 3 }),
    ],
  ])('refuse un missile avec %s', (_name, mutate) => {
    expectInvalid(
      parseTampered((s) => {
        asMissile(s.state.projectiles[0]);
        mutate(s.state.projectiles[0]);
      }),
      /incohérent/,
    );
  });

  it.each([
    ['sans autonomie (null)', (p: Tampered) => (p.autonomyLeft = null)],
    ['avec une autonomie épuisée (0)', (p: Tampered) => (p.autonomyLeft = 0)],
    [
      'avec plus d’autonomie que l’arme',
      (p: Tampered) => (p.autonomyLeft = engine.defaultConfig.combat.weapons.torpedo.autonomy! + 1),
    ],
    ['sans trajet ni cap', (p: Tampered) => ((p.route = []), (p.heading = null))],
    ['sur zone suspecte avec une cible désignée', (p: Tampered) => (p.onSuspectZone = true)],
    ['qui suit une cible sans cap', (p: Tampered) => ((p.tracking = true), (p.heading = null))],
    ['qui suit sans cible désignée', (p: Tampered) => ((p.tracking = true), (p.targetId = null))],
  ])('refuse une torpille %s', (_name, mutate) => {
    expectInvalid(
      parseTampered((s) => mutate(s.state.projectiles[0])),
      /incohérent/,
    );
  });

  it.each([
    ['un trajet qui saute une case', [{ col: 14, row: 10 }]],
    [
      'un trajet qui ne part pas d’un voisin de la position',
      [
        { col: 13, row: 10 },
        { col: 14, row: 10 },
      ],
    ],
  ])('refuse %s', (_name, route) => {
    expectInvalid(
      parseTampered((s) => (s.state.projectiles[0].route = route)),
      /incohérent/,
    );
  });

  it('accepte une torpille qui suit sa cible désignée après un premier pas', () => {
    const result = parseTampered((s) => {
      s.state.projectiles[0].tracking = true;
      s.state.projectiles[0].heading = { q: 1, r: 0 };
    });
    expect(result.ok).toBe(true);
  });

  it('accepte une torpille sans trajet restant qui garde son cap', () => {
    const result = parseTampered((s) => {
      s.state.projectiles[0].route = [];
      s.state.projectiles[0].heading = { q: 1, r: 0 };
    });
    expect(result.ok).toBe(true);
  });
});

describe('reprise en plein combat', () => {
  it('une partie reprise avec un projectile en vol se poursuit comme l’originale, refus compris', () => {
    // Ennemi à la portée de la torpille : elle reste en vol sur plusieurs actions.
    const { snapshots, config } = playedCombat(4);
    const inFlight = snapshots.filter(({ state }) => state.projectiles.length > 0);
    expect(inFlight.length).toBeGreaterThan(0);
    const { state, events } = inFlight.at(-1)!;
    const restored = parseSave(serializeSave(state, events, SAVED_AT));
    if (!restored.ok) throw new Error(restored.detail);
    // La FREMM a déjà été activée : un nouveau balayage est refusé ; puis le cycle se clôt, et la
    // torpille en vol atteint sa cible.
    const play = (from: engine.MissionState) => {
      const refused = engine.executeCommand(
        from,
        {
          type: 'SWEEP',
          unitId: restored.save.state.units.find((u) => u.shipClass === 'fremm')!.id,
        },
        config,
      );
      const closed = engine.executeCommand(from, { type: 'END_CYCLE_EARLY' }, config);
      return [refused, closed];
    };
    expect(play(restored.save.state)).toEqual(play(state));
  });
});
