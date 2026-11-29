import type { GameConfig } from '../config/game.config';
import type { GameEvent, MissionState, Progress } from '../core/game.types';
import { isDisabled, type Unit } from '../units/unit.model';
import { destroyUnit } from './projectile-progress.service';

/*
 * Coque hors service (G-09 §3.1, AB-54) : à la clôture de chaque cycle, tout navire dont la coque
 * est hors service perd `hullDisabledHpLoss` PV, tant qu'elle n'est pas réparée. À zéro PV il est
 * détruit comme après un impact (`destroyUnit`) ; le camp « tireur » est alors le sien, de sorte
 * que le contact d'un navire hostile ainsi détruit reste connu du joueur (brouillard de guerre,
 * AB-49) et que la perte d'un navire allié reste visible.
 */

/** Événement du journal pour une unité alliée ; aucun pour un navire hostile (SF-05 §5). */
function hullEvent(
  mission: MissionState,
  unit: Unit,
  hpLost: number,
  destroyed: boolean,
): GameEvent[] {
  return unit.side === 'friend'
    ? [
        {
          type: 'HULL_DAMAGED',
          cycle: mission.cycle,
          unitId: unit.id,
          shipClass: unit.shipClass,
          hpLost,
          destroyed,
        },
      ]
    : [];
}

/**
 * Applique la perte de PV de la coque à chaque unité concernée, dans l'ordre des unités. Les PV
 * réellement perdus ne dépassent jamais ceux qui restent. Exemple avec une perte de 10 : une
 * unité à 25 PV passe à 15 ; une unité à 6 PV est détruite et l'événement annonce 6 PV perdus.
 */
export function applyHullAttrition(mission: MissionState, config: GameConfig): Progress {
  let state = mission;
  const events: GameEvent[] = [];
  for (const unit of mission.units.filter((u) => isDisabled(u, 'hull'))) {
    const hp = unit.hp - config.combat.hullDisabledHpLoss;
    const hpLost = unit.hp - Math.max(hp, 0);
    events.push(...hullEvent(mission, unit, hpLost, hp <= 0));
    state =
      hp > 0
        ? { ...state, units: state.units.map((u) => (u.id === unit.id ? { ...u, hp } : u)) }
        : destroyUnit(state, unit, unit.side);
  }
  return { state, events };
}
