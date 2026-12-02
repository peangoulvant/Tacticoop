import { Box, IconButton, Stack, Typography } from '@mui/material';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import LastPageIcon from '@mui/icons-material/LastPage';
import PersonSearchIcon from '@mui/icons-material/PersonSearch';
import RssFeedIcon from '@mui/icons-material/RssFeed';
import type { SvgIconComponent } from '@mui/icons-material';
import { alpha } from '@mui/material/styles';
import type { ReactNode } from 'react';
import * as engine from '../../../engine';
import { palette } from '../../../app/theme.config';
import * as assets from '../../../shared/assets.config';
import * as labels from '../../../shared/ui.label';
import type { PanelView } from '../services/panel-views.service';
import { ViewArrows } from './view-arrows.component';

/**
 * Carte d'information de la fiche d'un leurre : icône, intitulé et valeur. Même style que les
 * cartes de composants de la fiche d'un navire ; verte par défaut, rouge pour ce qui vient d'une
 * unité hostile.
 */
function InfoCard({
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
 * Fiche d'un leurre sélectionné (AB-60) : son illustration, son statut, sa source (en rouge pour
 * un leurre hostile) et les cycles qu'il lui reste. « Terminer
 * l'activation » reste affiché pour garder la mise en page de la fiche d'un navire, mais désactivé :
 * un leurre n'a pas d'activation. Les flèches alternent avec le navire de la case.
 */
export function DecoyPanel({
  decoy,
  views,
}: {
  decoy: engine.ObservedDecoy;
  views: readonly PanelView[];
}) {
  const text = labels.decoyPanelText;
  const hostile = decoy.side === 'hostile';
  return (
    <Stack spacing={1.5}>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="h6" component="h2">
          {labels.decoyTitle(decoy.weapon)}
        </Typography>
        <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
          <ViewArrows views={views} current={{ kind: 'decoy', id: decoy.id }} />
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
      <Box
        component="img"
        src={assets.decoyIcon[decoy.weapon]}
        alt=""
        sx={{ width: 180, height: 180, objectFit: 'contain', alignSelf: 'flex-start' }}
      />
      <Stack direction="row" spacing={1.5}>
        <InfoCard icon={RssFeedIcon} title={text.status} color={palette.good}>
          <CheckCircleIcon sx={{ fontSize: 16 }} />
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {text.active}
          </Typography>
        </InfoCard>
        <InfoCard
          icon={PersonSearchIcon}
          title={text.source}
          color={hostile ? palette.projectileHostile : palette.good}
          tone={decoy.side}
        >
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {labels.decoySourceLabel(decoy.source)}
          </Typography>
        </InfoCard>
        <InfoCard icon={AccessTimeIcon} title={text.remaining} color={palette.good}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {labels.decoyCyclesLabel(decoy.cyclesLeft)}
          </Typography>
        </InfoCard>
      </Stack>
    </Stack>
  );
}
