/*
 * Tour de l'IA (AB-35, AB-39, AB-58, AB-60) : une unité ennemie est activée et joue, dans cet ordre :
 * (1) la réparation d'un composant qui l'empêche d'attaquer ou de se déplacer, (2) le balayage si la
 * politique le veut, (3) le déplacement vers son objectif ou son contact, (4) un leurre si un
 * projectile adverse identifié la menace, (5) le tir si elle le peut (AB-50), sinon (6) la réparation
 * d'un autre composant ; puis elle termine son activation. Elle
 * utilise les mêmes commandes que le joueur (`unit-commands.service.ts`), dans les mêmes créneaux :
 * l'attaque et la défense (réparation, leurre) s'excluent dans une même activation.
 * Ses propres actions ne produisent aucun événement (AB-41, SF-06 §5), mais chacune fait progresser
 * les projectiles (AB-58) : les événements de cette progression (projectile hostile détecté,
 * impact subi, tir ami résolu) sont conservés et rendus avec l'état, pour le journal du joueur
 * (leur visibilité suit AB-49). Le hasard est repris et rendu à l'état (AB-24).
 *
 *   activation alliée achevée ──► `reactToFriendActivation` (une unité ennemie)
 *   clôture du cycle           ──► `playRemainingHostileActivations` (les autres), avant le porte-avions
 */
import type { GameConfig } from '../config/game.config';
import type { CommandResult, MissionState, Progress } from '../core/game.types';
import { chain } from '../core/frames.service';
import { restoreRng } from '../core/rng.service';
import {
  deployDecoy,
  finishActivation,
  fire,
  moveHostileUnit,
  repair,
  sweep,
} from '../core/unit-commands.service';
import { observeHostile } from '../detection/observation.service';
import { chooseDecoy } from './decoy.ai.service';
import { chooseShot } from './engagement.ai.service';
import { intentOf } from './objective.ai.service';
import { chooseBlockingRepair, chooseRepair } from './repair.ai.service';
import { shouldSweep } from './sweep.ai.service';
import { chooseHostileUnit } from './unit-selection.ai.service';
import { chooseDestination } from './unit-movement.ai.service';

/**
 * Progression après une commande : le nouvel état et les événements ajoutés si la commande est
 * acceptée ; sinon l'état inchangé, sans événement. Un refus d'une commande de l'IA ne bloque
 * jamais la partie : l'IA renonce à cette action, comme un joueur qui s'en abstient.
 */
function after(result: CommandResult, previous: Progress): Progress {
  // Les commandes d'unité renvoient toujours une mission en cours.
  return result.ok
    ? chain(previous, {
        state: result.state as MissionState,
        events: result.events,
        frames: result.frames,
      })
    : previous;
}

/**
 * Répare d'abord le composant qui empêche l'unité d'attaquer ou de se déplacer (AB-58). La
 * réparation prend le créneau tactique : l'unité n'attaque pas dans cette activation, mais le
 * déplacement et le balayage redeviennent possibles.
 */
function repairBlockingFirst(current: Progress, unitId: string, config: GameConfig): Progress {
  const unit = observeHostile(current.state).units.find((u) => u.id === unitId);
  const component = unit && chooseBlockingRepair(unit);
  return component
    ? after(repair(current.state, { unitId, component }, config, 'hostile'), current)
    : current;
}

/** Balaie si la politique de l'IA le veut (`PROPOSÉ`, AB-40). */
function sweepIfWanted(current: Progress, unitId: string, config: GameConfig): Progress {
  const observation = observeHostile(current.state);
  const unit = observation.units.find((u) => u.id === unitId);
  return unit && shouldSweep(observation, unit, config)
    ? after(sweep(current.state, { unitId }, config, 'hostile'), current)
    : current;
}

/**
 * Déplace l'unité vers son objectif ou son contact (voir `chooseDestination`). Le tirage des
 * égalités reprend le générateur de la mission et le lui rend, pour une partie reproductible.
 */
function moveTowardIntent(current: Progress, unitId: string, config: GameConfig): Progress {
  const observation = observeHostile(current.state);
  const unit = observation.units.find((u) => u.id === unitId);
  if (!unit) return current;
  const rng = restoreRng(current.state.rngState);
  const destination = chooseDestination(
    observation,
    unit,
    intentOf(observation, unit, config),
    config,
    rng,
  );
  if (!destination) return current;
  const drawn: Progress = {
    state: { ...current.state, rngState: rng.state() },
    events: current.events,
  };
  return after(moveHostileUnit(drawn.state, { unitId, destination }, config), drawn);
}

/**
 * Déploie un leurre si un projectile adverse identifié la menace (AB-60, `PROPOSÉ`) : le créneau
 * tactique est alors pris, et l'unité ne tire pas dans cette activation. Sans leurre disponible
 * (stock, délai de récupération), la commande est refusée et l'unité tire normalement.
 */
function deployDecoyIfThreatened(current: Progress, unitId: string, config: GameConfig): Progress {
  const observation = observeHostile(current.state, config);
  const unit = observation.units.find((u) => u.id === unitId);
  const decoy = unit && chooseDecoy(observation, unit, config);
  return decoy
    ? after(deployDecoy(current.state, { unitId, ...decoy }, config, 'hostile'), current)
    : current;
}

/**
 * Tire, après son déplacement, sur le contact identifié le plus proche si un tir est permis
 * (AB-50, `PROPOSÉ`). La portée se mesure depuis la position courante, comme pour le joueur.
 */
function fireIfPossible(current: Progress, unitId: string, config: GameConfig): Progress {
  const observation = observeHostile(current.state);
  const unit = observation.units.find((u) => u.id === unitId);
  const shot = unit && chooseShot(current.state, observation, unit, config);
  return shot
    ? after(fire(current.state, { unitId, ...shot }, config, 'hostile'), current)
    : current;
}

/**
 * Répare, en dernier, le composant prioritaire de l'unité si le créneau tactique lui reste (AB-55,
 * `PROPOSÉ`, AB-58) : l'IA tire d'abord, et ne répare que sans meilleur emploi de ce créneau.
 */
function repairIfNeeded(current: Progress, unitId: string, config: GameConfig): Progress {
  const unit = observeHostile(current.state).units.find((u) => u.id === unitId);
  const component = unit && chooseRepair(unit);
  return component
    ? after(repair(current.state, { unitId, component }, config, 'hostile'), current)
    : current;
}

/**
 * Réaction ennemie à une activation alliée achevée (AB-39) : une unité disponible, choisie selon
 * AB-38, joue son activation entière (balayage, déplacement, leurre, tir, réparation) ; sans unité
 * disponible, la réaction est passée sans effet (`mission` est alors rendue telle quelle, sans
 * événement). Une unité détruite en cours d'activation (par la progression d'une de ses actions)
 * n'a plus d'actions : les suivantes sont sans effet et son activation est achevée d'office.
 */
export function reactToFriendActivation(mission: MissionState, config: GameConfig): Progress {
  const start: Progress = { state: mission, events: [] };
  const unit = chooseHostileUnit(observeHostile(mission), config);
  if (!unit) return start;
  const repaired = repairBlockingFirst(start, unit.id, config);
  const swept = sweepIfWanted(repaired, unit.id, config);
  const moved = moveTowardIntent(swept, unit.id, config);
  const defended = deployDecoyIfThreatened(moved, unit.id, config);
  const engaged = repairIfNeeded(fireIfPossible(defended, unit.id, config), unit.id, config);
  return after(finishActivation(engaged.state, { unitId: unit.id }, config, 'hostile'), engaged);
}

/**
 * Clôture du cycle (G-06.4.4, AB-39) : les unités ennemies encore disponibles jouent leur
 * activation, avant la navigation du porte-avions. Chaque passage termine une activation ; la
 * borne protège d'un refus imprévu qui laisserait une unité disponible. Les événements de toutes
 * les activations sont cumulés.
 */
export function playRemainingHostileActivations(
  mission: MissionState,
  config: GameConfig,
): Progress {
  let played: Progress = { state: mission, events: [] };
  for (let turn = 0; turn < mission.units.length; turn++) {
    const next = reactToFriendActivation(played.state, config);
    if (next.state === played.state) break;
    played = chain(played, next);
  }
  return played;
}
