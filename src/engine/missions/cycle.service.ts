/*
 * Cycle tactique (SF-03, G-06) : un cycle est une suite d'activations des unités alliées, puis la
 * clôture (navigation du porte-avions, veille, résultat) et l'ouverture du cycle suivant.
 *
 *   activations des unités ──► clôture : `closeCycle`
 *                                  1. `resolveCycleEnd`  (ennemis, porte-avions, veille, coques,
 *                                                        progression des projectiles,
 *                                                        expiration des leurres)
 *                                  2. `determineOutcome` (défaite ou victoire ?)
 *                                  3. fin de mission, ou `startNextCycle`
 *
 * Chaque action exécutée fait progresser les projectiles (commandes d'unité, AB-58). Après chaque
 * activation, alliée puis ennemie, `declareOutcomeIfOver` contrôle la fin de mission ; la réaction
 * ennemie n'a lieu que si la mission continue (G-06.6, G-13.1 Q1).
 */

import type { GameConfig } from '../config/game.config';
import type { GameEvent, MissionState, Progress } from '../core/game.types';
import { playRemainingHostileActivations } from '../ai/turn.ai.service';
import { chooseRepair } from '../ai/repair.ai.service';
import { expireDecoys } from '../combat/decoy.service';
import { applyHullWear } from '../combat/hull-wear.service';
import { progressProjectiles } from '../combat/projectile-progress.service';
import { resolveWatch } from '../detection/watch-sensor.service';
import type { Unit } from '../units/unit.model';
import { moveCarrier } from '../units/carrier-movement.service';
import { carrierOf } from '../units/carrier-orders.service';
import { isOnCooldown, recordSpecialAction } from '../units/special-action.service';
import { determineOutcome, type MissionResult } from './outcome.service';

/**
 * Une unité alliée peut encore recevoir des ordres ce cycle (« disponible » ou « en cours »). Les
 * unités hostiles ne comptent pas : elles jouent à la réaction et à la clôture, jamais à la main
 * du joueur, et ne retardent donc pas la fin du cycle.
 */
function isPending(unit: Unit): boolean {
  return (
    unit.side === 'friend' && (unit.activation === 'available' || unit.activation === 'in_progress')
  );
}

/** Il reste au moins une unité à activer : le cycle ne se clôt pas tout seul. */
export function hasPendingActivation(units: readonly Unit[]): boolean {
  return units.some(isPending);
}

/** Une unité a commencé son activation (un ordre exécuté) sans l'avoir terminée. */
export function hasActivationInProgress(units: readonly Unit[]): boolean {
  return units.some((unit) => unit.side === 'friend' && unit.activation === 'in_progress');
}

/**
 * Termine l'activation de chaque unité « en cours » (fin anticipée du cycle). Les unités encore
 * « disponibles » ne sont pas touchées : elles perdent leur activation à l'ouverture du cycle
 * suivant (G-06.4.3).
 */
export function endActivationsInProgress(units: readonly Unit[]): Unit[] {
  return units.map((unit) =>
    unit.activation === 'in_progress' ? { ...unit, activation: 'activated' } : unit,
  );
}

/** Début d'un cycle : les unités activables redeviennent disponibles, leur déplacement et leur action spéciale sont renouvelés. */
function reopen(unit: Unit): Unit {
  return unit.activation === 'not_activable'
    ? unit
    : { ...unit, activation: 'available', hasMoved: false };
}

/**
 * Réparation automatique du porte-avions (D-06, AB-55) : n'ayant aucune action, il utilise la
 * réparation comme les autres unités, avec le même délai de récupération, mais d'office, dès que
 * l'action est disponible à l'ouverture d'un cycle. Un seul composant par réparation, choisi par
 * `chooseRepair` : l'arbre de transmission d'abord, pour qu'il navigue de nouveau en fin de ce
 * cycle. Sans panne, ou pendant la récupération, rien ne change. Exemple avec un délai d'un
 * cycle : réparé à l'ouverture du cycle 4, une nouvelle panne au cycle 4 n'est réparée qu'à
 * l'ouverture du cycle 6.
 */
function repairCarrier(mission: MissionState, config: GameConfig): Progress {
  const carrier = carrierOf(mission.units);
  const available = carrier && !isOnCooldown(carrier, 'repair', mission.cycle, config);
  const component = available ? chooseRepair(carrier) : null;
  if (!carrier || !component) return { state: mission, events: [] };
  const repaired: Unit = {
    ...recordSpecialAction(carrier, 'repair', mission.cycle),
    disabledComponents: carrier.disabledComponents.filter((c) => c !== component),
  };
  return {
    state: { ...mission, units: mission.units.map((u) => (u.id === carrier.id ? repaired : u)) },
    events: [
      {
        type: 'COMPONENT_REPAIRED',
        cycle: mission.cycle,
        unitId: carrier.id,
        shipClass: carrier.shipClass,
        component,
      },
    ],
  };
}

/**
 * Ouvre le cycle suivant. Les unités qui n'ont pas été activées perdent leur activation :
 * aucune n'est reportée (G-06.4.3). Le quota d'un ordre de navigation est renouvelé (G-06.5.6).
 * Le porte-avions se répare ensuite si l'action est disponible (`repairCarrier`).
 */
function startNextCycle(mission: MissionState, config: GameConfig): Progress {
  const cycle = mission.cycle + 1;
  const carrierNavigation = mission.carrierNavigation && {
    ...mission.carrierNavigation,
    orderUsed: false,
  };
  const opened = { ...mission, cycle, carrierNavigation, units: mission.units.map(reopen) };
  const repaired = repairCarrier(opened, config);
  return { state: repaired.state, events: [{ type: 'CYCLE_STARTED', cycle }, ...repaired.events] };
}

/**
 * Dernière occasion de donner l'ordre de navigation (SF-03 §5, C3=B) : toutes les activations
 * sont achevées, mais en escorte le quota n'est pas utilisé. Le cycle attend alors un ordre ou
 * « Clôturer le cycle ».
 */
export function isAwaitingFinalOrder(mission: MissionState): boolean {
  return (
    mission.outcome === null &&
    !hasPendingActivation(mission.units) &&
    mission.carrierNavigation !== null &&
    !mission.carrierNavigation.orderUsed
  );
}

/**
 * Phases de fin de cycle, dans l'ordre de SF-03 §4 : activations des unités ennemies restantes
 * (AB-39), navigation automatique du porte-avions, veille avec actualisation et expiration des
 * contacts (G-08, chronologie), perte de PV des coques hors service (AB-54), puis progression de
 * tous les projectiles en vol (AB-57) : ceux des tirs ennemis de la clôture, comme ceux que le
 * joueur a laissés sans activation (« Terminer le cycle » sans unité en cours). Ces phases passent
 * **avant** la détermination du résultat. Cette étape ne déclare jamais la fin de la mission.
 */
export function resolveCycleEnd(mission: MissionState, config: GameConfig): Progress {
  const played = playRemainingHostileActivations(mission, config);
  const moved = moveCarrier(played.state, config);
  const sensed = resolveWatch(moved.state, config);
  const worn = applyHullWear(sensed.state, config);
  const flown = progressProjectiles(worn.state, config);
  return {
    state: expireDecoys(flown.state),
    events: [...played.events, ...moved.events, ...sensed.events, ...worn.events, ...flown.events],
  };
}

/**
 * Déclare la fin de la mission : le résultat est posé et enregistré au journal avec sa cause
 * (G-13.2 Q2), et la mission n'ouvre pas de cycle suivant. Les projectiles encore en vol restent
 * dans l'état mais ne progressent plus : toute commande est refusée après la fin (AB-02).
 */
function declareOutcome(mission: MissionState, result: MissionResult): Progress {
  const { cycle } = mission;
  const event: GameEvent =
    result.outcome === 'victory'
      ? { type: 'MISSION_WON', cycle, cause: result.cause }
      : { type: 'MISSION_LOST', cycle, cause: result.cause };
  return {
    state: { ...mission, outcome: result.outcome, outcomeCause: result.cause },
    events: [event],
  };
}

/**
 * Fin d'une activation, alliée ou ennemie (G-13.1, AB-58) : si la mission est terminée, la fin est
 * déclarée aussitôt (G-13.1 Q2), avec la défaite avant la victoire ; sinon l'état est rendu tel quel
 * et l'appelant poursuit (réaction ennemie, puis clôture éventuelle). Une condition terminale
 * atteinte pendant l'activation ne l'a pas interrompue (G-13.1 Q1) : elle n'est déclarée qu'ici.
 * Les projectiles ne progressent pas ici : ils progressent après chaque action.
 */
export function declareOutcomeIfOver(mission: MissionState): Progress {
  const result = determineOutcome(mission);
  return result ? declareOutcome(mission, result) : { state: mission, events: [] };
}

/**
 * Clôture du cycle, en trois temps : résolution des phases de fin de cycle (`resolveCycleEnd`),
 * détermination du résultat (`determineOutcome`), puis fin de mission ou ouverture du cycle
 * suivant (SF-03 §4, AB-01). Une mission déjà terminée n'est jamais prolongée (SF-03 §4).
 */
export function closeCycle(mission: MissionState, config: GameConfig): Progress {
  if (mission.outcome) return { state: mission, events: [] };
  const resolved = resolveCycleEnd(mission, config);
  const result = determineOutcome(resolved.state);
  const next = result
    ? declareOutcome(resolved.state, result)
    : startNextCycle(resolved.state, config);
  return { state: next.state, events: [...resolved.events, ...next.events] };
}

/**
 * Clôture automatique du cycle lorsque toutes les activations sont achevées, sans confirmation
 * (SF-03.4), sauf si la dernière occasion d'ordre de navigation reste ouverte.
 */
export function closeCycleIfDone(mission: MissionState, config: GameConfig): Progress {
  return hasPendingActivation(mission.units) || isAwaitingFinalOrder(mission)
    ? { state: mission, events: [] }
    : closeCycle(mission, config);
}
