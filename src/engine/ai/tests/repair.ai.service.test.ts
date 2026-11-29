import { describe, expect, it } from 'vitest';
import type { ComponentKind } from '../../config/game.config';
import { chooseRepair } from '../repair.ai.service';
import { makeUnit } from './mission-fixture.model';

/** Frégate hostile dont ces composants sont hors service. */
function unitWith(...down: ComponentKind[]) {
  return { ...makeUnit('h', 'hostile', 'fremm', { col: 5, row: 5 }), disabledComponents: down };
}

describe('composant que l’IA répare en premier (AB-55)', () => {
  it('rien à réparer sur une unité intacte', () => {
    expect(chooseRepair(unitWith())).toBeNull();
  });

  it('la coque d’abord, puis le système d’armements, les capteurs et l’arbre de transmission', () => {
    expect(chooseRepair(unitWith('propeller-shaft', 'sensors', 'weapon-system', 'hull'))).toBe(
      'hull',
    );
    expect(chooseRepair(unitWith('propeller-shaft', 'sensors', 'weapon-system'))).toBe(
      'weapon-system',
    );
    expect(chooseRepair(unitWith('propeller-shaft', 'sensors'))).toBe('sensors');
    expect(chooseRepair(unitWith('propeller-shaft'))).toBe('propeller-shaft');
  });

  it('ne dépend pas de l’ordre dans lequel les pannes sont survenues', () => {
    expect(chooseRepair(unitWith('sensors', 'hull'))).toBe('hull');
    expect(chooseRepair(unitWith('hull', 'sensors'))).toBe('hull');
  });
});
