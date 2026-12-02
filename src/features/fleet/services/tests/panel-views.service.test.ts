import { describe, expect, it } from 'vitest';
import * as engine from '../../../../engine';
import { neighbourView, panelViewsAt } from '../panel-views.service';

const HERE = { col: 4, row: 4 };
const unit = { id: 'u', position: HERE } as engine.Unit;
function decoy(id: string, position = HERE): engine.ObservedDecoy {
  return { id, weapon: 'torpedo', side: 'friend', position, source: null, cyclesLeft: 3 };
}

describe('vues de la fiche d’une case (AB-60)', () => {
  it('liste l’unité, puis les leurres de la case seulement', () => {
    expect(panelViewsAt([unit], [decoy('D-1'), decoy('D-2', { col: 0, row: 0 })], HERE)).toEqual([
      { kind: 'unit', id: 'u' },
      { kind: 'decoy', id: 'D-1' },
    ]);
    expect(panelViewsAt([], [decoy('D-1')], HERE)).toEqual([{ kind: 'decoy', id: 'D-1' }]);
  });

  const views = panelViewsAt([unit], [decoy('D-1'), decoy('D-2')], HERE);

  it('tourne dans les deux sens', () => {
    expect(neighbourView(views, { kind: 'unit', id: 'u' }, 1)).toEqual({
      kind: 'decoy',
      id: 'D-1',
    });
    expect(neighbourView(views, { kind: 'decoy', id: 'D-2' }, 1)).toEqual({
      kind: 'unit',
      id: 'u',
    });
    expect(neighbourView(views, { kind: 'unit', id: 'u' }, -1)).toEqual({
      kind: 'decoy',
      id: 'D-2',
    });
  });

  it('ne propose rien quand la case n’a qu’une vue, ou que la vue courante n’en fait pas partie', () => {
    const alone = panelViewsAt([unit], [], HERE);
    expect(neighbourView(alone, { kind: 'unit', id: 'u' }, 1)).toBeNull();
    expect(neighbourView(views, { kind: 'unit', id: 'ailleurs' }, 1)).toBeNull();
  });
});
