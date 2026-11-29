/*
 * Politique de réparation automatique (AB-55, `PROPOSÉ`, AB-58) : une unité de l'IA dont un composant
 * l'empêche d'attaquer ou de se déplacer répare **d'abord** (`chooseBlockingRepair`) ; sinon elle
 * répare en dernier, quand elle n'a rien de mieux à faire de son créneau tactique, c'est-à-dire
 * après son éventuel tir. Les conditions d'usage sont celles du joueur : l'IA passe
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
 * Composants dont la panne empêche une action de l'activation, dans l'ordre où l'IA les répare :
 * le système d'armements (plus d'attaque) puis l'arbre de transmission (plus de déplacement).
 * Les capteurs et la coque ne bloquent ni l'une ni l'autre de ces actions (AB-58).
 */
const ACTION_BLOCKING_COMPONENTS: readonly ComponentKind[] = ['weapon-system', 'propeller-shaft'];

/**
 * Composant que l'unité doit réparer **avant toute autre action** parce qu'il l'empêche d'attaquer
 * ou de se déplacer, ou `null`. La réparation relève du créneau tactique, exclusif avec l'attaque :
 * l'unité qui répare ainsi n'attaque pas dans cette activation (AB-58). Le porte-avions n'est pas
 * concerné : il n'agit pas par activation.
 * Exemples : arbre de transmission hors service : `propeller-shaft` ; capteurs seuls : `null`.
 */
export function chooseBlockingRepair(unit: Unit): ComponentKind | null {
  if (unit.shipClass === 'carrier') return null;
  return ACTION_BLOCKING_COMPONENTS.find((kind) => unit.disabledComponents.includes(kind)) ?? null;
}

/**
 * Composant que l'unité devrait réparer en premier, ou `null` si rien n'est hors service.
 * Exemples : frégate aux capteurs et à l'arbre de transmission hors service : `sensors` ;
 * porte-avions à l'arbre de transmission et à la coque hors service : `propeller-shaft`.
 */
export function chooseRepair(unit: Unit): ComponentKind | null {
  const priority = unit.shipClass === 'carrier' ? CARRIER_REPAIR_PRIORITY : REPAIR_PRIORITY;
  return priority.find((kind) => unit.disabledComponents.includes(kind)) ?? null;
}
