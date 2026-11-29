/*
 * Politique de réparation automatique (AB-55, `PROPOSÉ`) : une unité de l'IA abîmée répare dans son
 * activation quand elle n'a rien de mieux à faire de son action spéciale, c'est-à-dire après son
 * éventuel balayage et son éventuel tir. Les conditions d'usage sont celles du joueur : l'IA passe
 * par la commande `repair` (action disponible, délai de récupération), sans règle à part. Le
 * porte-avions, sans action, se répare avec la même politique à l'ouverture des cycles. Le
 * composant est choisi selon un ordre de priorité fixe, sans hasard.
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
 * Ordre du porte-avions : l'arbre de transmission d'abord (D-06 : sans lui il ne navigue pas, et
 * la mission d'escorte avec), puis la coque ; capteurs et armements, sans usage pour lui, en dernier.
 */
const CARRIER_REPAIR_PRIORITY: readonly ComponentKind[] = [
  'propeller-shaft',
  'hull',
  'sensors',
  'weapon-system',
];

/**
 * Composant que l'unité devrait réparer en premier, ou `null` si rien n'est hors service.
 * Exemples : frégate aux capteurs et à l'arbre de transmission hors service : `sensors` ;
 * porte-avions à l'arbre de transmission et à la coque hors service : `propeller-shaft`.
 */
export function chooseRepair(unit: Unit): ComponentKind | null {
  const priority = unit.shipClass === 'carrier' ? CARRIER_REPAIR_PRIORITY : REPAIR_PRIORITY;
  return priority.find((kind) => unit.disabledComponents.includes(kind)) ?? null;
}
