/**
 * Mise en page fluide de la page de préparation : espacements et bannière suivent la HAUTEUR réelle
 * de la fenêtre (`dvh`, qui tient compte des barres du navigateur), sans mode ni seuil fixe. La
 * largeur décide, elle, du nombre de colonnes. Chaque valeur est bornée (`clamp`) pour rester
 * lisible : en dessous du minimum, la page défile naturellement ; au-dessus du maximum, l'espace
 * restant est réparti par la grille (la colonne de gauche et le dossier s'étirent jusqu'au même bas).
 *
 * Les composants lisent ces variables CSS ; elles sont posées une seule fois sur la racine.
 */
export const setupLayoutVars = {
  '--setup-gap': 'clamp(8px, 1.2dvh, 24px)',
  '--setup-pad': 'clamp(10px, 1.4dvh, 24px)',
  '--setup-head-mb': 'clamp(6px, 0.9dvh, 18px)',
  '--setup-item-py': 'clamp(2px, 0.5dvh, 14px)',
  '--setup-section-mb': 'clamp(2px, 0.4dvh, 12px)',
  // 3:1 d'origine : la bannière grandit avec la fenêtre mais reste bornée.
  '--setup-banner-h': 'clamp(96px, calc(14dvh + max(0px, 100dvh - 1000px) * 0.25), 320px)',
  '--setup-subtitle-size': 'clamp(1rem, 2.4dvh, 1.25rem)',
  '--setup-figure-size': 'clamp(2rem, 4dvh, 2.5rem)',
};
