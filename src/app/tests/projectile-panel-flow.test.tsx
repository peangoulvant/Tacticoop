// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as engine from '../../engine';
import { useActionResultStore } from '../../store/action-result.store';
import { useDecoyDraftStore } from '../../store/decoy-draft.store';
import { useFireDraftStore } from '../../store/fire-draft.store';
import { useGameStore } from '../../store/game.store';
import { useMoveDraftStore } from '../../store/move-draft.store';
import { useRepairDraftStore } from '../../store/repair-draft.store';
import { useSelectionStore } from '../../store/selection.store';
import { useSweepDraftStore } from '../../store/sweep-draft.store';
import { App } from '../App';

/*
 * Fiche d'un projectile et navigation entre les éléments d'une case (AB-63) : le navire reste
 * l'élément choisi en premier, les flèches parcourent ensuite les projectiles puis les leurres. La
 * fiche ne montre que la projection du joueur (AB-49). La partie est fabriquée par le moteur puis
 * repositionnée sur une mer ouverte.
 */

const FRIGATE = 'F001';
const FRIGATE_AT = { col: 5, row: 5 };

function mission(
  projectiles: engine.Projectile[],
  decoys: engine.Decoy[] = [],
): engine.MissionState {
  let state: engine.GameState = { status: 'preparation', setup: engine.initialSetup() };
  for (const command of [
    { type: 'SELECT_MISSION', mission: 'naval_combat' },
    { type: 'ADD_SHIP', shipClass: 'frigate_da' },
    { type: 'LAUNCH_MISSION', seed: 3 },
  ] as engine.GameCommand[]) {
    const result = engine.executeCommand(state, command, engine.defaultConfig);
    if (!result.ok) throw new Error(result.error.message);
    state = result.state;
  }
  if (state.status !== 'in_progress') throw new Error('mission non lancée');
  const farAway = { col: 18, row: 2 };
  return {
    ...state,
    map: { width: 20, height: 14, terrain: Array(20 * 14).fill('sea') },
    units: state.units.map((u) => ({
      ...u,
      position: u.side === 'hostile' ? farAway : FRIGATE_AT,
    })),
    projectiles,
    decoys,
  };
}

const friendMissile: engine.Projectile = {
  id: 'MSL-F001',
  launchNumber: 1,
  weapon: 'missile',
  side: 'friend',
  launcherId: FRIGATE,
  launchCycle: 1,
  position: FRIGATE_AT,
  aimedHex: { col: 7, row: 5 },
  targetId: null,
  onSuspectZone: true,
  route: [
    { col: 6, row: 5 },
    { col: 7, row: 5 },
  ],
  tracking: false,
  heading: null,
  autonomyLeft: null,
  detected: false,
};

const hostileMissile: engine.Projectile = {
  ...friendMissile,
  id: 'MSL-H001',
  launchNumber: 2,
  side: 'hostile',
  launcherId: 'H001',
  targetId: FRIGATE,
  onSuspectZone: false,
  detected: true,
};

const decoy: engine.Decoy = {
  id: 'L-F001',
  ownerId: FRIGATE,
  side: 'friend',
  weapon: 'missile',
  shipClass: 'frigate_da',
  position: FRIGATE_AT,
  lastCycle: 3,
  testedProjectileIds: [],
};

beforeEach(() => {
  useGameStore.getState().reset();
  useMoveDraftStore.getState().cancelDraft();
  useSweepDraftStore.getState().cancelDraft();
  useFireDraftStore.getState().cancelDraft();
  useRepairDraftStore.getState().cancelDraft();
  useDecoyDraftStore.getState().cancelDraft();
  useActionResultStore.getState().clear();
  useSelectionStore.getState().selectUnit(null);
  useSelectionStore.getState().selectHex(null);
});

async function startAndSelect(state: engine.MissionState) {
  const user = userEvent.setup();
  act(() =>
    useGameStore
      .getState()
      .restore(state, [{ type: 'MISSION_LAUNCHED', mission: 'naval_combat', cycle: 1 }]),
  );
  render(<App />);
  await user.click(screen.getByRole('button', { name: /Frégate DA/ }));
  return user;
}

describe('fiche d’un projectile (AB-63)', () => {
  it('parcourt le navire, les projectiles puis les leurres de la case avec les flèches, le navire en premier', async () => {
    const user = await startAndSelect(mission([friendMissile, hostileMissile], [decoy]));
    expect(screen.getByRole('heading', { name: 'F001 · Frégate DA' })).toBeInTheDocument();
    const next = () => user.click(screen.getByRole('button', { name: 'Vue suivante' }));

    await next();
    expect(screen.getByRole('heading', { name: 'Missile MSL-F001' })).toBeInTheDocument();
    expect(screen.getByLabelText('Camp')).toHaveTextContent('Allié');
    expect(screen.getByLabelText('Statut')).toHaveTextContent('En route vers sa cible');
    expect(screen.getByLabelText('Position')).toHaveTextContent('(5, 5)');
    expect(screen.getByLabelText('Tracé restant')).toHaveTextContent('2 hexagones');
    expect(screen.getByRole('button', { name: 'Terminer l’activation' })).toBeDisabled();

    await next();
    expect(screen.getByRole('heading', { name: 'Missile MSL-H001' })).toBeInTheDocument();
    expect(screen.getByLabelText('Camp')).toHaveTextContent('Hostile');
    expect(screen.getByLabelText('Statut')).toHaveTextContent('Cible inconnue');
    expect(screen.getByLabelText('Tracé restant')).toHaveTextContent('Inconnu');

    await next();
    expect(screen.getByRole('heading', { name: 'Leurre antimissile L-F001' })).toBeInTheDocument();

    await next();
    expect(screen.getByRole('heading', { name: 'F001 · Frégate DA' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Terminer l’activation' })).toBeEnabled();
  });

  it('ne montre d’un projectile hostile ni son tireur, ni sa cible, ni son tracé', async () => {
    const user = await startAndSelect(mission([hostileMissile]));
    await user.click(screen.getByRole('button', { name: 'Vue suivante' }));
    const panel = screen
      .getByRole('heading', { name: 'Missile MSL-H001' })
      .closest('div')!.parentElement!;
    // Le tireur (H001) n'est que dans l'identifiant du projectile lui-même : « MSL-H001 ».
    expect(panel.textContent!.replace('MSL-H001', '')).not.toMatch(/H001|F001|tireur|lanceur/i);
    expect(screen.getByLabelText('Tracé restant')).toHaveTextContent('Inconnu');
  });

  it('n’affiche pas un projectile hostile resté hors de portée d’identification', async () => {
    const far = { ...hostileMissile, position: { col: 15, row: 12 }, detected: false };
    await startAndSelect(mission([far]));
    expect(screen.getByRole('button', { name: 'Vue suivante' })).toBeDisabled();
    expect(screen.queryByText(/MSL-H001/)).not.toBeInTheDocument();
  });
});

/**
 * Case partagée, avec le vrai clic de la carte. jsdom ne mesure aucune taille et n'a ni
 * `elementFromPoint` ni capture du pointeur : sans eux, la carte n'affiche aucune case. Le test
 * leur donne une taille, et désigne la case cliquée.
 */
describe('clic sur une case qui contient plusieurs éléments (AB-63)', () => {
  const originals = {
    elementFromPoint: document.elementFromPoint,
    setPointerCapture: Element.prototype.setPointerCapture,
  };

  beforeEach(() => {
    for (const side of ['clientWidth', 'clientHeight'] as const) {
      Object.defineProperty(HTMLElement.prototype, side, { configurable: true, value: 600 });
    }
    Element.prototype.setPointerCapture = () => undefined;
  });

  afterEach(() => {
    for (const side of ['clientWidth', 'clientHeight'] as const) {
      Reflect.deleteProperty(HTMLElement.prototype, side);
    }
    document.elementFromPoint = originals.elementFromPoint;
    Element.prototype.setPointerCapture = originals.setPointerCapture;
  });

  /** Clic sur la case (col, row) de la carte : appui puis relâchement sans glisser. */
  function clickCell(col: number, row: number) {
    const cell = document.querySelector(`[data-col="${col}"][data-row="${row}"]`)!;
    document.elementFromPoint = () => cell;
    const map = cell.closest('svg')!;
    fireEvent.pointerDown(map, { button: 0, clientX: 1, clientY: 1 });
    fireEvent.pointerUp(map, { button: 0, clientX: 1, clientY: 1 });
  }

  const title = () => screen.getByRole('heading', { level: 2 }).textContent;

  function start() {
    act(() =>
      useGameStore
        .getState()
        .restore(mission([friendMissile, hostileMissile], [decoy]), [
          { type: 'MISSION_LAUNCHED', mission: 'naval_combat', cycle: 1 },
        ]),
    );
    render(<App />);
  }

  it('choisit d’abord le navire, puis chaque clic suivant passe à l’élément suivant de la case', () => {
    start();
    clickCell(FRIGATE_AT.col, FRIGATE_AT.row);
    expect(title()).toBe('F001 · Frégate DA');
    clickCell(FRIGATE_AT.col, FRIGATE_AT.row);
    expect(title()).toBe('Missile MSL-F001');
    clickCell(FRIGATE_AT.col, FRIGATE_AT.row);
    expect(title()).toBe('Missile MSL-H001');
    clickCell(FRIGATE_AT.col, FRIGATE_AT.row);
    expect(title()).toBe('Leurre antimissile L-F001');
    clickCell(FRIGATE_AT.col, FRIGATE_AT.row);
    expect(title()).toBe('F001 · Frégate DA');
  });

  it('ouvre la fiche d’un projectile hostile connu, seul sur sa case, sans rien révéler', () => {
    const alone = { ...hostileMissile, position: { col: 8, row: 5 } };
    act(() =>
      useGameStore
        .getState()
        .restore(mission([alone]), [
          { type: 'MISSION_LAUNCHED', mission: 'naval_combat', cycle: 1 },
        ]),
    );
    render(<App />);
    clickCell(8, 5);
    expect(title()).toBe('Missile MSL-H001');
    expect(screen.getByLabelText('Camp')).toHaveTextContent('Hostile');
    expect(screen.getByLabelText('Statut')).toHaveTextContent('Cible inconnue');
    expect(screen.getByLabelText('Tracé restant')).toHaveTextContent('Inconnu');
    // Ni le tireur, ni la cible visée, ni un tracé sur la carte.
    expect(screen.queryByTestId('projectile-route-MSL-H001')).not.toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2 }).closest('div')!.parentElement!.textContent,
    ).not.toMatch(/F001|tireur|lanceur/);
  });

  it('ne propose aucune fiche pour un projectile hostile resté inconnu du joueur', () => {
    const unknown = { ...hostileMissile, position: { col: 15, row: 12 }, detected: false };
    act(() =>
      useGameStore
        .getState()
        .restore(mission([unknown]), [
          { type: 'MISSION_LAUNCHED', mission: 'naval_combat', cycle: 1 },
        ]),
    );
    render(<App />);
    clickCell(15, 12);
    expect(screen.queryByText(/MSL-H001/)).not.toBeInTheDocument();
  });

  it('parcourt la case avec les flèches dans les deux sens à partir du navire', async () => {
    const user = userEvent.setup();
    start();
    clickCell(FRIGATE_AT.col, FRIGATE_AT.row);
    const click = (name: string) => user.click(screen.getByRole('button', { name }));
    const forward = ['Missile MSL-F001', 'Missile MSL-H001', 'Leurre antimissile L-F001'];

    for (const expected of [...forward, 'F001 · Frégate DA']) {
      await click('Vue suivante');
      expect(title()).toBe(expected);
    }
    for (const expected of [...forward.reverse(), 'F001 · Frégate DA']) {
      await click('Vue précédente');
      expect(title()).toBe(expected);
    }
  });
});
