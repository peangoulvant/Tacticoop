/** Catégorie d'une entrée du journal de bord : elle donne le « Type » affiché dans le tableau. */
export type LogCategory =
  'detection' | 'fire' | 'impact' | 'destruction' | 'navigation' | 'systems' | 'mission';

/**
 * Effet d'une entrée pour le joueur : favorable (vert), défavorable (rouge) ou neutre. Exemple : la
 * destruction d'un navire hostile est favorable, celle d'une unité alliée défavorable.
 */
export type LogTone = 'favorable' | 'unfavorable' | 'neutral';

/**
 * Une entrée du journal, prête à afficher : une ligne du tableau (SF-07). Elle est calculée depuis un
 * `GameEvent` et n'est jamais stockée : elle ne contient que ce que le joueur a le droit de savoir.
 */
export interface LogEntry {
  cycle: number;
  category: LogCategory;
  tone: LogTone;
  /** Unité alliée concernée, ou « Veille » ; `null` quand l'événement n'en désigne aucune. */
  unit: string | null;
  /** Action ou résultat, sans le nom de l'unité. */
  action: string;
}
