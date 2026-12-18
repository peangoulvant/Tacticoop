import * as engine from '../../engine';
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

/*
 * Validation des leurres d'une sauvegarde (G-09 §4, AB-60) : un leurre est posé sur un hexagone d'eau
 * de la carte, d'un type d'arme connu, et ne garde que des identifiants de projectile valides, sans
 * doublon. Les valeurs lues dans le stockage ne sont jamais fiables avant ces contrôles.
 */

function checkDecoyIdentity(decoy: Json): Problem {
  const valid =
    isOneOf(engine.SIDES, decoy.side) &&
    // Identifiant canonique du camp : `L-F001` ou `L-H001` (AB-63).
    engine.entityNumber('decoy', decoy.side, decoy.id) !== null &&
    engine.entityNumber('unit', decoy.side, decoy.ownerId) !== null &&
    isOneOf(engine.WEAPON_KINDS, decoy.weapon) &&
    isShipClass(decoy.shipClass);
  return valid ? null : 'identité de leurre invalide';
}

/** Un leurre est posé sur un hexagone d'eau de la carte et existe encore au moins un cycle. */
function checkDecoyPlacement(decoy: Json, map: engine.GameMap): Problem {
  const valid =
    isHexOn(map, decoy.position) &&
    engine.isWaterHex(map, decoy.position) &&
    isPositive(decoy.lastCycle);
  return valid ? null : `leurre ${String(decoy.id)} invalide`;
}

/** Projectiles déjà testés : des identifiants de projectile, sans doublon. */
function checkTestedProjectiles(decoy: Json): Problem {
  const tested = decoy.testedProjectileIds;
  const valid =
    Array.isArray(tested) &&
    tested.every((id) => engine.isEntityId(decoy.weapon as engine.WeaponKind, id)) &&
    new Set(tested).size === tested.length;
  return valid ? null : `projectiles testés invalides pour le leurre ${String(decoy.id)}`;
}

function checkDecoy(decoy: unknown, map: engine.GameMap): Problem {
  if (!isRecord(decoy)) return 'leurre illisible';
  return firstProblem([
    () => checkDecoyIdentity(decoy),
    () => checkDecoyPlacement(decoy, map),
    () => checkTestedProjectiles(decoy),
  ]);
}

/** Leurres en place : formes valides, identifiants uniques. */
export function checkDecoys(state: Json, map: engine.GameMap): Problem {
  const { decoys } = state;
  if (!Array.isArray(decoys)) return 'leurres illisibles';
  const invalid = decoys.map((d) => checkDecoy(d, map)).find((problem) => problem);
  if (invalid) return invalid;
  const ids = (decoys as Json[]).map((d) => d.id);
  return new Set(ids).size === ids.length ? null : 'leurres en double';
}

/** Stocks de leurres d'une unité : deux compteurs, un par type de projectile. */
export function checkUnitDecoys(unit: Json): Problem {
  const stocks = unit.decoys;
  const valid = isRecord(stocks) && engine.WEAPON_KINDS.every((weapon) => isCount(stocks[weapon]));
  return valid ? null : `stocks de leurres invalides pour l’unité ${String(unit.id)}`;
}
