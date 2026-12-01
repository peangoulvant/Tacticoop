import { useId, type ReactNode } from 'react';
import { Box, Stack, Typography } from '@mui/material';
import * as labels from '../../../shared/ui.label';

/**
 * Groupe de commandes de la fiche d'unité (AB-58) : un titre, la mention « Fait » quand son créneau
 * est déjà pris pendant l'activation, puis ses boutons. Il est exposé aux lecteurs d'écran comme un
 * groupe nommé par son titre. `nested` donne un sous-titre plus discret (Attaque, Défense, dans le
 * groupe Tactique).
 */
export function CommandGroup({
  title,
  done = false,
  nested = false,
  children,
}: {
  title: string;
  done?: boolean;
  nested?: boolean;
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <Box role="group" aria-labelledby={titleId} sx={{ display: 'grid', gap: 0.75 }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'baseline' }}>
        <Typography
          id={titleId}
          component={nested ? 'h4' : 'h3'}
          variant={nested ? 'caption' : 'subtitle2'}
          color={nested ? 'text.secondary' : 'text.primary'}
        >
          {title}
        </Typography>
        {done && (
          <Typography variant="caption" color="success.main">
            {labels.commandGroupText.done}
          </Typography>
        )}
      </Stack>
      {children}
    </Box>
  );
}
