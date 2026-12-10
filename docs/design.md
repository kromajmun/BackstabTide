# Backstab Tide — Document de design

> Fan game perso, non commercial. Roguelite auto-battler dans l'univers de One Piece.
>
> Ce document décrit **le jeu tel qu'il est aujourd'hui**. On le réécrit en place quand une règle change : pas de dates, pas de « supprimé le… ».
> - Idées pas encore dans le jeu : [pistes.md](pistes.md).
> - Décisions datées et mesures d'équilibrage : [journal.md](journal.md).
> - Valeurs chiffrées : elles vivent dans le code (fichiers cités). Ce document donne l'intention.
> - ⚠️ *à valider* : règle en place dans le jeu, mais choisie par Claude et jamais validée explicitement. Retirer la marque une fois validée.

---

## 1. Pitch

Tu crées ton capitaine, tu prends la mer et tu voyages d'île en île. À chaque île, tu recrutes, tu choisis un boon, puis ton équipage affronte automatiquement l'ennemi local. Les synergies, les forces et les faiblesses décident de l'issue.

Entre deux îles, certains membres peuvent te lâcher, voire te trahir. Plus ton équipage est puissant et hétéroclite, plus il est instable.

**Piliers du design**
1. **Chaque run est différente** : pas une seule « bonne » compo verticale.
2. **La traîtrise ajoute du fun et de la diversité**, elle ne tue pas une run (sauf si toute la run reposait sur le perso qui part).
3. **Tout est lisible** : le joueur voit les risques et comprend pourquoi il gagne ou perd.

---

## 2. Boucle de jeu

```
Choix du mode (normal ou Flotte), puis création du capitaine
  └─> recrutement de départ (1 compagnon parmi 3) ; mode Flotte : aucun, le starter arrive seul
  └─> pour chaque île (route linéaire) :
        1. Arrivée (un éventuel traître attend aux côtés du boss)
        2. 1 ou 2 combats de mobs « faciles »
        3. Boon → choix parmi 3 (ou passer ⚠️ à valider)
           mode Flotte, Shells Town seulement : recrutement → choix parmi 3 (obligatoire)
        4. Combat contre l'équipage boss de l'île
           └─ défaite → voir §7
        5. Jet de traîtrise (au plus 1 départ) ; un traître rejoint le boss de l'île suivante
        6. Vaincu : un perso nommé de l'équipe du boss propose de te rejoindre
           (mode Flotte : invitation, voir §13)
        7. Recrutement → choix parmi 3 persos (obligatoire)
        8. Île suivante
```

Après le boss de la dernière île, la run est gagnée (pas de jet).

---

## 3. Capitaine

Mode normal. En mode Flotte, le capitaine reste en retrait (voir §13).

- **Ne peut jamais trahir.** C'est le seul point fixe de l'équipage.
- **Compte dans les synergies** : ses traits orientent le draft.
- **Peut aller en réserve**, mais l'équipage le prend mal : modificateur de traîtrise pour chaque membre tant qu'il y reste. En réserve, ses traits ne comptent plus pour les synergies.

### Création

Le joueur choisit un nom, puis une option sur chaque axe (`src/data/captain.ts`) :

| Axe | Rôle | Options |
|---|---|---|
| **Style** | Trait de style, profil de stats et capacité signature | Épéiste (Tranchant), Bagarreur (Riposte), Tireur (Aveuglement), Support (Galvanise) |
| **Origine** | Trait de faction + effet sur la loyauté ou le combat | Pirate (pirates −, marines +), Marine déserteur (l'inverse), Révolutionnaire (− pour tout l'équipage), Chasseur de primes (+ ATK contre les boss). Effets ⚠️ *à valider* |
| **Fruit** | Optionnel, avec un compromis | Aucun (+ PV, + ATK, pas de faiblesse), Logia, Paramecia (+ ATK), Zoan. Bonus ⚠️ *à valider* |

---

## 4. Équipage

- **Places sur le terrain fixées par île** (capitaine compris), pour suivre la taille de l'équipe ennemie (`fieldSlots` dans `src/data/islands.ts`). Mode Flotte : une place de moins, et le capitaine n'en prend pas.
- **Réserve** : 1 place au départ, +1 par boon « Cabine supplémentaire ». Taille max de l'équipage = places de l'île + réserve.
- Les réservistes **ne combattent pas** et **ne comptent pas pour les synergies**, mais ils comptent pour la traîtrise (leur jet, et leurs effets sur le risque des autres).
- Échanges terrain ↔ réserve librement avant chaque combat (glisser-déposer), capitaine compris. Le terrain ne reste jamais vide.
- Une recrue va sur le terrain s'il reste une place, sinon en réserve.
- Équipage plein → on choisit qui remplacer. Le perso remplacé part sans rancune et peut revenir.

---

## 5. Personnages

### Stats

| Stat | Rôle |
|---|---|
| **PV** | Points de vie |
| **ATK** | Dégâts infligés |
| **DEF** | Réduction des dégâts subis |
| **VIT** | Ordre d'action dans le tour |
| **Portée** | Distance d'attaque en cases (1 = corps à corps, 2 = allonge, 3–4 = distance) |
| **Traîtrise de base** | 1–100, faible pour la plupart (5–15) |

### Traits (2 à 3 par perso)

| Famille | Rôle | Exemples |
|---|---|---|
| **Affiliation** | Lore, loyauté, bonus de groupe | Mugiwara, Baroque Works, Shichibukai, Barbe Blanche |
| **Faction** | Interaction avec les îles et les ennemis | Pirate, Marine, Révolutionnaire, Gouvernement |
| **Style** | Mécanique de combat | Épéiste, Bagarreur, Tireur, Support, Logia, Paramecia, Zoan, Haki |

Exemple de croisement : **Robin** = Mugiwara + Baroque Works + Paramecia.

### Synergies

- Chaque trait a des paliers (ex. 2 / 4 / 6 persos), dans `src/data/traits.ts`. On compte les persos différents. Le capitaine compte. Les deux camps ont leurs synergies.
- Objectif : **2 ou 3 synergies moyennes valent autant qu'une synergie max**.
- **Traits verticaux** : le plus haut palier de certains traits donne une capacité à ses porteurs (ex. Mugiwara 5 → Increvable, Marines 6 → Rempart). Principe validé ; traits et capacités choisis ⚠️ *à valider*.

### Capacités signature

- Chaque recrue a **une** capacité, prise dans un vocabulaire commun (`src/engine/abilities.ts`, textes dans `src/data/abilities.ts`). Une seule valeur à régler par capacité. Principe validé ; les 14 capacités et leur attribution à chaque perso ⚠️ *à valider*.
- Les boss ont aussi leur signature, les sbires n'en ont pas (⚠️ *à valider*). Le capitaine a celle de son style.
- Galvanise et Rempart sont des auras de début de combat sur les alliés collés : le placement compte. ⚠️ *à valider*

### Roster

- Persos d'East Blue, liés aux îles de la route.
- Recrues rares de Grand Line (Ace, Robin, Crocodile, Law…), seulement dans les offres aléatoires. Stats un cran au-dessus. Les méchants ont une traîtrise de base haute. Principe validé ; ces modalités ⚠️ *à valider*.
- **Starters** (mode Flotte) : 3 par origine, au budget d'East Blue (pas plus fort que Zoro ou Nami). Révolutionnaires (Hack, Belo Betty, Lindbergh) et chasseurs (Johnny, Yosaku) ont été créés pour ça ; ils sont aussi recrutables normalement.

---

## 6. Combat

Auto-battler **avec placement et déplacement**. Pas d'animation de marche : les persos glissent d'une case à l'autre en 0,2 s (§15). Tour par tour automatique avec un journal de combat lisible.

### Plateau

Un **plateau unique de 6 rangées × 5 colonnes**. Chaque camp place ses persos dans ses 3 rangées. Le placement adverse est **visible avant le combat**. Le placement du joueur est mémorisé d'un combat à l'autre.

- **Cases carrées.** Les diagonales comptent pour 1 : les 8 cases autour d'un perso sont à distance 1.
- **Une case = un perso.** Les cases occupées bloquent le passage.
- **Adjacence** : certains effets dépendent des voisins (auras, soins).

### Action d'un combattant

À son tour, un combattant :
1. **choisit une cible** s'il n'en a pas (ou si elle est tombée) ;
2. si la cible est **à portée** → il attaque ;
3. sinon → il **avance d'une case** vers elle, par le chemin le plus court qui évite les cases occupées ;
4. si aucun chemin n'existe : s'il a un autre ennemi à portée, il le prend pour cible ; sinon il attend. ⚠️ *à valider*

Il garde sa cible jusqu'à ce qu'elle tombe.

### Ciblage

Parmi les ennemis vivants, dans cet ordre :
1. **le moins de pas** pour l'avoir à portée, en contournant les cases occupées. Une cible qu'on contre (Haki contre Logia) compte un pas de moins ; une cible qui nous contre compte un pas de plus ;
2. celle qu'on contre le mieux (le granite marin ne départage qu'ici) ;
3. la plus proche à vol d'oiseau ;
4. le moins de PV ;
5. la plus à gauche (règle fixe, pas de hasard).

Valable pour les deux camps.

### Déroulé
1. Les synergies et les boons actifs sont appliqués.
2. Chaque tour, les combattants vivants agissent par **VIT** décroissante (égalité : règle fixe).
3. Le combat s'arrête quand un camp n'a plus personne debout. Limite de tours → défaite du joueur (⚠️ *à valider*).

### Dégâts

```
dégâts = ATK × multiplicateurs × 100 / (100 + DEF)
```

Formule ⚠️ *à valider* (proposée au départ, jamais tranchée).

Les multiplicateurs portent les forces et faiblesses (§8). Le RNG est **seedé**, pour rejouer et déboguer un combat.

### Rôle des styles

| Style | Mécanique |
|---|---|
| **Épéiste** | Ignore une partie de la DEF |
| **Bagarreur** | PV et DEF élevés, encaisse |
| **Tireur** | VIT élevée, frappe en premier, de loin |
| **Support** | Réduit la traîtrise des alliés ; une action sur deux, soigne l'allié le plus blessé à portée |
| **Logia** | Intangible : subit moins de dégâts des attaquants **sans Haki** |
| **Paramecia** | Effets variés selon le perso (capacité signature) |
| **Zoan** | Se transforme une fois sous 50 % PV (+ ATK, + DEF, + PV) |
| **Haki** | Ignore l'intangibilité Logia, petit bonus de dégâts |

Mécaniques d'Épéiste, Bagarreur, Tireur et Haki : proposées au départ, jamais tranchées ⚠️ *à valider*.

---

## 7. Défaite

Une défaite ne doit pas tuer la run de façon frustrante.

- On peut **retenter** le combat en changeant son placement. Le combat garde la même seed à chaque essai : retenter sans rien changer redonne le même résultat, c'est le placement qui fait la différence, pas la chance.
- **Le moral baisse** à chaque défaite : + traîtrise pour tout l'équipage jusqu'au prochain jet.
- **Malus de score** pour chaque défaite.
- **Abandon** : bouton « 🏳️ Abandonner » avant un combat et après une défaite ; la run s'arrête sur son bilan.

---

## 8. Forces et faiblesses

- **Haki > Logia** : seul le Haki touche pleinement un Logia.
- **Granite marin** (trait Marine) : bonus de dégâts contre les utilisateurs de fruit.
- **Eau** (modificateur d'île) : utilisateurs de fruit affaiblis, hommes-poissons renforcés.
- **Contres spécifiques** issus du lore, en nombre limité et visibles sur la fiche (ex. Baggy contre les Épéistes).

---

## 9. Îles

Route linéaire East Blue (`src/data/islands.ts`). Liste des 6 îles et Smoker en boss final ⚠️ *à valider* :

1. Shells Town (Morgan)
2. Orange Town (Baggy)
3. Village de Sirop (Kuro)
4. Baratie (Don Krieg)
5. Arlong Park (Arlong) — près de l'eau
6. Loguetown (Smoker, Logia) — boss final

Chaque île a ses combats de mobs, son équipage boss et ses places de terrain. Certaines ont un modificateur (ex. Arlong Park : l'eau, ⚠️ *à valider* ; Loguetown : un Logia qui pousse à prendre du Haki ou un Marine).

---

## 10. Recrutement

- 3 propositions par île.
- Mélange de persos **canon** (liés à l'arc de l'île) et **aléatoires** (raretés, hors arc).
- **Vaincu** : après chaque boss, un perso nommé de l'équipe battue (boss compris, sbires exclus) propose de rejoindre l'équipage. Événement à part, avant les 3 cartes.
- On ne peut pas passer un recrutement (ni le vaincu, ni l'invitation) : il faut prendre une recrue. Équipage plein (mode normal) : elle remplace un membre.
- Ne sont plus proposés : les persos à bord, partis (départ ou trahison) ou morts (mode Flotte). Le boon Vivre Card rend de nouveau recrutables les persos partis, jamais les morts.

---

## 11. Traîtrise

Valeurs dans `RISK_TUNING` (`src/game/treachery.ts`).

### Intention de trahir

Chaque perso a **une intention de trahir** (0–100), durable et propre à lui :
- elle part de sa **traîtrise de base** ;
- **soudure** : baisse à chaque victoire **contre un boss** s'il était sur le terrain ;
- **bouderie** : monte à chaque victoire, **mobs compris**, s'il était en réserve. Les combats de mobs servent donc aussi à faire jouer les réservistes.

Un rival du début peut ainsi devenir loyal avec le temps, comme dans le manga.

### Risque de départ (affiché en permanence)

```
risque de départ = intention de trahir
       + ennemis jurés dans l'équipage        (fort)
       + tension de faction (Marine ↔ Pirate)  (petit)
       − même affiliation que d'autres membres (plafonné)
       − Supports présents
       ± origine du capitaine
       + capitaine en réserve
       ± boons (ex. Sake)
       + moral en berne (défaites, jusqu'au prochain jet)
```

Ces modificateurs ne valent que tant que leur cause est à bord. Réservistes compris : si Arlong quitte l'équipage, le malus de Nami disparaît. Intention et risque sont bornés entre 0 et 100, sans plancher : un risque à 0 % ne part jamais.

Affichage : deux chiffres par perso, **🚪 risque de départ** et **🗡️ risque de trahison** (la part d'échecs critiques). Un traître est marqué « Traître » dans l'équipe ennemie.

### Jet après la victoire contre le boss

Il a lieu avant le vaincu et le recrutement : une recrue joue toujours une île entière avant son premier jet, et un départ peut être remplacé tout de suite.

1. Chaque membre (sauf le capitaine) fait un jet 1–100. Il échoue s'il est ≤ au risque.
2. **Au plus un départ par île** : si plusieurs échouent, seul le pire jet compte.
3. Issue :
   - **Départ** : le perso quitte l'équipage.
   - **Échec critique** (jet ≤ risque / 10, au moins 1 % : un jet de 1 est toujours critique) : il **rejoint le boss de l'île suivante** et doit y être combattu. S'il fait déjà partie de cet équipage, il disparaît simplement (⚠️ *à valider*).
4. Un perso parti (départ ou trahison) ne revient plus pendant la run, sauf avec le boon Vivre Card.

---

## 12. Boons

Choix parmi 3 après les mobs, on peut passer (⚠️ *à valider*) (`src/data/boons.ts`). Liste des boons ⚠️ *à valider* (contenu jamais discuté en détail). Deux types :
- **Permanents** : stats, renfort d'une synergie (Emblème), Haki, baisse de traîtrise (Sake), place de réserve (Cabine)…
- **Temporaires** : un effet pour l'île en cours (ex. « Équipe soudée » : aucun départ au prochain jet).

---

## 13. Mode Flotte (prototype)

Mode à part, choisi en tout premier, avant la création du capitaine. Le mode normal n'est pas touché.

### Capitaine en retrait

- Le capitaine **ne combat pas** : il n'est pas sur le plateau, n'occupe aucune place, ne peut ni mourir ni trahir. Il agit par son **origine** et son **rêve**. Ni style, ni fruit, ni signature, ni « capitaine en réserve ».
- **Places** : chaque île a une place de terrain de moins qu'en mode normal.
- **Création** : nom → origine → rêve → starter (1 parmi les 3 persos de l'origine, `src/data/captain.ts`). Pas de recrutement de départ : le starter arrive seul à Shells Town, et un recrutement (choix parmi 3, obligatoire) a lieu entre le boon et le boss de cette île.
- **Origine** : ses bonus habituels (§3), plus **+1 au compteur** de son trait de faction pour les synergies (comme l'Emblème).
- **Rembobinage** : pouvoir fixe du capitaine (« 🌀 Rembobiner »). Une défaite se retente, personne n'y meurt (coût habituel d'une défaite). Une victoire aussi peut se rembobiner, sans coût : le combat n'a pas eu lieu (ni mort, ni points, ni bilan), on change son placement et on le rejoue.
- Le boon Éveil du Haki n'est pas proposé (il n'y a pas de capitaine à éveiller).

### Rêve

Chaque rêve améliore **un seul système**, sans contrepartie (`CAPTAIN_DREAMS` et `DREAM_TUNING`).

| Rêve | Effet |
|---|---|
| 🤝 **Nakama** | La flotte ne boude plus. Deuil doublé. |
| 💪 **Devenir le plus fort** | +5 % ATK pour tout l'équipage par boss vaincu, cumulé (0 % à Shells Town, +25 % à Loguetown). |
| 🧭 **Liberté** | +1 choix de recrue et +1 choix de boon. |
| ⚖️ **Justice** | Aucune trahison : un échec critique devient un simple départ. |

### Règles de la flotte

- **Mort** : tout allié K.O. dans un combat **gagné** (mobs ou boss) meurt et n'est plus jamais proposé. Aucune mort sur une défaite (on la retente).
- **Flotte** : la réserve devient la « ⚓ Flotte », illimitée, échangeable avant chaque combat. Ses membres ne font pas de jet et ne changent pas le risque des autres, mais ils boudent. Une recrue va sur le terrain s'il reste une place, sinon dans la flotte (pas de remplacement). Le boon Cabine supplémentaire n'est pas proposé.
- **Deuil** : par mort, l'intention de chaque survivant baisse ; celle des ennemis jurés du mort monte. Les membres de la flotte ne sont pas touchés.
- **Invitation** (remplace le vaincu) : après le boss, on voit tous les persos nommés recrutables qu'on vient d'affronter. Un seul rejoint l'équipage (terrain ou flotte), avec l'aperçu des synergies. Les autres gardent une **rancune** pour la run, ajoutée à leur intention s'ils sont recrutés plus tard.

Pistes en cours sur ce mode : voir [pistes.md](pistes.md).

---

## 14. Score

Points par victoire contre les mobs et les boss, malus par défaite (`SCORE` dans `src/game/run.ts`).

---

## 15. Interface

Un écran unique : le plateau au centre (léger effet de perspective, décor coloré par île), la route des îles en haut, les synergies et l'équipage à gauche, l'adversaire ou le journal à droite, un panneau contextuel en bas (recrues, boons, bouton Combattre, contrôles du combat). Placement au glisser-déposer. Fiche perso au survol.

- **Règle d'or** : un survol ne change jamais la taille d'un élément. Ce qui apparaît au survol va dans une infobulle flottante ou une zone de taille fixe.
- **Aperçu d'échange** : un perso tenu (sélectionné ou glissé) qui survole un perso de l'autre côté (terrain ↔ réserve ou flotte) affiche, dans un encart flottant sur les synergies, les paliers gagnés ou perdus par l'échange.
- **Aperçu de recrue** : au survol d'une recrue (ou de qui elle remplacerait), paliers de synergie gagnés ou perdus et risque de départ de chaque membre, avant → après.
- **Plateau** : survoler ou sélectionner un perso allume sa portée (bleu pour toi, rouge pour l'ennemi) et les cases qui reçoivent ses auras (contour doré). Chaque jeton montre ses capacités en haut à gauche et ses états (🔥 🌫️ 💫 😤) en haut à droite.
- **Combat** : glissement de 0,2 s entre les cases, chiffres de dégâts flottants, trait de l'attaquant vers sa cible (violet pour une capacité, vert pointillé pour un soin), bandeau au déclenchement d'une capacité, résultat en grand à la fin.
- **Game feel** : palier d'impact 1–4 selon la part des PV max retirés (K.O. = 4). Il règle la taille du chiffre, la secousse du perso et, à 3–4, du plateau. Sons synthétisés (WebAudio), bouton 🔊/🔇. En vitesse rapide, seuls les gros coups sonnent. Mouvement coupé si le système demande moins d'animations.
- **Rapport de force** : barre des PV restants des deux camps au-dessus du plateau, toujours affichée pour que le plateau ne saute pas.
- **Journal** : déplacements consécutifs regroupés ; survoler une ligne met en valeur les persos concernés.
- **Équipage** : un panneau unique (portrait, signature, risques, réserve). Le suivi des synergies montre les portraits et la capacité du palier vertical.
- **Bilan de run** : MVP, Mur, Médecin, Bourreau, plus gros coup, tableau par perso, départs et morts. Dans l'écran de fin et via « 📊 Bilan » à tout moment.
- **Illustrations** : portraits d'oparchive.com, repli sur l'emoji. Capitaine et sbires gardent leur emoji.
- **Raccourcis** : Espace lecture/pause, ← → étape par étape, Maj ou ⏩ maintenu pour accélérer, Entrée pour l'action principale.

---

## 16. Technique

- **Web app** : React, TypeScript, Vite, Vitest. Aucun serveur.
- **Contenu en TypeScript** dans `src/data/` (persos, traits, capacités, boons, îles) : facile à modifier pour équilibrer.
- **Moteur séparé de l'UI** (`src/engine/`, `src/game/`) : logique pure, testable, RNG seedé.
- **Sauvegarde** : localStorage.
- **Prototype** du combat en temps réel : `#banc` dans l'adresse (voir [pistes.md](pistes.md)).
