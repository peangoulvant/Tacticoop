# 4. Le déroulement d'un cycle

L'enchaînement d'un cycle de jeu, avec la place de l'IA ennemie.  
Code : `missions/cycle.service.ts`, `missions/outcome.service.ts`, `core/mission-commands.service.ts`, `core/unit-commands.service.ts` (progression après chaque action).  

```mermaid
---
config:
  layout: elk
  theme: default
  look: classic
---
flowchart LR
 subgraph cloture["`**Clôture du cycle**`"]
    direction TB
        c1["`**Les unités ennemies restantes jouent**<br>*IA*`"]
        c2["`**Le porte-avions navigue**`"]
        c3["`**Veille des deux camps**<br>*nouveaux contacts*`"]
        c3b["`**Coques hors service**<br>*perte de PV, des deux camps*`"]
        c3c["`**Les projectiles en vol progressent**<br>*leurres, interceptions, impacts, destructions, des deux camps*`"]
        c3d["`**Les leurres expirés sont retirés**<br>*3 cycles d'existence, sans entrée au journal*`"]
        c4{"`**Résultat ?**<br>*la défaite prévaut*`"}
  end
    debut(["`**Début du cycle**`"]) --> act["`**Le joueur active une unité alliée**<br>*jusqu'à trois actions : déplacement, balayage, tir, réparation ou leurre*`"]
    act --> proj["`**Chaque action exécutée fait progresser les projectiles**<br>*leurres, interceptions, impacts, destructions*`"]
    proj --> fin["`**Fin de son activation**<br>*ou achevée d'office si l'unité est détruite*`"]
    fin --> avant{"`**Mission terminée ?**<br>*contrôle avant la réaction*`"}
    avant -- oui --> victoire
    avant -- non --> reac["`**Une unité ennemie réagit**<br>*IA : chacune de ses actions fait aussi progresser*`"]
    reac --> fini{"`**Mission terminée ?**<br>*défaite ou victoire*`"}
    fini -- oui --> victoire
    fini -- non --> reste{"`**Il reste des unités alliées à activer ?**`"}
    reste -- oui --> act
    reste -- non, ou fin anticipée (mission lutte navale) --> cloture
    reste -- non, ou fin anticipée --> ordre@{ label: "**Escorte : dernière occasion d'ordre**<br>*navigation du porte-avions*" }
    ordre --> cloture
    c1 --> c2
    c2 --> c3
    c3 --> c3b
    c3b --> c3c
    c3c --> c3d
    c3d --> c4
    c4 -- victoire ou défaite --> victoire(["`**Fin de la mission**`"])
    c4 -- la mission continue --> suivant["`**Cycle suivant**<br>*les unités redeviennent disponibles ; le porte-avions se répare*`"]
    suivant --> retour(["`**Retour au début du cycle**`"])

    ordre@{ shape: rect}
```
