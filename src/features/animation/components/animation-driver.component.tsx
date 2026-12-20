import { useEffect } from 'react';
import { useAnimationStore } from '../../../store/animation.store';
import { useGameStore } from '../../../store/game.store';
import { scriptOf } from '../services/animation-script.service';

/**
 * Fait avancer la restitution (AB-62) : une minuterie par étape, d'une durée divisée par la
 * vitesse choisie. À la dernière étape, la résolution (et ses trames) est libérée : l'état final
 * est alors affiché, avec l'écran de fin s'il y en a un. Aucune reprise : une résolution qui
 * disparaît (nouvelle partie, reprise de sauvegarde) arrête simplement la lecture.
 */
export function AnimationDriver() {
  const resolution = useGameStore((s) => s.lastResolution);
  const clear = useGameStore((s) => s.clearResolution);
  const { speed, playing, index, begin, advance, finish } = useAnimationStore();

  useEffect(() => {
    if (!resolution) {
      if (playing) finish();
      return;
    }
    if (!playing) {
      begin();
      return;
    }
    const step = scriptOf(resolution)[index];
    if (!step) {
      clear();
      return;
    }
    const timer = setTimeout(advance, step.durationMs / speed);
    return () => clearTimeout(timer);
  }, [resolution, playing, index, speed, begin, advance, finish, clear]);

  return null;
}
