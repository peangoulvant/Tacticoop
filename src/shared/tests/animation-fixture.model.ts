import * as engine from '../../engine';
import type { Resolution } from '../../store/game.store';

/*
 * Scénario d'essai de la restitution animée : une frégate DA (F001) et un sous-marin (F002) alliés
 * sur mer libre, un missile hostile déjà en vol à deux cases de la frégate. Un balayage du
 * sous-marin déclenche la progression du missile : l'action, puis l'interception ou l'impact.
 */

export const FRIGATE_HEX = { col: 6, row: 6 };
export const SUBMARINE_HEX = { col: 3, row: 9 };
export const SEA = { width: 20, height: 14, terrain: Array(20 * 14).fill('sea') } as engine.GameMap;

/** Mission lancée par le moteur, comme l'application. */
export function launchedMission(): engine.MissionState {
  let state: engine.GameState = { status: 'preparation', setup: engine.initialSetup() };
  for (const command of [
    { type: 'SELECT_MISSION', mission: 'naval_combat' },
    { type: 'ADD_SHIP', shipClass: 'frigate_da' },
    { type: 'ADD_SHIP', shipClass: 'submarine' },
    { type: 'LAUNCH_MISSION', seed: 3 },
  ] satisfies engine.GameCommand[]) {
    const result = engine.executeCommand(state, command, engine.defaultConfig);
    if (!result.ok) throw new Error(result.error.message);
    state = result.state;
  }
  if (state.status !== 'in_progress') throw new Error('mission non lancée');
  return state;
}

/** Mission sur mer libre avec un missile hostile en vol vers la frégate ; `rngState` fixe le tirage. */
export function missileMission(rngState: number): engine.MissionState {
  const base = launchedMission();
  const [frigate, submarine] = base.units.filter((u) => u.side === 'friend');
  const hostile = base.units.find((u) => u.side === 'hostile')!;
  const missile = {
    id: 'MSL-H001',
    launchNumber: 1,
    weapon: 'missile',
    side: 'hostile',
    launcherId: hostile.id,
    launchCycle: 1,
    position: { col: 8, row: 6 },
    aimedHex: FRIGATE_HEX,
    targetId: null,
    onSuspectZone: false,
    route: [{ col: 7, row: 6 }, FRIGATE_HEX],
    tracking: false,
    heading: null,
    autonomyLeft: null,
    detected: true,
  } as engine.Projectile;
  return {
    ...base,
    map: SEA,
    rngState,
    projectiles: [missile],
    units: base.units.map((u) => {
      if (u.id === frigate!.id) return { ...u, position: FRIGATE_HEX };
      if (u.id === submarine!.id) return { ...u, position: SUBMARINE_HEX };
      return u.id === hostile.id ? { ...u, position: { col: 18, row: 12 } } : u;
    }),
  };
}

/** Résolution du balayage du sous-marin sur `mission`, telle que le store la publie. */
export function sweepResolution(mission: engine.MissionState): Resolution {
  const submarine = mission.units.find((u) => u.shipClass === 'submarine')!;
  const result = engine.executeCommand(
    mission,
    { type: 'SWEEP', unitId: submarine.id },
    engine.defaultConfig,
  );
  if (!result.ok || !result.frames) throw new Error('balayage refusé');
  return { id: 1, before: mission, events: result.events, frames: result.frames };
}

/** Premier tirage pour lequel le missile touche la frégate (PV perdus à la deuxième étape). */
export function rngStateWhereMissileHits(): number {
  for (let seed = 1; seed < 400; seed++) {
    const resolution = sweepResolution(missileMission(seed));
    const hit = resolution.events.some(
      (e) => e.type === 'PROJECTILE_IMPACT' && e.victim.side === 'friend' && e.result !== 'missed',
    );
    if (hit) return seed;
  }
  throw new Error('aucun tirage ne convient');
}

/**
 * Mission dont la seule unité alliée (la frégate, 1 PV) périt sous le missile hostile : le balayage
 * de la frégate déclare la défaite dans la même résolution que l'impact.
 */
export function lethalMissileMission(rngState: number): engine.MissionState {
  const base = missileMission(rngState);
  return {
    ...base,
    units: base.units
      .filter((u) => u.side === 'hostile' || u.shipClass === 'frigate_da')
      .map((u) => (u.shipClass === 'frigate_da' ? { ...u, hp: 1 } : u)),
  };
}

/** Premier tirage pour lequel le balayage de la frégate conduit à la défaite. */
export function rngStateWhereMissileKills(): number {
  for (let seed = 1; seed < 400; seed++) {
    const mission = lethalMissileMission(seed);
    const frigate = mission.units.find((u) => u.shipClass === 'frigate_da')!;
    const result = engine.executeCommand(
      mission,
      { type: 'SWEEP', unitId: frigate.id },
      engine.defaultConfig,
    );
    if (result.ok && (result.state as engine.MissionState).outcome === 'defeat') return seed;
  }
  throw new Error('aucun tirage ne convient');
}
