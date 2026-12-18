import { Box, Container } from '@mui/material';
import * as engine from '../../../engine';
import { setupLayoutVars } from '../services/setup-layout.config';
import { ConstraintsPanel } from './constraints-panel.component';
import { ForcePanel } from './force-panel.component';
import { MissionDossier } from './mission-dossier.component';
import { MissionPanel } from './mission-panel.component';
import { ResumeBanner } from './resume-banner.component';
import { SetupBanner } from './setup-banner.component';

/**
 * Préparation de mission (SF-01) sur une seule page, calée sur la hauteur de la fenêtre : la page
 * occupe au moins `100dvh` et sa grille prend tout l'espace restant sous la bannière. La colonne de
 * gauche (mission + contraintes, puis force navale) et le dossier de mission s'étirent donc jusqu'au
 * même bas, avec le bouton de lancement en pied de dossier. Si le contenu dépasse la fenêtre, la page
 * grandit et défile naturellement. Largeur : deux colonnes (≈ 65 / 35) dès `md`, une seule en dessous.
 * L'écran n'affiche que ce que le moteur calcule.
 */
export function MissionSetupScreen({ setup }: { setup: engine.MissionSetup }) {
  return (
    <Container
      maxWidth={false}
      sx={{
        ...setupLayoutVars,
        display: 'flex',
        flexDirection: 'column',
        minHeight: '100dvh',
        maxWidth: 1680,
        py: 'var(--setup-gap)',
        px: { xs: 1, md: 2, lg: 3 },
      }}
    >
      <SetupBanner />
      <ResumeBanner />
      <Box
        sx={{
          flex: '1 1 auto',
          display: 'grid',
          gap: 'var(--setup-gap)',
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 13fr) minmax(0, 7fr)' },
        }}
      >
        <Box
          sx={{
            display: 'grid',
            gap: 'var(--setup-gap)',
            minWidth: 0,
            // Mission et contraintes à leur hauteur ; la force navale reçoit le reste.
            gridTemplateRows: 'auto 1fr',
          }}
        >
          {/* Mission et contraintes côte à côte dès `lg`. */}
          <Box
            sx={{
              display: 'grid',
              gap: 'var(--setup-gap)',
              gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 2fr) minmax(0, 3fr)' },
            }}
          >
            <MissionPanel setup={setup} />
            <ConstraintsPanel setup={setup} />
          </Box>
          <ForcePanel setup={setup} />
        </Box>
        <MissionDossier setup={setup} />
      </Box>
    </Container>
  );
}
