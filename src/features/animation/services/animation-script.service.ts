import * as engine from '../../../engine';
import type { Resolution } from '../../../store/game.store';
import type { AnimationActor, AnimationStep } from '../../../shared/animation.types';
import {
  DESTROYED_IMPACT_MS,
  EVENT_DURATION_MS,
  GLIDE,
  MOVE,
  SETTLE_MS,
  travelMs,
} from './animation-duration.config';

/*
 * Script de la restitution animée (AB-62), construit à partir des **trames réellement calculées
 * par le moteur** : aucune logique d'état n'est refaite ici. Une trame donne une étape ; les
 * événements de sa tranche et la différence entre deux projections observées (`observeFriend`)
 * décident des éléments visuels. Aucune donnée n'est prise dans l'état brut : un navire ou un
 * projectile hostile non connu n'a ni acteur ni durée (brouillard de guerre, A7).
 */

type Observation = engine.FriendObservation;
type Visual = { actors: AnimationActor[]; durationMs: number };
type EventOf<T extends engine.GameEvent['type']> = Extract<engine.GameEvent, { type: T }>;

/** Position d'une unité alliée connue, ou `null`. */
function unitHex(observation: Observation, unitId: string): engine.Hex | null {
  return observation.units.find((u) => u.id === unitId)?.position ?? null;
}

/** Dernière position connue d'un projectile, dans l'une ou l'autre des projections. */
function projectileHex(
  previous: Observation,
  current: Observation,
  projectileId: string,
): engine.Hex | null {
  const known =
    previous.projectiles.find((p) => p.id === projectileId) ??
    current.projectiles.find((p) => p.id === projectileId);
  return known?.position ?? null;
}

function burst(
  hex: engine.Hex | null,
  tone: Extract<AnimationActor, { kind: 'burst' }>['tone'],
  ms: number,
): Visual {
  return { actors: hex ? [{ kind: 'burst', hex, tone, ms }] : [], durationMs: ms };
}

interface Context {
  previous: Observation;
  current: Observation;
  /** Événements de la tranche de la trame (pour retrouver, par exemple, où un projectile a été détecté). */
  slice: readonly engine.GameEvent[];
}

/**
 * Case où le projectile du joueur touche un navire hostile, d'après son tracé connu : la première
 * case d'un contact identifié, sinon la case visée (fin du tracé). `null` si le tracé est inconnu.
 */
function hostileImpactHex(previous: Observation, projectileId: string): engine.Hex | null {
  const route = previous.projectiles.find((p) => p.id === projectileId)?.route ?? [];
  const onContact = route.find((hex) =>
    previous.contacts.some((c) => c.kind === 'identified' && engine.sameHex(c.position, hex)),
  );
  return onContact ?? route.at(-1) ?? null;
}

/**
 * Vol final d'un projectile qui disparaît en touchant une unité connue : il n'est plus dans la
 * projection de la trame, donc `glides()` ne le voit pas. Départ : sa dernière position connue, ou
 * la case de sa détection dans la même tranche ; sans départ connu, pas de vol.
 */
function approach(event: EventOf<'PROJECTILE_IMPACT'>, target: engine.Hex | null, ctx: Context) {
  const { previous, slice } = ctx;
  const detected = slice.find(
    (e): e is EventOf<'PROJECTILE_DETECTED'> =>
      e.type === 'PROJECTILE_DETECTED' && e.projectileId === event.projectileId,
  );
  const from =
    previous.projectiles.find((p) => p.id === event.projectileId)?.position ?? detected?.position;
  if (!from || !target || engine.sameHex(from, target)) return null;
  const ms = travelMs(engine.hexDistance(from, target), GLIDE);
  const side = previous.projectiles.find((p) => p.id === event.projectileId)?.side ?? 'hostile';
  return {
    kind: 'glide',
    projectileId: event.projectileId,
    weapon: event.weapon,
    side,
    from,
    to: target,
    ms,
  } as const;
}

/**
 * Élément visuel et durée de chaque événement. Le type `Record` oblige à traiter **tous** les
 * événements : en ajouter un au moteur sans son entrée ne compile pas.
 */
const visuals: { [T in engine.GameEvent['type']]: (event: EventOf<T>, ctx: Context) => Visual } = {
  MISSION_LAUNCHED: () => ({ actors: [], durationMs: EVENT_DURATION_MS.MISSION_LAUNCHED }),
  UNIT_MOVED: (event) => moveVisual(event.unitId, event.from, event.to),
  UNIT_IMMOBILISED: (event, { current }) =>
    burst(unitHex(current, event.unitId), 'neutral', EVENT_DURATION_MS.UNIT_IMMOBILISED),
  CYCLE_STARTED: () => ({ actors: [], durationMs: EVENT_DURATION_MS.CYCLE_STARTED }),
  CARRIER_ORDERED: (event, { current }) =>
    burst(unitHex(current, event.unitId), 'neutral', EVENT_DURATION_MS.CARRIER_ORDERED),
  CARRIER_MOVED: (event) => moveVisual(event.unitId, event.from, event.to),
  CONTACT_DETECTED: (event) => ({
    actors: [{ kind: 'zone', hexes: event.zone, ms: EVENT_DURATION_MS.CONTACT_DETECTED }],
    durationMs: EVENT_DURATION_MS.CONTACT_DETECTED,
  }),
  SWEEP_PERFORMED: (event, { current }) => {
    const hex = unitHex(current, event.unitId);
    const radius = engine.defaultConfig.ships[event.shipClass].detection?.sweepRange ?? 3;
    const ms = EVENT_DURATION_MS.SWEEP_PERFORMED;
    return { actors: hex ? [{ kind: 'ring', hex, radius, ms }] : [], durationMs: ms };
  },
  SHOT_FIRED: (event, { current }) =>
    burst(unitHex(current, event.unitId), 'launch', EVENT_DURATION_MS.SHOT_FIRED),
  PROJECTILE_DETECTED: (event) =>
    burst(event.position, 'neutral', EVENT_DURATION_MS.PROJECTILE_DETECTED),
  PROJECTILE_IMPACT: (event, ctx) => {
    const { previous, current } = ctx;
    const victim = event.victim;
    const target =
      victim.side === 'friend'
        ? (unitHex(previous, victim.unitId) ?? unitHex(current, victim.unitId))
        : (hostileImpactHex(previous, event.projectileId) ??
          projectileHex(previous, current, event.projectileId));
    const destroyed = event.result === 'destroyed';
    const ms = destroyed ? DESTROYED_IMPACT_MS : EVENT_DURATION_MS.PROJECTILE_IMPACT;
    const tone = destroyed ? 'destroyed' : event.result === 'hit' ? 'impact' : 'neutral';
    // Le projectile est vu en vol jusqu'à sa cible, puis l'éclat éclot à son arrivée.
    const flight = approach(event, target, ctx);
    const hit = burst(target, tone, ms);
    if (!flight) return hit;
    const [impact] = hit.actors;
    return {
      actors: [flight, ...(impact?.kind === 'burst' ? [{ ...impact, delayMs: flight.ms }] : [])],
      durationMs: flight.ms + ms,
    };
  },
  PROJECTILE_NEUTRALISED: (event, { previous, current }) =>
    burst(
      projectileHex(previous, current, event.projectileId),
      'neutral',
      EVENT_DURATION_MS.PROJECTILE_NEUTRALISED,
    ),
  DECOY_DEPLOYED: (event) => burst(event.hex, 'decoy', EVENT_DURATION_MS.DECOY_DEPLOYED),
  DECOY_DIVERTED: (event, { previous, current }) => {
    const decoy =
      previous.decoys.find((d) => d.id === event.decoyId) ??
      current.decoys.find((d) => d.id === event.decoyId);
    return burst(decoy?.position ?? null, 'decoy', EVENT_DURATION_MS.DECOY_DIVERTED);
  },
  PROJECTILE_SIGNAL_LOST: (event, { previous, current }) =>
    burst(
      projectileHex(previous, current, event.projectileId),
      'neutral',
      EVENT_DURATION_MS.PROJECTILE_SIGNAL_LOST,
    ),
  INTERCEPTION_ATTEMPTED: (event, { current }) =>
    burst(
      unitHex(current, event.unitId),
      event.intercepted ? 'intercept' : 'neutral',
      EVENT_DURATION_MS.INTERCEPTION_ATTEMPTED,
    ),
  COMPONENT_REPAIRED: (event, { current }) =>
    burst(unitHex(current, event.unitId), 'neutral', EVENT_DURATION_MS.COMPONENT_REPAIRED),
  HULL_DAMAGED: (event, { previous, current }) =>
    burst(
      unitHex(current, event.unitId) ?? unitHex(previous, event.unitId),
      event.destroyed ? 'destroyed' : 'impact',
      EVENT_DURATION_MS.HULL_DAMAGED,
    ),
  MISSION_WON: () => ({ actors: [], durationMs: EVENT_DURATION_MS.MISSION_WON }),
  MISSION_LOST: () => ({ actors: [], durationMs: EVENT_DURATION_MS.MISSION_LOST }),
};

function moveVisual(unitId: string, from: engine.Hex, to: engine.Hex): Visual {
  const ms = travelMs(engine.hexDistance(from, to), MOVE);
  return { actors: [{ kind: 'slide', unitId, from, to, ms }], durationMs: ms };
}

/** Visuel d'un événement ; la table est indexée par type, d'où le rétrécissement ici. */
function visualOf(event: engine.GameEvent, ctx: Context): Visual {
  const describe = visuals[event.type] as (e: engine.GameEvent, c: Context) => Visual;
  return describe(event, ctx);
}

/** Projectiles connus des deux projections qui ont changé de case : leur progression est visible. */
function glides(previous: Observation, current: Observation): Visual {
  const actors: AnimationActor[] = [];
  for (const projectile of current.projectiles) {
    const before = previous.projectiles.find((p) => p.id === projectile.id);
    if (!before || engine.sameHex(before.position, projectile.position)) continue;
    const ms = travelMs(engine.hexDistance(before.position, projectile.position), GLIDE);
    actors.push({
      kind: 'glide',
      projectileId: projectile.id,
      weapon: projectile.weapon,
      side: projectile.side,
      from: before.position,
      to: projectile.position,
      ms,
    });
  }
  return { actors, durationMs: Math.max(0, ...actors.map((a) => ('ms' in a ? a.ms : 0))) };
}

/** Ce que le joueur connaît a changé entre deux trames (comparaison structurelle de la projection). */
function changed(previous: engine.FriendObservation, current: engine.FriendObservation): boolean {
  return JSON.stringify(previous) !== JSON.stringify(current);
}

/**
 * Script d'une résolution : une étape par trame qui a quelque chose à montrer. Une trame sans
 * événement ni changement visible (par exemple une action cachée de l'IA) n'a ni étape ni durée (un changement visible sans événement reçoit une brève étape, `SETTLE_MS`) :
 * la restitution ne trahit pas le temps passé hors de la vue du joueur.
 */
export function buildAnimationScript(resolution: Resolution): AnimationStep[] {
  const steps: AnimationStep[] = [];
  let previous = engine.observeFriend(resolution.before);
  let shown = 0;
  for (const frame of resolution.frames) {
    const current = engine.observeFriend(frame.state);
    const slice = resolution.events.slice(shown, frame.upTo);
    const ctx: Context = { previous, current, slice };
    const visual = [...slice.map((event) => visualOf(event, ctx)), glides(previous, current)];
    // Un changement visible sans événement ni acteur reste présenté (brève étape) : rien n'apparaît
    // d'un coup à la fin de la restitution.
    const animated = Math.max(...visual.map((v) => v.durationMs));
    const durationMs = animated > 0 || !changed(previous, current) ? animated : SETTLE_MS;
    if (durationMs > 0) {
      steps.push({
        mission: frame.state,
        shown: frame.upTo,
        durationMs,
        actors: visual.flatMap((v) => v.actors),
      });
    }
    previous = current;
    shown = Math.max(shown, frame.upTo);
  }
  return steps;
}

/** Scripts déjà construits : un par résolution, libérés avec elle (`WeakMap`). */
const scripts = new WeakMap<Resolution, AnimationStep[]>();

export function scriptOf(resolution: Resolution): AnimationStep[] {
  let script = scripts.get(resolution);
  if (!script) {
    script = buildAnimationScript(resolution);
    scripts.set(resolution, script);
  }
  return script;
}
