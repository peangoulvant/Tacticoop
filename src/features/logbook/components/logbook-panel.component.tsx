import { useEffect, useRef, useState } from 'react';
import { Box, Paper, Tab, Tabs, Typography } from '@mui/material';
import * as engine from '../../../engine';
import * as labels from '../../../shared/ui.label';
import { LogbookTable } from './logbook-table.component';

/** Onglet du journal complet, toujours présent. */
const GENERAL = 'general';

/**
 * Journal de bord : les événements du moteur, du plus ancien au plus récent, en tableau. Les entrées
 * viennent de `labels.logEntries`. Un onglet « Général » montre tout ; chaque identifiant cité par
 * le journal a son onglet, avec les entrées qui le citent (AB-64). Les onglets sont dérivés des
 * entrées, dans l'ordre de première apparition : le journal ne faisant que croître, ils restent
 * disponibles toute la partie, même après la destruction de l'entité. Seul l'onglet choisi est un
 * état, local au panneau : il repart sur « Général » à chaque partie, le panneau étant démonté en
 * quittant l'écran tactique. Le défilement suit le dernier
 * message : à chaque événement ajouté, la barre descend tout en bas, même si le joueur avait remonté
 * dans l'historique. Tout l'historique reste déroulable (SF-07 §4). La zone est `position: relative` : les textes réservés
 * aux lecteurs d'écran du tableau sont en `position: absolute` et, sans ancêtre positionné, ils
 * échapperaient au défilement et allongeraient la page entière.
 */
export function LogbookPanel({ events }: { events: engine.GameEvent[] }) {
  const scroller = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState(GENERAL);
  // Le calcul se fait sur le journal complet : un tir a besoin du balayage qui nomme sa cible.
  const entries = labels.logEntries(events);
  const ids = [...new Set(entries.flatMap(labels.logEntryIds))];
  const tab = ids.includes(selected) ? selected : GENERAL;
  const visible =
    tab === GENERAL ? entries : entries.filter((entry) => labels.logEntryIds(entry).includes(tab));

  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight;
  }, [visible.length, tab]);

  return (
    <Paper
      sx={{
        p: 1.5,
        height: '100%',
        minWidth: 0,
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <Typography variant="h6" sx={{ mb: 1 }}>
        Journal de bord
      </Typography>
      <Tabs
        value={tab}
        onChange={(_event, value: string) => setSelected(value)}
        variant="scrollable"
        scrollButtons="auto"
        aria-label="Onglets du journal de bord"
        sx={{ minHeight: 36, mb: 1 }}
      >
        <Tab value={GENERAL} label="Général" sx={{ minHeight: 36 }} />
        {ids.map((id) => (
          <Tab key={id} value={id} label={id} sx={{ minHeight: 36 }} />
        ))}
      </Tabs>
      <Box
        ref={scroller}
        role="region"
        aria-label="Historique du journal de bord"
        tabIndex={0}
        sx={{ position: 'relative', flex: 1, minHeight: 0, overflow: 'auto' }}
      >
        <LogbookTable entries={visible} />
      </Box>
    </Paper>
  );
}
