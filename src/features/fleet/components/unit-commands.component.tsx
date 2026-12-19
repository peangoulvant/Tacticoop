import { Box, Button, Stack, Typography } from '@mui/material';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import * as engine from '../../../engine';
import * as labelEngine from '../../../shared/engine.label';
import * as labels from '../../../shared/ui.label';
import {
  startDecoyDraft,
  startFireDraft,
  immobilise,
  pursue,
  startMoveDraft,
  startRepairDraft,
  startSweepDraft,
} from '../../commands';
import { useDecoyDraftStore } from '../../../store/decoy-draft.store';
import { useFireDraftStore } from '../../../store/fire-draft.store';
import { useRepairDraftStore } from '../../../store/repair-draft.store';
import { CommandGroup } from './command-group.component';

/**
 * Place réservée à la commande sans règle d'exécution (AB-58) : le déploiement d'hélicoptère, dans
 * l'attaque. Visible mais désactivée.
 */
function ReservedCommand({ label }: { label: string }) {
  return (
    <Button variant="outlined" disabled title="Non disponible dans cette version">
      {label}
    </Button>
  );
}

/** Texte d'un motif d'impossibilité d'action : un créneau pris se dit par groupe (AB-58), le reste vient du moteur. */
function blockerText(
  blocker: keyof typeof engine.SPECIAL_ACTION_BLOCKER_MESSAGES,
  kind: engine.SpecialActionKind,
): string {
  return blocker === 'SPECIAL_ACTION_USED'
    ? labels.slotUsedText[engine.ACTION_SLOT[kind]]
    : engine.SPECIAL_ACTION_BLOCKER_MESSAGES[blocker];
}

/** Sans destination, Poursuivre et Immobiliser sont désactivés et le motif est affiché (AB-65). */
function mobilityOwnReason(mission: engine.MissionState, unit: engine.Unit): string | null {
  return engine.pursueBlocker(mission.units, unit) === 'NO_DESTINATION'
    ? `Poursuivre et Immobiliser indisponibles : ${engine.BLOCKER_MESSAGES.NO_DESTINATION}`
    : null;
}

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
  return `${labels.sweepText.unavailable} : ${blockerText(blocker, 'sweep')}`;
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
      ? blockerText(blocker, engine.FIRE_ACTION[weapon])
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

/**
 * Bouton « Déployer leurre » : ouvre le brouillon ; désactivé avec son motif sinon (créneau pris,
 * récupération, plus aucun leurre, AB-60). Comme la réparation, il passe en orange pendant la
 * récupération et affiche l'horloge avec les cycles restants.
 */
function DecoyButton({ mission, unit }: { mission: engine.MissionState; unit: engine.Unit }) {
  const blocker = actionBlocker(mission, unit, 'deploy_decoy');
  const empty = engine.WEAPON_KINDS.every((weapon) => unit.decoys[weapon] <= 0);
  const disabled = mission.outcome !== null || blocker !== null || empty;
  const cooling = blocker === 'ON_COOLDOWN';
  const remaining = engine.cooldownRemaining(
    unit,
    'deploy_decoy',
    mission.cycle,
    engine.defaultConfig,
  );
  const from = engine.availableFromCycle(unit, 'deploy_decoy', engine.defaultConfig);
  const reason = decoyReason(mission, unit, blocker, empty, from);
  return (
    <Button
      variant="outlined"
      disabled={disabled}
      title={disabled && reason ? reason : labels.decoyText.title}
      onClick={() => startDecoyDraft(unit.id)}
      sx={{
        position: 'relative',
        ...(cooling && {
          '&.Mui-disabled': { color: 'warning.main', borderColor: 'warning.main' },
        }),
      }}
    >
      {cooling && <CooldownBadge cycles={remaining} />}
      {labels.decoyText.button}
    </Button>
  );
}

/** Motif dit dans l'info-bulle du bouton « Déployer leurre » : récupération, créneau pris ou stock vide. */
function decoyReason(
  mission: engine.MissionState,
  unit: engine.Unit,
  blocker: engine.SpecialActionBlocker | null,
  empty: boolean,
  availableFrom: number,
): string | null {
  if (blocker === 'ON_COOLDOWN') return labels.decoyCooldownLabel(availableFrom);
  if (blocker === 'SPECIAL_ACTION_USED') return blockerText(blocker, 'deploy_decoy');
  return unavailabilityReason(mission, unit) ?? (empty ? labels.decoyText.noStock : null);
}

/** Motif propre à la réparation, dit dans l'info-bulle : rien n'est hors service, ou action déjà utilisée. */
function repairOwnReason(blocker: engine.SpecialActionBlocker | null): string | null {
  return blocker === 'NOTHING_TO_REPAIR' || blocker === 'SPECIAL_ACTION_USED'
    ? blockerText(blocker, 'repair')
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
 * Mode Tactique retenu pour cette activation : « attack » ou « defense » quand une action de ce
 * mode est faite ce cycle ou en préparation (brouillon de tir, de réparation, de leurre), sinon `null`. Sert
 * seulement à mettre le mode en évidence : l'exclusion est une règle du moteur (AB-58).
 */
function useTacticalMode(
  mission: engine.MissionState,
  unit: engine.Unit,
): 'attack' | 'defense' | null {
  const firing = useFireDraftStore((s) => s.unitId) === unit.id;
  const repairing = useRepairDraftStore((s) => s.unitId) === unit.id;
  const decoying = useDecoyDraftStore((s) => s.unitId) === unit.id;
  const used = (kind: engine.SpecialActionKind) =>
    engine.usedActionDuringCycle(unit, kind, mission.cycle);
  if (firing || engine.WEAPON_KINDS.some((weapon) => used(engine.FIRE_ACTION[weapon])))
    return 'attack';
  return repairing || decoying || used('repair') || used('deploy_decoy') ? 'defense' : null;
}

/** Les trois commandes de Mobilité (AB-65) ; Poursuivre et Immobiliser exigent une destination. */
function MobilityButtons({
  mission,
  unit,
  ended,
}: {
  mission: engine.MissionState;
  unit: engine.Unit;
  ended: boolean;
}) {
  const text = labels.mobilityCommandText;
  const noDestination = mobilityOwnReason(mission, unit) ?? undefined;
  const change = ended || engine.moveBlocker(mission.units, unit) !== null;
  const pursueOff = ended || engine.pursueBlocker(mission.units, unit) !== null;
  const immobiliseOff = ended || engine.immobiliseBlocker(mission.units, unit) !== null;
  return (
    <Stack spacing={0.5}>
      <Button
        variant="outlined"
        size="small"
        fullWidth
        disabled={pursueOff}
        title={pursueOff ? noDestination : undefined}
        onClick={() => pursue(unit.id)}
      >
        {text.pursue}
      </Button>
      <Button
        variant="outlined"
        size="small"
        fullWidth
        disabled={change}
        title={labels.mobilitySubtitle(unit.movement)}
        onClick={() => startMoveDraft(unit.id)}
      >
        {text.changeDestination}
      </Button>
      <Button
        variant="outlined"
        size="small"
        fullWidth
        disabled={immobiliseOff}
        title={immobiliseOff ? noDestination : undefined}
        onClick={() => immobilise(unit.id)}
      >
        {text.immobilise}
      </Button>
    </Stack>
  );
}

/**
 * Boutons de commande d'une unité alliée, rangés par catégorie (AB-58) : Mobilité (Déplacement),
 * Détection (Balayage) et Tactique, où l'attaque (tirs, hélicoptère) et la défense (réparation,
 * leurre) s'excluent dans une même activation (« Terminer l'activation » est en haut de la fiche,
 * `UnitPanel`). Chaque bouton est activé ou désactivé selon ce que dit le moteur (`moveBlocker`,
 * `specialActionBlocker`, `orderBlocker`) ; la mention « Fait » d'un groupe vient du moteur
 * (`hasMoved`, `isSlotUsed`) : ce composant ne reconnaît aucune règle de jeu (SF-03.9).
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
    mobilityOwnReason(mission, unit),
    sweepOwnReason(mission, unit),
    ...engine.WEAPON_KINDS.map((weapon) => fireOwnReason(mission, unit, weapon)),
  ];
  const ended = mission.outcome !== null;
  const group = labels.commandGroupText;
  const mode = useTacticalMode(mission, unit);
  return (
    <Stack spacing={1.25}>
      <Box sx={{ display: 'grid', gap: 1.25, gridTemplateColumns: '1fr 1fr' }}>
        <CommandGroup
          title={group.mobility}
          subtitle={labels.mobilityStatusText[engine.mobilityStatus(unit, mission.cycle)]}
          done={unit.hasMoved}
        >
          <MobilityButtons mission={mission} unit={unit} ended={ended} />
        </CommandGroup>
        <CommandGroup
          title={group.detection}
          subtitle={group.detectionSubtitle}
          done={engine.isSlotUsed(unit, 'sweep', mission.cycle)}
        >
          <SweepButton mission={mission} unit={unit} />
        </CommandGroup>
      </Box>
      <CommandGroup
        title={group.tactical}
        hint={group.tacticalHint}
        done={engine.isSlotUsed(unit, 'fire_missile', mission.cycle)}
      >
        <Box sx={{ display: 'grid', gap: 1.25, gridTemplateColumns: '1fr 1fr' }}>
          <CommandGroup
            title={group.attack}
            nested
            selected={mode === 'attack'}
            dimmed={mode === 'defense'}
          >
            {engine.WEAPON_KINDS.map((weapon) => (
              <FireButton key={weapon} mission={mission} unit={unit} weapon={weapon} />
            ))}
            <ReservedCommand label="Lancer hélicoptère" />
          </CommandGroup>
          <CommandGroup
            title={group.defense}
            nested
            selected={mode === 'defense'}
            dimmed={mode === 'attack'}
          >
            <RepairButton mission={mission} unit={unit} />
            <DecoyButton mission={mission} unit={unit} />
          </CommandGroup>
        </Box>
      </CommandGroup>
      {[reason, ...ownReasons].map(
        (text) =>
          text && (
            <Typography key={text} variant="caption" color="warning.main">
              {text}
            </Typography>
          ),
      )}
    </Stack>
  );
}
