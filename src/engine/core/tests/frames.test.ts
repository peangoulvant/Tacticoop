import { defaultConfig } from '../../config/game.config';
import { executeCommand } from '../execute-command.service';
import { initialSetup } from '../../missions/setup.service';
import type { CommandResult, GameCommand, GameState, MissionState } from '../game.types';
import { chain, closeFrames } from '../frames.service';

function state(cycle: number): MissionState {
  return { status: 'in_progress', cycle } as MissionState;
}

describe('closeFrames', () => {
  it('garde les trames antérieures et termine toujours par l’état final', () => {
    const final = state(3);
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
      { upTo: 3, state: final },
    ]);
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
