# Déplacement

## Les commandes de Mobilité

Chaque bâtiment allié peut recevoir une **destination persistante**, n'importe où sur la carte. Elle est conservée d'un cycle à l'autre, même si un déplacement est interrompu. Le groupe **Mobilité** de la fiche en indique le statut : *Immobilisé*, *Destination mise à jour* ou *Poursuite de sa destination actuelle*.

Une activation permet **une seule commande de Mobilité** :

- **Poursuivre** : le bâtiment avance vers sa destination, sans confirmation ;
- **Modifier la destination** : choisissez une destination sur la carte ; le trajet s'affiche en pointillés ; une destination refusée est cerclée de rouge, sans trajet, puis confirmez ou annulez. Le bâtiment se déplace aussitôt ;
- **Immobiliser** : la destination est supprimée, sans déplacement ni confirmation.

« Poursuivre » et « Immobiliser » sont désactivés tant que le bâtiment n'a pas de destination. Sélectionner un bâtiment affiche son trajet vers sa destination.  
> Chaque commande avance au plus de la capacité de mouvement du bâtiment (météo comprise). À l'arrivée, le bâtiment est immobilisé et le journal l'indique (« destination atteinte »).

![Aperçu du trajet vers la nouvelle destination](./assets/move.png)

## Les restrictions

Plusieurs causes peuvent restreindre le déplacement du bâtiment.

- **Terrain inaccessible :** les bâtiments ne peuvent pas se positionner sur une case de type plage, plaine ou montagne ;
- **Arbre de transmission hors service :** l'état de ce composant empêche le déplacement du bâtiment ;
- **Un contact non identifié :** un obstacle non identifié peut interrompre le déplacement du bâtiment : celui-ci s'arrête sur la dernière case libre de son trajet. Le blocage est notifié dans le journal de bord.

![Cas d'un terrain inaccessible](./assets/move-impossible.png)

---

[Chapitre précédent](04-cycles.md) | [Chapitre suivant](06-escorte.md)
