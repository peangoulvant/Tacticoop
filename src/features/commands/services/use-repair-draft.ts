import { useMemo } from 'react';
import * as engine from '../../../engine';
import { useRepairDraftStore } from '../../../store/repair-draft.store';
import { useActionUnit } from './use-action-unit';

/**
 * Brouillon de réparation : la réparation en préparation, pas encore exécutée. Les composants
 * réparables sont ceux que le moteur dit hors service ; le droit de réparer vient de
 * `specialActionBlocker` : l'interface ne calcule aucune règle (AB-54).
 */
export interface RepairDraft {
  unit: engine.Unit;
  /** Composants hors service de l'unité, parmi lesquels choisir. */
  components: engine.ComponentKind[];
  /** Composant retenu : le choix du joueur, ou l'unique composant hors service. */
  component: engine.ComponentKind | null;
}

/** Réparation en cours de préparation, ou `null` s'il n'y en a pas ou si elle n'est plus possible. */
export function useRepairDraft(mission: engine.MissionState): RepairDraft | null {
  const unitId = useRepairDraftStore((s) => s.unitId);
  const component = useRepairDraftStore((s) => s.component);
  const { unit } = useActionUnit(mission, unitId, 'repair');

  return useMemo(() => {
    if (!unit) return null;
    const components = unit.disabledComponents;
    const only = components.length === 1 ? components[0] : undefined;
    const chosen = component && components.includes(component) ? component : (only ?? null);
    return { unit, components, component: chosen };
  }, [unit, component]);
}
