import { useMemo } from 'react';
import * as engine from '../../../engine';
import { useDecoyDraftStore } from '../../../store/decoy-draft.store';

/**
 * Brouillon de leurre : le déploiement en préparation, pas encore exécuté. Le droit de déployer vient
 * de `specialActionBlocker`, les hexagones possibles de `deployableHexes` : l'interface ne calcule
 * aucune règle (AB-60).
 */
export interface DecoyDraft {
  unit: engine.Unit;
  /** Types de leurre dont l'unité a encore en stock, parmi lesquels choisir. */
  weapons: engine.WeaponKind[];
  /** Type retenu : le choix du joueur, ou l'unique type en stock. */
  weapon: engine.WeaponKind | null;
  /** Hexagones d'eau à portée de déploiement, surlignés sur la carte. */
  hexes: engine.Hex[];
  /** Hexagone retenu, toujours l'un des hexagones possibles. */
  hex: engine.Hex | null;
}

/** Déploiement en cours de préparation, ou `null` s'il n'y en a pas ou s'il n'est plus possible. */
export function useDecoyDraft(mission: engine.MissionState): DecoyDraft | null {
  const unitId = useDecoyDraftStore((s) => s.unitId);
  const weapon = useDecoyDraftStore((s) => s.weapon);
  const hex = useDecoyDraftStore((s) => s.hex);
  // L'unité ne repose que sur ce que le joueur connaît (SF-04 §1).
  const observation = useMemo(() => engine.observeFriend(mission), [mission]);
  const unit = observation.units.find((u) => u.id === unitId);
  const possible =
    unit !== undefined &&
    observation.outcome === null &&
    engine.specialActionBlocker(
      observation.units,
      unit,
      'deploy_decoy',
      observation.cycle,
      engine.defaultConfig,
    ) === null;

  return useMemo(() => {
    if (!unit || !possible) return null;
    const weapons = engine.WEAPON_KINDS.filter((kind) => unit.decoys[kind] > 0);
    if (weapons.length === 0) return null;
    const hexes = engine.deployableHexes(observation.map, unit, engine.defaultConfig);
    const only = weapons.length === 1 ? weapons[0] : undefined;
    return {
      unit,
      weapons,
      weapon: weapon && weapons.includes(weapon) ? weapon : (only ?? null),
      hexes,
      hex: hex && hexes.some((h) => engine.sameHex(h, hex)) ? hex : null,
    };
  }, [observation, unit, possible, weapon, hex]);
}
