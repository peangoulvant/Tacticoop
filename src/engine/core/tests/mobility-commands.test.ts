import { defaultConfig, type ShipClass } from '../../config/game.config';
import type { Hex } from '../../map/hex.service';
import { initialSetup } from '../../missions/setup.service';
import { createUnit, mobilityStatus, type Side, type Unit } from '../../units/unit.model';
import { executeCommand } from '../execute-command.service';
import type { CommandResult, GameCommand, MissionState } from '../game.types';
import { initialIdCounters } from '../entity-id.service';

function make(id: string, side: Side, shipClass: ShipClass, position: Hex): Unit {
  return createUnit(id, side, shipClass, position, defaultConfig, {
    ammoFactor: 1,
    movementCap: null,
  });
}

/** FREMM alliée en (1,4) (mouvement 3), frégate alliée en (1,7), un hostile caché en `hostileAt`. */
function mission(hostileAt: Hex = { col: 8, row: 8 }): MissionState {
  return {
    status: 'in_progress',
    setup: initialSetup(),
    map: { width: 9, height: 9, terrain: Array(81).fill('sea') },
    start: { col: 0, row: 4 },
    goal: null,
    cycle: 1,
    carrierNavigation: null,
    outcome: null,
    outcomeCause: null,
    friendContacts: [],
    nextContactNumber: 1,
    hostileContacts: [],
    nextHostileContactNumber: 1,
    projectiles: [],
    decoys: [],
    nextLaunchNumber: 1,
    idCounters: initialIdCounters(),
    losses: [],
    rngState: 1,
    units: [
      make('carrier', 'friend', 'carrier', { col: 0, row: 0 }),
      make('a', 'friend', 'fremm', { col: 1, row: 4 }),
      make('b', 'friend', 'frigate_da', { col: 1, row: 7 }),
      make('H001', 'hostile', 'frigate_da', hostileAt),
    ],
  };
}

const far = { col: 7, row: 4 };

function run(state: MissionState, command: GameCommand): CommandResult {
  return executeCommand(state, command, defaultConfig);
}

function accepted(state: MissionState, command: GameCommand) {
  const result = run(state, command);
  if (!result.ok || result.state.status !== 'in_progress')
    throw new Error(`commande refusée : ${JSON.stringify(!result.ok && result.error)}`);
  return { state: result.state, events: result.events };
}

function unitA(state: MissionState): Unit {
  return state.units.find((u) => u.id === 'a')!;
}

/** Termine le cycle (activation comprise) pour que la mobilité de l'unité soit de nouveau possible. */
function nextCycle(state: MissionState): MissionState {
  return accepted(state, { type: 'END_CYCLE_EARLY' }).state;
}

describe('CHANGE_DESTINATION (AB-65)', () => {
  it('avance de la capacité de mouvement et conserve la destination', () => {
    const { state, events } = accepted(mission(), {
      type: 'CHANGE_DESTINATION',
      unitId: 'a',
      destination: far,
    });
    expect(unitA(state)).toMatchObject({
      position: { col: 4, row: 4 },
      destination: far,
      destinationUpdatedCycle: 1,
      hasMoved: true,
      activation: 'in_progress',
    });
    expect(events).toEqual([
      expect.objectContaining({
        type: 'UNIT_MOVED',
        order: 'change_destination',
        destination: far,
        to: { col: 4, row: 4 },
      }),
    ]);
    expect(mobilityStatus(unitA(state), 1)).toBe('destination_updated');
  });

  it('arrive à la destination : l’unité est immobilisée, sans événement de plus', () => {
    const near = { col: 3, row: 4 };
    const { state, events } = accepted(mission(), {
      type: 'CHANGE_DESTINATION',
      unitId: 'a',
      destination: near,
    });
    expect(unitA(state).destination).toBeNull();
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ type: 'UNIT_MOVED', to: near, destination: near });
  });

  it('refuse sans rien consommer et conserve la destination précédente', () => {
    const start = accepted(mission(), {
      type: 'CHANGE_DESTINATION',
      unitId: 'a',
      destination: far,
    });
    const next = nextCycle(start.state);
    const refused = run(next, {
      type: 'CHANGE_DESTINATION',
      unitId: 'a',
      destination: unitA(next).position,
    });
    expect(refused).toMatchObject({ ok: false, error: { moveRefusal: 'SAME_HEX' } });
    expect(unitA(next)).toMatchObject({ destination: far, hasMoved: false });
  });

  it('refuse un second déplacement dans la même activation', () => {
    const { state } = accepted(mission(), {
      type: 'CHANGE_DESTINATION',
      unitId: 'a',
      destination: far,
    });
    expect(run(state, { type: 'PURSUE_DESTINATION', unitId: 'a' })).toMatchObject({
      ok: false,
      error: { code: 'ALREADY_MOVED' },
    });
  });
});

describe('PURSUE_DESTINATION (AB-65)', () => {
  it('poursuit la destination au cycle suivant, puis l’atteint', () => {
    let state = accepted(mission(), {
      type: 'CHANGE_DESTINATION',
      unitId: 'a',
      destination: far,
    }).state;
    state = nextCycle(state);
    expect(mobilityStatus(unitA(state), state.cycle)).toBe('pursuing');
    const result = accepted(state, { type: 'PURSUE_DESTINATION', unitId: 'a' });
    expect(unitA(result.state)).toMatchObject({ position: far, destination: null });
    expect(result.events).toEqual([
      expect.objectContaining({
        order: 'pursue',
        from: { col: 4, row: 4 },
        to: far,
        destination: far,
      }),
    ]);
  });

  it('est refusé sans destination, sans rien consommer', () => {
    const state = mission();
    expect(run(state, { type: 'PURSUE_DESTINATION', unitId: 'a' })).toMatchObject({
      ok: false,
      error: { code: 'NO_DESTINATION' },
    });
    expect(unitA(state)).toMatchObject({ hasMoved: false, activation: 'available' });
  });

  it('ne commande pas une unité hostile', () => {
    expect(run(mission(), { type: 'PURSUE_DESTINATION', unitId: 'H001' })).toMatchObject({
      ok: false,
      error: { code: 'UNIT_NOT_FOUND' },
    });
  });

  it('interrompue par un obstacle non détecté : destination conservée, mobilité consommée', () => {
    const hidden = { col: 3, row: 4 };
    const state = mission(hidden);
    const { state: after, events } = accepted(state, {
      type: 'CHANGE_DESTINATION',
      unitId: 'a',
      destination: far,
    });
    expect(unitA(after)).toMatchObject({ destination: far, hasMoved: true });
    expect(events[0]).toMatchObject({ type: 'UNIT_MOVED', interrupted: true });
    expect(JSON.stringify(events)).not.toContain('H001');
  });
});

describe('IMMOBILISE_UNIT (AB-65)', () => {
  it('supprime la destination sans déplacer l’unité et consomme la Mobilité', () => {
    const next = nextCycle(
      accepted(mission(), { type: 'CHANGE_DESTINATION', unitId: 'a', destination: far }).state,
    );
    const { state, events } = accepted(next, { type: 'IMMOBILISE_UNIT', unitId: 'a' });
    expect(unitA(state)).toMatchObject({
      position: unitA(next).position,
      destination: null,
      destinationUpdatedCycle: null,
      hasMoved: true,
    });
    expect(events).toEqual([expect.objectContaining({ type: 'UNIT_IMMOBILISED', unitId: 'a' })]);
    expect(mobilityStatus(unitA(state), state.cycle)).toBe('immobilised');
  });

  it('est refusé sans destination, sans rien consommer', () => {
    const state = mission();
    expect(run(state, { type: 'IMMOBILISE_UNIT', unitId: 'a' })).toMatchObject({
      ok: false,
      error: { code: 'NO_DESTINATION' },
    });
    expect(unitA(state).hasMoved).toBe(false);
  });
});
