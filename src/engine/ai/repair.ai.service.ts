/*
 * Politique de réparation de l'IA (AB-55, `PROPOSÉ`) : une unité abîmée répare dans son
 * activation quand elle n'a rien de mieux à faire de son action spéciale, c'est-à-dire après son
 * éventuel balayage et son éventuel tir. Les conditions d'usage sont celles du joueur : l'IA passe
 * par la commande `repair` (action disponible, délai de récupération), sans règle à part. Elle
 * choisit le composant selon un ordre de priorité fixe, sans hasard.
 */
import type { ComponentKind } from '../config/game.config';
import type { Unit } from '../units/unit.model';

/**
 * Ordre dans lequel l'IA remet les composants en service : la coque d'abord (elle coûte des PV à
 * chaque cycle), puis le système d'armements, les capteurs et l'arbre de transmission.
 */
const REPAIR_PRIORITY: readonly ComponentKind[] = [
  'hull',
  'weapon-system',
  'sensors',
  'propeller-shaft',
];

/**
 * Composant que l'unité devrait réparer en premier, ou `null` si rien n'est hors service.
 * Exemple : capteurs et arbre de transmission hors service : `sensors`.
 */
export function chooseRepair(unit: Unit): ComponentKind | null {
  return REPAIR_PRIORITY.find((kind) => unit.disabledComponents.includes(kind)) ?? null;
}
