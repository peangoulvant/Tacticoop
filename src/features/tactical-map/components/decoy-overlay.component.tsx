import * as engine from '../../../engine';
import { palette } from '../../../app/theme.config';
import * as labels from '../../../shared/ui.label';
import type { DecoyDraft } from '../../commands';
import { HEX_POINTS, hexCenter } from '../services/hex-geometry.service';

/*
 * Leurres sur la carte (AB-60) : ceux que le joueur connaît (`observeFriend`), ses leurres toujours,
 * ceux de l'adversaire seulement à portée de détection. Une pastille à la couleur de son camp : un
 * losange pour un leurre antimissile (posé en haut de la case), un hexagone pour un leurre
 * antitorpille (en bas), comme les projectiles s'alignent par arme. Un leurre n'est pas une unité :
 * il partage la case d'un navire, sous lui.
 */

const LANE = { missile: -4.2, torpedo: 4.4 };
const HEXAGON_POINTS = '0,-3.4 2.9,-1.7 2.9,1.7 0,3.4 -2.9,1.7 -2.9,-1.7';
const DIAMOND_POINTS = '0,-3.6 3.6,0 0,3.6 -3.6,0';

/** Un leurre : forme selon son type, couleur selon son camp, légende en info-bulle. */
function DecoyMarker({ decoy }: { decoy: engine.ObservedDecoy }) {
  const { x, y } = hexCenter(decoy.position);
  const color = decoy.side === 'friend' ? palette.projectileAlly : palette.projectileHostile;
  return (
    <g
      transform={`translate(${x} ${y + LANE[decoy.weapon]})`}
      pointerEvents="none"
      data-testid={`decoy-${decoy.id}`}
      data-side={decoy.side}
      data-weapon={decoy.weapon}
    >
      <title>{labels.decoyCaption(decoy)}</title>
      <polygon
        points={decoy.weapon === 'missile' ? DIAMOND_POINTS : HEXAGON_POINTS}
        fill="#0a1a33"
        fillOpacity={0.88}
        stroke={color}
        strokeWidth="0.9"
        strokeDasharray="1.6 1"
      />
    </g>
  );
}

/** Leurres connus du joueur. */
export function DecoyLayer({ decoys }: { decoys: readonly engine.ObservedDecoy[] }) {
  return (
    <>
      {decoys.map((decoy) => (
        <DecoyMarker key={decoy.id} decoy={decoy} />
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
