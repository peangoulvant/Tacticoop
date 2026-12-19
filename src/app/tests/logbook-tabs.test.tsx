// @vitest-environment jsdom
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as engine from '../../engine';
import { LogbookPanel } from '../../features/logbook';
import { useGameStore } from '../../store/game.store';
import { useSaveStore } from '../../store/save.store';
import { useSelectionStore } from '../../store/selection.store';
import { App } from '../App';

/*
 * Onglets du journal de bord (AB-64) : un onglet « Général » et un onglet par identifiant cité par
 * le journal, dérivés des entrées. Le tableau est celui du journal, filtré ; l'onglet n'est jamais
 * changé par la carte ni par les panneaux, et repart sur « Général » à chaque partie.
 */

const hex = { col: 3, row: 3 };

const sweep: engine.GameEvent = {
  type: 'SWEEP_PERFORMED',
  cycle: 1,
  unitId: 'F002',
  shipClass: 'frigate_da',
  identified: [{ contactId: 'C-5', unitId: 'H003', targetType: 'frigate', position: hex }],
};

const journal: engine.GameEvent[] = [
  { type: 'MISSION_LAUNCHED', mission: 'naval_combat', cycle: 1 },
  { type: 'CONTACT_DETECTED', contactId: 'C-1', cycle: 1, zone: [hex] },
  sweep,
  {
    type: 'SHOT_FIRED',
    cycle: 1,
    unitId: 'F002',
    shipClass: 'frigate_da',
    weapon: 'missile',
    projectileId: 'MSL-F001',
    contactId: 'C-5',
  },
  { type: 'CYCLE_STARTED', cycle: 2 },
  {
    type: 'PROJECTILE_IMPACT',
    cycle: 2,
    projectileId: 'MSL-H001',
    weapon: 'missile',
    result: 'hit',
    victim: { side: 'friend', unitId: 'F001', shipClass: 'fremm' },
  },
  {
    type: 'HULL_DAMAGED',
    cycle: 2,
    unitId: 'F001',
    shipClass: 'fremm',
    hpLost: 110,
    destroyed: true,
  },
];

function tabNames(): (string | null)[] {
  return screen.getAllByRole('tab').map((tab) => tab.textContent);
}
function tableText(): string {
  return screen.getByRole('table', { name: 'Journal de bord' }).textContent ?? '';
}

describe('onglets du journal de bord', () => {
  it('propose « Général » puis un onglet par identifiant, dans l’ordre d’apparition', () => {
    render(<LogbookPanel events={journal} />);
    expect(tabNames()).toEqual(['Général', 'F002', 'H003', 'MSL-F001', 'MSL-H001', 'F001']);
    expect(screen.getByRole('tab', { name: 'Général' })).toHaveAttribute('aria-selected', 'true');
    // Le journal complet, bandeaux compris.
    expect(tableText()).toContain('Mission lancée');
    expect(tableText()).toContain('Ouverture du cycle 2');
  });

  it('un onglet ne montre que les entrées qui citent son identifiant, sans bandeau', async () => {
    const user = userEvent.setup();
    render(<LogbookPanel events={journal} />);

    await user.click(screen.getByRole('tab', { name: 'F002' }));
    const rows = within(screen.getByRole('table', { name: 'Journal de bord' })).getAllByRole('row');
    // En-tête, balayage, tir : le balayage qui nomme H003 et le tir de F002.
    expect(rows).toHaveLength(3);
    expect(tableText()).toContain('tir de missile MSL-F001 sur le contact H003');
    expect(tableText()).not.toContain('Mission lancée');
    expect(tableText()).not.toContain('Ouverture du cycle');
  });

  it('l’onglet d’une entité hostile identifiée réunit son identification et les tirs sur elle', async () => {
    const user = userEvent.setup();
    render(<LogbookPanel events={journal} />);
    await user.click(screen.getByRole('tab', { name: 'H003' }));
    expect(tableText()).toContain('balayage, contact identifié H003');
    expect(tableText()).toContain('sur le contact H003');
    expect(tableText()).not.toContain('MSL-H001');
  });

  it('garde l’onglet d’une unité détruite et ses entrées', async () => {
    const user = userEvent.setup();
    render(<LogbookPanel events={journal} />);
    await user.click(screen.getByRole('tab', { name: 'F001' }));
    expect(tableText()).toContain('a touché la cible F001');
    expect(tableText()).toContain('F001');
  });

  it('ne crée ni onglet ni identifiant pour une zone suspecte ou un hostile non identifié', () => {
    render(
      <LogbookPanel
        events={[
          { type: 'CONTACT_DETECTED', contactId: 'C-1', cycle: 1, zone: [hex] },
          { type: 'CYCLE_STARTED', cycle: 2 },
        ]}
      />,
    );
    expect(tabNames()).toEqual(['Général']);
    expect(document.body.textContent).not.toMatch(/C-\d/);
  });

  it('ajoute l’onglet d’un identifiant dès que le journal le cite, et suit les nouveaux événements', () => {
    const { rerender } = render(<LogbookPanel events={journal.slice(0, 2)} />);
    expect(tabNames()).toEqual(['Général']);
    rerender(<LogbookPanel events={journal.slice(0, 3)} />);
    expect(tabNames()).toEqual(['Général', 'F002', 'H003']);
  });
});

/** Partie lancée par le moteur, puis repositionnée dans un journal qui cite F001. */
function savedMission(): engine.MissionState {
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
  return state;
}

const savedJournal: engine.GameEvent[] = [
  { type: 'MISSION_LAUNCHED', mission: 'naval_combat', cycle: 1 },
  {
    type: 'HULL_DAMAGED',
    cycle: 1,
    unitId: 'F001',
    shipClass: 'frigate_da',
    hpLost: 10,
    destroyed: false,
  },
];

function offerSave(): void {
  act(() =>
    useSaveStore.getState().setFound({
      schemaVersion: 17,
      savedAt: '2026-11-06T12:30:00.000Z',
      state: savedMission(),
      events: savedJournal,
    }),
  );
}

describe('onglet actif et changement de partie', () => {
  beforeEach(() => {
    useGameStore.getState().reset();
    useSaveStore.setState({ found: null, writeFailed: false, lastSavedAt: null });
    useSelectionStore.getState().selectUnit(null);
  });

  it('revient sur « Général » quand une autre partie, citant le même identifiant, est chargée', async () => {
    const user = userEvent.setup();
    offerSave();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Reprendre la partie en cours' }));
    await user.click(screen.getByRole('tab', { name: 'F001' }));
    expect(screen.getByRole('tab', { name: 'F001' })).toHaveAttribute('aria-selected', 'true');

    // Abandon de la partie, puis chargement d'une autre sauvegarde où F001 existe aussi.
    await user.click(screen.getByRole('button', { name: 'Nouvelle partie' }));
    await user.click(screen.getByRole('button', { name: 'Abandonner' }));
    offerSave();
    await user.click(screen.getByRole('button', { name: 'Reprendre la partie en cours' }));

    expect(screen.getByRole('tab', { name: 'F001' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Général' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'F001' })).toHaveAttribute('aria-selected', 'false');
  });

  it('ne change pas d’onglet quand on sélectionne une entité sur la carte ou dans les panneaux', async () => {
    const user = userEvent.setup();
    offerSave();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Reprendre la partie en cours' }));
    await user.click(screen.getByRole('button', { name: /Frégate DA/ }));
    act(() => useSelectionStore.getState().selectUnit('F001'));
    expect(screen.getByRole('tab', { name: 'Général' })).toHaveAttribute('aria-selected', 'true');
  });
});
