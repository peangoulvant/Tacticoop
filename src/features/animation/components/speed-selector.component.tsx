import { ToggleButton, ToggleButtonGroup, Tooltip } from '@mui/material';
import type { AnimationSpeed } from '../../../shared/animation.types';
import { useAnimationStore } from '../../../store/animation.store';
import { useGameStore } from '../../../store/game.store';

/**
 * Vitesse de la restitution animée (AB-62), dans le menu supérieur : ×1 par défaut, ×2 au choix.
 * Elle n'est pas modifiable pendant une restitution et n'est jamais enregistrée.
 */
export function SpeedSelector() {
  const speed = useAnimationStore((s) => s.speed);
  const setSpeed = useAnimationStore((s) => s.setSpeed);
  const busy = useGameStore((s) => s.lastResolution !== null);
  return (
    <Tooltip title={busy ? 'Vitesse figée pendant la restitution' : 'Vitesse de restitution'}>
      <span>
        <ToggleButtonGroup
          size="small"
          exclusive
          value={speed}
          disabled={busy}
          aria-label="Vitesse de restitution"
          onChange={(_event, value: AnimationSpeed | null) => value && setSpeed(value)}
        >
          <ToggleButton value={1} aria-label="Vitesse ×1">
            ×1
          </ToggleButton>
          <ToggleButton value={2} aria-label="Vitesse ×2">
            ×2
          </ToggleButton>
        </ToggleButtonGroup>
      </span>
    </Tooltip>
  );
}
