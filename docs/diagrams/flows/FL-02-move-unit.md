# FL-02 — Déplacer une unité (commandes de Mobilité)

**Déclencheur :** le joueur choisit une commande de Mobilité pour l'unité sélectionnée : **Poursuivre** et **Immobiliser** s'exécutent sans confirmation ; **Modifier la destination** passe par un brouillon (destination choisie sur la carte, trajet prévisualisé, confirmation).

**Code couleur :**  
🟦 Interface · 🟩 Moteur · 🟪 Store · 🟧 Persistance · ⬜ Résultat / Autre

```mermaid
flowchart LR
    A["`**Sélectionner l'unité**<br>—<br>*useRouteView / buildUnitRouteView*`"] --> B["`**Choisir la commande**<br>—<br>*MobilityButtons*`"]
    B -- Modifier la destination --> C["`**Choisir et prévisualiser**<br>—<br>*useMoveDraft / planMove*`"]
    C --> D["`**Confirmer**<br>—<br>*confirmChangeDestination / CHANGE_DESTINATION*`"]
    B -- Poursuivre --> E["`**Exécuter**<br>—<br>*pursue / PURSUE_DESTINATION*`"]
    B -- Immobiliser --> F["`**Exécuter**<br>—<br>*immobilise / IMMOBILISE_UNIT*`"]
    D --> G["`**Transmettre**<br>—<br>*dispatchAndCloseDrafts / dispatch*`"]
    E --> G
    F --> G
    G --> H{"`**Autorisé ?**<br>*executeCommand / pursueBlocker, moveBlocker, immobiliseBlocker*`"}
    H -- non --> R["`**Afficher le refus**<br>—<br>*lastError*`"]
    H -- oui --> I["`**Planifier et déplacer**<br>—<br>*planMove / checkMovedUnitPath*`"]
    I --> J["`**Faire progresser les projectiles**<br>—<br>*acceptWithProgression*`"]
    J --> K["`**Publier état et événements**<br>—<br>*dispatch*`"]
    K --> L["Carte, trajet, statut et journal actualisés"]

    A:::ui
    B:::ui
    C:::ui
    D:::ui
    E:::ui
    F:::ui
    G:::store
    H:::engine
    R:::result
    I:::engine
    J:::engine
    K:::store
    L:::result
    classDef ui fill:#BBDEFB,stroke:#2563eb,stroke-width:4px,stroke-dasharray: 0, color:#2962FF
    classDef store stroke:#9333ea,stroke-width:4px,stroke-dasharray: 0,fill:#E1BEE7, color:#AA00FF
    classDef engine fill:#d1fae5,stroke:#0d9488,stroke-width:4px, color:#134e4a
    classDef save fill:#ffedd5,stroke:#d97706,stroke-width:4px,color:#7c2d12
    classDef result fill:#f1f5f9,stroke:#64748b,stroke-width:4px,color:#1e293b
```

## Lire le code dans cet ordre

| Étape | Fichier et symbole |
|---|---|
| Préparer | [use-move-draft.ts](../../../src/features/commands/services/use-move-draft.ts) : `useMoveDraft` |
| Confirmer | [move-bar.component.tsx](../../../src/features/commands/components/move-bar.component.tsx) : `MoveBar`<br> [command-actions.service.ts](../../../src/features/commands/services/command-actions.service.ts) : `confirmChangeDestination`, `pursue`, `immobilise` |
| Transmettre | [dispatch-and-close-drafts.service.ts](../../../src/store/dispatch-and-close-drafts.service.ts) : `dispatchAndCloseDrafts`<br>[game.store.ts](../../../src/store/game.store.ts) : `dispatch` |
| Aiguiller | [execute-command.service.ts](../../../src/engine/core/execute-command.service.ts) : `executeCommand`<br> [mission-commands.service.ts](../../../src/engine/core/mission-commands.service.ts) : `executeMissionCommand` |
| Valider et exécuter | [unit-commands.service.ts](../../../src/engine/core/unit-commands.service.ts) : `pursueDestination`, `changeDestination`, `immobilise`, `acceptWithProgression`<br>[unit-movement.service.ts](../../../src/engine/units/unit-movement.service.ts) : `planMove`, `checkMovedUnitPath` |
| Trajet | [carrier-order-draft.service.ts](../../../src/features/fleet/services/carrier-order-draft.service.ts) : `buildUnitRouteView`<br>[route-overlay.component.tsx](../../../src/features/tactical-map/components/route-overlay.component.tsx) : `RouteOverlay` |
| Afficher | [tactical-screen.component.tsx](../../../src/features/tactical-map/components/tactical-screen.component.tsx)<br>[observation.service.ts](../../../src/engine/detection/observation.service.ts) : `observeFriend` |

**Cas à connaître :**  
- le brouillon ne modifie pas la mission ; aucune case n'est surlignée.
- La destination est persistante sur toute la carte ; chaque commande avance d'au plus la capacité de mouvement de l'unité. À l'arrivée, la destination est vidée et l'unité est immobilisée : le journal lit `to` égal à `destination` (« destination atteinte »), sans événement de plus.
- « Poursuivre » et « Immobiliser » sont refusés sans destination (`NO_DESTINATION`).
- L'IA (`moveHostileUnit`) et le porte-avions ([FL-07](FL-07-carrier-order.md)) sont inchangés.
- Le trajet est planifié avec les informations connues du joueur ; un obstacle caché peut interrompre le déplacement réel sans révéler sa nature. 
- Le déplacement reste consommé. 
- Un refus de déplacement ne fait pas progresser les projectiles.

> [!WARNING]
> Si l'unité qui agit est détruite pendant la progression d'un projectile, `endsIfActorDestroyed` enchaîne [FL-08](FL-08-finish-activation.md) avant publication.

**Retour commun :**  
`dispatch` publie le nouvel état et les événements si la commande est acceptée ; sinon seul `lastError` change.   
La sauvegarde automatique est déclenchée par le changement d'état, uniquement si aucune activation alliée n'est en cours ; elle n'est pas une étape bloquante du rendu.

**Références :**  
- [SF-02 §6–7](../../functional-specs/SF-02.md)
- [SF-03](../../functional-specs/SF-03.md)
- [AB-58](../../game-design/DECISIONS.md)  
- [mission-commands.service.test.ts](../../../src/engine/core/tests/mission-commands.service.test.ts)
- [mobility-commands.test.ts](../../../src/engine/core/tests/mobility-commands.test.ts)
- [tactical-flow.test.tsx](../../../src/app/tests/tactical-flow.test.tsx).
- Le clic réel sur la carte n'est pas couvert par jsdom : voir [traçabilité](../../TRACEABILITY.md).
