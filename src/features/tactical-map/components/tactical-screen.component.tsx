import { useCallback, useRef, useState, type ReactNode } from 'react';
import HelpIcon from '@mui/icons-material/Help';
import { Alert, Box, Button, Paper, Snackbar, Stack, Tooltip, Typography } from '@mui/material';
import * as engine from '../../../engine';
import * as labels from '../../../shared/ui.label';
import { useGameStore } from '../../../store/game.store';
import { SpeedSelector, usePresentedGame } from '../../animation';
import {
  ActionResultToast,
  EndCycleButton,
  DecoyBar,
  FireBar,
  MissionResultBanner,
  MoveBar,
  NewGameButton,
  RepairBar,
  SweepBar,
  useDecoyDraft,
  useFireDraft,
  useMoveDraft,
  useRepairDraft,
  useSweepDraft,
} from '../../commands';
import {
  CarrierOrderBar,
  FleetPanel,
  EntityPanel,
  useCarrierOrderDraft,
  useRouteView,
} from '../../fleet';
import { LogbookPanel } from '../../logbook';
import { SaveStatus } from './save-status.component';
import { TacticalMap } from './tactical-map.component';
import { palette } from '../../../app/theme.config';

function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v));
}

/**
 * Largeur de la colonne de droite (fiche d'unité et journal) et hauteur des forces alliées : fixes,
 * non redimensionnables. La colonne est large pour que le tableau du journal reste lisible.
 */
const SIDE_WIDTH = 'clamp(420px, 34vw, 640px)';
const FLEET_HEIGHT = 230;
const MIN_PANEL_HEIGHT = 140;

/** Poignée entre l'unité et le journal : seule zone redimensionnable de l'écran. */
function Splitter({ onDrag }: { onDrag: (delta: number) => void }) {
  const last = useRef(0);
  return (
    <Box
      role="separator"
      aria-label="Redimensionner l’unité et le journal"
      aria-orientation="horizontal"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        last.current = e.clientY;
      }}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        onDrag(e.clientY - last.current);
        last.current = e.clientY;
      }}
      sx={{
        height: '100%',
        cursor: 'row-resize',
        touchAction: 'none',
        '&:hover': { bgcolor: palette.panelBorder },
      }}
    />
  );
}

/**
 * Colonne de droite : fiche d'unité en haut, journal en bas, séparés par la poignée. La hauteur
 * de la fiche est un état local de cette colonne : glisser la poignée ne re-rend ni la carte ni
 * les panneaux, que `TacticalScreen` lui transmet déjà construits (`top`, `bottom`).
 */
function SideColumn({ top, bottom }: { top: ReactNode; bottom: ReactNode }) {
  const sideRef = useRef<HTMLDivElement>(null);
  const [unitHeight, setUnitHeight] = useState(420);
  const dragSplitter = useCallback((delta: number) => {
    const total = sideRef.current?.clientHeight ?? 0;
    setUnitHeight((h) =>
      clamp(h + delta, MIN_PANEL_HEIGHT, Math.max(MIN_PANEL_HEIGHT, total - MIN_PANEL_HEIGHT)),
    );
  }, []);
  return (
    <Box
      ref={sideRef}
      sx={{
        gridColumn: 2,
        gridRow: '2 / 4',
        minWidth: 0,
        minHeight: 0,
        display: 'grid',
        // Colonne bornée : un contenu large (onglets du journal) défile au lieu d'élargir l'écran.
        gridTemplateColumns: 'minmax(0, 1fr)',
        gridTemplateRows: `${unitHeight}px 8px minmax(0, 1fr)`,
      }}
    >
      {top}
      <Splitter onDrag={dragSplitter} />
      {bottom}
    </Box>
  );
}

function TopBar({ mission }: { mission: engine.MissionState }) {
  const { setup } = mission;
  const weather = setup.constraints.includes('bad_weather')
    ? labels.constraintLabel.bad_weather.name
    : 'Normale';
  const objective = labels.briefing[setup.mission].objective;
  return (
    <Paper component="header" sx={{ px: 2, py: 1, display: 'flex', alignItems: 'center', gap: 3 }}>
      <Typography variant="h6" sx={{ fontWeight: 800, letterSpacing: 2 }}>
        TACTIDE
      </Typography>
      <Box sx={{ flex: 1 }}>
        <Typography sx={{ fontWeight: 700 }}>
          Mission : {labels.missionLabel[setup.mission]}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {objective}
        </Typography>
      </Box>
      <Typography sx={{ fontWeight: 700 }}>Cycle {mission.cycle} / ∞</Typography>
      <Stack>
        <Typography variant="caption" color="text.secondary">
          Météo
        </Typography>
        <Typography variant="body2">{weather}</Typography>
      </Stack>
      <Stack>
        <Typography variant="caption" color="text.secondary">
          Difficulté
        </Typography>
        <Typography variant="body2">{labels.difficultyLabel[setup.difficulty]}</Typography>
      </Stack>
      <SaveStatus />
      <SpeedSelector />
      <EndCycleButton mission={mission} />
      <NewGameButton />
      <Tooltip title="Manuel du joueur (nouvel onglet)">
        <Button
          size="small"
          variant="outlined"
          href={`${import.meta.env.BASE_URL}manual/`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Manuel du joueur"
          sx={{ minWidth: 0, flexShrink: 0, fontWeight: 700 }}
        >
          <HelpIcon fontSize="small" />
        </Button>
      </Tooltip>
    </Paper>
  );
}

/**
 * Interface tactique : cinq zones de la maquette. La carte et les forces alliées ont une taille
 * fixe ; seuls le panneau d'unité et le journal se partagent la colonne de droite.
 */
export function TacticalScreen({ mission }: { mission: engine.MissionState }) {
  // Le journal suit la restitution animée : il rejoint le journal complet à la dernière étape.
  const { events } = usePresentedGame();
  const lastError = useGameStore((s) => s.lastError);
  const clearError = useGameStore((s) => s.clearError);
  const move = useMoveDraft(mission);
  const sweep = useSweepDraft(mission);
  const fire = useFireDraft(mission);
  const repair = useRepairDraft(mission);
  const decoy = useDecoyDraft(mission);
  const carrierDraft = useCarrierOrderDraft(mission);
  const route = useRouteView(mission, carrierDraft, move);

  return (
    <Box
      sx={{
        height: '100vh',
        p: 1,
        gap: 1,
        boxSizing: 'border-box',
        display: 'grid',
        gridTemplateColumns: `minmax(0, 1fr) ${SIDE_WIDTH}`,
        gridTemplateRows: `auto minmax(0, 1fr) ${FLEET_HEIGHT}px`,
      }}
    >
      <Box sx={{ gridColumn: '1 / -1' }}>
        <TopBar mission={mission} />
      </Box>
      <Paper sx={{ position: 'relative', overflow: 'hidden', minHeight: 0 }}>
        <TacticalMap
          mission={mission}
          move={move}
          sweep={sweep}
          fire={fire}
          decoy={decoy}
          route={route}
        />
        <MoveBar move={move} />
        <SweepBar sweep={sweep} />
        <FireBar fire={fire} />
        <RepairBar repair={repair} />
        <DecoyBar decoy={decoy} />
        <CarrierOrderBar mission={mission} draft={carrierDraft} />
        <MissionResultBanner mission={mission} />
      </Paper>
      <SideColumn
        top={<EntityPanel mission={mission} />}
        bottom={<LogbookPanel events={events} />}
      />
      <FleetPanel units={engine.observeFriend(mission).units} />
      <ActionResultToast />
      <Snackbar open={lastError !== null} autoHideDuration={4000} onClose={clearError}>
        <Alert severity="warning" onClose={clearError}>
          {lastError?.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}
