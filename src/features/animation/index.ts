// API publique de la feature « animation » : les autres features n'importent que depuis ce fichier.
export { AnimationDriver } from './components/animation-driver.component';
export { AnimationStyles } from './components/animation-styles.component';
export { InteractionLock } from './components/interaction-lock.component';
export { SpeedSelector } from './components/speed-selector.component';
export { useAnimationVisuals, usePresentedGame } from './services/use-presented-game';
export type { AnimationVisuals, PresentedGame } from './services/use-presented-game';
export { scriptOf } from './services/animation-script.service';
