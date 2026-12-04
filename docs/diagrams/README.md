# Comprendre le code par parcours

**Commencer ici :** choisir une action ou un événement, puis suivre son parcours de haut en bas. Les schémas sont des guides de lecture du code, pas des spécifications.

## Architecture générale

[Vue simplifiée des couches](00-architecture.md) — à lire une fois pour situer les responsabilités.

## Parcours pilotes

| Je veux comprendre… | Parcours |
|---|---|
| Comment une unité se déplace | [FL-02 — Déplacement](flows/FL-02-move-unit.md) |
| Ce qui arrive quand je termine une activation | [FL-08 — Fin d'activation](flows/FL-08-finish-activation.md) |
| Comment le moteur clôture un cycle | [FL-09 — Fin de cycle](flows/FL-09-finish-cycle.md) |

## Parcours envisagés (non rédigés)

FL-01 lancement ; FL-03 balayage ; FL-04 tir ; FL-05 leurre ; FL-06 réparation ; FL-07 ordre du porte-avions ; FL-10 réaction hostile ; FL-11 progression des projectiles ; FL-12 sauvegarde et reprise ; FL-13 résultat de mission. À généraliser seulement après validation des trois pilotes.

## Références complémentaires conservées

Les anciens schémas restent disponibles pendant l'expérimentation ; ils ne sont pas un préalable à la lecture des parcours.

| Sujet | Diagramme existant |
|---|---|
| Dépendances détaillées | [Architecture](01-architecture.md), [Moteur](02-engine.md) |
| Commande générique | [Flux de commande](03-flux-commande.md) |
| Temps de jeu | [Cycle](04-cycle.md) |
| Décisions hostiles | [IA](05-ia.md) |
| Observations | [Détection](06-detection.md) |

[Conventions et maintenance des diagrammes](../architecture/DIAGRAMMES.md) · [Guide développeur](../architecture/GUIDE-DEVELOPPEUR.md) · [Traçabilité](../TRACEABILITY.md)
