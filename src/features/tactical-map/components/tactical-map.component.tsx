import { useMemo } from 'react';
import { Box } from '@mui/material';
import * as engine from '../../../engine';
import { useCarrierOrderDraftStore } from '../../../store/carrier-order-draft.store';
import { useDecoyDraftStore } from '../../../store/decoy-draft.store';
import { useFireDraftStore } from '../../../store/fire-draft.store';
import { useMoveDraftStore } from '../../../store/move-draft.store';
import { useSelectionStore } from '../../../store/selection.store';
import { useAnimationVisuals } from '../../animation';
import type { RouteView } from '../../fleet';
import type { DecoyDraft, FireDraft, MoveDraft, SweepDraft } from '../../commands';
import { FinishFlag, TerrainLayer, UnitToken } from './map-layers.component';
import { HexCaption, ZoomControls } from './map-controls.component';
import { HEX_POINTS, hexCenter, mapViewBox } from '../services/hex-geometry.service';
import { AnimationLayer, slideStyle } from './animation-layer.component';
import { RouteOverlay } from './route-overlay.component';
import { ContactOverlay } from './contact-overlay.component';
import { DecoyDraftOverlay, DecoyLayer } from './decoy-overlay.component';
import { FireOverlay } from './fire-overlay.component';
import { ProjectileOverlay, ProjectileRouteOverlay } from './projectile-overlay.component';
import { SweepOverlay } from './sweep-overlay.component';
import { WreckOverlay } from './wreck-overlay.component';
import { resolveCellClick, type Selectable } from '../services/cell-click.service';
import { useProjectileOrientations } from '../services/use-projectile-orientations';
import { useMapView } from '../services/use-map-view';

/**
 * Carte tactique : rendu SVG 2D simplifié. Occupe toute la zone (tronquée si
 * besoin), se déplace par glisser-déposer et se zoome à la molette, comme une carte en ligne.
 */
export function TacticalMap({
  mission,
  move,
  sweep,
  fire,
  decoy,
  route,
}: {
  mission: engine.MissionState;
  move: MoveDraft | null;
  sweep: SweepDraft | null;
  fire: FireDraft | null;
  decoy: DecoyDraft | null;
  route: RouteView | null;
}) {
  // La carte n'affiche que ce que le joueur connaît : jamais une unité hostile non détectée.
  const observation = useMemo(() => engine.observeFriend(mission), [mission]);
  const { map, units, start, goal, contacts, projectiles, decoys, wrecks } = observation;
  // Restitution animée (AB-62) : jetons qui glissent, projectiles en vol remplacés par leur sprite.
  const animation = useAnimationVisuals();
  const selectedUnitId = useSelectionStore((s) => s.selectedUnitId);
  const selectedProjectileId = useSelectionStore((s) => s.selectedProjectileId);
  const selectedDecoyId = useSelectionStore((s) => s.selectedDecoyId);
  const selectedHex = useSelectionStore((s) => s.selectedHex);
  const selectUnit = useSelectionStore((s) => s.selectUnit);
  const selectProjectile = useSelectionStore((s) => s.selectProjectile);
  const selectDecoy = useSelectionStore((s) => s.selectDecoy);
  const selectHex = useSelectionStore((s) => s.selectHex);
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

  // Applique au store ce que le clic sur une case déclenche (règles : `resolveCellClick`).
  const select = (chosen: Selectable) => {
    if (chosen.kind === 'unit') selectUnit(chosen.id);
    else if (chosen.kind === 'projectile') selectProjectile(chosen.id);
    else selectDecoy(chosen.id);
  };
  const onCellClick = (hex: engine.Hex) => {
    selectHex(hex);
    const intent = resolveCellClick(hex, {
      fire,
      decoy,
      moving: move !== null,
      pickingWaypoint: route?.picking === true,
      units,
      projectiles,
      decoys,
      current: {
        unitId: selectedUnitId,
        projectileId: selectedProjectileId,
        decoyId: selectedDecoyId,
      },
    });
    switch (intent.kind) {
      case 'fire_target':
        chooseFireTarget(intent.contactId, intent.hex);
        break;
      case 'decoy_hex':
        chooseDecoyHex(intent.hex);
        break;
      case 'select':
        select(intent.item);
        break;
      case 'move_destination':
        previewDestination(intent.hex);
        break;
      case 'carrier_waypoint':
        previewWaypoint(intent.hex);
        break;
      case 'clear_selection':
        selectUnit(null);
        break;
    }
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
              <RouteOverlay view={route} />
              {selected && (
                <g transform={`translate(${selected.x} ${selected.y})`} pointerEvents="none">
                  <polygon points={HEX_POINTS} fill="none" stroke="#5fd3ff" strokeWidth="1.6" />
                </g>
              )}
              {goal && <FinishFlag hex={goal} />}
              {units.map((u) => (
                <UnitToken
                  key={u.id}
                  unit={u}
                  selected={u.id === selectedUnitId}
                  slideKey={animation.stepKey}
                  slide={
                    animation.slides.has(u.id)
                      ? slideStyle(animation.slides.get(u.id)!, animation.speed)
                      : undefined
                  }
                />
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
                projectiles={projectiles.filter((p) => !animation.hiddenProjectileIds.has(p.id))}
                occupiedHexes={occupiedHexes}
                orientations={orientations}
                selectedId={selectedProjectileId}
              />
              <AnimationLayer
                actors={animation.actors}
                speed={animation.speed}
                stepKey={animation.stepKey}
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
