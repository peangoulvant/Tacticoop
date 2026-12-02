import { describe, expect, it } from 'vitest';
import { aProjectile, identified } from '../../combat/tests/combat-fixture.model';
import { defaultConfig } from '../../config/game.config';
import type { MissionState } from '../../core/game.types';
import { observeHostile } from '../../detection/observation.service';
import { hexDistance } from '../../map/hex.service';
import { chooseDecoy } from '../decoy.ai.service';
import { reactToFriendActivation } from '../turn.ai.service';
import { makeUnit, missionOf, openSea } from './mission-fixture.model';

type Unit = ReturnType<typeof makeUnit>;

/** Frégate hostile `h` en (10, 4) avec ses leurres, face à un missile allié qui arrive de l'ouest. */
function mission(unit: Partial<Unit> = {}, projectiles = [alliedMissile()]): MissionState {
  const base = missionOf({
    map: openSea(20, 9),
    units: [
      {
        ...makeUnit('h', 'hostile', 'fremm', { col: 10, row: 4 }),
        decoys: { missile: 3, torpedo: 3 },
        ...unit,
      },
      makeUnit('f', 'friend', 'fremm', { col: 2, row: 4 }),
    ],
  });
  return { ...base, projectiles, nextLaunchNumber: 10 };
}

/** Missile allié identifié par l'IA : en (8, 4), à 2 hexagones de `h`. */
function alliedMissile(patch = {}) {
  return aProjectile({
    launcherId: 'f',
    position: { col: 8, row: 4 },
    aimedHex: { col: 10, row: 4 },
    route: [
      { col: 9, row: 4 },
      { col: 10, row: 4 },
    ],
    ...patch,
  });
}

function decoyChoice(m: MissionState) {
  const observation = observeHostile(m);
  return chooseDecoy(
    observation,
    observation.units.find((u) => u.id === 'h')!,
    defaultConfig,
  );
}

describe('choix du leurre de l’IA (AB-60, PROPOSÉ)', () => {
  it('répond à un missile identifié par un leurre antimissile, sur l’hexagone le plus proche de lui', () => {
    const choice = decoyChoice(mission());
    expect(choice).toEqual({ weapon: 'missile', hex: { col: 8, row: 4 } });
    expect(hexDistance({ col: 10, row: 4 }, choice!.hex)).toBe(2);
  });

  it('répond à une torpille par un leurre antitorpille', () => {
    const torpedo = alliedMissile({ weapon: 'torpedo', autonomyLeft: 5 });
    expect(decoyChoice(mission({}, [torpedo]))?.weapon).toBe('torpedo');
  });

  it('ne déploie rien sans projectile adverse identifié (aucun déploiement préventif)', () => {
    expect(decoyChoice(mission({}, []))).toBeNull();
  });

  it('ne voit pas un projectile hors de portée d’identification', () => {
    expect(decoyChoice(mission({}, [alliedMissile({ position: { col: 5, row: 4 } })]))).toBeNull();
  });

  it('ignore ses propres projectiles', () => {
    expect(decoyChoice(mission({}, [alliedMissile({ side: 'hostile' })]))).toBeNull();
  });

  it('ne déploie pas un type dont le stock est vide, même si l’autre type reste disponible', () => {
    expect(decoyChoice(mission({ decoys: { missile: 0, torpedo: 3 } }))).toBeNull();
  });

  it('vise le projectile le plus proche, identifiant à égale distance', () => {
    const torpedo = alliedMissile({
      id: 'P-2',
      weapon: 'torpedo',
      autonomyLeft: 5,
      position: { col: 9, row: 4 },
    });
    expect(decoyChoice(mission({}, [alliedMissile(), torpedo]))?.weapon).toBe('torpedo');
  });
});

describe('réaction de l’IA : le leurre prend le créneau du tir', () => {
  /** Unité immobile et sans balayage possible : la première action est le leurre ou le tir. */
  const still: Partial<Unit> = { movement: 0, disabledComponents: ['sensors'] };

  function withContact(m: MissionState): MissionState {
    return {
      ...m,
      hostileContacts: [identified('C-1', { col: 2, row: 4 }, 'f')],
      nextHostileContactNumber: 2,
    };
  }

  it('déploie un leurre au lieu de tirer quand un projectile adverse la menace', () => {
    const { state, events } = reactToFriendActivation(withContact(mission(still)), defaultConfig);
    const unit = state.units.find((u) => u.id === 'h')!;
    expect(unit.lastSpecialActionCycle).toEqual({ deploy_decoy: 1 });
    expect(unit).toMatchObject({ missiles: 4, decoys: { missile: 2, torpedo: 3 } });
    expect(state.decoys).toHaveLength(1);
    // Le déploiement hostile est silencieux (AB-41).
    expect(events.map((e) => e.type)).not.toContain('DECOY_DEPLOYED');
  });

  it('tire normalement quand le leurre est en récupération ou sans stock', () => {
    const cooling = reactToFriendActivation(
      withContact(mission({ ...still, lastSpecialActionCycle: { deploy_decoy: 0 } })),
      defaultConfig,
    ).state;
    expect(cooling.units.find((u) => u.id === 'h')).toMatchObject({
      lastSpecialActionCycle: { deploy_decoy: 0, fire_missile: 1 },
      missiles: 3,
    });
    expect(cooling.decoys).toEqual([]);
    const dry = reactToFriendActivation(
      withContact(mission({ ...still, decoys: { missile: 0, torpedo: 0 } })),
      defaultConfig,
    ).state;
    expect(dry.units.find((u) => u.id === 'h')?.lastSpecialActionCycle).toEqual({
      fire_missile: 1,
    });
  });

  it('tire sans projectile adverse en vue : jamais de leurre préventif', () => {
    const { state } = reactToFriendActivation(withContact(mission(still, [])), defaultConfig);
    expect(state.units.find((u) => u.id === 'h')?.lastSpecialActionCycle).toEqual({
      fire_missile: 1,
    });
    expect(state.decoys).toEqual([]);
  });
});
