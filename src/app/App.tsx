import { Box, CssBaseline, ThemeProvider } from '@mui/material';
import {
  AnimationDriver,
  AnimationStyles,
  InteractionLock,
  usePresentedGame,
} from '../features/animation';
import { MissionSetupScreen } from '../features/mission-setup';
import { TacticalScreen } from '../features/tactical-map';
import { theme } from './theme.config';

export function App() {
  // L'écran lit la trame de restitution en cours, ou l'état final (AB-62).
  const { state, busy } = usePresentedGame();
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <AnimationStyles />
      <AnimationDriver />
      {/* Pendant une restitution : voile contre la souris, `inert` contre le clavier. */}
      <Box inert={busy} aria-busy={busy}>
        {state.status === 'preparation' ? (
          <MissionSetupScreen setup={state.setup} />
        ) : (
          <TacticalScreen mission={state} />
        )}
      </Box>
      {busy && <InteractionLock />}
    </ThemeProvider>
  );
}
