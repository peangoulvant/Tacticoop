import { IconButton, Box, Stack, Typography } from '@mui/material';
import LastPageIcon from '@mui/icons-material/LastPage';
import type { SvgIconComponent } from '@mui/icons-material';
import { alpha } from '@mui/material/styles';
import type { ReactNode } from 'react';
import * as engine from '../../../engine';
import { palette } from '../../../app/theme.config';
import type { PanelView } from '../services/panel-views.service';
import { ViewArrows } from './view-arrows.component';

/*
 * Éléments communs des fiches d'un leurre et d'un projectile (AB-60, AB-63) : l'en-tête, avec les
 * flèches entre les éléments de la case, et les cartes d'information.
 */

/**
 * Carte d'information de la fiche d'un leurre : icône, intitulé et valeur. Même style que les
 * cartes de composants de la fiche d'un navire ; verte par défaut, rouge pour ce qui vient d'une
 * unité hostile.
 */
export function InfoCard({
  icon: Icon,
  title,
  children,
  color,
  tone = 'friend',
}: {
  icon: SvgIconComponent;
  title: string;
  children: ReactNode;
  color: string;
  /** Camp de l'information : `hostile` pour ce qui vient de l'adversaire (carte rouge). */
  tone?: engine.Side;
}) {
  return (
    <Box
      aria-label={title}
      data-tone={tone}
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 0.5,
        minWidth: 112,
        px: 1,
        py: 1,
        textAlign: 'center',
        border: 1,
        borderColor: alpha(color, 0.5),
        borderRadius: 2,
        bgcolor: alpha(color, 0.12),
      }}
    >
      <Icon sx={{ fontSize: 24, color: palette.text }} />
      <Typography variant="caption" sx={{ lineHeight: 1.2, color: palette.text }}>
        {title}
      </Typography>
      <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', color }}>
        {children}
      </Stack>
    </Box>
  );
}

/**
 * En-tête de la fiche d'un élément sans activation (leurre, projectile) : intitulé avec identifiant,
 * flèches de vue, et « Terminer l'activation » désactivé pour garder la mise en page de la fiche
 * d'un navire.
 */
export function EntityHeader({
  title,
  views,
  current,
}: {
  title: string;
  views: readonly PanelView[];
  current: PanelView;
}) {
  return (
    <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
      <Typography variant="h6" component="h2">
        {title}
      </Typography>
      <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
        <ViewArrows views={views} current={current} />
        <IconButton
          aria-label="Terminer l’activation"
          title="Terminer l’activation"
          disabled
          sx={{ border: 1, borderColor: 'divider', borderRadius: 1 }}
        >
          <LastPageIcon />
        </IconButton>
      </Stack>
    </Stack>
  );
}
