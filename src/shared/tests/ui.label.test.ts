import type * as engine from '../../engine';
import type { LogEntry } from '../logbook.types';
import {
  sweepActionLabel,
  contactCaption,
  contactActionLabel,
  eventLabel,
  logCategoryLabel,
  logEntries,
  logEntryIds,
  logEntry,
  sweepDraftLabel,
  sweepResultLabel,
  fireDraftLabel,
  fireOptionLabel,
  fireResultLabel,
  fireTargetLabel,
  fireWarningLabel,
  projectileCaption,
} from '../ui.label';

const zone = [
  { col: 12, row: 5 },
  { col: 13, row: 5 },
  { col: 12, row: 6 },
];

describe('textes des contacts (AB-21, AB-23)', () => {
  it('cite « zone suspecte », « zone approximative » et toutes les cases, sans identifiant ni cible (AB-63)', () => {
    const text = contactActionLabel({ type: 'CONTACT_DETECTED', contactId: 'C-3', cycle: 5, zone });
    expect(text).toBe('zone suspecte détectée, zone approximative (12, 5) (13, 5) (12, 6)');
    expect(text).not.toContain('C-3');
    expect(text).not.toMatch(/frégate|sous-marin|hostile|ennemi/i);
  });

  it('donne la légende d’une case de zone : libellé générique, taille et cycle de détection', () => {
    const text = contactCaption({ kind: 'suspect', id: 'C-3', cycle: 5, zone });
    expect(text).toBe('Zone suspecte (zone approximative de 3 hexagones, détectée au cycle 5)');
    expect(text).not.toContain('C-3');
  });
});

describe('textes du balayage (AB-28, AB-30)', () => {
  const performed = (identified: Parameters<typeof sweepActionLabel>[0]['identified']) =>
    sweepActionLabel({
      type: 'SWEEP_PERFORMED',
      cycle: 5,
      unitId: 'F001',
      shipClass: 'frigate_da',
      identified,
    });

  it('journalise une recherche sans résultat', () => {
    expect(performed([])).toBe('balayage, aucun nouveau contact');
  });

  it('journalise une identification avec son type et sa position exacte', () => {
    expect(
      performed([
        {
          contactId: 'C-5',
          targetType: 'submarine',
          position: { col: 14, row: 22 },
          unitId: 'H001',
        },
      ]),
    ).toBe('balayage, contact identifié H001, sous-marin en (14, 22)');
  });

  it('tient plusieurs identifications dans une seule entrée, sans citer la classe', () => {
    const text = performed([
      { contactId: 'C-5', targetType: 'submarine', position: { col: 14, row: 22 }, unitId: 'H001' },
      { contactId: 'C-6', targetType: 'frigate', position: { col: 15, row: 20 }, unitId: 'H002' },
    ]);
    expect(text).toBe(
      'balayage, contacts identifiés H001, sous-marin en (14, 22) ; H002, frégate en (15, 20)',
    );
    expect(text).not.toMatch(/FREMM|ASM|hostile|ennemi/i);
  });

  it('donne la légende d’une case de contact identifié, à jour ou ancien', () => {
    const contact = {
      kind: 'identified',
      id: 'C-5',
      cycle: 5,
      targetType: 'submarine',
      position: { col: 14, row: 22 },
      stale: false,
      unitId: 'H003',
    } as const;
    expect(contactCaption(contact)).toBe(
      'Contact identifié H003 : sous-marin, position exacte (14, 22), détecté au cycle 5',
    );
    expect(contactCaption({ ...contact, stale: true })).toBe(
      'Contact identifié H003 : sous-marin, position exacte (14, 22), détecté au cycle 5 (ancien)',
    );
  });

  it('donne le retour explicite de 4 secondes et la consigne du brouillon', () => {
    expect(sweepResultLabel(0)).toBe('Aucun nouveau contact');
    expect(sweepResultLabel(1)).toBe('Contact identifié');
    expect(sweepResultLabel(2)).toBe('Contacts identifiés');
    expect(sweepDraftLabel('Frégate DA', 4, 60)).toContain('portée 4 hexagones (60 cases');
    expect(sweepDraftLabel('Frégate DA', 1, 6)).toContain('portée 1 hexagone ');
  });
});

describe('texte du journal de chaque événement (D-11)', () => {
  const from = { col: 2, row: 4 };
  const to = { col: 3, row: 4 };

  it('décrit un déplacement, normal ou interrompu, sans révéler l’obstacle (SF-02 §7)', () => {
    const moved = {
      type: 'UNIT_MOVED',
      unitId: 'F002',
      shipClass: 'fremm',
      from,
      to,
      cycle: 1,
      order: 'pursue',
      destination: { col: 6, row: 4 },
    } as const;
    expect(eventLabel(moved)).toBe(
      'F002 : poursuite de la destination (6, 4) : de (2, 4) à (3, 4)',
    );
    expect(eventLabel({ ...moved, interrupted: true })).toBe(
      'F002 : poursuite de la destination (6, 4) : déplacement interrompu, de (2, 4) à (3, 4)',
    );
    expect(eventLabel({ ...moved, order: 'change_destination', destination: to })).toBe(
      'F002 : nouvelle destination (3, 4) : de (2, 4) à (3, 4), destination atteinte',
    );
  });

  it('décrit le lancement, l’ouverture d’un cycle et les événements du porte-avions', () => {
    expect(eventLabel({ type: 'MISSION_LAUNCHED', mission: 'escort', cycle: 1 })).toBe(
      'Mission lancée : Escorte de porte-avions',
    );
    expect(eventLabel({ type: 'CYCLE_STARTED', cycle: 3 })).toBe('Ouverture du cycle 3');
    expect(eventLabel({ type: 'CARRIER_MOVED', from, to, cycle: 1, unitId: 'F001' })).toBe(
      'F001 : navigation de (2, 4) vers (3, 4)',
    );
    expect(eventLabel({ type: 'MISSION_WON', cycle: 4, cause: 'carrier_arrived' })).toContain(
      'Mission réussie',
    );
  });

  it('décrit les tirs et les projectiles sans révéler de détail caché (AB-49)', () => {
    expect(
      eventLabel({
        type: 'SHOT_FIRED',
        cycle: 1,
        unitId: 'F002',
        shipClass: 'frigate_da',
        weapon: 'torpedo',
        projectileId: 'TPL-F001',
        contactId: 'C-2',
        hex: from,
      }),
    ).toBe('F002 : tir de torpille TPL-F001 sur une zone suspecte, hexagone choisi (2, 4)');
    // Cible identifiée : l'identifiant de la cible, déjà connu, est cité (AB-63).
    const identifiedShot = {
      type: 'SHOT_FIRED',
      cycle: 1,
      unitId: 'F002',
      shipClass: 'frigate_da',
      weapon: 'missile',
      projectileId: 'MSL-F001',
      contactId: 'C-2',
    } as const;
    const sweep: engine.GameEvent = {
      type: 'SWEEP_PERFORMED',
      cycle: 1,
      unitId: 'F002',
      shipClass: 'frigate_da',
      identified: [
        { contactId: 'C-2', unitId: 'H003', targetType: 'frigate', position: { col: 1, row: 1 } },
      ],
    };
    // Le navire visé est retrouvé par le contact, grâce à l'identification qui précède le tir.
    expect(logEntries([sweep, identifiedShot])[1]?.action).toBe(
      'tir de missile MSL-F001 sur le contact H003',
    );
    // Le tir n'est décrit qu'avec le journal qui porte l'identification ; filtrer ensuite ne la perd pas.
    expect(
      logEntries([sweep, identifiedShot])
        .filter((e) => e.category === 'fire')
        .map((e) => e.action),
    ).toEqual(['tir de missile MSL-F001 sur le contact H003']);
    expect(() => logEntry(identifiedShot)).toThrow(/sans identification/);
    expect(
      eventLabel({
        type: 'PROJECTILE_DETECTED',
        cycle: 1,
        projectileId: 'MSL-H002',
        weapon: 'missile',
        position: from,
      }),
    ).toBe('Projectile détecté : missile MSL-H002 en (2, 4)');
    expect(
      eventLabel({
        type: 'PROJECTILE_NEUTRALISED',
        cycle: 1,
        projectileId: 'TPL-F002',
        weapon: 'torpedo',
      }),
    ).toBe('La torpille TPL-F002 est restée sans effet');
  });

  it('décrit un impact : l’arme en sujet, la cible alliée nommée par son identifiant et sa classe, sans détail hostile', () => {
    const base = { type: 'PROJECTILE_IMPACT', cycle: 1, projectileId: 'MSL-H001' } as const;
    const friend = { side: 'friend', unitId: 'F002', shipClass: 'fremm' } as const;
    const missile = { ...base, weapon: 'missile' } as const;
    expect(eventLabel({ ...missile, result: 'hit', victim: friend })).toBe(
      'Un missile MSL-H001 a touché la cible F002 (FREMM multimission)',
    );
    expect(eventLabel({ ...missile, result: 'destroyed', victim: friend })).toBe(
      'Un missile MSL-H001 a détruit la cible F002 (FREMM multimission)',
    );
    expect(eventLabel({ ...missile, result: 'missed', victim: friend })).toBe(
      'Un missile MSL-H001 a manqué la cible F002 (FREMM multimission)',
    );
    expect(eventLabel({ ...base, weapon: 'torpedo', result: 'missed', victim: friend })).toBe(
      'Une torpille MSL-H001 a manqué la cible F002 (FREMM multimission)',
    );
    expect(eventLabel({ ...missile, result: 'hit', victim: { side: 'hostile' } })).toBe(
      'Un missile MSL-H001 a touché un navire hostile',
    );
    expect(
      eventLabel({ ...base, weapon: 'torpedo', result: 'destroyed', victim: { side: 'hostile' } }),
    ).toBe('Une torpille MSL-H001 a détruit un navire hostile');
  });

  it('ajoute le composant mis hors service d’une unité alliée touchée (AB-54)', () => {
    const friend = { side: 'friend', unitId: 'F002', shipClass: 'fremm' } as const;
    expect(
      eventLabel({
        type: 'PROJECTILE_IMPACT',
        cycle: 1,
        projectileId: 'TPL-H001',
        weapon: 'torpedo',
        result: 'hit',
        victim: friend,
        componentDisabled: 'propeller-shaft',
      }),
    ).toBe(
      'Une torpille TPL-H001 a touché la cible F002 (FREMM multimission) : arbre de transmission hors service',
    );
  });

  it('annonce une tentative d’interception, réussie ou non (AB-59)', () => {
    const attempt = {
      type: 'INTERCEPTION_ATTEMPTED',
      cycle: 2,
      unitId: 'F002',
      shipClass: 'frigate_da',
      projectileId: 'MSL-H004',
    } as const;
    expect(eventLabel({ ...attempt, intercepted: true })).toBe(
      'Un missile ennemi MSL-H004 a été neutralisé par F002 (Frégate DA)',
    );
    expect(eventLabel({ ...attempt, intercepted: false })).toBe(
      'F002 : défense antimissile : missile MSL-H004 non intercepté',
    );
  });

  it('annonce un signal perdu pour un projectile allié intercepté (AB-59)', () => {
    expect(
      eventLabel({
        type: 'PROJECTILE_SIGNAL_LOST',
        cycle: 2,
        unitId: 'F002',
        projectileId: 'MSL-F004',
        weapon: 'missile',
        shipClass: 'fremm',
      }),
    ).toBe(
      // Un échec d'impact a son propre événement : le signal n'est perdu que par neutralisation.
      "F002 : signal perdu, le missile MSL-F004 (lancé par FREMM multimission) a probablement été neutralisé par l'adversaire",
    );
  });

  it('annonce le déploiement d’un leurre et la diversion d’un projectile ennemi (AB-60)', () => {
    const deployed = {
      type: 'DECOY_DEPLOYED',
      cycle: 2,
      unitId: 'F002',
      shipClass: 'fremm',
      decoyId: 'L-F001',
      hex: { col: 3, row: 4 },
    } as const;
    expect(eventLabel({ ...deployed, weapon: 'missile' })).toContain(
      'leurre antimissile L-F001 déployé',
    );
    expect(eventLabel({ ...deployed, weapon: 'torpedo' })).toContain(
      'leurre antitorpille L-F001 déployé',
    );
    const diverted = {
      type: 'DECOY_DIVERTED',
      cycle: 2,
      projectileId: 'MSL-H004',
      decoyId: 'L-F001',
      shipClass: 'frigate_da',
    } as const;
    expect(eventLabel({ ...diverted, weapon: 'missile' })).toBe(
      'Le missile ennemi MSL-H004 a été dévié par le leurre L-F001 de Frégate DA',
    );
    expect(eventLabel({ ...diverted, weapon: 'torpedo' })).toBe(
      'La torpille ennemie MSL-H004 a été déviée par le leurre L-F001 de Frégate DA',
    );
  });

  it('annonce la réparation d’un composant et la perte de PV de la coque (AB-54)', () => {
    expect(
      eventLabel({
        type: 'COMPONENT_REPAIRED',
        cycle: 2,
        unitId: 'F002',
        shipClass: 'fremm',
        component: 'sensors',
      }),
    ).toBe('F002 : capteurs de détections de nouveau en service');
    const hull = {
      type: 'HULL_DAMAGED',
      cycle: 2,
      unitId: 'F002',
      shipClass: 'fremm',
      hpLost: 10,
    } as const;
    expect(eventLabel({ ...hull, destroyed: false })).toBe(
      'F002 : structure du navire endommagée, 10 PV perdus',
    );
    expect(eventLabel({ ...hull, destroyed: true })).toBe(
      'F002 : structure du navire endommagée, 10 PV perdus, navire détruit',
    );
  });

  it('annonce la fin de mission avec sa cause', () => {
    expect(eventLabel({ type: 'MISSION_WON', cycle: 2, cause: 'hostile_fleet_destroyed' })).toBe(
      'Mission réussie : La flotte ennemie est détruite.',
    );
    expect(eventLabel({ type: 'MISSION_LOST', cycle: 2, cause: 'carrier_destroyed' })).toBe(
      'Mission perdue : Le porte-avions est détruit.',
    );
  });

  it('délègue les contacts et le balayage à leurs textes dédiés', () => {
    expect(eventLabel({ type: 'CONTACT_DETECTED', contactId: 'C-1', cycle: 1, zone: [from] })).toBe(
      'Veille : zone suspecte détectée, zone approximative (2, 4)',
    );
    expect(
      eventLabel({
        type: 'SWEEP_PERFORMED',
        cycle: 1,
        unitId: 'F002',
        shipClass: 'frigate_da',
        identified: [],
      }),
    ).toBe('F002 : balayage, aucun nouveau contact');
  });
});

describe('textes du tir (AB-45)', () => {
  it('récapitule l’arme, la cible et le stock, au singulier comme au pluriel', () => {
    expect(fireDraftLabel('Frégate DA', 'missile', 6, 'contact C-1 (frégate)')).toBe(
      'Frégate DA : missile, contact C-1 (frégate) (6 restants)',
    );
    expect(fireDraftLabel('Sous-marin', 'torpedo', 1, 'zone C-2, hexagone (4, 3)')).toBe(
      'Sous-marin : torpille, zone C-2, hexagone (4, 3) (1 restant)',
    );
  });

  it('nomme la cible : contact identifié, zone avec son hexagone, ou invite à choisir', () => {
    const identified = {
      kind: 'identified',
      id: 'C-1',
      cycle: 1,
      targetType: 'submarine',
      position: { col: 4, row: 4 },
      stale: false,
      unitId: 'H003',
    } as const;
    const suspect = { kind: 'suspect', id: 'C-2', cycle: 1, zone } as const;
    const candidate: engine.ShotCandidate = { contactId: 'C-1', kind: 'identified', hexes: [] };
    expect(fireTargetLabel(candidate, identified, null)).toBe('contact H003 (sous-marin)');
    expect(fireTargetLabel({ ...candidate, kind: 'suspect' }, suspect, { col: 12, row: 5 })).toBe(
      'zone suspecte, détectée au cycle 1, centre (12, 5), hexagone (12, 5)',
    );
    expect(fireTargetLabel(undefined, undefined, null)).toBe('cible à choisir');
    expect(fireOptionLabel(suspect)).toBe('Zone suspecte, détectée au cycle 1, centre (12, 5)');
    expect(fireOptionLabel(identified)).toBe('H003 — sous-marin identifié');
  });

  it('avertit des lignes de tir amies, annonce le lancement et légende un projectile', () => {
    expect(fireWarningLabel.FRIENDLY_ON_ROUTE).toMatch(/croise une unité alliée/);
    expect(fireWarningLabel.FRIENDLY_ON_AIMED_HEX).toMatch(/occupe la case visée/);
    expect(fireResultLabel.missile).toBe('Missile lancé');
    expect(fireResultLabel.torpedo).toBe('Torpille lancée');
    const shot: engine.ObservedProjectile = {
      id: 'TPL-H002',
      weapon: 'torpedo',
      side: 'hostile',
      position: { col: 2, row: 4 },
      route: [],
      status: 'unknown',
    };
    expect(projectileCaption(shot)).toBe('torpille hostile TPL-H002 — cible inconnue');
  });
});

describe('entrées du journal : catégorie, ton et unité', () => {
  const base = {
    type: 'PROJECTILE_IMPACT',
    cycle: 3,
    projectileId: 'P-1',
    weapon: 'missile',
  } as const;
  const friend = { side: 'friend', unitId: 'F002', shipClass: 'fremm' } as const;
  const hostile = { side: 'hostile' } as const;

  it('un impact ou une destruction sur un navire hostile est favorable, sans unité nommée', () => {
    expect(logEntry({ ...base, result: 'hit', victim: hostile })).toMatchObject({
      cycle: 3,
      category: 'impact',
      tone: 'favorable',
      unit: null,
    });
    expect(logEntry({ ...base, result: 'destroyed', victim: hostile })).toMatchObject({
      category: 'destruction',
      tone: 'favorable',
      unit: null,
    });
  });

  it('un impact ou une destruction sur une unité alliée est défavorable ; un tir manqué, neutre', () => {
    expect(logEntry({ ...base, result: 'hit', victim: friend }).tone).toBe('unfavorable');
    expect(logEntry({ ...base, result: 'destroyed', victim: friend })).toMatchObject({
      category: 'destruction',
      tone: 'unfavorable',
    });
    expect(logEntry({ ...base, result: 'missed', victim: friend }).tone).toBe('neutral');
  });

  it('classe la coque endommagée en « Systèmes », et en « Destruction » si le navire est perdu', () => {
    const hull = {
      type: 'HULL_DAMAGED',
      cycle: 2,
      unitId: 'F002',
      shipClass: 'fremm',
      hpLost: 10,
    } as const;
    expect(logEntry({ ...hull, destroyed: false })).toMatchObject({
      category: 'systems',
      tone: 'unfavorable',
      unit: 'F002',
    });
    expect(logEntry({ ...hull, destroyed: true }).category).toBe('destruction');
  });

  it('nomme l’unité alliée, « Veille » ou le porte-avions, jamais une unité hostile', () => {
    const from = { col: 1, row: 1 };
    const to = { col: 2, row: 1 };
    expect(
      logEntry({ type: 'CONTACT_DETECTED', contactId: 'C-1', cycle: 1, zone: [from] }),
    ).toMatchObject({
      category: 'detection',
      unit: 'Veille',
    });
    expect(logEntry({ type: 'CARRIER_MOVED', from, to, cycle: 1, unitId: 'F001' })).toMatchObject({
      category: 'navigation',
      unit: 'F001',
    });
    expect(
      logEntry({
        type: 'PROJECTILE_DETECTED',
        cycle: 1,
        projectileId: 'P-2',
        weapon: 'missile',
        position: from,
      }).unit,
    ).toBeNull();
  });

  it('classe les événements de mission et colore le résultat final', () => {
    expect(logEntry({ type: 'CYCLE_STARTED', cycle: 4 })).toMatchObject({
      category: 'mission',
      tone: 'neutral',
      action: 'Ouverture du cycle 4',
    });
    expect(logEntry({ type: 'MISSION_WON', cycle: 4, cause: 'carrier_arrived' }).tone).toBe(
      'favorable',
    );
    expect(logEntry({ type: 'MISSION_LOST', cycle: 4, cause: 'carrier_destroyed' }).tone).toBe(
      'unfavorable',
    );
  });

  it('nomme chaque catégorie en français', () => {
    expect(logCategoryLabel.destruction).toBe('Destruction');
    expect(logCategoryLabel.systems).toBe('Systèmes');
  });
});

describe('identifiants cités par une entrée du journal (AB-64)', () => {
  const entry = (unit: string | null, action: string): LogEntry => ({
    cycle: 1,
    category: 'fire',
    tone: 'neutral',
    unit,
    action,
  });

  it('relève chaque identifiant une fois, sans couper ceux qui ont un préfixe', () => {
    expect(
      logEntryIds(entry('F002', 'tir de missile MSL-F001 sur le contact H003 ; leurre L-H004')),
    ).toEqual(['F002', 'MSL-F001', 'H003', 'L-H004']);
    expect(
      logEntryIds(entry('F001', 'Un missile TPL-H012 a touché F001 (FREMM multimission)')),
    ).toEqual(['F001', 'TPL-H012']);
  });

  it('ne trouve rien dans une zone suspecte, une unité sans identifiant ou des coordonnées', () => {
    expect(
      logEntryIds(entry('Veille', 'zone suspecte détectée, zone approximative (12,5) (13,5)')),
    ).toEqual([]);
    expect(logEntryIds(entry(null, 'Ouverture du cycle 3'))).toEqual([]);
  });
});
