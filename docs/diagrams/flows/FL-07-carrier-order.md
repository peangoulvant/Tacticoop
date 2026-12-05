# FL-07 — Donner un ordre au porte-avions

**Déclencheur :** le joueur prépare puis confirme un ordre de navigation.

**Code couleur :**  
🟦 Interface · 🟩 Moteur · 🟪 Store · 🟧 Persistance · ⬜ Résultat / Autre

```mermaid
flowchart LR
    A["`**Choisir l'ordre**<br>—<br>*startCarrierOrderDraft*`"]
    B["`**Prévisualiser**<br>—<br>*useCarrierOrderDraft / buildCarrierOrderDraft*`"]
    C["`**Confirmer**<br>—<br>*confirmCarrierOrder / ORDER_CARRIER*`"]
    D["`**Transmettre**<br>—<br>*dispatchAndCloseDrafts / dispatch*`"]
    E{"`**Autorisé ?**<br>—<br>*carrierOrderRejection*`"}
    R["`**Afficher le refus**<br>—<br>*lastError*`"]
    F["`**Enregistrer l'ordre**<br>—<br>*applyOrder*`"]
    G["`**Clôture éventuelle**<br>—<br>*closeCycleIfDone / FL-09*`"]
    H["`**Publier état et événements**<br>—<br>*dispatch*`"]
    I["`**Actualiser la navigation affichée**`"]

    A --> B --> C --> D --> E
    E -- non --> R
    E -- oui --> F --> G --> H --> I

    A:::ui
    B:::ui
    C:::ui
    D:::store
    E:::engine
    R:::result
    F:::engine
    G:::engine
    H:::store
    I:::result

    classDef ui fill:#BBDEFB,stroke:#2563eb,stroke-width:4px,stroke-dasharray: 0, color:#2962FF
    classDef store stroke:#9333ea,stroke-width:4px,stroke-dasharray: 0,fill:#E1BEE7, color:#AA00FF
    classDef engine fill:#d1fae5,stroke:#0d9488,stroke-width:4px, color:#134e4a
    classDef save fill:#ffedd5,stroke:#d97706,stroke-width:4px,color:#7c2d12
    classDef result fill:#f1f5f9,stroke:#64748b,stroke-width:4px,color:#1e293b
```

## Lire le code dans cet ordre

| Étape | Fichier et symbole |
|---|---|
| Préparer | [carrier-actions.service.ts](../../../src/features/fleet/services/carrier-actions.service.ts) : `startCarrierOrderDraft / confirmCarrierOrder` |
| Aperçu | [use-carrier-order-draft.ts](../../../src/features/fleet/services/use-carrier-order-draft.ts) : `useCarrierOrderDraft` |
| Brouillon | [carrier-order-draft.service.ts](../../../src/features/fleet/services/carrier-order-draft.service.ts) : `buildCarrierOrderDraft` |
| Valider | [mission-commands.service.ts](../../../src/engine/core/mission-commands.service.ts) : `orderCarrier / carrierOrderRejection` |
| Appliquer | [carrier-orders.service.ts](../../../src/engine/units/carrier-orders.service.ts) : `applyOrder / waypointRefusal` |
| Clôturer | [cycle.service.ts](../../../src/engine/missions/cycle.service.ts) : `closeCycleIfDone` |
| Publier | [game.store.ts](../../../src/store/game.store.ts) : `dispatch` |

**Cas à connaître :**  
- L'ordre est soumis au quota et ne peut pas interrompre une activation.
- Un refus ne consomme pas le quota.
- Le mouvement automatique du porte-avions intervient à la clôture du cycle, pas à la confirmation de l'ordre.
- Si l'ordre est donné à la dernière occasion, la clôture peut être immédiate ; voir [FL-09](FL-09-finish-cycle.md).

**Références :**  
- [SF-02](../../functional-specs/SF-02.md)
- [SF-03](../../functional-specs/SF-03.md)
- [carrier-commands.test.ts](../../../src/engine/core/tests/carrier-commands.test.ts)
- [carrier-order-draft.service.test.ts](../../../src/features/fleet/services/tests/carrier-order-draft.service.test.ts)
