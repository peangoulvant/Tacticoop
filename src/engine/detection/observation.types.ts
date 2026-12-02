import type { ObservedDecoy } from '../combat/decoy.types';
import type { ObservedProjectile } from '../combat/projectile.types';
import type { ObservedWreck } from '../combat/wreck-observation.service';
import type { ObservedContact } from './contact.types';
import type { GameMap } from '../map/game-map.service';
import type { Hex } from '../map/hex.service';
import type { Constraint, MissionKind } from '../missions/setup.service';
import type { CarrierNavigation, MissionOutcome } from '../units/carrier-orders.service';
import type { Unit } from '../units/unit.model';

/**
 * Ce que le joueur (camp ami) est autorisé à connaître de la partie, calculé depuis l'état réel
 * (`MissionState`). L'interface, les aperçus de déplacement et leurs messages d'erreur s'appuient
 * sur cette projection, jamais sur l'état réel : aucune information hostile non détectée ne doit
 * en sortir (SF-04 §1, G-08).
 */
export interface FriendObservation {
  map: GameMap;
  start: Hex;
  goal: Hex | null;
  cycle: number;
  outcome: MissionOutcome | null;
  carrierNavigation: CarrierNavigation | null;
  /** Contraintes choisies par le joueur (« Capteurs dégradés » réduit la portée de veille et de balayage). */
  constraints: readonly Constraint[];
  /** Unités connues du joueur : les siennes ; un hostile identifié n'est jamais une unité (AB-30). */
  units: Unit[];
  /**
   * Contacts du camp ami : zones suspectes de la veille et navires identifiés par
   * balayage, jamais une unité (AB-23, AB-30). Sans la cible interne (AB-26).
   */
  contacts: ObservedContact[];
  /** Projectiles connus : les siens, et ceux des hostiles identifiés d'office (AB-49). */
  projectiles: ObservedProjectile[];
  /** Leurres connus : les siens, et ceux de l'adversaire à portée de détection d'une unité (AB-60). */
  decoys: ObservedDecoy[];
  /** Épaves connues : navires alliés détruits et navires hostiles détruits par le joueur (AB-52). */
  wrecks: ObservedWreck[];
}

/**
 * Ce que l'IA ennemie est autorisée à connaître pour décider (SF-06 §2, AB-35) : ses unités et ses
 * propres contacts, jamais les positions réelles non détectées du camp ami. Symétrique de
 * `FriendObservation`. Consommée par `engine/ai/`.
 */
export interface HostileObservation {
  map: GameMap;
  /** Sa mission est connue de l'IA (AB-37). */
  missionKind: MissionKind;
  /**
   * Point B, connu de l'IA en escorte seulement (AB-37) ; `null` en lutte navale. Le point de
   * départ allié n'y figure jamais.
   */
  goal: Hex | null;
  cycle: number;
  outcome: MissionOutcome | null;
  /** Unités connues de l'IA : les siennes ; un navire allié identifié n'est jamais une unité. */
  units: Unit[];
  /** Contacts de l'IA (zones de veille, navires identifiés), sans la cible interne (AB-26). */
  contacts: ObservedContact[];
  /** Projectiles connus de l'IA, avec la même règle d'identification que le joueur (AB-35, AB-49). */
  projectiles: ObservedProjectile[];
}
