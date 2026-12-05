# FL-09 — Terminer un cycle

**Déclencheur :** clôture automatique, fin anticipée ou dernière occasion d'ordre de navigation.

**Code couleur :**  
🟦 Interface · 🟩 Moteur · 🟪 Store · 🟧 Persistance · ⬜ Résultat / Autre

```mermaid
flowchart LR
    A["`**Fin d'activation ou commande de clôture**`"] --> B["`**Vérifier le chemin d'entrée**<br>—<br>*mission-commands*`"]
    B --> C{"`**Clôture maintenant ?**<br>—<br>*closeCycleIfDone / closeCycle*`"}
    C -- non --> W["`**Attendre l'action suivante ou l'ordre**`"]
    C -- oui --> D["`**Faire jouer les unités hostiles restants**<br>—<br>*playRemainingHostileActivations*`"]
    D --> E["`**Navigation du porte-avions puis veille**<br>—<br>*moveCarrier / resolveWatch*`"]
    E --> F["`**Usure des coques puis progression des projectiles**<br>—<br>*applyHullWear / progressProjectiles*`"]
    F --> G["`**Retirer les leurres expirés**<br>—<br>*expireDecoys*`"]
    G --> H{"`**Mission terminée ?**<br>*determineOutcome*`"}
    H -- oui --> K["`**Déclarer le résultat et sa cause**<br>—<br>*declareOutcome*`"]
    H -- non --> L["`**Ouvrir le cycle suivant**<br>—<br>*startNextCycle*`"]
    K --> J["`**Publier état et événements**<br>—<br>*dispatch*`"]
    L --> J
    J --> I["`**Carte, unité et journal actualisés**`"]
    J -. si éligible .-> P["`**Sauvegarder**<br>—<br>*startAutoSave*`"]

    A:::result
    B:::engine
    C:::engine
    W:::result
    D:::engine
    E:::engine
    F:::engine
    G:::engine
    H:::engine
    K:::engine
    L:::engine
    J:::store
    I:::result
    P:::save

    classDef ui fill:#BBDEFB,stroke:#2563eb,stroke-width:4px,stroke-dasharray: 0, color:#2962FF
    classDef store stroke:#9333ea,stroke-width:4px,stroke-dasharray: 0,fill:#E1BEE7, color:#AA00FF
    classDef engine fill:#d1fae5,stroke:#0d9488,stroke-width:4px, color:#134e4a
    classDef save fill:#ffedd5,stroke:#d97706,stroke-width:4px,color:#7c2d12
    classDef result fill:#f1f5f9,stroke:#64748b,stroke-width:4px,color:#1e293b
```

## Les chemins d'entrée

| Entrée | Traitement |
|---|---|
| Fin d'activation | `closeCycleIfDone` attend les unités alliées restantes et, en escorte, l'ordre final éventuel. |
| Fin anticipée | `endCycleEarly` termine l'activation en cours, contrôle le résultat puis appelle directement `closeCycle` si la mission continue. Pas de réaction dédiée avant la clôture ; les hostiles restants jouent dans celle-ci. |
| Dernière occasion d'ordre | `orderCarrier` applique l'ordre puis appelle `closeCycleIfDone` ; `closeCycleWithoutOrder` traite `CLOSE_CYCLE` si l'occasion est ouverte. |

Une commande invalide est refusée avant la clôture. Si la mission est déjà terminée, aucun cycle supplémentaire n'est ouvert.

## Lire le code dans cet ordre

| Étape | Fichier et symbole |
|---|---|
| Entrées | [mission-commands.service.ts](../../../src/engine/core/mission-commands.service.ts) : `endCycleEarly`, `orderCarrier`, `closeCycleWithoutOrder` |
| Orchestration | [cycle.service.ts](../../../src/engine/missions/cycle.service.ts) : `closeCycleIfDone`, `closeCycle`, `resolveCycleEnd` |
| Hostiles restants | [turn.ai.service.ts](../../../src/engine/ai/turn.ai.service.ts) : `playRemainingHostileActivations` |
| Navigation et veille | [carrier-movement.service.ts](../../../src/engine/units/carrier-movement.service.ts) : `moveCarrier` <br>[watch-sensor.service.ts](../../../src/engine/detection/watch-sensor.service.ts) : `resolveWatch` |
| Clôture métier | [hull-wear.service.ts](../../../src/engine/combat/hull-wear.service.ts) : `applyHullWear` <br>[projectile-progress.service.ts](../../../src/engine/combat/projectile-progress.service.ts) : `progressProjectiles` <br>[decoy.service.ts](../../../src/engine/combat/decoy.service.ts) : `expireDecoys` |
| Résultat | [outcome.service.ts](../../../src/engine/missions/outcome.service.ts) : `determineOutcome` <br>[cycle.service.ts](../../../src/engine/missions/cycle.service.ts) : `declareOutcome`, `startNextCycle` |
| Publier | [game.store.ts](../../../src/store/game.store.ts) : `dispatch` |
| Afficher | [tactical-screen.component.tsx](../../../src/features/tactical-map/components/tactical-screen.component.tsx)<br>[observation.service.ts](../../../src/engine/detection/observation.service.ts) : `observeFriend` |
| Sauvegarder | [auto-save.service.ts](../../../src/store/auto-save.service.ts) : `startAutoSave` |

**Cas à connaître :**  
- `resolveCycleEnd` respecte exactement l'ordre des traitements du schéma, sans déclarer de résultat en cours de résolution.
- La défaite prévaut si les deux conditions terminales sont atteintes.
- Si la mission continue, le numéro de cycle augmente, les unités activables redeviennent disponibles, le quota de navigation est renouvelé et le porte-avions répare un composant si possible.
- Les activations alliées non utilisées sont perdues.

**Retour commun :**  
`dispatch` publie le nouvel état et les événements si la commande est acceptée ; sinon seul `lastError` change.   
La sauvegarde automatique est déclenchée par le changement d'état, uniquement si aucune activation alliée n'est en cours ; elle n'est pas une étape bloquante du rendu.

**Références :**  
- [SF-03](../../functional-specs/SF-03.md)
- [G-06](../../game-design/G-06.md)
- [G-13](../../game-design/G-13.md)
- [AB-57 et AB-58](../../game-design/DECISIONS.md)
- [cycle.service.test.ts](../../../src/engine/missions/tests/cycle.service.test.ts)
- [mission-commands.service.test.ts](../../../src/engine/core/tests/mission-commands.service.test.ts)
- [tactical-flow.test.tsx](../../../src/app/tests/tactical-flow.test.tsx)
