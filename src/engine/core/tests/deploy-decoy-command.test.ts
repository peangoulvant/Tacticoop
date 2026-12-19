import { describe, expect, it } from 'vitest';
import {
  aProjectile,
  makeUnit,
  missionOf,
  openSea,
  rowRoute,
} from '../../combat/tests/combat-fixture.model';
import { defaultConfig } from '../../config/game.config';
import { cooldownRemaining } from '../../units/special-action.service';
import type { Unit } from '../../units/unit.model';
import { executeCommand } from '../execute-command.service';
import type { CommandResult, GameCommand, MissionState } from '../game.types';

/*
 * « Déployer un leurre » (AB-60) : une action spéciale du créneau Tactique (défense) qui pose un
 * leurre du type choisi sur un hexagone d'eau à portée de déploiement. Elle consomme un leurre du
 * stock, lance un délai de récupération d'un cycle et n'exige aucun composant. Un refus ne consomme rien.
 */

/** Mission en mer ouverte : la FREMM alliée `a` (3 leurres de chaque type) en (3, 4), et un navire hostile. */
function mission(cycle = 1, patch: Partial<Unit> = {}): MissionState {
  const fremm = makeUnit('a', 'friend', 'fremm', { col: 3, row: 4 });
  return missionOf({
    map: openSea(16, 9),
    cycle,
    units: [
      { ...fremm, decoys: { missile: 3, torpedo: 3 }, ...patch },
      makeUnit('hostile-1', 'hostile', 'frigate_da', { col: 12, row: 4 }),
    ],
  });
}

const deploy: GameCommand = {
  type: 'DEPLOY_DECOY',
  unitId: 'a',
  weapon: 'missile',
  hex: { col: 5, row: 4 },
};

function run(state: MissionState, command: GameCommand): CommandResult {
  return executeCommand(state, command, defaultConfig);
}

function accepted(state: MissionState, command: GameCommand) {
  const result = run(state, command);
  if (!result.ok || result.state.status !== 'in_progress') throw new Error('commande refusée');
  return { state: result.state, events: result.events };
}

function refusalCode(state: MissionState, command: GameCommand): string {
  const result = run(state, command);
  if (result.ok) throw new Error('commande acceptée');
  return result.error.code;
}

function unitOf(state: MissionState, id = 'a'): Unit {
  return state.units.find((u) => u.id === id)!;
}

describe('déploiement accepté', () => {
  it('pose un leurre du type choisi, consomme un leurre de ce type seulement', () => {
    const { state } = accepted(mission(), deploy);
    expect(state.decoys).toEqual([
      {
        id: 'L-F001',
        ownerId: 'a',
        side: 'friend',
        weapon: 'missile',
        shipClass: 'fremm',
        position: { col: 5, row: 4 },
        lastCycle: 3,
        testedProjectileIds: [],
      },
    ]);
    expect(unitOf(state).decoys).toEqual({ missile: 2, torpedo: 3 });
  });

  it('consomme le créneau tactique, engage l’activation et lance la récupération d’un cycle', () => {
    const { state } = accepted(mission(), deploy);
    expect(unitOf(state)).toMatchObject({
      activation: 'in_progress',
      lastSpecialActionCycle: { deploy_decoy: 1 },
    });
    expect(cooldownRemaining(unitOf(state), 'deploy_decoy', 2, defaultConfig)).toBe(1);
    expect(cooldownRemaining(unitOf(state), 'deploy_decoy', 3, defaultConfig)).toBe(0);
  });

  it('annonce le déploiement d’une unité alliée au journal, jamais celui d’une unité hostile', () => {
    const { events } = accepted(mission(), deploy);
    expect(events).toEqual([
      {
        type: 'DECOY_DEPLOYED',
        cycle: 1,
        unitId: 'a',
        shipClass: 'fremm',
        weapon: 'missile',
        decoyId: 'L-F001',
        hex: { col: 5, row: 4 },
      },
    ]);
  });

  it('n’exige aucun composant : capteurs, armements et arbre hors service ne bloquent pas', () => {
    const down = mission(1, {
      disabledComponents: ['sensors', 'weapon-system', 'propeller-shaft', 'hull'],
    });
    expect(accepted(down, deploy).state.decoys).toHaveLength(1);
  });

  it('accepte un hexagone occupé par un navire, sans le révéler, et partage son hexagone', () => {
    const crowded = mission();
    const occupied = { ...deploy, hex: { col: 3, row: 5 } };
    const withNeighbour: MissionState = {
      ...crowded,
      units: [...crowded.units, makeUnit('b', 'friend', 'frigate_da', { col: 3, row: 5 })],
    };
    expect(accepted(withNeighbour, occupied).state.decoys[0]?.position).toEqual({ col: 3, row: 5 });
  });

  it('laisse le déplacement et le balayage possibles : seul le créneau tactique est pris', () => {
    const { state } = accepted(mission(), deploy);
    const moved = accepted(state, {
      type: 'CHANGE_DESTINATION',
      unitId: 'a',
      destination: { col: 3, row: 3 },
    });
    expect(accepted(moved.state, { type: 'SWEEP', unitId: 'a' }).state.decoys).toHaveLength(1);
  });

  it('fait progresser les projectiles en vol, comme toute action exécutée (AB-58)', () => {
    const flying = {
      ...mission(),
      projectiles: [
        aProjectile({
          side: 'hostile',
          position: { col: 12, row: 7 },
          aimedHex: { col: 4, row: 7 },
          route: rowRoute(7, 12, 4),
        }),
      ],
    };
    expect(accepted(flying, deploy).state.projectiles[0]?.position).toEqual({ col: 10, row: 7 });
  });
});

describe('créneau et récupération', () => {
  it('refuse un second déploiement dans la même activation', () => {
    const { state } = accepted(mission(), deploy);
    expect(refusalCode(state, { ...deploy, weapon: 'torpedo' })).toBe('SPECIAL_ACTION_USED');
  });

  it.each([
    ['un tir de missile', { type: 'FIRE', unitId: 'a', weapon: 'missile' }],
    ['une réparation', { type: 'REPAIR', unitId: 'a', component: 'hull' }],
  ])('s’exclut avec %s, du même créneau tactique', (_label, other) => {
    const first = accepted(mission(1, { disabledComponents: ['hull'] }), deploy);
    expect(refusalCode(first.state, other as GameCommand)).toBe('SPECIAL_ACTION_USED');
  });

  it('exige un cycle de récupération commun aux deux types : refusé au cycle N+1, permis à N+2', () => {
    const { state } = accepted(mission(), deploy);
    const next: MissionState = {
      ...state,
      cycle: 2,
      units: state.units.map((u) => ({
        ...u,
        activation: u.side === 'friend' ? 'available' : u.activation,
      })),
    };
    expect(refusalCode(next, { ...deploy, weapon: 'torpedo' })).toBe('ON_COOLDOWN');
    expect(
      accepted({ ...next, cycle: 3 }, { ...deploy, weapon: 'torpedo' }).state.decoys,
    ).toHaveLength(2);
  });
});

describe('refus sans consommation', () => {
  it('refuse sans stock du type choisi, même avec du stock de l’autre type', () => {
    const dry = mission(1, { decoys: { missile: 0, torpedo: 3 } });
    expect(refusalCode(dry, deploy)).toBe('NO_DECOY');
    expect(accepted(dry, { ...deploy, weapon: 'torpedo' }).state.decoys).toHaveLength(1);
  });

  it.each([
    ['son propre hexagone', { col: 3, row: 4 }],
    ['un hexagone trop loin', { col: 6, row: 4 }],
    ['un hexagone hors de la carte', { col: 99, row: 4 }],
  ])('refuse %s', (_label, hex) => {
    expect(refusalCode(mission(), { ...deploy, hex })).toBe('DECOY_HEX_REFUSED');
  });

  it('refuse un hexagone de terre', () => {
    const land = mission();
    const map = {
      ...land.map,
      terrain: land.map.terrain.map((t, i) => (i === 4 * 16 + 5 ? 'mountain' : t)),
    };
    expect(refusalCode({ ...land, map }, deploy)).toBe('DECOY_HEX_REFUSED');
  });

  it('ne consomme rien : ni stock, ni créneau, ni leurre posé', () => {
    const before = mission();
    const result = run(before, { ...deploy, hex: { col: 9, row: 4 } });
    expect(result.ok).toBe(false);
    expect(before.decoys).toEqual([]);
    expect(unitOf(before).decoys).toEqual({ missile: 3, torpedo: 3 });
    expect(unitOf(before).lastSpecialActionCycle).toEqual({});
  });

  it('refuse une unité hostile ou le porte-avions, comme toute commande d’unité', () => {
    expect(refusalCode(mission(), { ...deploy, unitId: 'hostile-1' })).toBe('UNIT_NOT_FOUND');
  });
});
