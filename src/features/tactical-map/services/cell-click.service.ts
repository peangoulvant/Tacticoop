import * as engine from '../../../engine';

/*
 * Sens d'un clic sur une case de la carte : ce que le clic déclenche, en fonction de l'action en
 * préparation et de ce que la case contient. Fonctions pures, sans store ni React ; la carte
 * (`tactical-map.component.tsx`) lit le contexte et applique le résultat. Les gestes (glisser,
 * zoom, détection de la case sous le pointeur) sont dans `use-map-view.ts`.
 */

/*****************************
 *
 * PARTIE ÉLÉMENTS SÉLECTIONNABLES D'UNE CASE
 *
 *****************************/

/*
 * Que choisit un clic sur un hexagone ? Une unité alliée, puis les projectiles connus du joueur qui
 * s'y trouvent (un projectile peut partager la case d'une unité, ou d'un autre projectile ; ceux de
 * l'adversaire ne sont connus que dans la portée d'identification d'office, AB-49), puis les leurres
 * connus (le leurre d'un camp comme de l'autre, AB-60). Des clics répétés sur la même case font
 * défiler ces éléments, dans cet ordre. La fiche d'un projectile hostile ne montre que ce que le
 * joueur connaît : ni tireur, ni cible, ni tracé.
 */

/** Élément sélectionnable d'une case. */
export type Selectable =
  { kind: 'unit'; id: string } | { kind: 'projectile'; id: string } | { kind: 'decoy'; id: string };

/** Éléments sélectionnables sur `hex`, dans l'ordre de défilement : l'unité, les projectiles connus, les leurres. */
export function selectablesAt(
  units: readonly engine.Unit[],
  projectiles: readonly engine.ObservedProjectile[],
  decoys: readonly engine.ObservedDecoy[],
  hex: engine.Hex,
): Selectable[] {
  const unit = units.find((u) => engine.sameHex(u.position, hex));
  const shots = projectiles.filter((p) => engine.sameHex(p.position, hex));
  const devices = decoys.filter((d) => engine.sameHex(d.position, hex));
  return [
    ...(unit ? [{ kind: 'unit' as const, id: unit.id }] : []),
    ...shots.map((p) => ({ kind: 'projectile' as const, id: p.id })),
    ...devices.map((d) => ({ kind: 'decoy' as const, id: d.id })),
  ];
}

/** Identifiants de la sélection courante, un par sorte d'élément. */
export interface CurrentSelection {
  unitId: string | null;
  projectileId: string | null;
  decoyId: string | null;
}

/** L'élément est celui que la sélection courante désigne. */
function isSelected(item: Selectable, current: CurrentSelection): boolean {
  if (item.kind === 'unit') return item.id === current.unitId;
  return item.id === (item.kind === 'projectile' ? current.projectileId : current.decoyId);
}

/**
 * Élément choisi par ce clic : le premier de la case, ou celui qui suit l'élément déjà sélectionné
 * (l'unité, le projectile ou le leurre dont le store garde l'identifiant) s'il est sur la case (avec
 * retour au premier). `null` pour une case sans rien de sélectionnable.
 * Exemple : une unité et un missile sur la case ; unité sélectionnée, un clic choisit le missile,
 * un second clic revient à l'unité.
 */
export function nextSelectable(
  selectables: readonly Selectable[],
  current: CurrentSelection,
): Selectable | null {
  if (selectables.length === 0) return null;
  const index = selectables.findIndex((item) => isSelected(item, current));
  return selectables[(index + 1) % selectables.length] as Selectable;
}

/*****************************
 *
 * PARTIE INTENTION DU CLIC
 *
 *****************************/

/** Ce qu'un clic sur une case doit déclencher : décrit ici, appliqué par la carte. */
export type CellClickIntent =
  | { kind: 'fire_target'; contactId: string; hex: engine.Hex | null }
  | { kind: 'decoy_hex'; hex: engine.Hex }
  | { kind: 'select'; item: Selectable }
  | { kind: 'move_destination'; hex: engine.Hex }
  | { kind: 'carrier_waypoint'; hex: engine.Hex }
  | { kind: 'clear_selection' };

/** Ce que la décision d'un clic lit : l'action en préparation, la carte connue et la sélection. */
export interface CellClickContext {
  /** Tir en préparation (contacts visables), ou `null`. Un `FireDraft` convient. */
  fire: { candidates: readonly engine.ShotCandidate[] } | null;
  /** Leurre en préparation (hexagones de déploiement possibles), ou `null`. Un `DecoyDraft` convient. */
  decoy: { hexes: readonly engine.Hex[] } | null;
  /** Un déplacement est en préparation. */
  moving: boolean;
  /** Le point de passage du porte-avions se choisit sur la carte. */
  pickingWaypoint: boolean;
  units: readonly engine.Unit[];
  projectiles: readonly engine.ObservedProjectile[];
  decoys: readonly engine.ObservedDecoy[];
  current: CurrentSelection;
}

/** Clic sur une case visée par le tir ou le leurre en préparation, ou `null` si la case n'en est pas une. */
function resolveDraftClick(
  hex: engine.Hex,
  { fire, decoy }: CellClickContext,
): CellClickIntent | null {
  const target = fire?.candidates.find((c) => c.hexes.some((h) => engine.sameHex(h, hex)));
  if (target) {
    return {
      kind: 'fire_target',
      contactId: target.contactId,
      hex: target.kind === 'suspect' ? hex : null,
    };
  }
  return decoy?.hexes.some((h) => engine.sameHex(h, hex)) ? { kind: 'decoy_hex', hex } : null;
}

/**
 * Ce que déclenche un clic sur `hex`, par ordre de priorité :
 * 1. pendant un tir, une case visable choisit la cible (pour une zone suspecte, avec la case) ;
 * 2. pendant un leurre, un hexagone possible choisit le déploiement, même occupé ;
 * 3. une case occupée choisit l'unité, le projectile allié ou le leurre qui s'y trouve (des clics
 *    répétés font défiler) ; un leurre n'occupe pas sa case : pendant le choix d'une destination ou
 *    d'un point de passage, un clic dessus choisit la case ;
 * 4. une case vide choisit la destination du déplacement ou le point de passage en préparation ;
 * 5. sans rien en préparation, elle désélectionne.
 * Exemple : tir en préparation, clic sur la case d'un contact identifié : `fire_target` sans case.
 */
export function resolveCellClick(hex: engine.Hex, context: CellClickContext): CellClickIntent {
  const draftIntent = resolveDraftClick(hex, context);
  if (draftIntent) return draftIntent;

  const chosen = nextSelectable(
    selectablesAt(context.units, context.projectiles, context.decoys, hex),
    context.current,
  );
  const picking = context.moving || context.pickingWaypoint;
  if (chosen && (chosen.kind !== 'decoy' || !picking)) return { kind: 'select', item: chosen };
  if (context.moving) return { kind: 'move_destination', hex };
  if (context.pickingWaypoint) return { kind: 'carrier_waypoint', hex };
  return { kind: 'clear_selection' };
}
