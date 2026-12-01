import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import GpsFixedIcon from '@mui/icons-material/GpsFixed';
import HighlightOffIcon from '@mui/icons-material/HighlightOff';
import SettingsIcon from '@mui/icons-material/Settings';
import ShieldIcon from '@mui/icons-material/Shield';
import TrackChangesIcon from '@mui/icons-material/TrackChanges';
import { Box, LinearProgress, Stack, Typography } from '@mui/material';
import type { SvgIconComponent } from '@mui/icons-material';
import { alpha } from '@mui/material/styles';
import * as engine from '../../../engine';
import { palette } from '../../../app/theme.config';
import * as assets from '../../../shared/assets.config';
import * as labels from '../../../shared/ui.label';

/** Barre de PV : lit l'état de l'unité, sans le copier. */
export function HpBar({ unit }: { unit: engine.Unit }) {
  const maxHp = engine.defaultConfig.ships[unit.shipClass].maxHp;
  const percent = Math.round((unit.hp / maxHp) * 100);
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
      <Typography variant="caption" sx={{ width: 28 }}>
        PV
      </Typography>
      <LinearProgress
        variant="determinate"
        value={percent}
        aria-label={`PV ${unit.hp} sur ${maxHp}`}
        sx={{
          flex: 1,
          height: 8,
          borderRadius: 4,
          '& .MuiLinearProgress-bar': { bgcolor: palette.good },
        }}
      />
      <Typography variant="caption" sx={{ width: 64, textAlign: 'right' }}>
        {unit.hp}/{maxHp}
      </Typography>
    </Stack>
  );
}

/** Icône de chaque composant (SF-03.6) : arbre de transmission, capteurs, armements, structure. */
const COMPONENT_ICONS: Record<engine.ComponentKind, SvgIconComponent> = {
  'propeller-shaft': SettingsIcon,
  sensors: TrackChangesIcon,
  'weapon-system': GpsFixedIcon,
  hull: ShieldIcon,
};

/** Couleur d'un composant : vert en service, rouge hors service. */
function stateColor(disabled: boolean): string {
  return disabled ? palette.bad : palette.good;
}

/**
 * État des quatre composants d'une unité en version compacte, pour la carte du panneau des forces :
 * une icône par composant, verte en service, rouge hors service (SF-03.6, SF-05 §5). Lit
 * `Unit.disabledComponents`, sans rien calculer.
 */
export function ComponentLine({ unit }: { unit: engine.Unit }) {
  return (
    <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
      {engine.COMPONENT_KINDS.map((kind) => {
        const Icon = COMPONENT_ICONS[kind];
        const text = labels.componentStateLabel(kind, engine.isDisabled(unit, kind));
        return (
          <Icon
            key={kind}
            titleAccess={text}
            aria-label={text}
            sx={{ fontSize: 18, color: stateColor(engine.isDisabled(unit, kind)) }}
          />
        );
      })}
    </Box>
  );
}

/** Carte d'un composant : icône, nom et état « OK » ou « HS », verte ou rouge. */
function SystemCard({ kind, disabled }: { kind: engine.ComponentKind; disabled: boolean }) {
  const Icon = COMPONENT_ICONS[kind];
  const StateIcon = disabled ? HighlightOffIcon : CheckCircleIcon;
  const color = stateColor(disabled);
  return (
    <Box
      aria-label={labels.componentStateLabel(kind, disabled)}
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 0.5,
        px: 0.5,
        py: 1,
        textAlign: 'center',
        border: 1,
        borderColor: alpha(color, 0.5),
        borderRadius: 2,
        bgcolor: alpha(color, 0.12),
      }}
    >
      <Icon sx={{ fontSize: 24, color: disabled ? palette.bad : palette.text }} />
      <Typography variant="caption" sx={{ lineHeight: 1.2, color: palette.text }}>
        {labels.componentLabel[kind]}
      </Typography>
      <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', color }}>
        <StateIcon sx={{ fontSize: 16 }} />
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          {disabled ? labels.componentStateText.disabled : labels.componentStateText.working}
        </Typography>
      </Stack>
    </Box>
  );
}

/**
 * État des systèmes de la fiche d'une unité alliée : une carte par composant, en une ligne
 * (SF-03.6, SF-05 §5), jamais montré pour un navire hostile. Groupe nommé « État des systèmes » pour
 * les lecteurs d'écran, sans titre visible (la fiche est compacte). Lit `Unit.disabledComponents`,
 * sans rien calculer.
 */
export function SystemStatusPanel({ unit }: { unit: engine.Unit }) {
  return (
    <Box
      role="group"
      aria-label={labels.componentPanelTitle}
      sx={{ display: 'grid', gap: 1, gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}
    >
      {engine.COMPONENT_KINDS.map((kind) => (
        <SystemCard key={kind} kind={kind} disabled={engine.isDisabled(unit, kind)} />
      ))}
    </Box>
  );
}

/** Stocks actuels (missiles, torpilles, hélicoptères) : en ligne, ou en colonne (`vertical`) à côté des composants. */
export function StockLine({ unit, vertical = false }: { unit: engine.Unit; vertical?: boolean }) {
  const stocks = [
    { label: 'Missiles', icon: assets.weaponIcon.missile, value: unit.missiles },
    { label: 'Torpilles', icon: assets.weaponIcon.torpedo, value: unit.torpedoes },
    { label: 'Hélicoptères', icon: assets.weaponIcon.helicopter, value: unit.helicopters },
  ].filter((s) => s.label !== 'Hélicoptères' || s.value > 0);
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: vertical ? 'column' : 'row',
        gap: vertical ? 1 : 1.5,
        flexWrap: vertical ? 'nowrap' : 'wrap',
        color: 'text.secondary',
      }}
    >
      {stocks.map((s) => (
        <Box
          key={s.label}
          title={s.label}
          aria-label={`${s.label} ${s.value}`}
          sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}
        >
          <Box
            component="img"
            src={s.icon}
            alt=""
            sx={{ width: 44, height: 24, objectFit: 'contain' }}
          />
          <Typography variant="body2">{s.value}</Typography>
        </Box>
      ))}
    </Box>
  );
}
