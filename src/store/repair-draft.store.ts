import { create } from 'zustand';
import * as engine from '../engine';

/**
 * Brouillon de réparation : l'action en préparation, pas encore confirmée (AB-54, SF-03.12). Il
 * garde l'unité et le composant choisi ; ceux qui sont hors service, et le droit de réparer, sont
 * relus dans le moteur. Annuler ne consomme rien ; consulter d'autres unités le conserve.
 */
interface RepairDraftStore {
  unitId: string | null;
  component: engine.ComponentKind | null;
  startDraft: (unitId: string) => void;
  chooseComponent: (component: engine.ComponentKind) => void;
  cancelDraft: () => void;
}

export const useRepairDraftStore = create<RepairDraftStore>((set) => ({
  unitId: null,
  component: null,
  startDraft: (unitId) => set({ unitId, component: null }),
  chooseComponent: (component) => set({ component }),
  cancelDraft: () => set({ unitId: null, component: null }),
}));
