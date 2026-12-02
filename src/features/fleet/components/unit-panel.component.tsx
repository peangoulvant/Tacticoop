import { Box, Divider, IconButton, Paper, Stack, Typography } from '@mui/material';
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

/** Nom, état d'activation et « Terminer l'activation », sur une ligne. */
function UnitHeader({ mission, unit }: { mission: engine.MissionState; unit: engine.Unit }) {
  return (
    <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <Typography variant="h6" component="h2">
          {engine.defaultConfig.ships[unit.shipClass].label}
        </Typography>
        <ActivationBadge status={unit.activation} />
      </Stack>
      <EndActivationButton mission={mission} unit={unit} />
    </Stack>
  );
}

/** Silhouette du navire et barre de PV, côte à côte. */
function UnitIdentity({ unit }: { unit: engine.Unit }) {
  return (
    <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
      <Box
        component="img"
        src={assets.shipIcon[unit.shipClass]}
        alt=""
        sx={{ width: 132, height: 40, objectFit: 'contain', objectPosition: 'left', flexShrink: 0 }}
      />
      <Box sx={{ flex: 1 }}>
        <HpBar unit={unit} />
      </Box>
    </Stack>
  );
}

/** Composants à gauche, stocks en colonne à droite, séparés par un trait vertical. */
function UnitStatus({ unit }: { unit: engine.Unit }) {
  return (
    <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
      <Box sx={{ flex: 1 }}>
        <SystemStatusPanel unit={unit} />
      </Box>
      <Divider orientation="vertical" flexItem />
      <StockLine unit={unit} vertical defense />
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
          <UnitIdentity unit={unit} />
          <UnitStatus unit={unit} />
          {unit.shipClass === 'carrier' ? (
            <>
              <Typography variant="body2">
                Déplacement maximal : {unit.movement} hexagone{unit.movement > 1 ? 's' : ''} —
                position ({unit.position.col}, {unit.position.row})
              </Typography>
              <CarrierPanel mission={mission} />
            </>
          ) : (
            // Le déplacement maximal se lit dans le sous-titre du groupe Mobilité.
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
