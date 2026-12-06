import { Button, TextField, Typography } from '@mui/material';
import * as engine from '../../../engine';
import { MapBar } from '../../../shared/map-bar.component';
import * as labels from '../../../shared/ui.label';
import { useDecoyDraftStore } from '../../../store/decoy-draft.store';
import { confirmDecoy } from '../services/command-actions.service';
import type { DecoyDraft } from '../services/use-decoy-draft';

/**
 * Confirmation ou annulation du brouillon de leurre (AB-60) : le joueur choisit le type de leurre
 * (retenu d'office s'il n'en reste qu'un type en stock), clique un hexagone surligné sur la carte,
 * puis confirme.
 */
export function DecoyBar({ decoy }: { decoy: DecoyDraft | null }) {
  const chooseWeapon = useDecoyDraftStore((s) => s.chooseWeapon);
  const cancelDraft = useDecoyDraftStore((s) => s.cancelDraft);
  if (!decoy) return null;
  const { unit, weapons, weapon, hex } = decoy;
  const label = engine.defaultConfig.ships[unit.shipClass].label;
  return (
    <MapBar>
      <Typography variant="body2">{labels.decoyDraftLabel(label)}</Typography>
      <TextField
        select
        size="small"
        label={labels.decoyText.type}
        value={weapon ?? ''}
        onChange={(event) => chooseWeapon(event.target.value as engine.WeaponKind)}
        sx={{ minWidth: 220 }}
        slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
      >
        <option value="" disabled>
          —
        </option>
        {weapons.map((kind) => (
          <option key={kind} value={kind}>
            {labels.decoyOptionLabel(kind, unit.decoys[kind])}
          </option>
        ))}
      </TextField>
      <Typography variant="body2" sx={{ color: hex ? 'text.primary' : 'warning.main' }}>
        {hex ? `Hexagone ${labels.hexLabel(hex)}` : labels.decoyText.chooseHex}
      </Typography>
      <Button
        size="small"
        variant="contained"
        sx={{ flexShrink: 0, whiteSpace: 'nowrap' }}
        disabled={!weapon || !hex}
        onClick={() => weapon && hex && confirmDecoy(unit.id, weapon, hex)}
      >
        {labels.decoyText.confirm}
      </Button>
      <Button size="small" onClick={cancelDraft}>
        {labels.decoyText.cancel}
      </Button>
    </MapBar>
  );
}
