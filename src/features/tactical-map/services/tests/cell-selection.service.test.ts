import { describe, expect, it } from 'vitest';
import * as engine from '../../../../engine';
import { nextSelectable, selectablesAt, type CurrentSelection } from '../cell-selection.service';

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
  it('liste l’unité d’abord, puis les projectiles alliés, puis les leurres, jamais un projectile hostile', () => {
    const list = selectablesAt(
      [unit],
      [shot('P-1', 'friend'), shot('P-2', 'hostile'), shot('P-3', 'friend')],
      [decoy('D-1'), decoy('D-2', 'hostile')],
      HERE,
    );
    expect(list).toEqual([
      { kind: 'unit', id: 'u' },
      { kind: 'projectile', id: 'P-1' },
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
