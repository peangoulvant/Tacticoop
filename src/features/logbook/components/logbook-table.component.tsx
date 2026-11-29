import { Box } from '@mui/material';
import { alpha } from '@mui/material/styles';
import type { LogEntry, LogTone } from '../../../shared/logbook.types';
import * as labels from '../../../shared/ui.label';
import { palette } from '../../../app/theme.config';

/**
 * Couleur de chaque effet pour le joueur (AB-56) : vert favorable, rouge défavorable, bleu neutre.
 * Elle teinte le fond de la ligne (faiblement) et la pastille du type (plus franchement).
 */
const toneColor: Record<LogTone, string> = {
  favorable: palette.good,
  unfavorable: palette.bad,
  neutral: palette.accent,
};

/** Fond de ligne : teinté pour un effet, transparent pour une ligne neutre. */
function rowBackground(tone: LogTone): string {
  return tone === 'neutral' ? 'transparent' : alpha(toneColor[tone], 0.14);
}

/**
 * Style du tableau, en un seul endroit. Colonnes de largeur fixe (voir `<colgroup>`) : la colonne
 * « Action / Résultat » prend tout le reste. L'en-tête reste collé en haut pendant le défilement.
 */
const tableSx = {
  width: '100%',
  tableLayout: 'fixed',
  borderCollapse: 'collapse',
  fontSize: '0.85rem',
  lineHeight: 1.35,
  '& th, & td': { padding: '7px 10px', verticalAlign: 'middle' },
  '& th': {
    position: 'sticky',
    top: 0,
    zIndex: 1,
    textAlign: 'left',
    whiteSpace: 'nowrap',
    fontWeight: 600,
    color: palette.muted,
    backgroundColor: palette.bg,
    borderBottom: `1px solid ${palette.panelBorder}`,
  },
  '& tbody tr': { borderBottom: `1px solid ${alpha(palette.panelBorder, 0.6)}` },
} as const;

/** Pastille du type : petite, arrondie, teintée selon l'effet de la ligne, texte en toutes lettres. */
function typePillSx(tone: LogTone) {
  return {
    display: 'inline-block',
    padding: '1px 9px',
    borderRadius: '999px',
    fontSize: '0.78rem',
    whiteSpace: 'nowrap',
    color: palette.text,
    backgroundColor: alpha(toneColor[tone], 0.28),
    border: `1px solid ${alpha(toneColor[tone], 0.55)}`,
  };
}

/** Texte réservé aux lecteurs d'écran : présent dans le document, invisible à l'écran. */
const screenReaderOnly = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
} as const;

/** Mention « Favorable » ou « Défavorable » pour les lecteurs d'écran, rien pour une ligne neutre. */
function ToneText({ tone }: { tone: LogTone }) {
  const text = labels.logToneLabel[tone];
  return text ? <span style={screenReaderOnly}>{text}. </span> : null;
}

/**
 * Bandeau pleine largeur, texte centré, pour les entrées « Mission » : lancement, ouverture d'un
 * cycle, résultat. Neutre (gris-bleu), sauf le résultat de la mission (vert ou rouge).
 */
function LogBanner({ entry }: { entry: LogEntry }) {
  const background =
    entry.tone === 'neutral' ? alpha(palette.muted, 0.14) : alpha(toneColor[entry.tone], 0.22);
  return (
    <Box component="tr" sx={{ backgroundColor: background }}>
      <Box component="td" colSpan={4} align="center" sx={{ fontWeight: 600 }}>
        <ToneText tone={entry.tone} />
        {entry.action}
      </Box>
    </Box>
  );
}

/** Ligne ordinaire : cycle, type (pastille en toutes lettres), unité (« — » si aucune), action. */
function LogRow({ entry }: { entry: LogEntry }) {
  return (
    <Box component="tr" sx={{ backgroundColor: rowBackground(entry.tone) }}>
      <td>{entry.cycle}</td>
      <td>
        <Box component="span" sx={typePillSx(entry.tone)}>
          {labels.logCategoryLabel[entry.category]}
        </Box>
      </td>
      <td>{entry.unit ?? '—'}</td>
      <td>
        <ToneText tone={entry.tone} />
        {entry.action}
      </td>
    </Box>
  );
}

/**
 * Tableau du journal de bord (SF-07, AB-56) : une ligne par entrée, du plus ancien au plus récent,
 * sans tri ni filtre. Les entrées « Mission » s'affichent en bandeaux. Tableau HTML natif, sans
 * composant de tableau MUI : la mise en forme tient dans `tableSx` et `typePillSx`.
 */
export function LogbookTable({ entries }: { entries: LogEntry[] }) {
  return (
    <Box component="table" aria-label="Journal de bord" sx={tableSx}>
      <colgroup>
        <col style={{ width: '3.6rem' }} />
        <col style={{ width: '7.6rem' }} />
        <col style={{ width: '8.6rem' }} />
        <col />
      </colgroup>
      <thead>
        <tr>
          <th>Cycle</th>
          <th>Type</th>
          <th>Unité</th>
          <th>Action / Résultat</th>
        </tr>
      </thead>
      <tbody>
        {entries.map((entry, i) =>
          entry.category === 'mission' ? (
            <LogBanner key={i} entry={entry} />
          ) : (
            <LogRow key={i} entry={entry} />
          ),
        )}
      </tbody>
    </Box>
  );
}
