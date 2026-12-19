import * as labelEngine from '../../shared/engine.label';
import type { GameConfig } from '../config/game.config';
import type { Hex } from '../map/hex.service';
import {
  CarrierOrderKind,
  WAYPOINT_REFUSAL_MESSAGES,
  applyOrder,
  carrierOf,
  waypointRefusal,
  type CarrierNavigation,
  type CarrierOrder,
} from '../units/carrier-orders.service';
import {
  closeCycle,
  closeCycleIfDone,
  declareOutcomeIfOver,
  endActivationsInProgress,
  hasActivationInProgress,
  isAwaitingFinalOrder,
} from '../missions/cycle.service';
import { reactToFriendActivation } from '../ai/turn.ai.service';
import { accept, reject } from './results.service';
import {
  blockerRejection,
  deployDecoy,
  finishActivation,
  fire,
  changeDestination,
  immobilise,
  pursueDestination,
  repair,
  sweep,
} from './unit-commands.service';
import type {
  CommandResult,
  GameCommand,
  GameEvent,
  MissionCommand,
  MissionState,
} from './game.types';

/*****************************
 *
 * PARTIE COMMUNE : types partagés
 *
 *****************************/

type CommandOf<T extends MissionCommand['type']> = Extract<MissionCommand, { type: T }>;

/** Traitement d'une commande de mission en cours : reçoit la mission, renvoie le résultat. */
type Handler<T extends MissionCommand['type']> = (
  mission: MissionState,
  command: CommandOf<T>,
  config: GameConfig,
) => CommandResult;

/*****************************
 *
 * PARTIE UNITÉS : fin d'activation
 *
 *****************************/

/**
 * Suite d'une activation alliée achevée (SF-03.1, AB-58), que le joueur l'ait terminée ou qu'elle
 * l'ait été d'office : contrôle de fin de mission ; si elle continue, réaction ennemie résolue
 * entièrement avant la prochaine décision du joueur (AB-39), nouveau contrôle, puis clôture du
 * cycle quand toutes les activations sont achevées (SF-03.4). Les projectiles ont déjà progressé
 * après chaque action : la fin de l'activation n'en fait pas progresser. `events` sont ceux déjà
 * produits par la commande, qui précèdent ceux de la suite.
 */
function completeFriendActivation(
  mission: MissionState,
  config: GameConfig,
  events: GameEvent[],
): CommandResult {
  const before = declareOutcomeIfOver(mission);
  if (before.state.outcome) return accept(before.state, [...events, ...before.events]);
  const reacted = reactToFriendActivation(before.state, config);
  const after = declareOutcomeIfOver(reacted.state);
  const upToReaction = [...events, ...reacted.events, ...after.events];
  if (after.state.outcome) return accept(after.state, upToReaction);
  const closed = closeCycleIfDone(after.state, config);
  return accept(closed.state, [...upToReaction, ...closed.events]);
}

/**
 * Clôture explicite de l'activation, même sans déplacement (SF-03.1, SF-03.2) : la suite est celle
 * de `completeFriendActivation`.
 */
const endActivation: Handler<'END_ACTIVATION'> = (mission, command, config) => {
  const finished = finishActivation(mission, command, config);
  if (!finished.ok) return finished;
  // `finishActivation` renvoie toujours une mission en cours.
  return completeFriendActivation(finished.state as MissionState, config, finished.events);
};

/** Les commandes d'action d'une unité (mobilité, balayage, tir, réparation, leurre). */
type ActionCommandType =
  | 'PURSUE_DESTINATION'
  | 'CHANGE_DESTINATION'
  | 'IMMOBILISE_UNIT'
  | 'SWEEP'
  | 'FIRE'
  | 'REPAIR'
  | 'DEPLOY_DECOY';

/**
 * Commande d'action du joueur. Si la progression des projectiles qui la suit détruit l'unité qui
 * agit, son activation est achevée d'office, ses actions restantes sont perdues (G-06.2.7, AB-58) :
 * la suite est celle d'un « Terminer l'activation » (réaction ennemie si la mission continue).
 */
function endsIfActorDestroyed<T extends ActionCommandType>(action: Handler<T>): Handler<T> {
  return (mission, command, config) => {
    const result = action(mission, command, config);
    if (!result.ok) return result;
    // Les commandes d'unité renvoient toujours une mission en cours.
    const after = result.state as MissionState;
    // Les commandes d'action portent toutes l'identifiant de l'unité qui agit.
    const { unitId } = command as CommandOf<ActionCommandType>;
    const alive = after.units.some((unit) => unit.id === unitId);
    return alive ? result : completeFriendActivation(after, config, result.events);
  };
}

/*****************************
 *
 * PARTIE CLÔTURE DU CYCLE : fin anticipée
 *
 *****************************/

/**
 * Fin anticipée du cycle (SF-03.5, AB-31) : l'activation en cours, s'il y en a une, est d'abord
 * terminée comme par « Terminer l'activation » (sans progression : seules les actions en font),
 * puis la fin de mission est contrôlée, puis le cycle se clôt ; les unités non activées perdent
 * leur activation. Le joueur n'a donc plus à terminer l'activation avant le cycle.
 */
const endCycleEarly: Handler<'END_CYCLE_EARLY'> = (mission, _command, config) => {
  const settled = { ...mission, units: endActivationsInProgress(mission.units) };
  const over = declareOutcomeIfOver(settled);
  if (over.state.outcome) return accept(over.state, over.events);
  const closed = closeCycle(over.state, config);
  return accept(closed.state, closed.events);
};

/*****************************
 *
 * PARTIE PORTE-AVIONS : ordres de navigation
 *
 *****************************/

/** Refus d'un point de passage invalide : motif connu, sans consommer le quota (SF-02 §5). */
function waypointRejection(
  mission: MissionState,
  waypoint: Hex,
  config: GameConfig,
): CommandResult | null {
  const carrier = carrierOf(mission.units);
  const reason = carrier && waypointRefusal(mission.map, carrier, waypoint, config);
  return reason
    ? reject('WAYPOINT_REFUSED', WAYPOINT_REFUSAL_MESSAGES[reason], { waypointRefusal: reason })
    : null;
}

/**
 * Motif de refus d'un ordre de navigation, ou `null` s'il est acceptable : aucun ordre ne peut
 * interrompre une activation (G-06.5.3), un seul ordre par cycle (G-03.2.4), point de passage
 * valide.
 */
function carrierOrderRejection(
  mission: MissionState,
  carrierNavigation: CarrierNavigation,
  order: CarrierOrder,
  config: GameConfig,
): CommandResult | null {
  if (hasActivationInProgress(mission.units)) {
    return blockerRejection('OTHER_ACTIVATION_IN_PROGRESS');
  }
  if (carrierNavigation.orderUsed) {
    return reject(
      'NAVIGATION_QUOTA_USED',
      labelEngine.commandRefusalMessages.NAVIGATION_QUOTA_USED,
    );
  }
  return order.kind === CarrierOrderKind.REROUTE
    ? waypointRejection(mission, order.waypoint, config)
    : null;
}

/**
 * Ordre de navigation du porte-avions : consomme le quota du cycle. Donné en dernière occasion
 * (toutes les activations achevées), il déclenche aussitôt la clôture du cycle.
 */
const orderCarrier: Handler<'ORDER_CARRIER'> = (mission, { order }, config) => {
  const { carrierNavigation } = mission;
  const carrier = carrierOf(mission.units);
  if (!carrierNavigation || !carrier) {
    return reject('NOT_ESCORT_MISSION', labelEngine.commandRefusalMessages.NOT_ESCORT_MISSION);
  }
  const rejection = carrierOrderRejection(mission, carrierNavigation, order, config);
  if (rejection) return rejection;
  const ordered = { ...mission, carrierNavigation: applyOrder(carrierNavigation, order) };
  const closed = closeCycleIfDone(ordered, config);
  return accept(closed.state, [
    { type: 'CARRIER_ORDERED', order, cycle: mission.cycle, unitId: carrier.id },
    ...closed.events,
  ]);
};

/** « Clôturer le cycle » : décline la dernière occasion d'ordre ; le porte-avions suit son ordre. */
const closeCycleWithoutOrder: Handler<'CLOSE_CYCLE'> = (mission, _command, config) => {
  if (!isAwaitingFinalOrder(mission)) {
    return reject('NOT_AT_CYCLE_END', labelEngine.commandRefusalMessages.NOT_AT_CYCLE_END);
  }
  const { state, events } = closeCycle(mission, config);
  return accept(state, events);
};

/*****************************
 *
 * PARTIE AIGUILLAGE : une commande, un gestionnaire
 *
 *****************************/

const handlers: { [T in MissionCommand['type']]: Handler<T> } = {
  PURSUE_DESTINATION: endsIfActorDestroyed(pursueDestination),
  CHANGE_DESTINATION: endsIfActorDestroyed(changeDestination),
  IMMOBILISE_UNIT: endsIfActorDestroyed(immobilise),
  END_ACTIVATION: endActivation,
  SWEEP: endsIfActorDestroyed(sweep),
  FIRE: endsIfActorDestroyed(fire),
  REPAIR: endsIfActorDestroyed(repair),
  DEPLOY_DECOY: endsIfActorDestroyed(deployDecoy),
  END_CYCLE_EARLY: endCycleEarly,
  ORDER_CARRIER: orderCarrier,
  CLOSE_CYCLE: closeCycleWithoutOrder,
};

export function isMissionCommand(command: GameCommand): command is MissionCommand {
  return Object.hasOwn(handlers, command.type);
}

/** Exécute une commande sur une mission en cours. */
export function executeMissionCommand(
  mission: MissionState,
  command: MissionCommand,
  config: GameConfig,
): CommandResult {
  if (mission.outcome) {
    return reject('MISSION_ENDED', labelEngine.commandRefusalMessages.MISSION_ENDED);
  }
  // Même lien commande → gestionnaire que pour la préparation, garanti par le type de `handlers`.
  const handler = handlers[command.type] as Handler<MissionCommand['type']>;
  return handler(mission, command, config);
}
