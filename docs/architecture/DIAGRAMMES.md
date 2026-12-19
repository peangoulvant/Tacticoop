# Diagrammes du code
> [!NOTE]
> Ce document est principalement destiné aux agents de développement IA intervenant sur TACTIDE.
> Sa formulation volontairement directive vise à encadrer leurs interventions et à préserver la cohérence du projet.

Les diagrammes sont des guides de lecture du code, pas des spécifications. Ils sont écrits en [Mermaid](https://mermaid.js.org/) et affichés directement par GitHub.

[**Index des parcours d'exécution**](../diagrams/README.md) : une [architecture générale](../diagrams/00-architecture.md) pour situer les couches, puis les treize parcours FL pour comprendre les actions et événements métier. Le [guide du développeur](GUIDE-DEVELOPPEUR.md) présente la navigation documentaire.

## Mettre à jour les diagrammes

**Une PR qui change la structure ou le comportement décrit par un diagramme le met à jour dans la même PR.** Les schémas sont maintenus à la main.

| La PR… | Document à revoir |
|---|---|
| change les responsabilités ou les échanges entre couches | 00-architecture et STRUCTURE |
| change les modules du moteur ou leurs responsabilités | GUIDE-DEVELOPPEUR, STRUCTURE et FL concernés |
| change le chemin d'une commande ou son retour commun | FL concernés (FL-01 à FL-09), FL-12 si la sauvegarde change |
| change l'ordre des activations ou des traitements de clôture | FL-08, FL-09 et FL concernés |
| change la réaction hostile | FL-10 |
| change la veille, le balayage ou les observations | FL-03, FL-09, FL-10 et FL concernés |
| change la progression des projectiles | FL-11 et FL concernés |
| change la sauvegarde ou la reprise | FL-12 |
| change la déclaration ou la présentation du résultat | FL-13 et FL concernés |
| change la trace de résolution (`frames`) ou la restitution animée | FL-14 et FL concernés |
| change l'organisation documentaire | Schéma de navigation dans GUIDE-DEVELOPPEUR et index |

> [!NOTE]
> Tant qu'une évolution fonctionnelle décidée n'est pas codée, le diagramme garde le code actuel et signale l'évolution dans un encadré « Évolution décidée » ; l'encadré est supprimé et le diagramme réécrit dans la PR d'implémentation.

Une valeur ou un détail d'implémentation qui ne change pas ce que décrit le diagramme ne nécessite pas sa mise à jour. Ajouter un parcours seulement s'il répond à un besoin de lecture distinct, sans dupliquer les autres ; l'inscrire alors dans l'index.

## Style des parcours

- FL-01 et FL-02 sont les modèles de rédaction : reprendre exactement les mêmes libellés, phrases communes et conventions lorsque le traitement est identique ; adapter uniquement les symboles ou les précisions propres au parcours.
- Dans les tableaux, séparer plusieurs fichiers d'une même cellule par `<br>` plutôt que par un point-virgule ; regrouper les lignes portant la même étape lorsqu'elles se suivent.
- Pour les actions d'unité concernées, reprendre l'avertissement de FL-02 sur `endsIfActorDestroyed` dans une alerte Markdown `WARNING`. Reprendre le bloc « Retour commun » de FL-02 lorsque le parcours publie un résultat de commande de mission.
- Un parcours = une action ou un événement ; lecture horizontale (de gauche à droite, `flowchart LR`), environ 5 à 10 blocs principaux.
- Libellé métier puis symbole réel lorsque utile ; liens vers le code dans un tableau de lecture ordonné, puis références aux spécifications et tests.
- Afficher la légende sur une seule ligne, juste avant le bloc Mermaid (hors du graphe pour ne pas modifier sa disposition) : 🟦 Interface · 🟩 Moteur · 🟪 Store · 🟧 Persistance · ⬜ Résultat / Autre.
- Reprendre les `classDef` du [FL-02](../diagrams/flows/FL-02-move-unit.md) : bordures de 4 px, palette commune et classes déclarées après les connexions. Libellé métier en gras, séparateur et symbole en italique sur des lignes distinctes.
- Présenter les cas à connaître et les références sous forme de listes, et conserver le tableau des fichiers dans l'ordre de lecture.
- Les flèches représentent l'ordre logique d'exécution ou une alternative explicitée, pas nécessairement un appel direct. Les branches importantes sont décrites ; les détails restent dans le code.
- Mettre à jour le parcours concerné dans la même PR qu'un changement du flux décrit ; l'[index](../diagrams/README.md) répertorie les treize parcours.

## Vérifier un schéma

- Ouvrir le fichier sur GitHub ou coller le bloc dans l'[éditeur Mermaid](https://mermaid.live/).
- Vérifier les symboles et l'ordre logique dans le code, ainsi que les liens vers les fichiers, spécifications et tests.
- Un libellé qui commence par `1.` ou `-` est lu comme une liste Markdown : éviter ce début.
- Conserver le vocabulaire du projet : `friend`, `hostile`, veille et balayage.
