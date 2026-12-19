import { useMemo } from 'react';
import * as engine from '../../../engine';
import { useCarrierOrderDraftStore } from '../../../store/carrier-order-draft.store';
import { useSelectionStore } from '../../../store/selection.store';
import {
  buildCarrierOrderDraft,
  buildCarrierRouteView,
  buildUnitRouteView,
  type CarrierOrderDraft,
  type RouteView,
} from './carrier-order-draft.service';

/** Ordre de navigation en cours de préparation, ou `null` s'il n'y en a pas ou s'il n'est plus possible. */
export function useCarrierOrderDraft(mission: engine.MissionState): CarrierOrderDraft | null {
  const kind = useCarrierOrderDraftStore((s) => s.kind);
  const waypoint = useCarrierOrderDraftStore((s) => s.waypoint);
  return useMemo(
    () => (kind ? buildCarrierOrderDraft(mission, kind, waypoint) : null),
    [mission, kind, waypoint],
  );
}

/**
 * Trajet à afficher sur la carte : celui du porte-avions, sinon celui de l'unité alliée
 * sélectionnée ou du déplacement en préparation (AB-65). Un seul tracé à la fois.
 */
export function useRouteView(
  mission: engine.MissionState,
  carrierDraft: CarrierOrderDraft | null,
  moveDraft: Parameters<typeof buildUnitRouteView>[2],
): RouteView | null {
  const selectedUnitId = useSelectionStore((s) => s.selectedUnitId);
  const observation = useMemo(() => engine.observeFriend(mission), [mission]);
  const selected = observation.units.find((u) => u.id === selectedUnitId);
  const carrierSelected = selected?.shipClass === 'carrier';
  return useMemo(
    () =>
      buildCarrierRouteView(mission, carrierDraft, carrierSelected) ??
      buildUnitRouteView(observation, selected, moveDraft),
    [mission, observation, carrierDraft, carrierSelected, selected, moveDraft],
  );
}
