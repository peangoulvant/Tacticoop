import { defaultConfig } from '../../config/game.config';
import { executeCommand } from '../execute-command.service';
import { initialSetup } from '../../missions/setup.service';
import type { CommandResult, GameCommand, GameState, MissionState } from '../game.types';
import { chain, closeFrames } from '../frames.service';
import { observeFriend } from '../../detection/observation.service';

function state(cycle: number): MissionState {
  return { status: 'in_progress', cycle } as MissionState;
}

describe('closeFrames', () => {
  it('garde les trames antérieures et termine toujours par l’état final', () => {
    const final = state(3);
    // Une trame antérieure au même upTo que la fin (état sans événement entre deux) est conservée.
    const frames = closeFrames(
      [
        { upTo: 1, state: state(1) },
        { upTo: 3, state: state(2) },
      ],
      final,
      3,
    );
    expect(frames).toEqual([
      { upTo: 1, state: state(1) },
      { upTo: 3, state: state(2) },
      { upTo: 3, state: final },
    ]);
  });
});

describe('closeFrames : conservation des trames', () => {
  it('conserve plusieurs trames intermédiaires de même upTo, y compris au dernier événement', () => {
    const a = state(1);
    const b = state(2);
    const final = state(3);
    expect(
      closeFrames(
        [
          { upTo: 2, state: a },
          { upTo: 2, state: b },
          { upTo: 3, state: b },
        ],
        final,
        3,
      ),
    ).toEqual([
      { upTo: 2, state: a },
      { upTo: 2, state: b },
      { upTo: 3, state: b },
      { upTo: 3, state: final },
    ]);
  });

  it('n’ajoute pas de doublon quand la dernière trame est déjà l’état final', () => {
    const final = state(3);
    expect(closeFrames([{ upTo: 3, state: final }], final, 3)).toHaveLength(1);
  });

  it('chain conserve les trames sans événement entre deux jointures', () => {
    const joined = chain(
      { state: state(2), events: [], frames: [{ upTo: 0, state: state(1) }] },
      { state: state(4), events: [], frames: [{ upTo: 0, state: state(3) }] },
    );
    expect(joined.frames?.map((f) => f.state.cycle)).toEqual([1, 2, 3, 4]);
  });
});

describe('chain', () => {
  const event = { type: 'CYCLE_STARTED', cycle: 2 } as const;

  it('décale les trames de la suite et crée une trame à chaque jointure', () => {
    const joined = chain(
      { state: state(1), events: [event] },
      { state: state(3), events: [event, event], frames: [{ upTo: 1, state: state(2) }] },
    );
    expect(joined.events).toHaveLength(3);
    expect(joined.frames).toEqual([
      { upTo: 1, state: state(1) },
      { upTo: 2, state: state(2) },
      { upTo: 3, state: state(3) },
    ]);
  });

  it('admet plusieurs trames pour un même nombre d’événements (croissance au sens large)', () => {
    const joined = chain(
      { state: state(1), events: [], frames: [{ upTo: 0, state: state(1) }] },
      { state: state(2), events: [], frames: [{ upTo: 0, state: state(2) }] },
    );
    expect(joined.frames?.every((f) => f.upTo === 0)).toBe(true);
  });
});

/** Mission lancée par le moteur, avec une flotte variée pour que l'IA tire et manœuvre. */
function launched(mission: 'escort' | 'naval_combat', seed: number): MissionState {
  let current: GameState = { status: 'preparation', setup: initialSetup() };
  const commands: GameCommand[] = [
    { type: 'SELECT_MISSION', mission },
    { type: 'ADD_SHIP', shipClass: 'fremm' },
    { type: 'ADD_SHIP', shipClass: 'frigate_da' },
    { type: 'ADD_SHIP', shipClass: 'frigate_asm' },
    { type: 'LAUNCH_MISSION', seed },
  ];
  for (const command of commands) {
    const result = executeCommand(current, command, defaultConfig);
    if (!result.ok) throw new Error(result.error.message);
    current = result.state;
  }
  if (current.status !== 'in_progress') throw new Error('mission non lancée');
  return current;
}

/** Joue sans stratégie : chaque unité balaye puis termine, puis le cycle se clôt. */
function playthrough(start: MissionState, steps: number): CommandResult[] {
  const results: CommandResult[] = [];
  let current: GameState = start;
  for (let i = 0; i < steps && current.status === 'in_progress' && !current.outcome; i++) {
    const friend = current.units.find((u) => u.side === 'friend' && u.activation !== 'activated');
    const command: GameCommand =
      friend && i % 3 !== 2
        ? i % 3 === 0
          ? { type: 'SWEEP', unitId: friend.id }
          : { type: 'END_ACTIVATION', unitId: friend.id }
        : { type: 'END_CYCLE_EARLY' };
    const result = executeCommand(current, command, defaultConfig);
    if (!result.ok) {
      const fallback = executeCommand(current, { type: 'END_CYCLE_EARLY' }, defaultConfig);
      if (!fallback.ok) break;
      results.push(fallback);
      current = fallback.state;
      continue;
    }
    results.push(result);
    current = result.state;
  }
  return results;
}

describe('trames de résolution des commandes acceptées (AB-62)', () => {
  const runs = [
    ...[1, 2, 3, 4].map((seed) => playthrough(launched('naval_combat', seed), 60)),
    ...[1, 2, 3].map((seed) => playthrough(launched('escort', seed), 60)),
  ].flat();

  it('joue assez de commandes pour que l’invariant soit significatif', () => {
    expect(runs.length).toBeGreaterThan(100);
    expect(runs.some((r) => r.ok && (r.frames?.length ?? 0) > 2)).toBe(true);
  });

  it('chaque résultat se termine par son état final, avec des trames croissantes au sens large', () => {
    for (const result of runs) {
      if (!result.ok) continue;
      const frames = result.frames ?? [];
      expect(frames.length).toBeGreaterThan(0);
      expect(frames.at(-1)).toEqual({ upTo: result.events.length, state: result.state });
      expect(frames.at(-1)?.state).toBe(result.state);
      for (let i = 1; i < frames.length; i++) {
        expect(frames[i]!.upTo).toBeGreaterThanOrEqual(frames[i - 1]!.upTo);
      }
      expect(frames.every((f) => f.upTo >= 0 && f.upTo <= result.events.length)).toBe(true);
    }
  });

  it('les états intermédiaires sont cohérents avec la chronologie', () => {
    for (const result of runs) {
      if (!result.ok) continue;
      const cycles = (result.frames ?? []).map((f) => f.state.cycle);
      for (let i = 1; i < cycles.length; i++) {
        expect(cycles[i]!).toBeGreaterThanOrEqual(cycles[i - 1]!);
      }
    }
  });

  it('une clôture de cycle produit une trame par phase, pas seulement l’état final', () => {
    const closing = runs.filter(
      (r) =>
        r.ok && r.events.some((e) => e.type === 'CYCLE_STARTED') && (r.frames?.length ?? 0) > 1,
    );
    expect(closing.length).toBeGreaterThan(0);
  });
});

/** Projection connue sans le statut d'activation (« Disponible » → « Terminé »), seul changement admis. */
function withoutActivation(mission: MissionState) {
  const observed = observeFriend(mission);
  return { ...observed, units: observed.units.map((u) => ({ ...u, activation: undefined })) };
}

describe('commandes sans événement', () => {
  it('une commande acceptée sans événement ne change que le statut d’activation des unités', () => {
    // Garantit que la condition « événements non vides » de la restitution (game.store) ne masque
    // aucun changement visible : sans événement, rien à rejouer.
    const runs = [1, 2, 3].map((seed) => {
      const start = launched('naval_combat', seed);
      return playthrough(start, 40).map((result, i) => ({ result, i, start }));
    });
    expect(runs.flat().length).toBeGreaterThan(0);
    for (const run of runs) {
      let before: GameState = run[0]!.start;
      for (const { result } of run) {
        if (!result.ok) continue;
        if (result.events.length === 0 && before.status === 'in_progress') {
          expect(withoutActivation(result.state as MissionState)).toEqual(
            withoutActivation(before as MissionState),
          );
        }
        before = result.state;
      }
    }
  });
});
