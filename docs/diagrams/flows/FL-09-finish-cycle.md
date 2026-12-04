# FL-09 — Terminer un cycle

[Retour aux parcours](../README.md) · [Architecture générale](../00-architecture.md)

**Déclencheur :** clôture automatique, fin anticipée ou dernière occasion d'ordre de navigation.

```mermaid
flowchart TB
    A["Fin d'activation ou commande de clôture"]:::ui
    B["Vérifier le chemin d'entrée — mission-commands"]:::engine
    C{"Clôture maintenant ?"}:::engine
    W["Attendre l'action suivante ou l'ordre"]:::result
    D["Faire jouer les hostiles restants"]:::engine
    E["Navigation du porte-avions puis veille"]:::engine
    F["Usure des coques puis progression des projectiles"]:::engine
    G["Retirer les leurres expirés"]:::engine
    H{"Résultat ? determineOutcome"}:::engine
    I["Déclarer la fin ou ouvrir le cycle suivant"]:::engine
    J["Publier état et événements ; interface et sauvegarde"]:::store
    A --> B --> C
    C -->|non| W
    C -->|oui| D --> E --> F --> G --> H
    H -->|victoire, défaite ou poursuite| I --> J
    classDef ui fill:#e8f0fe,stroke:#2563eb,color:#172554
    classDef store fill:#f3e8ff,stroke:#9333ea,color:#3b0764
    classDef engine fill:#d1fae5,stroke:#0d9488,color:#134e4a
    classDef save fill:#ffedd5,stroke:#d97706,color:#7c2d12
    classDef result fill:#f1f5f9,stroke:#64748b,color:#1e293b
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
| Navigation et veille | [carrier-movement.service.ts](../../../src/engine/units/carrier-movement.service.ts) : `moveCarrier` ; [watch-sensor.service.ts](../../../src/engine/detection/watch-sensor.service.ts) : `resolveWatch` |
| Clôture métier | [hull-wear.service.ts](../../../src/engine/combat/hull-wear.service.ts) : `applyHullWear` ; [projectile-progress.service.ts](../../../src/engine/combat/projectile-progress.service.ts) : `progressProjectiles` ; [decoy.service.ts](../../../src/engine/combat/decoy.service.ts) : `expireDecoys` |
| Résultat | [outcome.service.ts](../../../src/engine/missions/outcome.service.ts) : `determineOutcome` ; [cycle.service.ts](../../../src/engine/missions/cycle.service.ts) : `declareOutcome`, `startNextCycle` |
| Publication | [game.store.ts](../../../src/store/game.store.ts) ; [auto-save.service.ts](../../../src/store/auto-save.service.ts) : `startAutoSave` |

**Cas à connaître :** `resolveCycleEnd` respecte exactement l'ordre des traitements du schéma, sans déclarer de résultat en cours de résolution. La défaite prévaut si les deux conditions terminales sont atteintes. Si la mission continue, le numéro de cycle augmente, les unités activables redeviennent disponibles, le quota de navigation est renouvelé et le porte-avions répare un composant si possible. Les activations alliées non utilisées sont perdues.

**Retour commun :** `dispatch` publie le nouvel état et les événements si la commande est acceptée ; sinon seul `lastError` change. L'interface lit la projection ami. La sauvegarde automatique est déclenchée par le changement d'état, uniquement si aucune activation alliée n'est en cours ; elle n'est pas une étape bloquante du rendu.

**Références :** [SF-03](../../functional-specs/SF-03.md), [G-06](../../game-design/G-06.md), [G-13](../../game-design/G-13.md), [AB-57 et AB-58](../../game-design/DECISIONS.md). Tests : [cycle.service.test.ts](../../../src/engine/missions/tests/cycle.service.test.ts), [mission-commands.service.test.ts](../../../src/engine/core/tests/mission-commands.service.test.ts), [tactical-flow.test.tsx](../../../src/app/tests/tactical-flow.test.tsx).
