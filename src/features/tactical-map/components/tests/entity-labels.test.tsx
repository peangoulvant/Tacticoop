// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import * as engine from '../../../../engine';
import { ContactOverlay } from '../contact-overlay.component';
import { UnitToken } from '../map-layers.component';

/*
 * Identifiants sur la carte (AB-63, A1, A2) : seuls les navires portent leur identifiant. Un navire
 * allié affiche le sien ; un navire hostile n'apparaît qu'identifié, avec l'identifiant révélé ; une
 * zone suspecte n'affiche aucun texte et aucun `C-n`. Le rendu graphique se vérifie dans un
 * navigateur : jsdom ne dessine pas le SVG.
 */

const zone = [
  { col: 3, row: 2 },
  { col: 4, row: 2 },
];

describe('identifiants sur la carte', () => {
  it('affiche l’identifiant d’un navire allié sur son jeton', () => {
    const unit = { id: 'F002', shipClass: 'fremm', position: { col: 3, row: 3 } } as engine.Unit;
    render(
      <svg>
        <UnitToken unit={unit} selected={false} />
      </svg>,
    );
    expect(screen.getByTestId('unit-F002')).toHaveTextContent('F002');
  });

  it('n’écrit rien sur une zone suspecte, et l’identifiant révélé sur un navire identifié', () => {
    const contacts: engine.ObservedContact[] = [
      { kind: 'suspect', id: 'C-1', cycle: 2, zone },
      {
        kind: 'identified',
        id: 'C-2',
        cycle: 2,
        targetType: 'submarine',
        position: { col: 8, row: 5 },
        stale: false,
        unitId: 'H003',
      },
    ];
    render(
      <svg>
        <ContactOverlay contacts={contacts} />
      </svg>,
    );
    expect(screen.getByTestId('contact-C-1')).toHaveTextContent('');
    expect(screen.getByTestId('contact-C-2')).toHaveTextContent('H003');
    // Aucun identifiant interne n'est affiché : ni dans le texte, ni dans une info-bulle.
    expect(document.body.textContent).not.toMatch(/C-\d/);
    expect(document.querySelectorAll('title')).toHaveLength(0);
  });
});
