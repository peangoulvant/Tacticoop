import type {
  ComponentKind,
  GameConfig,
  ShipClass,
  SpecialActionKind,
  WeaponKind,
} from '../config/game.config';
import { sameHex, type Hex } from '../map/hex.service';
import type { NavalCategory } from '../map/terrain.model';

export const SIDES = ['friend', 'hostile'] as const;
export type Side = (typeof SIDES)[number];

/**
 * État d'activation dans le cycle (SF-03.6). « En cours » commence au premier ordre exécuté
 * (SF-03.3). Le porte-avions n'est pas activable. Une unité hostile est activée par l'IA, jamais
 * par le joueur (AB-39) ; une unité hostile n'est jamais « en cours » entre deux décisions du
 * joueur, car sa réaction est résolue entièrement.
 */
export const ACTIVATION_STATUSES = [
  'available',
  'in_progress',
  'activated',
  'not_activable',
] as const;
export type ActivationStatus = (typeof ACTIVATION_STATUSES)[number];

/**
 * Unité navale : seulement l'état courant. Les caractéristiques fixes de sa classe (PV maximum,
 * catégorie de navigation, coût…) restent dans `GameConfig.ships[shipClass]` (`ShipSpec`).
 */
export interface Unit {
  id: string;
  side: Side;
  shipClass: ShipClass;
  position: Hex;
  hp: number;
  /** Déplacement maximal par activation, en hexagones, contraintes initiales comprises. */
  movement: number;
  /** Stocks courants, dotation initiale comprise après contraintes. */
  missiles: number;
  torpedoes: number;
  /** Hélicoptères embarqués (un seul utilisable à la fois : règle de D-03, non gérée ici). */
  helicopters: number;
  /** Munitions restantes de la défense active automatique (G-09.9.7, AB-59). */
  defenseAmmo: number;
  /** Leurres restants, par type de projectile qu'ils détournent (G-09 §4, AB-60). */
  decoys: Record<WeaponKind, number>;
  /**
   * Tentatives d'interception du cycle `cycle`, une par missile au plus (G-09.9.11) ; une entrée
   * d'un cycle passé ne compte plus.
   */
  defenseAttempts: { cycle: number; projectileIds: string[] };
  activation: ActivationStatus;
  /**
   * Composants hors service (G-09 §3.1, AB-54), sans doublon ; vide pour une unité intacte. Un
   * composant absent de la liste est fonctionnel.
   */
  disabledComponents: ComponentKind[];
  /** Un déplacement a déjà été exécuté pendant l'activation en cours (un seul par activation). */
  hasMoved: boolean;
  /**
   * Destination persistante d'une unité du joueur (AB-65), conservée d'un cycle à l'autre jusqu'à
   * son atteinte, sa modification ou son annulation ; `null` : unité immobilisée. Toujours `null`
   * pour l'IA et pour le porte-avions, qui n'ont pas de navigation persistante.
   */
  destination: Hex | null;
  /**
   * Cycle où « Modifier la destination » a été exécuté (AB-65), ou `null`. Le statut « destination
   * mise à jour » dure jusqu'à la fin de cette activation : il se déduit de ce cycle et de
   * `activation` (voir G-07), sans drapeau à remettre à zéro à chaque fin d'activation, d'ouverture
   * de cycle ou de destruction, comme `lastSpecialActionCycle` pour les créneaux.
   */
  destinationUpdatedCycle: number | null;
  /**
   * Cycle du dernier usage de chaque action spéciale ; sert au délai de récupération, au bruit du
   * balayage (AB-33, AB-34) et aux créneaux de l'activation : un créneau est pris quand une de ses
   * actions a été faite ce cycle (`isSlotUsed`, AB-58). Une action jamais utilisée n'a pas d'entrée.
   */
  lastSpecialActionCycle: Partial<Record<SpecialActionKind, number>>;
}

export interface UnitModifiers {
  /** Facteur appliqué aux dotations (missiles, torpilles), arrondi inférieur. */
  ammoFactor: number;
  /** Plafond de déplacement, ou null. Ne s'applique pas au porte-avions. */
  movementCap: number | null;
}

/**
 * Toute unité navale hors porte-avions est activable (G-03.2.4) : les alliées par le joueur, les
 * hostiles par l'IA (AB-39). Exemple : une frégate hostile commence disponible, le porte-avions
 * allié non.
 */
function initialActivation(_side: Side, category: NavalCategory): ActivationStatus {
  return category === 'carrier' ? 'not_activable' : 'available';
}

/**
 * Crée une unité à sa dotation de départ, d'après la fiche de sa classe dans `GameConfig` et les
 * contraintes de la mission.
 *
 * Exemple : une frégate DA (6 missiles) avec « Stocks de munitions limités » (facteur 0,7) reçoit
 * 4 missiles (6 × 0,7 = 4,2 arrondi à l'inférieur) ; avec « Météo défavorable » son déplacement de
 * 3 est plafonné à 2. Le porte-avions n'est jamais plafonné.
 */
export function createUnit(
  id: string,
  side: Side,
  shipClass: ShipClass,
  position: Hex,
  config: GameConfig,
  modifiers: UnitModifiers,
): Unit {
  const spec = config.ships[shipClass];
  const capped =
    modifiers.movementCap !== null && spec.category !== 'carrier'
      ? Math.min(spec.movement, modifiers.movementCap)
      : spec.movement;
  return {
    id,
    side,
    shipClass,
    position,
    hp: spec.maxHp,
    movement: capped,
    missiles: Math.floor(spec.missiles * modifiers.ammoFactor),
    torpedoes: Math.floor(spec.torpedoes * modifiers.ammoFactor),
    helicopters: spec.helicopters,
    defenseAmmo: spec.defenseAmmo,
    decoys: { ...spec.decoys },
    defenseAttempts: { cycle: 0, projectileIds: [] },
    disabledComponents: [],
    activation: initialActivation(side, spec.category),
    hasMoved: false,
    destination: null,
    destinationUpdatedCycle: null,
    lastSpecialActionCycle: {},
  };
}

/**
 * Ordre stable des unités pour les départages (AB-38, AB-59) : par classe, puis par identifiant. Les
 * identifiants `F001` / `H001` ne portent plus la classe (AB-63) ; ce classement conserve l'ordre
 * qu'avaient les anciens identifiants `friend-<classe>-<n>` et `hostile-<classe>-<n>`, donc le
 * comportement de l'IA.
 */
export function compareByClassThenId(
  a: { shipClass: ShipClass; id: string },
  b: { shipClass: ShipClass; id: string },
): number {
  if (a.shipClass !== b.shipClass) return a.shipClass < b.shipClass ? -1 : 1;
  return a.id === b.id ? 0 : a.id < b.id ? -1 : 1;
}

/** Statut de mobilité d'une unité alliée, déduit de ses données (AB-65), sans drapeau stocké. */
export type MobilityStatus = 'immobilised' | 'destination_updated' | 'pursuing';

/**
 * Statut de mobilité : sans destination, l'unité est immobilisée ; « destination mise à jour » dure
 * jusqu'à la fin de l'activation où elle a été modifiée ; sinon elle poursuit sa destination.
 * Exemple : `destinationUpdatedCycle` égal au cycle courant et activation en cours → mise à jour.
 */
export function mobilityStatus(unit: Unit, cycle: number): MobilityStatus {
  if (unit.destination === null) return 'immobilised';
  const updated = unit.destinationUpdatedCycle === cycle && unit.activation === 'in_progress';
  return updated ? 'destination_updated' : 'pursuing';
}

/** Le composant de l'unité est hors service. Exemple : après une panne de l'arbre de transmission, `true`. */
export function isDisabled(unit: Unit, component: ComponentKind): boolean {
  return unit.disabledComponents.includes(component);
}

/**
 * Unité en jeu sur la case donnée, ou `undefined` (une seule unité navale par hexagone, SF-02).
 * Exemple : `unitAt(units, { col: 4, row: 2 })` rend la frégate qui s'y trouve.
 */
export function unitAt(units: readonly Unit[], hex: Hex): Unit | undefined {
  return units.find((unit) => sameHex(unit.position, hex));
}
