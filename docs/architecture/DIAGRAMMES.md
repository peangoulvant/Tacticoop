# Diagrammes du code

Des schémas **simples** pour comprendre comment le code est organisé sans le lire : qui parle à qui, jamais les détails (pas de variables, pas de signatures). Ils sont écrits en [Mermaid](https://mermaid.js.org/) dans [`docs/diagrams/`](../diagrams/) ; GitHub les affiche directement.

## Point d'entrée recommandé

[**Index des parcours d'exécution**](../diagrams/README.md) : vue générale simplifiée puis parcours FL-01 à FL-13. Les diagrammes historiques ci-dessous restent des références complémentaires pour approfondir.

## Les diagrammes historiques

| Diagramme | Question à laquelle il répond |
|---|---|
| [1. Architecture générale](../diagrams/01-architecture.md) | Comment l'application est-elle découpée en couches ? |
| [2. Le moteur](../diagrams/02-engine.md) | Quels modules composent les règles du jeu et comment s'appellent-ils ? |
| [3. Le chemin d'une action](../diagrams/03-flux-commande.md) | Que se passe-t-il quand le joueur confirme une action ? |
| [4. Le déroulement d'un cycle](../diagrams/04-cycle.md) | Dans quel ordre jouent le joueur, l'IA, le porte-avions et la veille ? |
| [5. L'IA ennemie](../diagrams/05-ia.md) | Comment une unité ennemie décide-t-elle ? |
| [6. La détection](../diagrams/06-detection.md) | Comment chaque camp apprend-il où sont les navires adverses ? |

**Par où commencer :** l'index des parcours ; consulter un diagramme historique seulement pour approfondir un sujet.

## Mettre à jour les diagrammes

**Une PR qui change la structure ou le comportement décrit par un diagramme met ce diagramme à jour dans la même PR.** Un schéma périmé est pire que pas de schéma. Les schémas sont écrits à la main : rien ne les régénère à partir du code.

| La PR… | Diagramme à revoir |
|---|---|
| ajoute, supprime, renomme ou déplace un dossier de `src/` (`app`, `features`, `store`, `persistence`, `shared`, `engine`), ou change le sens d'une dépendance entre couches | 1 |
| ajoute, supprime ou renomme un module du moteur (`core`, `missions`, `units`, `detection`, `combat`, `ai`, `map`, `config`), ou change qui appelle qui | 2 |
| change le chemin d'une commande (brouillon, `dispatch`, `executeCommand`, événements, sauvegarde automatique) | 3 |
| change l'ordre d'un cycle (activations, réaction ennemie, clôture, porte-avions, veille, résultat) | 4 |
| change la façon dont l'IA choisit, balaie, se déplace, tire, répare ou déploie un leurre | 5 |
| change la veille, le balayage, les contacts ou les vues de chaque camp | 6 |

Quand un nouveau sujet mérite son schéma (le combat, par exemple), ajouter un fichier `NN-sujet.md` dans `docs/diagrams/`, le lister dans le tableau ci-dessus et dans la ligne qui le renvoie du [README d'architecture](README.md). Un changement de détail (une valeur, un paramètre, le corps d'une fonction) ne demande **aucune** mise à jour.

## Style des parcours

- FL-01 et FL-02 sont les modèles de rédaction : reprendre exactement les mêmes libellés, phrases communes et conventions lorsque le traitement est identique ; adapter uniquement les symboles ou les précisions propres au parcours.
- Dans les tableaux, séparer plusieurs fichiers d'une même cellule par `<br>` plutôt que par un point-virgule ; regrouper les lignes portant la même étape lorsqu'elles se suivent.
- Pour les actions d'unité concernées, reprendre l'avertissement de FL-02 sur `endsIfActorDestroyed` dans une alerte Markdown `WARNING`. Reprendre le bloc « Retour commun » de FL-02 lorsque le parcours publie un résultat de commande de mission.

- Un parcours = une action ou un événement ; lecture horizontale (de gauche à droite, `flowchart LR`), environ 5 à 10 blocs principaux.
- Libellé métier puis symbole réel lorsque utile ; liens vers le code dans un tableau de lecture ordonné, puis références aux spécifications et tests.
- Afficher la légende sur une seule ligne, juste avant le bloc Mermaid (hors du graphe pour ne pas modifier sa disposition) : 🟦 Interface · 🟩 Moteur · 🟪 Store · 🟧 Persistance · ⬜ Résultat / Autre.
- Reprendre les `classDef` du [FL-02](../diagrams/flows/FL-02-move-unit.md) : bordures de 4 px, palette commune et classes déclarées après les connexions. Libellé métier en gras, séparateur et symbole en italique sur des lignes distinctes. Les anciens schémas gardent leur style.
- Présenter les cas à connaître et les références sous forme de listes, et conserver le tableau des fichiers dans l'ordre de lecture.
- Les flèches représentent l'ordre logique d'exécution ou une alternative explicitée, pas nécessairement un appel direct. Les branches importantes sont décrites ; les détails restent dans le code.
- Mettre à jour le parcours concerné dans la même PR qu'un changement du flux décrit ; l'[index](../diagrams/README.md) répertorie les treize parcours.

## Style commun des diagrammes historiques

- **Un schéma, une question**, une douzaine de boîtes au plus, sans variables ni fonctions, sauf le point d'entrée (`executeCommand`) ou la vue d'un camp (`observeFriend`).
- **En-tête de configuration** identique dans tous les fichiers :

  ````text
  ---
  config:
    layout: elk
    theme: default
    look: classic
  ---
  ````

- **Libellés en deux temps** : le **nom en gras** (avec `/` pour un dossier), puis l'*explication en italique* : `"`**store/**<br>*état de la partie*`"`.
- **Pas de couleur propre** : le thème par défaut s'applique. Ne pas ajouter de `classDef` ni de `style` de couleur.
- **Une flèche = « appelle » ou « lit »**, sauf mention contraire sur la flèche. Un trait pointillé = lien secondaire.
- **Vocabulaire du projet** : `hostile` (jamais `enemy`), `friend`, **veille** et **balayage**. Un contact désigne toujours un navire du **camp adverse** de celui qui le détient.
- Les liens entre dossiers viennent des imports réels du code (aucun cycle de dépendances entre fichiers).

## Vérifier un schéma

- Ouvrir le fichier sur GitHub, ou coller le bloc dans l'[éditeur Mermaid](https://mermaid.live/).
- La disposition `elk` peut **inverser l'ordre** d'un schéma quand une flèche revient en arrière sur un grand cycle (une boîte « cycle suivant » qui pointe vers le « début »). Terminer plutôt le schéma par une boîte « retour au début » (voir le diagramme 4).
- Un libellé qui commence par `1.` ou `-` est lu comme une liste Markdown : éviter ce début.
