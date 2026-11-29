/*
 * Politique de balayage de l'IA (AB-40, `PROPOSÉ`, révisée par AB-58) : balayer dès que le balayage
 * est permis et qu'aucun navire n'a été identifié pendant ce cycle. Une zone de veille ne suffit
 * pas : l'IA ne tire pas sur une zone (AB-50), c'est le balayage qui l'identifie. Les conditions
 * d'usage sont celles du joueur : l'IA interroge `specialActionBlocker`, sans règle à part. Le
 * balayage a son propre créneau (détection) : il ne prive jamais l'unité de son tir.
 */
import type { GameConfig } from '../config/game.config';
import type { HostileObservation } from '../detection/observation.types';
import { specialActionBlocker } from '../missions/activation.service';
import type { Unit } from '../units/unit.model';
import { freshIdentifiedContacts } from './objective.ai.service';

/**
 * L'unité doit-elle balayer avant de se déplacer ? Oui si le balayage lui est permis (capteurs,
 * pas de récupération en cours, créneau libre) et que l'IA n'a aucun navire identifié ce cycle.
 * Exemples : au cycle 1 sans contact, oui ; avec une zone de veille seule, oui (pour l'identifier) ;
 * avec un navire identifié ce cycle, non (un autre balayage n'apprendrait rien) ; au cycle suivant
 * le même navire est en récupération (délai d'un cycle) : non.
 */
export function shouldSweep(
  observation: HostileObservation,
  unit: Unit,
  config: GameConfig,
): boolean {
  if (freshIdentifiedContacts(observation).length > 0) return false;
  return specialActionBlocker(observation.units, unit, 'sweep', observation.cycle, config) === null;
}
