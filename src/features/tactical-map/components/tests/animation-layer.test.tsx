// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import type { AnimationActor } from '../../../../shared/animation.types';
import { AnimationLayer } from '../animation-layer.component';

/*
 * Deux étapes successives avec le même acteur (même nom et même durée d'animation CSS) : sans
 * changement d'identité, le navigateur ne relancerait pas l'animation. L'identité d'étape démonte
 * les éléments précédents. Le redémarrage réel est vérifié dans Chromium (PR I-5).
 */
const burst: AnimationActor = { kind: 'burst', hex: { col: 3, row: 3 }, tone: 'impact', ms: 500 };

describe('AnimationLayer', () => {
  it('recrée les éléments animés à chaque étape, même identiques', () => {
    const { rerender } = render(
      <svg>
        <AnimationLayer actors={[burst]} speed={1} stepKey="1:0" />
      </svg>,
    );
    const first = screen.getByTestId('animation-burst');
    rerender(
      <svg>
        <AnimationLayer actors={[burst]} speed={1} stepKey="1:1" />
      </svg>,
    );
    expect(screen.getByTestId('animation-burst')).not.toBe(first);
  });

  it('garde les éléments tant que l’étape est la même (rendu sans changement d’étape)', () => {
    const { rerender } = render(
      <svg>
        <AnimationLayer actors={[burst]} speed={1} stepKey="1:0" />
      </svg>,
    );
    const first = screen.getByTestId('animation-burst');
    rerender(
      <svg>
        <AnimationLayer actors={[burst]} speed={1} stepKey="1:0" />
      </svg>,
    );
    expect(screen.getByTestId('animation-burst')).toBe(first);
  });
});
