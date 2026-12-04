# FL-08 — Terminer une activation

[Retour aux parcours](../README.md) · [Architecture générale](../00-architecture.md)

**Déclencheur :** le joueur termine une activation ; le même traitement métier suit aussi la destruction de l'unité qui agit.

```mermaid
flowchart TB
    A["Terminer — endActivation / END_ACTIVATION"]:::ui
    B["Transmettre — dispatch / executeCommand"]:::store
    C["Valider et terminer — finishActivation"]:::engine
    D{"Mission terminée ? declareOutcomeIfOver"}:::engine
    E["Réaction hostile — reactToFriendActivation"]:::engine
    F{"Mission terminée ? declareOutcomeIfOver"}:::engine
    G["Clôture éventuelle — closeCycleIfDone / FL-09"]:::engine
    H["Publier état, événements et résultat éventuel"]:::store
    I["Actualiser interface ; sauvegarder si éligible"]:::result
    R["Refus motivé — lastError"]:::result
    A --> B --> C
    C -->|refus| R
    C -->|accepté| D
    D -->|oui| H
    D -->|non| E --> F
    F -->|oui| H
    F -->|non| G --> H --> I
    classDef ui fill:#e8f0fe,stroke:#2563eb,color:#172554
    classDef store fill:#f3e8ff,stroke:#9333ea,color:#3b0764
    classDef engine fill:#d1fae5,stroke:#0d9488,color:#134e4a
    classDef save fill:#ffedd5,stroke:#d97706,color:#7c2d12
    classDef result fill:#f1f5f9,stroke:#64748b,color:#1e293b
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

**Cas à connaître :** aucune progression supplémentaire des projectiles n'est déclenchée par la seule fin d'activation ; les actions acceptées de l'IA peuvent en déclencher. Sans unité hostile disponible, la réaction ne change rien. Si l'unité alliée est détruite pendant une action, l'entrée se fait directement dans `completeFriendActivation` (sans `finishActivation` explicite). La clôture automatique attend qu'il ne reste aucune activation alliée et aucune dernière occasion d'ordre au porte-avions.

**Retour commun :** `dispatch` publie le nouvel état et les événements si la commande est acceptée ; sinon seul `lastError` change. L'interface lit la projection ami. La sauvegarde automatique est déclenchée par le changement d'état, uniquement si aucune activation alliée n'est en cours ; elle n'est pas une étape bloquante du rendu.

**Références :** [SF-03](../../functional-specs/SF-03.md), [G-06](../../game-design/G-06.md), [AB-58](../../game-design/DECISIONS.md). Tests : [mission-commands.service.test.ts](../../../src/engine/core/tests/mission-commands.service.test.ts), [hostile-turn.test.ts](../../../src/engine/core/tests/hostile-turn.test.ts), [activation-slots-flow.test.tsx](../../../src/app/tests/activation-slots-flow.test.tsx).
