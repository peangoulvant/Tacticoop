import { closeFrames } from './frames.service';
import type {
  CommandResult,
  Frame,
  GameError,
  GameErrorCode,
  GameEvent,
  GameState,
  Progress,
} from './game.types';

/**
 * Commande refusée : un code stable pour le code appelant, un message pour le joueur, et
 * éventuellement des détails (`extra`). Un refus ne contient jamais de nouvel état : l'état
 * d'avant reste valable.
 */
export function reject(
  code: GameErrorCode,
  message: string,
  extra?: Partial<GameError>,
): CommandResult {
  return { ok: false, error: { code, message, ...extra } };
}

/**
 * Commande acceptée : nouvel état et événements produits. En mission, les trames de résolution
 * (AB-62) sont jointes ; leur dernière trame est toujours l'état final.
 */
export function accept(
  state: GameState,
  events: GameEvent[] = [],
  frames?: Frame[],
): CommandResult {
  return state.status === 'in_progress'
    ? { ok: true, state, events, frames: closeFrames(frames, state, events.length) }
    : { ok: true, state, events };
}

/** Commande acceptée à partir d'une transition enchaînée (`chain`). */
export function acceptProgress(progress: Progress): CommandResult {
  return accept(progress.state, progress.events, progress.frames);
}
