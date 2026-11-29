import { Box, IconButton, Paper, Stack, Typography } from '@mui/material';
import LastPageIcon from '@mui/icons-material/LastPage';
import * as engine from '../../../engine';
import * as assets from '../../../shared/assets.config';
import { useSelectionStore } from '../../../store/selection.store';
import { endActivation } from '../../commands';
import { ActivationBadge } from './activation-badge.component';
import { CarrierPanel } from './carrier-panel.component';
import { UnitCommands } from './unit-commands.component';
import { HpBar, StockLine, SystemStatusPanel } from './unit-stats.component';

/**
 * Bouton « Terminer l'activation », en haut à droite de la fiche pour rester sous la main sans faire
 * défiler le panneau (SF-03.1, SF-03.2). Désactivé quand le moteur refuse un ordre à l'unité
 * (déjà activée, autre unité en cours, mission terminée). Le porte-avions, non activable, n'en a pas.
 */
function EndActivationButton({
  mission,
  unit,
}: {
  mission: engine.MissionState;
  unit: engine.Unit;
}) {
  if (unit.shipClass === 'carrier') return null;
  const disabled = mission.outcome !== null || engine.orderBlocker(mission.units, unit) !== null;
  return (
    <IconButton
      aria-label="Terminer l’activation"
      title="Terminer l’activation"
      disabled={disabled}
      onClick={() => endActivation(unit.id)}
      sx={{ border: 1, borderColor: 'divider', borderRadius: 1 }}
    >
      <LastPageIcon />
    </IconButton>
  );
}

function UnitHeader({ mission, unit }: { mission: engine.MissionState; unit: engine.Unit }) {
  return (
    <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
      <Box>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Typography variant="h6" component="h2">
            {engine.defaultConfig.ships[unit.shipClass].label}
          </Typography>
          <ActivationBadge status={unit.activation} />
        </Stack>
        <Box
          component="img"
          src={assets.shipIcon[unit.shipClass]}
          alt=""
          sx={{
            display: 'block',
            width: 160,
            height: 44,
            objectFit: 'contain',
            objectPosition: 'left',
            mt: 0.5,
          }}
        />
      </Box>
      <EndActivationButton mission={mission} unit={unit} />
    </Stack>
  );
}

/** Fiche et commandes de l'unité sélectionnée ; les règles viennent du moteur. */
export function UnitPanel({ mission }: { mission: engine.MissionState }) {
  const selectedUnitId = useSelectionStore((s) => s.selectedUnitId);
  // La fiche ne montre que des unités connues du joueur (SF-04 §1).
  const unit = engine.observeFriend(mission).units.find((u) => u.id === selectedUnitId);

  return (
    <Paper sx={{ p: 1.5, height: '100%', overflow: 'auto', boxSizing: 'border-box' }}>
      {unit ? (
        <Stack spacing={1.5}>
          <UnitHeader mission={mission} unit={unit} />
          <HpBar unit={unit} />
          <SystemStatusPanel unit={unit} />
          <StockLine unit={unit} />
          <Typography variant="body2">
            Déplacement maximal : {unit.movement} hexagone{unit.movement > 1 ? 's' : ''} — position
            ({unit.position.col}, {unit.position.row})
          </Typography>
          {unit.shipClass === 'carrier' ? (
            <CarrierPanel mission={mission} />
          ) : (
            <UnitCommands mission={mission} unit={unit} />
          )}
        </Stack>
      ) : (
        <Typography color="text.secondary">
          Sélectionnez une unité sur la carte ou dans les forces alliées.
        </Typography>
      )}
    </Paper>
  );
}
