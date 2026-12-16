import { Box, Typography } from '@mui/material';
import * as assets from '../../../shared/assets.config';

/**
 * Bannière officielle de TACTIDE. L'image garde ses proportions (`cover`, jamais d'étirement) ;
 * seule la hauteur varie avec la fenêtre, pour ne pas dévorer un écran de portable. Le dégradé du
 * bas fond l'image dans le fond de l'application.
 */
export function SetupBanner() {
  return (
    <Box
      component="header"
      sx={{
        position: 'relative',
        overflow: 'hidden',
        borderRadius: 1,
        height: { xs: 110, sm: 140, md: 'clamp(130px, 20vh, 260px)' },
      }}
    >
      <Box
        component="img"
        src={assets.setupBanner}
        alt="TACTIDE"
        sx={{
          display: 'block',
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          objectPosition: 'center 40%',
        }}
      />
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          inset: 0,
          background: (theme) =>
            `linear-gradient(to bottom, transparent 45%, ${theme.palette.background.default} 100%)`,
        }}
      />
      <Typography
        component="h1"
        sx={{
          position: 'absolute',
          left: { xs: 12, md: 24 },
          bottom: { xs: 8, md: 12 },
          fontWeight: 700,
          letterSpacing: 2,
          color: '#dbe8ff',
          fontSize: { xs: '1rem', md: '1.25rem' },
          textShadow: '0 1px 4px rgba(0, 0, 0, 0.8)',
        }}
      >
        PRÉPARATION OPÉRATIONNELLE
      </Typography>
    </Box>
  );
}
