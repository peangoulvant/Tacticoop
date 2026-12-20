import * as engine from '../../../../engine';
import type { Resolution } from '../../../../store/game.store';
import type { AnimationActor } from '../../../../shared/animation.types';
import { buildAnimationScript } from '../animation-script.service';
import { travelMs, MOVE, SETTLE_MS } from '../animation-duration.config';
import {
  FRIGATE_HEX,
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
    // Une trame sans événement ni changement visible n'a pas d'étape : le script est une
    // sous-suite ordonnée des trames, qui garde la dernière.
    expect(script.length).toBeLessThanOrEqual(resolution.frames.length);
    let from = 0;
    for (const step of script) {
      const at = resolution.frames.findIndex((f, i) => i >= from && f.state === step.mission);
      expect(at).toBeGreaterThanOrEqual(from);
      expect(step.shown).toBe(resolution.frames[at]!.upTo);
      expect(step.durationMs).toBeGreaterThan(0);
      from = at + 1;
    }
    // La dernière étape montre ce que le joueur connaît de l'état final.
    expect(engine.observeFriend(script.at(-1)!.mission)).toEqual(
      engine.observeFriend(resolution.frames.at(-1)!.state),
    );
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
      // Connu du joueur : vu avant ou après la trame, ou annoncé par un événement de détection.
      const known = new Set([
        ...engine.observeFriend(resolution.before).projectiles.map((p) => p.id),
        ...engine.observeFriend(step.mission).projectiles.map((p) => p.id),
        ...resolution.events.flatMap((e) =>
          e.type === 'PROJECTILE_DETECTED' ? [e.projectileId] : [],
        ),
      ]);
      const text = JSON.stringify(step.actors);
      for (const id of hostileIds) expect(text).not.toContain(`"${id}"`);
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

  it('un changement visible sans événement reçoit une brève étape, un changement caché aucune', () => {
    const mission = launchedMission();
    const friend = mission.units.find((u) => u.side === 'friend')!;
    const hostile = mission.units.find((u) => u.side === 'hostile')!;
    const wounded = {
      ...mission,
      units: mission.units.map((u) => (u.id === friend.id ? { ...u, hp: u.hp - 10 } : u)),
    };
    const hidden = {
      ...mission,
      units: mission.units.map((u) => (u.id === hostile.id ? { ...u, hp: u.hp - 10 } : u)),
    };
    const visibleStep = buildAnimationScript({
      id: 1,
      before: mission,
      events: [],
      frames: [{ upTo: 0, state: wounded }],
    });
    expect(visibleStep.map((s) => s.durationMs)).toEqual([SETTLE_MS]);
    expect(visibleStep[0]!.actors).toEqual([]);
    const hiddenStep = buildAnimationScript({
      id: 2,
      before: mission,
      events: [],
      frames: [{ upTo: 0, state: hidden }],
    });
    expect(hiddenStep).toEqual([]);
  });

  it('un projectile qui touche une unité alliée est vu en vol, puis son éclat éclot à l’arrivée', () => {
    const mission = missileMission(rngStateWhereMissileHits());
    const submarine = mission.units.find((u) => u.shipClass === 'submarine')!;
    const result = engine.executeCommand(
      mission,
      { type: 'END_ACTIVATION', unitId: submarine.id },
      engine.defaultConfig,
    );
    if (!result.ok || !result.frames) throw new Error('refusé');
    const steps = buildAnimationScript({
      id: 1,
      before: mission,
      events: result.events,
      frames: result.frames,
    });
    const impactStep = steps.find((s) => s.actors.some((a) => a.kind === 'glide'))!;
    const glide = impactStep.actors.find((a) => a.kind === 'glide')!;
    expect(glide).toMatchObject({
      projectileId: 'MSL-H001',
      from: { col: 8, row: 6 },
      to: FRIGATE_HEX,
    });
    const burst = impactStep.actors.find(
      (a) => a.kind === 'burst' && a.tone === 'impact',
    ) as Extract<AnimationActor, { kind: 'burst' }>;
    expect(burst.delayMs).toBe(glide.ms);
    expect(impactStep.durationMs).toBeGreaterThanOrEqual(glide.ms + burst.ms);
  });

  it('un missile du joueur est vu en vol jusqu’à la case visée, où l’éclat éclot', () => {
    const base = missileMission(1);
    const mine = {
      ...base.projectiles[0]!,
      id: 'MSL-F001',
      side: 'friend',
      position: { col: 8, row: 6 },
      route: [
        { col: 9, row: 6 },
        { col: 10, row: 6 },
        { col: 11, row: 6 },
        { col: 12, row: 6 },
      ],
      aimedHex: { col: 12, row: 6 },
    } as engine.Projectile;
    const before = { ...base, projectiles: [mine] };
    const after = { ...base, projectiles: [] };
    const steps = buildAnimationScript({
      id: 1,
      before,
      events: [
        {
          type: 'PROJECTILE_IMPACT',
          cycle: 1,
          projectileId: 'MSL-F001',
          weapon: 'missile',
          result: 'hit',
          victim: { side: 'hostile' },
        },
      ],
      frames: [{ upTo: 1, state: after }],
    });
    const glide = steps[0]!.actors.find((a) => a.kind === 'glide')!;
    expect(glide).toMatchObject({ from: { col: 8, row: 6 }, to: { col: 12, row: 6 } });
    const burst = steps[0]!.actors.find((a) => a.kind === 'burst') as Extract<
      AnimationActor,
      { kind: 'burst' }
    >;
    expect(burst.hex).toEqual({ col: 12, row: 6 });
    expect(burst.delayMs).toBe(glide.ms);
  });
});
