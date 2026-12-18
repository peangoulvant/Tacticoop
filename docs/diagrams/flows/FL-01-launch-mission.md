# FL-01 — Préparer et lancer une mission

**Déclencheur :** le joueur configure la mission puis lance depuis le dossier de mission.

**Code couleur :**  
🟦 Interface · 🟩 Moteur · 🟪 Store · 🟧 Persistance · ⬜ Résultat / Autre

```mermaid
flowchart LR
    A["`**Choisir mission, contraintes et force**<br>—<br>*MissionSetupScreen*`"]
    B["`**Mettre à jour la préparation**<br>—<br>*dispatch / executePreparationCommand*`"]
    C["`**Confirmer le lancement**<br>—<br>*MissionDossier / LAUNCH_MISSION*`"]
    D{"`**Lancement autorisé ?**<br>—<br>*launchBlockers*`"}
    R["`**Afficher le motif**`"]
    E["`**Générer carte et forces**<br>—<br>*launchMission*`"]
    F["`**Publier la mission au cycle 1**<br>—<br>*dispatch*`"]
    G["`**Afficher l'écran tactique**<br>—<br>*App / TacticalScreen*`"]
    H["`**Sauvegarder**<br>—<br>*startAutoSave*`"]

    A --> B --> C --> D
    D -- non --> R
    D -- oui --> E --> F --> G
    F -.-> H

    A:::ui
    B:::store
    C:::ui
    D:::engine
    R:::result
    E:::engine
    F:::store
    G:::result
    H:::save

    classDef ui fill:#BBDEFB,stroke:#2563eb,stroke-width:4px,stroke-dasharray: 0, color:#2962FF
    classDef store stroke:#9333ea,stroke-width:4px,stroke-dasharray: 0,fill:#E1BEE7, color:#AA00FF
    classDef engine fill:#d1fae5,stroke:#0d9488,stroke-width:4px, color:#134e4a
    classDef save fill:#ffedd5,stroke:#d97706,stroke-width:4px,color:#7c2d12
    classDef result fill:#f1f5f9,stroke:#64748b,stroke-width:4px,color:#1e293b
```

## Lire le code dans cet ordre

| Étape | Fichier et symbole |
|---|---|
| Configurer | [mission-setup-screen.component.tsx](../../../src/features/mission-setup/components/mission-setup-screen.component.tsx) : `MissionSetupScreen` |
| Préparer | [preparation-commands.service.ts](../../../src/engine/core/preparation-commands.service.ts) : `executePreparationCommand` |
| Confirmer | [mission-dossier.component.tsx](../../../src/features/mission-setup/components/mission-dossier.component.tsx) : `MissionDossier`<br>[random-seed.service.ts](../../../src/features/mission-setup/services/random-seed.service.ts) : `newSeed` |
| Valider | [setup.service.ts](../../../src/engine/missions/setup.service.ts) : `launchBlockers` |
| Générer | [launch.service.ts](../../../src/engine/missions/launch.service.ts) : `launchMission` |
| Publier | [game.store.ts](../../../src/store/game.store.ts) : `dispatch` |
| Afficher | [App.tsx](../../../src/app/App.tsx) : `App` |

**Cas à connaître :**  
- Les commandes de préparation sont validées par le moteur ; un refus laisse les choix inchangés.
- La graine est fournie au lancement ; l'état du générateur est conservé dans la mission.
- La force hostile existe dans l'état réel mais n'est pas affichée directement.
- Les unités reçoivent leur identifiant stable au lancement : `F001`… pour les alliées dans l'ordre du déploiement (le porte-avions de l'escorte prend un numéro `F`), `H001`… pour les hostiles ; les compteurs des projectiles et des leurres démarrent à 1 (AB-63).
- Le journal reçoit MISSION_LAUNCHED ; l'écran change selon le statut de la mission.

**Références :**  
- [SF-01](../../functional-specs/SF-01.md)
- [SF-02](../../functional-specs/SF-02.md)
- [execute-command.service.test.ts](../../../src/engine/core/tests/execute-command.service.test.ts)
- [mission-setup-flow.test.tsx](../../../src/app/tests/mission-setup-flow.test.tsx)
- [hostile-force.service.test.ts](../../../src/engine/units/tests/hostile-force.service.test.ts)
