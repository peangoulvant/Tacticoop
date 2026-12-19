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
      {
        id: 'D-a-1',
        side: 'friend',
        weapon: 'missile',
        position: { col: 3, row: 2 },
        source: { shipClass: 'fremm' },
        cyclesLeft: 3,
      },
      {
        id: 'D-b-2',
        side: 'hostile',
        weapon: 'torpedo',
        position: { col: 9, row: 6 },
        source: null,
        cyclesLeft: 3,
      },
    ];
    render(
      <svg>
        <DecoyLayer decoys={decoys} occupiedHexes={[]} selectedId={null} />
      </svg>,
    );
    expect(screen.getByTestId('decoy-D-a-1')).toHaveAttribute('data-side', 'friend');
    expect(screen.getByTestId('decoy-D-a-1')).toHaveAttribute('data-weapon', 'missile');
    expect(screen.getByTestId('decoy-D-b-2')).toHaveAttribute('data-weapon', 'torpedo');
    expect(screen.getByText('leurre antimissile allié D-a-1')).toBeInTheDocument();
    expect(screen.getByText('leurre antitorpille ennemi D-b-2')).toBeInTheDocument();
  });

  it('teinte en rouge l’illustration d’un leurre hostile, pas celle d’un leurre allié', () => {
    const decoys: engine.ObservedDecoy[] = [
      {
        id: 'D-a-1',
        side: 'friend',
        weapon: 'missile',
        position: { col: 3, row: 2 },
        source: null,
        cyclesLeft: 3,
      },
      {
        id: 'D-b-2',
        side: 'hostile',
        weapon: 'missile',
        position: { col: 9, row: 6 },
        source: null,
        cyclesLeft: 1,
      },
    ];
    const { container } = render(
      <svg>
        <DecoyLayer decoys={decoys} occupiedHexes={[]} selectedId={null} />
      </svg>,
    );
    const imageOf = (id: string) => screen.getByTestId(`decoy-${id}`).querySelector('image');
    expect(imageOf('D-a-1')).not.toHaveAttribute('filter');
    expect(imageOf('D-b-2')).toHaveAttribute('filter', 'url(#decoy-hostile-tint)');
    expect(container.querySelector('filter#decoy-hostile-tint')).not.toBeNull();
  });

  it('cerne le leurre sélectionné, et pose un leurre à part quand la case est partagée', () => {
    const decoys: engine.ObservedDecoy[] = [
      {
        id: 'D-a-1',
        side: 'friend',
        weapon: 'missile',
        position: { col: 3, row: 2 },
        source: null,
        cyclesLeft: 3,
      },
      {
        id: 'D-a-2',
        side: 'friend',
        weapon: 'torpedo',
        position: { col: 3, row: 2 },
        source: null,
        cyclesLeft: 3,
      },
    ];
    render(
      <svg>
        <DecoyLayer decoys={decoys} occupiedHexes={[{ col: 3, row: 2 }]} selectedId="D-a-2" />
      </svg>,
    );
    expect(screen.getByTestId('decoy-D-a-2')).toHaveAttribute('data-selected', 'true');
    expect(screen.getByTestId('decoy-D-a-1')).toHaveAttribute('data-selected', 'false');
    // Deux leurres sur une case partagée s'alignent côte à côte, en bas de la case.
    const [first, second] = ['D-a-1', 'D-a-2'].map((id) =>
      screen.getByTestId(`decoy-${id}`).getAttribute('transform'),
    );
    expect(first).not.toBe(second);
  });

  it('ne dessine rien sans leurre', () => {
    render(
      <svg>
        <DecoyLayer decoys={[]} occupiedHexes={[]} selectedId={null} />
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
