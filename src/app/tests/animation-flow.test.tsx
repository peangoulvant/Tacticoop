// @vitest-environment jsdom
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as engine from '../../engine';
import * as labels from '../../shared/ui.label';
import {
  missileMission,
  rngStateWhereMissileHits,
} from '../../shared/tests/animation-fixture.model';
import { useActionResultStore } from '../../store/action-result.store';
import { useAnimationStore } from '../../store/animation.store';
import { useGameStore } from '../../store/game.store';
import { useSelectionStore } from '../../store/selection.store';
import { useSweepDraftStore } from '../../store/sweep-draft.store';
import { App } from '../App';

/*
 * Restitution animée en mode réel (AB-62) : minuteurs simulés, `instant` désactivé. Scénario :
 * un balayage du sous-marin fait progresser un missile hostile vers la frégate ; l'impact est
 * restitué à l'étape suivante. À chaque étape, carte, fiches, journal et retour d'action doivent
 * montrer la même trame, jamais l'état final.
 */

const SWEEP_MS = 1000;
let mission: engine.MissionState;
let final: engine.MissionState;
let events: engine.GameEvent[];

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  useGameStore.getState().reset();
  useSweepDraftStore.getState().cancelDraft();
  useActionResultStore.getState().clear();
  useSelectionStore.getState().selectUnit(null);
  useAnimationStore.setState({ speed: 1, playing: false, index: 0, instant: false });
  mission = missileMission(rngStateWhereMissileHits());
  const result = engine.executeCommand(
    mission,
    { type: 'SWEEP', unitId: 'F002' },
    engine.defaultConfig,
  );
  if (!result.ok) throw new Error('balayage refusé');
  final = result.state as engine.MissionState;
  events = result.events;
});

afterEach(() => {
  vi.useRealTimers();
});

function entryTexts(count: number): string[] {
  return labels.logEntries(events.slice(0, count)).map((entry) => entry.action);
}

function frigatePv(): string {
  return `${mission.units.find((u) => u.shipClass === 'frigate_da')!.hp}`;
}

async function startSweep() {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  act(() =>
    useGameStore
      .getState()
      .restore(mission, [{ type: 'MISSION_LAUNCHED', mission: 'naval_combat', cycle: 1 }]),
  );
  render(<App />);
  await user.click(screen.getByRole('button', { name: /Sous-marin/ }));
  await user.click(screen.getByRole('button', { name: 'Balayage' }));
  await user.click(screen.getByRole('button', { name: 'Confirmer' }));
  return user;
}

describe('restitution animée : carte, panneaux, journal et retour d’action synchronisés', () => {
  it('montre l’étape du balayage, jamais l’impact, tant que la première étape dure', async () => {
    await startSweep();
    expect(useGameStore.getState().lastResolution).not.toBeNull();
    // Journal : le balayage seulement ; le retour d’action est affiché avec lui.
    expect(screen.getByText(entryTexts(1)[0]!)).toBeInTheDocument();
    expect(screen.queryByText(entryTexts(2)[1]!)).not.toBeInTheDocument();
    expect(screen.getByText(/Aucun nouveau contact|Contact identifié/)).toBeInTheDocument();
    // Fiche des forces : la frégate n’a encore perdu aucun PV.
    expect(screen.getAllByText(`${frigatePv()}/${frigatePv()}`).length).toBeGreaterThan(0);
    // Interactions bloquées.
    expect(screen.getByTestId('interaction-lock')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Vitesse ×2', hidden: true })).toBeDisabled();
  });

  it('avance étape par étape : le journal et les PV rejoignent l’état final à la dernière étape', async () => {
    await startSweep();
    act(() => void vi.advanceTimersByTime(SWEEP_MS));
    // Étape suivante : l’événement de progression est apparu, la restitution continue.
    expect(screen.getByText(entryTexts(2)[1]!)).toBeInTheDocument();
    const lost = final.units.find((u) => u.shipClass === 'frigate_da')!.hp;
    expect(screen.queryByText(`${lost}/${frigatePv()}`)).toBeInTheDocument();

    act(() => void vi.advanceTimersByTime(5000));
    expect(useGameStore.getState().lastResolution).toBeNull();
    expect(screen.queryByTestId('interaction-lock')).not.toBeInTheDocument();
    expect(useAnimationStore.getState()).toMatchObject({ playing: false, index: 0 });
    for (const text of entryTexts(events.length)) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
    expect(useGameStore.getState().state).toEqual(final);
  });

  it('refuse toute commande et fige la vitesse pendant la restitution', async () => {
    await startSweep();
    const before = useGameStore.getState().state;
    let accepted = true;
    act(() => {
      accepted = useGameStore.getState().dispatch({ type: 'END_CYCLE_EARLY' });
      useAnimationStore.getState().setSpeed(2);
    });
    expect(accepted).toBe(false);
    expect(useGameStore.getState().state).toBe(before);
    expect(useAnimationStore.getState().speed).toBe(1);
  });

  it('×2 divise les durées : l’étape suivante arrive en 500 ms', async () => {
    act(() => useAnimationStore.setState({ speed: 2 }));
    await startSweep();
    act(() => void vi.advanceTimersByTime(SWEEP_MS / 4));
    expect(screen.queryByText(entryTexts(2)[1]!)).not.toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(SWEEP_MS / 2));
    expect(screen.getByText(entryTexts(2)[1]!)).toBeInTheDocument();
  });

  it('le retour d’action dure 4 s à ×1 et 2 s à ×2, sans bloquer la suite', async () => {
    await startSweep();
    act(() => void vi.advanceTimersByTime(3900));
    expect(screen.getByText(/Aucun nouveau contact|Contact identifié/)).toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(600));
    expect(screen.queryByText(/Aucun nouveau contact|Contact identifié/)).not.toBeInTheDocument();
  });

  it('à ×2, le retour d’action disparaît après 2 s', async () => {
    act(() => useAnimationStore.setState({ speed: 2 }));
    await startSweep();
    act(() => void vi.advanceTimersByTime(1900));
    expect(screen.getByText(/Aucun nouveau contact|Contact identifié/)).toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(600));
    expect(screen.queryByText(/Aucun nouveau contact|Contact identifié/)).not.toBeInTheDocument();
  });

  it('une nouvelle partie pendant la restitution l’abandonne, sans reprise ni minuterie', async () => {
    await startSweep();
    act(() => useGameStore.getState().reset());
    expect(useGameStore.getState().lastResolution).toBeNull();
    expect(useAnimationStore.getState().playing).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('sélecteur de vitesse', () => {
  it('propose ×1 par défaut puis ×2 hors restitution', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    act(() =>
      useGameStore
        .getState()
        .restore(mission, [{ type: 'MISSION_LAUNCHED', mission: 'naval_combat', cycle: 1 }]),
    );
    render(<App />);
    const group = screen.getByRole('group', { name: 'Vitesse de restitution' });
    expect(within(group).getByRole('button', { name: 'Vitesse ×1' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await user.click(within(group).getByRole('button', { name: 'Vitesse ×2' }));
    expect(useAnimationStore.getState().speed).toBe(2);
  });
});
