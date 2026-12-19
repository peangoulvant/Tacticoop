import * as engine from '../engine';
import type { LogCategory, LogEntry, LogTone } from './logbook.types';

/*****************************
 *
 * PARTIE MISSIONS ET PRÉPARATION
 *
 *****************************/

/** Textes d'interface en français ; les identifiants du moteur restent en anglais. */
export const missionLabel: Record<engine.MissionKind, string> = {
  naval_combat: 'Lutte navale',
  escort: 'Escorte de porte-avions',
};

export const difficultyLabel: Record<engine.Difficulty, string> = {
  classic: 'Classique',
  expert: 'Expert',
};

export const terrainLabel: Record<engine.Terrain, string> = {
  deep_sea: 'Mer profonde',
  sea: 'Mer classique',
  coastal_sea: 'Mer côtière',
  beach: 'Plage',
  plain: 'Plaine',
  mountain: 'Montagne',
};

export const constraintLabel: Record<engine.Constraint, { name: string; effect: string }> = {
  limited_means: { name: 'Moyens limités', effect: 'Budget ramené à 70 points' },
  limited_ammo: { name: 'Stocks de munitions limités', effect: 'Dotations initiales −30 %' },
  degraded_sensors: { name: 'Capteurs dégradés', effect: 'Portée de détection −20 %' },
  bad_weather: { name: 'Météo défavorable', effect: 'Déplacement plafonné à 2 hexagones' },
};

export const briefing: Record<
  engine.MissionKind,
  { context: string; objective: string; victory: string; defeat: string }
> = {
  naval_combat: {
    context: 'Une force navale alliée doit affronter une flotte ennemie dont rien n’est connu.',
    objective: 'Éliminer la flotte ennemie',
    victory: 'Le dernier navire ennemi est détruit.',
    defeat: 'Toutes les unités alliées sont détruites.',
  },
  escort: {
    context: 'Un porte-avions fourni par le scénario doit traverser une zone contestée.',
    objective: 'Protéger le porte-avions jusqu’à l’arrivée',
    victory: 'Le porte-avions atteint l’arrivée en état opérationnel.',
    defeat: 'Le porte-avions ou tous les navires d’escorte sont détruits.',
  },
};

export function errorMessage(error: engine.GameError): string {
  return error.message;
}

/*****************************
 *
 * PARTIE PORTE-AVIONS
 *
 *****************************/

/** Nom de chaque ordre de navigation du porte-avions (G-03.2.3). */
export const carrierOrderLabel: Record<engine.CarrierOrderKind, string> = {
  [engine.CarrierOrderKind.CONTINUE]: 'Poursuivre',
  [engine.CarrierOrderKind.STOP]: 'Stopper',
  [engine.CarrierOrderKind.REROUTE]: 'Modifier l’itinéraire',
};

/** Ce que fait le porte-avions en fin de cycle, affiché sur sa fiche (SF-03.15). */
export const carrierModeLabel: Record<engine.CarrierMode, string> = {
  [engine.CarrierOrderKind.CONTINUE]: 'Poursuit sa route vers B',
  [engine.CarrierOrderKind.STOP]: 'À l’arrêt',
};

/** Textes de l'interface de navigation du porte-avions (SF-03 §5). */
export const carrierText = {
  title: 'Navigation',
  quotaFree: 'Un ordre peut être donné ce cycle.',
  quotaUsed: 'Ordre de navigation déjà donné ce cycle.',
  chooseWaypoint: 'Choisissez un point de passage sur la carte.',
  confirm: 'Confirmer',
  cancel: 'Annuler',
  finalOrder:
    'Toutes les activations sont terminées : donnez un ordre de navigation du porte-avions ou clôturez le cycle.',
  giveOrder: 'Donner un ordre',
  closeCycle: 'Clôturer le cycle',
  endCycleDuringFinalOrder:
    'Utilisez « Clôturer le cycle » : plus aucune activation n’est possible.',
  victoryTitle: 'Mission réussie',
  victoryText: 'Le porte-avions est arrivé à destination.',
  defeatTitle: 'Mission perdue',
  newGame: 'Nouvelle partie',
};

/** Point de passage actif du porte-avions, ou mention de son absence. */
export function carrierWaypointLabel(waypoint: engine.Hex | null): string {
  return waypoint
    ? `Point de passage : (${waypoint.col}, ${waypoint.row})`
    : 'Aucun point de passage';
}

/** Consigne de la barre de confirmation d'un ordre de navigation en préparation. */
export function carrierDraftLabel(
  kind: engine.CarrierOrderKind,
  waypoint: engine.Hex | null,
  refusal: engine.WaypointRefusal | null,
): string {
  if (refusal) return engine.WAYPOINT_REFUSAL_MESSAGES[refusal];
  if (kind === engine.CarrierOrderKind.REROUTE && !waypoint) return carrierText.chooseWaypoint;
  return `Ordre « ${carrierOrderLabel[kind]} » : confirmez pour l’exécuter.`;
}

/** Message neutre d'un déplacement interrompu par un obstacle inconnu : l'obstacle n'est pas révélé (SF-02 §7). */
const interruptedMoveText = 'Déplacement interrompu';

/*****************************
 *
 * PARTIE CONTACTS
 *
 *****************************/

/** Coordonnées d'une liste d'hexagones, dans l'ordre reçu, au format du journal. */
function coordinatesLabel(hexes: readonly engine.Hex[]): string {
  return hexes.map((hex) => `(${hex.col}, ${hex.row})`).join(' ');
}

/** Libellé générique d'une zone suspecte : aucun identifiant public, le `C-n` reste interne (AB-63). */
export const suspectZoneLabel = 'Zone suspecte';

/**
 * Centre d'une zone approximative, moyenne arrondie de ses cases : il distingue deux zones sans
 * désigner la cible (AB-20). Exemple : « (12, 7) ».
 */
function zoneCenterLabel(zone: readonly engine.Hex[]): string {
  const mean = (values: number[]) => Math.round(values.reduce((a, b) => a + b, 0) / values.length);
  return hexLabel({ col: mean(zone.map((h) => h.col)), row: mean(zone.map((h) => h.row)) });
}

/**
 * Zone suspecte telle que la liste des cibles la distingue des autres : cycle de détection et centre
 * de la zone, sans identifiant (AB-63). Exemple : « Zone suspecte, détectée au cycle 3, centre (12, 7) ».
 */
export function suspectZoneDetail(zone: engine.SuspectContact): string {
  return `${suspectZoneLabel}, détectée au cycle ${zone.cycle}, centre ${zoneCenterLabel(zone.zone)}`;
}

/**
 * Action du journal pour un contact de veille (AB-21), l'unité étant « Veille » : « zone suspecte »
 * et « zone approximative », toutes les cases citées, sans identifiant ni jamais la cible (AB-63).
 */
export function contactActionLabel(
  event: Extract<engine.GameEvent, { type: 'CONTACT_DETECTED' }>,
): string {
  return `zone suspecte détectée, zone approximative ${coordinatesLabel(event.zone)}`;
}

/** Type de navire révélé par un balayage : frégate ou sous-marin, jamais la classe (AB-25). */
const contactTargetLabel: Record<engine.ContactTargetType, string> = {
  frigate: 'frégate',
  submarine: 'sous-marin',
  carrier: 'porte-avions',
};

/** Légende d'une case appartenant à un contact : zone suspecte (AB-23) ou navire identifié (AB-30). */
export function contactCaption(contact: engine.ObservedContact): string {
  if (contact.kind === 'suspect') {
    return `${suspectZoneLabel} (zone approximative de ${contact.zone.length} hexagones, détectée au cycle ${contact.cycle})`;
  }
  const { col, row } = contact.position;
  const old = contact.stale ? ' (ancien)' : '';
  return `Contact identifié ${contact.unitId} : ${contactTargetLabel[contact.targetType]}, position exacte (${col}, ${row}), détecté au cycle ${contact.cycle}${old}`;
}

/** Navires identifiés par un balayage, au format du journal : « H003, sous-marin en (14, 22) ». */
function identificationsLabel(identified: readonly engine.Identification[]): string {
  return identified
    .map(
      (item) =>
        `${item.unitId}, ${contactTargetLabel[item.targetType]} en (${item.position.col}, ${item.position.row})`,
    )
    .join(' ; ');
}

/**
 * Action du journal pour un balayage (AB-28), l'unité émettrice étant dans sa propre colonne :
 * toujours une entrée, réussie ou non. Les mots sont les mêmes pour une première identification et
 * une actualisation ; ni cible réelle ni zone retirée.
 */
export function sweepActionLabel(
  event: Extract<engine.GameEvent, { type: 'SWEEP_PERFORMED' }>,
): string {
  const { identified } = event;
  if (identified.length === 0) return 'balayage, aucun nouveau contact';
  const noun = identified.length > 1 ? 'contacts identifiés' : 'contact identifié';
  return `balayage, ${noun} ${identificationsLabel(identified)}`;
}

/*****************************
 *
 * PARTIE BALAYAGE
 *
 *****************************/

/** Textes de l'action « Balayage » (AB-30). */
export const sweepText = {
  button: 'Balayage',
  title: 'Cherche les navires hostiles à portée',
  confirm: 'Confirmer',
  cancel: 'Annuler',
  unavailable: 'Balayage indisponible',
  noNewContact: 'Aucun nouveau contact',
  identified: 'Contact identifié',
  identifiedSeveral: 'Contacts identifiés',
};

/** Consigne de la barre de confirmation d'un balayage en préparation. */
export function sweepDraftLabel(unitLabel: string, range: number, cells: number): string {
  const plural = range > 1 ? 's' : '';
  return `${unitLabel} : balayage, portée ${range} hexagone${plural} (${cells} cases surlignées). Confirmez pour le lancer.`;
}

/** Info-bulle du bouton pendant la récupération du balayage : le cycle où il redevient possible (AB-34). */
export function sweepCooldownLabel(availableFrom: number): string {
  return `${sweepText.unavailable} : en récupération, de nouveau possible au cycle ${availableFrom}.`;
}

/** Retour explicite d'un balayage, affiché 4 secondes : identification ou absence de résultat. */
export function sweepResultLabel(identified: number): string {
  if (identified === 0) return sweepText.noNewContact;
  return identified > 1 ? sweepText.identifiedSeveral : sweepText.identified;
}

/*****************************
 *
 * PARTIE CATÉGORIES D'ACTIONS
 *
 *****************************/

/** Titres des groupes de commandes de la fiche d'unité (AB-58) et mention d'un créneau déjà pris. */
export const commandGroupText = {
  mobility: 'Mobilité',
  detection: 'Détection',
  tactical: 'Tactique',
  attack: 'Attaque',
  defense: 'Défense',
  done: 'Fait',
  tacticalRule: 'Une seule action Tactique par activation : attaque ou défense.',
  tacticalHint: 'Choisir 1 mode par activation',
  detectionSubtitle: 'Rechercher des contacts dans la zone',
};

/** Statut de mobilité d'une unité alliée (AB-65), affiché dans le groupe Mobilité. */
export const mobilityStatusText: Record<engine.MobilityStatus, string> = {
  immobilised: 'Immobilisé',
  destination_updated: 'Destination mise à jour',
  pursuing: 'Poursuite de sa destination actuelle',
};

/** Textes des trois commandes de Mobilité (AB-65). */
export const mobilityCommandText = {
  pursue: 'Poursuivre',
  changeDestination: 'Modifier la destination',
  immobilise: 'Immobiliser',
} as const;

/** Sous-titre du groupe Mobilité : le déplacement maximal par activation (contraintes comprises). */
export function mobilitySubtitle(movement: number): string {
  return `Max. ${movement} hexagone${movement > 1 ? 's' : ''} par activation`;
}

/**
 * Motif affiché quand le créneau d'une action est déjà pris pendant l'activation : un texte par
 * créneau, plus clair que le message générique du moteur (le code de refus est le même, AB-58).
 */
export const slotUsedText: Record<engine.ActionSlot, string> = {
  detection: 'Le balayage a déjà été fait pendant cette activation.',
  tactical: commandGroupText.tacticalRule,
};

/*****************************
 *
 * PARTIE RÉPARATION
 *
 *****************************/

/** Textes de l'action « Réparer » (AB-54). */
export const repairText = {
  button: 'Réparer',
  title: 'Remet en service un composant hors service, sans rendre de PV',
  component: 'Composant',
  confirm: 'Confirmer',
  cancel: 'Annuler',
  unavailable: 'Réparation indisponible',
};

/** Consigne de la barre de confirmation d'une réparation en préparation. */
export function repairDraftLabel(unitLabel: string): string {
  return `${unitLabel} : réparation, choisissez le composant à remettre en service.`;
}

/** Info-bulle du bouton pendant la récupération de la réparation : le cycle où elle redevient possible. */
export function repairCooldownLabel(availableFrom: number): string {
  return `${repairText.unavailable} : en récupération, de nouveau possible au cycle ${availableFrom}.`;
}

/** Retour explicite d'une réparation, affiché 4 secondes. Exemple : « Capteurs de détections : de nouveau en service ». */
export function repairResultLabel(component: engine.ComponentKind): string {
  return `${componentLabel[component]} : de nouveau en service`;
}

/*****************************
 *
 * PARTIE LEURRE
 *
 *****************************/

/** Textes de l'action « Déployer leurre » (AB-60). */
export const decoyText = {
  button: 'Déployer leurre',
  title:
    'Pose un leurre sur un hexagone d’eau proche : il détourne les projectiles ennemis de son type',
  type: 'Type de leurre',
  confirm: 'Confirmer le leurre',
  cancel: 'Annuler',
  unavailable: 'Leurre indisponible',
  noStock: 'Plus aucun leurre en stock.',
  chooseHex: 'Choisissez un hexagone surligné sur la carte.',
};

/** Consigne de la barre de confirmation d'un leurre en préparation. */
export function decoyDraftLabel(unitLabel: string): string {
  return `${unitLabel} : leurre, choisissez le type puis un hexagone d’eau sur la carte.`;
}

/** Option de type de leurre, avec le stock restant. Exemple : « Antimissile (3 en stock) ». */
export function decoyOptionLabel(weapon: engine.WeaponKind, stock: number): string {
  const kind = decoyKindLabel[weapon];
  return `${kind.charAt(0).toUpperCase()}${kind.slice(1)} (${stock} en stock)`;
}

/** Info-bulle du bouton pendant la récupération du leurre : le cycle où il redevient possible. */
export function decoyCooldownLabel(availableFrom: number): string {
  return `${decoyText.unavailable} : en récupération, de nouveau possible au cycle ${availableFrom}.`;
}

/** Retour explicite d'un déploiement, affiché 4 secondes. Exemple : « Leurre antimissile déployé ». */
export function decoyResultLabel(weapon: engine.WeaponKind): string {
  return `Leurre ${decoyKindLabel[weapon]} déployé`;
}

/** Légende d'un leurre sur la carte, selon son camp et son type. */
export function decoyCaption(decoy: engine.ObservedDecoy): string {
  const camp = decoy.side === 'friend' ? 'allié' : 'ennemi';
  return `leurre ${decoyKindLabel[decoy.weapon]} ${camp} ${decoy.id}`;
}

/** Textes de la fiche d'un leurre sélectionné (AB-60). */
export const decoyPanelText = {
  status: 'Statut',
  active: 'ACTIVE',
  source: 'Source',
  unknownSource: 'Inconnue',
  remaining: 'Durée restante',
  previousView: 'Vue précédente',
  nextView: 'Vue suivante',
};

/** Cycles d'existence restants d'un leurre. Exemple : « 3 cycles », « 1 cycle ». */
export function decoyCyclesLabel(cycles: number): string {
  return `${cycles} cycle${cycles > 1 ? 's' : ''}`;
}

/** Titre de la fiche d'un leurre, avec son identifiant. Exemple : « Leurre antitorpille L-F001 ». */
export function decoyTitle(weapon: engine.WeaponKind, id: string): string {
  return `Leurre ${decoyKindLabel[weapon]} ${id}`;
}

/**
 * Source d'un leurre, telle que le joueur la connaît : la classe de son bâtiment pour un leurre
 * allié, le type du navire si le déployeur adverse est identifié (jamais sa classe, AB-25), sinon
 * « Inconnue ».
 */
export function decoySourceLabel(source: engine.DecoySource): string {
  if (!source) return decoyPanelText.unknownSource;
  if ('shipClass' in source) return shipLabelOf(source.shipClass);
  const type = contactTargetLabel[source.targetType];
  return `${type.charAt(0).toUpperCase()}${type.slice(1)} hostile`;
}

/** Stocks défensifs de la fiche d'unité (SF-05 §4) : leurres par type et munitions de défense automatique. */
export const defenseStockLabel = {
  missileDecoys: 'Leurres antimissile',
  torpedoDecoys: 'Leurres antitorpille',
  defenseAmmo: 'Défense automatique',
};

/*****************************
 *
 * PARTIE TIR
 *
 *****************************/

/** Textes des actions « Tirer un missile » et « Tirer une torpille » (AB-44, AB-45). */
export const fireText = {
  confirm: 'Confirmer le tir',
  cancel: 'Annuler',
  target: 'Cible',
  targetToChoose: 'cible à choisir',
  noTarget: 'Aucune cible à portée.',
  unavailable: 'Tir indisponible',
  hexToChoose: 'hexagone à choisir sur la carte',
};

/** Libellés des boutons et noms d'arme (« missile », « torpille ») de l'interface de tir. */
export const fireButtonLabel: Record<engine.WeaponKind, string> = {
  missile: 'Tirer un missile',
  torpedo: 'Tirer une torpille',
};

/** Info-bulle du bouton de tir quand il est actif. */
export const fireButtonTitle: Record<engine.WeaponKind, string> = {
  missile: 'Tire un missile sur un contact identifié ou une zone suspecte',
  torpedo: 'Tire une torpille sur un contact identifié ou une zone suspecte',
};

/** Avertissements de ligne de tir affichés avant la confirmation (AB-45) : le tir reste possible. */
export const fireWarningLabel: Record<engine.ShotWarning, string> = {
  FRIENDLY_ON_AIMED_HEX: 'Attention : une unité alliée occupe la case visée, elle sera touchée.',
  FRIENDLY_ON_ROUTE:
    'Attention : la route de la torpille croise une unité alliée, qui peut être touchée.',
};

/** Cible d'un tir telle que la barre la récapitule : contact identifié, ou zone et hexagone choisi. */
export function fireTargetLabel(
  candidate: engine.ShotCandidate | undefined,
  contact: engine.ObservedContact | undefined,
  hex: engine.Hex | null,
): string {
  if (!candidate || !contact) return fireText.targetToChoose;
  if (contact.kind === 'identified') {
    return `contact ${contact.unitId} (${contactTargetLabel[contact.targetType]})`;
  }
  const zone = suspectZoneDetail(contact).toLowerCase();
  return hex ? `${zone}, hexagone ${hexLabel(hex)}` : `${zone}, ${fireText.hexToChoose}`;
}

/** Libellé d'une option de la liste des cibles. */
export function fireOptionLabel(contact: engine.ObservedContact): string {
  return contact.kind === 'identified'
    ? `${contact.unitId} — ${contactTargetLabel[contact.targetType]} identifié`
    : suspectZoneDetail(contact);
}

/** Récapitulatif de la barre de confirmation d'un tir (AB-45) : arme, cible ou zone, stock. */
export function fireDraftLabel(
  unitLabel: string,
  weapon: engine.WeaponKind,
  stock: number,
  target: string,
): string {
  const remaining = stock > 1 ? `${stock} restants` : `${stock} restant`;
  return `${unitLabel} : ${weaponLabel[weapon]}, ${target} (${remaining})`;
}

/** Retour explicite d'un tir confirmé, affiché 4 secondes : le résultat viendra au journal. */
export const fireResultLabel: Record<engine.WeaponKind, string> = {
  missile: 'Missile lancé',
  torpedo: 'Torpille lancée',
};

/** Légende d'une case portant une épave (AB-52) : le camp du navire détruit, jamais sa classe. */
export function wreckCaption(side: engine.Side): string {
  return side === 'friend' ? 'épave d’un navire allié' : 'épave d’un navire hostile';
}

/** Statut d'un projectile, en toutes lettres (AB-51). */
const projectileStatusLabel: Record<engine.ProjectileStatus, string> = {
  targeted: 'en route vers sa cible',
  searching: 'recherche sa cible',
  unknown: 'cible inconnue',
};

/** Textes de la fiche d'un projectile sélectionné (AB-63) : seulement ce que le joueur connaît (AB-49). */
export const projectilePanelText = {
  camp: 'Camp',
  status: 'Statut',
  position: 'Position',
  route: 'Tracé restant',
  unknownRoute: 'Inconnu',
};

/** Titre de la fiche d'un projectile, avec son identifiant. Exemple : « Torpille TPL-H001 ». */
export function projectileTitle(projectile: engine.ObservedProjectile): string {
  const weapon = weaponLabel[projectile.weapon];
  return `${weapon.charAt(0).toUpperCase()}${weapon.slice(1)} ${projectile.id}`;
}

/** Camp d'un projectile, tel que la fiche l'écrit. */
export function projectileCampLabel(side: engine.Side): string {
  return side === 'friend' ? 'Allié' : 'Hostile';
}

/** Statut d'un projectile pour la fiche. Exemple : « En route vers sa cible ». */
export function projectileStatusText(status: engine.ProjectileStatus): string {
  const text = projectileStatusLabel[status];
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
}

/** Tracé restant d'un projectile : connu pour les siens seulement, « Inconnu » pour un projectile adverse. */
export function projectileRouteLabel(projectile: engine.ObservedProjectile): string {
  const cells = projectile.route.length;
  if (projectile.side !== 'friend' || cells === 0) return projectilePanelText.unknownRoute;
  return `${cells} hexagone${cells > 1 ? 's' : ''}`;
}

/** Légende d'un projectile (info-bulle, case sélectionnée) : « missile allié P-2 — en route vers sa cible ». */
export function projectileCaption(projectile: engine.ObservedProjectile): string {
  const camp = projectile.side === 'friend' ? 'allié' : 'hostile';
  return `${weaponLabel[projectile.weapon]} ${camp} ${projectile.id} — ${projectileStatusLabel[projectile.status]}`;
}

/*****************************
 *
 * PARTIE UNITÉS
 *
 *****************************/

/** État d'activation affiché sur les fiches ; le porte-avions n'en a pas (SF-03.6). */
export const activationLabel: Record<Exclude<engine.ActivationStatus, 'not_activable'>, string> = {
  available: 'Disponible',
  in_progress: 'En cours',
  activated: 'Activée',
};

/*****************************
 *
 * PARTIE SAUVEGARDE
 *
 *****************************/

/** Sauvegarde automatique et reprise de la partie en cours (AB-08). */
export const saveText = {
  resumeTitle: 'Une partie est en cours',
  resume: 'Reprendre la partie en cours',
  newGame: 'Nouvelle partie',
  savedAt: (time: string) => `Sauvegardée à ${time}`,
  writeFailed: 'Sauvegarde impossible : la partie continue mais ne sera pas conservée',
};

/** Description de la partie sauvegardée : mission, cycle, date et heure locales. */
export function savedGameSummary(
  mission: engine.MissionKind,
  cycle: number,
  savedAt: Date,
): string {
  const date = savedAt.toLocaleDateString('fr-FR');
  return `${missionLabel[mission]} — cycle ${cycle} — ${date} à ${savedTime(savedAt)}`;
}

/** Heure locale au format HH:MM. */
export function savedTime(date: Date): string {
  return date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

/*****************************
 *
 * PARTIE JOURNAL DE BORD
 *
 *****************************/

/** Un événement du moteur d'un type donné. */
type EventOf<T extends engine.GameEvent['type']> = Extract<engine.GameEvent, { type: T }>;

/** Nom d'une classe de bâtiment, tel qu'affiché au joueur (« Frégate DA »). */
function shipLabelOf(shipClass: engine.ShipClass): string {
  return engine.defaultConfig.ships[shipClass].label;
}

/** Intitulé d'une unité alliée dans les panneaux et la liste : identifiant et classe. Exemple : « F002 · Frégate DA ». */
export function unitHeading(unit: { id: string; shipClass: engine.ShipClass }): string {
  return `${unit.id} · ${shipLabelOf(unit.shipClass)}`;
}

/** Unité alliée citée dans un texte : identifiant et classe connue. Exemple : « F002 (Frégate DA) ». */
export function unitWithClass(unitId: string, shipClass: engine.ShipClass): string {
  return `${unitId} (${shipLabelOf(shipClass)})`;
}

/** Coordonnées d'une case au format du journal : « (3, 7) ». */
export function hexLabel(hex: engine.Hex): string {
  return `(${hex.col}, ${hex.row})`;
}

/** Contenu d'une entrée du journal, sans le cycle (porté par l'événement lui-même). */
type LogContent = Omit<LogEntry, 'cycle'>;

/** Identifiant du navire hostile identifié, par contact (voir `logEntries`). */
type IdentifiedUnits = ReadonlyMap<string, string>;

/** Nom de chaque catégorie, affiché dans la colonne « Type » du journal. */
export const logCategoryLabel: Record<LogCategory, string> = {
  detection: 'Détection',
  fire: 'Tir',
  impact: 'Impact',
  destruction: 'Destruction',
  navigation: 'Navigation',
  systems: 'Systèmes',
  mission: 'Mission',
};

/**
 * Mention lue par les lecteurs d'écran pour l'effet d'une ligne, afin que la couleur (vert ou rouge)
 * ne soit pas le seul signal ; vide pour une ligne neutre (AB-56).
 */
export const logToneLabel: Record<LogTone, string> = {
  favorable: 'Favorable',
  unfavorable: 'Défavorable',
  neutral: '',
};

/** Unité nommée « Veille » pour un contact détecté par l'observation passive (AB-21). */
const watchUnit = 'Veille';

/**
 * Texte d'un déplacement du joueur (AB-65) : commande, destination, trajet effectif, et
 * « destination atteinte » quand `to` égale `destination`, sans événement à part.
 * Exemple : poursuite de (3, 4) à (4, 4) avec destination (4, 4) → « poursuite vers D5 : de … ».
 */
function describeMove(event: EventOf<'UNIT_MOVED'>): string {
  const verb = event.order === 'pursue' ? 'poursuite de la destination' : 'nouvelle destination';
  const path = `de ${hexLabel(event.from)} à ${hexLabel(event.to)}`;
  const outcome = event.interrupted
    ? `${interruptedMoveText.toLowerCase()}, ${path}`
    : engine.sameHex(event.to, event.destination)
      ? `${path}, destination atteinte`
      : path;
  return `${verb} ${hexLabel(event.destination)} : ${outcome}`;
}

/**
 * Entrée du journal de chaque type d'événement (catalogue provisoire, D-11) : catégorie, effet pour
 * le joueur, unité et action. Le type `Record` oblige à décrire **tous** les événements : ajouter un
 * `GameEvent` sans son entrée ne compile pas. Les entrées ne révèlent jamais d'information cachée
 * (SF-07 §3) : la colonne « Unité » ne nomme que des unités alliées ou « Veille ».
 *
 * Exemple : `UNIT_MOVED` de (2, 4) à (3, 4) pour une FREMM donne l'unité « FREMM multimission » et
 * l'action « déplacement de (2, 4) vers (3, 4) ».
 */
const eventDescribers: {
  [T in engine.GameEvent['type']]: (event: EventOf<T>, identified: IdentifiedUnits) => LogContent;
} = {
  MISSION_LAUNCHED: (event) => ({
    category: 'mission',
    tone: 'neutral',
    unit: null,
    action: `Mission lancée : ${missionLabel[event.mission]}`,
  }),
  UNIT_MOVED: (event) => ({
    category: 'navigation',
    tone: 'neutral',
    unit: event.unitId,
    action: describeMove(event),
  }),
  UNIT_IMMOBILISED: (event) => ({
    category: 'navigation',
    tone: 'neutral',
    unit: event.unitId,
    action: 'immobilisation, destination supprimée',
  }),
  CYCLE_STARTED: (event) => ({
    category: 'mission',
    tone: 'neutral',
    unit: null,
    action: `Ouverture du cycle ${event.cycle}`,
  }),
  CARRIER_ORDERED: (event) => ({
    category: 'navigation',
    tone: 'neutral',
    unit: event.unitId,
    action: `ordre « ${carrierOrderLabel[event.order.kind]} »`,
  }),
  CARRIER_MOVED: (event) => ({
    category: 'navigation',
    tone: 'neutral',
    unit: event.unitId,
    action: `navigation de ${hexLabel(event.from)} vers ${hexLabel(event.to)}`,
  }),
  CONTACT_DETECTED: (event) => ({
    category: 'detection',
    tone: 'neutral',
    unit: watchUnit,
    action: contactActionLabel(event),
  }),
  SWEEP_PERFORMED: (event) => ({
    category: 'detection',
    tone: 'neutral',
    unit: event.unitId,
    action: sweepActionLabel(event),
  }),
  SHOT_FIRED: (event, identified) => ({
    category: 'fire',
    tone: 'neutral',
    unit: event.unitId,
    action: shotFiredLabel(event, identified),
  }),
  PROJECTILE_DETECTED: (event) => ({
    category: 'detection',
    tone: 'neutral',
    unit: null,
    action: `Projectile détecté : ${weaponLabel[event.weapon]} ${event.projectileId} en ${hexLabel(event.position)}`,
  }),
  PROJECTILE_IMPACT: impactEntry,
  PROJECTILE_NEUTRALISED: (event) => ({
    category: 'impact',
    tone: 'neutral',
    unit: null,
    action: neutralisedLabel[event.weapon](event.projectileId),
  }),
  DECOY_DEPLOYED: (event) => ({
    category: 'systems',
    tone: 'neutral',
    unit: event.unitId,
    action: `leurre ${decoyKindLabel[event.weapon]} ${event.decoyId} déployé en ${hexLabel(event.hex)}`,
  }),
  DECOY_DIVERTED: (event) => ({
    category: 'fire',
    tone: 'favorable',
    unit: null,
    action: `${divertedLabel[event.weapon](event.projectileId)} par le leurre ${event.decoyId} de ${shipLabelOf(event.shipClass)}`,
  }),
  PROJECTILE_SIGNAL_LOST: (event) => ({
    category: 'impact',
    tone: 'unfavorable',
    unit: event.unitId,
    action: `signal perdu, le ${weaponLabel[event.weapon]} ${event.projectileId} (lancé par ${shipLabelOf(event.shipClass)}) a probablement été neutralisé par l'adversaire`,
  }),
  INTERCEPTION_ATTEMPTED: (event) =>
    event.intercepted
      ? {
          category: 'fire',
          tone: 'favorable',
          unit: null,
          action: `Un missile ennemi ${event.projectileId} a été neutralisé par ${unitWithClass(event.unitId, event.shipClass)}`,
        }
      : {
          category: 'fire',
          tone: 'neutral',
          unit: event.unitId,
          action: `défense antimissile : missile ${event.projectileId} non intercepté`,
        },
  COMPONENT_REPAIRED: (event) => ({
    category: 'systems',
    tone: 'favorable',
    unit: event.unitId,
    action: `${componentLabel[event.component].toLowerCase()} de nouveau en service`,
  }),
  HULL_DAMAGED: hullDamagedEntry,
  MISSION_WON: (event) => ({
    category: 'mission',
    tone: 'favorable',
    unit: null,
    action: `Mission réussie : ${victoryCauseLabel[event.cause]}`,
  }),
  MISSION_LOST: (event) => ({
    category: 'mission',
    tone: 'unfavorable',
    unit: null,
    action: `Mission perdue : ${defeatCauseLabel[event.cause]}`,
  }),
};

/*****************************
 *
 * PARTIE COMBAT : tirs, projectiles, résultat de mission
 *
 *****************************/

/** Nom des quatre composants d'un navire (G-09 §3.1), pour la fiche d'unité et le journal. */
export const componentLabel: Record<engine.ComponentKind, string> = {
  'propeller-shaft': 'Arbre de transmission',
  sensors: 'Capteurs de détections',
  'weapon-system': 'Système d’armements',
  hull: 'Structure du navire',
};

/** Titre du panneau d'état des composants d'une unité (SF-03.6). */
export const componentPanelTitle = 'État des systèmes';

/** État d'un composant, en deux lettres sur la fiche : en service (OK) ou hors service (HS). */
export const componentStateText = { working: 'OK', disabled: 'HS' };

/** Phrase accessible d'un composant et de son état. Exemple : « Capteurs de détections hors service ». */
export function componentStateLabel(component: engine.ComponentKind, disabled: boolean): string {
  return `${componentLabel[component]} ${disabled ? 'hors service' : 'en service'}`;
}

/** Arme tirée, au masculin ou au féminin selon l'usage du journal. */
const weaponLabel: Record<engine.WeaponKind, string> = {
  missile: 'missile',
  torpedo: 'torpille',
};

/**
 * Projectile resté sans effet, accordé avec l'arme : tir manqué ou aucune cible rencontrée, que le
 * joueur ne peut volontairement pas distinguer (brouillard de guerre, AB-49).
 */
const neutralisedLabel: Record<engine.WeaponKind, (projectileId: string) => string> = {
  missile: (id) => `Le missile ${id} est resté sans effet`,
  torpedo: (id) => `La torpille ${id} est restée sans effet`,
};

/** Type de leurre selon le projectile qu'il détourne (AB-60). */
const decoyKindLabel: Record<engine.WeaponKind, string> = {
  missile: 'antimissile',
  torpedo: 'antitorpille',
};

/** Projectile adverse détourné par un leurre allié, phrase du journal accordée à l'arme (AB-60). */
const divertedLabel: Record<engine.WeaponKind, (projectileId: string) => string> = {
  missile: (id) => `Le missile ennemi ${id} a été dévié`,
  torpedo: (id) => `La torpille ennemie ${id} a été déviée`,
};

/** Cause d'une victoire, affichée avec le résultat (G-13.2 Q2). */
const victoryCauseLabel: Record<engine.VictoryCause, string> = {
  carrier_arrived: 'Le porte-avions est arrivé à destination.',
  hostile_fleet_destroyed: 'La flotte ennemie est détruite.',
};

/** Cause d'une défaite, affichée avec le résultat (G-13.2 Q2). */
const defeatCauseLabel: Record<engine.DefeatCause, string> = {
  all_units_destroyed: 'Toutes vos unités sont détruites.',
  carrier_destroyed: 'Le porte-avions est détruit.',
  all_escorts_destroyed: 'Tous les navires d’escorte sont détruits.',
};

/** Cause du résultat d'une mission terminée, telle qu'affichée sur le bandeau (G-13.2 Q2). */
export function resultCauseText(mission: engine.MissionState): string {
  const cause = mission.outcomeCause;
  if (!cause) return '';
  return mission.outcome === 'victory'
    ? victoryCauseLabel[cause as engine.VictoryCause]
    : defeatCauseLabel[cause as engine.DefeatCause];
}

/** Action d'un tir du camp ami : « tir de torpille TPL-F001 sur une zone suspecte, hexagone choisi (4, 3) ». */
function shotFiredLabel(event: EventOf<'SHOT_FIRED'>, identified: IdentifiedUnits): string {
  const shot = `tir de ${weaponLabel[event.weapon]} ${event.projectileId}`;
  if (event.hex) return `${shot} sur une zone suspecte, hexagone choisi ${hexLabel(event.hex)}`;
  const target = identified.get(event.contactId);
  // Invariant : un contact identifié naît d'un balayage ami, toujours journalisé avec lui (AB-28).
  if (!target)
    throw new Error(`Tir ${event.projectileId} : contact sans identification au journal`);
  return `${shot} sur le contact ${target}`;
}

/** Arme en sujet de phrase, accordée : « Un missile », « Une torpille ». */
const weaponSubject: Record<engine.WeaponKind, string> = {
  missile: 'Un missile',
  torpedo: 'Une torpille',
};

/**
 * Impact : l'arme est le sujet, la cible alliée est nommée par son identifiant et sa classe, ou
 * « un navire hostile » sans autre détail (AB-49, AB-52).
 * Exemple : « Un missile MSL-H001 a manqué la cible F002 (FREMM multimission) ».
 */
function impactLabel(event: EventOf<'PROJECTILE_IMPACT'>): string {
  const subject = `${weaponSubject[event.weapon]} ${event.projectileId}`;
  const verb = { hit: 'a touché', missed: 'a manqué', destroyed: 'a détruit' }[event.result];
  if (event.victim.side === 'hostile') return `${subject} ${verb} un navire hostile`;
  const { unitId, shipClass } = event.victim;
  const text = `${subject} ${verb} la cible ${unitWithClass(unitId, shipClass)}`;
  return event.componentDisabled
    ? `${text} : ${componentLabel[event.componentDisabled].toLowerCase()} hors service`
    : text;
}

/**
 * Action décrivant la perte de PV de la coque hors service à la clôture du cycle (AB-54), avec la
 * destruction du navire le cas échéant. Exemple : « structure du navire endommagée, 10 PV perdus ».
 */
function hullDamagedLabel(event: EventOf<'HULL_DAMAGED'>): string {
  const text = `structure du navire endommagée, ${event.hpLost} PV perdus`;
  return event.destroyed ? `${text}, navire détruit` : text;
}

/** Entrée d'une perte de PV de coque : destruction (défavorable) ou avarie (défavorable). */
function hullDamagedEntry(event: EventOf<'HULL_DAMAGED'>): LogContent {
  return {
    category: event.destroyed ? 'destruction' : 'systems',
    tone: 'unfavorable',
    unit: event.unitId,
    action: hullDamagedLabel(event),
  };
}

/** Un impact manqué est neutre ; sinon il est favorable s'il frappe un hostile, défavorable sinon. */
function impactTone(event: EventOf<'PROJECTILE_IMPACT'>): LogTone {
  if (event.result === 'missed') return 'neutral';
  return event.victim.side === 'hostile' ? 'favorable' : 'unfavorable';
}

/**
 * Entrée d'un impact : « Destruction » si la cible est détruite, « Impact » sinon. Pas d'unité : la
 * colonne ne nomme jamais un navire hostile, et la classe d'une cible alliée est dans le texte.
 */
function impactEntry(event: EventOf<'PROJECTILE_IMPACT'>): LogContent {
  return {
    category: event.result === 'destroyed' ? 'destruction' : 'impact',
    tone: impactTone(event),
    unit: null,
    action: impactLabel(event),
  };
}

/** Entrée du journal pour n'importe quel événement du moteur : une ligne du tableau (SF-07). */
export function logEntry(
  event: engine.GameEvent,
  identified: IdentifiedUnits = new Map(),
): LogEntry {
  // TypeScript ne relie pas le type de l'événement à son descripteur : le lien est garanti par le
  // type de `eventDescribers`, qui impose un descripteur pour chaque type d'événement.
  const describe = eventDescribers[event.type] as (
    event: engine.GameEvent,
    identified: IdentifiedUnits,
  ) => LogContent;
  return { cycle: event.cycle, ...describe(event, identified) };
}

/**
 * Entrées du journal pour une suite d'événements. Un tir sur un contact identifié nomme sa cible
 * grâce à l'identification du balayage qui l'a précédé, repérée par `contactId` (AB-63) : le tir
 * lui-même ne porte que le contact. À appeler sur le journal complet, avant tout filtrage
 * (AB-64) : filtrer d'abord les événements retirerait le balayage dont le tir a besoin.
 */
export function logEntries(events: readonly engine.GameEvent[]): LogEntry[] {
  const identified: Map<string, string> = new Map();
  return events.map((event) => {
    if (event.type === 'SWEEP_PERFORMED') {
      for (const item of event.identified) identified.set(item.contactId, item.unitId);
    }
    return logEntry(event, identified);
  });
}

/**
 * Identifiants d'entités cités par une entrée (colonnes Unité et Action), chacun une fois. Ce sont
 * ceux que le journal montre déjà, donc connus du joueur : ils servent d'onglets (AB-64). Une zone
 * suspecte n'en cite aucun (AB-63).
 */
export function logEntryIds(entry: LogEntry): string[] {
  const text = `${entry.unit ?? ''} ${entry.action}`;
  return [...new Set(Array.from(text.matchAll(engine.ENTITY_ID_PATTERN), (match) => match[0]))];
}

/** Texte d'une ligne sur une seule ligne : « FREMM multimission : déplacement de (2, 4) vers (3, 4) ». */
export function eventLabel(event: engine.GameEvent): string {
  const { unit, action } = logEntry(event);
  return unit ? `${unit} : ${action}` : action;
}
