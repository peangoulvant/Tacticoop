import { useMemo } from 'react';
import * as engine from '../../../engine';

/**
 * Unité du brouillon d'une action spéciale, avec ce que le joueur connaît de la partie.
 * `unit` vaut `null` si l'unité n'existe pas, si la mission est terminée ou si le moteur refuse
 * l'action (`specialActionBlocker`) : le brouillon n'est alors plus possible.
 */
export function useActionUnit(
  mission: engine.MissionState,
  unitId: string | null,
  action: engine.SpecialActionKind,
): { observation: engine.FriendObservation; unit: engine.Unit | null } {
  // Tout repose sur ce que le joueur connaît, jamais sur l'état réel (SF-04 §1).
  const observation = useMemo(() => engine.observeFriend(mission), [mission]);
  const found = observation.units.find((u) => u.id === unitId);
  const possible =
    found !== undefined &&
    observation.outcome === null &&
    engine.specialActionBlocker(
      observation.units,
      found,
      action,
      observation.cycle,
      engine.defaultConfig,
    ) === null;
  return { observation, unit: possible ? found : null };
}
