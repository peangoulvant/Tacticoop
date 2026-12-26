# Feuille de route — Séquencement des actions

Document de travail pour l'évolution du séquencement par impulsions. Les hypothèses ci-dessous ne modifient pas les règles officielles avant validation.

## Principes de travail

- Privilégier des réponses et discussions courtes, claires et précises.
- Distinguer les décisions validées des hypothèses et des questions ouvertes.
- Traiter les sujets dans l'ordre ci-dessous, sauf dépendance identifiée.

## Plan d'étude

| N° | Sujet | Question principale | État |
| --- | --- | --- | --- |
| 1 | Capacités d'action | Que peut faire un bâtiment pendant une impulsion ? | À consolider |
| 2 | Durée | Combien de temps représente une impulsion ? | Hypothèse retenue |
| 3 | Échelle physique | Quelle distance représente un hexagone ? | Hypothèse retenue |
| 4 | Ordres | Comment fonctionnent et se combinent les ordres ponctuels et persistants ? | Prochain sujet |
| 5 | Déplacements | Comment gérer les trajectoires, vitesses et conflits d'occupation ? | À traiter |
| 6 | Détection | Quand et comment actualiser les contacts ? | À traiter |
| 7 | Combat | Quand lancer, déplacer et résoudre les projectiles ? | À traiter |
| 8 | Restitution | Comment présenter les événements et les conséquences aux joueurs ? | À traiter |

## Principes envisagés pour le séquencement

- Une impulsion de durée identique pour tous les bâtiments.
- Préparation et validation simultanées des ordres par les joueurs, puis résolution par le moteur et restitution.
- Tous les bâtiments et projectiles évoluent à chaque impulsion.
- Un projectile lancé se déplace pour la première fois à l'impulsion suivante.
- Conserver un fonctionnement simple, sans frise temporelle.
- Les bâtiments doivent parcourir au moins un hexagone par impulsion.

## Hypothèses de travail

| Paramètre | Valeur |
| --- | --- |
| Carte | 40 × 40 hexagones |
| Échelle | 3 km par hexagone |
| Durée d'une impulsion | 12 minutes |
| Vitesse lente | 1 hexagone par impulsion |
| Vitesse moyenne | 2 hexagones par impulsion |
| Vitesse maximale | 3 hexagones par impulsion |

Ces valeurs sont provisoires et doivent être confrontées aux portées, à la détection et aux engagements. Le mouvement des projectiles reste à préciser.

## Prochaine discussion

**Sujet 4 — Ordres** : définir les ordres ponctuels et persistants, leur combinaison, leur remplacement et leur interruption.
