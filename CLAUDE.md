# Tacticoop — Instructions pour Claude Code
> [!NOTE]
> Ce document est principalement destiné aux agents de développement IA intervenant sur Tacticoop.
> Sa formulation volontairement directive vise à encadrer leurs interventions et à préserver la cohérence du projet.

@AGENTS.md

## Démarrage d'une tâche

1. Lire le [README](README.md) et les documents ciblés dans [docs/](docs/).
2. Consulter [l'architecture V1](docs/architecture/README.md) et [les décisions fonctionnelles ouvertes](docs/functional-specs/DECISIONS.md) avant tout changement métier.
3. Identifier le plus petit incrément utile, le plan de vérification et les éventuels arbitrages manquants.
4. Implémenter puis tester sans élargir le périmètre.

## Contexte essentiel

Tacticoop est un wargame naval tactique web destiné à la réflexion et au débriefing collectif. Le code applicatif sera organisé sous `src/` à la racine du dépôt, selon [STRUCTURE.md](docs/architecture/STRUCTURE.md).

Les contrats du moteur, la persistance et les exigences de qualité sont documentés dans [docs/architecture/](docs/architecture/README.md). Les SF/GDD définissent les règles ; les questions fonctionnelles non résolues nécessitent une décision explicite.

## Convention de nommage des fichiers

Tout nouveau fichier `.ts` / `.tsx` suit **`nom-du-fichier.categorie.ts`** (kebab-case, suffixe `.model`, `.types`, `.service`, `.store`, `.component`, `.validator`, `.config`, `.label` ou `.test`), avec les exceptions et l'organisation des tests décrites dans [QUALITE-ET-IMPLEMENTATION.md](docs/architecture/QUALITE-ET-IMPLEMENTATION.md#nommage-des-fichiers). Cette convention s'applique à toutes les contributions futures.

## À la fin d'une intervention

Fournir un récapitulatif des fichiers modifiés, des tests/lint/build réellement exécutés et des points bloquants. Ne pas annoncer de vérifications non effectuées.
