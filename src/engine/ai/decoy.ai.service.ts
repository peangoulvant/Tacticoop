/*
 * Politique de déploiement de leurre de l'IA (AB-60, `PROPOSÉ`, D-13) : elle ne sait que ce que
 * `observeHostile` lui montre, c'est-à-dire un projectile adverse identifié, avec son arme et sa
 * position seulement. Un projectile identifié près de l'unité est une menace immédiate (G-10.2,
 * priorité dynamique) : elle y répond par un leurre du type correspondant, à la place de son tir de
 * l'activation (même créneau tactique). Jamais de déploiement préventif. Les conditions d'usage sont
 * celles du joueur : l'IA passe par la commande `deployDecoy` (stock, créneau, délai de récupération).
 */
import type { GameConfig, WeaponKind } from '../config/game.config';
import { deployableHexes } from '../combat/decoy.service';
import type { HostileObservation } from '../detection/observation.types';
import { hexDistance, type Hex } from '../map/hex.service';
import type { Unit } from '../units/unit.model';

/**
 * Leurre à déployer, ou `null` : le projectile adverse identifié le plus proche (identifiant à égale
 * distance), à portée d'identification de l'unité, dont l'unité a un leurre en stock ; l'hexagone
 * est celui, à portée de déploiement, le plus proche de la position vue du projectile (le premier
 * dans l'ordre des lignes puis des colonnes à égalité) : elle ne connaît pas sa trajectoire.
 */
export function chooseDecoy(
  observation: HostileObservation,
  unit: Unit,
  config: GameConfig,
): { weapon: WeaponKind; hex: Hex } | null {
  const range = config.combat.projectileDetectionRange;
  const [threat] = observation.projectiles
    .filter(
      (p) =>
        p.side !== unit.side &&
        unit.decoys[p.weapon] > 0 &&
        hexDistance(unit.position, p.position) <= range,
    )
    // Le tri est stable et les projectiles observés sont déjà dans l'ordre de lancement (AB-48) :
    // à égale distance, le plus ancien passe en premier.
    .sort(
      (a, b) => hexDistance(unit.position, a.position) - hexDistance(unit.position, b.position),
    );
  if (!threat) return null;
  const hex = deployableHexes(observation.map, unit, config).reduce<Hex | null>(
    (best, candidate) =>
      !best || hexDistance(candidate, threat.position) < hexDistance(best, threat.position)
        ? candidate
        : best,
    null,
  );
  return hex ? { weapon: threat.weapon, hex } : null;
}
