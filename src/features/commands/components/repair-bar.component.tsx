import { Button, TextField, Typography } from '@mui/material';
import * as engine from '../../../engine';
import { MapBar } from '../../../shared/map-bar.component';
import * as labels from '../../../shared/ui.label';
import { useRepairDraftStore } from '../../../store/repair-draft.store';
import { confirmRepair } from '../services/command-actions.service';
import type { RepairDraft } from '../services/use-repair-draft';

/**
 * Confirmation ou annulation du brouillon de réparation (AB-54) : le joueur choisit le composant
 * hors service à remettre en service, puis confirme. Un seul composant hors service est retenu
 * d'office ; la réparation est garantie et ne rend aucun PV.
 */
export function RepairBar({ repair }: { repair: RepairDraft | null }) {
  const chooseComponent = useRepairDraftStore((s) => s.chooseComponent);
  const cancelDraft = useRepairDraftStore((s) => s.cancelDraft);
  if (!repair) return null;
  const { unit, components, component } = repair;
  const label = engine.defaultConfig.ships[unit.shipClass].label;
  return (
    <MapBar>
      <Typography variant="body2">{labels.repairDraftLabel(label)}</Typography>
      <TextField
        select
        size="small"
        label={labels.repairText.component}
        value={component ?? ''}
        onChange={(event) => chooseComponent(event.target.value as engine.ComponentKind)}
        sx={{ minWidth: 220 }}
        slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
      >
        <option value="" disabled>
          —
        </option>
        {components.map((kind) => (
          <option key={kind} value={kind}>
            {labels.componentLabel[kind]}
          </option>
        ))}
      </TextField>
      <Button
        size="small"
        variant="contained"
        sx={{ flexShrink: 0, whiteSpace: 'nowrap' }}
        disabled={!component}
        onClick={() => component && confirmRepair(unit.id, component)}
      >
        {labels.repairText.confirm}
      </Button>
      <Button size="small" onClick={cancelDraft}>
        {labels.repairText.cancel}
      </Button>
    </MapBar>
  );
}
