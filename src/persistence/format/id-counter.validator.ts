import * as engine from '../../engine';
import { isIncrementable, isRecord, type Json, type Problem } from './guards.validator';

/*
 * Validation des compteurs d'identifiants (AB-63) : un numéro attribué n'est jamais réattribué, y
 * compris après la disparition de son entité et à la reprise d'une sauvegarde. Le compteur de chaque
 * camp et de chaque type doit donc être supérieur à tout numéro déjà vu dans l'état (projectiles,
 * leurres et leurs références) et dans le journal (événements) ; sinon la sauvegarde est refusée.
 */

const COUNTER_KINDS = ['missile', 'torpedo', 'decoy'] as const;

/** Forme des compteurs : deux camps, trois types, des entiers sûrs à partir de 1, incrémentables. */
function hasValidShape(counters: unknown): counters is engine.IdCounters {
  return (
    isRecord(counters) &&
    engine.SIDES.every((side) => {
      const own = counters[side];
      return isRecord(own) && COUNTER_KINDS.every((kind) => isIncrementable(own[kind]));
    })
  );
}

/** L'identifiant est celui d'un missile, d'une torpille ou d'un leurre dont le numéro n'est pas inférieur au compteur. */
function reachesCounter(counters: engine.IdCounters, id: unknown): boolean {
  return engine.SIDES.some((side) =>
    COUNTER_KINDS.some((kind) => {
      const number = engine.entityNumber(kind, side, id);
      return number !== null && number >= counters[side][kind];
    }),
  );
}

/** Liste d'un état lu dans le stockage, ou liste vide : les formes sont déjà validées. */
function listOf(value: unknown): Json[] {
  return Array.isArray(value) ? (value as Json[]) : [];
}

/** Identifiants de projectile et de leurre que l'état de la mission référence encore. */
function stateIds(state: Json): unknown[] {
  const decoyRefs = (decoy: Json) => [decoy.id, ...listOf(decoy.testedProjectileIds)];
  const attemptRefs = (unit: Json) =>
    isRecord(unit.defenseAttempts) ? listOf(unit.defenseAttempts.projectileIds) : [];
  return [
    ...listOf(state.projectiles).map((p) => p.id),
    ...listOf(state.decoys).flatMap(decoyRefs),
    ...listOf(state.units).flatMap(attemptRefs),
  ];
}

/** Compteurs bien formés et supérieurs à chaque identifiant de l'état. */
export function checkIdCounters(state: Json): Problem {
  const counters = state.idCounters;
  if (!hasValidShape(counters)) return 'compteurs d’identifiants illisibles';
  return stateIds(state).some((id) => reachesCounter(counters, id))
    ? 'compteur d’identifiants incohérent avec l’état'
    : null;
}

/**
 * Les identifiants cités par le journal (projectile, leurre) sont tous inférieurs aux compteurs :
 * une entité disparue de l'état n'a pas libéré son numéro. Appelé après la validation de l'état et
 * du journal.
 */
export function checkJournalIds(state: Json, events: readonly Json[]): Problem {
  const counters = state.idCounters as engine.IdCounters;
  const cited = events.flatMap((event) => [event.projectileId, event.decoyId]);
  return cited.some((id) => id !== undefined && reachesCounter(counters, id))
    ? 'compteur d’identifiants incohérent avec le journal'
    : null;
}
