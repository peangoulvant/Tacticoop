import * as engine from '../../../engine';
import { palette } from '../../../app/theme.config';
import * as assets from '../../../shared/assets.config';
import * as labels from '../../../shared/ui.label';
import type { DecoyDraft } from '../../commands';
import { HEX_POINTS, hexCenter } from '../services/hex-geometry.service';

/*
 * Leurres sur la carte (AB-60) : ceux que le joueur connaît (`observeFriend`), ses leurres toujours,
 * ceux de l'adversaire seulement à portée de détection. Chacun est l'illustration de son type
 * (`decoyIcon`) sur une pastille pointillée à la couleur de son camp, cerclée de blanc quand il est
 * sélectionné ; l'illustration d'un leurre hostile est teintée en rouge (`HOSTILE_TINT`). Un leurre n'est pas une unité : il partage la case d'un navire ; il est alors réduit et
 * posé en bas à droite de la case, au-dessus du navire, et plusieurs leurres d'une case s'alignent.
 */

/**
 * Pastille d'un leurre seul sur sa case : grande, centrée. Sur une case partagée (un navire, ou
 * d'autres leurres), elle rétrécit et se pose en bas à droite, pour laisser voir le navire ; les
 * leurres suivants s'alignent vers la gauche.
 */
const ALONE = { radius: 6.2, icon: 10.6 };
const SHARED = { radius: 3.9, icon: 6.8, spread: 8, x: 4.6, y: 6.2 };

/** Filtre qui teinte en rouge hostile une illustration blanche, en gardant sa forme (son opacité). */
const HOSTILE_TINT = 'decoy-hostile-tint';

function HostileTintFilter() {
  return (
    <defs>
      <filter id={HOSTILE_TINT} colorInterpolationFilters="sRGB">
        <feFlood floodColor={palette.projectileHostile} result="tint" />
        <feComposite in="tint" in2="SourceAlpha" operator="in" />
      </filter>
    </defs>
  );
}

/** Taille et position d'un leurre dans sa case. */
function layoutOf(
  decoy: engine.ObservedDecoy,
  all: readonly engine.ObservedDecoy[],
  occupied: boolean,
): { radius: number; icon: number; x: number; y: number } {
  const sameHex = all.filter((d) => engine.sameHex(d.position, decoy.position));
  if (!occupied && sameHex.length === 1) return { ...ALONE, x: 0, y: 0 };
  const rank = sameHex.findIndex((d) => d.id === decoy.id);
  return {
    radius: SHARED.radius,
    icon: SHARED.icon,
    x: SHARED.x - rank * SHARED.spread,
    y: SHARED.y,
  };
}

/** Un leurre : illustration de son type, couleur de son camp, légende en info-bulle. */
function DecoyMarker({
  decoy,
  all,
  occupied,
  selected,
}: {
  decoy: engine.ObservedDecoy;
  all: readonly engine.ObservedDecoy[];
  occupied: boolean;
  selected: boolean;
}) {
  const center = hexCenter(decoy.position);
  const layout = layoutOf(decoy, all, occupied);
  const color = decoy.side === 'friend' ? palette.projectileAlly : palette.projectileHostile;
  return (
    <g
      transform={`translate(${(center.x + layout.x).toFixed(2)} ${(center.y + layout.y).toFixed(2)})`}
      pointerEvents="none"
      data-testid={`decoy-${decoy.id}`}
      data-side={decoy.side}
      data-weapon={decoy.weapon}
      data-selected={selected}
    >
      <title>{labels.decoyCaption(decoy)}</title>
      <circle
        r={layout.radius}
        fill="#0a1a33"
        fillOpacity={0.92}
        stroke={selected ? '#ffffff' : color}
        strokeWidth={selected ? 1.2 : 0.9}
        strokeDasharray="1.6 1"
      />
      <image
        href={assets.decoyIcon[decoy.weapon]}
        x={-layout.icon / 2}
        y={-layout.icon / 2}
        width={layout.icon}
        height={layout.icon}
        preserveAspectRatio="xMidYMid meet"
        filter={decoy.side === 'hostile' ? `url(#${HOSTILE_TINT})` : undefined}
      />
    </g>
  );
}

/** Leurres connus du joueur, au-dessus des unités ; le leurre sélectionné est cerclé de blanc. */
export function DecoyLayer({
  decoys,
  occupiedHexes,
  selectedId,
}: {
  decoys: readonly engine.ObservedDecoy[];
  /** Cases déjà occupées par une unité ou un navire identifié : le leurre n'y est pas centré. */
  occupiedHexes: readonly engine.Hex[];
  selectedId: string | null;
}) {
  return (
    <>
      <HostileTintFilter />
      {decoys.map((decoy) => (
        <DecoyMarker
          key={decoy.id}
          decoy={decoy}
          all={decoys}
          occupied={occupiedHexes.some((hex) => engine.sameHex(hex, decoy.position))}
          selected={decoy.id === selectedId}
        />
      ))}
    </>
  );
}

/** Surcouche de carte pendant la préparation d'un leurre : hexagones possibles, et celui qui est choisi. */
export function DecoyDraftOverlay({ decoy }: { decoy: DecoyDraft | null }) {
  if (!decoy) return null;
  return (
    <g pointerEvents="none" data-testid="decoy-range">
      {decoy.hexes.map((hex) => {
        const { x, y } = hexCenter(hex);
        const chosen = decoy.hex !== null && engine.sameHex(decoy.hex, hex);
        return (
          <polygon
            key={`${hex.col},${hex.row}`}
            points={HEX_POINTS}
            transform={`translate(${x.toFixed(2)} ${y.toFixed(2)})`}
            fill={palette.fireRange}
            fillOpacity={chosen ? 0.4 : 0.16}
            stroke={palette.fireRange}
            strokeOpacity={chosen ? 1 : 0.55}
            strokeWidth={chosen ? 1.4 : 0.5}
          />
        );
      })}
    </g>
  );
}
