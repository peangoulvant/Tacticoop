# FL-03 — Effectuer un balayage

**Déclencheur :** le joueur ouvre le brouillon de balayage et confirme.

**Code couleur :**  
🟦 Interface · 🟩 Moteur · 🟪 Store · 🟧 Persistance · ⬜ Résultat / Autre

```mermaid
flowchart LR
    A["`**Prévisualiser**<br>—<br>*useSweepDraft / sweepArea*`"]
    B["`**Confirmer**<br>—<br>*confirmSweep / SWEEP*`"]
    C["`**Transmettre**<br>—<br>*dispatchAndCloseDrafts / dispatch*`"]
    D{"`**Autorisé ?**<br>*executeCommand / sweep*`"}
    R["`**Afficher le refus**<br>—<br>*lastError*`"]
    E["`**Résoudre le balayage**<br>—<br>*resolveSweep / recordSpecialAction*`"]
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
| Préparer | [use-sweep-draft.ts](../../../src/features/commands/services/use-sweep-draft.ts) : `useSweepDraft` |
| Confirmer | [command-actions.service.ts](../../../src/features/commands/services/command-actions.service.ts) : `confirmSweep` |
| Transmettre | [dispatch-and-close-drafts.service.ts](../../../src/store/dispatch-and-close-drafts.service.ts) : `dispatchAndCloseDrafts`<br>[game.store.ts](../../../src/store/game.store.ts) : `dispatch` |
| Aiguiller | [execute-command.service.ts](../../../src/engine/core/execute-command.service.ts) : `executeCommand`<br>[mission-commands.service.ts](../../../src/engine/core/mission-commands.service.ts) : `executeMissionCommand` |
| Valider et exécuter | [unit-commands.service.ts](../../../src/engine/core/unit-commands.service.ts) : `sweep`, `acceptWithProgression` |
| Résoudre | [sweep.service.ts](../../../src/engine/detection/sweep.service.ts) : `resolveSweep` |
| Progression | [projectile-progress.service.ts](../../../src/engine/combat/projectile-progress.service.ts) : `progressProjectiles` |
| Publier | [game.store.ts](../../../src/store/game.store.ts) : `dispatch` |
| Afficher | [tactical-screen.component.tsx](../../../src/features/tactical-map/components/tactical-screen.component.tsx)<br>[observation.service.ts](../../../src/engine/detection/observation.service.ts) : `observeFriend` |

**Cas à connaître :**  
- Le brouillon ne modifie pas la mission.
- L'aperçu utilise la projection ami et ne révèle pas les unités cachées.
- Le créneau de détection est consommé même si aucun contact n'est identifié.
- Le cycle d'utilisation est enregistré pour le bruit et la récupération.
- `confirmSweep` affiche un retour explicite à partir de `SWEEP_PERFORMED`.
- Un refus de balayage ne fait pas progresser les projectiles.

> [!WARNING]
> Si l'unité qui agit est détruite pendant la progression d'un projectile, `endsIfActorDestroyed` enchaîne [FL-08](FL-08-finish-activation.md) avant publication.

**Retour commun :**  
`dispatch` publie le nouvel état et les événements si la commande est acceptée ; sinon seul `lastError` change.   
La sauvegarde automatique est déclenchée par le changement d'état, uniquement si aucune activation alliée n'est en cours ; elle n'est pas une étape bloquante du rendu.

> [!NOTE]
> **Restitution animée (AB-62).** Le résultat de la commande porte aussi la trace `frames` (voir [FL-14](FL-14-animated-playback.md)) : l'interface rejoue les événements étape par étape, après que l'état complet est résolu et publié par le store.
> - Le déroulé est intégré à la restitution animée (AB-62) ; la durée de 4 secondes vaut pour ×1 et suit le multiplicateur de vitesse.

- Une identification révèle l'identifiant hostile (`H001`) : la projection `observeFriend` le porte (`unitId`) pour un contact identifié seulement ; une zone suspecte n'en a jamais et n'a plus d'étiquette `C-n` publique (« Zone suspecte ») ; teintes conservées (AB-26, AB-63).

**Références :**  
- [SF-04](../../functional-specs/SF-04.md)
- [G-08](../../game-design/G-08.md)
- [sweep-command.test.ts](../../../src/engine/core/tests/sweep-command.test.ts)
- [sweep.service.test.ts](../../../src/engine/detection/tests/sweep.service.test.ts)
- [sweep-actions.service.test.ts](../../../src/features/commands/services/tests/sweep-actions.service.test.ts)
