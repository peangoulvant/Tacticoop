import { Box, ButtonBase, Button, Stack, Typography } from '@mui/material';
import CheckBoxIcon from '@mui/icons-material/CheckBox';
import CheckBoxOutlineBlankIcon from '@mui/icons-material/CheckBoxOutlineBlank';
import * as engine from '../../../engine';
import * as labels from '../../../shared/ui.label';
import { useGameStore } from '../../../store/game.store';
import { newSeed } from '../services/random-seed.service';
import { SetupPanel } from './setup-panel.component';

function ConstraintCard({
  constraint,
  selected,
  disabled,
  onToggle,
}: {
  constraint: engine.Constraint;
  selected: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  const { name, effect } = labels.constraintLabel[constraint];
  return (
    // Toute la carte est le contrôle : un bouton à rôle « case à cocher », activable au clavier.
    <ButtonBase
      role="checkbox"
      aria-checked={selected}
      disabled={disabled}
      onClick={onToggle}
      sx={{
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'flex-start',
        gap: 1,
        px: 1,
        py: 'var(--setup-item-py)',
        textAlign: 'left',
        borderRadius: 1,
        border: 1,
        borderColor: selected ? 'primary.main' : 'divider',
        bgcolor: selected ? 'rgba(45, 140, 255, 0.16)' : 'transparent',
        opacity: disabled ? 0.5 : 1,
      }}
    >
      {selected ? (
        <CheckBoxIcon color="primary" fontSize="small" aria-hidden />
      ) : (
        <CheckBoxOutlineBlankIcon color="action" fontSize="small" aria-hidden />
      )}
      <Box>
        <Typography component="div" sx={{ fontWeight: 600, lineHeight: 1.2 }}>
          {name}
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
          {effect}
        </Typography>
      </Box>
    </ButtonBase>
  );
}

/** Contraintes initiales (SF-01 §4) : sélection libre jusqu'au maximum de la configuration, ou tirage. */
export function ConstraintsPanel({ setup }: { setup: engine.MissionSetup }) {
  const dispatch = useGameStore((s) => s.dispatch);
  const max = engine.defaultConfig.constraints.maxCount;
  const toggle = (constraint: engine.Constraint) => {
    const others = setup.constraints.filter((c) => c !== constraint);
    const active = others.length < setup.constraints.length;
    dispatch({ type: 'SET_CONSTRAINTS', constraints: active ? others : [...others, constraint] });
  };
  return (
    <SetupPanel
      title="Contraintes opérationnelles"
      action={
        <Typography variant="body2" color="text.secondary">
          {setup.constraints.length} / {max} sélectionnée(s)
        </Typography>
      }
    >
      <Box
        sx={{
          display: 'grid',
          gap: 'calc(var(--setup-gap) / 2)',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))',
        }}
      >
        {engine.CONSTRAINTS.map((c) => {
          const selected = setup.constraints.includes(c);
          return (
            <ConstraintCard
              key={c}
              constraint={c}
              selected={selected}
              // Maximum atteint : seules les cartes cochées restent actives (pour les décocher).
              disabled={!selected && setup.constraints.length >= max}
              onToggle={() => toggle(c)}
            />
          );
        })}
      </Box>
      <Stack direction="row" spacing={1} sx={{ mt: 'var(--setup-head-mb)', alignItems: 'center' }}>
        <Typography variant="body2">Tirage aléatoire :</Typography>
        {Array.from({ length: max + 1 }, (_, count) => (
          <Button
            key={count}
            size="small"
            variant="outlined"
            aria-label={`Tirer ${count} contrainte${count > 1 ? 's' : ''}`}
            onClick={() => dispatch({ type: 'DRAW_RANDOM_CONSTRAINTS', count, seed: newSeed() })}
          >
            {count}
          </Button>
        ))}
      </Stack>
    </SetupPanel>
  );
}
