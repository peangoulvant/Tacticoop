# Comprendre le code par parcours

**Commencer ici :** choisir une action ou un événement, puis suivre son parcours de gauche à droite. Les schémas sont des guides de lecture du code, pas des spécifications.

## Architecture générale

[Vue simplifiée des couches](00-architecture.md) — à lire une fois pour situer les responsabilités.

## Parcours d'exécution

| Référence | Parcours |
|---|---|
| FL-01 | [Préparer et lancer une mission](flows/FL-01-launch-mission.md) |
| FL-02 | [Déplacer une unité](flows/FL-02-move-unit.md) |
| FL-03 | [Effectuer un balayage](flows/FL-03-sweep.md) |
| FL-04 | [Tirer un projectile](flows/FL-04-fire.md) |
| FL-05 | [Déployer un leurre](flows/FL-05-deploy-decoy.md) |
| FL-06 | [Réparer un composant](flows/FL-06-repair.md) |
| FL-07 | [Donner un ordre au porte-avions](flows/FL-07-carrier-order.md) |
| FL-08 | [Terminer une activation](flows/FL-08-finish-activation.md) |
| FL-09 | [Terminer un cycle](flows/FL-09-finish-cycle.md) |
| FL-10 | [Exécuter une réaction de l'IA](flows/FL-10-hostile-turn.md) |
| FL-11 | [Résoudre la progression des projectiles](flows/FL-11-projectile-progress.md) |
| FL-12 | [Sauvegarder et reprendre une mission](flows/FL-12-save-resume.md) |
| FL-13 | [Terminer une mission et afficher le résultat](flows/FL-13-mission-outcome.md) |

## Références complémentaires conservées

Les anciens schémas restent disponibles comme références complémentaires ; ils ne sont pas un préalable à la lecture des parcours.

| Sujet | Diagramme existant |
|---|---|
| Dépendances détaillées | [Architecture](01-architecture.md), [Moteur](02-engine.md) |
| Commande générique | [Flux de commande](03-flux-commande.md) |
| Temps de jeu | [Cycle](04-cycle.md) |
| Décisions hostiles | [IA](05-ia.md) |
| Observations | [Détection](06-detection.md) |

[Conventions et maintenance des diagrammes](../architecture/DIAGRAMMES.md) · [Guide développeur](../architecture/GUIDE-DEVELOPPEUR.md) · [Traçabilité](../TRACEABILITY.md)
