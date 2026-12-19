import { IconButton, Stack } from '@mui/material';
import NavigateBeforeIcon from '@mui/icons-material/NavigateBefore';
import NavigateNextIcon from '@mui/icons-material/NavigateNext';
import * as labels from '../../../shared/ui.label';
import { useSelectionStore } from '../../../store/selection.store';
import { neighbourView, type PanelView } from '../services/panel-views.service';

/**
 * Flèches « précédent » et « suivant » du haut de la fiche : alternent entre le navire, les
 * projectiles et les leurres de la case (AB-60, AB-63). Désactivées quand la case n'a qu'une vue.
 */
export function ViewArrows({
  views,
  current,
}: {
  views: readonly PanelView[];
  current: PanelView;
}) {
  const selectUnit = useSelectionStore((s) => s.selectUnit);
  const selectProjectile = useSelectionStore((s) => s.selectProjectile);
  const selectDecoy = useSelectionStore((s) => s.selectDecoy);
  const show = (step: 1 | -1) => {
    const view = neighbourView(views, current, step);
    if (view?.kind === 'unit') selectUnit(view.id);
    else if (view?.kind === 'projectile') selectProjectile(view.id);
    else if (view) selectDecoy(view.id);
  };
  const alone = neighbourView(views, current, 1) === null;
  return (
    <Stack direction="row" spacing={0.5}>
      {(
        [
          [labels.decoyPanelText.previousView, NavigateBeforeIcon, -1],
          [labels.decoyPanelText.nextView, NavigateNextIcon, 1],
        ] as const
      ).map(([label, Icon, step]) => (
        <IconButton
          key={label}
          aria-label={label}
          title={label}
          disabled={alone}
          onClick={() => show(step)}
          sx={{ border: 1, borderColor: 'divider', borderRadius: 1 }}
        >
          <Icon />
        </IconButton>
      ))}
    </Stack>
  );
}
