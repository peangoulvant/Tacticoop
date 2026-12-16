import { Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import * as engine from '../../../engine';
import * as labels from '../../../shared/ui.label';
import { useGameStore } from '../../../store/game.store';
import { SetupPanel } from './setup-panel.component';

/** Bordure et fond primaires : l'état sélectionné se lit sans dépendre de la seule couleur du texte. */
const selectedStyle = {
  '&.Mui-selected, &.Mui-selected:hover': {
    borderColor: 'primary.main',
    backgroundColor: 'rgba(45, 140, 255, 0.22)',
    color: 'text.primary',
  },
};

/** Choix de la mission et de la difficulté de l'IA (SF-01 §2) ; le moteur reste seul juge. */
export function MissionPanel({ setup }: { setup: engine.MissionSetup }) {
  const dispatch = useGameStore((s) => s.dispatch);
  return (
    <SetupPanel title="Mission">
      <ToggleButtonGroup
        exclusive
        fullWidth
        color="primary"
        value={setup.mission}
        onChange={(_, mission) => mission && dispatch({ type: 'SELECT_MISSION', mission })}
        aria-label="Mission"
        sx={{
          gap: 1,
          // Étroit (deux panneaux côte à côte) : les missions s'empilent.
          flexDirection: { xs: 'row', lg: 'column' },
          '& .MuiToggleButton-root': { borderRadius: 1, ...selectedStyle },
        }}
      >
        {engine.MISSIONS.map((m) => (
          <ToggleButton
            key={m}
            value={m}
            sx={{ py: 'calc(var(--setup-item-py) + 4px)', border: 1, borderColor: 'divider' }}
          >
            {labels.missionLabel[m]}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      <Stack
        direction="row"
        spacing={1.5}
        sx={{ mt: 'var(--setup-head-mb)', alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}
      >
        <Typography variant="body2" color="text.secondary">
          Difficulté de l’IA ennemie
        </Typography>
        <ToggleButtonGroup
          exclusive
          size="small"
          color="primary"
          value={setup.difficulty}
          onChange={(_, difficulty) =>
            difficulty && dispatch({ type: 'SET_DIFFICULTY', difficulty })
          }
          aria-label="Difficulté"
          sx={{ '& .MuiToggleButton-root': selectedStyle }}
        >
          {engine.DIFFICULTIES.map((d) => (
            <ToggleButton key={d} value={d}>
              {labels.difficultyLabel[d]}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </Stack>
    </SetupPanel>
  );
}
