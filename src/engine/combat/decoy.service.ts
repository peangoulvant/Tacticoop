import type { GameConfig, WeaponKind } from '../config/game.config';
import type { GameEvent, MissionState } from '../core/game.types';
import type { Rng } from '../core/rng.service';
import { hexDistance, type Hex } from '../map/hex.service';
import { compareByClassThenId, type Side, type Unit } from '../units/unit.model';
import type { Contact } from '../detection/contact.types';
import type { Decoy, DecoySource, ObservedDecoy } from './decoy.types';
import type { Projectile } from './projectile.types';
import { isWaterHex } from './trajectory.service';

/*
 * Leurres (G-09 §4, AB-60) : déploiement sur un hexagone d'eau proche du bâtiment, diversion des
 * projectiles du camp adverse de leur type, expiration à la clôture du cycle, et ce qu'un camp en
 * connaît. Un leurre n'est pas une unité : aucune règle d'occupation ne s'y applique (G-09 §2).
 */

/*****************************
 *
 * PARTIE DÉPLOIEMENT
 *
 *****************************/

/**
 * Hexagone où l'unité peut déployer un leurre : de l'eau, à 1 hexagone au moins (pas sous elle) et
 * `deployRange` au plus. Un hexagone occupé par un navire reste permis : le refuser révélerait un
 * navire ennemi non détecté (SF-02.10), et un leurre cohabite avec une unité.
 */
export function isDeployableHex(
  map: MissionState['map'],
  unit: Unit,
  hex: Hex,
  config: GameConfig,
): boolean {
  const distance = hexDistance(unit.position, hex);
  return isWaterHex(map, hex) && distance >= 1 && distance <= config.combat.decoys.deployRange;
}

/** Tous les hexagones où l'unité peut déployer un leurre, dans l'ordre des lignes puis des colonnes. */
export function deployableHexes(map: MissionState['map'], unit: Unit, config: GameConfig): Hex[] {
  const range = config.combat.decoys.deployRange;
  const hexes: Hex[] = [];
  for (let row = unit.position.row - range; row <= unit.position.row + range; row++) {
    for (let col = unit.position.col - range; col <= unit.position.col + range; col++) {
      if (isDeployableHex(map, unit, { col, row }, config)) hexes.push({ col, row });
    }
  }
  return hexes;
}

/** Leurre `id` (identifiant attribué par la commande, AB-63) que `unit` dépose au cycle courant : il existe ce cycle et les suivants, `lifetimeCycles` en tout. */
export function deployedDecoy(
  id: string,
  unit: Unit,
  weapon: WeaponKind,
  position: Hex,
  cycle: number,
  config: GameConfig,
): Decoy {
  return {
    id,
    ownerId: unit.id,
    side: unit.side,
    weapon,
    shipClass: unit.shipClass,
    position,
    lastCycle: cycle + config.combat.decoys.lifetimeCycles - 1,
    testedProjectileIds: [],
  };
}

/*****************************
 *
 * PARTIE DIVERSION ET EXPIRATION
 *
 *****************************/

/** Leurres du camp adverse, de ce type, qui couvrent le projectile et ne l'ont pas encore testé. */
function decoysTesting(state: MissionState, projectile: Projectile, config: GameConfig): Decoy[] {
  return state.decoys
    .filter(
      (d) =>
        d.side !== projectile.side &&
        d.weapon === projectile.weapon &&
        hexDistance(d.position, projectile.position) <= config.combat.decoys.effectRadius &&
        !d.testedProjectileIds.includes(projectile.id),
    )
    .sort(
      (a, b) =>
        hexDistance(a.position, projectile.position) -
          hexDistance(b.position, projectile.position) ||
        // Départage à égale distance : l'unité déployeuse (classe puis identifiant), comme avant
        // les identifiants F001 / H001 qui ne portent plus la classe (AB-59, AB-63).
        compareByClassThenId(
          { shipClass: a.shipClass, id: a.ownerId },
          { shipClass: b.shipClass, id: b.ownerId },
        ) ||
        a.id.localeCompare(b.id),
    );
}

/** Annonce au joueur : seulement la diversion d'un projectile ennemi par un de ses leurres. */
function divertedEvents(state: MissionState, decoy: Decoy, projectile: Projectile): GameEvent[] {
  return decoy.side === 'friend'
    ? [
        {
          type: 'DECOY_DIVERTED',
          cycle: state.cycle,
          decoyId: decoy.id,
          projectileId: projectile.id,
          weapon: projectile.weapon,
          shipClass: decoy.shipClass,
        },
      ]
    : [];
}

/**
 * Les leurres compatibles testent le projectile, du plus proche au plus éloigné (identifiant à
 * égale distance), jusqu'à une diversion réussie. Chaque couple projectile et leurre n'est testé
 * qu'une fois, même après un échec ; le tirage est toujours effectué. Une réussite retire le leurre
 * et rend `diverted` : l'appelant retire le projectile. Les leurres passent avant la défense active
 * (G-09.9.12).
 */
export function divertByDecoys(
  state: MissionState,
  projectile: Projectile,
  config: GameConfig,
  rng: Rng,
): { state: MissionState; events: GameEvent[]; diverted: boolean } {
  let current = state;
  for (const decoy of decoysTesting(state, projectile, config)) {
    const diverted = rng() < config.combat.decoys.diversionProbability;
    const tested = { ...decoy, testedProjectileIds: [...decoy.testedProjectileIds, projectile.id] };
    current = {
      ...current,
      decoys: current.decoys.flatMap((d) => (d.id !== decoy.id ? [d] : diverted ? [] : [tested])),
    };
    if (diverted) {
      return { state: current, events: divertedEvents(current, decoy, projectile), diverted };
    }
  }
  return { state: current, events: [], diverted: false };
}

/** Retire, à la clôture du cycle, les leurres dont le dernier cycle d'existence est atteint (aucune annonce). */
export function expireDecoys(state: MissionState): MissionState {
  return { ...state, decoys: state.decoys.filter((d) => d.lastCycle > state.cycle) };
}

/*****************************
 *
 * PARTIE CE QU'UN CAMP EN CONNAÎT
 *
 *****************************/

/**
 * Source d'un leurre pour `side` : sa classe si c'est son leurre ; pour celui de l'adversaire, le type
 * du déployeur si `side` l'a identifié (contact identifié dont la cible est ce navire, ancien ou
 * non), sinon `null` (AB-60).
 */
function sourceOf(decoy: Decoy, side: Side, contacts: readonly Contact[]): DecoySource {
  if (decoy.side === side) return { shipClass: decoy.shipClass };
  const identified = contacts.find((c) => c.kind === 'identified' && c.source === decoy.ownerId);
  return identified?.kind === 'identified' ? { targetType: identified.targetType } : null;
}

/**
 * Leurres que `side` connaît : les siens, toujours ; ceux de l'adversaire dès qu'ils sont à
 * `projectileDetectionRange` hexagones d'une de ses unités, sans tirage (même règle que les
 * projectiles, AB-49). Ni les projectiles déjà testés ni le déployeur exact ne sont exposés ; la
 * source est celle que `side` connaît (`sourceOf`), et les cycles restants se lisent comme ceux d'un
 * projectile à sa position : ce que la règle de durée (3 cycles) donne à qui voit le leurre.
 */
export function observedDecoys(
  mission: MissionState,
  side: Side,
  config: GameConfig,
): ObservedDecoy[] {
  const range = config.combat.projectileDetectionRange;
  const contacts = side === 'friend' ? mission.friendContacts : mission.hostileContacts;
  return mission.decoys
    .filter(
      (d) =>
        d.side === side ||
        mission.units.some((u) => u.side === side && hexDistance(u.position, d.position) <= range),
    )
    .map((d) => ({
      id: d.id,
      side: d.side,
      weapon: d.weapon,
      position: d.position,
      source: sourceOf(d, side, contacts),
      cyclesLeft: d.lastCycle - mission.cycle + 1,
    }));
}
