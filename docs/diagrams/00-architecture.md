# Architecture générale — vue de lecture

[Retour aux parcours](README.md)

Les flèches représentent les principaux échanges, pas toutes les dépendances.

```mermaid
flowchart TB
    U["Interface — app/ et features/"]:::ui
    S["État et coordination — store/"]:::store
    E["Règles métier — engine/"]:::engine
    P["Format et stockage — persistence/"]:::save
    D[("IndexedDB")]:::save
    U -->|commande| S
    S -->|executeCommand| E
    E -->|résultat| S
    S -->|état publié| U
    U -.->|aperçus et observations| E
    S -->|sauvegarde et reprise| P
    P --> D
    classDef ui fill:#e8f0fe,stroke:#2563eb,color:#172554
    classDef store fill:#f3e8ff,stroke:#9333ea,color:#3b0764
    classDef engine fill:#d1fae5,stroke:#0d9488,color:#134e4a
    classDef save fill:#ffedd5,stroke:#d97706,color:#7c2d12
    classDef result fill:#f1f5f9,stroke:#64748b,color:#1e293b
```

Le moteur calcule les règles ; le store coordonne leur exécution et publie le résultat. Les éléments transversaux de `shared/` ne sont pas représentés. Pour les dépendances exhaustives à ce niveau, voir [STRUCTURE](../architecture/STRUCTURE.md) et le [schéma historique](01-architecture.md).
