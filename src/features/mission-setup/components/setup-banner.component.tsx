import { Box, Typography } from '@mui/material';
import * as assets from '../../../shared/assets.config';

/*
 * L'image d'origine fait 3:1 : en `cover` sur la largeur de la page, elle serait haute de plus de
 * 500 px ; réduite à 150–200 px, elle coupait l'ancre et les hexagones du logo. La bannière est donc
 * composée de deux couches :
 *  - le décor (vagues, repères) : les bords gauche et droit de l'image, agrandis pour remplir la
 *    largeur et estompés vers le centre (ils ne contiennent aucun élément du logo) ;
 *  - le visuel principal : l'image entière, centrée, à ses proportions, calée à la hauteur de la
 *    bannière. Seules ses marges décoratives (haut et bas) sont rognées.
 * Le dégradé vers le fond de l'application ne touche que le bas, sous les hexagones.
 */

/** Part de la hauteur de l'image conservée (de 12 % à 82 %) : le logo occupe de 23 % à 72 %. */
const VISIBLE_RATIO = 0.7;
const VISIBLE_TOP = 0.12;
/** Les bords occupent les 24 % de l'image qui précèdent le logo : 50 % de la largeur ÷ 0,24. */
const EDGE_SIZE = '417% auto';

const edgeSx = {
  position: 'absolute',
  top: 0,
  bottom: 0,
  width: '50%',
  backgroundImage: `url(${assets.setupBanner})`,
  backgroundSize: EDGE_SIZE,
  backgroundRepeat: 'no-repeat',
} as const;

export function SetupBanner() {
  return (
    <Box
      component="header"
      sx={{
        position: 'relative',
        overflow: 'hidden',
        borderRadius: 1,
        height: 'var(--setup-banner-h)',
        flexShrink: 0,
        mb: 'var(--setup-gap)',
      }}
    >
      <Box
        aria-hidden
        sx={{
          ...edgeSx,
          left: 0,
          backgroundPosition: 'left center',
          maskImage: 'linear-gradient(to right, #000 55%, transparent)',
        }}
      />
      <Box
        aria-hidden
        sx={{
          ...edgeSx,
          right: 0,
          backgroundPosition: 'right center',
          maskImage: 'linear-gradient(to left, #000 55%, transparent)',
        }}
      />
      <Box
        component="img"
        src={assets.setupBanner}
        alt="TACTIDE"
        sx={{
          position: 'absolute',
          left: '50%',
          top: `${-(VISIBLE_TOP / VISIBLE_RATIO) * 100}%`,
          height: `${100 / VISIBLE_RATIO}%`,
          width: 'auto',
          maxWidth: 'none',
          transform: 'translateX(-50%)',
          maskImage: 'linear-gradient(to right, transparent, #000 12%, #000 88%, transparent)',
        }}
      />
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          inset: 0,
          background: (theme) =>
            `linear-gradient(to bottom, transparent 85%, ${theme.palette.background.default})`,
        }}
      />
      <Typography
        component="h1"
        sx={{
          position: 'absolute',
          left: { xs: 12, md: 20 },
          bottom: 8,
          fontWeight: 700,
          letterSpacing: 2,
          color: '#dbe8ff',
          fontSize: 'var(--setup-subtitle-size)',
          textShadow: '0 1px 4px rgba(0, 0, 0, 0.9)',
        }}
      >
        PRÉPARATION OPÉRATIONNELLE
      </Typography>
    </Box>
  );
}
