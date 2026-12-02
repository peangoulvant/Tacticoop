import * as engine from '../../../engine';

/*
 * Que choisit un clic sur un hexagone ? Une unité alliée, puis les projectiles alliés qui s'y
 * trouvent (un projectile peut partager la case d'une unité, ou d'un autre projectile), puis les
 * leurres connus (le leurre d'un camp comme de l'autre, AB-60). Des clics répétés sur la même case
 * font défiler ces éléments, dans cet ordre. Les projectiles hostiles ne sont pas sélectionnables :
 * leur tracé n'est pas connu.
 */

/** Élément sélectionnable d'une case. */
export type Selectable =
  { kind: 'unit'; id: string } | { kind: 'projectile'; id: string } | { kind: 'decoy'; id: string };

/** Éléments sélectionnables sur `hex`, dans l'ordre de défilement : l'unité, les projectiles alliés, les leurres. */
export function selectablesAt(
  units: readonly engine.Unit[],
  projectiles: readonly engine.ObservedProjectile[],
  decoys: readonly engine.ObservedDecoy[],
  hex: engine.Hex,
): Selectable[] {
  const unit = units.find((u) => engine.sameHex(u.position, hex));
  const shots = projectiles.filter((p) => p.side === 'friend' && engine.sameHex(p.position, hex));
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
