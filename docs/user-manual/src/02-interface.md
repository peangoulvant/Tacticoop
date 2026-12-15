# Présentation de l'interface

## Vue générale

![Overview](./assets/overview-explained.png) 

Cette page présente les principales zones de l'interface.

## La carte

La carte tactique représente l'environnement maritime sous forme d'hexagones.  
Chaque case représente un type de terrain et peut comporter une unité ou une information connue du joueur.

![Types de case](./assets/type-case.png) 

## La force navale

La force navale, composée avant le début de la mission, est représentée sous forme de liste.  
Chaque bâtiment affiche :
- son état d'activation : 
  - `Disponible`, lorsque le bâtiment est prêt à être utilisé ;
  - `En cours`, lorsqu'un joueur utilise le bâtiment pour effectuer des actions ;
  - `Activée`, lorsque le bâtiment a terminé ses actions et sera disponible au prochain cycle ;
- son état général : les points de vie restants et l'état de ses composants (arbre de transmission, capteurs de détection, système d’armement, structure du navire) ;
- son stock de munitions : missiles et torpilles ;
- ses moyens embarqués : hélicoptères disponibles.

![Force navale](./assets/force.png) 

## Le panneau de commandes

Le panneau de commandes affiche les informations relatives au bâtiment sélectionné depuis la carte ou depuis l'encart Force.  
Cette zone contient :
- les commandes générales :
  - les deux flèches (`<` et `>`) pour basculer vers une autre entité (exemple d'un leurre et d'un bâtiment dans une même case) ;
  - l'action de terminer l'activation du bâtiment `>|` (c'est l'équivalent de terminer son tour) ;
- l'état du bâtiment avec sa barre de vie ;
- l'état de ses composants (arbre de transmission, capteurs de détection, système d’armement, structure du navire) ;
- le stock de munitions (missiles et torpilles) ;
- les moyens embarqués (hélicoptères, dont le déploiement n'est pas disponible dans cette version) ;
- les ressources défensives (leurres antimissile, leurres antitorpille, munitions de défense aérienne) ;
- la liste des actions (mobilité, détection et tactique).

![Panneau de commandes](./assets/panel.png)

## Le journal de bord

Le journal de bord permet de suivre les événements de la mission. Vous pourrez ainsi exploiter les événements passés pour anticiper vos prochaines manœuvres.

![Journal de bord](./assets/journal.png)

[Chapitre précédent — Introduction](01-introduction.md) | [Chapitre suivant — Préparation de la mission](03-preparation.md)
