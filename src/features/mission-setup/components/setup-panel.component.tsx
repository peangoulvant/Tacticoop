import type { ReactNode } from 'react';
import { Box, Paper, Typography } from '@mui/material';

/** Cadre commun des panneaux de préparation : titre repérable, action facultative à droite. */
export function SetupPanel({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Paper component="section" sx={{ p: 'var(--setup-pad)' }}>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          gap: 1,
          mb: 'var(--setup-head-mb)',
        }}
      >
        <Typography
          component="h2"
          variant="subtitle1"
          sx={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5 }}
        >
          {title}
        </Typography>
        {action}
      </Box>
      {children}
    </Paper>
  );
}
