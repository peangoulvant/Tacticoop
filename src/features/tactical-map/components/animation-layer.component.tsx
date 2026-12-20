import type { CSSProperties } from 'react';
import { palette } from '../../../app/theme.config';
import * as assets from '../../../shared/assets.config';
import type { AnimationActor, BurstTone } from '../../../shared/animation.types';
import { HEX_POINTS, hexCenter } from '../services/hex-geometry.service';

/*
 * Éléments visuels transitoires de la restitution animée (AB-62), posés par-dessus la carte : éclats,
 * anneau de balayage, zones détectées, projectiles en vol. Ils ne reçoivent aucun clic, ne
 * modifient aucun état et ne sont jamais enregistrés. Les durées arrivent déjà divisées par la
 * vitesse ; le mouvement passe par CSS (`transform`, `opacity`), sans travail JavaScript par image.
 */

const TONE_COLOR: Record<BurstTone, string> = {
  launch: '#ffd166',
  impact: '#ff9f43',
  destroyed: '#ff5252',
  intercept: '#5fd3ff',
  decoy: '#7cfc9a',
  neutral: '#cfd8dc',
};

type CssVars = CSSProperties & Record<`--${string}`, string>;

/** Déplacement CSS de `from` vers la position de l'élément (posé à l'arrivée), en unités du viewBox. */
function offset(from: { x: number; y: number }, to: { x: number; y: number }): CssVars {
  return { '--dx': `${from.x - to.x}px`, '--dy': `${from.y - to.y}px` };
}

function Burst({
  actor,
  speed,
}: {
  actor: Extract<AnimationActor, { kind: 'burst' }>;
  speed: number;
}) {
  const { x, y } = hexCenter(actor.hex);
  return (
    <g transform={`translate(${x} ${y})`} data-testid="animation-burst" data-tone={actor.tone}>
      <circle
        r="9"
        fill="none"
        stroke={TONE_COLOR[actor.tone]}
        strokeWidth="1.6"
        style={
          actor.delayMs
            ? // Éclat différé (arrivée d'un projectile) : invisible avant son départ, sans éclair initial.
              {
                opacity: 0,
                animation: `tactide-burst ${actor.ms / speed}ms ease-out ${actor.delayMs / speed}ms forwards`,
              }
            : { animation: `tactide-burst ${actor.ms / speed}ms ease-out both` }
        }
      />
    </g>
  );
}

function Ring({
  actor,
  speed,
}: {
  actor: Extract<AnimationActor, { kind: 'ring' }>;
  speed: number;
}) {
  const { x, y } = hexCenter(actor.hex);
  // Rayon d'un hexagone du viewBox : de l'ordre de la distance entre deux centres voisins.
  const radius = actor.radius * 8.7;
  return (
    <g transform={`translate(${x} ${y})`} data-testid="animation-ring">
      <circle
        r={radius}
        fill="none"
        stroke={palette.sweepRange}
        strokeWidth="1.2"
        style={{ animation: `tactide-burst ${actor.ms / speed}ms ease-out both` }}
      />
    </g>
  );
}

function Zone({
  actor,
  speed,
}: {
  actor: Extract<AnimationActor, { kind: 'zone' }>;
  speed: number;
}) {
  return (
    <g data-testid="animation-zone">
      {actor.hexes.map((hex) => {
        const { x, y } = hexCenter(hex);
        return (
          <polygon
            key={`${hex.col},${hex.row}`}
            points={HEX_POINTS}
            transform={`translate(${x} ${y})`}
            fill={palette.enemy}
            fillOpacity={0.35}
            style={{ animation: `tactide-zone ${actor.ms / speed}ms ease-in-out both` }}
          />
        );
      })}
    </g>
  );
}

function Glide({
  actor,
  speed,
}: {
  actor: Extract<AnimationActor, { kind: 'glide' }>;
  speed: number;
}) {
  const to = hexCenter(actor.to);
  const color = actor.side === 'friend' ? palette.projectileAlly : palette.projectileHostile;
  return (
    <g
      transform={`translate(${to.x} ${to.y})`}
      data-testid={`animation-glide-${actor.projectileId}`}
    >
      <g
        style={{
          ...offset(hexCenter(actor.from), to),
          animation: `tactide-slide ${actor.ms / speed}ms linear both`,
        }}
      >
        <circle r="3" fill="#0a1a33" fillOpacity={0.9} stroke={color} strokeWidth="0.8" />
        <image
          href={assets.weaponIcon[actor.weapon]}
          x="-2.4"
          y="-2.4"
          width="4.8"
          height="4.8"
          preserveAspectRatio="xMidYMid meet"
        />
      </g>
    </g>
  );
}

/** Tous les éléments visuels de l'étape en cours ; le glissement des jetons est fait par `UnitToken`. */
export function AnimationLayer({
  actors,
  speed,
  stepKey,
}: {
  actors: readonly AnimationActor[];
  speed: number;
  /** Change à chaque étape : démonte les éléments de l'étape précédente, donc relance leurs animations CSS même identiques. */
  stepKey: string;
}) {
  return (
    <g pointerEvents="none" key={stepKey}>
      {actors.map((actor, index) => {
        const key = `${actor.kind}-${index}`;
        switch (actor.kind) {
          case 'burst':
            return <Burst key={key} actor={actor} speed={speed} />;
          case 'ring':
            return <Ring key={key} actor={actor} speed={speed} />;
          case 'zone':
            return <Zone key={key} actor={actor} speed={speed} />;
          case 'glide':
            return <Glide key={key} actor={actor} speed={speed} />;
          case 'slide':
            return null;
        }
      })}
    </g>
  );
}

/** Style d'un jeton qui glisse : à poser sur un groupe interne, déjà positionné à l'arrivée. */
export function slideStyle(
  slide: Extract<AnimationActor, { kind: 'slide' }>,
  speed: number,
): CSSProperties {
  return {
    ...offset(hexCenter(slide.from), hexCenter(slide.to)),
    animation: `tactide-slide ${slide.ms / speed}ms linear both`,
  };
}
