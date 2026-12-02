import { useMemo } from 'react';
import { Box } from '@mui/material';
import * as engine from '../../../engine';
import { useCarrierOrderDraftStore } from '../../../store/carrier-order-draft.store';
import { useDecoyDraftStore } from '../../../store/decoy-draft.store';
import { useFireDraftStore } from '../../../store/fire-draft.store';
import { useMoveDraftStore } from '../../../store/move-draft.store';
import { useSelectionStore } from '../../../store/selection.store';
import type { CarrierRouteView } from '../../fleet';
import type { DecoyDraft, FireDraft, MoveDraft, SweepDraft } from '../../commands';
import { FinishFlag, TerrainLayer, UnitToken } from './map-layers.component';
import { HexCaption, ZoomControls } from './map-controls.component';
import { HEX_POINTS, hexCenter, mapViewBox } from '../services/hex-geometry.service';
import { CarrierRouteOverlay } from './carrier-route-overlay.component';
import { ContactOverlay } from './contact-overlay.component';
import { DecoyDraftOverlay, DecoyLayer } from './decoy-overlay.component';
import { FireOverlay } from './fire-overlay.component';
import { MoveOverlay } from './move-overlay.component';
import { ProjectileOverlay, ProjectileRouteOverlay } from './projectile-overlay.component';
import { SweepOverlay } from './sweep-overlay.component';
import { WreckOverlay } from './wreck-overlay.component';
import { nextSelectable, selectablesAt, type Selectable } from '../services/cell-selection.service';
import { useProjectileOrientations } from '../services/use-projectile-orientations';
import { useMapView } from '../services/use-map-view';

/**
 * Carte tactique : rendu SVG 2D simplifié (docs/maquette). Occupe toute la zone (tronquée si
 * besoin), se déplace par glisser-déposer et se zoome à la molette, comme une carte en ligne.
 */
export function TacticalMap({
  mission,
  move,
  sweep,
  fire,
  decoy,
  carrierRoute,
}: {
  mission: engine.MissionState;
  move: MoveDraft | null;
  sweep: SweepDraft | null;
  fire: FireDraft | null;
  decoy: DecoyDraft | null;
  carrierRoute: CarrierRouteView | null;
}) {
  // La carte n'affiche que ce que le joueur connaît : jamais une unité hostile non détectée.
  const observation = useMemo(() => engine.observeFriend(mission), [mission]);
  const { map, units, start, goal, contacts, projectiles, decoys, wrecks } = observation;
  const {
    selectedUnitId,
    selectedProjectileId,
    selectedDecoyId,
    selectedHex,
    selectUnit,
    selectProjectile,
    selectDecoy,
    selectHex,
  } = useSelectionStore();
  const content = mapViewBox(map);

  const orientations = useProjectileOrientations(projectiles);
  // Cases où un projectile ne se centre pas : unités alliées et navires hostiles identifiés.
  const occupiedHexes = [
    ...units.map((u) => u.position),
    ...contacts.flatMap((c) => (c.kind === 'identified' ? [c.position] : [])),
  ];

  const previewDestination = useMoveDraftStore((s) => s.previewDestination);
  const previewWaypoint = useCarrierOrderDraftStore((s) => s.previewWaypoint);
  const chooseFireTarget = useFireDraftStore((s) => s.chooseTarget);
  const chooseDecoyHex = useDecoyDraftStore((s) => s.chooseHex);

  // Pendant un tir, une case visable choisit la cible ; pendant un leurre, un hexagone possible
  // (même occupé) choisit le déploiement. Sinon une case occupée choisit l'unité, le
  // projectile allié ou le leurre qui s'y trouve (des clics répétés font défiler). Une case vide choisit la
  // destination du déplacement ou le point de passage en préparation ; sans rien en préparation,
  // elle désélectionne.
  const select = (chosen: Selectable) => {
    if (chosen.kind === 'unit') selectUnit(chosen.id);
    else if (chosen.kind === 'projectile') selectProjectile(chosen.id);
    else selectDecoy(chosen.id);
  };
  const selectAt = (hex: engine.Hex) => {
    const chosen = nextSelectable(selectablesAt(units, projectiles, decoys, hex), {
      unitId: selectedUnitId,
      projectileId: selectedProjectileId,
      decoyId: selectedDecoyId,
    });
    // Un leurre n'occupe pas sa case : pendant le choix d'une destination ou d'un point de passage,
    // un clic dessus choisit la case, il ne sélectionne pas le leurre.
    const picking = move !== null || carrierRoute?.picking === true;
    if (chosen && (chosen.kind !== 'decoy' || !picking)) select(chosen);
    else if (move) previewDestination(hex);
    else if (carrierRoute?.picking) previewWaypoint(hex);
    else selectUnit(null);
  };
  const onCellClick = (hex: engine.Hex) => {
    selectHex(hex);
    const target = fire?.candidates.find((c) => c.hexes.some((h) => engine.sameHex(h, hex)));
    if (target) chooseFireTarget(target.contactId, target.kind === 'suspect' ? hex : null);
    else if (decoy?.hexes.some((h) => engine.sameHex(h, hex))) chooseDecoyHex(hex);
    else selectAt(hex);
  };
  const { containerRef, viewport, view, zoomBy, resetView, pointerHandlers } = useMapView(
    content.width,
    content.height,
    hexCenter(start).y,
    onCellClick,
  );
  const selected = selectedHex ? hexCenter(selectedHex) : null;

  return (
    <Box sx={{ position: 'relative', height: '100%', minHeight: 0, bgcolor: '#050c19' }}>
      <Box
        ref={containerRef}
        {...pointerHandlers}
        sx={{
          position: 'absolute',
          inset: 0,
          overflow: 'hidden',
          cursor: 'grab',
          '&:active': { cursor: 'grabbing' },
          touchAction: 'none',
          // Glisser la carte ne sélectionne pas le texte des cases (noms des contacts, légendes).
          userSelect: 'none',
        }}
      >
        <svg
          role="img"
          aria-label="Carte tactique"
          width={viewport.width}
          height={viewport.height}
          style={{ display: 'block' }}
        >
          {view && (
            <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
              <TerrainLayer map={map} />
              <WreckOverlay wrecks={wrecks} />
              <ContactOverlay contacts={contacts} />
              <SweepOverlay sweep={sweep} />
              <FireOverlay fire={fire} />
              <DecoyDraftOverlay decoy={decoy} />
              <MoveOverlay move={move} />
              <CarrierRouteOverlay view={carrierRoute} />
              {selected && (
                <g transform={`translate(${selected.x} ${selected.y})`} pointerEvents="none">
                  <polygon points={HEX_POINTS} fill="none" stroke="#5fd3ff" strokeWidth="1.6" />
                </g>
              )}
              {goal && <FinishFlag hex={goal} />}
              {units.map((u) => (
                <UnitToken key={u.id} unit={u} selected={u.id === selectedUnitId} />
              ))}
              <DecoyLayer
                decoys={decoys}
                occupiedHexes={occupiedHexes}
                selectedId={selectedDecoyId}
              />
              <ProjectileRouteOverlay
                projectile={projectiles.find((p) => p.id === selectedProjectileId)}
              />
              <ProjectileOverlay
                projectiles={projectiles}
                occupiedHexes={occupiedHexes}
                orientations={orientations}
                selectedId={selectedProjectileId}
              />
            </g>
          )}
        </svg>
      </Box>
      <ZoomControls onZoom={zoomBy} onReset={resetView} />
      <HexCaption
        map={map}
        hex={selectedHex}
        unit={units.find((u) => selectedHex && engine.sameHex(u.position, selectedHex))}
        contacts={contacts}
        projectiles={projectiles}
        decoys={decoys}
        wrecks={wrecks}
      />
    </Box>
  );
}
