// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import * as engine from '../../../../engine';
import type { DecoyDraft } from '../../../commands';
import { DecoyDraftOverlay, DecoyLayer } from '../decoy-overlay.component';

/*
 * Leurres sur la carte (AB-60) : un marqueur par leurre connu, avec son camp, son type et une
 * légende ; hexagones surlignés pendant un brouillon, celui qui est choisi plus marqué. La forme et
 * la couleur se vérifient dans un navigateur : jsdom ne rend pas le SVG.
 */

describe('leurres sur la carte', () => {
  it('dessine un marqueur par leurre, avec son camp, son type et sa légende', () => {
    const decoys: engine.ObservedDecoy[] = [
      { id: 'D-a-1', side: 'friend', weapon: 'missile', position: { col: 3, row: 2 } },
      { id: 'D-b-2', side: 'hostile', weapon: 'torpedo', position: { col: 9, row: 6 } },
    ];
    render(
      <svg>
        <DecoyLayer decoys={decoys} />
      </svg>,
    );
    expect(screen.getByTestId('decoy-D-a-1')).toHaveAttribute('data-side', 'friend');
    expect(screen.getByTestId('decoy-D-a-1')).toHaveAttribute('data-weapon', 'missile');
    expect(screen.getByTestId('decoy-D-b-2')).toHaveAttribute('data-weapon', 'torpedo');
    expect(screen.getByText('leurre antimissile allié')).toBeInTheDocument();
    expect(screen.getByText('leurre antitorpille ennemi')).toBeInTheDocument();
  });

  it('ne dessine rien sans leurre', () => {
    render(
      <svg>
        <DecoyLayer decoys={[]} />
      </svg>,
    );
    expect(screen.queryByTestId(/^decoy-/)).not.toBeInTheDocument();
  });

  it('surligne les hexagones possibles du brouillon, et marque davantage celui qui est choisi', () => {
    const hexes = [
      { col: 4, row: 3 },
      { col: 5, row: 3 },
      { col: 6, row: 3 },
    ];
    const draft = {
      unit: {} as engine.Unit,
      weapons: ['missile'],
      weapon: 'missile',
      hexes,
      hex: hexes[1],
    } as DecoyDraft;
    render(
      <svg>
        <DecoyDraftOverlay decoy={draft} />
      </svg>,
    );
    const cells = screen.getByTestId('decoy-range').children;
    expect(cells).toHaveLength(3);
    expect(cells[1]?.getAttribute('stroke-width')).toBe('1.4');
    expect(cells[0]?.getAttribute('stroke-width')).toBe('0.5');
  });

  it('ne surligne rien sans brouillon', () => {
    render(
      <svg>
        <DecoyDraftOverlay decoy={null} />
      </svg>,
    );
    expect(screen.queryByTestId('decoy-range')).not.toBeInTheDocument();
  });
});
