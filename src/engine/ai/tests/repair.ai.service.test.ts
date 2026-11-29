import { describe, expect, it } from 'vitest';
import type { ComponentKind } from '../../config/game.config';
import { chooseBlockingRepair, chooseRepair } from '../repair.ai.service';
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

describe('composant que le porte-avions répare en premier (AB-55)', () => {
  const carrierWith = (...down: ComponentKind[]) => ({
    ...makeUnit('c', 'friend', 'carrier', { col: 1, row: 1 }),
    disabledComponents: down,
  });

  it('l’arbre de transmission avant la coque, puis capteurs et armements', () => {
    expect(chooseRepair(carrierWith('hull', 'propeller-shaft'))).toBe('propeller-shaft');
    expect(chooseRepair(carrierWith('weapon-system', 'sensors', 'hull'))).toBe('hull');
    expect(chooseRepair(carrierWith('weapon-system', 'sensors'))).toBe('sensors');
    expect(chooseRepair(carrierWith('weapon-system'))).toBe('weapon-system');
    expect(chooseRepair(carrierWith())).toBeNull();
  });
});

describe('composant qui bloque une action : réparé avant toute autre action (AB-58)', () => {
  it('le système d’armements (attaque) et l’arbre de transmission (déplacement) bloquent', () => {
    expect(chooseBlockingRepair(unitWith('weapon-system'))).toBe('weapon-system');
    expect(chooseBlockingRepair(unitWith('propeller-shaft'))).toBe('propeller-shaft');
  });

  it('les deux à la fois : le système d’armements d’abord', () => {
    expect(chooseBlockingRepair(unitWith('propeller-shaft', 'weapon-system'))).toBe(
      'weapon-system',
    );
  });

  it('les capteurs et la coque ne bloquent ni l’attaque ni le déplacement', () => {
    expect(chooseBlockingRepair(unitWith('sensors', 'hull'))).toBeNull();
    expect(chooseBlockingRepair(unitWith())).toBeNull();
  });

  it('le porte-avions n’est pas concerné : il n’agit pas par activation', () => {
    const carrier = {
      ...makeUnit('c', 'friend', 'carrier', { col: 1, row: 1 }),
      disabledComponents: ['propeller-shaft' as const],
    };
    expect(chooseBlockingRepair(carrier)).toBeNull();
  });
});
