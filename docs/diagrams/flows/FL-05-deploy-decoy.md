# FL-05 — Déployer un leurre

**Déclencheur :** le joueur sélectionne le type de leurre et une case puis confirme.

**Code couleur :**  
🟦 Interface · 🟩 Moteur · 🟪 Store · 🟧 Persistance · ⬜ Résultat / Autre

```mermaid
flowchart LR
    A["`**Préparer**<br>—<br>*useDecoyDraft / deployableHexes*`"]
    B["`**Confirmer**<br>—<br>*confirmDecoy / DEPLOY_DECOY*`"]
    C["`**Transmettre**<br>—<br>*dispatchAndCloseDrafts / dispatch*`"]
    D{"`**Autorisé ?**<br>—<br>*deployDecoy / isDeployableHex*`"}
    R["`**Afficher le refus**<br>—<br>*lastError*`"]
    E["`**Créer le leurre et consommer le stock**<br>—<br>*deployedDecoy / recordSpecialAction*`"]
    F["`**Faire progresser les projectiles**<br>—<br>*acceptWithProgression / FL-11*`"]
    G["`**Publier état et événements**<br>—<br>*dispatch*`"]
    H["`**Actualiser interface et journal**`"]

    A --> B --> C --> D
    D -- non --> R
    D -- oui --> E --> F --> G --> H

    A:::ui
    B:::ui
    C:::store
    D:::engine
    R:::result
    E:::engine
    F:::engine
    G:::store
    H:::result

    classDef ui fill:#BBDEFB,stroke:#2563eb,stroke-width:4px,stroke-dasharray: 0, color:#2962FF
    classDef store stroke:#9333ea,stroke-width:4px,stroke-dasharray: 0,fill:#E1BEE7, color:#AA00FF
    classDef engine fill:#d1fae5,stroke:#0d9488,stroke-width:4px, color:#134e4a
    classDef save fill:#ffedd5,stroke:#d97706,stroke-width:4px,color:#7c2d12
    classDef result fill:#f1f5f9,stroke:#64748b,stroke-width:4px,color:#1e293b
```

## Lire le code dans cet ordre

| Étape | Fichier et symbole |
|---|---|
| Préparer | [use-decoy-draft.ts](../../../src/features/commands/services/use-decoy-draft.ts) : `useDecoyDraft` |
| Confirmer | [command-actions.service.ts](../../../src/features/commands/services/command-actions.service.ts) : `confirmDecoy` |
| Transmettre | [dispatch-and-close-drafts.service.ts](../../../src/store/dispatch-and-close-drafts.service.ts) : `dispatchAndCloseDrafts` |
| Aiguiller | [execute-command.service.ts](../../../src/engine/core/execute-command.service.ts) : `executeCommand` |
| Aiguiller | [mission-commands.service.ts](../../../src/engine/core/mission-commands.service.ts) : `executeMissionCommand` |
| Valider et exécuter | [unit-commands.service.ts](../../../src/engine/core/unit-commands.service.ts) : `deployDecoy` |
| Cases et création | [decoy.service.ts](../../../src/engine/combat/decoy.service.ts) : `deployableHexes / deployedDecoy` |
| Progression | [projectile-progress.service.ts](../../../src/engine/combat/projectile-progress.service.ts) : `progressProjectiles` |
| Publier | [game.store.ts](../../../src/store/game.store.ts) : `dispatch` |

**Cas à connaître :**  
- Le moteur vérifie le créneau, la récupération, le stock et la case.
- Une case occupée n'est pas refusée pour ce seul motif.
- Le leurre est ajouté avant la progression commune et peut donc intervenir pendant celle-ci.
- Sa visibilité dépend de l'observation du camp ; son expiration relève de FL-09.

**Retour commun :**  
`dispatch` publie l'état et les événements si la commande est acceptée ; sinon seul `lastError` change. `dispatchAndCloseDrafts` ferme les brouillons après acceptation. Si l'unité qui agit est détruite pendant la progression, `endsIfActorDestroyed` enchaîne [FL-08](FL-08-finish-activation.md) avant publication. La sauvegarde suit les conditions de [FL-12](FL-12-save-resume.md).

**Références :**  
- [SF-05](../../functional-specs/SF-05.md)
- [G-09](../../game-design/G-09.md)
- [deploy-decoy-command.test.ts](../../../src/engine/core/tests/deploy-decoy-command.test.ts)
- [decoy.service.test.ts](../../../src/engine/combat/tests/decoy.service.test.ts)
- [decoy-flow.test.tsx](../../../src/app/tests/decoy-flow.test.tsx)
