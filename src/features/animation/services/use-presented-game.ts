import { useMemo } from 'react';
import * as engine from '../../../engine';
import type { AnimationActor, AnimationStep } from '../../../shared/animation.types';
import { useAnimationStore } from '../../../store/animation.store';
import { useGameStore } from '../../../store/game.store';
import { scriptOf } from './animation-script.service';

/** Ce que l'interface affiche : l'état final, ou la trame de l'étape en cours de restitution. */
export interface PresentedGame {
  state: engine.GameState;
  events: engine.GameEvent[];
  /** Une restitution est en cours : les interactions sont bloquées (AB-62). */
  busy: boolean;
}

/** Étape affichée de la restitution en cours, ou `undefined` hors restitution. */
function useCurrentStep(): AnimationStep | undefined {
  const resolution = useGameStore((s) => s.lastResolution);
  const index = useAnimationStore((s) => s.index);
  return resolution ? scriptOf(resolution)[index] : undefined;
}

/**
 * Carte, panneaux et journal lisent tous cette même source : la trame de l'étape et le préfixe du
 * journal qui lui correspond, publiés ensemble. Rien de plus récent que l'étape n'est visible
 * (A7). La fin de partie n'apparaît qu'une fois la dernière étape jouée.
 */
export function usePresentedGame(): PresentedGame {
  const state = useGameStore((s) => s.state);
  const events = useGameStore((s) => s.events);
  const resolution = useGameStore((s) => s.lastResolution);
  const step = useCurrentStep();
  return useMemo(() => {
    if (!resolution || !step) return { state, events, busy: resolution !== null };
    // Mêmes références que l'état final quand rien ne change : la dernière étape et la fin de la
    // restitution ne provoquent alors aucun rendu superflu.
    const mission =
      step.mission.outcome === null
        ? step.mission
        : { ...step.mission, outcome: null, outcomeCause: null };
    const visible = events.length - resolution.events.length + step.shown;
    return {
      state: mission,
      events: visible === events.length ? events : events.slice(0, visible),
      busy: true,
    };
  }, [state, events, resolution, step]);
}

/** Ce que la carte ajoute à l'état affiché pendant l'étape : éléments visuels, jetons et projectiles masqués. */
export interface AnimationVisuals {
  actors: readonly AnimationActor[];
  speed: number;
  slides: ReadonlyMap<string, Extract<AnimationActor, { kind: 'slide' }>>;
  hiddenProjectileIds: ReadonlySet<string>;
  /** Identité de l'étape : change à chaque étape, pour relancer les animations CSS identiques. */
  stepKey: string;
}

const NONE: AnimationVisuals = {
  actors: [],
  speed: 1,
  slides: new Map(),
  hiddenProjectileIds: new Set(),
  stepKey: '',
};

export function useAnimationVisuals(): AnimationVisuals {
  const step = useCurrentStep();
  const speed = useAnimationStore((s) => s.speed);
  const resolution = useGameStore((s) => s.lastResolution);
  const index = useAnimationStore((s) => s.index);
  return useMemo(() => {
    if (!step || !resolution) return NONE;
    const slides = new Map<string, Extract<AnimationActor, { kind: 'slide' }>>();
    const hidden = new Set<string>();
    for (const actor of step.actors) {
      if (actor.kind === 'slide') slides.set(actor.unitId, actor);
      if (actor.kind === 'glide') hidden.add(actor.projectileId);
    }
    return {
      actors: step.actors,
      speed,
      slides,
      hiddenProjectileIds: hidden,
      stepKey: `${resolution.id}:${index}`,
    };
  }, [step, speed, resolution, index]);
}
