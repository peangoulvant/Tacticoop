/**
 * Densité de la page de préparation, choisie automatiquement selon la HAUTEUR CSS de la fenêtre
 * (la largeur, elle, décide du nombre de colonnes). Les composants lisent ces variables CSS : ils
 * ne sont écrits qu'une fois, seules les valeurs changent d'un mode à l'autre.
 *
 * Seuil : sous 980 px de haut, soit toute fenêtre Full HD réelle (1080 px moins ~125 px de barres
 * du navigateur), tous les portables 14" (125–150 % de mise à l'échelle) et 1920×900, la préparation
 * complète ne tient pas avec les espacements confortables mais tient en compact (mesuré, avec partie
 * sauvegardée, escorte, deux contraintes et quatre bâtiments). Au-dessus (2560×1440, Full HD en
 * plein écran), la bannière immersive et les espacements normaux tiennent aussi sans défilement.
 */
export const COMPACT_HEIGHT_QUERY = '@media (max-height: 980px)';

/** Hauteur minimale à partir de laquelle le dossier de mission reste fixe pendant le défilement. */
export const STICKY_DOSSIER_QUERY = '@media (min-width: 900px) and (min-height: 600px)';

const comfortable = {
  '--setup-gap': '16px',
  '--setup-pad': '16px',
  '--setup-head-mb': '12px',
  '--setup-item-py': '8px',
  '--setup-section-mb': '10px',
  '--setup-banner-h': 'clamp(150px, 19vh, 200px)',
  '--setup-subtitle-size': '1.25rem',
  '--setup-figure-size': '2.5rem',
};

const compact = {
  '--setup-gap': '8px',
  '--setup-pad': '10px',
  '--setup-head-mb': '6px',
  '--setup-item-py': '3px',
  '--setup-section-mb': '4px',
  '--setup-banner-h': 'clamp(100px, 14vh, 120px)',
  '--setup-subtitle-size': '1rem',
  '--setup-figure-size': '2rem',
};

/** Variables CSS à poser sur la racine de l'écran de préparation. */
export const setupDensityVars = { ...comfortable, [COMPACT_HEIGHT_QUERY]: compact };
