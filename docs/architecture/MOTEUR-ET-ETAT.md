# Moteur, état et observations — TACTIDE v1.0 
> [!NOTE]
> Ce document est principalement destiné aux agents de développement IA intervenant sur TACTIDE.
> Sa formulation volontairement directive vise à encadrer leurs interventions et à préserver la cohérence du projet.

## Source de vérité métier

`GameState` représente l'état réel complet de la partie, organisé par domaines : carte, unités, contacts, projectiles, phase/cycle et mission. La structure détaillée est définie progressivement selon les spécifications fonctionnelles.

`useGameStore` conserve ce `GameState` et transmet les commandes au moteur. Les stores Zustand spécialisés peuvent gérer le zoom, l'identifiant de l'unité sélectionnée, les préférences ou un formulaire de préparation.

**Ne pas dupliquer les données métier** : un store de sélection garde `selectedUnitId`, pas une seconde copie des PV ou de la position de l'unité. Un domaine de `GameState` ne nécessite pas automatiquement son propre store.

## Contrat des commandes — AT-01 et AT-04

```ts
function executeCommand(
  state: GameState,
  command: GameCommand,
  config: GameConfig
): CommandResult;
```

Les types précis sont dans `engine/core/game.types.ts`.

- Le moteur vérifie les préconditions et délègue la résolution aux modules métier concernés.
- Le résultat contient un nouvel état cohérent et les événements produits, ou une erreur métier explicite.
- Une commande rejetée ne modifie pas l'état ; les conséquences d'une commande valide suivent les règles GDD/SF.
- L'état d'entrée ne doit pas être muté à l'insu de l'appelant.
- Les transitions automatiques et leur ordre sont déterminés **par les spécifications**, sans recopier leurs règles dans l'architecture.
- Zustand publie le résultat puis demande sa sauvegarde ; le moteur n'accède pas aux stores.

## Brouillard de guerre et IA

Le moteur produit depuis `GameState` des projections autorisées :
- `FriendObservation` pour l'interface tactique du camp ami ;
- `HostileObservation` pour les décisions de l'IA.

**Implémenté** (`engine/detection/observation.service.ts`) : `observeFriend(mission)` et `observeHostile(mission)` ne gardent que les unités connues du camp, avec les contacts propres à chaque camp (`friendContacts`, `hostileContacts`, AB-35) : ce que l'IA détecte n'apparaît jamais dans la projection du joueur, ni dans les événements. Aucune unité hostile n'est connue du joueur, même identifiée par un balayage : elle n'existe pour lui que sous forme de contact (AB-30). `observeFriend()` projette les contacts en **liste blanche** : `ObservedContact` ne porte jamais la cible interne `source` (identifiant du navire réel, AB-26), et marque `stale` (« ancien ») un contact identifié antérieur au cycle courant (AB-27). Le balayage (`engine/detection/sweep.service.ts`, commande `SWEEP`) est résolue à l'action avec `restoreRng(rngState)` ; `FriendObservation.constraints` permet à l'interface d'obtenir la portée effective sans lire l'état réel. Sont déjà branchés sur la projection ami : l'affichage de la carte, les destinations accessibles, le trajet prévu et les motifs de refus d'un déplacement.

**Déplacement et obstacle non détecté (SF-02 §7).** Le trajet est calculé sur la projection ami (un occupant caché n'y figure pas, donc ni refus « occupée », ni détour). La commande confirmée est ensuite jouée sur l'état réel : l'unité s'arrête au dernier hexagone libre, le déplacement est consommé, et l'événement `UNIT_MOVED` porte `interrupted: true`, présenté par le journal comme « Déplacement interrompu » sans identifier l'obstacle. Le drapeau est optionnel : une sauvegarde existante reste valide, `schemaVersion` n'est donc pas modifié.

L'interface, les contacts et les événements affichés ne doivent pas révéler d'informations masquées. L'IA prend ses décisions à partir de `HostileObservation`, sans accéder directement aux positions réelles non détectées. Les critères de décision non arbitrés restent ouverts dans le registre fonctionnel.

**Identifiants (AB-63, implémenté).** `engine/core/entity-id.service.ts` attribue des identifiants stables : unités `F001` / `H001` au lancement (le porte-avions prend un numéro `F`), puis, en cours de mission, missiles, torpilles et leurres via `MissionState.idCounters` (compteurs par camp et par type, jamais réattribués). Ces identifiants sont **internes** au moteur : l'état réel les porte tous, mais un identifiant hostile n'atteint le joueur que par l'identification (`Identification.unitId`, événement `SWEEP_PERFORMED`) ; `observeFriend()` n'en expose aucun. `launchNumber` reste l'ordre global de résolution des projectiles (AB-48). L'ordre de départage de l'IA et du combat (`compareByClassThenId`) reste celui de l'ancien identifiant `camp-classe-numéro`.

> [!NOTE]
**Trace de résolution (AB-62, implémenté).** Chaque `CommandResult` ok peut porter `frames: Frame[]`, avec `Frame { upTo, state }` : « après les `upTo` premiers événements du résultat, l'état est `state` ». Le moteur enregistre une trame à chaque jointure de sa résolution (après chaque projectile résolu, entre l'action, la réaction de l'IA, la fin de cycle…), au moyen de `chain()` et `closeFrames()` (`engine/core/frames.service.ts`). Invariants testés : `upTo` est croissant **au sens large** et ≤ `events.length` ; plusieurs trames peuvent partager le même `upTo` (changement d'état sans événement entre deux) et sont toutes conservées ; la dernière trame est toujours `{ upTo: events.length, state: result.state }` (même référence) ; un point de jointure manquant donne des trames plus grossières, jamais fausses. Les trames sont une **sortie** : jamais persistées (schéma inchangé, v17), jamais relues par le moteur, absentes d'une mission terminée. L'état des trames intermédiaires est l'état **réel** : seule la couche de présentation (`features/animation`) le filtre par `observeFriend()` avant tout affichage (A7). `rngState` d'une trame intermédiaire n'est pas significatif ; seule la dernière fait foi. Mécanisme de restitution : voir [FL-14](../diagrams/flows/FL-14-animated-playback.md).

**Limite du frontend autonome :** les outils de développement du navigateur peuvent exposer les données locales complètes. Ce filtrage garantit le comportement attendu du jeu, pas une protection contre l'inspection volontaire.

## Configuration et hasard

Les valeurs réglables sont centralisées dans `GameConfig` ou des catalogues dédiés, sans nombres métier dispersés dans l'UI. Le hasard est isolé pour permettre des tests contrôlés ; la sauvegarde conserve les données nécessaires à la reprise. Aucun système de rejeu intégral n'est requis.

**État du hasard.** `createRng(seed)` renvoie une fonction fermée sur son propre état : aucun état global, deux générateurs de même graine donnent la même suite. Le lancement tire la carte et les ennemis avec la graine reçue par la commande ; l'état du générateur est ensuite conservé dans `MissionState.rngState` (AB-24) et repris par `restoreRng(mission.rngState)` à chaque tirage en cours de partie (veille, balayage, combat, IA), puis rendu à l'état. La graine n'est jamais sauvegardée : une mission restaurée poursuit la même suite de tirages (`rng.service.test.ts`). Format de sauvegarde et règle de versionnement : [PERSISTANCE.md](PERSISTANCE.md).
