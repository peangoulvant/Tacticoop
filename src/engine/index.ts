/**
 * API publique du moteur : le reste de l'application (interface, store, persistance) n'importe que
 * depuis ce module, sous le nom `engine` (`import * as engine from '../../engine'`). Ce qui n'est
 * pas exporté ici est interne au moteur.
 *
 * Repères : `executeCommand` est le point d'entrée ; `observeFriend` donne à l'interface ce que le
 * joueur a le droit de savoir (jamais l'état réel) ; `defaultConfig` porte toutes les valeurs du
 * jeu.
 */
export { executeCommand } from './core/execute-command.service';
export { DEFEAT_CAUSES, MOBILITY_ORDERS, VICTORY_CAUSES } from './core/game.types';
export type {
  CommandResult,
  Frame,
  DefeatCause,
  GameCommand,
  MissionCommand,
  PreparationCommand,
  GameError,
  GameEvent,
  GameState,
  MissionState,
  PreparationState,
  VictoryCause,
} from './core/game.types';
export {
  defaultConfig,
  ACTION_SLOT,
  FIRE_ACTION,
  COMPONENT_KINDS,
  PURCHASABLE_CLASSES,
  SPECIAL_ACTION_KINDS,
  WEAPON_KINDS,
} from './config/game.config';
export type { ActionSlot, ComponentKind, WeaponKind } from './config/game.config';
export type {
  FireRefusal,
  Loss,
  ObservedProjectile,
  Projectile,
  ProjectileStatus,
  ShotTarget,
} from './combat/projectile.types';
export { deployableHexes } from './combat/decoy.service';
export { isWaterHex } from './combat/trajectory.service';
export type { Decoy, DecoySource, ObservedDecoy } from './combat/decoy.types';
export type { ObservedWreck } from './combat/wreck-observation.service';
export { previewShot, shotCandidates } from './combat/shot-preview.service';
export type { ShotCandidate, ShotPreview, ShotWarning } from './combat/shot-preview.service';
export type {
  GameConfig,
  PurchasableShipClass,
  ShipClass,
  ShipSpec,
  SpecialActionKind,
} from './config/game.config';
export {
  availableFromCycle,
  cooldownRemaining,
  isSlotUsed,
  usedActionDuringCycle,
} from './units/special-action.service';
export {
  CONSTRAINTS,
  DIFFICULTIES,
  MISSIONS,
  computeBudget,
  LAUNCH_BLOCKER_MESSAGES,
  initialSetup,
  launchBlockers,
  shipCount,
} from './missions/setup.service';
export type {
  Budget,
  Constraint,
  Difficulty,
  LaunchBlocker,
  MissionKind,
  MissionSetup,
} from './missions/setup.service';
export type { GameMap } from './map/game-map.service';
export { terrainAt, indexOf } from './map/game-map.service';
export type { Hex } from './map/hex.service';
export { AXIAL_DIRECTIONS, hexDistance, sameHex } from './map/hex.service';
export { TERRAINS } from './map/terrain.model';
export type { Terrain } from './map/terrain.model';
export { ACTIVATION_STATUSES, SIDES, isDisabled, mobilityStatus } from './units/unit.model';
export { ENTITY_ID_PATTERN, entityNumber, isEntityId } from './core/entity-id.service';
export type { IdCounters } from './core/entity-id.service';
export type { ActivationStatus, MobilityStatus, Side, Unit } from './units/unit.model';
export { MOVE_REFUSAL_MESSAGES, planMove, reachableHexes } from './units/unit-movement.service';
export {
  BLOCKER_MESSAGES,
  SPECIAL_ACTION_BLOCKER_MESSAGES,
  immobiliseBlocker,
  moveBlocker,
  orderBlocker,
  pursueBlocker,
  specialActionBlocker,
} from './missions/activation.service';
export type {
  MoveBlocker,
  OrderBlocker,
  SpecialActionBlocker,
} from './missions/activation.service';
export { hasActivationInProgress, isAwaitingFinalOrder } from './missions/cycle.service';
export { plannedRoute } from './units/carrier-movement.service';
export { observeFriend, observeHostile } from './detection/observation.service';
export { sweepArea, effectiveSweepRange } from './detection/sweep.service';
export {
  CONTACT_ID_PATTERN,
  CONTACT_TARGET_TYPES,
  contactHexes,
  contactNumber,
} from './detection/contact.types';
export type {
  Contact,
  ContactTargetType,
  ObservedContact,
  IdentifiedContact,
  Identification,
  SuspectContact,
} from './detection/contact.types';
export type { FriendObservation, HostileObservation } from './detection/observation.types';
export {
  WAYPOINT_REFUSAL_MESSAGES,
  carrierOf,
  waypointRefusal,
} from './units/carrier-orders.service';
export { CarrierOrderKind } from './units/carrier-orders.service';
export type {
  CarrierMode,
  CarrierNavigation,
  CarrierOrder,
  MissionOutcome,
  WaypointRefusal,
} from './units/carrier-orders.service';
export type { MovePlan, MoveRefusal } from './units/unit-movement.service';
