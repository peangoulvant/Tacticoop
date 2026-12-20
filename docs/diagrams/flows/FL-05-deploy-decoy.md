# FL-05 — Déployer un leurre

**Déclencheur :** le joueur sélectionne le type de leurre et une case puis confirme.

**Code couleur :**  
🟦 Interface · 🟩 Moteur · 🟪 Store · 🟧 Persistance · ⬜ Résultat / Autre

```mermaid
flowchart LR
    A["`**Prévisualiser**<br>—<br>*useDecoyDraft / deployableHexes*`"]
    B["`**Confirmer**<br>—<br>*confirmDecoy / DEPLOY_DECOY*`"]
    C["`**Transmettre**<br>—<br>*dispatchAndCloseDrafts / dispatch*`"]
    D{"`**Autorisé ?**<br>*executeCommand / deployDecoy*`"}
    R["`**Afficher le refus**<br>—<br>*lastError*`"]
    E["`**Créer le leurre et consommer le stock**<br>—<br>*deployedDecoy / recordSpecialAction*`"]
    F["`**Faire progresser les projectiles**<br>—<br>*acceptWithProgression*`"]
    G["`**Publier état et événements**<br>—<br>*dispatch*`"]
    H["`**Carte, unité et journal actualisés**`"]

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
| Transmettre | [dispatch-and-close-drafts.service.ts](../../../src/store/dispatch-and-close-drafts.service.ts) : `dispatchAndCloseDrafts`<br>[game.store.ts](../../../src/store/game.store.ts) : `dispatch` |
| Aiguiller | [execute-command.service.ts](../../../src/engine/core/execute-command.service.ts) : `executeCommand`<br>[mission-commands.service.ts](../../../src/engine/core/mission-commands.service.ts) : `executeMissionCommand` |
| Valider et exécuter | [unit-commands.service.ts](../../../src/engine/core/unit-commands.service.ts) : `deployDecoy`, `acceptWithProgression` |
| Cases et création | [decoy.service.ts](../../../src/engine/combat/decoy.service.ts) : `deployableHexes / deployedDecoy` |
| Progression | [projectile-progress.service.ts](../../../src/engine/combat/projectile-progress.service.ts) : `progressProjectiles` |
| Publier | [game.store.ts](../../../src/store/game.store.ts) : `dispatch` |
| Afficher | [tactical-screen.component.tsx](../../../src/features/tactical-map/components/tactical-screen.component.tsx)<br>[observation.service.ts](../../../src/engine/detection/observation.service.ts) : `observeFriend` |

**Cas à connaître :**  
- Le brouillon ne modifie pas la mission.
- Le moteur vérifie le créneau, la récupération, le stock et la case.
- Une case occupée par une unité ou d'un projectile n'empêche pas le déploiement d'un leurre.
- Le leurre est ajouté avant la progression commune et peut donc intervenir pendant celle-ci.
- Sa visibilité dépend de l'observation du camp ; son expiration relève de FL-09.
- Un refus de déploiement ne fait pas progresser les projectiles et ne consomme pas le stock du défenseur.

> [!WARNING]
> Si l'unité qui agit est détruite pendant la progression d'un projectile, `endsIfActorDestroyed` enchaîne [FL-08](FL-08-finish-activation.md) avant publication.

**Retour commun :**  
`dispatch` publie le nouvel état et les événements si la commande est acceptée ; sinon seul `lastError` change.   
La sauvegarde automatique est déclenchée par le changement d'état, uniquement si aucune activation alliée n'est en cours ; elle n'est pas une étape bloquante du rendu.

- Le leurre reçoit un identifiant stable (`L-F001`…) tiré du compteur de l'état, cité par `DECOY_DEPLOYED` et repris dans le titre de la fiche et le journal (AB-63).

> [!NOTE]
> **Restitution animée (AB-62).** Le résultat de la commande porte aussi la trace `frames` (voir [FL-14](FL-14-animated-playback.md)) : l'interface rejoue les événements étape par étape, après que l'état complet est résolu et publié par le store.
> - Le déploiement d'un leurre visible est restitué par l'animation (AB-62), après sa résolution par le moteur.

**Références :**  
- [SF-05](../../functional-specs/SF-05.md)
- [G-09](../../game-design/G-09.md)
- [deploy-decoy-command.test.ts](../../../src/engine/core/tests/deploy-decoy-command.test.ts)
- [decoy.service.test.ts](../../../src/engine/combat/tests/decoy.service.test.ts)
- [decoy-flow.test.tsx](../../../src/app/tests/decoy-flow.test.tsx)
