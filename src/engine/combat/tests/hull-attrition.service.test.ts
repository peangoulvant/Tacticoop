import { describe, expect, it } from 'vitest';
import { defaultConfig, type GameConfig } from '../../config/game.config';
import type { MissionState } from '../../core/game.types';
import { applyHullAttrition } from '../hull-attrition.service';
import { observedWrecks } from '../wreck-observation.service';
import { makeUnit, missionOf, openSea } from './combat-fixture.model';

/*
 * Coque hors service (G-09 §3.1, AB-54) : perte de PV à la clôture de chaque cycle, tant qu'elle
 * n'est pas réparée ; destruction à zéro PV ; annoncée seulement pour une unité alliée.
 */

type Patch = Partial<ReturnType<typeof makeUnit>>;

function mission(friend: Patch = {}, hostile: Patch = {}, extra: MissionState['units'] = []) {
  return missionOf({
    map: openSea(12, 9),
    units: [
      { ...makeUnit('a', 'friend', 'fremm', { col: 2, row: 4 }), ...friend },
      { ...makeUnit('h', 'hostile', 'frigate_da', { col: 9, row: 4 }), ...hostile },
      ...extra,
    ],
  });
}

/** PV de l'unité `id`, ou `undefined` si elle n'existe plus. */
function hpOf(state: MissionState, id: string) {
  return state.units.find((u) => u.id === id)?.hp;
}
const hullOut = { disabledComponents: ['hull' as const] };

describe('perte de PV de la coque hors service', () => {
  it('retire la perte configurée aux unités à coque hors service, des deux camps', () => {
    const { state } = applyHullAttrition(
      mission({ ...hullOut, hp: 60 }, { ...hullOut, hp: 50 }),
      defaultConfig,
    );
    const loss = defaultConfig.combat.hullDisabledHpLoss;
    expect(hpOf(state, 'a')).toBe(60 - loss);
    expect(hpOf(state, 'h')).toBe(50 - loss);
  });

  it('ne touche ni une unité intacte ni une unité dont un autre composant est hors service', () => {
    const other = { disabledComponents: ['sensors' as const, 'propeller-shaft' as const] };
    const { state, events } = applyHullAttrition(
      mission({ hp: 60 }, { ...other, hp: 50 }),
      defaultConfig,
    );
    expect(hpOf(state, 'a')).toBe(60);
    expect(hpOf(state, 'h')).toBe(50);
    expect(events).toEqual([]);
  });

  it('la perte est paramétrable', () => {
    const heavy: GameConfig = {
      ...defaultConfig,
      combat: { ...defaultConfig.combat, hullDisabledHpLoss: 25 },
    };
    const { state } = applyHullAttrition(mission({ ...hullOut, hp: 60 }), heavy);
    expect(hpOf(state, 'a')).toBe(35);
  });

  it('annonce la perte d’une unité alliée au journal, jamais celle d’un navire hostile', () => {
    const { events } = applyHullAttrition(
      mission({ ...hullOut, hp: 60 }, { ...hullOut, hp: 50 }),
      defaultConfig,
    );
    expect(events).toEqual([
      {
        type: 'HULL_DAMAGED',
        cycle: 1,
        unitId: 'a',
        shipClass: 'fremm',
        hpLost: defaultConfig.combat.hullDisabledHpLoss,
        destroyed: false,
      },
    ]);
  });

  it('traite chaque unité, dans l’ordre des unités', () => {
    const second = {
      ...makeUnit('b', 'friend', 'frigate_da', { col: 2, row: 6 }),
      ...hullOut,
      hp: 40,
    };
    const { state, events } = applyHullAttrition(
      mission({ ...hullOut, hp: 60 }, {}, [second]),
      defaultConfig,
    );
    expect(hpOf(state, 'b')).toBe(40 - defaultConfig.combat.hullDisabledHpLoss);
    expect(events.map((e) => e.type === 'HULL_DAMAGED' && e.unitId)).toEqual(['a', 'b']);
  });
});

describe('destruction par la coque', () => {
  it('détruit l’unité à zéro PV : retirée, perte consignée, perte réelle annoncée', () => {
    const { state, events } = applyHullAttrition(mission({ ...hullOut, hp: 6 }), defaultConfig);
    expect(state.units.map((u) => u.id)).toEqual(['h']);
    expect(state.losses).toEqual([
      expect.objectContaining({ unitId: 'a', side: 'friend', destroyedBy: 'friend' }),
    ]);
    expect(events).toEqual([expect.objectContaining({ hpLost: 6, destroyed: true })]);
  });

  it('détruit aussi à exactement la perte configurée', () => {
    const { state } = applyHullAttrition(
      mission({ ...hullOut, hp: defaultConfig.combat.hullDisabledHpLoss }),
      defaultConfig,
    );
    expect(state.units.some((u) => u.id === 'a')).toBe(false);
  });

  it('un navire hostile détruit ainsi reste invisible du joueur : ni événement ni épave', () => {
    const { state, events } = applyHullAttrition(mission({}, { ...hullOut, hp: 5 }), defaultConfig);
    expect(state.units.some((u) => u.id === 'h')).toBe(false);
    expect(events).toEqual([]);
    expect(observedWrecks(state, 'friend')).toEqual([]);
  });

  it('un navire allié détruit laisse une épave visible du joueur', () => {
    const { state } = applyHullAttrition(mission({ ...hullOut, hp: 5 }), defaultConfig);
    expect(observedWrecks(state, 'friend')).toEqual([
      { position: { col: 2, row: 4 }, side: 'friend' },
    ]);
  });
});
