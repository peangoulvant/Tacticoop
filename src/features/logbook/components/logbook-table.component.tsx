import { Chip, Table, TableBody, TableCell, TableHead, TableRow } from '@mui/material';
import { alpha } from '@mui/material/styles';
import type { LogEntry, LogTone } from '../../../shared/logbook.types';
import * as labels from '../../../shared/ui.label';
import { palette } from '../../../app/theme.config';

/** Fond de la ligne selon l'effet pour le joueur : vert favorable, rouge défavorable (AB-56). */
const toneBackground: Record<LogTone, string> = {
  favorable: alpha(palette.good, 0.18),
  unfavorable: alpha(palette.bad, 0.18),
  neutral: 'transparent',
};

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
 * cycle, résultat. Neutre, sauf le résultat de la mission (vert ou rouge).
 */
function LogBanner({ entry }: { entry: LogEntry }) {
  const background =
    entry.tone === 'neutral' ? alpha(palette.muted, 0.14) : toneBackground[entry.tone];
  return (
    <TableRow sx={{ backgroundColor: background }}>
      <TableCell colSpan={4} align="center" sx={{ fontWeight: 600 }}>
        <ToneText tone={entry.tone} />
        {entry.action}
      </TableCell>
    </TableRow>
  );
}

/** Ligne ordinaire : cycle, type (pastille en toutes lettres), unité (« — » si aucune), action. */
function LogRow({ entry }: { entry: LogEntry }) {
  return (
    <TableRow sx={{ backgroundColor: toneBackground[entry.tone] }}>
      <TableCell sx={{ whiteSpace: 'nowrap' }}>{entry.cycle}</TableCell>
      <TableCell>
        <Chip size="small" variant="outlined" label={labels.logCategoryLabel[entry.category]} />
      </TableCell>
      <TableCell>{entry.unit ?? '—'}</TableCell>
      <TableCell>
        <ToneText tone={entry.tone} />
        {entry.action}
      </TableCell>
    </TableRow>
  );
}

/**
 * Tableau du journal de bord (SF-07, AB-56) : une ligne par entrée, du plus ancien au plus récent,
 * sans tri ni filtre. Les entrées « Mission » s'affichent en bandeaux.
 */
export function LogbookTable({ entries }: { entries: LogEntry[] }) {
  return (
    <Table size="small" stickyHeader aria-label="Journal de bord">
      <TableHead>
        <TableRow>
          <TableCell>Cycle</TableCell>
          <TableCell>Type</TableCell>
          <TableCell>Unité</TableCell>
          <TableCell>Action / Résultat</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {entries.map((entry, i) =>
          entry.category === 'mission' ? (
            <LogBanner key={i} entry={entry} />
          ) : (
            <LogRow key={i} entry={entry} />
          ),
        )}
      </TableBody>
    </Table>
  );
}
