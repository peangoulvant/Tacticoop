import * as engine from '../../engine';
import { isRecord } from './guards.validator';
import { checkEvents } from './event.validator';
import { checkJournalIds } from './id-counter.validator';
import { checkMissionState } from './save.validator';

/**
 * Version du format. Toute autre version est refusée, donc traitée comme absente : aucune migration
 * n'existe en V1 (AB-08). Ce que chaque version a ajouté à l'état ou au journal :
 *
 *   2  contacts et état du générateur (AB-24)
 *   3  action spéciale utilisée des unités, contacts identifiés (AB-30)
 *   4  cycle du dernier usage de chaque action spéciale (AB-33, AB-34)
 *   5  contacts du camp hostile (AB-35)
 *   6  unités hostiles activables par l'IA (AB-39)
 *   7  projectiles et pertes (AB-44 à AB-49)
 *   8  case et auteur de chaque perte, pour l'épave (AB-52)
 *   9  composants hors service des unités (AB-54)
 *   10 réparation et usure de la coque, avec leurs événements (AB-55)
 *   11 créneaux de l'activation déduits du dernier usage de chaque action : le drapeau d'action
 *      spéciale des unités disparaît (AB-58)
 *   12 munitions de la défense active automatique, tentatives par cycle, signal perdu (AB-59)
 *   13 stocks de leurres des unités, leurres en place et leurs événements (AB-60)
 *   14 déployeur de chaque leurre, pour sa source (AB-60)
 *   15 identifiants stables `F001`, `H001`, `MSL-…`, `TPL-…`, `L-…` et leurs compteurs ; projectile
 *      et leurre cités par les événements de tir et de leurre ; destination persistante des unités
 *      et événements de mobilité (AB-63, AB-65, AB-66)
 *   16 identifiant de l'unité dans les événements du porte-avions et du signal perdu (AB-63)
 *   17 commande de Mobilité et destination obligatoires dans les déplacements (AB-65, AB-66)
 */
export const SAVE_SCHEMA_VERSION = 17;

/** Pourquoi une sauvegarde est refusée (diagnostic ; aucun message n'est affiché au joueur, voir AB-08). */
export const SaveErrorCode = {
  INVALID_JSON: 'INVALID_JSON',
  UNSUPPORTED_VERSION: 'UNSUPPORTED_VERSION',
  INVALID_DATA: 'INVALID_DATA',
} as const;
export type SaveErrorCode = (typeof SaveErrorCode)[keyof typeof SaveErrorCode];

/**
 * Sauvegarde d'une mission en cours : l'état de la partie et le journal de bord. La sélection et
 * les brouillons d'action relèvent de l'interface et ne sont jamais sauvegardés. Le hasard est
 * conservé sous forme d'état du générateur dans la mission (`rngState`), jamais de graine : une
 * reprise poursuit la même suite de tirages (AB-24).
 */
export interface SaveFile {
  schemaVersion: typeof SAVE_SCHEMA_VERSION;
  /** Date de la sauvegarde, au format ISO 8601. */
  savedAt: string;
  state: engine.MissionState;
  events: engine.GameEvent[];
}

export type ParseResult =
  { ok: true; save: SaveFile } | { ok: false; code: SaveErrorCode; detail: string };

/** JSON d'une sauvegarde, prêt à être stocké dans IndexedDB. */
export function serializeSave(
  state: engine.MissionState,
  events: readonly engine.GameEvent[],
  savedAt: Date,
): string {
  const save: SaveFile = {
    schemaVersion: SAVE_SCHEMA_VERSION,
    savedAt: savedAt.toISOString(),
    state,
    events: [...events],
  };
  return JSON.stringify(save);
}

function refusal(code: SaveErrorCode, detail: string): ParseResult {
  return { ok: false, code, detail };
}

/** Problème de la sauvegarde elle-même (date, état, journal), ou `null`. */
function saveProblem(raw: Record<string, unknown>): string | null {
  if (typeof raw.savedAt !== 'string' || Number.isNaN(Date.parse(raw.savedAt))) {
    return 'date de sauvegarde invalide';
  }
  return (
    checkMissionState(raw.state) ??
    checkEvents(raw.events) ??
    // Le journal est valide : ses identifiants ne doivent pas dépasser les compteurs de l'état.
    checkJournalIds(raw.state as Record<string, unknown>, raw.events as Record<string, unknown>[])
  );
}

/**
 * Lit et valide une sauvegarde avant tout chargement : JSON valide, version connue, données
 * cohérentes. Au moindre problème, rien n'est chargé et le motif est renvoyé.
 */
export function parseSave(json: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return refusal(SaveErrorCode.INVALID_JSON, 'le contenu n’est pas du JSON valide');
  }
  if (!isRecord(raw))
    return refusal(SaveErrorCode.INVALID_DATA, 'le contenu n’est pas une sauvegarde');
  if (raw.schemaVersion !== SAVE_SCHEMA_VERSION) {
    return refusal(
      SaveErrorCode.UNSUPPORTED_VERSION,
      `version ${String(raw.schemaVersion)} non prise en charge`,
    );
  }
  const problem = saveProblem(raw);
  // Les contrôles ci-dessus garantissent la forme : le transtypage est sûr.
  return problem
    ? refusal(SaveErrorCode.INVALID_DATA, problem)
    : { ok: true, save: raw as unknown as SaveFile };
}
