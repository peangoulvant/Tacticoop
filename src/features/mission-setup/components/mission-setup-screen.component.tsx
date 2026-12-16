import { Box, Container } from '@mui/material';
import * as engine from '../../../engine';
import { STICKY_DOSSIER_QUERY, setupDensityVars } from '../services/setup-density.config';
import { ConstraintsPanel } from './constraints-panel.component';
import { ForcePanel } from './force-panel.component';
import { MissionDossier } from './mission-dossier.component';
import { MissionPanel } from './mission-panel.component';
import { ResumeBanner } from './resume-banner.component';
import { SetupBanner } from './setup-banner.component';

/**
 * Préparation de mission (SF-01) sur une seule page : trois panneaux de configuration (≈ 65 %) et le
 * dossier de mission (≈ 35 %). Sous le seuil `md` (900 px de largeur CSS, quelle que soit la taille
 * physique de l'écran), tout passe sur une colonne et le dossier suit les panneaux. L'écran
 * n'affiche que ce que le moteur calcule.
 */
export function MissionSetupScreen({ setup }: { setup: engine.MissionSetup }) {
  return (
    <Container
      maxWidth={false}
      sx={{
        ...setupDensityVars,
        maxWidth: 1680,
        py: 'var(--setup-gap)',
        px: { xs: 1, md: 2, lg: 3 },
      }}
    >
      <SetupBanner />
      <ResumeBanner />
      <Box
        sx={{
          display: 'grid',
          gap: 'var(--setup-gap)',
          alignItems: 'start',
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 13fr) minmax(0, 7fr)' },
        }}
      >
        <Box sx={{ display: 'grid', gap: 'var(--setup-gap)', minWidth: 0 }}>
          {/* Mission et contraintes côte à côte dès `lg` : gagne une rangée de hauteur. */}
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
        <Box
          sx={{
            // Dossier fixe pendant le défilement dès 600 px de haut : en mode compact il
            // mesure environ 500 px, le bouton de lancement n'est donc jamais coupé.
            [STICKY_DOSSIER_QUERY]: {
              position: 'sticky',
              top: 'var(--setup-gap)',
            },
          }}
        >
          <MissionDossier setup={setup} />
        </Box>
      </Box>
    </Container>
  );
}
