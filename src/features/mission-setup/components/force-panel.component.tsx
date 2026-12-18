import { Box, IconButton, Stack, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import RemoveIcon from '@mui/icons-material/Remove';
import * as engine from '../../../engine';
import * as assets from '../../../shared/assets.config';
import { useGameStore } from '../../../store/game.store';
import { BudgetBar } from './budget-bar.component';
import { SetupPanel } from './setup-panel.component';

type ScopedChipProps = {
  label: string;
  value: string | number;
};

export function ScopedChip({ label, value }: ScopedChipProps) {
  const isZero = value === 0;

  return (
    <Box
      sx={{
        display: 'inline-flex',
        borderRadius: 10,
        overflow: 'hidden',
        border: 1,
        borderColor: 'divider',
        whiteSpace: 'nowrap',
      }}
    >
      <Typography
        variant="caption"
        sx={{
          px: 1,
          py: 0.25,
          bgcolor: 'background.paper',
          color: isZero ? 'text.disabled' : 'text.primary',
        }}
      >
        {label}
      </Typography>

      <Typography
        variant="caption"
        sx={{
          minWidth: '3ch',
          px: 1,
          py: 0.25,
          textAlign: 'center',
          fontWeight: 600,
          fontVariantNumeric: 'tabular-nums',
          bgcolor: isZero ? 'action.selected' : 'primary.dark',
          color: isZero ? 'text.secondary' : 'primary.contrastText',
        }}
      >
        {value}
      </Typography>
    </Box>
  );
}

/** Ligne compacte d'un bâtiment : silhouette, fiche, coût et quantité ; les valeurs viennent de la configuration. */
function ShipRow({
  shipClass,
  setup,
  available,
}: {
  shipClass: engine.PurchasableShipClass;
  setup: engine.MissionSetup;
  available: number;
}) {
  const dispatch = useGameStore((s) => s.dispatch);
  const spec = engine.defaultConfig.ships[shipClass];
  const quantity = setup.force[shipClass];
  const selected = quantity > 0;
  return (
    <Box
      sx={{
        flex: '1 1 auto',
        // Plafond : une ligne ne s'étire pas indéfiniment sur un très grand écran.
        maxHeight: '8rem',
        display: 'grid',
        alignItems: 'center',
        columnGap: { xs: 1, md: 1.5 },
        gridTemplateColumns: { xs: '56px 1fr auto', md: '72px 1fr auto auto' },
        gridTemplateAreas: {
          xs: '"icon info controls" "icon cost controls"',
          md: '"icon info cost controls"',
        },
        px: 1,
        py: 'var(--setup-item-py)',
        borderRadius: 1,
        border: 1,
        borderColor: selected ? 'primary.main' : 'divider',
        bgcolor: selected ? 'rgba(45, 140, 255, 0.14)' : 'transparent',
      }}
    >
      <Box
        component="img"
        src={assets.shipIcon[shipClass]}
        alt=""
        sx={{ gridArea: 'icon', width: '100%', height: 26, objectFit: 'contain' }}
      />
      <Box sx={{ gridArea: 'info', minWidth: 0 }}>
        <Typography component="div" sx={{ fontWeight: 600, lineHeight: 1.2 }}>
          {spec.label}
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
          {spec.description}
        </Typography>
        <Stack spacing={1} direction="row">
          <ScopedChip label="PV" value={spec.maxHp} />
          <ScopedChip label="Mouvement" value={spec.movement} />
          <ScopedChip label="Missiles" value={spec.missiles} />
          <ScopedChip label="Torpilles" value={spec.torpedoes} />
          <ScopedChip label="Hélico" value={spec.helicopters} />
        </Stack>
        {/* <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
          PV {spec.maxHp} - Mouvement {spec.movement} - {spec.missiles} missiles -{' '}
          {spec.torpedoes} torpilles - {spec.helicopters} hélico.
        </Typography> */}
      </Box>
      <Typography
        sx={{ gridArea: 'cost', fontWeight: 600, minWidth: 56 }}
        color={spec.cost > available ? 'text.disabled' : 'text.primary'}
        title={spec.cost > available ? 'Budget disponible insuffisant' : undefined}
      >
        {spec.cost} pts
      </Typography>
      <Box sx={{ gridArea: 'controls', display: 'flex', alignItems: 'center' }}>
        <IconButton
          size="small"
          aria-label={`Retirer ${spec.label}`}
          disabled={quantity < 1}
          onClick={() => dispatch({ type: 'REMOVE_SHIP', shipClass })}
        >
          <RemoveIcon />
        </IconButton>
        <Typography sx={{ minWidth: 24, textAlign: 'center', fontWeight: 700 }}>
          {quantity}
        </Typography>
        <IconButton
          size="small"
          aria-label={`Ajouter ${spec.label}`}
          onClick={() => dispatch({ type: 'ADD_SHIP', shipClass })}
        >
          <AddIcon />
        </IconButton>
      </Box>
    </Box>
  );
}

/** Composition de la force (SF-01 §3) : budget en tête, puis un bâtiment par ligne. */
export function ForcePanel({ setup }: { setup: engine.MissionSetup }) {
  const budget = engine.computeBudget(setup, engine.defaultConfig);
  return (
    <SetupPanel title="Force navale">
      <BudgetBar setup={setup} />
      <Box
        sx={{
          flex: '1 1 auto',
          display: 'flex',
          // Les lignes se partagent la hauteur disponible (voir `maxHeight` d'une ligne).
          flexDirection: 'column',
          gap: 'calc(var(--setup-gap) / 2)',
          mt: 'var(--setup-head-mb)',
        }}
      >
        {engine.PURCHASABLE_CLASSES.map((cls) => (
          <ShipRow key={cls} shipClass={cls} setup={setup} available={budget.available} />
        ))}
      </Box>
    </SetupPanel>
  );
}
