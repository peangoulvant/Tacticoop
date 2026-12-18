# FL-02 — Déplacer une unité

**Déclencheur :** le joueur ouvre le brouillon de déplacement, choisit une destination puis confirme.

**Code couleur :**  
🟦 Interface · 🟩 Moteur · 🟪 Store · 🟧 Persistance · ⬜ Résultat / Autre

```mermaid
flowchart LR
    A["`**Choisir la destination**`"] --> B["`**Prévisualiser**<br>—<br>*useMoveDraft / planMove*`"]
    B --> C["`**Confirmer**<br>—<br>*confirmMove / MOVE_UNIT*`"]
    C --> D["`**Transmettre**<br>—<br>*dispatchAndCloseDrafts / dispatch*`"]
    D --> E{"`**Autorisé ?**<br>*executeCommand / moveUnit*`"}
    E -- non --> R["`**Afficher le refus**<br>—<br>*lastError*`"]
    E -- oui --> F["`**Déplacer**<br>—<br>*checkMovedUnitPath*`"]
    F --> G["`**Faire progresser les projectiles**<br>—<br>*acceptWithProgression*`"]
    G --> H["`**Publier état et événements**<br>—<br>*dispatch*`"]
    H --> I["Carte, unité et journal actualisés"]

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
| Préparer | [use-move-draft.ts](../../../src/features/commands/services/use-move-draft.ts) : `useMoveDraft` |
| Confirmer | [move-bar.component.tsx](../../../src/features/commands/components/move-bar.component.tsx) : `MoveBar`<br> [command-actions.service.ts](../../../src/features/commands/services/command-actions.service.ts) : `confirmMove` |
| Transmettre | [dispatch-and-close-drafts.service.ts](../../../src/store/dispatch-and-close-drafts.service.ts) : `dispatchAndCloseDrafts`<br>[game.store.ts](../../../src/store/game.store.ts) : `dispatch` |
| Aiguiller | [execute-command.service.ts](../../../src/engine/core/execute-command.service.ts) : `executeCommand`<br> [mission-commands.service.ts](../../../src/engine/core/mission-commands.service.ts) : `executeMissionCommand` |
| Valider et exécuter | [unit-commands.service.ts](../../../src/engine/core/unit-commands.service.ts) : `moveUnit`, `acceptWithProgression`<br>[unit-movement.service.ts](../../../src/engine/units/unit-movement.service.ts) : `planMove`, `checkMovedUnitPath` |
| Afficher | [tactical-screen.component.tsx](../../../src/features/tactical-map/components/tactical-screen.component.tsx)<br>[observation.service.ts](../../../src/engine/detection/observation.service.ts) : `observeFriend` |

**Cas à connaître :**  
- le brouillon ne modifie pas la mission.
- Le trajet est planifié avec les informations connues du joueur ; un obstacle caché peut interrompre le déplacement réel sans révéler sa nature. 
- Le déplacement reste consommé. 
- Un refus de déplacement ne fait pas progresser les projectiles.

> [!WARNING]
> Si l'unité qui agit est détruite pendant la progression d'un projectile, `endsIfActorDestroyed` enchaîne [FL-08](FL-08-finish-activation.md) avant publication.

**Retour commun :**  
`dispatch` publie le nouvel état et les événements si la commande est acceptée ; sinon seul `lastError` change.   
La sauvegarde automatique est déclenchée par le changement d'état, uniquement si aucune activation alliée n'est en cours ; elle n'est pas une étape bloquante du rendu.

> [!NOTE]
> **Évolution décidée (RETEX R-01), non implémentée.** Ce parcours décrit le code actuel ; le diagramme sera mis à jour avec l'implémentation.
> - Pour le joueur, le « Déplacement » est remplacé par trois commandes de Mobilité (Poursuivre, Modifier la destination avec **déplacement immédiat**, Immobiliser) et une **destination persistante** sur toute la carte, conservée après interruption ou blocage ; une seule commande par activation (AB-65). L'IA et le porte-avions sont inchangés.
> - Le trajet planifié est affiché dès la sélection de l'unité, avec le mécanisme du porte-avions.

**Références :**  
- [SF-02 §6–7](../../functional-specs/SF-02.md)
- [SF-03](../../functional-specs/SF-03.md)
- [AB-58](../../game-design/DECISIONS.md)  
- [mission-commands.service.test.ts](../../../src/engine/core/tests/mission-commands.service.test.ts)
- [tactical-flow.test.tsx](../../../src/app/tests/tactical-flow.test.tsx).
- Le clic réel sur la carte n'est pas couvert par jsdom : voir [traçabilité](../../TRACEABILITY.md).
