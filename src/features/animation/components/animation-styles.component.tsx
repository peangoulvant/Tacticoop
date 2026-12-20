import { GlobalStyles } from '@mui/material';

/**
 * Images clés des animations de carte (AB-62) : uniquement `transform` et `opacity`, donc sans
 * travail JavaScript par image. Les durées sont posées sur chaque élément, déjà divisées par la
 * vitesse.
 */
export function AnimationStyles() {
  return (
    <GlobalStyles
      styles={{
        '@keyframes tactide-slide': {
          from: { transform: 'translate(var(--dx), var(--dy))' },
          to: { transform: 'translate(0px, 0px)' },
        },
        '@keyframes tactide-burst': {
          from: { transform: 'scale(0.2)', opacity: 0.95 },
          to: { transform: 'scale(1)', opacity: 0 },
        },
        '@keyframes tactide-zone': {
          '0%': { opacity: 0 },
          '40%': { opacity: 0.7 },
          '100%': { opacity: 0 },
        },
      }}
    />
  );
}
