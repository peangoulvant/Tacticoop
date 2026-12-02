import { create } from 'zustand';
import * as engine from '../engine';

/**
 * Brouillon de leurre : le déploiement en préparation, pas encore confirmé (AB-60, SF-03.12). Il
 * garde l'unité, le type de leurre et l'hexagone choisi ; le droit d'agir et les hexagones possibles
 * sont relus dans le moteur. Annuler ne consomme rien ; consulter d'autres unités le conserve.
 */
interface DecoyDraftStore {
  unitId: string | null;
  weapon: engine.WeaponKind | null;
  hex: engine.Hex | null;
  startDraft: (unitId: string) => void;
  chooseWeapon: (weapon: engine.WeaponKind) => void;
  chooseHex: (hex: engine.Hex) => void;
  cancelDraft: () => void;
}

export const useDecoyDraftStore = create<DecoyDraftStore>((set) => ({
  unitId: null,
  weapon: null,
  hex: null,
  startDraft: (unitId) => set({ unitId, weapon: null, hex: null }),
  chooseWeapon: (weapon) => set({ weapon }),
  chooseHex: (hex) => set({ hex }),
  cancelDraft: () => set({ unitId: null, weapon: null, hex: null }),
}));
