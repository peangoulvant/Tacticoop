# FL-13 — Terminer une mission et afficher le résultat

**Déclencheur :** le moteur contrôle les conditions terminales après une activation ou à la clôture du cycle.

**Code couleur :**  
🟦 Interface · 🟩 Moteur · 🟪 Store · 🟧 Persistance · ⬜ Résultat / Autre

```mermaid
flowchart LR
    A["`**Contrôler le résultat**<br>—<br>*determineOutcome*`"]
    B{"`**Défaite ?**<br>—<br>*defeatCause*`"}
    C{"`**Victoire ?**<br>—<br>*victoryCause*`"}
    D["`**Continuer la mission**`"]
    E["`**Déclarer le résultat et sa cause**<br>—<br>*declareOutcome*`"]
    F["`**Publier état et événements**<br>—<br>*dispatch*`"]
    G["`**Afficher le bandeau**<br>—<br>*MissionResultBanner*`"]
    H["`**Nouvelle partie**<br>—<br>*closeMission / reset*`"]
    I["`**Retour à la préparation**`"]

    A --> B
    B -- oui --> E
    B -- non --> C
    C -- non --> D
    C -- oui --> E
    E --> F --> G --> H --> I

    A:::engine
    B:::engine
    C:::engine
    D:::result
    E:::engine
    F:::store
    G:::ui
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
| Contrôler | [cycle.service.ts](../../../src/engine/missions/cycle.service.ts) : `declareOutcomeIfOver / closeCycle` |
| Déterminer | [outcome.service.ts](../../../src/engine/missions/outcome.service.ts) : `determineOutcome / defeatCause / victoryCause` |
| Déclarer | [cycle.service.ts](../../../src/engine/missions/cycle.service.ts) : `declareOutcome` |
| Publier | [game.store.ts](../../../src/store/game.store.ts) : `dispatch` |
| Afficher | [mission-result-banner.component.tsx](../../../src/features/commands/components/mission-result-banner.component.tsx) : `MissionResultBanner` |
| Retour | [command-actions.service.ts](../../../src/features/commands/services/command-actions.service.ts) : `closeMission` |
| Effacer | [auto-save.service.ts](../../../src/store/auto-save.service.ts) : `startAutoSave` |

**Cas à connaître :**  
- La défaite prévaut si une des deux conditions terminales est atteinte : perte de toute la flotte ou d'un navire clé de la mission (porte-avions).
- Le résultat et sa cause sont enregistrés dans l'état et le journal ; les commandes de mission suivantes sont refusées.
- Le bandeau est actuellement le seul écran de résultat ; le bilan et le débriefing complet ne sont pas implémentés.
- Nouvelle partie depuis le bandeau revient à la préparation sans confirmation et déclenche l'effacement de la sauvegarde.

**Références :**  
- [SF-08](../../functional-specs/SF-08.md)
- [G-13](../../game-design/G-13.md)
- [outcome.service.test.ts](../../../src/engine/missions/tests/outcome.service.test.ts)
- [mission-result-flow.test.tsx](../../../src/app/tests/mission-result-flow.test.tsx)
