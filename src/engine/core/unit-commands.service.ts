/*
 * Commandes d'unité partagées par le joueur et par l'IA (AB-35) : déplacement, balayage, tir,
 * réparation, déploiement d'un leurre et fin d'activation. L'IA joue avec exactement les mêmes fonctions, donc les mêmes refus, les mêmes
 * limites et le même délai de récupération. Seul change le **camp acteur** : une unité n'obéit
 * qu'à son camp (une commande du joueur sur une unité hostile répond « introuvable », sans
 * confirmer qu'elle existe), et le trajet se calcule sur ce que ce camp connaît (SF-02 §7).
 *
 * Chaque action acceptée fait progresser tous les projectiles en vol, celui qu'elle vient de
 * lancer compris (`acceptWithProgression`, AB-58) ; un refus ne fait rien progresser. Ces fonctions
 * ne clôturent jamais le cycle et ne déclenchent aucune réaction ennemie : c'est le rôle de
 * `mission-commands.service.ts`. Elles restent donc utilisables par `engine/ai/` sans
 * dépendance circulaire.
 */
import * as labelEngine from '../../shared/engine.label';
import { takeEntityId } from './entity-id.service';
import { chain } from './frames.service';
import { deployedDecoy, isDeployableHex } from '../combat/decoy.service';
import { progressProjectiles } from '../combat/projectile-progress.service';
import { planShot } from '../combat/shot-plan.service';
import type { Projectile, ShotTarget } from '../combat/projectile.types';
import {
  FIRE_ACTION,
  type ComponentKind,
  type GameConfig,
  type WeaponKind,
} from '../config/game.config';
import { resolveSweep } from '../detection/sweep.service';
import { observeFriend, observeHostile } from '../detection/observation.service';
import type { Battlefield } from '../units/unit-movement.service';
import type { Hex } from '../map/hex.service';
import {
  type MoveBlocker,
  type SpecialActionBlocker,
  BLOCKER_MESSAGES,
  SPECIAL_ACTION_BLOCKER_MESSAGES,
  immobiliseBlocker,
  moveBlocker,
  orderBlocker,
  pursueBlocker,
  specialActionBlocker,
} from '../missions/activation.service';
import { recordSpecialAction } from '../units/special-action.service';
import {
  MOVE_REFUSAL_MESSAGES,
  checkMovedUnitPath,
  planMove,
} from '../units/unit-movement.service';
import { isDisabled, type Side, type Unit } from '../units/unit.model';
import { sameHex } from '../map/hex.service';
import type { ShotPlanAccepted } from '../combat/shot-plan.service';
import { accept, acceptProgress, reject } from './results.service';
import type {
  CommandResult,
  GameErrorCode,
  GameEvent,
  MissionState,
  MobilityOrder,
} from './game.types';

const BLOCKER_CODES: Record<MoveBlocker | SpecialActionBlocker, GameErrorCode> = {
  NOT_ACTIVABLE: 'UNIT_NOT_ACTIVABLE',
  ALREADY_ACTIVATED: 'UNIT_ALREADY_ACTIVATED',
  OTHER_ACTIVATION_IN_PROGRESS: 'ACTIVATION_IN_PROGRESS',
  ALREADY_MOVED: 'ALREADY_MOVED',
  PROPELLER_SHAFT_DISABLED: 'PROPELLER_SHAFT_DISABLED',
  NO_DESTINATION: 'NO_DESTINATION',
  SPECIAL_ACTION_USED: 'SPECIAL_ACTION_USED',
  ON_COOLDOWN: 'ON_COOLDOWN',
  NO_SENSORS: 'NO_SENSORS',
  NO_AMMO: 'NO_AMMO',
  SENSORS_DISABLED: 'SENSORS_DISABLED',
  WEAPON_SYSTEM_DISABLED: 'WEAPON_SYSTEM_DISABLED',
  NOTHING_TO_REPAIR: 'NOTHING_TO_REPAIR',
};

const BLOCKER_TEXTS = { ...BLOCKER_MESSAGES, ...SPECIAL_ACTION_BLOCKER_MESSAGES };

/** Refus correspondant à un motif d'impossibilité d'ordre, de déplacement ou d'action spéciale. */
export function blockerRejection(blocker: MoveBlocker | SpecialActionBlocker): CommandResult {
  return reject(BLOCKER_CODES[blocker], BLOCKER_TEXTS[blocker]);
}

/**
 * Ce que le camp acteur connaît du champ de bataille : sa projection, jamais l'état réel.
 * Exemple : pour le joueur, `observeFriend` ; pour l'IA, `observeHostile` (aucun allié caché).
 */
function knownBy(mission: MissionState, actor: Side, config: GameConfig): Battlefield {
  return actor === 'friend' ? observeFriend(mission, config) : observeHostile(mission, config);
}

/**
 * Retrouve l'unité visée par son identifiant, qui doit appartenir au camp acteur, et vérifie
 * qu'elle peut recevoir un ordre maintenant. Renvoie l'unité, ou le refus à transmettre tel quel.
 * Une unité de l'autre camp est « introuvable » : le joueur ne peut ni commander ni sonder un
 * navire hostile.
 */
function findOrderableUnit(
  mission: MissionState,
  unitId: string,
  actor: Side,
): { unit: Unit } | { rejection: CommandResult } {
  const unit = mission.units.find((u) => u.id === unitId && u.side === actor);
  if (!unit)
    return {
      rejection: reject('UNIT_NOT_FOUND', labelEngine.commandRefusalMessages.UNIT_NOT_FOUND),
    };
  const blocker = orderBlocker(mission.units, unit);
  return blocker ? { rejection: blockerRejection(blocker) } : { unit };
}

/** Nouvelle mission où seule l'unité `unitId` est modifiée (position, activation…). */
function updateUnitInMission(
  mission: MissionState,
  unitId: string,
  patch: Partial<Unit>,
): MissionState {
  return {
    ...mission,
    units: mission.units.map((u) => (u.id === unitId ? { ...u, ...patch } : u)),
  };
}

/**
 * Accepte une action exécutée : tous les missiles et torpilles en vol progressent aussitôt (AB-58),
 * y compris celui que l'action vient de lancer. Les événements de l'action précèdent ceux de la
 * progression (ordre chronologique, G-09.10.4). Le hasard est repris et rendu à la mission par
 * `progressProjectiles` ; sans projectile en vol, la mission est rendue telle quelle.
 */
function acceptWithProgression(
  mission: MissionState,
  events: GameEvent[],
  config: GameConfig,
): CommandResult {
  // La trame de l'action précède celles de la progression des projectiles (AB-62).
  const progressed = chain({ state: mission, events }, progressProjectiles(mission, config));
  return acceptProgress(progressed);
}

/**
 * Un déplacement vers `destination`, au plus de `unit.movement` pas le long du chemin le plus court
 * (AB-65) : la capacité de mouvement, déjà plafonnée par la météo, borne la progression, pas le
 * trajet. Le chemin et les refus ne reposent que sur ce que le camp acteur connaît (SF-02 §7) ; sur
 * l'état réel, un occupant non détecté interrompt le déplacement, qui est tout de même consommé
 * (SF-02.15) sans que l'occupant soit révélé. Retourne la mission déplacée et ce qu'il faut pour
 * décrire le déplacement.
 */
function walkToward(
  mission: MissionState,
  unit: Unit,
  destination: Hex,
  config: GameConfig,
  actor: Side,
):
  | { ok: true; state: MissionState; stop: Hex; interrupted: boolean; reached: boolean }
  | { ok: false; rejection: CommandResult } {
  const plan = planMove(knownBy(mission, actor, config), unit, destination, config);
  if (!plan.ok) {
    return {
      ok: false,
      rejection: reject('MOVE_REFUSED', MOVE_REFUSAL_MESSAGES[plan.reason], {
        moveRefusal: plan.reason,
      }),
    };
  }
  const { stop, interrupted } = checkMovedUnitPath(
    mission,
    unit,
    plan.path.slice(0, unit.movement + 1),
  );
  const reached = sameHex(stop, destination);
  const state = updateUnitInMission(mission, unit.id, {
    position: stop,
    activation: 'in_progress',
    hasMoved: true,
  });
  return { ok: true, state, stop, interrupted, reached };
}

/**
 * Déplacement d'une unité hostile, par l'IA (AB-42) : sans destination persistante, et sans
 * événement, car le journal du joueur ne montre jamais les actions cachées de l'IA (AB-41, SF-06 §5).
 */
export function moveHostileUnit(
  mission: MissionState,
  { unitId, destination }: { unitId: string; destination: Hex },
  config: GameConfig,
): CommandResult {
  const found = findOrderableUnit(mission, unitId, 'hostile');
  if ('rejection' in found) return found.rejection;
  const blocker = moveBlocker(mission.units, found.unit);
  if (blocker) return blockerRejection(blocker);
  const walked = walkToward(mission, found.unit, destination, config, 'hostile');
  return walked.ok ? acceptWithProgression(walked.state, [], config) : walked.rejection;
}

/**
 * Commande de Mobilité du joueur qui déplace une unité (AB-65). La destination persiste, sauf si
 * l'unité l'atteint : elle est alors immobilisée. Elle est conservée après une interruption. Une
 * seule commande de Mobilité par activation ; un refus ne consomme rien.
 */
function moveOwnUnit(
  mission: MissionState,
  unit: Unit,
  destination: Hex,
  order: MobilityOrder,
  config: GameConfig,
): CommandResult {
  const walked = walkToward(mission, unit, destination, config, 'friend');
  if (!walked.ok) return walked.rejection;
  const moved = updateUnitInMission(walked.state, unit.id, {
    destination: walked.reached ? null : destination,
    destinationUpdatedCycle:
      order === 'change_destination' ? mission.cycle : unit.destinationUpdatedCycle,
  });
  const event: GameEvent = {
    type: 'UNIT_MOVED',
    unitId: unit.id,
    shipClass: unit.shipClass,
    from: unit.position,
    to: walked.stop,
    cycle: mission.cycle,
    order,
    destination,
    ...(walked.interrupted && { interrupted: true as const }),
  };
  return acceptWithProgression(moved, [event], config);
}

/** « Poursuivre » : avance vers la destination actuelle, sans confirmation (AB-65). */
export function pursueDestination(
  mission: MissionState,
  { unitId }: { unitId: string },
  config: GameConfig,
): CommandResult {
  const found = findOrderableUnit(mission, unitId, 'friend');
  if ('rejection' in found) return found.rejection;
  const blocker = pursueBlocker(mission.units, found.unit);
  if (blocker) return blockerRejection(blocker);
  return moveOwnUnit(mission, found.unit, found.unit.destination as Hex, 'pursue', config);
}

/** « Modifier la destination » : nouvelle destination persistante et déplacement immédiat (AB-65). */
export function changeDestination(
  mission: MissionState,
  { unitId, destination }: { unitId: string; destination: Hex },
  config: GameConfig,
): CommandResult {
  const found = findOrderableUnit(mission, unitId, 'friend');
  if ('rejection' in found) return found.rejection;
  const blocker = moveBlocker(mission.units, found.unit);
  if (blocker) return blockerRejection(blocker);
  return moveOwnUnit(mission, found.unit, destination, 'change_destination', config);
}

/** « Immobiliser » : supprime la destination, sans déplacement ni confirmation (AB-65). */
export function immobilise(
  mission: MissionState,
  { unitId }: { unitId: string },
  config: GameConfig,
): CommandResult {
  const found = findOrderableUnit(mission, unitId, 'friend');
  if ('rejection' in found) return found.rejection;
  const { unit } = found;
  const blocker = immobiliseBlocker(mission.units, unit);
  if (blocker) return blockerRejection(blocker);
  const stopped = updateUnitInMission(mission, unit.id, {
    destination: null,
    destinationUpdatedCycle: null,
    activation: 'in_progress',
    hasMoved: true,
  });
  const event: GameEvent = {
    type: 'UNIT_IMMOBILISED',
    unitId: unit.id,
    shipClass: unit.shipClass,
    cycle: mission.cycle,
  };
  return acceptWithProgression(stopped, [event], config);
}

/**
 * Balayage (G-07.7, AB-25, AB-30) : résolu sur-le-champ, il consomme le créneau de détection de
 * l'unité (AB-58) même sans résultat, l'engage dans son activation et enregistre le cycle de l'usage : ce numéro
 * déclenche le délai de récupération (AB-34) et le bruit de l'émission (AB-33). Un refus ne
 * consomme rien.
 */
export function sweep(
  mission: MissionState,
  { unitId }: { unitId: string },
  config: GameConfig,
  actor: Side = 'friend',
): CommandResult {
  const found = findOrderableUnit(mission, unitId, actor);
  if ('rejection' in found) return found.rejection;
  const { unit } = found;
  const blocker = specialActionBlocker(mission.units, unit, 'sweep', mission.cycle, config);
  if (blocker) return blockerRejection(blocker);
  const swept = resolveSweep(mission, unit, config);
  const engaged = updateUnitInMission(swept.state, unitId, {
    ...recordSpecialAction(unit, 'sweep', mission.cycle),
    activation: 'in_progress',
  });
  return acceptWithProgression(engaged, swept.events, config);
}

/**
 * Projectile créé par un tir accepté (AB-47) : à la position du tireur, avec le trajet du plan et
 * le numéro de lancement suivant. Une torpille part avec toute son autonomie.
 */
function launchedProjectile(
  id: string,
  mission: MissionState,
  unit: Unit,
  weapon: WeaponKind,
  plan: ShotPlanAccepted,
  config: GameConfig,
): Projectile {
  return {
    id,
    launchNumber: mission.nextLaunchNumber,
    weapon,
    side: unit.side,
    launcherId: unit.id,
    launchCycle: mission.cycle,
    position: unit.position,
    aimedHex: plan.aimedHex,
    targetId: plan.targetId,
    onSuspectZone: plan.onSuspectZone,
    route: plan.route,
    tracking: false,
    heading: null,
    autonomyLeft: config.combat.weapons[weapon].autonomy,
    detected: false,
  };
}

/** Événement du journal d'un tir du camp ami : l'arme et la cible désignée, jamais l'état réel. */
function shotFiredEvent(
  mission: MissionState,
  unit: Unit,
  weapon: WeaponKind,
  target: ShotTarget,
  projectileId: string,
): GameEvent {
  return {
    type: 'SHOT_FIRED',
    cycle: mission.cycle,
    unitId: unit.id,
    shipClass: unit.shipClass,
    weapon,
    projectileId,
    contactId: target.contactId,
    ...(target.hex && { hex: target.hex }),
  };
}

/**
 * Tir d'un missile ou d'une torpille (G-07.1, AB-44 à AB-47) : il consomme le créneau tactique
 * (AB-58), même si le tir est manqué plus tard, avec un projectile créé et un stock de moins. Le tir est
 * résolu plus tard, par la progression des projectiles après la séquence (G-06.6). Un refus ne
 * consomme rien : ni action, ni stock, ni numéro de lancement. Le tir de l'IA est silencieux : le
 * journal du joueur ne le voit pas (AB-41).
 */
export function fire(
  mission: MissionState,
  { unitId, weapon, target }: { unitId: string; weapon: WeaponKind; target: ShotTarget },
  config: GameConfig,
  actor: Side = 'friend',
): CommandResult {
  const found = findOrderableUnit(mission, unitId, actor);
  if ('rejection' in found) return found.rejection;
  const { unit } = found;
  const kind = FIRE_ACTION[weapon];
  const blocker = specialActionBlocker(mission.units, unit, kind, mission.cycle, config);
  if (blocker) return blockerRejection(blocker);
  const plan = planShot(mission, unit, weapon, target, config);
  if (!plan.ok) {
    return reject('FIRE_REFUSED', labelEngine.fireRefusalMessages[plan.reason], {
      fireRefusal: plan.reason,
    });
  }
  // Identifiant du projectile : prochain numéro de ce type et de ce camp (AB-63).
  const taken = takeEntityId(mission.idCounters, weapon, unit.side);
  const projectile = launchedProjectile(taken.id, mission, unit, weapon, plan, config);
  const stock =
    weapon === 'missile' ? { missiles: unit.missiles - 1 } : { torpedoes: unit.torpedoes - 1 };
  // `recordSpecialAction` rend une copie complète de l'unité : le stock s'écrit donc après elle.
  const engaged = updateUnitInMission(mission, unitId, {
    ...recordSpecialAction(unit, kind, mission.cycle),
    ...stock,
    activation: 'in_progress',
  });
  const launched: MissionState = {
    ...engaged,
    projectiles: [...engaged.projectiles, projectile],
    nextLaunchNumber: mission.nextLaunchNumber + 1,
    idCounters: taken.counters,
  };
  return acceptWithProgression(
    launched,
    actor === 'friend' ? [shotFiredEvent(mission, unit, weapon, target, projectile.id)] : [],
    config,
  );
}

/**
 * Réparation (G-07, G-09 §3.1, AB-54) : remet en service, à coup sûr, le composant choisi, qui doit
 * être hors service. Elle consomme le créneau tactique de l'unité (AB-58), l'engage dans son activation et
 * lance le délai de récupération ; elle ne rend jamais de PV. Le journal du joueur ne voit que la
 * réparation de ses propres unités ; celle de l'IA est silencieuse (AB-41). Un refus ne consomme
 * rien.
 */
export function repair(
  mission: MissionState,
  { unitId, component }: { unitId: string; component: ComponentKind },
  config: GameConfig,
  actor: Side = 'friend',
): CommandResult {
  const found = findOrderableUnit(mission, unitId, actor);
  if ('rejection' in found) return found.rejection;
  const { unit } = found;
  const blocker = specialActionBlocker(mission.units, unit, 'repair', mission.cycle, config);
  if (blocker) return blockerRejection(blocker);
  if (!isDisabled(unit, component)) {
    return reject(
      'COMPONENT_NOT_DISABLED',
      labelEngine.commandRefusalMessages.COMPONENT_NOT_DISABLED,
    );
  }
  // `recordSpecialAction` rend une copie complète de l'unité : la liste des pannes s'écrit après elle.
  const repaired = updateUnitInMission(mission, unitId, {
    ...recordSpecialAction(unit, 'repair', mission.cycle),
    disabledComponents: unit.disabledComponents.filter((c) => c !== component),
    activation: 'in_progress',
  });
  const event: GameEvent = {
    type: 'COMPONENT_REPAIRED',
    cycle: mission.cycle,
    unitId,
    shipClass: unit.shipClass,
    component,
  };
  return acceptWithProgression(repaired, actor === 'friend' ? [event] : [], config);
}

/**
 * Déploiement d'un leurre (G-09 §4, AB-60) : pose un leurre du type choisi sur un hexagone d'eau à
 * portée de déploiement. Il consomme le créneau tactique (AB-58), un leurre du stock correspondant et
 * lance le délai de récupération commun aux deux types ; aucun composant n'est exigé. Un refus ne
 * consomme rien. Le déploiement hostile est silencieux (AB-41).
 */
export function deployDecoy(
  mission: MissionState,
  { unitId, weapon, hex }: { unitId: string; weapon: WeaponKind; hex: Hex },
  config: GameConfig,
  actor: Side = 'friend',
): CommandResult {
  const found = findOrderableUnit(mission, unitId, actor);
  if ('rejection' in found) return found.rejection;
  const { unit } = found;
  const blocker = specialActionBlocker(mission.units, unit, 'deploy_decoy', mission.cycle, config);
  if (blocker) return blockerRejection(blocker);
  if (unit.decoys[weapon] <= 0) {
    return reject('NO_DECOY', labelEngine.commandRefusalMessages.NO_DECOY);
  }
  if (!isDeployableHex(mission.map, unit, hex, config)) {
    return reject('DECOY_HEX_REFUSED', labelEngine.commandRefusalMessages.DECOY_HEX_REFUSED);
  }
  // `recordSpecialAction` rend une copie complète de l'unité : le stock s'écrit donc après elle.
  const engaged = updateUnitInMission(mission, unitId, {
    ...recordSpecialAction(unit, 'deploy_decoy', mission.cycle),
    decoys: { ...unit.decoys, [weapon]: unit.decoys[weapon] - 1 },
    activation: 'in_progress',
  });
  const taken = takeEntityId(mission.idCounters, 'decoy', unit.side);
  const placed: MissionState = {
    ...engaged,
    decoys: [...engaged.decoys, deployedDecoy(taken.id, unit, weapon, hex, mission.cycle, config)],
    idCounters: taken.counters,
  };
  const event: GameEvent = {
    type: 'DECOY_DEPLOYED',
    cycle: mission.cycle,
    decoyId: taken.id,
    unitId,
    shipClass: unit.shipClass,
    weapon,
    hex,
  };
  return acceptWithProgression(placed, actor === 'friend' ? [event] : [], config);
}

/**
 * Marque l'activation de l'unité comme achevée, sans rien clôturer (SF-03.1, SF-03.2). La clôture
 * du cycle et la réaction ennemie suivent dans `mission-commands.service.ts`.
 */
export function finishActivation(
  mission: MissionState,
  { unitId }: { unitId: string },
  _config: GameConfig,
  actor: Side = 'friend',
): CommandResult {
  const found = findOrderableUnit(mission, unitId, actor);
  if ('rejection' in found) return found.rejection;
  return accept(updateUnitInMission(mission, unitId, { activation: 'activated' }), []);
}
