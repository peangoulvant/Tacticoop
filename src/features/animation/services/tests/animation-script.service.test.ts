import * as engine from '../../../../engine';
import type { Resolution } from '../../../../store/game.store';
import { buildAnimationScript } from '../animation-script.service';
import { travelMs, MOVE } from '../animation-duration.config';
import {
  launchedMission,
  missileMission,
  rngStateWhereMissileHits,
  sweepResolution,
} from '../../../../shared/tests/animation-fixture.model';

describe('buildAnimationScript', () => {
  const resolution = sweepResolution(missileMission(rngStateWhereMissileHits()));
  const script = buildAnimationScript(resolution);

  it('donne une étape par trame qui a quelque chose à montrer, dans l’ordre des trames', () => {
    expect(resolution.frames.length).toBeGreaterThan(1);
    expect(script.length).toBe(resolution.frames.length);
    script.forEach((step, i) => {
      expect(step.mission).toBe(resolution.frames[i]!.state);
      expect(step.shown).toBe(resolution.frames[i]!.upTo);
      expect(step.durationMs).toBeGreaterThan(0);
    });
  });

  it('le nombre d’événements visibles croît au sens large et atteint le lot complet', () => {
    const shown = script.map((s) => s.shown);
    for (let i = 1; i < shown.length; i++) expect(shown[i]!).toBeGreaterThanOrEqual(shown[i - 1]!);
    expect(shown.at(-1)).toBe(resolution.events.length);
  });

  it('le balayage dure 1 s à ×1 avec son anneau, l’impact suit à l’étape suivante', () => {
    expect(script[0]!.durationMs).toBe(1000);
    expect(script[0]!.actors.some((a) => a.kind === 'ring')).toBe(true);
    expect(script.slice(1).some((s) => s.actors.some((a) => a.kind === 'burst'))).toBe(true);
  });

  it('les PV de la frégate sont ceux de la trame : intacts avant l’impact, réduits après', () => {
    const hp = script.map((s) => s.mission.units.find((u) => u.shipClass === 'frigate_da')!.hp);
    expect(hp.at(-1)!).toBeLessThan(hp[0]!);
    const impactAt = resolution.events.findIndex((e) => e.type === 'PROJECTILE_IMPACT');
    script.forEach((step, i) => {
      if (step.shown <= impactAt) expect(hp[i]).toBe(hp[0]);
    });
  });

  it('aucun acteur ne cite une unité hostile ni un projectile inconnu (brouillard de guerre)', () => {
    const hostileIds = resolution.before.units.filter((u) => u.side === 'hostile').map((u) => u.id);
    for (const step of script) {
      const known = new Set(engine.observeFriend(step.mission).projectiles.map((p) => p.id));
      const text = JSON.stringify(step.actors);
      for (const id of hostileIds) expect(text).not.toContain(id);
      for (const actor of step.actors) {
        if (actor.kind === 'glide') expect(known.has(actor.projectileId)).toBe(true);
      }
    }
  });
});

describe('trames sans rien de visible', () => {
  it('une action cachée de l’IA n’a ni étape ni durée', () => {
    const before = launchedMission();
    const moved: Resolution = {
      id: 1,
      before,
      events: [],
      frames: [
        {
          upTo: 0,
          state: {
            ...before,
            units: before.units.map((u) =>
              u.side === 'hostile' ? { ...u, position: { col: 0, row: 0 } } : u,
            ),
          },
        },
      ],
    };
    expect(buildAnimationScript(moved)).toEqual([]);
  });
});

describe('révélation au bon moment', () => {
  it('le contact identifié par un balayage n’apparaît qu’à la trame de ce balayage', () => {
    for (let seed = 1; seed < 200; seed++) {
      const base = missileMission(seed);
      const hostile = base.units.find((u) => u.side === 'hostile')!;
      const near = {
        ...base,
        projectiles: [],
        units: base.units.map((u) =>
          u.id === hostile.id ? { ...u, position: { col: 4, row: 9 } } : u,
        ),
      };
      const resolution = sweepResolution(near);
      const identified = resolution.events.some(
        (e) => e.type === 'SWEEP_PERFORMED' && e.identified.length > 0,
      );
      if (!identified) continue;
      const known = (mission: engine.MissionState) =>
        engine.observeFriend(mission).contacts.filter((c) => c.kind === 'identified').length;
      expect(known(resolution.before)).toBe(0);
      expect(known(buildAnimationScript(resolution)[0]!.mission)).toBeGreaterThan(0);
      return;
    }
    throw new Error('aucun tirage n’identifie le navire');
  });
});

describe('travelMs', () => {
  it('est proportionnelle à la distance, bornée', () => {
    expect(travelMs(1, MOVE)).toBe(300);
    expect(travelMs(3, MOVE)).toBe(750);
    expect(travelMs(50, MOVE)).toBe(1200);
  });
});
