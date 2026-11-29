import { useEffect, useRef } from 'react';
import { Box, Paper, Typography } from '@mui/material';
import * as engine from '../../../engine';
import * as labels from '../../../shared/ui.label';
import { LogbookTable } from './logbook-table.component';

/**
 * Journal de bord : les événements du moteur, du plus ancien au plus récent, en tableau. Les entrées
 * viennent de `labels.logEntry` ; ce composant ne décide de rien. Le défilement suit le dernier
 * message : à chaque événement ajouté, la barre descend tout en bas, même si le joueur avait remonté
 * dans l'historique. Tout l'historique reste déroulable (SF-07 §4). La zone est `position: relative` : les textes réservés
 * aux lecteurs d'écran du tableau sont en `position: absolute` et, sans ancêtre positionné, ils
 * échapperaient au défilement et allongeraient la page entière.
 */
export function LogbookPanel({ events }: { events: engine.GameEvent[] }) {
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight;
  }, [events.length]);

  return (
    <Paper
      sx={{
        p: 1.5,
        height: '100%',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <Typography variant="h6" sx={{ mb: 1 }}>
        Journal de bord
      </Typography>
      <Box
        ref={scroller}
        role="region"
        aria-label="Historique du journal de bord"
        tabIndex={0}
        sx={{ position: 'relative', flex: 1, minHeight: 0, overflow: 'auto' }}
      >
        <LogbookTable entries={events.map(labels.logEntry)} />
      </Box>
    </Paper>
  );
}
