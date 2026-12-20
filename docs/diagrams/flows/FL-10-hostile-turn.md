# FL-10 — Exécuter une réaction de l'IA

**Déclencheur :** une activation alliée se termine ou le moteur fait jouer les hostiles restants.

**Code couleur :**  
🟦 Interface · 🟩 Moteur · 🟪 Store · 🟧 Persistance · ⬜ Résultat / Autre

```mermaid
flowchart LR
    A["`**Observer et choisir une unité**<br>—<br>*observeHostile / chooseHostileUnit*`"]
    B{"`**Unité disponible ?**`"}
    R["`**Rendre l'état inchangé**`"]
    C["`**Réparer si bloquée**<br>—<br>*repairBlockingFirst*`"]
    D["`**Balayer puis se déplacer**<br>—<br>*sweepIfWanted / moveTowardIntent*`"]
    E["`**Essayer les actions tactiques**<br>—<br>*deployDecoyIfThreatened / fireIfPossible / repairIfNeeded*`"]
    F["`**Terminer l'activation**<br>—<br>*finishActivation*`"]
    G["`**Rendre état et événements à l'appelant**`"]

    A --> B
    B -- non --> R
    B -- oui --> C --> D --> E --> F --> G

    A:::engine
    B:::engine
    R:::result
    C:::engine
    D:::engine
    E:::engine
    F:::engine
    G:::result

    classDef ui fill:#BBDEFB,stroke:#2563eb,stroke-width:4px,stroke-dasharray: 0, color:#2962FF
    classDef store stroke:#9333ea,stroke-width:4px,stroke-dasharray: 0,fill:#E1BEE7, color:#AA00FF
    classDef engine fill:#d1fae5,stroke:#0d9488,stroke-width:4px, color:#134e4a
    classDef save fill:#ffedd5,stroke:#d97706,stroke-width:4px,color:#7c2d12
    classDef result fill:#f1f5f9,stroke:#64748b,stroke-width:4px,color:#1e293b
```

## Lire le code dans cet ordre

| Étape | Fichier et symbole |
|---|---|
| Orchestrer | [turn.ai.service.ts](../../../src/engine/ai/turn.ai.service.ts) : `reactToFriendActivation` |
| Observer | [observation.service.ts](../../../src/engine/detection/observation.service.ts) : `observeHostile` |
| Choisir | [unit-selection.ai.service.ts](../../../src/engine/ai/unit-selection.ai.service.ts) : `chooseHostileUnit` |
| Décider | [objective.ai.service.ts](../../../src/engine/ai/objective.ai.service.ts) |
| Déplacer | [unit-movement.ai.service.ts](../../../src/engine/ai/unit-movement.ai.service.ts) : `chooseDestination` |
| Exécuter | [unit-commands.service.ts](../../../src/engine/core/unit-commands.service.ts) : `repair / sweep / moveHostileUnit / deployDecoy / fire / finishActivation` |
| Reprendre | [mission-commands.service.ts](../../../src/engine/core/mission-commands.service.ts) : `completeFriendActivation` |
| Clôturer | [cycle.service.ts](../../../src/engine/missions/cycle.service.ts) : `resolveCycleEnd` |

**Cas à connaître :**  
- Les choix reposent sur les observations du camp hostile ; les commandes passent par les mêmes validations métier.
- Les actions non possibles sont ignorées ; le créneau tactique reste exclusif.
- Chaque action acceptée fait progresser les projectiles (voir [FL-11](FL-11-projectile-progress.md)). Aucune progression supplémentaire des projectiles n'est déclenchée par la seule fin d'activation.
- Si l'unité disparaît, ses actions restantes sont sans effet. L'appelant contrôle le résultat aux points prévus.
- Les événements des actions cachées ne sont pas publiés comme des actions du joueur.

> [!NOTE]
> **Restitution animée (AB-62).** Le résultat de la commande porte aussi la trace `frames` (voir [FL-14](FL-14-animated-playback.md)) : l'interface rejoue les événements étape par étape, après que l'état complet est résolu et publié par le store.
> - Une réaction hostile est restituée comme une action du joueur, pour les seuls événements visibles, interactions bloquées (AB-62).
> - L'IA n'utilise pas les destinations persistantes : son déplacement reste inchangé (AB-65), via `moveHostileUnit` (sans événement ni destination), implémenté avec I-4.

**Références :**  
- [SF-06](../../functional-specs/SF-06.md)
- [G-10](../../game-design/G-10.md)
- [turn.ai.service.test.ts](../../../src/engine/ai/tests/turn.ai.service.test.ts)
- [hostile-turn.test.ts](../../../src/engine/core/tests/hostile-turn.test.ts)
