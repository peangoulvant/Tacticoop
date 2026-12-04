# Tacticoop

Wargame naval tactique web, destiné à la réflexion et au débriefing collectif. La V1 est un **frontend autonome**, sans backend : le moteur de jeu, l'interface et la sauvegarde tournent dans le navigateur.

## État de la V1

L'état exigence par exigence est dans la [matrice de traçabilité](docs/TRACEABILITY.md) ; en résumé :

**Opérationnel**
- Préparation de mission : lutte navale ou escorte, difficulté, contraintes, budget et composition de la force navale (SF-01).
- Carte hexagonale générée par graine ; déplacement, activations, cycles ; navigation du porte-avions et victoire à l'arrivée en B.
- Détection symétrique pour les deux camps : veille automatique de fin de cycle et balayage.
- Combat naval : tirs de missiles et de torpilles, projectiles, dégâts, pannes de composants et réparation, défense active automatique, leurres, défaite et victoire.
- IA hostile : elle joue avec les mêmes commandes et les mêmes limites que le joueur.
- Journal de bord, sauvegarde automatique et reprise de la partie en cours.

**À développer** : bilan et débriefing, synthèse de cycle, fiche de contact complète, planification des déplacements face aux contacts, différenciation Classique / Expert. L'hélicoptère et la préparation de torpille sont reportés après la V1.

## Stack

React 19, TypeScript, Material UI, Zustand, Vite. Persistance dans IndexedDB. Tests avec Vitest, React Testing Library et jsdom. ESLint et Prettier.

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

La partie en cours est sauvegardée automatiquement dans IndexedDB (un seul emplacement) et proposée à la reprise au démarrage ; l'export et l'import manuels de fichiers sont hors V1. Règles complètes : [PERSISTANCE.md](docs/architecture/PERSISTANCE.md).

## Scripts

Node.js 22 et npm.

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

- [Game Design G-01 à G-13](docs/game-design/README.md) — règles du jeu et [registre des arbitrages](docs/game-design/DECISIONS.md).
- [Spécifications fonctionnelles SF-01 à SF-08](docs/functional-specs/README.md) — comportements attendus et décisions ouvertes.
- [Architecture technique V1](docs/architecture/README.md) — moteur, Zustand, IndexedDB, conventions et qualité.
- [Diagrammes du code](docs/architecture/DIAGRAMMES.md) — schémas Mermaid simples : couches, moteur, flux d'une action, cycle, IA, détection.
- [Maquette](docs/maquette/README.md) — référence visuelle non normative.
- [HANDOFF.md](HANDOFF.md) — passation entre sessions de développement ; [CLAUDE.md](CLAUDE.md) et [AGENTS.md](AGENTS.md) — consignes pour Claude Code et les contributeurs.

Les documents d'architecture ne modifient pas les règles du jeu. Les décisions fonctionnelles ouvertes doivent être arbitrées avant leur implémentation.
