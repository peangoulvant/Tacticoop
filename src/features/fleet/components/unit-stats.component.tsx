import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import FlareIcon from '@mui/icons-material/Flare';
import GpsFixedIcon from '@mui/icons-material/GpsFixed';
import HighlightOffIcon from '@mui/icons-material/HighlightOff';
import SettingsIcon from '@mui/icons-material/Settings';
import ShieldIcon from '@mui/icons-material/Shield';
import TrackChangesIcon from '@mui/icons-material/TrackChanges';
import WavesIcon from '@mui/icons-material/Waves';
import type { ReactNode } from 'react';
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

/** Un stock de la fiche : son nom, sa valeur et son icône (image d'arme, ou icône générique pour la défense). */
interface Stock {
  label: string;
  value: number;
  icon: ReactNode;
}

const STOCK_ICON_SX = { width: 44, height: 24, objectFit: 'contain' } as const;

function weaponStockIcon(src: string) {
  return <Box component="img" src={src} alt="" sx={STOCK_ICON_SX} />;
}

/** Icône générique d'un stock défensif, à la largeur des images d'armes pour aligner les valeurs. */
function defenseStockIcon(Icon: SvgIconComponent) {
  return (
    <Box sx={{ ...STOCK_ICON_SX, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <Icon sx={{ fontSize: 22 }} />
    </Box>
  );
}

/**
 * Stocks défensifs de l'unité (SF-05 §4, AB-60) : leurres antimissile et antitorpille et munitions de
 * défense automatique, indépendants des armes. Seuls ceux que la classe embarque sont montrés ; un
 * stock épuisé reste affiché à 0.
 */
function defenseStocks(unit: engine.Unit): Stock[] {
  const spec = engine.defaultConfig.ships[unit.shipClass];
  const text = labels.defenseStockLabel;
  const stocks: (Stock & { carried: number })[] = [
    {
      label: text.missileDecoys,
      value: unit.decoys.missile,
      icon: defenseStockIcon(FlareIcon),
      carried: spec.decoys.missile,
    },
    {
      label: text.torpedoDecoys,
      value: unit.decoys.torpedo,
      icon: defenseStockIcon(WavesIcon),
      carried: spec.decoys.torpedo,
    },
    {
      label: text.defenseAmmo,
      value: unit.defenseAmmo,
      icon: defenseStockIcon(ShieldIcon),
      carried: spec.defenseAmmo,
    },
  ];
  return stocks.filter((s) => s.carried > 0);
}

/**
 * Disposition des stocks : en ligne (cartes des forces), en colonne (fiche d'unité), ou, avec les
 * stocks défensifs, en grille de trois lignes : armes dans une colonne, défense dans la suivante.
 */
function stockLayout(vertical: boolean, defense: boolean): Record<string, string | number> {
  if (!vertical) return { display: 'flex', flexDirection: 'row', gap: 1.5, flexWrap: 'wrap' };
  if (!defense) return { display: 'flex', flexDirection: 'column', gap: 1, flexWrap: 'nowrap' };
  return {
    display: 'grid',
    gridTemplateRows: 'repeat(3, auto)',
    gridAutoFlow: 'column',
    gap: 1,
    columnGap: 2,
  };
}

/**
 * Stocks actuels (missiles, torpilles, hélicoptères) : en ligne, ou en colonne (`vertical`) à côté
 * des composants. Avec `defense`, les stocks défensifs (leurres, défense automatique) suivent, sur
 * une seconde colonne : seule la fiche d'unité les montre, la carte des forces alliées est trop étroite.
 */
export function StockLine({
  unit,
  vertical = false,
  defense = false,
}: {
  unit: engine.Unit;
  vertical?: boolean;
  defense?: boolean;
}) {
  const weapons: Stock[] = [
    { label: 'Missiles', icon: weaponStockIcon(assets.weaponIcon.missile), value: unit.missiles },
    { label: 'Torpilles', icon: weaponStockIcon(assets.weaponIcon.torpedo), value: unit.torpedoes },
    {
      label: 'Hélicoptères',
      icon: weaponStockIcon(assets.weaponIcon.helicopter),
      value: unit.helicopters,
    },
  ].filter((s) => s.label !== 'Hélicoptères' || s.value > 0);
  const stocks = defense ? [...weapons, ...defenseStocks(unit)] : weapons;
  return (
    <Box sx={{ ...stockLayout(vertical, defense), color: 'text.secondary' }}>
      {stocks.map((s) => (
        <Box
          key={s.label}
          title={s.label}
          aria-label={`${s.label} ${s.value}`}
          sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}
        >
          {s.icon}
          <Typography variant="body2">{s.value}</Typography>
        </Box>
      ))}
    </Box>
  );
}
