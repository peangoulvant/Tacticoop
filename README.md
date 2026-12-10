# TACTIDE
![Banner](./docs/user-manual/src/assets/tactide_banner.png)  

TACTIDE est un wargame naval tactique simplifié, jouable directement depuis un navigateur web.  
Ce projet poursuit trois objectifs :
- **Expérimentation technique** : expérimenter le Spec-Driven Development (SDD), une démarche de développement assisté par l'intelligence artificielle, fondée sur des spécifications rédigées, arbitrées et contrôlées par le développeur.
- **Divertissement** : proposer un jeu vidéo accessible aux passionnés de stratégie et de tactique navales.
- **Réflexion collective** : offrir un support de réflexion, de prise de décision et de débriefing collectif aux différents acteurs du domaine de la défense.

La version 1.0 est conçue comme **un frontend autonome, sans backend** : le moteur de jeu, l'interface et la sauvegarde fonctionnent entièrement dans le navigateur.

## État de la Version 1.0

L'état exigence par exigence est décrit dans la [matrice de traçabilité](docs/TRACEABILITY.md).

> Concevoir un jeu vidéo tout seul, c’est un peu vouloir bâtir un porte-avions avec une boîte à outils : avant de traverser l’océan, mieux vaut vérifier qu’il flotte. 😁  

Cette version garde donc le cap sur l’essentiel ; les grandes manœuvres viendront dans les prochaines versions.

|Fonctionnalité|Détail|Etat|
|---|---|---|
|**Préparation de mission**|lutte navale ou escorte, contraintes, budget et composition de la force navale|✅|
|**Carte**|carte hexagonale générée par graine ; déplacement, activations, cycles ; navigation du porte-avions|✅|
|**IA hostile**|elle joue avec les mêmes commandes et les mêmes limites que le joueur|✅|
|**Détection**|symétrique pour les deux camps : veille automatique de fin de cycle et balayage|✅|
|**Combat naval**|tirs de missiles et de torpilles, projectiles, dégâts, pannes de composants et réparation, défense active automatique, leurres|✅|
|**Journal de bord**|alimenté par les évènements durant toute la mission|✅|
|**Sauvegarde**|sauvegarde automatique et reprise de la partie en cours|✅|
|**Utilisation d'hélicoptère**|-|🚧|
|**Synthèse de fin de partie**|bilan et débriefing  |🚧|
|**Synthèse de cycle**|-|🚧|
|**Fiche de contact complète**|-|🚧|
|**Difficulté IA Classique / Expert**|-|🚧|
|**Planification des déplacements face aux contacts**|-|🚧|
|**Préparation des armes avant lancement**|-|🚧|

## Stack

|Technologie|Rôle|
|---|---|
|React 19|Interface utilisateur|
|Material UI|Bibliothèque de composants graphiques|
|TypeScript|Typage statique du code|
|Zustand|Gestion de l'état applicatif|
|IndexedDB|Persistance locale des données|
|Vite|Serveur de développement et compilation|
|Vitest|Tests automatisés|
|React|Testing Library et jsdom	Tests d'interface|
|ESLint|Analyse statique et qualité du code|
|Prettier|Formatage du code|

## Architecture en bref

Code sous `src/`, par couches ([structure](docs/architecture/STRUCTURE.md), [guide du développeur](docs/architecture/GUIDE-DEVELOPPEUR.md)) :

| Dossier | Rôle |
|---|---|
| `engine/` | Règles du jeu : fonctions pures, sans React ni stockage. Toutes les valeurs du jeu sont dans `GameConfig`. |
| `store/` | Zustand : état de la partie, brouillons d'action, sauvegarde automatique. |
| `persistence/` | Format JSON versionné, validation, stockage IndexedDB. |
| `features/` | Écrans et composants React, un dossier par sujet. |
| `shared/`, `app/` | Textes et ressources communs, point d'entrée et thème. |

L'interface ne calcule aucune règle : elle envoie des commandes au moteur et n'affiche que ce que le joueur connaît (`engine.observeFriend`).

## Persistance

La partie en cours est sauvegardée automatiquement dans IndexedDB (un seul emplacement) et proposée à la reprise au démarrage ; l'export et l'import manuels de fichiers sont hors V1.  
Règles complètes : [PERSISTANCE.md](docs/architecture/PERSISTANCE.md).

## Scripts

Prérequis minimum : Node.js 22.22.2 (version minimale exigée par jsdom) et npm.

| Commande | Rôle |
|---|---|
| `npm install` | Installer les dépendances |
| `npm run dev` | Serveur de développement Vite |
| `npm run build` | Vérification TypeScript puis build de production |
| `npm run lint` | ESLint |
| `npm run format` / `npm run format:check` | Prettier (écriture / contrôle) |
| `npm test` | Tous les tests Vitest |

## Tests

Les conventions (tests métier sous Node, tests d'interface avec React Testing Library et jsdom, organisation des dossiers `tests/`) sont dans [QUALITE-ET-IMPLEMENTATION.md](docs/architecture/QUALITE-ET-IMPLEMENTATION.md#tests) ; les limites de jsdom (clic sur la carte, zoom, rendu SVG) sont consignées dans la [matrice de traçabilité](docs/TRACEABILITY.md). La CI GitHub Actions rejoue lint, format, tests et build sur chaque PR vers `main`.

## Documentation

- [Manuel du joueur](https://peangoulvant.github.io/Tacticoop/manual/) — guide illustré, accessible également depuis le bouton `?` de l'écran tactique après déploiement.
- [Sources du manuel](docs/user-manual/src/README.md) — chapitres Markdown.
- [Game Design G-01 à G-13](docs/game-design/README.md) — règles du jeu et [registre des arbitrages](docs/game-design/DECISIONS.md).
- [Spécifications fonctionnelles SF-01 à SF-08](docs/functional-specs/README.md) — comportements attendus et décisions ouvertes.
- [Architecture technique V1](docs/architecture/README.md) — moteur, Zustand, IndexedDB, conventions et qualité.
- [Architecture et parcours d'exécution](docs/diagrams/README.md) — vue générale et parcours FL-01 à FL-13, avec liens vers le code et les tests.
- [HANDOFF.md](HANDOFF.md) — passation entre sessions de développement ; [CLAUDE.md](CLAUDE.md) et [AGENTS.md](AGENTS.md) — consignes pour Claude Code et les contributeurs.

Les documents d'architecture ne modifient pas les règles du jeu. Les décisions fonctionnelles ouvertes doivent être arbitrées avant leur implémentation.

### Contribution au manuel du joueur

Les chapitres sont dans `docs/user-manual/src/`, les illustrations dans `src/assets/` de ce même manuel et le sommaire dans `src/SUMMARY.md`. Le thème est défini dans `docs/user-manual/theme/tactide.css`.

Aucune installation locale de mdBook n'est nécessaire : le workflow [Build user manual](.github/workflows/manual.yml) compile le manuel avec mdBook 0.5.4 dans GitHub Actions et fournit l'artefact HTML `tactide-user-manual` (14 jours). Le workflow [Deploy TACTIDE](.github/workflows/deploy.yml) compile le jeu puis le manuel dans `dist/manual/` et publie le tout sur GitHub Pages après fusion dans `main`. Les fichiers générés ne sont pas versionnés.
