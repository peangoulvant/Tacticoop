// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import * as engine from '../../engine';
import { LogbookPanel } from '../../features/logbook';

/*
 * Tableau du journal de bord (AB-56) : colonnes, type en toutes lettres, unité, bandeaux de mission
 * et mention « Favorable » / « Défavorable » pour les lecteurs d'écran (la couleur ne suffit pas).
 */

const events: engine.GameEvent[] = [
  { type: 'CYCLE_STARTED', cycle: 2 },
  {
    type: 'SWEEP_PERFORMED',
    cycle: 2,
    unitId: 'F001',
    shipClass: 'frigate_da',
    identified: [
      { contactId: 'C-8', unitId: 'H004', targetType: 'submarine', position: { col: 4, row: 4 } },
    ],
  },
  {
    type: 'SHOT_FIRED',
    cycle: 2,
    unitId: 'F001',
    shipClass: 'frigate_da',
    weapon: 'torpedo',
    projectileId: 'TPL-F001',
    contactId: 'C-8',
  },
  {
    type: 'PROJECTILE_IMPACT',
    cycle: 2,
    projectileId: 'TPL-F001',
    weapon: 'torpedo',
    result: 'destroyed',
    victim: { side: 'hostile' },
  },
  {
    type: 'PROJECTILE_IMPACT',
    cycle: 2,
    projectileId: 'MSL-H002',
    weapon: 'missile',
    result: 'hit',
    victim: { side: 'friend', unitId: 'F002', shipClass: 'fremm' },
  },
  { type: 'MISSION_LOST', cycle: 2, cause: 'carrier_destroyed' },
];

function rowOf(text: string | RegExp): HTMLElement {
  return screen.getByText(text).closest('tr') as HTMLElement;
}

describe('tableau du journal de bord', () => {
  it('affiche les quatre colonnes', () => {
    render(<LogbookPanel events={events} />);
    const headers = screen.getAllByRole('columnheader').map((header) => header.textContent);
    expect(headers).toEqual(['Cycle', 'Type', 'Unité', 'Action / Résultat']);
  });

  it('affiche le cycle, le type, l’unité et l’action d’un tir', () => {
    render(<LogbookPanel events={events} />);
    const cells = within(rowOf(/tir de torpille TPL-F001 sur le contact H004/)).getAllByRole(
      'cell',
    );
    expect(cells.map((cell) => cell.textContent)).toEqual([
      '2',
      'Tir',
      'F001',
      'tir de torpille TPL-F001 sur le contact H004',
    ]);
  });

  it('une destruction hostile est favorable, sans unité nommée', () => {
    render(<LogbookPanel events={events} />);
    const cells = within(rowOf('Une torpille TPL-F001 a détruit un navire hostile')).getAllByRole(
      'cell',
    );
    expect(cells[1]).toHaveTextContent('Destruction');
    expect(cells[2]).toHaveTextContent('—');
    expect(cells[3]).toHaveTextContent('Favorable');
  });

  it('un impact sur une unité alliée est défavorable', () => {
    render(<LogbookPanel events={events} />);
    const row = rowOf('Un missile MSL-H002 a touché la cible F002 (FREMM multimission)');
    expect(within(row).getByText(/Défavorable/)).toBeInTheDocument();
  });

  it('affiche l’ouverture de cycle en bandeau pleine largeur, sans mention d’effet', () => {
    render(<LogbookPanel events={events} />);
    const cells = within(rowOf('Ouverture du cycle 2')).getAllByRole('cell');
    expect(cells).toHaveLength(1);
    expect(cells[0]).toHaveAttribute('colspan', '4');
    expect(cells[0]).toHaveTextContent(/^Ouverture du cycle 2$/);
  });

  it('affiche le résultat de mission en bandeau, défavorable en cas de défaite', () => {
    render(<LogbookPanel events={events} />);
    const cells = within(rowOf(/Mission perdue/)).getAllByRole('cell');
    expect(cells).toHaveLength(1);
    expect(cells[0]).toHaveTextContent(/^Défavorable\. Mission perdue/);
  });
});
