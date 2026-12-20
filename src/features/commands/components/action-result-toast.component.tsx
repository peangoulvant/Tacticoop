import { Alert, Snackbar } from '@mui/material';
import { useActionResultStore } from '../../../store/action-result.store';
import { useAnimationStore } from '../../../store/animation.store';

/** Durée d'affichage du retour d'une action spéciale à ×1 (AB-30, AB-45) ; elle suit la vitesse (AB-62). */
const RESULT_DURATION_MS = 4000;

/**
 * Retour explicite d'une action spéciale, pendant 4 secondes : « Contact identifié », « Aucun
 * nouveau contact » ou « Missile lancé ». Le détail est dans le journal (AB-28).
 */
export function ActionResultToast() {
  const result = useActionResultStore((s) => s.result);
  const clear = useActionResultStore((s) => s.clear);
  const speed = useAnimationStore((s) => s.speed);
  if (!result) return null;
  return (
    <Snackbar
      key={result.serial}
      open
      autoHideDuration={RESULT_DURATION_MS / speed}
      onClose={clear}
      anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
    >
      <Alert severity={result.severity} onClose={clear}>
        {result.message}
      </Alert>
    </Snackbar>
  );
}
