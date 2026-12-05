# FL-08 — Terminer une activation

**Déclencheur :** le joueur termine une activation ; le même traitement métier suit aussi la destruction de l'unité qui agit.

**Code couleur :**  
🟦 Interface · 🟩 Moteur · 🟪 Store · 🟧 Persistance · ⬜ Résultat / Autre

```mermaid
flowchart LR
    A["`**Terminer l'activation**<br>—<br>*endActivation / END_ACTIVATION*`"] --> B["`**Transmettre**<br>—<br>*dispatchAndCloseDrafts / dispatch*`"]
    B --> C["`**Valider et terminer**<br>—<br>*executeCommand / finishActivation*`"]
    C -- refus --> R["`**Afficher le refus**<br>—<br>*lastError*`"]
    C -- accepté --> D{"`**Mission terminée ?**<br>—<br>*declareOutcomeIfOver*`"}
    D -- oui --> H["`**Publier état et événements**<br>—<br>*dispatch*`"]
    D -- non --> E["`**Réaction hostile**<br>—<br>*reactToFriendActivation*`"]
    E --> F{"`**Mission terminée ?**<br>—<br>*declareOutcomeIfOver*`"}
    F -- oui --> H
    F -- non --> G["`**Clôture éventuelle**<br>—<br>*closeCycleIfDone / FL-09*`"]
    G --> H
    H --> I["`**Actualiser l'interface et le journal**`"]
    H -. si éligible .-> P["`**Sauvegarder**<br>—<br>*startAutoSave*`"]

    A:::ui
    B:::store
    C:::engine
    D:::engine
    E:::engine
    F:::engine
    G:::engine
    H:::store
    I:::result
    R:::result
    P:::save

    classDef ui fill:#BBDEFB,stroke:#2563eb,stroke-width:4px,stroke-dasharray: 0, color:#2962FF
    classDef store stroke:#9333ea,stroke-width:4px,stroke-dasharray: 0,fill:#E1BEE7, color:#AA00FF
    classDef engine fill:#d1fae5,stroke:#0d9488,stroke-width:4px, color:#134e4a
    classDef save fill:#ffedd5,stroke:#d97706,stroke-width:4px,color:#7c2d12
    classDef result fill:#f1f5f9,stroke:#64748b,stroke-width:4px,color:#1e293b
```

## Lire le code dans cet ordre

| Étape | Fichier et symbole |
|---|---|
| Déclencher | [command-actions.service.ts](../../../src/features/commands/services/command-actions.service.ts) : `endActivation` |
| Transmettre | [dispatch-and-close-drafts.service.ts](../../../src/store/dispatch-and-close-drafts.service.ts) ; [game.store.ts](../../../src/store/game.store.ts) : `dispatch` ; [execute-command.service.ts](../../../src/engine/core/execute-command.service.ts) |
| Terminer | [unit-commands.service.ts](../../../src/engine/core/unit-commands.service.ts) : `finishActivation` |
| Orchestrer | [mission-commands.service.ts](../../../src/engine/core/mission-commands.service.ts) : `endActivation`, `completeFriendActivation`, `endsIfActorDestroyed` |
| Réagir | [turn.ai.service.ts](../../../src/engine/ai/turn.ai.service.ts) : `reactToFriendActivation` |
| Vérifier et clôturer | [cycle.service.ts](../../../src/engine/missions/cycle.service.ts) : `declareOutcomeIfOver`, `closeCycleIfDone` ; [FL-09](FL-09-finish-cycle.md) |

**Cas à connaître :**  
- aucune progression supplémentaire des projectiles n'est déclenchée par la seule fin d'activation ; les actions acceptées de l'IA peuvent en déclencher.
- Sans unité hostile disponible, la réaction ne change rien.
- Si l'unité alliée est détruite pendant une action, l'entrée se fait directement dans `completeFriendActivation` (sans `finishActivation` explicite).
- La clôture automatique attend qu'il ne reste aucune activation alliée et aucune dernière occasion d'ordre au porte-avions.

**Retour commun :**  
`dispatch` publie le nouvel état et les événements si la commande est acceptée ; sinon seul `lastError` change.  
L'interface lit la projection ami. La sauvegarde automatique est déclenchée par le changement d'état, uniquement si aucune activation alliée n'est en cours ; elle n'est pas une étape bloquante du rendu.

**Références :**  
- [SF-03](../../functional-specs/SF-03.md)
- [G-06](../../game-design/G-06.md)
- [AB-58](../../game-design/DECISIONS.md)
- [mission-commands.service.test.ts](../../../src/engine/core/tests/mission-commands.service.test.ts)
- [hostile-turn.test.ts](../../../src/engine/core/tests/hostile-turn.test.ts)
- [activation-slots-flow.test.tsx](../../../src/app/tests/activation-slots-flow.test.tsx)
