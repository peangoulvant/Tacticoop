/*
 * Identifiants stables des entités de la mission (AB-63) : unités `F001` / `H001`, missiles
 * `MSL-F001` / `MSL-H001`, torpilles `TPL-F001` / `TPL-H001`, leurres `L-F001` / `L-H001`. `F` et `H`
 * signifient Friend et Hostile, quelle que soit la classe.
 *
 * Ce sont des identifiants **internes** du moteur : l'état réel les porte tous, mais un identifiant
 * hostile n'atteint le joueur que par les projections de `observeFriend()` et les événements, une
 * fois l'entité connue de lui (AB-63, SF-04). Les compteurs sont indépendants par type et par camp,
 * strictement croissants et conservés dans l'état : un numéro n'est jamais réattribué, même après
 * la disparition de l'entité, et une reprise de sauvegarde poursuit la même suite.
 */
import type { WeaponKind } from '../config/game.config';
import { SIDES, type Side } from '../units/unit.model';

/** Type d'entité numéroté : unité, missile, torpille ou leurre (le leurre n'a qu'un type d'identifiant). */
export type IdKind = 'unit' | WeaponKind | 'decoy';

/** Types dont les numéros sont attribués en cours de mission ; ceux des unités le sont au lancement. */
export type CounterKind = WeaponKind | 'decoy';

/** Prochain numéro à attribuer, par camp puis par type : toujours supérieur à tout numéro déjà donné. */
export type IdCounters = Record<Side, Record<CounterKind, number>>;

const PREFIXES: Record<IdKind, string> = {
  unit: '',
  missile: 'MSL-',
  torpedo: 'TPL-',
  decoy: 'L-',
};
const SIDE_LETTERS: Record<Side, string> = { friend: 'F', hostile: 'H' };

/**
 * Forme d'un identifiant d'entité dans un texte (préfixe du type, lettre du camp, au moins trois
 * chiffres), dérivée des préfixes ci-dessus : `F001`, `H012`, `MSL-F001`, `L-H003`. Le drapeau `g`
 * sert à `matchAll`, qui travaille sur une copie : l'expression est sans état.
 */
export const ENTITY_ID_PATTERN = new RegExp(
  `\\b(?:${Object.values(PREFIXES).filter(Boolean).join('|')})?[FH]\\d{3,}\\b`,
  'g',
);

/** Identifiant du `number`-ième `kind` du camp. Exemple : `entityId('missile', 'hostile', 3)` donne `MSL-H003`. */
export function entityId(kind: IdKind, side: Side, number: number): string {
  return `${PREFIXES[kind]}${SIDE_LETTERS[side]}${String(number).padStart(3, '0')}`;
}

/**
 * Numéro porté par un identifiant, ou `null` s'il n'est pas de la forme canonique de ce type et de
 * ce camp (préfixe, lettre du camp, au moins trois chiffres, numéro à partir de 1).
 */
export function entityNumber(kind: IdKind, side: Side, id: unknown): number | null {
  if (typeof id !== 'string') return null;
  const digits = id.slice(PREFIXES[kind].length + 1);
  const number = Number(digits);
  return /^\d+$/.test(digits) && number >= 1 && entityId(kind, side, number) === id ? number : null;
}

/** L'identifiant est celui d'une entité de ce type, d'un camp ou de l'autre. */
export function isEntityId(kind: IdKind, id: unknown): id is string {
  return SIDES.some((side) => entityNumber(kind, side, id) !== null);
}

/** Compteurs d'une mission qui démarre : chaque camp commence à 1 pour chaque type. */
export function initialIdCounters(): IdCounters {
  return {
    friend: { missile: 1, torpedo: 1, decoy: 1 },
    hostile: { missile: 1, torpedo: 1, decoy: 1 },
  };
}

/**
 * Attribue le prochain identifiant du type et du camp, et rend les compteurs avancés (les compteurs
 * reçus ne sont pas modifiés). Exemple : au premier tir ami de missile, `MSL-F001` ; au suivant, `MSL-F002`.
 */
export function takeEntityId(
  counters: IdCounters,
  kind: CounterKind,
  side: Side,
): { id: string; counters: IdCounters } {
  const number = counters[side][kind];
  return {
    id: entityId(kind, side, number),
    counters: { ...counters, [side]: { ...counters[side], [kind]: number + 1 } },
  };
}
