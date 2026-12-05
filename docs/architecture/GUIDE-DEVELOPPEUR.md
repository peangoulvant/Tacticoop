# Guide du développeur — Tacticoop v1.0 

Document d'accueil pour un développeur qui découvre le code. Il explique **où est quoi**, **comment une action traverse l'application** et **comment ajouter** une règle sans casser l'architecture. Il ne duplique ni les règles de jeu ([Game Design](../game-design/README.md)), ni les contrats détaillés ([MOTEUR-ET-ETAT.md](MOTEUR-ET-ETAT.md), [PERSISTANCE.md](PERSISTANCE.md)), ni les conventions ([QUALITE-ET-IMPLEMENTATION.md](QUALITE-ET-IMPLEMENTATION.md)).

## S'orienter dans la documentation

Le guide est le point d'entrée pour comprendre le code et savoir où poursuivre la lecture. Les flèches représentent des chemins de lecture, pas des dépendances logicielles.

```mermaid
flowchart TB
    A["`**GUIDE-DEVELOPPEUR.md**<br>*Comment travailler sur le projet ?*`"]:::doc
    B["`**00-architecture**<br>*Comprendre les couches et leurs responsabilités*`"]:::architecture
    C["`**FL-01 à FL-13**<br>*Comprendre l'exécution d'une fonctionnalité*`"]:::flow
    D["`**Code source**<br>*Comment ?*`"]:::doc
    E["`**GDD / SF**<br>*Pourquoi et quel comportement attendu ?*`"]:::doc
    F["`**Tests**<br>*Qu'est-ce qui est vérifié ?*`"]:::doc
    T["`**TRACEABILITY.md**<br>*Traçabilité des exigences*`"]:::doc

    A --> B
    A --> C
    C --> D & E & F
    T -.-> D & E & F

    classDef doc fill:#f1f5f9,stroke:#64748b,stroke-width:2px,color:#1e293b
    classDef architecture fill:#BBDEFB,stroke:#2563eb,stroke-width:2px,color:#1e3a8a
    classDef flow fill:#d1fae5,stroke:#0d9488,stroke-width:2px,color:#134e4a
```

[Architecture générale](../diagrams/00-architecture.md) · [Index des parcours FL](../diagrams/README.md) · [Code source](../../src/) · [Game Design](../game-design/README.md) · [Spécifications fonctionnelles](../functional-specs/README.md) · [Traçabilité et tests associés](../TRACEABILITY.md).

## 1. Carte du code

```
src/
├─ engine/        Les règles du jeu. Fonctions pures, sans React, Zustand ni IndexedDB.
│  ├─ core/         executeCommand, commandes, événements, erreurs, hasard (rng)
│  ├─ config/       GameConfig : TOUTES les valeurs du jeu (portées, probabilités, délais…)
│  ├─ map/          hexagones, carte, génération du relief
│  ├─ units/        unités, déplacement, porte-avions, force ennemie, actions spéciales
│  ├─ detection/    veille, balayage, contacts, projections des camps (observeFriend, observeHostile)
│  ├─ combat/       tirs, aperçu d'un tir (previewShot), projectiles (trajectoires, progression, impact), usure de la coque, défense active, leurres, épaves, visibilité des projectiles et des leurres
│  ├─ ai/           IA ennemie : objectif, déplacement, choix de l'unité, balayage, tir, réparation, leurre, tour (nom.ai.service.ts)
│  └─ missions/     préparation, lancement, activations, cycles
├─ persistence/   Sauvegarde : format JSON versionné, validation, stockage IndexedDB
├─ store/         Zustand : état de la partie, brouillons, sauvegarde automatique
├─ features/      Écrans et composants React, un dossier par sujet (carte, flotte, commandes…)
├─ shared/        Textes (ui.label, engine.label) et ressources (assets.config)
└─ app/           Point d'entrée, thème
```

Sens des dépendances : `features → store → engine`, et `store → persistence → engine`. Le moteur ne dépend de personne.

## 2. Le chemin d'une action (exemple : le balayage)

Voir [FL-03](../diagrams/flows/FL-03-sweep.md) pour le parcours complet, les branches et les tests associés.

1. **Clic** sur « Balayage » dans `features/fleet/.../unit-commands.component.tsx` → `startSweepDraft(unitId)` ouvre un *brouillon* (`store/sweep-draft.store.ts`). Rien n'est encore décidé : un brouillon n'est que de l'état d'interface.
2. La carte surligne les cases à portée : `useSweepDraft` demande au moteur `engine.sweepArea(...)`.
3. **Confirmer** → `confirmSweep(unitId)` → `dispatchAndCloseDrafts({ type: 'SWEEP', unitId })` → `useGameStore.dispatch` → `engine.executeCommand`.
4. Le moteur (`core/unit-commands.service.ts`, fonction `sweep`, partagée avec l'IA) vérifie les préconditions (`specialActionBlocker`), appelle la règle (`detection/sweep.service.ts`), enregistre l'usage (`special-action.service.ts`) et renvoie le **nouvel état** et un **événement** `SWEEP_PERFORMED`.
5. Le store publie l'état et l'événement ; React redessine. Le journal affiche `labels.eventLabel(event)` ; la sauvegarde automatique écrit le JSON (`store/auto-save.service.ts`).

Si le moteur refuse (`ok: false`), l'état ne change pas et l'interface affiche le message de l'erreur.

## 3. Règles d'or

- **L'interface ne calcule aucune règle.** Elle demande au moteur. Pour savoir ce que le joueur connaît, elle utilise `engine.observeFriend(mission)`, **jamais** `mission.units` (qui contient les navires hostiles cachés).
- **Aucune valeur de jeu en dur** : portée, probabilité, délai, part de terrain… tout est dans `GameConfig`. Les tests peuvent ainsi fabriquer une configuration (`{ ...defaultConfig, … }`).
- **Le hasard est injecté** : une fonction qui tire reçoit un générateur (`Rng`). En cours de partie, on le reprend avec `restoreRng(mission.rngState)` et on le rend à l'état. Un test fixe la graine pour être reproductible.
- **Une information cachée ne sort jamais du moteur** : la cible interne d'un contact (`source`) n'est ni dans la projection, ni dans les événements, ni dans le journal.
- **Un mot, une couche** : `plan` = calcul du moteur ; `draft` = état d'interface ; `watch` (veille) et `sweep` (balayage) = les deux détections.

## 4. Recettes

### Ajouter une commande du joueur
1. Ajouter son type à `MissionCommand` (`core/game.types.ts`).
2. Écrire son gestionnaire dans `core/mission-commands.service.ts` (ou, si l'IA doit aussi pouvoir l'utiliser, dans `core/unit-commands.service.ts` avec un paramètre `actor: Side`) ; le type `handlers` oblige à le brancher.
3. Ajouter ses codes d'erreur à `GameErrorCode` et leurs messages à `shared/engine.label.ts`.
4. Tester dans `core/tests/` : cas accepté, chaque refus, et « un refus ne consomme rien ».

### Ajouter un événement du journal
1. Ajouter son type à `GameEvent`. Le compilateur signale alors deux oublis : son texte (`eventDescribers`, `shared/ui.label.ts`) et sa validation (`persistence/format/event.validator.ts`).
2. Ne mettre dans l'événement que ce que le joueur a le droit de savoir.

### Ajouter une action spéciale
1. Ajouter sa valeur à `SPECIAL_ACTION_KINDS` et son `cooldownCycles` à `GameConfig.specialActions`.
2. Réutiliser `specialActionBlocker` (préconditions ; le matériel exigé se règle dans `equipmentBlocker`) et `recordSpecialAction` (délai de récupération) : le mécanisme est commun. Modèles : `fire()` (tir), `repair()` (réparation d'un composant choisi) et `deployDecoy()` (leurre : un stock par type, un hexagone choisi) dans `core/unit-commands.service.ts`, partagés avec l'IA. Attention : `recordSpecialAction` renvoie une copie complète de l'unité, tout champ modifié (un stock) s'écrit **après** elle.
3. Ajouter son store de brouillon, puis l'ajouter à `store/cancel-drafts.service.ts` (seul endroit qui connaît la liste). Modèles d'interface : le tir (`store/fire-draft.store.ts`, `features/commands/services/use-fire-draft.ts`, `fire-bar.component.tsx`) et le leurre, qui choisit en plus un hexagone sur la carte (`store/decoy-draft.store.ts`, `use-decoy-draft.ts`, `decoy-bar.component.tsx`, `decoy-overlay.component.tsx`) ; l'aperçu, les cibles et les avertissements viennent du moteur (`previewShot`, `shotCandidates`), l'interface n'en calcule aucun.

### Ajouter une valeur au jeu
La déclarer dans l'interface de `GameConfig`, lui donner sa valeur dans `defaultConfig`, la commenter avec un exemple chiffré, ajouter une assertion à `config/tests/game.config.test.ts`.

### Ajouter un champ à l'état (`MissionState`, `Unit`, `GameEvent`)
1. Mettre à jour le type et sa création (`createUnit`, `launchMission`…).
2. **Monter `SAVE_SCHEMA_VERSION`** (`persistence/format/save-format.service.ts`) : les anciennes sauvegardes sont alors traitées comme absentes (AB-08). Mettre à jour le validateur correspondant (`unit.validator.ts`, `contact.validator.ts`, `projectile.validator.ts`, `decoy.validator.ts`, `event.validator.ts`, `save.validator.ts`) : un champ non validé n'est pas contrôlé.
3. Ajouter le test d'aller-retour dans `persistence/format/tests/`.

### Faire jouer l'IA (AB-42)
- L'IA lit **uniquement** `observeHostile(mission)` (carte, mission, point B en escorte, ses unités, ses contacts) et agit par les **mêmes fonctions** que le joueur (`unit-commands.service.ts`) avec `actor = 'hostile'` : mêmes refus, mêmes limites, mêmes délais. Ces commandes ne produisent **aucun événement** pour le camp hostile.
- Un tour d'IA (`ai/turn.ai.service.ts`) enchaîne ses actions dans l'ordre décrit par le [FL-10](../diagrams/flows/FL-10-hostile-turn.md) et l'en-tête du fichier. Une activation alliée achevée déclenche **une** réaction (`reactToFriendActivation`) ; la clôture (`resolveCycleEnd`) fait jouer les restantes avant le porte-avions.
- Une unité n'obéit qu'à son camp : le joueur reçoit « introuvable » pour toute unité hostile. L'interface n'a jamais à lire `mission.units` pour compter ou afficher (`observeFriend(mission).units`).
- L'IA tire par `engagement.ai.service.ts` (`chooseShot`) : elle choisit le contact et l'arme dans `observeHostile`, vérifie la ligne de tir avec `previewShot` (mêmes avertissements que le joueur) puis passe par `fire()` ; elle répare (`repair.ai.service.ts`) et déploie des leurres (`decoy.ai.service.ts`) par les mêmes commandes que le joueur.
- Ajouter une décision à l'IA : un fichier `nom.ai.service.ts` pur (observation en entrée, intention ou commande en sortie), un test dans `ai/tests/` avec la fixture `mission-fixture.model.ts`, et un test de non-divulgation si la décision lit un état.

## 5. Glossaire

| Terme | Sens |
|---|---|
| Cycle | Tour de jeu : activations des unités alliées, puis clôture (porte-avions, veille). |
| Activation | Les ordres d'une unité pendant un cycle : « disponible », « en cours » (un ordre exécuté), « activée ». Une seule unité est « en cours » à la fois (SF-03.8). |
| Veille | Détection **automatique** de fin de cycle : un tirage par paire détecteur–cible à portée, qui donne un *contact suspect* (une zone). Valeurs : `GameConfig`, SF-04. |
| Balayage | Détection **voulue** par le joueur (action spéciale) : un tirage par navire hostile à portée, qui donne un *contact identifié* (type et position exacte). Fait du bruit (la veille repère plus facilement l'émetteur, ce cycle) et a un délai de récupération. Valeurs : `GameConfig`, SF-04. |
| Projectile | Missile ou torpille en vol (`MissionState.projectiles`). Résolu par `progressProjectiles` après chaque action exécutée (`acceptWithProgression`, AB-58) et à la clôture du cycle (AB-57), dans l'ordre du numéro de lancement. Un projectile adverse est identifié d'office près d'une unité alliée (`projectileDetectionRange`), jamais sa cible désignée. |
| Tir | Action spéciale `FIRE` : une arme, un contact du camp (identifié du cycle courant, ou hexagone d'une zone suspecte). Le stock baisse au lancement ; l'impact est résolu plus tard par la progression. |
| Contact suspect | Zone approximative (`detection.zoneSize` hexagones au plus) ; elle ne désigne pas la case réelle. |
| Contact identifié | Navire repéré avec son type (frégate ou sous-marin, jamais la classe) et sa position exacte à l'instant du balayage ; « ancien » s'il date d'un cycle précédent. |
| Projection amie / hostile | `observeFriend(mission)` : ce que le joueur a le droit de savoir ; `observeHostile(mission)` : ce que l'IA a le droit de savoir (ses unités et ses propres contacts). Chaque camp a ses contacts (`friendContacts`, `hostileContacts`). |
| Ancre / arrêt (IA) | Point que l'IA vise (point B, station au centre de la carte, ou contact) et distance de marche à laquelle elle s'arrête (portée de veille ou de balayage de l'unité). |
| Composant | L'une des quatre parties d'un navire (arbre de transmission, capteurs, système d'armements, structure) : en service ou hors service (`Unit.disabledComponents`). Un impact peut en mettre un hors service ; « Réparer » le remet en service ; une coque hors service coûte des PV à chaque clôture de cycle. |
| Défense active | Interception automatique des missiles par les bâtiments qui en ont les munitions, à chaque pas du missile, sans action ni créneau (`active-defense.service.ts`, AB-59). |
| Leurre | Dispositif déployé sur un hexagone d'eau (action tactique de défense) qui détourne les projectiles adverses de son type ; stocks, durée et probabilité dans `GameConfig` (`decoy.service.ts`, AB-60). |
| Brouillon | Action en préparation, pas encore confirmée ; sans effet sur l'état du jeu. Un seul brouillon existe à la fois (`cancelAllDrafts`). |
| `source` | Identifiant interne de la cible d'un contact. Jamais exposé. |

## 6. Tester

- Conventions (emplacement, nommage, outils) : [QUALITE-ET-IMPLEMENTATION.md](QUALITE-ET-IMPLEMENTATION.md#tests). Priorité aux tests du moteur.
- Un tirage se teste de deux façons : avec une probabilité forcée à 0 ou 1 dans une configuration d'essai (comportement), ou sur des centaines de graines avec des bornes larges (statistique).
- Une fonction qui touche à la sauvegarde se teste aussi par un aller-retour `serializeSave` → `parseSave`.
- Tests d'interface : voir QUALITE. Les stores Zustand sont des singletons : les réinitialiser dans `beforeEach`. Ce que jsdom ne sait pas faire (clic sur la carte, zoom, glisser, rendu SVG) se vérifie dans un vrai navigateur ; les limites sont consignées dans la [matrice de traçabilité](../TRACEABILITY.md).
