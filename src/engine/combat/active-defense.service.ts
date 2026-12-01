import type { GameConfig } from '../config/game.config';
import type { GameEvent, MissionState } from '../core/game.types';
import type { Rng } from '../core/rng.service';
import { hexDistance } from '../map/hex.service';
import { isDisabled, type Unit } from '../units/unit.model';
import type { Projectile } from './projectile.types';

/*
 * Défense active automatique antimissile (G-09 §5, AB-59). Elle n'est pas une action : à chaque pas
 * d'un missile détecté, les bâtiments du camp adverse qui l'ont à portée de protection tentent de
 * l'intercepter, du plus proche au plus éloigné (identifiant à égale distance, G-09.10.2), jusqu'à
 * ce que l'un réussisse. Une tentative consomme une munition de défense, réussie ou non, et un
 * bâtiment ne tente qu'une fois chaque missile par cycle, dans la limite de son plafond.
 */

/** Tentatives déjà faites par l'unité pendant le cycle courant. */
function attemptsThisCycle(unit: Unit, cycle: number): string[] {
  return unit.defenseAttempts.cycle === cycle ? unit.defenseAttempts.projectileIds : [];
}

/**
 * Le bâtiment peut tenter d'intercepter ce missile : munitions, capteurs et système d'armements en
 * service (G-09.9.8), missile à portée de protection, pas encore tenté ce cycle, plafond non atteint.
 */
function canIntercept(unit: Unit, missile: Projectile, cycle: number, config: GameConfig): boolean {
  const { protectionRange, maxEngagementsPerCycle } = config.combat.activeDefense;
  const attempts = attemptsThisCycle(unit, cycle);
  return (
    unit.defenseAmmo > 0 &&
    !isDisabled(unit, 'sensors') &&
    !isDisabled(unit, 'weapon-system') &&
    hexDistance(unit.position, missile.position) <= protectionRange &&
    attempts.length < maxEngagementsPerCycle &&
    !attempts.includes(missile.id)
  );
}

/** Une tentative annoncée au joueur : seulement celle d'un bâtiment allié. */
function attemptEvents(
  state: MissionState,
  unit: Unit,
  missile: Projectile,
  intercepted: boolean,
): GameEvent[] {
  return unit.side === 'friend'
    ? [
        {
          type: 'INTERCEPTION_ATTEMPTED',
          cycle: state.cycle,
          unitId: unit.id,
          shipClass: unit.shipClass,
          projectileId: missile.id,
          intercepted,
        },
      ]
    : [];
}

/**
 * Les défenseurs tentent d'intercepter le missile, jusqu'à une réussite. Le tirage est toujours
 * effectué, même à probabilité 0 ou 1 : la suite du hasard ne dépend pas de la configuration. Rend
 * l'état avec les munitions et tentatives mises à jour, les événements, et si le missile est détruit.
 * Un missile qui n'est pas identifié par le camp adverse n'est pas engagé (G-09.9.6, G-09-C2).
 */
export function interceptMissile(
  state: MissionState,
  missile: Projectile,
  config: GameConfig,
  rng: Rng,
): { state: MissionState; events: GameEvent[]; intercepted: boolean } {
  if (missile.weapon !== 'missile' || !missile.detected) {
    return { state, events: [], intercepted: false };
  }
  const defenders = state.units
    .filter((u) => u.side !== missile.side && canIntercept(u, missile, state.cycle, config))
    .sort(
      (a, b) =>
        hexDistance(a.position, missile.position) - hexDistance(b.position, missile.position) ||
        a.id.localeCompare(b.id),
    );
  let current = state;
  const events: GameEvent[] = [];
  for (const defender of defenders) {
    const intercepted = rng() < config.combat.activeDefense.interceptionProbability;
    const spent: Unit = {
      ...defender,
      defenseAmmo: defender.defenseAmmo - 1,
      defenseAttempts: {
        cycle: state.cycle,
        projectileIds: [...attemptsThisCycle(defender, state.cycle), missile.id],
      },
    };
    current = { ...current, units: current.units.map((u) => (u.id === spent.id ? spent : u)) };
    events.push(...attemptEvents(current, defender, missile, intercepted));
    if (intercepted) return { state: current, events, intercepted };
  }
  return { state: current, events, intercepted: false };
}
