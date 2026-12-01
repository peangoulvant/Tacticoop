import { useId, type ReactNode } from 'react';
import CheckIcon from '@mui/icons-material/Check';
import { Box, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { palette } from '../../../app/theme.config';
import * as labels from '../../../shared/ui.label';

/** Style d'un groupe : carte ou panneau ; cerclé de blanc quand il est retenu, estompé sinon. */
function groupSx(selected: boolean, dimmed: boolean) {
  return {
    display: 'grid',
    gap: 1,
    alignContent: 'start',
    p: 1.25,
    borderRadius: 1.5,
    border: `1px solid ${selected ? palette.text : palette.panelBorder}`,
    backgroundColor: selected ? alpha(palette.text, 0.07) : alpha(palette.accent, 0.04),
    opacity: dimmed ? 0.55 : 1,
  };
}

/** En-tête d'un groupe : titre, coche verte (nommée « Fait ») du créneau pris, consigne en pastille. */
function GroupHeader({
  id,
  title,
  nested,
  done,
  hint,
}: {
  id: string;
  title: string;
  nested: boolean;
  done: boolean;
  hint?: string;
}) {
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: nested ? 'center' : 'flex-start',
        gap: 1,
        flexWrap: 'wrap',
      }}
    >
      <Typography
        id={id}
        component={nested ? 'h4' : 'h3'}
        variant={nested ? 'subtitle2' : 'subtitle1'}
        sx={{ fontWeight: 700 }}
      >
        {title}
      </Typography>
      {done && (
        <CheckIcon
          titleAccess={labels.commandGroupText.done}
          sx={{ fontSize: 18, color: palette.good }}
        />
      )}
      {hint && (
        <Typography
          variant="caption"
          sx={{
            px: 1.25,
            py: 0.25,
            borderRadius: 4,
            border: `1px solid ${palette.panelBorder}`,
            color: palette.muted,
          }}
        >
          {hint}
        </Typography>
      )}
    </Box>
  );
}

/**
 * Groupe de commandes de la fiche d'unité (AB-58). Un groupe principal (Mobilité, Détection,
 * Tactique) est une carte : titre, coche verte quand son créneau est pris, sous-titre ou
 * consigne (`hint`, en pastille). Un sous-groupe (`nested` : Attaque, Défense) est un panneau au
 * titre centré ; celui du mode retenu (`selected`) est cerclé de blanc et marqué `aria-current`, et
 * l'autre s'estompe (`dimmed`). Le groupe est exposé aux lecteurs d'écran comme un groupe nommé par
 * son titre.
 */
export function CommandGroup({
  title,
  subtitle,
  hint,
  done = false,
  nested = false,
  selected = false,
  dimmed = false,
  children,
}: {
  title: string;
  subtitle?: string;
  hint?: string;
  done?: boolean;
  nested?: boolean;
  selected?: boolean;
  dimmed?: boolean;
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <Box
      role="group"
      aria-labelledby={titleId}
      aria-current={selected ? 'true' : undefined}
      sx={groupSx(selected, dimmed)}
    >
      <GroupHeader id={titleId} title={title} nested={nested} done={done} hint={hint} />
      {subtitle && (
        <Typography variant="caption" color="text.secondary" sx={{ mt: -0.5 }}>
          {subtitle}
        </Typography>
      )}
      {children}
    </Box>
  );
}
