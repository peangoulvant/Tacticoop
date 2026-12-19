# FL-14 — Restituer un résultat de commande par animation

**Déclencheur :** une commande acceptée produit des événements visibles et des trames (AB-62).

**Code couleur :**  
🟦 Interface · 🟩 Moteur · 🟪 Store · 🟧 Persistance · ⬜ Résultat / Autre

```mermaid
flowchart LR
    A["`**Résoudre et tracer**<br>—<br>*chain / closeFrames*`"]
    B["`**Publier état, journal et résolution**<br>—<br>*dispatch*`"]
    C["`**Construire le script**<br>—<br>*buildAnimationScript*`"]
    D["`**Afficher l'étape**<br>—<br>*usePresentedGame*`"]
    E["`**Enchaîner les étapes**<br>—<br>*AnimationDriver*`"]
    F["`**Bloquer les interactions**<br>—<br>*InteractionLock*`"]
    G["`**Libérer la résolution**<br>—<br>*clearResolution*`"]
    H["`**Afficher l'état final et le résultat**`"]

    A --> B --> C --> D --> E
    B --> F
    E -- étape suivante --> D
    E -- dernière étape --> G --> H

    A:::engine
    B:::store
    C:::ui
    D:::ui
    E:::ui
    F:::ui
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
| Tracer | [frames.service.ts](../../../src/engine/core/frames.service.ts) : `chain / closeFrames` |
| Publier | [game.store.ts](../../../src/store/game.store.ts) : `dispatch`, `lastResolution`, `clearResolution` |
| Script | [animation-script.service.ts](../../../src/features/animation/services/animation-script.service.ts) : `buildAnimationScript` |
| Durées | [animation-duration.config.ts](../../../src/features/animation/services/animation-duration.config.ts) |
| Afficher | [use-presented-game.ts](../../../src/features/animation/services/use-presented-game.ts) : `usePresentedGame / useAnimationVisuals` |
| Enchaîner | [animation-driver.component.tsx](../../../src/features/animation/components/animation-driver.component.tsx) : `AnimationDriver` |
| Bloquer | [interaction-lock.component.tsx](../../../src/features/animation/components/interaction-lock.component.tsx) ; [App.tsx](../../../src/app/App.tsx) (`inert`) |
| Vitesse | [speed-selector.component.tsx](../../../src/features/animation/components/speed-selector.component.tsx) ; [animation.store.ts](../../../src/store/animation.store.ts) |
| Dessiner | [animation-layer.component.tsx](../../../src/features/tactical-map/components/animation-layer.component.tsx) |

**Cas à connaître :**  
- L'état final est déjà résolu et publié (AB-02) ; l'animation ne modifie jamais l'état ni le hasard. Une étape par trame ; les acteurs ne viennent que des événements et de `observeFriend(trame)` : une action cachée de l'IA ne produit aucune étape ni durée.
- Une trame sans événement ni acteur dont ce que le joueur connaît change reçoit une brève étape (`SETTLE_MS`) ; si rien de connu ne change (action cachée de l'IA), elle n'a aucune étape. Une commande sans événement n'est pas animée : elle ne change que le statut d'activation (testé).
- Chaque étape a une identité (`stepKey`) : les éléments CSS de l'étape précédente sont démontés, ce qui relance une animation de même nom et de même durée.
- Carte, fiches, liste des forces et journal lisent la même trame ; le retour d'action (balayage, tir…) coïncide avec l'étape 0. La durée du retour (4 s à ×1) est divisée par la vitesse.
- Interactions bloquées pendant la restitution : `dispatch` est refusé, vitesse figée, `inert` sur l'écran. L'écran de fin n'apparaît qu'après la dernière étape.
- `lastResolution` (trames) est temporaire : effacée en fin de restitution, à « Nouvelle partie » et à la reprise. Rien n'est sauvegardé ; une restitution interrompue n'est pas reprise.
- Les tests utilisent `animation.store.instant` (jamais activé en production) pour appliquer l'état immédiatement.

**Références :**  
- [SF-03 §5bis](../../functional-specs/SF-03.md)
- [G-06.7](../../game-design/G-06.md)
