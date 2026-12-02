import { create } from 'zustand';
import * as engine from '../engine';

/**
 * Sélection : seulement des identifiants, jamais de données métier. La vue de la carte reste
 * locale. Une unité, un projectile allié et un leurre ne sont jamais sélectionnés ensemble : choisir
 * l'un désélectionne les autres.
 */
interface SelectionStore {
  selectedUnitId: string | null;
  selectedProjectileId: string | null;
  selectedDecoyId: string | null;
  selectedHex: engine.Hex | null;
  selectUnit: (id: string | null) => void;
  selectProjectile: (id: string | null) => void;
  selectDecoy: (id: string | null) => void;
  selectHex: (hex: engine.Hex | null) => void;
}

export const useSelectionStore = create<SelectionStore>((set) => ({
  selectedUnitId: null,
  selectedProjectileId: null,
  selectedDecoyId: null,
  selectedHex: null,
  selectUnit: (id) =>
    set({ selectedUnitId: id, selectedProjectileId: null, selectedDecoyId: null }),
  selectProjectile: (id) =>
    set({ selectedProjectileId: id, selectedUnitId: null, selectedDecoyId: null }),
  selectDecoy: (id) =>
    set({ selectedDecoyId: id, selectedUnitId: null, selectedProjectileId: null }),
  selectHex: (hex) => set({ selectedHex: hex }),
}));
