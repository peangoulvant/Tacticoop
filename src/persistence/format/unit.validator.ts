import * as engine from '../../engine';
import { checkUnitDecoys } from './decoy.validator';
import {
  firstProblem,
  isCount,
  isHexOn,
  isOneOf,
  isPositive,
  isRecord,
  isShipClass,
  type Json,
  type Problem,
} from './guards.validator';

function checkUnitIdentity(unit: Json): Problem {
  if (!isOneOf(engine.SIDES, unit.side)) return `camp inconnu pour l’unité ${String(unit.id)}`;
  // Identifiant canonique du camp : `F001` pour un allié, `H001` pour un hostile (AB-63).
  if (engine.entityNumber('unit', unit.side, unit.id) === null)
    return 'identifiant d’unité invalide';
  return isShipClass(unit.shipClass)
    ? null
    : `classe de bâtiment inconnue pour l’unité ${String(unit.id)}`;
}

const UNIT_COUNTERS = [
  'hp',
  'movement',
  'missiles',
  'torpedoes',
  'helicopters',
  'defenseAmmo',
] as const;

/** Cycle du dernier usage de chaque action spéciale : une action connue, un cycle positif (AB-34). */
function checkSpecialActionCycles(unit: Json): Problem {
  const cycles = unit.lastSpecialActionCycle;
  if (!isRecord(cycles))
    return `usages d’actions spéciales illisibles pour l’unité ${String(unit.id)}`;
  const valid = Object.entries(cycles).every(
    ([kind, cycle]) => isOneOf(engine.SPECIAL_ACTION_KINDS, kind) && isPositive(cycle),
  );
  return valid ? null : `usages d’actions spéciales invalides pour l’unité ${String(unit.id)}`;
}

/** Tentatives d'interception du cycle : un cycle positif ou nul et des identifiants de projectile (AB-59). */
function checkDefenseAttempts(unit: Json): Problem {
  const attempts = unit.defenseAttempts;
  const valid =
    isRecord(attempts) &&
    isCount(attempts.cycle) &&
    Array.isArray(attempts.projectileIds) &&
    attempts.projectileIds.every(
      (id) => typeof id === 'string' && engine.isEntityId('missile', id),
    ) &&
    new Set(attempts.projectileIds).size === attempts.projectileIds.length;
  return valid ? null : `tentatives d’interception invalides pour l’unité ${String(unit.id)}`;
}

/** Composants hors service : une liste de composants connus, sans doublon (AB-54). */
function checkDisabledComponents(unit: Json): Problem {
  const list = unit.disabledComponents;
  const valid =
    Array.isArray(list) &&
    list.every((kind) => isOneOf(engine.COMPONENT_KINDS, kind)) &&
    new Set(list).size === list.length;
  return valid ? null : `composants hors service invalides pour l’unité ${String(unit.id)}`;
}

/** État d'activation et drapeau : activation connue, déplacement booléen. */
function checkActivationFlags(unit: Json): Problem {
  if (!isOneOf(engine.ACTIVATION_STATUSES, unit.activation)) return 'état d’activation inconnu';
  return typeof unit.hasMoved === 'boolean' ? null : 'état de déplacement illisible';
}

/**
 * Destination persistante et cycle de sa dernière modification (AB-65) : sur la carte, ou absentes.
 * Seules les unités alliées autres que le porte-avions en ont une : l'IA et le porte-avions gardent
 * leur navigation actuelle.
 */
function checkDestination(unit: Json, map: engine.GameMap): Problem {
  const { destination, destinationUpdatedCycle } = unit;
  const cycleOk = destinationUpdatedCycle === null || isPositive(destinationUpdatedCycle);
  const destinationOk = destination === null || isHexOn(map, destination);
  const allowed = unit.side === 'friend' && unit.shipClass !== 'carrier';
  const absent = destination === null && destinationUpdatedCycle === null;
  return cycleOk && destinationOk && (allowed || absent)
    ? null
    : `destination invalide pour l’unité ${String(unit.id)}`;
}

function checkUnitState(unit: Json, map: engine.GameMap): Problem {
  if (!isHexOn(map, unit.position)) return `unité ${String(unit.id)} hors de la carte`;
  if (!UNIT_COUNTERS.every((key) => isCount(unit[key]))) {
    return `valeurs numériques invalides pour l’unité ${String(unit.id)}`;
  }
  return (
    checkActivationFlags(unit) ??
    checkDestination(unit, map) ??
    checkSpecialActionCycles(unit) ??
    checkDisabledComponents(unit) ??
    checkDefenseAttempts(unit) ??
    checkUnitDecoys(unit)
  );
}

function checkUnit(unit: unknown, map: engine.GameMap): Problem {
  if (!isRecord(unit)) return 'unité illisible';
  return checkUnitIdentity(unit) ?? checkUnitState(unit, map);
}

function checkUniqueness(units: readonly engine.Unit[]): Problem {
  if (new Set(units.map((unit) => unit.id)).size !== units.length)
    return 'identifiants d’unité en double';
  const cells = new Set(units.map((unit) => `${unit.position.col},${unit.position.row}`));
  return cells.size === units.length ? null : 'deux unités sur la même case';
}

/**
 * Une escorte perdue par la destruction du porte-avions (AB-03.2) n'en a plus : `destroyUnit` le
 * retire des unités et le consigne dans les pertes.
 */
function isCarrierLost(state: Json): boolean {
  const { losses } = state;
  return (
    state.outcome === 'defeat' &&
    state.outcomeCause === 'carrier_destroyed' &&
    Array.isArray(losses) &&
    losses.some((loss) => isRecord(loss) && loss.shipClass === 'carrier' && loss.side === 'friend')
  );
}

/**
 * Le porte-avions existe, une seule fois, si et seulement si la mission est une escorte. Seule
 * exception : une escorte perdue par `carrier_destroyed`, dont le porte-avions détruit a disparu.
 */
function checkCarrierConsistency(
  units: readonly engine.Unit[],
  state: Json,
  escort: boolean,
): Problem {
  const carriers = units.filter((unit) => unit.shipClass === 'carrier').length;
  // Vérifie qu'en escorte, il y a un porte-avions, sauf si la mission est perdue par destruction du porte-avions.
  const isConsistent = escort
    ? carriers === 1 || (carriers === 0 && isCarrierLost(state))
    : carriers === 0;
  // Retourne null si la cohérence est respectée, sinon un message d'erreur.
  return isConsistent ? null : 'porte-avions incohérent avec la mission';
}

/** Une sauvegarde n'est faite qu'entre deux séquences complètes (PERSISTANCE.md). */
function checkNoActivationInProgress(units: readonly engine.Unit[]): Problem {
  return units.some((unit) => unit.activation === 'in_progress')
    ? 'activation en cours : sauvegarde incomplète'
    : null;
}

/**
 * L'objectif est de vérifier la cohérence des unités dans l'état de la sauvegarde.
 * Les unités sont validées individuellement,
 * puis collectivement pour vérifier l'unicité des identifiants et des positions, ainsi que la cohérence du porte-avions.
 * (PERSISTANCE.md)
 *
 * @param state
 * @param map
 * @param escort
 * @returns
 */
export function checkUnits(state: Json, map: engine.GameMap, escort: boolean): Problem {
  const units = state.units;
  if (!Array.isArray(units)) return 'unités illisibles';
  const first = units.map((unit) => checkUnit(unit, map)).find((problem) => problem !== null);
  if (first) return first;
  const valid = units as engine.Unit[];
  return firstProblem([
    () => checkUniqueness(valid),
    () => checkCarrierConsistency(valid, state, escort),
    () => checkNoActivationInProgress(valid),
  ]);
}
