# FL-06 — Réparer un composant

**Déclencheur :** le joueur sélectionne un composant hors service puis confirme.

**Code couleur :**  
🟦 Interface · 🟩 Moteur · 🟪 Store · 🟧 Persistance · ⬜ Résultat / Autre

```mermaid
flowchart LR
    A["`**Prévisualiser**<br>—<br>*useRepairDraft / disabledComponents*`"]
    B["`**Confirmer**<br>—<br>*confirmRepair / REPAIR*`"]
    C["`**Transmettre**<br>—<br>*dispatchAndCloseDrafts / dispatch*`"]
    D{"`**Autorisé ?**<br>*executeCommand / repair*`"}
    R["`**Afficher le refus**<br>—<br>*lastError*`"]
    E["`**Remettre le composant en service**<br>—<br>*recordSpecialAction / updateUnitInMission*`"]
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
| Préparer | [use-repair-draft.ts](../../../src/features/commands/services/use-repair-draft.ts) : `useRepairDraft` |
| Confirmer | [command-actions.service.ts](../../../src/features/commands/services/command-actions.service.ts) : `confirmRepair` |
| Transmettre | [dispatch-and-close-drafts.service.ts](../../../src/store/dispatch-and-close-drafts.service.ts) : `dispatchAndCloseDrafts`<br>[game.store.ts](../../../src/store/game.store.ts) : `dispatch` |
| Aiguiller | [execute-command.service.ts](../../../src/engine/core/execute-command.service.ts) : `executeCommand`<br>[mission-commands.service.ts](../../../src/engine/core/mission-commands.service.ts) : `executeMissionCommand` |
| Valider et exécuter | [unit-commands.service.ts](../../../src/engine/core/unit-commands.service.ts) : `repair`, `acceptWithProgression` |
| Créneau et récupération | [special-action.service.ts](../../../src/engine/units/special-action.service.ts) : `recordSpecialAction` |
| Progression | [projectile-progress.service.ts](../../../src/engine/combat/projectile-progress.service.ts) : `progressProjectiles` |
| Publier | [game.store.ts](../../../src/store/game.store.ts) : `dispatch` |
| Afficher | [tactical-screen.component.tsx](../../../src/features/tactical-map/components/tactical-screen.component.tsx)<br>[observation.service.ts](../../../src/engine/detection/observation.service.ts) : `observeFriend` |

**Cas à connaître :**  
- Le brouillon ne modifie pas la mission.
- L'action de réparer ne peut être validé si au moins un des composants de l'unité est hors service.
- Une réparation acceptée consomme le créneau tactique et lance la récupération.
- Elle ne rend aucun PV de l'unité et peut réparer seulement le composant hors service choisi.
- Après que le composant soit réparé (`COMPONENT_REPAIRED`) ; la progression d'un projectile peut modifier de nouveau l'état des composants.
- Un refus de réparation ne fait pas progresser les projectiles.

> [!WARNING]
> Si l'unité qui agit est détruite pendant la progression d'un projectile, `endsIfActorDestroyed` enchaîne [FL-08](FL-08-finish-activation.md) avant publication.

**Retour commun :**  
`dispatch` publie le nouvel état et les événements si la commande est acceptée ; sinon seul `lastError` change.   
La sauvegarde automatique est déclenchée par le changement d'état, uniquement si aucune activation alliée n'est en cours ; elle n'est pas une étape bloquante du rendu.

**Références :**  
- [SF-05](../../functional-specs/SF-05.md)
- [G-07](../../game-design/G-07.md)
- [repair-command.test.ts](../../../src/engine/core/tests/repair-command.test.ts)
- [component-effects.test.ts](../../../src/engine/core/tests/component-effects.test.ts)
- [repair-flow.test.tsx](../../../src/app/tests/repair-flow.test.tsx)
