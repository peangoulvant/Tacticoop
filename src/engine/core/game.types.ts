/*
 * Types centraux du moteur : l'état de la partie, les commandes que le joueur peut envoyer, les
 * événements que le moteur produit et les erreurs qu'il renvoie.
 *
 * Le moteur est une fonction pure : `executeCommand(état, commande, config)` renvoie soit
 * `{ ok: true, state, events }` (nouvel état et événements du journal), soit
 * `{ ok: false, error }` (refus, sans nouvel état). L'état reçu n'est jamais modifié.
 *
 *   commande ──► executeCommand ──► gestionnaire de la commande ──► règles (units/, detection/…)
 *                                          │
 *                                          └─► CommandResult { ok, state, events } ou { ok: false, error }
 *
 * Exemple : { type: 'CHANGE_DESTINATION', unitId: 'F002', destination: { col: 9, row: 2 } }
 * accepté produit un état où la FREMM s'est rapprochée de (9, 2), dans sa limite de mouvement,
 * et l'événement UNIT_MOVED.
 */

import type {
  ComponentKind,
  PurchasableShipClass,
  ShipClass,
  WeaponKind,
} from '../config/game.config';
import type { Decoy } from '../combat/decoy.types';
import type { FireRefusal, Loss, Projectile, ShotTarget } from '../combat/projectile.types';
import type { Contact, Identification } from '../detection/contact.types';
import type { IdCounters } from './entity-id.service';
import type { GameMap } from '../map/game-map.service';
import type { Hex } from '../map/hex.service';
import type {
  CarrierNavigation,
  CarrierOrder,
  MissionOutcome,
  WaypointRefusal,
} from '../units/carrier-orders.service';
import type {
  Constraint,
  Difficulty,
  LaunchBlocker,
  MissionKind,
  MissionSetup,
} from '../missions/setup.service';
import type { MoveRefusal } from '../units/unit-movement.service';
import type { Unit } from '../units/unit.model';

/** Commande de Mobilité qui déplace une unité du joueur (AB-65) : « Poursuivre » ou « Modifier la destination ». */
export const MOBILITY_ORDERS = ['pursue', 'change_destination'] as const;
export type MobilityOrder = (typeof MOBILITY_ORDERS)[number];

/** Cause principale d'une victoire, affichée avec le résultat (G-13.2 Q2). */
export const VICTORY_CAUSES = ['carrier_arrived', 'hostile_fleet_destroyed'] as const;
export type VictoryCause = (typeof VICTORY_CAUSES)[number];

/** Cause principale d'une défaite. */
export const DEFEAT_CAUSES = [
  'all_units_destroyed',
  'carrier_destroyed',
  'all_escorts_destroyed',
] as const;
export type DefeatCause = (typeof DEFEAT_CAUSES)[number];

/** État réel complet de la partie (AT-03). Un état en préparation n'a ni carte ni unités. */
export interface PreparationState {
  status: 'preparation';
  setup: MissionSetup;
}

export interface MissionState {
  status: 'in_progress';
  /** Choix de préparation, verrouillés après lancement. */
  setup: MissionSetup;
  map: GameMap;
  /** Point A ; point B uniquement en escorte. */
  start: Hex;
  goal: Hex | null;
  units: Unit[];
  cycle: number;
  /** Navigation du porte-avions ; `null` hors mission d'escorte. */
  carrierNavigation: CarrierNavigation | null;
  /** Résultat de la mission une fois terminée ; les commandes sont alors refusées. */
  outcome: MissionOutcome | null;
  /** Cause principale du résultat, affichée avec lui (G-13.2 Q2) ; `null` tant que la mission continue. */
  outcomeCause: VictoryCause | DefeatCause | null;
  /** Contacts du camp ami : zones de la veille et navires identifiés (SF-04, AB-18, AB-25). */
  friendContacts: Contact[];
  /** Numéro du prochain contact du camp ami : les identifiants ne sont jamais réutilisés (AB-21). */
  nextContactNumber: number;
  /**
   * Contacts du camp hostile (l'IA), construits comme ceux du camp ami (AB-35). Jamais exposés au
   * joueur : ni projection, ni événement, ni journal (SF-06 §2).
   */
  hostileContacts: Contact[];
  /** Numéro du prochain contact du camp hostile (numérotation propre à chaque camp). */
  nextHostileContactNumber: number;
  /** Projectiles en vol des deux camps, jamais exposés tels quels (AB-47, AB-49). */
  projectiles: Projectile[];
  /** Leurres en place des deux camps, jamais exposés tels quels (AB-60). */
  decoys: Decoy[];
  /** Numéro du prochain lancement : l'ordre fixe des projectiles (AB-48). */
  nextLaunchNumber: number;
  /**
   * Prochains numéros d'identifiant des missiles, torpilles et leurres, par camp (AB-63). Jamais
   * réduits : un identifiant n'est pas réattribué après la disparition de son entité.
   */
  idCounters: IdCounters;
  /** Navires détruits des deux camps, dans l'ordre des destructions (G-13.3). */
  losses: Loss[];
  /** État du générateur de hasard, conservé pour que la reprise poursuive la même suite (AB-24). */
  rngState: number;
}

export type GameState = PreparationState | MissionState;

/** Commandes de préparation et de lancement (SF-01). */
export type PreparationCommand =
  | { type: 'SELECT_MISSION'; mission: MissionKind }
  | { type: 'SET_DIFFICULTY'; difficulty: Difficulty }
  | { type: 'SET_CONSTRAINTS'; constraints: Constraint[] }
  | { type: 'DRAW_RANDOM_CONSTRAINTS'; count: number; seed: number }
  | { type: 'ADD_SHIP'; shipClass: PurchasableShipClass }
  | { type: 'REMOVE_SHIP'; shipClass: PurchasableShipClass }
  | { type: 'LAUNCH_MISSION'; seed: number };

/** Commandes d'une mission en cours : mobilité, activations et actions (SF-02 §6, SF-03). */
export type MissionCommand =
  | { type: 'PURSUE_DESTINATION'; unitId: string }
  | { type: 'CHANGE_DESTINATION'; unitId: string; destination: Hex }
  | { type: 'IMMOBILISE_UNIT'; unitId: string }
  | { type: 'END_ACTIVATION'; unitId: string }
  | { type: 'END_CYCLE_EARLY' }
  | { type: 'ORDER_CARRIER'; order: CarrierOrder }
  | { type: 'SWEEP'; unitId: string }
  | { type: 'FIRE'; unitId: string; weapon: WeaponKind; target: ShotTarget }
  | { type: 'REPAIR'; unitId: string; component: ComponentKind }
  | { type: 'DEPLOY_DECOY'; unitId: string; weapon: WeaponKind; hex: Hex }
  | { type: 'CLOSE_CYCLE' };

export type GameCommand = PreparationCommand | MissionCommand;

export type GameEvent =
  | { type: 'MISSION_LAUNCHED'; mission: MissionKind; cycle: number }
  | {
      type: 'UNIT_MOVED';
      unitId: string;
      shipClass: ShipClass;
      from: Hex;
      to: Hex;
      cycle: number;
      /** Déplacement interrompu avant la destination par un obstacle inconnu du joueur (SF-02.15). */
      interrupted?: true;
      /**
       * Commande de Mobilité qui a produit le déplacement et destination visée (AB-65). Arriver à
       * la destination se lit dans l'événement : `to` égale `destination`, sans événement à part.
       */
      order: MobilityOrder;
      destination: Hex;
    }
  /** Destination supprimée par « Immobiliser » (AB-65) : pas de déplacement, une seule entrée par commande. */
  | { type: 'UNIT_IMMOBILISED'; unitId: string; shipClass: ShipClass; cycle: number }
  | { type: 'CYCLE_STARTED'; cycle: number }
  /** `unitId` : le porte-avions (AB-63). */
  | { type: 'CARRIER_ORDERED'; order: CarrierOrder; cycle: number; unitId: string }
  | { type: 'CARRIER_MOVED'; from: Hex; to: Hex; cycle: number; unitId: string }
  /** Contact suspect issu de la veille : sans cible, classe ni détecteur (AB-21). */
  | { type: 'CONTACT_DETECTED'; contactId: string; cycle: number; zone: Hex[] }
  /**
   * Balayage du camp ami, toujours journalisée (AB-28) : l'unité émettrice et les navires
   * identifiés. Ni cible réelle, ni zone retirée, ni tirage.
   */
  | {
      type: 'SWEEP_PERFORMED';
      cycle: number;
      unitId: string;
      shipClass: ShipClass;
      identified: Identification[];
    }
  /** Tir du camp ami : arme et cible désignée (contact, et hexagone pour une zone suspecte, AB-46). */
  | {
      type: 'SHOT_FIRED';
      cycle: number;
      unitId: string;
      shipClass: ShipClass;
      weapon: WeaponKind;
      /** Projectile lancé par ce tir (AB-63) : relie le tir à ses événements ultérieurs. */
      projectileId: string;
      contactId: string;
      hex?: Hex;
    }
  /** Projectile adverse identifié d'office près d'une unité alliée : arme et position (AB-49). */
  | {
      type: 'PROJECTILE_DETECTED';
      cycle: number;
      projectileId: string;
      weapon: WeaponKind;
      position: Hex;
    }
  /**
   * Impact d'un projectile. Côté ami : l'unité touchée et l'arme, jamais le tireur. Un navire
   * hostile touché n'est identifié ni par type ni par classe ; un impact raté sur lui n'est pas
   * annoncé (AB-49).
   */
  | {
      type: 'PROJECTILE_IMPACT';
      cycle: number;
      projectileId: string;
      weapon: WeaponKind;
      result: 'hit' | 'missed' | 'destroyed';
      victim: { side: 'friend'; unitId: string; shipClass: ShipClass } | { side: 'hostile' };
      /** Composant mis hors service par l'impact : seulement pour une unité alliée (AB-54). */
      componentDisabled?: ComponentKind;
    }
  /**
   * Projectile resté sans effet (fin de portée, obstacle, case visée atteinte, tir manqué), annoncé
   * s'il est connu : un tir manqué et une absence de cible ne se distinguent pas (AB-49).
   */
  | { type: 'PROJECTILE_NEUTRALISED'; cycle: number; projectileId: string; weapon: WeaponKind }
  /** Leurre déployé par un bâtiment allié (AB-60) ; le déploiement hostile n'est jamais annoncé. */
  | {
      type: 'DECOY_DEPLOYED';
      cycle: number;
      decoyId: string;
      unitId: string;
      shipClass: ShipClass;
      weapon: WeaponKind;
      hex: Hex;
    }
  /** Projectile ennemi détourné par un leurre allié (AB-60) : le projectile disparaît, le leurre aussi. */
  | {
      type: 'DECOY_DIVERTED';
      cycle: number;
      /** Leurre allié qui a détourné le projectile (AB-63). */
      decoyId: string;
      projectileId: string;
      weapon: WeaponKind;
      shipClass: ShipClass;
    }
  /**
   * Signal perdu pour un projectile allié détruit par la défense active ou un leurre adverse (AB-59, AB-60) : le joueur
   * ignore la cause, d'où « probablement neutralisé ». Il nomme le lanceur (`unitId`, AB-63, utile au
   * filtrage du journal, AB-64), jamais le défenseur.
   */
  | {
      type: 'PROJECTILE_SIGNAL_LOST';
      cycle: number;
      unitId: string;
      projectileId: string;
      weapon: WeaponKind;
      shipClass: ShipClass;
    }
  /**
   * Tentative d'interception d'un missile hostile par la défense active d'un bâtiment allié
   * (AB-59). Les tentatives des bâtiments hostiles ne sont jamais annoncées.
   */
  | {
      type: 'INTERCEPTION_ATTEMPTED';
      cycle: number;
      unitId: string;
      shipClass: ShipClass;
      projectileId: string;
      intercepted: boolean;
    }
  /** Composant d'une unité alliée réparé (AB-54) ; jamais annoncé pour un navire hostile. */
  | {
      type: 'COMPONENT_REPAIRED';
      cycle: number;
      unitId: string;
      shipClass: ShipClass;
      component: ComponentKind;
    }
  /**
   * Perte de PV d'une unité alliée dont la coque est hors service, à la clôture du cycle ; la
   * destruction éventuelle est dite par `destroyed` (AB-54). Jamais annoncée pour un navire hostile.
   */
  | {
      type: 'HULL_DAMAGED';
      cycle: number;
      unitId: string;
      shipClass: ShipClass;
      hpLost: number;
      destroyed: boolean;
    }
  | { type: 'MISSION_WON'; cycle: number; cause: VictoryCause }
  | { type: 'MISSION_LOST'; cycle: number; cause: DefeatCause };

export type GameErrorCode =
  | 'WRONG_PHASE'
  | 'INVALID_CONSTRAINTS'
  | 'BUDGET_EXCEEDED'
  | 'NO_SHIP_TO_REMOVE'
  | 'LAUNCH_BLOCKED'
  | 'UNIT_NOT_FOUND'
  | 'UNIT_NOT_ACTIVABLE'
  | 'UNIT_ALREADY_ACTIVATED'
  | 'ACTIVATION_IN_PROGRESS'
  | 'ALREADY_MOVED'
  | 'NO_DESTINATION'
  | 'PROPELLER_SHAFT_DISABLED'
  | 'SPECIAL_ACTION_USED'
  | 'ON_COOLDOWN'
  | 'NO_SENSORS'
  | 'NO_AMMO'
  | 'SENSORS_DISABLED'
  | 'WEAPON_SYSTEM_DISABLED'
  | 'NOTHING_TO_REPAIR'
  | 'NO_DECOY'
  | 'DECOY_HEX_REFUSED'
  | 'COMPONENT_NOT_DISABLED'
  | 'FIRE_REFUSED'
  | 'MOVE_REFUSED'
  | 'NOT_ESCORT_MISSION'
  | 'NAVIGATION_QUOTA_USED'
  | 'WAYPOINT_REFUSED'
  | 'NOT_AT_CYCLE_END'
  | 'MISSION_ENDED';

/** Erreur métier explicite ; une commande rejetée ne modifie jamais l'état. */
export interface GameError {
  code: GameErrorCode;
  message: string;
  /** Renseigné pour LAUNCH_BLOCKED. */
  blockers?: LaunchBlocker[];
  /** Renseigné pour MOVE_REFUSED : le motif connu du refus. */
  moveRefusal?: MoveRefusal;
  /** Renseigné pour FIRE_REFUSED : le motif connu du refus. */
  fireRefusal?: FireRefusal;
  /** Renseigné pour WAYPOINT_REFUSED : le motif connu du refus. */
  waypointRefusal?: WaypointRefusal;
}

/**
 * Trame de résolution (AB-62) : après les `upTo` premiers événements du résultat, l'état calculé
 * par le moteur est `state`. Trace neutre, en sortie seulement : ni l'état, ni l'ordre de
 * résolution, ni le hasard, ni la sauvegarde n'en dépendent, et le moteur ne connaît ni durée ni
 * animation. `upTo` croît au sens large (plusieurs trames peuvent suivre le même événement) ; la
 * dernière trame est toujours `{ upTo: events.length, state }`.
 */
export interface Frame {
  upTo: number;
  state: MissionState;
}

export type CommandResult =
  | {
      ok: true;
      state: GameState;
      events: GameEvent[];
      /** Trames d'une commande de mission acceptée (absentes en préparation). */
      frames?: Frame[];
    }
  | { ok: false; error: GameError };

/** Résultat d'une transition automatique : le nouvel état, les événements produits et leurs trames. */
export interface Progress {
  state: MissionState;
  events: GameEvent[];
  frames?: Frame[];
}
