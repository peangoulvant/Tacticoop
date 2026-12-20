import type * as engine from '../engine';

/*
 * Types de la restitution animée (AB-62), partagés entre le store et les features. Ce sont des
 * données de présentation temporaires : jamais sauvegardées, jamais renvoyées au moteur.
 */

/** Vitesse de restitution : ×1 par défaut, ×2 au choix du joueur (SF-03 §5bis). */
export type AnimationSpeed = 1 | 2;

/** Élément visuel transitoire d'une étape, posé par-dessus l'état affiché. */
export type AnimationActor =
  /** Le jeton d'une unité alliée glisse de `from` vers sa case d'arrivée. */
  | { kind: 'slide'; unitId: string; from: engine.Hex; to: engine.Hex; ms: number }
  /** Un projectile connu avance d'une trame à l'autre. */
  | {
      kind: 'glide';
      projectileId: string;
      weapon: engine.WeaponKind;
      side: engine.Side;
      from: engine.Hex;
      to: engine.Hex;
      ms: number;
    }
  /** Éclat sur une case : lancement, interception, impact, destruction, leurre, disparition. */
  | { kind: 'burst'; hex: engine.Hex; tone: BurstTone; ms: number; delayMs?: number }
  /** Anneau de balayage autour de l'unité qui balaie. */
  | { kind: 'ring'; hex: engine.Hex; radius: number; ms: number }
  /** Zone suspecte détectée par la veille. */
  | { kind: 'zone'; hexes: engine.Hex[]; ms: number };

export type BurstTone = 'launch' | 'impact' | 'destroyed' | 'intercept' | 'decoy' | 'neutral';

/**
 * Une étape de la restitution : l'état réellement calculé par le moteur à cet instant (trame), le
 * nombre d'événements du lot déjà visibles, sa durée à ×1 et ses éléments visuels.
 */
export interface AnimationStep {
  mission: engine.MissionState;
  shown: number;
  durationMs: number;
  actors: AnimationActor[];
}
