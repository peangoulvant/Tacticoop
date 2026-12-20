import { Box } from '@mui/material';

/**
 * Voile qui capte tout clic pendant la restitution animée (AB-62) : commandes, sélection et carte
 * sont bloquées. Le clavier est bloqué par l'attribut `inert` de l'écran (voir `App`).
 */
export function InteractionLock() {
  return (
    <Box
      data-testid="interaction-lock"
      sx={{
        position: 'fixed',
        inset: 0,
        zIndex: (theme) => theme.zIndex.snackbar + 1,
        cursor: 'progress',
      }}
    />
  );
}
