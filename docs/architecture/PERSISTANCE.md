# Persistance locale — TACTIDE v1.0 
> [!NOTE]
> Ce document est principalement destiné aux agents de développement IA intervenant sur TACTIDE.
> Sa formulation volontairement directive vise à encadrer leurs interventions et à préserver la cohérence du projet.

## Décision AT-02

Utiliser **IndexedDB** pour la sauvegarde automatique de la partie en cours. La v1.0 reste autonome, sans serveur ni MongoDB.  
L'export et l'import manuels de fichiers JSON ne sont pas prévus.

## Responsabilités

- Sauvegarder un `GameState` cohérent après une séquence métier complète ; ne pas enregistrer d'état intermédiaire incomplet.
- Restaurer la partie depuis IndexedDB.
- Sérialiser dans un format versionné (par exemple `schemaVersion`) et vérifier les données avant chargement.
- Signaler les données incompatibles, invalides ou les échecs de lecture/écriture. Ne pas afficher une sauvegarde comme réussie avant confirmation.
- Garder les appels IndexedDB hors de `engine/` ; le moteur ne connaît que les données métier.

## Conservation et limites

Le rafraîchissement de page et une mise à jour ordinaire du navigateur ne suppriment généralement pas IndexedDB. En revanche, la suppression des données du site, une réinitialisation du profil, la navigation privée ou une éviction du stockage peuvent entraîner une perte.

Aucune copie indépendante du navigateur n'est proposée en v1.0 (pas d'export manuel). Aucune synchronisation distante ni gestion multi-utilisateur simultanée n'est prévue en v1.0.

## Comportement v1.0 (arbitrage G-01.7, partie « sauvegardes »)

Décidé avec le propriétaire en novembre 2026 (AB-08) ; les interprétations non tranchées par les spécifications ont été validées avec lui.

- **Un seul emplacement** : la « partie en cours », écrasée après chaque séquence complète. Seule une **mission en cours** est sauvegardée, jamais la préparation. Une mission gagnée est sauvegardée aussi ; la sauvegarde est effacée au retour à la préparation (« Nouvelle partie » ou abandon).
- **Reprise au démarrage** : si une partie existe, l'écran de préparation propose « Reprendre la partie en cours » ou « Nouvelle partie ». Rien n'est restauré sans accord. Lancer une nouvelle mission écrase la sauvegarde sans avertissement.
- **Contenu** : l'état de la partie et le journal de bord. La sélection et les brouillons d'action relèvent de l'interface et ne sont jamais sauvegardés.
- **Version incompatible ou données invalides** : aucune migration en v1.0 , et rien n'est jamais chargé à moitié. Une **sauvegarde automatique** illisible ou incompatible au démarrage est traitée comme **absente** : aucun message, aucun bouton de suppression, et elle n'est **pas effacée** (décision du propriétaire, pour éviter une complexité inutile). Elle est écrasée au lancement de la mission suivante.
- **Échec de stockage** (IndexedDB indisponible, quota, navigation privée) : avertissement non bloquant dans la barre du haut, jusqu'à la prochaine écriture réussie ; la partie continue. « Sauvegardée à HH:MM » n'est affiché qu'après confirmation de l'écriture. Aucun repli en mémoire.
- Une commande refusée par le moteur ne modifie pas l'état et ne déclenche aucune écriture.
- **« Nouvelle partie » sur le bandeau de reprise** masque le bandeau mais garde la sauvegarde jusqu'au lancement suivant (rechargée, elle est de nouveau proposée). Le bandeau indique mission, cycle, date et heure locales, et n'apparaît qu'une fois la lecture terminée.

## Format et module `src/persistence/`

Contenu stocké dans IndexedDB, sérialisé en JSON : `{ schemaVersion, savedAt, state, events }` (version courante : `SAVE_SCHEMA_VERSION`), avec `state` une `MissionState` et `events` le journal. L'état du générateur pseudo-aléatoire est conservé dans `MissionState.rngState`, permettant de poursuivre la même séquence de tirages après restauration. Voir [MOTEUR-ET-ETAT.md](MOTEUR-ET-ETAT.md).

La validation est écrite à la main et refuse la sauvegarde au premier problème : JSON illisible, version inconnue, valeurs inconnues (terrains, classes de bâtiment, états d'activation, types d'événement, ordres du porte-avions), tableau de terrains de taille inattendue, cases hors carte, identifiants ou cases en double, porte-avions absent en escorte (sauf défaite `carrier_destroyed` avec sa perte consignée) ou présent hors escorte, navigation du porte-avions incohérente, activation en cours. Elle ne vérifie ni l'équilibrage (PV, stocks) ni la navigabilité des cases, qui dépendent de valeurs provisoires.

Le module sépare trois responsabilités, une par dossier ou fichier, derrière un seul point d'entrée (`index.ts`) :

| Responsabilité | Fichier | Rôle |
|---|---|---|
| Format et validation | `format/save-format.service.ts` | version, codes d'erreur, `serializeSave()`, `parseSave()` |
| | `format/save.validator.ts`, `format/unit.validator.ts`, `format/contact.validator.ts`, `format/projectile.validator.ts`, `format/decoy.validator.ts`, `format/event.validator.ts`, `format/guards.validator.ts` | contrôles de l'état, des unités, des contacts, des projectiles et pertes, des leurres et du journal, avec les gardes communes (internes au dossier) |
| Contrat de stockage | `storage/save-storage.types.ts` | interface `SaveStorage` (lire, écrire, effacer), sans implémentation |
| Stockage IndexedDB | `storage/indexed-db-storage.service.ts` | implémentation native, confirmée à la fin de la transaction ; la connexion est rouverte si le navigateur la ferme |

Le stockage ne connaît ni le format ni le moteur : il reçoit et rend du JSON. Il n'existe **aucun repli en mémoire** : si IndexedDB est indisponible, l'écriture échoue et le store avertit le joueur (AB-08), au lieu de faire passer pour réussie une sauvegarde perdue au rechargement.

Le module n'est utilisé que par le store (`features → store → persistence`) : une règle ESLint interdit à tout le reste (features, `app/`, `shared/`) de l'importer, et lui interdit d'importer le store, les features et l'app. Au sein du store, un module dédié à la sauvegarde s'abonne à l'état du jeu et parle à la persistance : `useGameStore` n'en dépend pas. 

## Branchement dans le store (C2)

Tout est dans `src/store/` ; `useGameStore` ne dépend pas de la persistance.

| Fichier | Rôle |
|---|---|
| `auto-save.service.ts` | `startAutoSave()` s'abonne à `useGameStore`. Écriture quand `state` change, que la mission est en cours et qu'**aucune activation n'est en cours** ; effacement au passage d'une mission à la préparation ; changements de `lastError` ou du seul journal ignorés. Les travaux passent par une file : un seul s'exécute, un seul attend, et le plus récent remplace celui qui attend. |
| `save.store.ts` | sauvegarde trouvée au démarrage (`found`), échec d'écriture (`writeFailed`), heure de la dernière écriture **confirmée** (`lastSavedAt`) |
| `start-persistence.service.ts` | appelée par `app/main.tsx` : branche la sauvegarde automatique, lit et valide la sauvegarde. Une proposition n'est publiée que si le joueur n'a pas lancé de mission pendant la lecture |
| `resume-saved-game.service.ts` | action « Reprendre » : `useGameStore.restore()` (simple mutation), puis sélection et brouillons réinitialisés |

Interface : `ResumeBanner` (écran de préparation) et `SaveStatus` (barre du haut). Les textes sont dans `shared/ui.label.ts` (`saveText`).

## Évolution du format : point de vigilance

- Les validateurs de `format/` sont **écrits à la main** : un champ ajouté à l'état du moteur n'y est pas contrôlé tant qu'on ne les met pas à jour (risque de dérive).
- Tout changement de la **forme de l'état** (`MissionState`, `Unit`, `GameEvent`…) impose de **monter `SAVE_SCHEMA_VERSION`** et d'**arbitrer le sort des anciennes sauvegardes** : migration, message ou suppression. Comme une sauvegarde automatique incompatible est traitée comme absente sans message, elle serait sinon perdue en silence au prochain lancement. Jusqu'ici, la décision a toujours été « traitée comme absente, sans migration » (AB-08).
- L'historique des versions (ce que chacune a ajouté) est dans le commentaire de `SAVE_SCHEMA_VERSION` (`format/save-format.service.ts`) et dans le [registre des décisions](../game-design/DECISIONS.md) ; il n'est pas recopié ici.
- La sauvegarde contient l'**état réel**, donc la cible interne des contacts (`source`) comme les unités hostiles ; elle n'est jamais exposée telle quelle à l'interface (qui passe par `observeFriend()`), et son journal n'en contient aucune trace (testé). L'état du générateur de hasard est conservé dans `MissionState.rngState` : voir « État du hasard » dans [MOTEUR-ET-ETAT.md](MOTEUR-ET-ETAT.md).

**Schéma v17 (AB-63, AB-65, AB-66).** Les identifiants stables (`F001`, `H001`, `MSL-*`, `TPL-*`, `L-*`) et leurs compteurs (`MissionState.idCounters`, par camp et par type) sont sauvegardés ; la destination des unités (`Unit.destination`, `destinationUpdatedCycle`) et les champs d'événements nécessaires aux incréments suivants sont anticipés pour ne monter la version qu'une fois. Les sauvegardes antérieures sont refusées (`UNSUPPORTED_VERSION`), traitées comme absentes, **sans migration**. Garantie de non-réutilisation : chaque compteur doit être strictement supérieur à tout numéro cité par l'état (projectiles, leurres, tests et tentatives d'interception) **et** par le journal (`SHOT_FIRED`, `DECOY_DEPLOYED`, `DECOY_DIVERTED`) : une entité disparue ne libère donc pas son numéro après un rechargement. Les validateurs exigent la forme canonique des identifiants (lettre du camp, préfixe de l'arme). Le **v16** rend obligatoire l'identifiant de l'unité (`unitId`, forme `F…`) des événements `CARRIER_ORDERED`, `CARRIER_MOVED` et `PROJECTILE_SIGNAL_LOST` ; un journal qui en manque est invalide. Le **v17** rend obligatoires la commande de Mobilité (`order`) et la destination visée (`destination`) de l'événement `UNIT_MOVED` ; `destination` n'est jamais renseignée pour l'IA ni le porte-avions. La vitesse d'animation n'est jamais persistée (AB-62), pas plus que les trames de résolution (`frames`, sortie du moteur) ni la restitution en cours : une animation interrompue n'est pas reprise et le schéma reste v17.

## Limite connue

Deux onglets ouverts sur la même partie s'écrasent : **le dernier qui écrit gagne**. Aucune détection en v1.0 (pas de multi-utilisateur, voir « Conservation et limites »).

## Hors périmètre v1.0 : export et import manuels de fichiers JSON

Décision du propriétaire (AB-10) : l'export et l'import manuels de fichiers JSON sont retirés de la v1.0 ; ils pourront être réévalués après la v1.0 s'ils présentent un intérêt réel. Ne sont **pas** concernés et restent indispensables : la sérialisation JSON interne stockée dans IndexedDB, sa validation stricte (`parseSave`), le versionnement du format (`schemaVersion`) et la reprise de la partie en cours. Le contrat `SaveStorage` n'est pas modifié. Si l'import revient un jour, il devra décider des messages de refus à présenter au joueur (une sauvegarde automatique invalide reste, elle, traitée comme absente sans message).
