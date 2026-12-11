# Présentation de l'interface

## Vue générale

![Overview](./assets/overview_explained.png) 

Cette page présente les principales zones de l'interface.

## La carte

La carte tactique représente l'environnement maritime sous forme d'hexagones.  
Chaque case représente un type de terrain, et peut comporter une unité ou une information connue du joueur.

![Overview](./assets/type_case.png) 

## La force navale

La force navale précédemment composée avant le début de la mission, est représentée sous forme de liste.  
Chaque bâtiment affiche :
- son état d'action : 
  - `Disponible`, lorsque le bâtiment est prêt à être utilisé;
  - `En cours`, lorsqu'un joueur utilise le bâtiment pour effectuer des actions;
  - `Activée`, lorsque le bâtiment a terminé ses actions et sera disponible au prochain cycle.
- son état des systèmes : le bâtiment dispose de ses points de vie ainsi que l'état de ses composants (arbre de transmission, capteurs de détection, système d’armement, structure du navire)
- son stock de munitions : missiles, torpilles et hélicoptères disponibles.

![Force](./assets/force.png) 

## Le panneau de commande

Le panneau de commande affiche les informations relatives au bâtiment sélectionné depuis la carte ou depuis l'encart Force.  
Cette zone contient :
- Les commandes du panel;
  - les deux directions (`<` et `>`) pour basculer vers une autre entité (exemple d'un leurre et d'un bâtiment dans une même case);
  - L'action de terminer `>|` l'activation du bâtiment (l'équivalent de terminer son tour).
- L'état du bâtiment avec sa barre de vie;
- L'état de ses composants (arbre de transmission, capteurs de détection, système d’armement, structure du navire);
- Son stock de munitions (missiles, torpilles et hélicos);
- Ressources défensives (leurres anti-missile, leurres anti-torpille, munitions de défense aérienne);
- La liste des actions (mobilité, détection et tactique).

![Panel](./assets/panel.png)

## Le journal de bord

Le journal de bord permet de suivre les événements de la mission. Vous pourrez ainsi exploiter les évènements passés pour anticiper vos prochaines manoeuvres.

![Panel](./assets/journal.png)

[Chapitre précédent — Introduction](01-introduction.md) | [Chapitre suivant — Préparation de la mission](03-preparation.md)
