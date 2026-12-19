import type * as engine from '../../../engine';

/*
 * Durées de la restitution animée (AB-62), en millisecondes à ×1 ; la vitesse ×2 les divise par
 * deux. Tout est centralisé ici : aucune durée n'est écrite ailleurs.
 */

/** Durée propre à chaque événement ; 0 quand elle dépend du trajet (déplacement) ou de l'état. */
export const EVENT_DURATION_MS = {
  MISSION_LAUNCHED: 0,
  UNIT_MOVED: 0,
  UNIT_IMMOBILISED: 400,
  CYCLE_STARTED: 500,
  CARRIER_ORDERED: 400,
  CARRIER_MOVED: 0,
  CONTACT_DETECTED: 600,
  SWEEP_PERFORMED: 1000,
  SHOT_FIRED: 400,
  PROJECTILE_DETECTED: 400,
  PROJECTILE_IMPACT: 700,
  PROJECTILE_NEUTRALISED: 400,
  DECOY_DEPLOYED: 500,
  DECOY_DIVERTED: 500,
  PROJECTILE_SIGNAL_LOST: 400,
  INTERCEPTION_ATTEMPTED: 500,
  COMPONENT_REPAIRED: 400,
  HULL_DAMAGED: 500,
  MISSION_WON: 600,
  MISSION_LOST: 600,
} as const satisfies Record<engine.GameEvent['type'], number>;

/** Une destruction par impact dure plus longtemps qu'un impact simple. */
export const DESTROYED_IMPACT_MS = 1000;

/** Déplacement d'une unité : par hexagone parcouru, borné. */
export const MOVE = { perHexMs: 250, minMs: 300, maxMs: 1200 };

/** Progression d'un projectile entre deux trames : par hexagone parcouru, bornée. */
/** Étape sans événement ni acteur dont l'état connu change tout de même : brève pause, jamais d'écart caché. */
export const SETTLE_MS = 300;

export const GLIDE = { perHexMs: 300, minMs: 300, maxMs: 1500 };

/** Durée proportionnelle à la distance parcourue, bornée. */
export function travelMs(
  distance: number,
  spec: { perHexMs: number; minMs: number; maxMs: number },
) {
  return Math.min(spec.maxMs, Math.max(spec.minMs, distance * spec.perHexMs));
}
