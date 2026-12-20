# FL-04 — Tirer un projectile

**Déclencheur :** le joueur prépare un tir, choisit une cible puis confirme.

**Code couleur :**  
🟦 Interface · 🟩 Moteur · 🟪 Store · 🟧 Persistance · ⬜ Résultat / Autre

```mermaid
flowchart LR
    A["`**Prévisualiser**<br>—<br>*useFireDraft / previewShot*`"]
    B["`**Confirmer**<br>—<br>*confirmFire / FIRE*`"]
    C["`**Transmettre**<br>—<br>*dispatchAndCloseDrafts / dispatch*`"]
    D{"`**Autorisé ?**<br>*executeCommand / fire*`"}
    R["`**Afficher le refus**<br>—<br>*lastError*`"]
    E["`**Créer le projectile et consommer le stock**<br>—<br>*launchedProjectile / recordSpecialAction*`"]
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
| Préparer | [use-fire-draft.ts](../../../src/features/commands/services/use-fire-draft.ts) : `useFireDraft` |
| Confirmer | [command-actions.service.ts](../../../src/features/commands/services/command-actions.service.ts) : `confirmFire` |
| Transmettre | [dispatch-and-close-drafts.service.ts](../../../src/store/dispatch-and-close-drafts.service.ts) : `dispatchAndCloseDrafts`<br>[game.store.ts](../../../src/store/game.store.ts) : `dispatch` |
| Aiguiller | [execute-command.service.ts](../../../src/engine/core/execute-command.service.ts) : `executeCommand`<br>[mission-commands.service.ts](../../../src/engine/core/mission-commands.service.ts) : `executeMissionCommand` |
| Valider et exécuter | [unit-commands.service.ts](../../../src/engine/core/unit-commands.service.ts) : `fire`, `acceptWithProgression` |
| Aperçu | [shot-preview.service.ts](../../../src/engine/combat/shot-preview.service.ts) : `previewShot / shotCandidates` |
| Planifier | [shot-plan.service.ts](../../../src/engine/combat/shot-plan.service.ts) : `planShot` |
| Progression | [projectile-progress.service.ts](../../../src/engine/combat/projectile-progress.service.ts) : `progressProjectiles` |
| Publier | [game.store.ts](../../../src/store/game.store.ts) : `dispatch` |
| Afficher | [tactical-screen.component.tsx](../../../src/features/tactical-map/components/tactical-screen.component.tsx)<br>[observation.service.ts](../../../src/engine/detection/observation.service.ts) : `observeFriend` |

**Cas à connaître :**  
- Le brouillon ne modifie pas la mission.
- Le brouillon présente les cibles et avertissements calculés par le moteur.
- Le stock et le créneau tactique ne sont consommés qu'après acceptation.
- Le projectile créé participe immédiatement à la progression commune ; confirmation du lancement et résultat de l'impact sont distincts.
- Le journal ne révèle que les informations autorisées.
- Un refus de tir ne fait pas progresser les projectiles et ne consomme pas le stock de l'attaquant.

> [!WARNING]
> Si l'unité qui agit est détruite pendant la progression d'un projectile, `endsIfActorDestroyed` enchaîne [FL-08](FL-08-finish-activation.md) avant publication.

**Retour commun :**  
`dispatch` publie le nouvel état et les événements si la commande est acceptée ; sinon seul `lastError` change.   
La sauvegarde automatique est déclenchée par le changement d'état, uniquement si aucune activation alliée n'est en cours ; elle n'est pas une étape bloquante du rendu.

- Le projectile reçoit à sa création un identifiant stable (`MSL-F001`, `TPL-H001`…) tiré du compteur de l'état et cité par `SHOT_FIRED` (AB-63) ; le journal retrouve le navire visé par `contactId`, grâce à l'identification du balayage. Le projectile connu a sa fiche et participe aux flèches de la case (AB-63).

> [!NOTE]
> **Restitution animée (AB-62).** Le résultat de la commande porte aussi la trace `frames` (voir [FL-14](FL-14-animated-playback.md)) : l'interface rejoue les événements étape par étape, après que l'état complet est résolu et publié par le store.
> - Le moteur résout le tir, puis une **restitution animée indépendante du moteur** rejoue le lancement et les événements visibles, interactions bloquées (AB-62).
> - Résolution probabiliste et projectile mobile conservés (AB-61).

**Références :**  
- [SF-05](../../functional-specs/SF-05.md)
- [G-09](../../game-design/G-09.md)
- [fire-command.test.ts](../../../src/engine/core/tests/fire-command.test.ts)
- [shot-preview.service.test.ts](../../../src/engine/combat/tests/shot-preview.service.test.ts)
- [fire-flow.test.tsx](../../../src/app/tests/fire-flow.test.tsx)
