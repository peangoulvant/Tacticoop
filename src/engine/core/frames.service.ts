import type { Frame, MissionState, Progress } from './game.types';

/*
 * Trames de résolution (AB-62) : le moteur enregistre, à ses jointures (après chaque action,
 * chaque projectile, chaque phase de clôture), l'état qu'il vient de calculer. La restitution
 * animée les rejoue sans rien reconstruire. Une jointure oubliée donne des trames plus grossières,
 * jamais fausses : la dernière trame est toujours l'état final du résultat.
 */

/**
 * Trames d'un résultat de `count` événements dont l'état final est `state` : toutes celles
 * enregistrées sont conservées, y compris plusieurs au même `upTo` (changements d'état sans
 * événement entre deux). La dernière est toujours l'état final, ajoutée sauf si elle y est déjà.
 */
export function closeFrames(
  frames: readonly Frame[] | undefined,
  state: MissionState,
  count: number,
): Frame[] {
  const kept = (frames ?? []).filter((frame) => frame.upTo <= count);
  const last = kept.at(-1);
  if (last && last.upTo === count && last.state === state) return kept;
  return [...kept, { upTo: count, state }];
}

/**
 * Enchaîne deux transitions : événements concaténés, trames de `next` décalées du nombre
 * d'événements de `previous`. La fin de chacune devient une trame (jointure).
 */
export function chain(previous: Progress, next: Progress): Progress {
  const offset = previous.events.length;
  const head = closeFrames(previous.frames, previous.state, offset);
  const tail = (next.frames ?? []).map((frame) => ({ ...frame, upTo: frame.upTo + offset }));
  const events = [...previous.events, ...next.events];
  return {
    state: next.state,
    events,
    frames: closeFrames([...head, ...tail], next.state, events.length),
  };
}
