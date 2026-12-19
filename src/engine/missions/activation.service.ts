import * as labelEngine from '../../shared/engine.label';
import type { GameConfig, SpecialActionKind, WeaponKind } from '../config/game.config';
import { isOnCooldown, isSlotUsed } from '../units/special-action.service';
import { isDisabled, type Unit } from '../units/unit.model';

/** Pourquoi une unité ne peut pas recevoir d'ordre maintenant (SF-03.1, SF-03.8). */
export type OrderBlocker = 'NOT_ACTIVABLE' | 'ALREADY_ACTIVATED' | 'OTHER_ACTIVATION_IN_PROGRESS';

/**
 * Pourquoi une unité ne peut pas exécuter une commande de Mobilité maintenant : un ordre impossible,
 * créneau déjà pris, arbre de transmission hors service, ou, pour « Poursuivre » et « Immobiliser »,
 * aucune destination (AB-65).
 */
export type MoveBlocker =
  OrderBlocker | 'ALREADY_MOVED' | 'PROPELLER_SHAFT_DISABLED' | 'NO_DESTINATION';

/** Messages présentés au joueur, communs aux refus du moteur et à l'interface. */
export const BLOCKER_MESSAGES = labelEngine.moveBlockerMessages satisfies Record<
  MoveBlocker,
  string
>;

/**
 * Motif pour lequel l'unité ne peut pas recevoir d'ordre, ou `null` si elle le peut. Ne reçoivent
 * pas d'ordre : le porte-avions (non activable), une unité déjà activée ce cycle, et toute unité
 * tant qu'une autre unité de son camp est en cours d'activation (seule celle-ci reçoit des ordres).
 *
 * Exemples :
 * - le porte-avions : `NOT_ACTIVABLE` ;
 * - une frégate déjà activée ce cycle : `ALREADY_ACTIVATED` ;
 * - la FREMM est « en cours » : la frégate DA reçoit `OTHER_ACTIVATION_IN_PROGRESS`, mais la FREMM
 *   reçoit `null` (elle peut continuer à recevoir des ordres).
 */
export function orderBlocker(units: readonly Unit[], unit: Unit): OrderBlocker | null {
  if (unit.activation === 'not_activable') return 'NOT_ACTIVABLE';
  if (unit.activation === 'activated') return 'ALREADY_ACTIVATED';
  const otherEngaged = units.some(
    (u) => u.side === unit.side && u.id !== unit.id && u.activation === 'in_progress',
  );
  return otherEngaged ? 'OTHER_ACTIVATION_IN_PROGRESS' : null;
}

/**
 * Motif pour lequel l'unité ne peut pas se déplacer : un seul déplacement par activation (SF-03.1),
 * et jamais avec l'arbre de transmission hors service (AB-54).
 */
export function moveBlocker(units: readonly Unit[], unit: Unit): MoveBlocker | null {
  const reason = orderBlocker(units, unit);
  if (reason) return reason;
  if (unit.hasMoved) return 'ALREADY_MOVED';
  return isDisabled(unit, 'propeller-shaft') ? 'PROPELLER_SHAFT_DISABLED' : null;
}

/** « Poursuivre » : comme « Modifier la destination » (`moveBlocker`), et il faut une destination. */
export function pursueBlocker(units: readonly Unit[], unit: Unit): MoveBlocker | null {
  return moveBlocker(units, unit) ?? (unit.destination ? null : 'NO_DESTINATION');
}

/**
 * « Immobiliser » : le créneau de Mobilité doit être libre et l'unité avoir une destination à
 * supprimer ; l'arbre de transmission n'est pas requis, puisqu'elle ne se déplace pas (AB-65).
 */
export function immobiliseBlocker(units: readonly Unit[], unit: Unit): MoveBlocker | null {
  const reason = orderBlocker(units, unit);
  if (reason) return reason;
  if (unit.hasMoved) return 'ALREADY_MOVED';
  return unit.destination ? null : 'NO_DESTINATION';
}

/** Pourquoi une unité ne peut pas utiliser une action spéciale maintenant (G-07.7, AB-30, AB-34). */
export type SpecialActionBlocker =
  | OrderBlocker
  | 'SPECIAL_ACTION_USED'
  | 'ON_COOLDOWN'
  | 'NO_SENSORS'
  | 'NO_AMMO'
  | 'SENSORS_DISABLED'
  | 'WEAPON_SYSTEM_DISABLED'
  | 'NOTHING_TO_REPAIR';

/** Messages des motifs propres aux actions spéciales, en plus de ceux des ordres. */
export const SPECIAL_ACTION_BLOCKER_MESSAGES =
  labelEngine.specialActionBlockerMessages satisfies Record<
    Exclude<SpecialActionBlocker, OrderBlocker>,
    string
  >;

/** Arme que tire l'action de tir `kind`, ou `null` pour une action qui ne tire pas. */
function weaponOf(kind: SpecialActionKind): WeaponKind | null {
  if (kind === 'fire_missile') return 'missile';
  return kind === 'fire_torpedo' ? 'torpedo' : null;
}

/** Ce qui manque à une unité pour une action spéciale : matériel absent, en panne ou sans objet. */
type EquipmentBlocker = Exclude<
  SpecialActionBlocker,
  OrderBlocker | 'SPECIAL_ACTION_USED' | 'ON_COOLDOWN'
>;

/**
 * Matériel que l'action exige : des capteurs en service pour le balayage, un système d'armements en
 * service et du stock pour un tir (AB-45, AB-54), un composant hors service pour la réparation,
 * rien pour le leurre (AB-60).
 * Une panne se dit avant le stock. Exemples : un sous-marin n'a aucun missile (D-03) : `NO_AMMO` pour « Tirer un missile » ; une
 * frégate au système d'armements hors service : `WEAPON_SYSTEM_DISABLED` pour les deux tirs.
 */
function equipmentBlocker(
  unit: Unit,
  kind: SpecialActionKind,
  config: GameConfig,
): EquipmentBlocker | null {
  if (kind === 'repair') return unit.disabledComponents.length === 0 ? 'NOTHING_TO_REPAIR' : null;
  // Le leurre n'exige aucun composant (AB-60) ; son stock dépend du type choisi : la commande le vérifie.
  if (kind === 'deploy_decoy') return null;
  const weapon = weaponOf(kind);
  if (weapon) return fireEquipmentBlocker(unit, weapon);
  if (config.ships[unit.shipClass].detection === null) return 'NO_SENSORS';
  return isDisabled(unit, 'sensors') ? 'SENSORS_DISABLED' : null;
}

/** Ce qui empêche l'unité de tirer cette arme : système d'armements hors service, ou stock vide. */
function fireEquipmentBlocker(
  unit: Unit,
  weapon: WeaponKind,
): 'NO_AMMO' | 'WEAPON_SYSTEM_DISABLED' | null {
  if (isDisabled(unit, 'weapon-system')) return 'WEAPON_SYSTEM_DISABLED';
  return (weapon === 'missile' ? unit.missiles : unit.torpedoes) > 0 ? null : 'NO_AMMO';
}

/**
 * Motif pour lequel l'unité ne peut pas utiliser l'action `kind` maintenant, ou `null` si elle le
 * peut. L'ordre des motifs est celui que le joueur peut corriger le plus vite : l'unité (peut-elle
 * recevoir un ordre ?), puis le créneau (une action du même créneau déjà faite pendant
 * l'activation ?, AB-58), puis le délai de récupération, puis le matériel (capteurs ou stock). La
 * mission en cours est vérifiée par la commande.
 *
 * Exemples : une frégate qui a fait son balayage au cycle 3 reçoit `SPECIAL_ACTION_USED` pour un
 * second balayage au cycle 3 et `ON_COOLDOWN` au cycle 4 ; après un tir au cycle 3, elle peut encore
 * balayer (autre créneau) mais pas se réparer (même créneau tactique).
 */
export function specialActionBlocker(
  units: readonly Unit[],
  unit: Unit,
  kind: SpecialActionKind,
  cycle: number,
  config: GameConfig,
): SpecialActionBlocker | null {
  const orderReason = orderBlocker(units, unit);
  if (orderReason) return orderReason;
  if (isSlotUsed(unit, kind, cycle)) return 'SPECIAL_ACTION_USED';
  if (isOnCooldown(unit, kind, cycle, config)) return 'ON_COOLDOWN';
  return equipmentBlocker(unit, kind, config);
}
