import type { ShipClass, WeaponKind } from '../config/game.config';
import type { ContactTargetType } from '../detection/contact.types';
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
  /** Bâtiment déployeur, conservé même s'il est détruit ensuite : sert à savoir si son camp adverse l'a identifié (source du leurre). */
  ownerId: string;
  /** Classe du bâtiment déployeur, conservée même s'il est détruit ensuite (journal). */
  shipClass: ShipClass;
  position: Hex;
  /** Dernier cycle d'existence : le leurre est retiré à la clôture de ce cycle. */
  lastCycle: number;
  /** Projectiles déjà testés : un seul test par couple projectile et leurre, même après un échec (AB-60). */
  testedProjectileIds: string[];
}

/**
 * Qui a déployé le leurre, tel que le camp qui l'observe le sait : sa classe pour son propre leurre,
 * le type du navire si l'adversaire a identifié le déployeur par un balayage (jamais sa classe,
 * AB-25), `null` sinon (« inconnue »).
 */
export type DecoySource = { shipClass: ShipClass } | { targetType: ContactTargetType } | null;

/** Leurre tel qu'un camp le connaît : jamais ses projectiles testés ni son déployeur exact. */
export interface ObservedDecoy {
  id: string;
  side: Side;
  weapon: WeaponKind;
  position: Hex;
  source: DecoySource;
  /**
   * Cycles d'existence restants si rien ne se passe, le cycle courant compris : 3 le cycle du
   * déploiement, 1 le dernier cycle (le leurre disparaît à sa clôture).
   */
  cyclesLeft: number;
}
