import { describe, expect, it } from 'vitest';
import * as engine from '../../../../engine';
import {
  nextSelectable,
  resolveCellClick,
  selectablesAt,
  type CellClickContext,
  type CurrentSelection,
} from '../cell-click.service';

const HERE = { col: 4, row: 4 };

const unit = { id: 'u', position: HERE } as engine.Unit;
function shot(id: string, side: engine.Side, position = HERE) {
  return {
    id,
    weapon: 'missile',
    side,
    position,
    route: [],
    status: 'targeted',
  } as engine.ObservedProjectile;
}
function decoy(id: string, side: engine.Side = 'friend', position = HERE) {
  return { id, weapon: 'missile', side, position, source: null } as engine.ObservedDecoy;
}

const none: CurrentSelection = { unitId: null, projectileId: null, decoyId: null };

describe('éléments sélectionnables d’une case', () => {
  it('liste l’unité d’abord, puis les projectiles connus (des deux camps), puis les leurres', () => {
    const list = selectablesAt(
      [unit],
      [shot('P-1', 'friend'), shot('P-2', 'hostile'), shot('P-3', 'friend')],
      [decoy('D-1'), decoy('D-2', 'hostile')],
      HERE,
    );
    expect(list).toEqual([
      { kind: 'unit', id: 'u' },
      { kind: 'projectile', id: 'P-1' },
      { kind: 'projectile', id: 'P-2' },
      { kind: 'projectile', id: 'P-3' },
      { kind: 'decoy', id: 'D-1' },
      { kind: 'decoy', id: 'D-2' },
    ]);
  });

  it('ignore ce qui est sur une autre case', () => {
    const elsewhere = { col: 0, row: 0 };
    expect(
      selectablesAt(
        [unit],
        [shot('P-1', 'friend', elsewhere)],
        [decoy('D-1', 'friend', elsewhere)],
        HERE,
      ),
    ).toEqual([{ kind: 'unit', id: 'u' }]);
  });
});

describe('défilement par clics répétés', () => {
  const list = selectablesAt([unit], [shot('P-1', 'friend')], [decoy('D-1')], HERE);

  it('choisit le premier, puis le suivant, puis revient au premier', () => {
    expect(nextSelectable(list, none)).toEqual({ kind: 'unit', id: 'u' });
    expect(nextSelectable(list, { ...none, unitId: 'u' })).toEqual({
      kind: 'projectile',
      id: 'P-1',
    });
    expect(nextSelectable(list, { ...none, projectileId: 'P-1' })).toEqual({
      kind: 'decoy',
      id: 'D-1',
    });
    expect(nextSelectable(list, { ...none, decoyId: 'D-1' })).toEqual({ kind: 'unit', id: 'u' });
  });

  it('repart du premier si la sélection courante n’est pas sur la case', () => {
    expect(nextSelectable(list, { ...none, unitId: 'ailleurs' })).toEqual({
      kind: 'unit',
      id: 'u',
    });
  });

  it('ne choisit rien sur une case sans unité, projectile allié ni leurre', () => {
    expect(nextSelectable([], none)).toBeNull();
  });
});

describe('sens d’un clic sur une case', () => {
  const EMPTY = { col: 9, row: 9 };
  const ZONE_HEX = { col: 5, row: 5 };

  /** Contexte de départ : rien en préparation, une unité sur `HERE`. */
  function context(patch: Partial<CellClickContext> = {}): CellClickContext {
    return {
      fire: null,
      decoy: null,
      moving: false,
      pickingWaypoint: false,
      units: [unit],
      projectiles: [],
      decoys: [],
      current: none,
      ...patch,
    };
  }

  describe('tir en préparation', () => {
    const fire = {
      candidates: [
        { contactId: 'C-1', kind: 'identified' as const, hexes: [HERE] },
        { contactId: 'C-2', kind: 'suspect' as const, hexes: [ZONE_HEX, { col: 6, row: 5 }] },
      ],
    };

    it('choisit un contact identifié sans case, même si une unité occupe la case', () => {
      expect(resolveCellClick(HERE, context({ fire }))).toEqual({
        kind: 'fire_target',
        contactId: 'C-1',
        hex: null,
      });
    });

    it('choisit une zone suspecte avec la case cliquée', () => {
      expect(resolveCellClick(ZONE_HEX, context({ fire }))).toEqual({
        kind: 'fire_target',
        contactId: 'C-2',
        hex: ZONE_HEX,
      });
    });

    it('redonne la main à la sélection sur une case qui n’est pas une cible', () => {
      const other = { ...unit, id: 'autre', position: EMPTY } as engine.Unit;
      expect(resolveCellClick(EMPTY, context({ fire, units: [other] }))).toEqual({
        kind: 'select',
        item: { kind: 'unit', id: 'autre' },
      });
      expect(resolveCellClick(EMPTY, context({ fire }))).toEqual({ kind: 'clear_selection' });
    });
  });

  describe('leurre en préparation', () => {
    const decoyDraft = { hexes: [HERE, ZONE_HEX] };

    it('choisit le déploiement sur un hexagone possible, même occupé', () => {
      expect(resolveCellClick(HERE, context({ decoy: decoyDraft }))).toEqual({
        kind: 'decoy_hex',
        hex: HERE,
      });
    });

    it('ne déploie pas hors des hexagones possibles', () => {
      expect(resolveCellClick(EMPTY, context({ decoy: decoyDraft }))).toEqual({
        kind: 'clear_selection',
      });
    });
  });

  describe('sélection', () => {
    it('choisit l’unité, puis fait défiler les éléments de la case', () => {
      const shots = [shot('P-1', 'friend')];
      expect(resolveCellClick(HERE, context({ projectiles: shots }))).toEqual({
        kind: 'select',
        item: { kind: 'unit', id: 'u' },
      });
      const unitSelected = context({ projectiles: shots, current: { ...none, unitId: 'u' } });
      expect(resolveCellClick(HERE, unitSelected)).toEqual({
        kind: 'select',
        item: { kind: 'projectile', id: 'P-1' },
      });
    });

    it('choisit une unité plutôt que la destination du déplacement', () => {
      expect(resolveCellClick(HERE, context({ moving: true }))).toEqual({
        kind: 'select',
        item: { kind: 'unit', id: 'u' },
      });
    });

    it('choisit un leurre seul sur sa case quand rien n’est en préparation', () => {
      expect(resolveCellClick(EMPTY, context({ decoys: [decoy('D-1', 'friend', EMPTY)] }))).toEqual(
        {
          kind: 'select',
          item: { kind: 'decoy', id: 'D-1' },
        },
      );
    });

    it('ne sélectionne pas un leurre pendant le choix d’une destination ou d’un point de passage', () => {
      const decoys = [decoy('D-1', 'friend', EMPTY)];
      expect(resolveCellClick(EMPTY, context({ decoys, moving: true }))).toEqual({
        kind: 'move_destination',
        hex: EMPTY,
      });
      expect(resolveCellClick(EMPTY, context({ decoys, pickingWaypoint: true }))).toEqual({
        kind: 'carrier_waypoint',
        hex: EMPTY,
      });
    });
  });

  describe('case vide', () => {
    it('choisit la destination du déplacement en préparation', () => {
      expect(resolveCellClick(EMPTY, context({ moving: true }))).toEqual({
        kind: 'move_destination',
        hex: EMPTY,
      });
    });

    it('choisit le point de passage du porte-avions en préparation', () => {
      expect(resolveCellClick(EMPTY, context({ pickingWaypoint: true }))).toEqual({
        kind: 'carrier_waypoint',
        hex: EMPTY,
      });
    });

    it('donne la priorité au déplacement si les deux sont en préparation', () => {
      expect(resolveCellClick(EMPTY, context({ moving: true, pickingWaypoint: true }))).toEqual({
        kind: 'move_destination',
        hex: EMPTY,
      });
    });

    it('désélectionne quand rien n’est en préparation', () => {
      expect(resolveCellClick(EMPTY, context())).toEqual({ kind: 'clear_selection' });
    });
  });
});
