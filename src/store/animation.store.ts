import { create } from 'zustand';
import type { AnimationSpeed } from '../shared/animation.types';

/**
 * Lecture de la restitution animée (AB-62) : vitesse choisie et étape en cours. Rien n'est
 * persisté : un nouvel `import` du module (ouverture de l'application) repart à ×1, étape 0. Les
 * trames viennent de `game.store` (`lastResolution`) ; ce store ne garde aucune donnée de jeu.
 */
interface AnimationStore {
  speed: AnimationSpeed;
  /** Une restitution est en cours : la vitesse est alors figée. */
  playing: boolean;
  /** Étape affichée de la restitution en cours (0 hors lecture). */
  index: number;
  /**
   * Réservé aux tests : saute la restitution pour que les tests d'interface existants voient
   * l'état final aussitôt. Aucune action ni commande de l'interface ne le modifie.
   */
  instant: boolean;
  setSpeed: (speed: AnimationSpeed) => void;
  begin: () => void;
  advance: () => void;
  finish: () => void;
}

export const useAnimationStore = create<AnimationStore>((set, get) => ({
  speed: 1,
  playing: false,
  index: 0,
  instant: false,
  setSpeed: (speed) => {
    if (!get().playing) set({ speed });
  },
  begin: () => set({ playing: true, index: 0 }),
  advance: () => set((s) => ({ index: s.index + 1 })),
  finish: () => set({ playing: false, index: 0 }),
}));
