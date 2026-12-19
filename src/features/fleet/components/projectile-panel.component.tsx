import { Box, Stack, Typography } from '@mui/material';
import ExploreIcon from '@mui/icons-material/Explore';
import FlagIcon from '@mui/icons-material/Flag';
import PlaceIcon from '@mui/icons-material/Place';
import RouteIcon from '@mui/icons-material/Route';
import * as engine from '../../../engine';
import { palette } from '../../../app/theme.config';
import * as assets from '../../../shared/assets.config';
import * as labels from '../../../shared/ui.label';
import type { PanelView } from '../services/panel-views.service';
import { EntityHeader, InfoCard } from './entity-sheet.component';

/**
 * Fiche d'un projectile sélectionné (AB-63) : identifiant, arme, camp, statut, position et tracé
 * restant. Elle ne montre que la projection du joueur (`ObservedProjectile`, AB-49) : jamais le
 * tireur, la cible désignée ni la suite de la trajectoire d'un projectile adverse. Les flèches
 * alternent avec le navire et les autres éléments de la case.
 */
export function ProjectilePanel({
  projectile,
  views,
}: {
  projectile: engine.ObservedProjectile;
  views: readonly PanelView[];
}) {
  const text = labels.projectilePanelText;
  const hostile = projectile.side === 'hostile';
  const color = hostile ? palette.projectileHostile : palette.good;
  return (
    <Stack spacing={1.5}>
      <EntityHeader
        title={labels.projectileTitle(projectile)}
        views={views}
        current={{ kind: 'projectile', id: projectile.id }}
      />
      <Box
        component="img"
        src={assets.weaponIcon[projectile.weapon]}
        alt=""
        sx={{ width: 96, height: 96, objectFit: 'contain', alignSelf: 'flex-start' }}
      />
      <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
        <InfoCard icon={FlagIcon} title={text.camp} color={color} tone={projectile.side}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {labels.projectileCampLabel(projectile.side)}
          </Typography>
        </InfoCard>
        <InfoCard icon={ExploreIcon} title={text.status} color={palette.good}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {labels.projectileStatusText(projectile.status)}
          </Typography>
        </InfoCard>
        <InfoCard icon={PlaceIcon} title={text.position} color={palette.good}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {labels.hexLabel(projectile.position)}
          </Typography>
        </InfoCard>
        <InfoCard icon={RouteIcon} title={text.route} color={palette.good}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {labels.projectileRouteLabel(projectile)}
          </Typography>
        </InfoCard>
      </Stack>
    </Stack>
  );
}
