import '@testing-library/jest-dom/vitest';
import { useAnimationStore } from './store/animation.store';

// Les tests existent hors restitution animée (AB-62) : l'état final est visible aussitôt. Les tests
// du véritable mode animé repassent `instant` à `false`.
beforeEach(() => {
  useAnimationStore.setState({ speed: 1, playing: false, index: 0, instant: true });
});
