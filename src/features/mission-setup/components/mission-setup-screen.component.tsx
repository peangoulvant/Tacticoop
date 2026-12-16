import { Box, Container } from '@mui/material';
import * as engine from '../../../engine';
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
      sx={{ maxWidth: 1680, py: { xs: 1, md: 2 }, px: { xs: 1, md: 2, lg: 3 } }}
    >
      <SetupBanner />
      <Box sx={{ mt: 1 }}>
        <ResumeBanner />
      </Box>
      <Box
        sx={{
          display: 'grid',
          gap: { xs: 1.5, lg: 2 },
          alignItems: 'start',
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 13fr) minmax(0, 7fr)' },
        }}
      >
        <Box sx={{ display: 'grid', gap: { xs: 1.5, lg: 2 }, minWidth: 0 }}>
          {/* Mission et contraintes côte à côte dès `lg` : gagne une rangée de hauteur. */}
          <Box
            sx={{
              display: 'grid',
              gap: { xs: 1.5, lg: 2 },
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
            // Dossier fixe pendant le défilement seulement si la fenêtre est assez haute pour le
            // contenir : sinon le bouton de lancement serait coupé.
            '@media (min-width: 900px) and (min-height: 760px)': {
              position: 'sticky',
              top: 16,
            },
          }}
        >
          <MissionDossier setup={setup} />
        </Box>
      </Box>
    </Container>
  );
}
