import * as engine from '../../engine';
import {
  isCount,
  isHex,
  isOneOf,
  isPositive,
  isRecord,
  isShipClass,
  type Json,
  type Problem,
} from './guards.validator';

/*
 * Validation du journal de bord : chaque événement doit être d'un type connu et complet. Le type
 * `Record` de `EVENT_CHECKS` impose un contrôle pour chaque type d'événement du moteur.
 */

/** Identifiant d'une unité alliée : seules les unités alliées figurent dans le journal (AB-63). */
function isFriendUnitId(id: unknown): boolean {
  return engine.entityNumber('unit', 'friend', id) !== null;
}

function isCarrierOrder(order: unknown): boolean {
  if (!isRecord(order)) return false;
  if (order.kind === engine.CarrierOrderKind.REROUTE) return isHex(order.waypoint);
  return (
    order.kind === engine.CarrierOrderKind.CONTINUE || order.kind === engine.CarrierOrderKind.STOP
  );
}

/** Contrôle propre à chaque type d'événement ; le type `Record` impose de les couvrir tous. */
/** Une unité, de la case `from` à la case `to` (déplacement d'unité). */
function isMove(event: Json): boolean {
  return (
    isFriendUnitId(event.unitId) &&
    isShipClass(event.shipClass) &&
    isHex(event.from) &&
    isHex(event.to)
  );
}

/** Commande de Mobilité et destination visée, facultatives et cohérentes entre elles (AB-65). */
function isMobilityInfo(event: Json): boolean {
  const orderOk = event.order === undefined || isOneOf(engine.MOBILITY_ORDERS, event.order);
  const destinationOk = event.destination === undefined || isHex(event.destination);
  return orderOk && destinationOk && (event.order !== undefined || event.destination === undefined);
}

/** Zone de contact : de 1 à `zoneSize` hexagones. */
function isZone(zone: unknown): boolean {
  return (
    Array.isArray(zone) &&
    zone.length >= 1 &&
    zone.length <= engine.defaultConfig.detection.zoneSize &&
    zone.every(isHex)
  );
}

/** Drapeau facultatif : absent, ou vrai (un drapeau faux n'est jamais écrit). */
function isAbsentOrTrue(value: unknown): boolean {
  return value === undefined || value === true;
}

/** Navire identifié dans le journal : identifiant, type et position exacte (AB-28). */
function isIdentification(item: unknown): boolean {
  return (
    isRecord(item) &&
    typeof item.contactId === 'string' &&
    engine.CONTACT_ID_PATTERN.test(item.contactId) &&
    // Navire hostile révélé par l'identification : le seul endroit où le journal porte un `H001`.
    engine.entityNumber('unit', 'hostile', item.unitId) !== null &&
    isOneOf(engine.CONTACT_TARGET_TYPES, item.targetType) &&
    isHex(item.position)
  );
}

/** Balayage : unité émettrice et navires identifiés, éventuellement aucun (AB-28). */
function isSweep(event: Json): boolean {
  return (
    isFriendUnitId(event.unitId) &&
    isShipClass(event.shipClass) &&
    isPositive(event.cycle) &&
    Array.isArray(event.identified) &&
    event.identified.every(isIdentification)
  );
}

/** Arme d'un événement de tir, case ou identifiant de projectile. */
function isProjectileEvent(e: Json): boolean {
  return (
    isPositive(e.cycle) &&
    isOneOf(engine.WEAPON_KINDS, e.weapon) &&
    // L'identifiant est celui d'un projectile de cette arme, d'un camp ou de l'autre (AB-63).
    engine.isEntityId(e.weapon, e.projectileId)
  );
}

/** Victime d'un impact : une unité alliée, ou un navire hostile sans autre détail (AB-49). */
function isVictim(victim: unknown): boolean {
  if (!isRecord(victim)) return false;
  if (victim.side === 'hostile') return Object.keys(victim).length === 1;
  return victim.side === 'friend' && isFriendUnitId(victim.unitId) && isShipClass(victim.shipClass);
}

/**
 * Impact : résultat, victime, et composant hors service seulement pour une unité alliée touchée
 * (AB-54) ; jamais pour un navire hostile, dont les dégâts internes restent inconnus (SF-05 §5).
 */
function isImpact(e: Json): boolean {
  const componentOk =
    e.componentDisabled === undefined ||
    (isOneOf(engine.COMPONENT_KINDS, e.componentDisabled) &&
      e.result === 'hit' &&
      isRecord(e.victim) &&
      e.victim.side === 'friend');
  return (
    isProjectileEvent(e) &&
    isOneOf(['hit', 'missed', 'destroyed'] as const, e.result) &&
    isVictim(e.victim) &&
    componentOk
  );
}

/** Identifiant d'unité alliée facultatif : absent des sauvegardes plus anciennes (AB-63). */
function isAbsentOrFriendUnitId(value: unknown): boolean {
  return value === undefined || isFriendUnitId(value);
}

/** Signal perdu d'un projectile allié : le projectile, son lanceur et la classe de celui-ci (AB-59). */
function isSignalLost(e: Json): boolean {
  return isProjectileEvent(e) && isShipClass(e.shipClass) && isAbsentOrFriendUnitId(e.unitId);
}

/** Déploiement d'un leurre allié : le bâtiment, le type de leurre et l'hexagone (AB-60). */
function isDecoyDeployed(e: Json): boolean {
  return (
    isPositive(e.cycle) &&
    isFriendUnitId(e.unitId) &&
    isShipClass(e.shipClass) &&
    isOneOf(engine.WEAPON_KINDS, e.weapon) &&
    engine.entityNumber('decoy', 'friend', e.decoyId) !== null &&
    isHex(e.hex)
  );
}

/** Projectile ennemi détourné par un leurre allié (AB-60). */
function isDecoyDiverted(e: Json): boolean {
  return (
    isProjectileEvent(e) &&
    isShipClass(e.shipClass) &&
    engine.entityNumber('decoy', 'friend', e.decoyId) !== null
  );
}

/** Tentative d'interception d'un missile par un bâtiment allié (AB-59). */
function isInterception(e: Json): boolean {
  return (
    isPositive(e.cycle) &&
    isFriendUnitId(e.unitId) &&
    isShipClass(e.shipClass) &&
    engine.isEntityId('missile', e.projectileId) &&
    typeof e.intercepted === 'boolean'
  );
}

/** Réparation d'un composant d'une unité alliée (AB-54). */
function isRepair(e: Json): boolean {
  return (
    isPositive(e.cycle) &&
    isFriendUnitId(e.unitId) &&
    isShipClass(e.shipClass) &&
    isOneOf(engine.COMPONENT_KINDS, e.component)
  );
}

/** Perte de PV de la coque d'une unité alliée, éventuellement mortelle (AB-54). */
function isHullDamage(e: Json): boolean {
  return (
    isPositive(e.cycle) &&
    isFriendUnitId(e.unitId) &&
    isShipClass(e.shipClass) &&
    isCount(e.hpLost) &&
    typeof e.destroyed === 'boolean'
  );
}

/** Tir du camp ami : tireur, arme, contact désigné et, pour une zone, l'hexagone choisi (AB-46). */
function isShot(e: Json): boolean {
  return (
    isPositive(e.cycle) &&
    isFriendUnitId(e.unitId) &&
    isShipClass(e.shipClass) &&
    isOneOf(engine.WEAPON_KINDS, e.weapon) &&
    // Le projectile lancé est celui d'une arme, du camp ami (AB-63).
    engine.entityNumber(e.weapon, 'friend', e.projectileId) !== null &&
    typeof e.contactId === 'string' &&
    engine.CONTACT_ID_PATTERN.test(e.contactId) &&
    (e.hex === undefined || isHex(e.hex))
  );
}

const EVENT_CHECKS: Record<engine.GameEvent['type'], (event: Json) => boolean> = {
  MISSION_LAUNCHED: (e) => isOneOf(engine.MISSIONS, e.mission) && isPositive(e.cycle),
  UNIT_MOVED: (e) =>
    isMove(e) && isPositive(e.cycle) && isAbsentOrTrue(e.interrupted) && isMobilityInfo(e),
  UNIT_IMMOBILISED: (e) =>
    isFriendUnitId(e.unitId) && isShipClass(e.shipClass) && isPositive(e.cycle),
  CYCLE_STARTED: (e) => isPositive(e.cycle),
  CARRIER_ORDERED: (e) =>
    isCarrierOrder(e.order) && isPositive(e.cycle) && isAbsentOrFriendUnitId(e.unitId),
  CARRIER_MOVED: (e) =>
    isHex(e.from) && isHex(e.to) && isPositive(e.cycle) && isAbsentOrFriendUnitId(e.unitId),
  CONTACT_DETECTED: (e) =>
    typeof e.contactId === 'string' &&
    engine.CONTACT_ID_PATTERN.test(e.contactId) &&
    isPositive(e.cycle) &&
    isZone(e.zone),
  SWEEP_PERFORMED: isSweep,
  SHOT_FIRED: isShot,
  PROJECTILE_DETECTED: (e) => isProjectileEvent(e) && isHex(e.position),
  PROJECTILE_IMPACT: isImpact,
  PROJECTILE_NEUTRALISED: isProjectileEvent,
  DECOY_DEPLOYED: isDecoyDeployed,
  DECOY_DIVERTED: isDecoyDiverted,
  PROJECTILE_SIGNAL_LOST: isSignalLost,
  INTERCEPTION_ATTEMPTED: isInterception,
  COMPONENT_REPAIRED: isRepair,
  HULL_DAMAGED: isHullDamage,
  MISSION_WON: (e) => isPositive(e.cycle) && isOneOf(engine.VICTORY_CAUSES, e.cause),
  MISSION_LOST: (e) => isPositive(e.cycle) && isOneOf(engine.DEFEAT_CAUSES, e.cause),
};

const EVENT_TYPES = Object.keys(EVENT_CHECKS) as engine.GameEvent['type'][];

function isEvent(event: unknown): boolean {
  return isRecord(event) && isOneOf(EVENT_TYPES, event.type) && EVENT_CHECKS[event.type](event);
}

/** Contrôle du journal : chaque événement doit être connu et complet. */
export function checkEvents(events: unknown): Problem {
  if (!Array.isArray(events)) return 'journal de bord illisible';
  const invalid = events.findIndex((event) => !isEvent(event));
  return invalid === -1 ? null : `événement ${invalid + 1} du journal invalide`;
}
