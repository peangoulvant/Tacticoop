import type { ReactNode } from 'react';
import { Alert, Box, Button, Chip, Stack, Typography } from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorOutlinedIcon from '@mui/icons-material/ErrorOutlined';
import RocketLaunchIcon from '@mui/icons-material/RocketLaunch';
import * as engine from '../../../engine';
import * as assets from '../../../shared/assets.config';
import * as labels from '../../../shared/ui.label';
import { useGameStore } from '../../../store/game.store';
import { newSeed } from '../services/random-seed.service';
import { SetupPanel } from './setup-panel.component';

/** Rubrique du briefing : le titre coloré précède le texte sur la même ligne (gain de hauteur). */
function Section({
  title,
  color,
  children,
}: {
  title: string;
  color: string;
  children: ReactNode;
}) {
  return (
    <Box sx={{ mb: 'var(--setup-section-mb)' }}>
      <Typography
        variant="overline"
        component="span"
        sx={{ color, fontWeight: 700, lineHeight: 1.5, mr: 0.75 }}
      >
        {title}
      </Typography>
      <Typography variant="body2" component="span">
        {children}
      </Typography>
    </Box>
  );
}

/** Briefing de la mission choisie (ancienne étape « Briefing »). */
function Briefing({ mission }: { mission: engine.MissionKind }) {
  const text = labels.briefing[mission];
  return (
    <Box>
      <Section title="Briefing" color="text.secondary">
        {text.context}
        <br />
        <b>Objectif :</b> {text.objective}.
      </Section>
      <Section title="Victoire" color="success.main">
        {text.victory}
      </Section>
      <Section title="Défaite" color="error.light">
        {text.defeat}
      </Section>
      <Section title="Renseignement initial" color="text.secondary">
        Aucun. La force ennemie est inconnue.
      </Section>
    </Box>
  );
}

function BigFigure({ value, label }: { value: number; label: string }) {
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'baseline' }}>
      <Typography
        component="span"
        sx={{ fontSize: 'var(--setup-figure-size)', fontWeight: 700, lineHeight: 1 }}
      >
        {value}
      </Typography>
      <Typography component="span" color="text.secondary">
        {label}
      </Typography>
    </Stack>
  );
}

function ForceLine({
  shipClass,
  label,
  detail,
}: {
  shipClass: engine.ShipClass;
  label: string;
  detail: string;
}) {
  return (
    <Stack
      direction="row"
      spacing={1.5}
      sx={{ alignItems: 'center', py: 'calc(var(--setup-item-py) / 4)' }}
    >
      <Box
        component="img"
        src={assets.shipIcon[shipClass]}
        alt=""
        sx={{ width: 48, height: 18, objectFit: 'contain' }}
      />
      <Typography variant="body2" sx={{ flex: 1 }}>
        {label}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {detail}
      </Typography>
    </Stack>
  );
}

/** Détail de la force : porte-avions du scénario (hors budget) puis bâtiments choisis. */
function ForceLines({ setup }: { setup: engine.MissionSetup }) {
  const { ships } = engine.defaultConfig;
  const chosen = engine.PURCHASABLE_CLASSES.filter((cls) => setup.force[cls] > 0);
  return (
    <Box sx={{ my: 0.5 }}>
      {setup.mission === 'escort' && (
        <ForceLine
          shipClass="carrier"
          label={`${ships.carrier.label} (scénario)`}
          detail="hors budget"
        />
      )}
      {chosen.map((cls) => (
        <ForceLine
          key={cls}
          shipClass={cls}
          label={`${setup.force[cls]} × ${ships[cls].label}`}
          detail={`${setup.force[cls] * ships[cls].cost} pts`}
        />
      ))}
      {chosen.length === 0 && <Typography variant="body2">Aucun bâtiment sélectionné.</Typography>}
    </Box>
  );
}

/** Synthèse de la force : chiffres clés mis en valeur, puis difficulté, contraintes et bâtiments. */
function ForceSummary({ setup }: { setup: engine.MissionSetup }) {
  const budget = engine.computeBudget(setup, engine.defaultConfig);
  return (
    <>
      <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700 }}>
        Synthèse de la force
      </Typography>
      <Stack direction="row" sx={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
        {
          setup.mission === 'escort' ?
            <BigFigure value={engine.shipCount(setup)} label="bâtiment(s) d'escorte" />
          :
            <BigFigure value={engine.shipCount(setup)} label="bâtiment(s)" />
        }
        <BigFigure
          value={budget.overrun ? -budget.overrun : budget.available}
          label={budget.overrun ? 'pts en dépassement' : 'pts libres'}
        />
      </Stack>
      <ForceLines setup={setup} />
      <Typography variant="body2">
        <b>Mission :</b> {labels.missionLabel[setup.mission]} · <b>Difficulté :</b>{' '}
        {labels.difficultyLabel[setup.difficulty]}
      </Typography>
      <Stack
        direction="row"
        spacing={1}
        sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 0.5 }}
      >
        <Typography variant="body2">
          <b>Contraintes :</b>
          {setup.constraints.length === 0 && ' aucune'}
        </Typography>
        {setup.constraints.map((c) => (
          <Chip
            key={c}
            size="small"
            color="primary"
            variant="outlined"
            label={labels.constraintLabel[c].name}
          />
        ))}
      </Stack>
    </>
  );
}

/** État de la configuration : le moteur seul fixe les motifs de blocage (pas d'`Alert` : ce rôle est réservé aux erreurs de commande). */
function Validation({ blockers }: { blockers: engine.LaunchBlocker[] }) {
  const valid = blockers.length === 0;
  const Icon = valid ? CheckCircleIcon : ErrorOutlinedIcon;
  return (
    <Box aria-live="polite">
      {valid ? (
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', color: 'success.main' }}>
          <Icon fontSize="small" aria-hidden />
          <Typography>Configuration valide</Typography>
        </Stack>
      ) : (
        blockers.map((b) => (
          <Stack
            key={b}
            direction="row"
            spacing={1}
            sx={{ alignItems: 'center', color: 'warning.main' }}
          >
            <Icon fontSize="small" aria-hidden />
            <Typography>{engine.LAUNCH_BLOCKER_MESSAGES[b]}</Typography>
          </Stack>
        ))
      )}
    </Box>
  );
}

/** Dossier de mission : briefing, synthèse, validation et lancement (anciens « Briefing » et « Récapitulatif »). */
export function MissionDossier({ setup }: { setup: engine.MissionSetup }) {
  const dispatch = useGameStore((s) => s.dispatch);
  const lastError = useGameStore((s) => s.lastError);
  const blockers = engine.launchBlockers(setup, engine.defaultConfig);
  // Trois groupes répartis sur toute la hauteur : le lancement reste en pied de dossier, aligné sur
  // le bas de la force navale, et l'éventuel surplus d'espace se partage entre les groupes.
  const group = { borderTop: 1, borderColor: 'divider', pt: 'var(--setup-head-mb)' };
  return (
    <SetupPanel title="Dossier de mission">
      <Box
        sx={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
      >
        <Briefing mission={setup.mission} />
        <Box sx={group}>
          <ForceSummary setup={setup} />
        </Box>
        <Box sx={group}>
          {lastError && (
            // Refus du moteur (budget, contraintes…) : ici, dans le panneau toujours visible.
            <Alert severity="error" sx={{ mb: 'var(--setup-head-mb)', py: 0 }}>
              {labels.errorMessage(lastError)}
            </Alert>
          )}
          <Validation blockers={blockers} />
          <Button
            fullWidth
            size="large"
            variant="contained"
            startIcon={<RocketLaunchIcon />}
            sx={{ mt: 'var(--setup-head-mb)', py: 1, fontWeight: 700 }}
            disabled={blockers.length > 0}
            onClick={() => dispatch({ type: 'LAUNCH_MISSION', seed: newSeed() })}
          >
            Lancer la mission
          </Button>
        </Box>
      </Box>
    </SetupPanel>
  );
}
