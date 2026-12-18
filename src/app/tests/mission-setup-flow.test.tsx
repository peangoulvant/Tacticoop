// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useGameStore } from '../../store/game.store';
import { App } from '../App';

/*
 * Parcours de préparation de mission (SF-01) à travers les vrais composants : l'écran, le store
 * et le moteur. Les règles (budget, verrouillage du lancement) sont déjà testées dans le moteur ;
 * ici on vérifie ce que le joueur voit et peut faire.
 */

beforeEach(() => {
  // Le store est un singleton : chaque test repart d'une préparation vierge.
  useGameStore.getState().reset();
  // Le lancement tire sa graine avec Math.random : valeur fixe pour un parcours reproductible.
  vi.spyOn(Math, 'random').mockReturnValue(0.5);
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** Ligne de la synthèse du dossier dont le texte (balises comprises) contient `text`. */
function summaryLine(text: string) {
  return screen.getByText((_, el) => el?.tagName === 'P' && !!el.textContent?.includes(text));
}

describe('préparation de mission', () => {
  it('bloque le lancement sans bâtiment, puis lance la mission et ouvre l’écran tactique', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByText('Sélectionnez au moins un bâtiment.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Lancer la mission' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Ajouter FREMM multimission' }));
    expect(screen.getByText('Configuration valide')).toBeInTheDocument();
    const launch = screen.getByRole('button', { name: 'Lancer la mission' });
    expect(launch).toBeEnabled();

    await user.click(launch);
    expect(screen.getByText('Mission : Escorte de porte-avions')).toBeInTheDocument();
    expect(screen.getByText('Cycle 1 / ∞')).toBeInTheDocument();
    expect(screen.getByText('Mission lancée : Escorte de porte-avions')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /FREMM multimission/ })).toBeInTheDocument();
  });

  it('affiche tout sur une page, sans stepper ni boutons Précédent / Suivant', () => {
    render(<App />);
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Précédent|Suivant/ })).not.toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'TACTIDE' })).toBeInTheDocument();
    for (const title of [
      'Mission',
      'Contraintes opérationnelles',
      'Force navale',
      'Dossier de mission',
    ]) {
      expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
    }
  });

  it('met à jour le briefing et la synthèse selon la mission et la difficulté', async () => {
    const user = userEvent.setup();
    render(<App />);
    const missions = within(screen.getByRole('group', { name: 'Mission' }));
    const difficulties = within(screen.getByRole('group', { name: 'Difficulté' }));

    await user.click(missions.getByRole('button', { name: 'Lutte navale' }));
    expect(screen.getByText('Le dernier navire ennemi est détruit.')).toBeInTheDocument();
    expect(missions.getByRole('button', { name: 'Lutte navale' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await user.click(missions.getByRole('button', { name: 'Escorte de porte-avions' }));
    expect(screen.getByText(/Le porte-avions atteint l’arrivée/)).toBeInTheDocument();

    await user.click(difficulties.getByRole('button', { name: 'Expert' }));
    expect(difficulties.getByRole('button', { name: 'Expert' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(summaryLine('Difficulté : Expert')).toBeInTheDocument();
    await user.click(difficulties.getByRole('button', { name: 'Classique' }));
    expect(summaryLine('Difficulté : Classique')).toBeInTheDocument();
  });

  it('refuse un achat qui dépasse le budget et dit pourquoi, sans modifier la force', async () => {
    const user = userEvent.setup();
    render(<App />);
    const add = screen.getByRole('button', { name: 'Ajouter FREMM multimission' });

    // 100 points de budget, 35 par FREMM : deux achats passent, le troisième dépasse (105).
    await user.click(add);
    await user.click(add);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText('Budget engagé : 70 / 100 points')).toBeInTheDocument();
    await user.click(add);

    expect(screen.getByRole('alert')).toHaveTextContent('Budget insuffisant pour ce bâtiment.');
    expect(screen.getByRole('button', { name: 'Retirer FREMM multimission' })).toBeEnabled();
    expect(screen.getByText('2 × FREMM multimission')).toBeInTheDocument();
    expect(screen.getByText('Disponible : 30')).toBeInTheDocument();
  });

  it('retire un bâtiment et libère son budget', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Ajouter Sous-marin' }));
    expect(screen.getByText('Disponible : 50')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Retirer Sous-marin' }));
    expect(screen.getByText('Disponible : 100')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retirer Sous-marin' })).toBeDisabled();
  });

  it('sélectionne et désélectionne les contraintes, dans la limite du maximum', async () => {
    const user = userEvent.setup();
    render(<App />);
    const card = (name: RegExp) => screen.getByRole('checkbox', { name });
    expect(screen.getByText('0 / 2 sélectionnée(s)')).toBeInTheDocument();

    await user.click(card(/Moyens limités/));
    await user.click(card(/Capteurs dégradés/));
    expect(card(/Moyens limités/)).toBeChecked();
    expect(screen.getByText('2 / 2 sélectionnée(s)')).toBeInTheDocument();
    // Maximum atteint : les autres cartes sont indisponibles.
    expect(card(/Météo défavorable/)).toBeDisabled();

    await user.click(card(/Capteurs dégradés/));
    expect(card(/Capteurs dégradés/)).not.toBeChecked();
    expect(card(/Météo défavorable/)).toBeEnabled();
  });

  it('applique le budget d’une contrainte et bloque le lancement en cas de dépassement', async () => {
    const user = userEvent.setup();
    render(<App />);
    const add = screen.getByRole('button', { name: 'Ajouter FREMM multimission' });
    await user.click(add);
    await user.click(add);
    await user.click(screen.getByRole('button', { name: 'Ajouter Frégate DA' }));
    expect(screen.getByText('Budget engagé : 95 / 100 points')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Lancer la mission' })).toBeEnabled();

    // « Moyens limités » ramène le budget à 70 : les navires sont conservés, le lancement est bloqué.
    await user.click(screen.getByRole('checkbox', { name: /Moyens limités/ }));
    expect(screen.getByText('Budget engagé : 95 / 70 points')).toBeInTheDocument();
    expect(screen.getByText('Dépassement : 25')).toBeInTheDocument();
    expect(screen.getByText('Le budget est dépassé : retirez des bâtiments.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Lancer la mission' })).toBeDisabled();

    await user.click(screen.getByRole('checkbox', { name: /Moyens limités/ }));
    expect(screen.getByRole('button', { name: 'Lancer la mission' })).toBeEnabled();
  });

  it('tire des contraintes aléatoires', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Tirer 2 contraintes' }));
    expect(screen.getAllByRole('checkbox', { checked: true })).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: 'Tirer 0 contrainte' }));
    expect(screen.queryAllByRole('checkbox', { checked: true })).toHaveLength(0);
  });
});
