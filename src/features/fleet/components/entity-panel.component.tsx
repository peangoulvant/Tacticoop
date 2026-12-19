import { Paper, Typography } from '@mui/material';
import * as engine from '../../../engine';
import { useSelectionStore } from '../../../store/selection.store';
import { panelViewsAt } from '../services/panel-views.service';
import { DecoyPanel } from './decoy-panel.component';
import { ProjectilePanel } from './projectile-panel.component';
import { UnitPanel } from './unit-panel.component';

/**
 * Fiche de l'élément sélectionné : un navire allié, ou un projectile ou un leurre connu du joueur
 * (AB-60, AB-63). Elle choisit la fiche à afficher ; la fiche ne montre que ce que le joueur connaît (SF-04 §1).
 */
export function EntityPanel({ mission }: { mission: engine.MissionState }) {
  const selectedUnitId = useSelectionStore((s) => s.selectedUnitId);
  const selectedProjectileId = useSelectionStore((s) => s.selectedProjectileId);
  const selectedDecoyId = useSelectionStore((s) => s.selectedDecoyId);
  const observation = engine.observeFriend(mission);
  const unit = observation.units.find((u) => u.id === selectedUnitId);
  const projectile = observation.projectiles.find((p) => p.id === selectedProjectileId);
  const decoy = observation.decoys.find((d) => d.id === selectedDecoyId);
  const position = (unit ?? projectile ?? decoy)?.position;
  const views = position
    ? panelViewsAt(observation.units, observation.projectiles, observation.decoys, position)
    : [];

  return (
    <Paper sx={{ p: 1.5, height: '100%', overflow: 'auto', boxSizing: 'border-box' }}>
      {projectile ? (
        <ProjectilePanel projectile={projectile} views={views} />
      ) : decoy ? (
        <DecoyPanel decoy={decoy} views={views} />
      ) : unit ? (
        <UnitPanel mission={mission} unit={unit} views={views} />
      ) : (
        <Typography color="text.secondary">
          Sélectionnez une unité sur la carte ou dans les forces alliées.
        </Typography>
      )}
    </Paper>
  );
}
