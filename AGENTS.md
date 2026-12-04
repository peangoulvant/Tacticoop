# Consignes communes — Tacticoop
> [!NOTE]
> Ce document est principalement destiné aux agents de développement IA intervenant sur Tacticoop.
> Sa formulation volontairement directive vise à encadrer leurs interventions et à préserver la cohérence du projet.

## Sources de vérité

Avant d'implémenter, consulter les documents pertinents :
- [Game Design](docs/game-design/README.md) : règles du jeu.
- [Spécifications fonctionnelles](docs/functional-specs/README.md) : comportements attendus.
- [Décisions ouvertes](docs/functional-specs/DECISIONS.md) : points non arbitrés.
- [Architecture technique](docs/architecture/README.md) : stack, structure, moteur, persistance et qualité.

**Ne pas inventer de règle métier ni trancher implicitement une décision ouverte.** Signaler les points bloquants et demander un arbitrage. Les spécifications font autorité sur le gameplay ; les documents d'architecture sur les choix techniques.

## Pratiques de contribution

- Lire les fichiers voisins et les scripts existants avant de modifier le projet.
- Avancer par changements ciblés et testables ; ne pas élargir le périmètre demandé.
- Appliquer les conventions de développement et les contrôles définis dans [QUALITE-ET-IMPLEMENTATION.md](docs/architecture/QUALITE-ET-IMPLEMENTATION.md).
- **Nommer les fichiers `.ts` / `.tsx` en kebab-case avec un suffixe de catégorie** : `nom-du-fichier.categorie.ts` (`.model`, `.types`, `.service`, `.store`, `.component`, `.validator`, `.config`, `.label`, `.test`), sans autre suffixe ; hooks en `use-xxx.ts` ; `index.ts` et points d'entrée inchangés. Les symboles gardent leurs conventions habituelles. Tests dans un sous-dossier `tests/` du dossier testé ; blocs de séparation `/*** PARTIE … ***/` seulement dans les fichiers à plusieurs sections. Détail : [QUALITE-ET-IMPLEMENTATION.md](docs/architecture/QUALITE-ET-IMPLEMENTATION.md#nommage-des-fichiers).
- **Diagrammes** : si le changement modifie la structure ou le comportement décrit par un diagramme de `docs/diagrams/` (couches, modules du moteur, chemin d'une commande, cycle, IA, détection), mettre ce diagramme à jour dans la même PR. Règle, tableau des correspondances et style : [DIAGRAMMES.md](docs/architecture/DIAGRAMMES.md).
- Ne jamais committer de secrets, de fichiers générés ou de dépendances installées.
- Adapter les tests et la documentation si le changement le nécessite, sans dupliquer les référentiels.
- En fin de tâche, indiquer les changements, vérifications réellement exécutées et limites éventuelles.
