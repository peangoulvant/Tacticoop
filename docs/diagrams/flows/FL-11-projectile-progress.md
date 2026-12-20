# FL-11 — Résoudre la progression des projectiles

**Déclencheur :** une action est acceptée ou le cycle atteint sa phase de progression.

**Code couleur :**  
🟦 Interface · 🟩 Moteur · 🟪 Store · 🟧 Persistance · ⬜ Résultat / Autre

```mermaid
flowchart LR
    A["`**Ordonner les projectiles**<br>—<br>*progressProjectiles*`"]
    B["`**Calculer le pas suivant**<br>—<br>*nextStep*`"]
    C{"`**Pas possible ?**`"}
    R["`**Neutraliser le projectile**<br>—<br>*neutralise*`"]
    D["`**Actualiser la détection**<br>—<br>*detectionUpdate*`"]
    E["`**Résoudre les contre-mesures**<br>—<br>*resolveCountermeasures*`"]
    F{"`**Projectile restant ?**`"}
    G["`**Résoudre l'arrivée et la fin de course**<br>—<br>*resolveImpactOnArrival / isSpent*`"]
    H["`**Rendre état, événements et hasard**`"]

    A --> B --> C
    C -- non --> R --> H
    C -- oui --> D --> E --> F
    F -- non --> H
    F -- oui --> G --> H

    A:::engine
    B:::engine
    C:::engine
    R:::engine
    D:::engine
    E:::engine
    F:::engine
    G:::engine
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
| Appel après action | [unit-commands.service.ts](../../../src/engine/core/unit-commands.service.ts) : `acceptWithProgression` |
| Appel à la clôture | [cycle.service.ts](../../../src/engine/missions/cycle.service.ts) : `resolveCycleEnd` |
| Orchestrer | [projectile-progress.service.ts](../../../src/engine/combat/projectile-progress.service.ts) : `progressProjectiles / progressProjectile / stepProjectile` |
| Contre-mesures | [decoy.service.ts](../../../src/engine/combat/decoy.service.ts) : `divertByDecoys` |
| Défense | [active-defense.service.ts](../../../src/engine/combat/active-defense.service.ts) : `interceptMissile` |
| Impact | [impact.service.ts](../../../src/engine/combat/impact.service.ts) |
| Hasard | [rng.service.ts](../../../src/engine/core/rng.service.ts) : `restoreRng` |

**Cas à connaître :**  
- Le schéma représente un pas ; le moteur répète les pas autorisés pour chaque projectile dans l'ordre de lancement.
- Les leurres précèdent la défense active, puis vient la résolution de l'arrivée si le projectile subsiste.
- Les états intermédiaires sont repris pour chaque traitement ; un projectile disparu ne progresse plus.
- Un projectile de type torpille ne peut naviguer que sur les cases hors terrain (montagne, plaine, plage). En revanche, les missiles peuvent naviguer sur tout type de terrain.

> [!NOTE]
> **Restitution animée (AB-62).** Le résultat de la commande porte aussi la trace `frames` (voir [FL-14](FL-14-animated-playback.md)) : l'interface rejoue les événements étape par étape, après que l'état complet est résolu et publié par le store.
> - Parcours **inchangé** : les projectiles restent des entités mobiles, progressant selon AB-58 et AB-57 (AB-61).
> - La restitution animée rejoue les étapes après leur résolution par le moteur, sans modifier cet ordre (AB-62).

**Références :**  
- [G-09](../../game-design/G-09.md)
- [SF-05](../../functional-specs/SF-05.md)
- [projectile-progress.service.test.ts](../../../src/engine/combat/tests/projectile-progress.service.test.ts)
- [combat-sequence.test.ts](../../../src/engine/core/tests/combat-sequence.test.ts)
- [impact.service.test.ts](../../../src/engine/combat/tests/impact.service.test.ts)
