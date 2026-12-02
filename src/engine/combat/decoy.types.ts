import type { ShipClass, WeaponKind } from '../config/game.config';
import type { Hex } from '../map/hex.service';
import type { Side } from '../units/unit.model';

/*
 * Leurres déployés (G-09 §4, AB-60) : un leurre existe sur la carte, indépendamment de la survie de
 * son bâtiment, jusqu'à sa diversion réussie ou son expiration. Ce n'est pas une unité : il ne bloque
 * ni les déplacements ni les tirs et partage son hexagone avec un navire (G-09 §2).
 */

/** Un leurre en place, tel que le moteur le conserve (état réel : jamais exposé tel quel). */
export interface Decoy {
  /** `D-<identifiant de l'unité>-<cycle du déploiement>` : une unité n'en déploie qu'un par cycle (créneau tactique). */
  id: string;
  /** Camp du bâtiment qui l'a déployé : le leurre ne détourne que les projectiles du camp adverse. */
  side: Side;
  /** Type de projectile qu'il détourne : un leurre antimissile ne détourne pas les torpilles. */
  weapon: WeaponKind;
  /** Classe du bâtiment déployeur, conservée même s'il est détruit ensuite (journal). */
  shipClass: ShipClass;
  position: Hex;
  /** Dernier cycle d'existence : le leurre est retiré à la clôture de ce cycle. */
  lastCycle: number;
  /** Projectiles déjà testés : un seul test par couple projectile et leurre, même après un échec (AB-60). */
  testedProjectileIds: string[];
}

/** Leurre tel qu'un camp le connaît : jamais ses projectiles testés ni son expiration. */
export interface ObservedDecoy {
  id: string;
  side: Side;
  weapon: WeaponKind;
  position: Hex;
}
