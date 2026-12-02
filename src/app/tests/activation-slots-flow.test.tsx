// @vitest-environment jsdom
import { act, render, screen, within } from '@testing-library/react';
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
 * Catégories d'actions de la fiche d'unité (AB-58) : trois groupes (Mobilité, Détection, Tactique
 * avec attaque et défense), mention « Fait » quand le créneau est pris, exclusion de l'attaque et de
 * la défense, indépendance du balayage. La partie est fabriquée par le moteur puis repositionnée sur
 * une mer ouverte : le résultat ne dépend ni du relief ni du hasard.
 */

function launched(): engine.MissionState {
  let state: engine.GameState = { status: 'preparation', setup: engine.initialSetup() };
  const commands: engine.GameCommand[] = [
    { type: 'SELECT_MISSION', mission: 'naval_combat' },
    { type: 'ADD_SHIP', shipClass: 'frigate_da' },
    { type: 'ADD_SHIP', shipClass: 'submarine' },
    { type: 'LAUNCH_MISSION', seed: 3 },
  ];
  for (const command of commands) {
    const result = engine.executeCommand(state, command, engine.defaultConfig);
    if (!result.ok) throw new Error(result.error.message);
    state = result.state;
  }
  if (state.status !== 'in_progress') throw new Error('mission non lancée');
  return state;
}

/** Mission sur mer ouverte (unités replacées dans la carte) ; la frégate DA a ces composants hors service. */
function mission(down: engine.ComponentKind[]): engine.MissionState {
  const base = launched();
  const placed: Record<string, engine.Hex> = {
    'friend-frigate_da-1': { col: 5, row: 5 },
    'friend-submarine-1': { col: 5, row: 8 },
  };
  return {
    ...base,
    map: { width: 20, height: 14, terrain: Array(20 * 14).fill('sea') },
    units: base.units.map((u) => ({
      ...u,
      position: placed[u.id] ?? u.position,
      ...(u.id === 'friend-frigate_da-1' && { disabledComponents: down }),
    })),
  };
}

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

function group(name: string): HTMLElement {
  return screen.getByRole('group', { name });
}

async function repairHull(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Réparer' }));
  await user.click(screen.getByRole('button', { name: 'Confirmer' }));
}

describe('catégories d’actions de la fiche (AB-58)', () => {
  it('range les commandes en trois groupes, avec attaque et défense dans le groupe Tactique', async () => {
    await startAndSelect(mission(['hull']));
    for (const name of ['Mobilité', 'Détection', 'Tactique', 'Attaque', 'Défense']) {
      expect(group(name)).toBeInTheDocument();
    }
    expect(within(group('Mobilité')).getByRole('button', { name: 'Déplacement' })).toBeEnabled();
    expect(within(group('Détection')).getByRole('button', { name: 'Balayage' })).toBeEnabled();
    const attack = within(group('Attaque'));
    expect(attack.getByRole('button', { name: 'Tirer un missile' })).toBeInTheDocument();
    expect(attack.getByRole('button', { name: 'Tirer une torpille' })).toBeInTheDocument();
    expect(within(group('Défense')).getByRole('button', { name: 'Réparer' })).toBeInTheDocument();
    expect(screen.getByText('Choisir 1 mode par activation')).toBeInTheDocument();
  });

  it('garde visible et désactivé l’hélicoptère (attaque), et actif le leurre (défense, AB-60)', async () => {
    await startAndSelect(mission([]));
    expect(
      within(group('Attaque')).getByRole('button', { name: 'Lancer hélicoptère' }),
    ).toBeDisabled();
    expect(within(group('Défense')).getByRole('button', { name: 'Déployer leurre' })).toBeEnabled();
  });

  it('ne montre aucune coche « Fait » avant la première action', async () => {
    await startAndSelect(mission(['hull']));
    expect(screen.queryAllByRole('img', { name: 'Fait' })).toHaveLength(0);
  });

  it('après une réparation : le groupe Tactique est « Fait », les tirs sont désactivés, le balayage reste possible', async () => {
    const user = await startAndSelect(mission(['hull']));
    await repairHull(user);
    expect(within(group('Tactique')).getByRole('img', { name: 'Fait' })).toBeInTheDocument();
    expect(within(group('Détection')).queryByRole('img', { name: 'Fait' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tirer un missile' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Tirer une torpille' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Réparer' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Balayage' })).toBeEnabled();
  });

  it('un tir désactivé après une réparation en dit la raison : une seule action Tactique', async () => {
    const user = await startAndSelect(mission(['hull']));
    await repairHull(user);
    expect(screen.getByRole('button', { name: 'Tirer un missile' })).toHaveAttribute(
      'title',
      expect.stringMatching(/Une seule action Tactique par activation/),
    );
  });

  it('réparation puis balayage dans la même activation : chaque groupe est « Fait »', async () => {
    const user = await startAndSelect(mission(['hull']));
    await repairHull(user);
    await user.click(screen.getByRole('button', { name: 'Balayage' }));
    await user.click(screen.getByRole('button', { name: 'Confirmer' }));
    expect(within(group('Détection')).getByRole('img', { name: 'Fait' })).toBeInTheDocument();
    expect(within(group('Tactique')).getByRole('img', { name: 'Fait' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Balayage' })).toBeDisabled();
    expect(
      screen.getByText(/Le balayage a déjà été fait pendant cette activation/),
    ).toBeInTheDocument();
  });

  it('un déplacement rend le groupe Mobilité « Fait », sans prendre les autres créneaux', async () => {
    const state = mission(['hull']);
    const user = await startAndSelect(state);
    const unit = state.units.find((u) => u.id === 'friend-frigate_da-1')!;
    const [destination] = engine.reachableHexes(
      engine.observeFriend(state),
      unit,
      engine.defaultConfig,
    );
    act(() => {
      useGameStore
        .getState()
        .dispatch({ type: 'MOVE_UNIT', unitId: unit.id, destination: destination! });
    });
    expect(within(group('Mobilité')).getByRole('img', { name: 'Fait' })).toBeInTheDocument();
    expect(within(group('Tactique')).queryByRole('img', { name: 'Fait' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Réparer' })).toBeEnabled();
    await user.click(screen.getByRole('button', { name: 'Réparer' }));
    expect(screen.getByText(/réparation, choisissez le composant/)).toBeInTheDocument();
  });

  it('une unité détruite en cours d’activation : la fiche se vide sans erreur', async () => {
    const state = mission(['hull']);
    await startAndSelect(state);
    expect(screen.getByRole('group', { name: 'Tactique' })).toBeInTheDocument();
    act(() =>
      useGameStore
        .getState()
        .restore({ ...state, units: state.units.filter((u) => u.id !== 'friend-frigate_da-1') }, [
          { type: 'MISSION_LAUNCHED', mission: 'naval_combat', cycle: 1 },
        ]),
    );
    expect(screen.getByText(/Sélectionnez une unité sur la carte/)).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Tactique' })).not.toBeInTheDocument();
  });

  it('met en évidence le mode retenu : Défense après une réparation, l’autre mode estompé', async () => {
    const user = await startAndSelect(mission(['hull']));
    expect(group('Attaque')).not.toHaveAttribute('aria-current');
    expect(group('Défense')).not.toHaveAttribute('aria-current');
    await repairHull(user);
    expect(group('Défense')).toHaveAttribute('aria-current', 'true');
    expect(group('Attaque')).not.toHaveAttribute('aria-current');
  });

  it('met en évidence le mode en préparation : Attaque dès l’ouverture d’un brouillon de tir', async () => {
    const user = await startAndSelect(mission(['hull']));
    await user.click(screen.getByRole('button', { name: 'Tirer un missile' }));
    expect(group('Attaque')).toHaveAttribute('aria-current', 'true');
    await user.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(group('Attaque')).not.toHaveAttribute('aria-current');
  });
});
