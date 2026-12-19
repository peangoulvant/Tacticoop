# FL-12 — Sauvegarder et reprendre une mission

**Déclencheur :** l'état métier change ou l'application démarre.

**Code couleur :**  
🟦 Interface · 🟩 Moteur · 🟪 Store · 🟧 Persistance · ⬜ Résultat / Autre

```mermaid
flowchart LR
    A["`**État modifié**<br>—<br>*startAutoSave / jobFor*`"]
    B{"`**État sauvegardable ?**`"}
    R["`**Ne rien écrire**`"]
    C["`**Sérialiser puis mettre en file**<br>—<br>*serializeSave / enqueue*`"]
    D["`**Écrire dans IndexedDB**<br>—<br>*runJob / write*`"]
    E["`**Afficher le statut de sauvegarde**`"]
    F["`**Démarrer l'application**<br>—<br>*startPersistence*`"]
    G["`**Lire et valider**<br>—<br>*readSavedGame / parseSave*`"]
    H{"`**Sauvegarde valide en préparation ?**`"}
    I["`**Proposer la reprise**<br>—<br>*ResumeBanner*`"]
    J["`**Restaurer état et journal**<br>—<br>*resumeSavedGame / restore*`"]
    K["`**Afficher la mission**`"]
    L["`**Rester en préparation**`"]

    A --> B
    B -- non --> R
    B -- oui --> C --> D --> E
    F --> G --> H
    H -- non --> L
    H -- oui --> I --> J --> K

    A:::store
    B:::store
    R:::result
    C:::save
    D:::save
    E:::result
    F:::store
    G:::save
    H:::store
    I:::ui
    J:::store
    K:::result
    L:::result

    classDef ui fill:#BBDEFB,stroke:#2563eb,stroke-width:4px,stroke-dasharray: 0, color:#2962FF
    classDef store stroke:#9333ea,stroke-width:4px,stroke-dasharray: 0,fill:#E1BEE7, color:#AA00FF
    classDef engine fill:#d1fae5,stroke:#0d9488,stroke-width:4px, color:#134e4a
    classDef save fill:#ffedd5,stroke:#d97706,stroke-width:4px,color:#7c2d12
    classDef result fill:#f1f5f9,stroke:#64748b,stroke-width:4px,color:#1e293b
```

## Lire le code dans cet ordre

| Étape | Fichier et symbole |
|---|---|
| Abonnement et file | [auto-save.service.ts](../../../src/store/auto-save.service.ts) : `startAutoSave / jobFor / runJob` |
| Format | [save-format.service.ts](../../../src/persistence/format/save-format.service.ts) : `serializeSave / parseSave` |
| Stockage | [indexed-db-storage.service.ts](../../../src/persistence/storage/indexed-db-storage.service.ts) : `createIndexedDbStorage` |
| Démarrage | [start-persistence.service.ts](../../../src/store/start-persistence.service.ts) : `startPersistence / readSavedGame` |
| Proposition | [resume-banner.component.tsx](../../../src/features/mission-setup/components/resume-banner.component.tsx) : `ResumeBanner` |
| Reprise | [resume-saved-game.service.ts](../../../src/store/resume-saved-game.service.ts) : `resumeSavedGame` |
| Restaurer | [game.store.ts](../../../src/store/game.store.ts) : `restore` |

**Cas à connaître :**  
- Deux parcours indépendants : écriture automatique et lecture au démarrage.
- La sauvegarde automatique est déclenchée par le changement d'état, uniquement si aucune activation alliée n'est en cours ; elle n'est pas une étape bloquante du rendu. Une erreur seule ne déclenche pas d'écriture.
- Les écritures sont séquentielles ; le dernier travail en attente remplace le précédent.
- Un retour à la préparation depuis une mission efface l'emplacement ; une sauvegarde invalide est traitée comme absente sans migration.
- La reprise restaure l'état et le journal, pas les brouillons ni la sélection.

- Schéma v17 (AB-66), sans migration : une sauvegarde antérieure est refusée et traitée comme absente.
- Les identifiants stables et leurs compteurs sont sauvegardés et contrôlés contre l'état et le journal : un numéro n'est jamais réattribué après rechargement (AB-63).

> [!NOTE]
> **Évolution décidée (RETEX R-01).** Les destinations persistantes sont produites par les commandes de Mobilité (AB-65, implémenté) ; la vitesse d'animation ne sera pas sauvegardée (AB-62, non implémentée).

**Références :**  
- [PERSISTANCE](../../architecture/PERSISTANCE.md)
- [SF-08](../../functional-specs/SF-08.md)
- [auto-save.service.test.ts](../../../src/store/tests/auto-save.service.test.ts)
- [save-format.service.test.ts](../../../src/persistence/format/tests/save-format.service.test.ts)
- [indexed-db-storage.service.test.ts](../../../src/persistence/storage/tests/indexed-db-storage.service.test.ts)
- [resume-flow.test.tsx](../../../src/app/tests/resume-flow.test.tsx)
