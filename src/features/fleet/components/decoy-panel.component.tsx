import { Box, Stack, Typography } from '@mui/material';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import PersonSearchIcon from '@mui/icons-material/PersonSearch';
import RssFeedIcon from '@mui/icons-material/RssFeed';
import * as engine from '../../../engine';
import { palette } from '../../../app/theme.config';
import * as assets from '../../../shared/assets.config';
import * as labels from '../../../shared/ui.label';
import type { PanelView } from '../services/panel-views.service';
import { EntityHeader, InfoCard } from './entity-sheet.component';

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
      <EntityHeader
        title={labels.decoyTitle(decoy.weapon, decoy.id)}
        views={views}
        current={{ kind: 'decoy', id: decoy.id }}
      />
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
