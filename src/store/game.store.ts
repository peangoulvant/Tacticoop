import { create } from 'zustand';
import * as engine from '../engine';
import { useAnimationStore } from './animation.store';

/**
 * Store principal : la **seule** copie de l'état de la partie (AT-03). Il ne contient aucune règle
 * de jeu : `dispatch` transmet la commande au moteur (`engine.executeCommand`) et publie le
 * résultat. Les composants lisent l'état, mais ne le calculent jamais eux-mêmes : pour savoir ce
 * que le joueur connaît, ils passent par `engine.observeFriend(mission)`.
 */
/**
 * Dernière commande de mission acceptée, le temps de sa restitution animée (AB-62) : l'état d'avant,
 * les événements produits et les trames de résolution du moteur. Donnée temporaire, jamais
 * sauvegardée : `clearResolution` la libère à la fin de la restitution.
 */
export interface Resolution {
  id: number;
  before: engine.MissionState;
  events: engine.GameEvent[];
  frames: engine.Frame[];
}

interface GameStore {
  /** Source de vérité métier : copie unique du GameState (AT-03). */
  state: engine.GameState;
  /** Événements produits par le moteur, du plus ancien au plus récent (alimente le journal). */
  events: engine.GameEvent[];
  /** Restitution en cours, ou `null` : les commandes sont refusées tant qu'elle dure. */
  lastResolution: Resolution | null;
  clearResolution: () => void;
  lastError: engine.GameError | null;
  /** Transmet la commande au moteur puis publie le résultat ; renvoie true s'il est accepté. */
  dispatch: (command: engine.GameCommand) => boolean;
  clearError: () => void;
  reset: () => void;
  /** Remplace la partie par une sauvegarde déjà validée (reprise) : simple mutation, sans règle de jeu. */
  restore: (state: engine.MissionState, events: engine.GameEvent[]) => void;
}

let resolutionSerial = 0;

function freshState(): engine.GameState {
  return {
    status: 'preparation',
    setup: engine.initialSetup(),
  };
}

export const useGameStore = create<GameStore>((set, get) => ({
  state: freshState(),
  events: [],
  lastResolution: null,
  clearResolution: () => set({ lastResolution: null }),
  lastError: null,
  dispatch: (command) => {
    // Toutes les interactions sont bloquées pendant la restitution animée (AB-62).
    if (get().lastResolution) return false;
    const before = get().state;
    const result = engine.executeCommand(before, command, engine.defaultConfig);
    if (!result.ok) {
      set({ lastError: result.error });
      return false;
    }
    const animate =
      !useAnimationStore.getState().instant &&
      before.status === 'in_progress' &&
      result.state.status === 'in_progress' &&
      result.events.length > 0 &&
      result.frames !== undefined;
    set((s) => ({
      state: result.state,
      events: [...s.events, ...result.events],
      lastResolution: animate
        ? { id: ++resolutionSerial, before, events: result.events, frames: result.frames ?? [] }
        : null,
      lastError: null,
    }));
    return true;
  },
  clearError: () => set({ lastError: null }),
  reset: () => set({ state: freshState(), events: [], lastResolution: null, lastError: null }),
  restore: (state, events) => set({ state, events, lastResolution: null, lastError: null }),
}));
