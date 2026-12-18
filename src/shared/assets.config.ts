import * as engine from '../engine';
import carrier from '../assets/units/porte-avions.png';
import missileDecoy from '../assets/decoys/missile_decoy.png';
import torpedoDecoy from '../assets/decoys/torpedo_decoy.png';
import frigate from '../assets/units/fregate.png';
import helicopter from '../assets/units/helicoptere.png';
import missile from '../assets/units/missile.png';
import destroyedShip from '../assets/states/destroyed_ship.png';
import statusTargeted from '../assets/states/targeted.png';
import statusWaiting from '../assets/states/waiting.png';
import submarine from '../assets/units/sna.png';
import torpedo from '../assets/units/torpille.png';
import finishFlag from '../assets/map/drapeau.png';
// Bannière officielle, partagée avec le manuel du joueur : une seule copie dans le dépôt.
import banner from '../../docs/user-manual/src/assets/tactide-banner.png';

/** Silhouettes blanches des bâtiments (une seule image pour les trois classes de frégates). */
export const shipIcon: Record<engine.ShipClass, string> = {
  fremm: frigate,
  frigate_da: frigate,
  frigate_asm: frigate,
  submarine,
  carrier,
};

/**
 * Silhouette d'un contact identifié, selon son seul type (AB-30) : l'icône de frégate est la même
 * pour les trois classes, donc aucune classe n'est révélée.
 */
export const contactTargetIcon: Record<engine.ContactTargetType, string> = {
  frigate,
  submarine,
  carrier,
};

export const weaponIcon = { missile, torpedo, helicopter };

/** Illustration d'un leurre selon le projectile qu'il détourne (AB-60) : sur la carte et sur sa fiche. */
export const decoyIcon: Record<engine.WeaponKind, string> = {
  missile: missileDecoy,
  torpedo: torpedoDecoy,
};

/** Épave d'un navire détruit, affichée en pleine case jusqu'à la fin de la partie (AB-52). */
export const destroyedShipIcon = destroyedShip;

/** Pictogrammes de statut d'un projectile (AB-51) : « cible » pour `targeted`, « ? » sinon. `destroyed.png` est en réserve. */
export const projectileStatusIcon: Record<engine.ProjectileStatus, string> = {
  targeted: statusTargeted,
  searching: statusWaiting,
  unknown: statusWaiting,
};

/** Drapeau d'arrivée affiché sur la case du point B. */
export const finishFlagIcon = finishFlag;

/** Bannière de l'écran de préparation. */
export const setupBanner = banner;
