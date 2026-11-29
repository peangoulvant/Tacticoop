import { Box, Button, Typography } from '@mui/material';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import * as engine from '../../../engine';
import * as labelEngine from '../../../shared/engine.label';
import * as labels from '../../../shared/ui.label';
import {
  endActivation,
  startFireDraft,
  startMoveDraft,
  startRepairDraft,
  startSweepDraft,
} from '../../commands';

/** Commandes de la maquette encore sans règle d'exécution (hélicoptères reportés, leurre au lot 3). */
const UNAVAILABLE_COMMANDS = ['Lancer hélicoptère', 'Déployer leurre'];

/** Motif d'indisponibilité à afficher sous les boutons (SF-03.9), ou `null`. */
function unavailabilityReason(mission: engine.MissionState, unit: engine.Unit): string | null {
  if (mission.outcome) return labelEngine.commandRefusalMessages.MISSION_ENDED;
  const blocker = engine.moveBlocker(mission.units, unit);
  if (!blocker) return null;
  const movementOnly = blocker === 'ALREADY_MOVED' || blocker === 'PROPELLER_SHAFT_DISABLED';
  const prefix = movementOnly ? 'Déplacement indisponible' : 'Ordres indisponibles';
  return `${prefix} : ${engine.BLOCKER_MESSAGES[blocker]}`;
}

/** Motif empêchant l'action spéciale `kind` (balayage ou tir) maintenant, ou `null` si elle est possible (G-07.7, AB-34, AB-45). */
function actionBlocker(
  mission: engine.MissionState,
  unit: engine.Unit,
  kind: engine.SpecialActionKind,
): engine.SpecialActionBlocker | null {
  const observation = engine.observeFriend(mission);
  return engine.specialActionBlocker(
    observation.units,
    unit,
    kind,
    observation.cycle,
    engine.defaultConfig,
  );
}

/**
 * Motif propre au balayage affiché sous les boutons (action déjà utilisée, capteurs absents ou hors service),
 * ou `null`. Les motifs d'ordre sont déjà affichés par `unavailabilityReason` ; la récupération,
 * elle, se lit sur le bouton (icône et compte à rebours, `CooldownBadge`).
 */
function sweepOwnReason(mission: engine.MissionState, unit: engine.Unit): string | null {
  const blocker = actionBlocker(mission, unit, 'sweep');
  if (
    blocker !== 'SPECIAL_ACTION_USED' &&
    blocker !== 'NO_SENSORS' &&
    blocker !== 'SENSORS_DISABLED'
  )
    return null;
  return `${labels.sweepText.unavailable} : ${engine.SPECIAL_ACTION_BLOCKER_MESSAGES[blocker]}`;
}

/** Motif d'un tir qui tient au matériel de l'unité : stock vide ou système d'armements hors service. */
function fireEquipmentReason(blocker: engine.SpecialActionBlocker | null): string | null {
  return blocker === 'NO_AMMO' || blocker === 'WEAPON_SYSTEM_DISABLED'
    ? engine.SPECIAL_ACTION_BLOCKER_MESSAGES[blocker]
    : null;
}

/**
 * Motif propre à un tir affiché sous les boutons : plus de munitions de cette arme ou système
 * d'armements hors service, ou `null`.
 * « Action déjà utilisée » est commun à toutes les actions spéciales et déjà dit par le balayage ;
 * les motifs d'ordre sont dits par `unavailabilityReason`.
 */
function fireOwnReason(
  mission: engine.MissionState,
  unit: engine.Unit,
  weapon: engine.WeaponKind,
): string | null {
  const reason = fireEquipmentReason(actionBlocker(mission, unit, engine.FIRE_ACTION[weapon]));
  return reason && `${labels.fireButtonLabel[weapon]} : ${reason}`;
}

/**
 * Bouton « Tirer un missile » ou « Tirer une torpille » : ouvre le brouillon ; désactivé avec son
 * motif sinon (AB-45). Le stock se lit dans la fiche de l'unité.
 */
function FireButton({
  mission,
  unit,
  weapon,
}: {
  mission: engine.MissionState;
  unit: engine.Unit;
  weapon: engine.WeaponKind;
}) {
  const blocker = actionBlocker(mission, unit, engine.FIRE_ACTION[weapon]);
  const disabled = mission.outcome !== null || blocker !== null;
  const reason =
    blocker === 'SPECIAL_ACTION_USED'
      ? engine.SPECIAL_ACTION_BLOCKER_MESSAGES[blocker]
      : (fireEquipmentReason(blocker) ?? unavailabilityReason(mission, unit));
  return (
    <Button
      variant="outlined"
      disabled={disabled}
      title={disabled && reason ? reason : labels.fireButtonTitle[weapon]}
      onClick={() => startFireDraft(unit.id, weapon)}
    >
      {labels.fireButtonLabel[weapon]}
    </Button>
  );
}

/**
 * Bouton « Réparer » : ouvre le brouillon ; désactivé avec son motif sinon (aucun composant hors
 * service, action utilisée ou en récupération, AB-54). Comme le balayage, il passe en orange pendant
 * la récupération et affiche l'horloge avec les cycles restants.
 */
function RepairButton({ mission, unit }: { mission: engine.MissionState; unit: engine.Unit }) {
  const blocker = actionBlocker(mission, unit, 'repair');
  const disabled = mission.outcome !== null || blocker !== null;
  const cooling = blocker === 'ON_COOLDOWN';
  const cycle = mission.cycle;
  const remaining = engine.cooldownRemaining(unit, 'repair', cycle, engine.defaultConfig);
  const from = engine.availableFromCycle(unit, 'repair', engine.defaultConfig);
  const reason = cooling
    ? labels.repairCooldownLabel(from)
    : (repairOwnReason(blocker) ?? unavailabilityReason(mission, unit));
  return (
    <Button
      variant="outlined"
      disabled={disabled}
      title={disabled && reason ? reason : labels.repairText.title}
      onClick={() => startRepairDraft(unit.id)}
      sx={{
        position: 'relative',
        ...(cooling && {
          '&.Mui-disabled': { color: 'warning.main', borderColor: 'warning.main' },
        }),
      }}
    >
      {cooling && <CooldownBadge cycles={remaining} />}
      {labels.repairText.button}
    </Button>
  );
}

/** Motif propre à la réparation, dit dans l'info-bulle : rien n'est hors service, ou action déjà utilisée. */
function repairOwnReason(blocker: engine.SpecialActionBlocker | null): string | null {
  return blocker === 'NOTHING_TO_REPAIR' || blocker === 'SPECIAL_ACTION_USED'
    ? engine.SPECIAL_ACTION_BLOCKER_MESSAGES[blocker]
    : null;
}

/**
 * Compte à rebours de la récupération d'une action : une horloge suivie du nombre de cycles
 * restants, posée à gauche du bouton (AB-34). Purement visuel : le texte du bouton reste son nom
 * accessible, et le détail (cycle de retour) est dans l'info-bulle.
 */
function CooldownBadge({ cycles }: { cycles: number }) {
  return (
    <Box
      aria-hidden
      sx={{ position: 'absolute', left: 10, display: 'flex', alignItems: 'center', gap: 0.5 }}
    >
      <AccessTimeIcon fontSize="small" />
      <Typography component="span" variant="body2" sx={{ fontWeight: 700 }}>
        {cycles}
      </Typography>
    </Box>
  );
}

/**
 * Bouton « Balayage » : ouvre le brouillon ; désactivé avec son motif sinon (AB-30). Pendant la
 * récupération (AB-34), il passe en orange et affiche l'horloge avec les cycles restants.
 */
function SweepButton({ mission, unit }: { mission: engine.MissionState; unit: engine.Unit }) {
  const observation = engine.observeFriend(mission);
  const blocker = actionBlocker(mission, unit, 'sweep');
  const disabled = mission.outcome !== null || blocker !== null;
  const cooling = blocker === 'ON_COOLDOWN';
  const remaining = engine.cooldownRemaining(
    unit,
    'sweep',
    observation.cycle,
    engine.defaultConfig,
  );
  const from = engine.availableFromCycle(unit, 'sweep', engine.defaultConfig);
  const reason = cooling
    ? labels.sweepCooldownLabel(from)
    : (sweepOwnReason(mission, unit) ?? unavailabilityReason(mission, unit));
  return (
    <Button
      variant="outlined"
      disabled={disabled}
      title={disabled && reason ? reason : labels.sweepText.title}
      onClick={() => startSweepDraft(unit.id)}
      sx={{
        position: 'relative',
        ...(cooling && {
          '&.Mui-disabled': { color: 'warning.main', borderColor: 'warning.main' },
        }),
      }}
    >
      {cooling && <CooldownBadge cycles={remaining} />}
      {labels.sweepText.button}
    </Button>
  );
}

/**
 * Boutons de commande d'une unité alliée : Déplacement, Balayage, tirs, actions pas encore disponibles
 * et « Terminer l'activation ». Chaque bouton est activé ou désactivé selon ce que dit le moteur
 * (`moveBlocker`, `specialActionBlocker`, `orderBlocker`) : ce composant ne reconnaît aucune
 * règle de jeu, il affiche les motifs que le moteur donne (SF-03.9).
 */
export function UnitCommands({
  mission,
  unit,
}: {
  mission: engine.MissionState;
  unit: engine.Unit;
}) {
  const reason = unavailabilityReason(mission, unit);
  const ownReasons = [
    sweepOwnReason(mission, unit),
    ...engine.WEAPON_KINDS.map((weapon) => fireOwnReason(mission, unit, weapon)),
  ];
  const ended = mission.outcome !== null;
  return (
    <>
      <Box sx={{ display: 'grid', gap: 1, gridTemplateColumns: '1fr 1fr' }}>
        <Button
          variant="outlined"
          disabled={ended || engine.moveBlocker(mission.units, unit) !== null}
          onClick={() => startMoveDraft(unit.id)}
        >
          Déplacement
        </Button>
        <SweepButton mission={mission} unit={unit} />
        {engine.WEAPON_KINDS.map((weapon) => (
          <FireButton key={weapon} mission={mission} unit={unit} weapon={weapon} />
        ))}
        <RepairButton mission={mission} unit={unit} />
        {UNAVAILABLE_COMMANDS.map((label) => (
          <Button key={label} variant="outlined" disabled title="Non disponible dans cette version">
            {label}
          </Button>
        ))}
        <Button
          variant="outlined"
          disabled={ended || engine.orderBlocker(mission.units, unit) !== null}
          onClick={() => endActivation(unit.id)}
        >
          Terminer l’activation
        </Button>
      </Box>
      {[reason, ...ownReasons].map(
        (text) =>
          text && (
            <Typography key={text} variant="caption" color="warning.main">
              {text}
            </Typography>
          ),
      )}
    </>
  );
}
