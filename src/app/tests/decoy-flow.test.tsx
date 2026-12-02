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
 * Parcours du leurre (AB-60) : bouton, brouillon, choix du type, hexagone posé dans le store du
 * brouillon (ce que fait le clic sur la carte, que jsdom ne sait pas viser), confirmation, retour,
 * journal, stocks, récupération, refus sans consommation. Le dessin des leurres sur la carte se
 * teste à part (`decoy-overlay.test.tsx`) : jsdom ne mesure pas la carte. La partie est fabriquée par le
 * moteur puis repositionnée sur une mer ouverte : le résultat ne dépend ni du relief ni du hasard.
 */

const FRIGATE = 'friend-frigate_da-1';
const SUBMARINE = 'friend-submarine-1';
const FRIGATE_AT = { col: 5, row: 5 };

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

/** Une unité d'essai : le correctif de `patch` est appliqué à l'unité `id` seulement. */
type Patch = Record<string, Partial<engine.Unit>>;

/** Mission sur mer ouverte ; les ennemis loin des alliés ; `patch` modifie des unités alliées. */
function mission(patch: Patch = {}, extra: Partial<engine.MissionState> = {}): engine.MissionState {
  const base = launched();
  const placed: Record<string, engine.Hex> = {
    [FRIGATE]: FRIGATE_AT,
    [SUBMARINE]: { col: 5, row: 9 },
  };
  const farAway = [
    { col: 18, row: 2 },
    { col: 18, row: 7 },
    { col: 18, row: 11 },
  ];
  let hostileIndex = 0;
  return {
    ...base,
    map: { width: 20, height: 14, terrain: Array(20 * 14).fill('sea') },
    units: base.units.map((u) => ({
      ...u,
      position: u.side === 'hostile' ? farAway[hostileIndex++]! : (placed[u.id] ?? u.position),
      ...patch[u.id],
    })),
    ...extra,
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

async function startAndSelect(state: engine.MissionState, unitName = /Frégate DA/) {
  const user = userEvent.setup();
  act(() =>
    useGameStore
      .getState()
      .restore(state, [{ type: 'MISSION_LAUNCHED', mission: 'naval_combat', cycle: state.cycle }]),
  );
  render(<App />);
  await user.click(screen.getByRole('button', { name: unitName }));
  return user;
}

function chooseHex(hex: engine.Hex): void {
  act(() => useDecoyDraftStore.getState().chooseHex(hex));
}

describe('déploiement d’un leurre', () => {
  it('prépare, choisit le type puis l’hexagone, confirme : retour, journal, carte, stock, action consommée', async () => {
    const user = await startAndSelect(mission());
    await user.click(screen.getByRole('button', { name: 'Déployer leurre' }));
    expect(screen.getByText(/leurre, choisissez le type puis un hexagone/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Confirmer le leurre' })).toBeDisabled();

    await user.selectOptions(screen.getByLabelText('Type de leurre'), 'missile');
    chooseHex({ col: 7, row: 5 });
    expect(await screen.findByText('Hexagone (7, 5)')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Confirmer le leurre' }));

    expect(screen.getByText('Leurre antimissile déployé')).toBeInTheDocument();
    expect(screen.getByText('leurre antimissile déployé en (7, 5)')).toBeInTheDocument();
    expect(screen.queryByText(/leurre, choisissez le type/)).not.toBeInTheDocument();
    expect(screen.getAllByLabelText('Leurres antimissile 3').length).toBeGreaterThan(0);
    expect(screen.getAllByLabelText('Leurres antitorpille 1').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Déployer leurre' })).toBeDisabled();
  });

  it('retient d’office l’unique type en stock', async () => {
    const user = await startAndSelect(mission(), /Sous-marin/);
    await user.click(screen.getByRole('button', { name: 'Déployer leurre' }));
    expect(screen.getByLabelText('Type de leurre')).toHaveValue('torpedo');
    chooseHex({ col: 6, row: 9 });
    await user.click(await screen.findByRole('button', { name: 'Confirmer le leurre' }));
    expect(screen.getByText('Leurre antitorpille déployé')).toBeInTheDocument();
  });

  it('surligne les hexagones possibles et ignore un hexagone hors de portée', async () => {
    const user = await startAndSelect(mission());
    await user.click(screen.getByRole('button', { name: 'Déployer leurre' }));
    chooseHex({ col: 15, row: 5 });
    expect(screen.getByRole('button', { name: 'Confirmer le leurre' })).toBeDisabled();
    expect(screen.getByText('Choisissez un hexagone surligné sur la carte.')).toBeInTheDocument();
  });

  it('annule sans rien consommer', async () => {
    const user = await startAndSelect(mission());
    await user.click(screen.getByRole('button', { name: 'Déployer leurre' }));
    await user.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(screen.queryByText(/leurre, choisissez le type/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Déployer leurre' })).toBeEnabled();
    expect(screen.queryByText(/leurre antimissile déployé/)).not.toBeInTheDocument();
  });

  it('prend le créneau tactique : tir et réparation sont désactivés, le mode Défense est retenu', async () => {
    const user = await startAndSelect(mission());
    await user.click(screen.getByRole('button', { name: 'Déployer leurre' }));
    expect(screen.getByRole('group', { name: 'Défense' })).toHaveAttribute('aria-current', 'true');
    await user.selectOptions(screen.getByLabelText('Type de leurre'), 'missile');
    chooseHex({ col: 7, row: 5 });
    await user.click(await screen.findByRole('button', { name: 'Confirmer le leurre' }));
    expect(screen.getByRole('button', { name: 'Tirer un missile' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Réparer' })).toBeDisabled();
    expect(
      within(screen.getByRole('group', { name: 'Tactique' })).getByRole('img', { name: 'Fait' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Balayage' })).toBeEnabled();
  });
});

describe('indisponibilité du bouton', () => {
  it('annonce la récupération avec le cycle de retour : usage au cycle 1, de nouveau possible au cycle 3', async () => {
    const cooling = mission(
      { [FRIGATE]: { lastSpecialActionCycle: { deploy_decoy: 1 } } },
      { cycle: 2 },
    );
    await startAndSelect(cooling);
    const button = screen.getByRole('button', { name: 'Déployer leurre' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute(
      'title',
      expect.stringMatching(/de nouveau possible au cycle 3/),
    );
  });

  it('redevient possible au cycle N+2', async () => {
    await startAndSelect(
      mission({ [FRIGATE]: { lastSpecialActionCycle: { deploy_decoy: 1 } } }, { cycle: 3 }),
    );
    expect(screen.getByRole('button', { name: 'Déployer leurre' })).toBeEnabled();
  });

  it('est désactivé, avec son motif, quand il ne reste aucun leurre', async () => {
    await startAndSelect(mission({ [FRIGATE]: { decoys: { missile: 0, torpedo: 0 } } }));
    const button = screen.getByRole('button', { name: 'Déployer leurre' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('title', 'Plus aucun leurre en stock.');
  });
});

describe('stocks défensifs de la fiche', () => {
  it('affiche les trois stocks défensifs de la classe, un stock épuisé restant à 0', async () => {
    await startAndSelect(mission({ [FRIGATE]: { defenseAmmo: 0 } }));
    expect(screen.getAllByLabelText('Leurres antimissile 4').length).toBeGreaterThan(0);
    expect(screen.getAllByLabelText('Leurres antitorpille 1').length).toBeGreaterThan(0);
    expect(screen.getAllByLabelText('Défense automatique 0').length).toBeGreaterThan(0);
  });

  it('n’affiche pas les stocks qu’une classe n’embarque pas : le sous-marin n’a ni leurre antimissile ni défense', async () => {
    await startAndSelect(mission(), /Sous-marin/);
    expect(screen.getAllByLabelText('Leurres antitorpille 3').length).toBeGreaterThan(0);
    // La frégate DA, visible dans les forces alliées, porte les siens ; le sous-marin n'a que des torpilles.
    expect(screen.queryByLabelText('Leurres antimissile 0')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Défense automatique 0')).not.toBeInTheDocument();
  });
});

describe('fiche d’un leurre (AB-60)', () => {
  const owned = (patch: Partial<engine.Decoy> = {}): engine.Decoy => ({
    id: 'D-friend-frigate_da-1-1',
    ownerId: FRIGATE,
    side: 'friend',
    weapon: 'torpedo',
    shipClass: 'frigate_da',
    position: FRIGATE_AT,
    lastCycle: 3,
    testedProjectileIds: [],
    ...patch,
  });

  function select(decoyId: string): void {
    act(() => useSelectionStore.getState().selectDecoy(decoyId));
  }

  it('montre le titre, le statut et la source d’un leurre allié, « Terminer l’activation » désactivé', async () => {
    await startAndSelect(mission({}, { decoys: [owned()] }));
    select('D-friend-frigate_da-1-1');
    expect(screen.getByRole('heading', { name: 'Leurre antitorpille' })).toBeInTheDocument();
    expect(screen.getByLabelText('Statut')).toHaveTextContent('ACTIVE');
    expect(screen.getByLabelText('Source')).toHaveTextContent('Frégate DA');
    expect(screen.getByLabelText('Source')).toHaveAttribute('data-tone', 'friend');
    expect(screen.getByLabelText('Durée restante')).toHaveTextContent('3 cycles');
    expect(screen.getByRole('button', { name: 'Terminer l’activation' })).toBeDisabled();
  });

  it('dit « Inconnue » pour un leurre hostile dont le déployeur n’est pas identifié, le type s’il l’est', async () => {
    const hostile = owned({
      id: 'D-h-1',
      side: 'hostile',
      ownerId: 'hostile-x',
      position: { col: 7, row: 5 },
    });
    const state = mission({}, { decoys: [hostile] });
    await startAndSelect(state);
    select('D-h-1');
    expect(screen.getByLabelText('Source')).toHaveTextContent('Inconnue');
    // La source d'un leurre hostile est en rouge ; au dernier cycle il reste « 1 cycle ».
    expect(screen.getByLabelText('Source')).toHaveAttribute('data-tone', 'hostile');
    expect(screen.getByLabelText('Statut')).toHaveAttribute('data-tone', 'friend');
    act(() =>
      useGameStore.getState().restore(
        {
          ...state,
          friendContacts: [
            {
              kind: 'identified',
              id: 'C-1',
              cycle: 1,
              targetType: 'submarine',
              position: { col: 9, row: 9 },
              source: 'hostile-x',
            },
          ],
        },
        [{ type: 'MISSION_LAUNCHED', mission: 'naval_combat', cycle: 1 }],
      ),
    );
    expect(screen.getByLabelText('Source')).toHaveTextContent('Sous-marin hostile');
  });

  it('dit « 1 cycle » au dernier cycle du leurre, « 2 cycles » le cycle précédent', async () => {
    await startAndSelect(mission({}, { cycle: 3, decoys: [owned({ lastCycle: 3 })] }));
    select('D-friend-frigate_da-1-1');
    expect(screen.getByLabelText('Durée restante')).toHaveTextContent('1 cycle');
    expect(screen.getByLabelText('Durée restante')).not.toHaveTextContent('1 cycles');
    act(() =>
      useGameStore
        .getState()
        .restore(mission({}, { cycle: 2, decoys: [owned({ lastCycle: 3 })] }), [
          { type: 'MISSION_LAUNCHED', mission: 'naval_combat', cycle: 2 },
        ]),
    );
    expect(screen.getByLabelText('Durée restante')).toHaveTextContent('2 cycles');
  });

  it('alterne entre le navire et son leurre avec les flèches, sans activer l’unité depuis la vue leurre', async () => {
    const user = await startAndSelect(mission({}, { decoys: [owned()] }));
    expect(screen.getByRole('button', { name: 'Vue suivante' })).toBeEnabled();
    await user.click(screen.getByRole('button', { name: 'Vue suivante' }));
    expect(screen.getByRole('heading', { name: 'Leurre antitorpille' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Terminer l’activation' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Vue précédente' }));
    expect(screen.getByRole('heading', { name: 'Frégate DA' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Terminer l’activation' })).toBeEnabled();
  });

  it('désactive les flèches d’un navire seul sur sa case', async () => {
    await startAndSelect(mission());
    expect(screen.getByRole('button', { name: 'Vue précédente' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Vue suivante' })).toBeDisabled();
  });
});
