import * as engine from '../../../engine';

/*
 * Vues de la fiche d'une case (AB-60) : quand un navire et un ou plusieurs leurres partagent un
 * hexagone, les flèches « précédent » et « suivant » du haut de la fiche alternent entre eux. Le
 * navire, les projectiles et les leurres connus du joueur ont chacun une fiche (AB-63) ; l'ordre
 * est celui du clic sur la carte, le navire en premier.
 */

/** Une vue de la fiche : la fiche d'une unité alliée, d'un projectile connu ou d'un leurre. */
export type PanelView =
  { kind: 'unit'; id: string } | { kind: 'projectile'; id: string } | { kind: 'decoy'; id: string };

/** Vues de la case `hex`, dans l'ordre : l'unité alliée d'abord, puis les projectiles et les leurres connus. */
export function panelViewsAt(
  units: readonly engine.Unit[],
  projectiles: readonly engine.ObservedProjectile[],
  decoys: readonly engine.ObservedDecoy[],
  hex: engine.Hex,
): PanelView[] {
  const unit = units.find((u) => engine.sameHex(u.position, hex));
  return [
    ...(unit ? [{ kind: 'unit' as const, id: unit.id }] : []),
    ...projectiles
      .filter((p) => engine.sameHex(p.position, hex))
      .map((p) => ({ kind: 'projectile' as const, id: p.id })),
    ...decoys
      .filter((d) => engine.sameHex(d.position, hex))
      .map((d) => ({ kind: 'decoy' as const, id: d.id })),
  ];
}

/**
 * Vue voisine de la vue `current`, en tournant (`step` vaut 1 pour « suivant », -1 pour
 * « précédent »), ou `null` quand la case n'a qu'une vue ou que `current` n'en fait pas partie.
 */
export function neighbourView(
  views: readonly PanelView[],
  current: PanelView,
  step: 1 | -1,
): PanelView | null {
  const index = views.findIndex((v) => v.kind === current.kind && v.id === current.id);
  if (views.length < 2 || index < 0) return null;
  return views[(index + step + views.length) % views.length] as PanelView;
}
