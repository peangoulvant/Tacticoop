// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as engine from '../../engine';
import { useActionResultStore } from '../../store/action-result.store';
import { useFireDraftStore } from '../../store/fire-draft.store';
import { useGameStore } from '../../store/game.store';
import { useMoveDraftStore } from '../../store/move-draft.store';
import { useRepairDraftStore } from '../../store/repair-draft.store';
import { useSelectionStore } from '../../store/selection.store';
import { useSweepDraftStore } from '../../store/sweep-draft.store';
import { App } from '../App';

/*
 * Parcours de la réparation (AB-54) : bouton, brouillon, choix du composant, confirmation, retour,
 * journal, récupération, refus sans consommation. La partie est fabriquée par le moteur puis
 * repositionnée sur une mer ouverte : le résultat ne dépend ni du relief ni du hasard.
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

/** Mission sur mer ouverte ; la frégate DA a ces composants hors service. */
function mission(down: engine.ComponentKind[]): engine.MissionState {
  const base = launched();
  return {
    ...base,
    map: { width: 20, height: 14, terrain: Array(20 * 14).fill('sea') },
    units: base.units.map((u) =>
      u.id === 'friend-frigate_da-1' ? { ...u, disabledComponents: down } : u,
    ),
  };
}

beforeEach(() => {
  useGameStore.getState().reset();
  useMoveDraftStore.getState().cancelDraft();
  useSweepDraftStore.getState().cancelDraft();
  useFireDraftStore.getState().cancelDraft();
  useRepairDraftStore.getState().cancelDraft();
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

describe('réparation d’un composant', () => {
  it('prépare, choisit le composant, confirme : retour, journal, fiche et action consommée', async () => {
    const user = await startAndSelect(mission(['sensors', 'hull']));
    await user.click(screen.getByRole('button', { name: 'Réparer' }));
    expect(screen.getByText(/réparation, choisissez le composant/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Confirmer' })).toBeDisabled();

    await user.selectOptions(screen.getByLabelText('Composant'), 'hull');
    await user.click(screen.getByRole('button', { name: 'Confirmer' }));

    expect(screen.getByText('Structure du navire : de nouveau en service')).toBeInTheDocument();
    expect(
      screen.getByText('Frégate DA : structure du navire de nouveau en service'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/réparation, choisissez le composant/)).not.toBeInTheDocument();
    // La fiche et la carte montrent la coque en service, les capteurs encore hors service.
    expect(screen.getAllByLabelText('Structure du navire en service').length).toBeGreaterThan(0);
    expect(screen.getAllByLabelText('Capteurs de détections hors service')).toHaveLength(2);
    // Une action spéciale par activation : « Réparer » est désactivé.
    expect(screen.getByRole('button', { name: 'Réparer' })).toBeDisabled();
  });

  it('retient d’office l’unique composant hors service', async () => {
    const user = await startAndSelect(mission(['weapon-system']));
    await user.click(screen.getByRole('button', { name: 'Réparer' }));
    expect(screen.getByLabelText('Composant')).toHaveValue('weapon-system');
    await user.click(screen.getByRole('button', { name: 'Confirmer' }));
    expect(
      screen.getByText('Frégate DA : système d’armements de nouveau en service'),
    ).toBeInTheDocument();
  });

  it('annule sans rien consommer', async () => {
    const user = await startAndSelect(mission(['sensors']));
    await user.click(screen.getByRole('button', { name: 'Réparer' }));
    await user.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(screen.queryByText(/réparation, choisissez le composant/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Réparer' })).toBeEnabled();
    expect(screen.queryByText(/de nouveau en service/)).not.toBeInTheDocument();
  });

  it('est désactivé, avec son motif, quand aucun composant n’est hors service', async () => {
    await startAndSelect(mission([]));
    const button = screen.getByRole('button', { name: 'Réparer' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute(
      'title',
      expect.stringMatching(/Aucun composant .* hors service/),
    );
  });

  it('passe en récupération le cycle suivant, avec le cycle de retour', async () => {
    const user = await startAndSelect(mission(['sensors', 'hull']));
    await user.click(screen.getByRole('button', { name: 'Réparer' }));
    await user.selectOptions(screen.getByLabelText('Composant'), 'hull');
    await user.click(screen.getByRole('button', { name: 'Confirmer' }));
    await user.click(screen.getByRole('button', { name: 'Terminer l’activation' }));
    // Le cycle se clôt quand les deux unités sont activées : on termine la fin de cycle.
    await user.click(screen.getByRole('button', { name: /Sous-marin/ }));
    await user.click(screen.getByRole('button', { name: 'Terminer l’activation' }));
    await user.click(screen.getByRole('button', { name: /Frégate DA/ }));

    const button = screen.getByRole('button', { name: 'Réparer' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute(
      'title',
      expect.stringMatching(/de nouveau possible au cycle 3/),
    );
  });
});
