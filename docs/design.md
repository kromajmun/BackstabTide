# Backstab Tide — Document de design

> Fan game perso, non commercial. Roguelite auto-battler dans l'univers de One Piece.
> Statut : brouillon v0.1. Les valeurs chiffrées sont des points de départ, à équilibrer en jouant.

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
Création du capitaine
  └─> recrutement de départ (1 compagnon parmi 3)
  └─> pour chaque île (route linéaire) :
        1. Arrivée (un éventuel traître attend aux côtés du boss)
        2. 1 ou 2 combats de mobs « faciles »
           (permettent de voir le comportement de l'équipage)
        3. Boon → choix parmi 3
        4. Combat contre l'équipage boss de l'île
           └─ défaite → voir §6bis
        4bis. Jet de traîtrise (au plus 1 départ) ; un traître rejoint le boss de l'île suivante
        5. Vaincu : un perso nommé de l'équipe du boss propose de te rejoindre (accepter ou refuser)
        6. Recrutement → choix parmi 3 persos (ou passer)
           └─ équipage plein → choisir qui remplacer
        7. Île suivante
```

---

## 3. Capitaine

- **Ne peut jamais trahir.** C'est le seul point fixe de l'équipage.
- **Peut aller en réserve**, mais l'équipage le prend mal : +3 d'intention de trahir pour chaque membre (modificateur actif), tant qu'il y reste. En réserve, ses traits ne comptent plus pour les synergies.
- **Il compte dans les synergies** : ses traits orientent le draft. Deux runs avec les mêmes recrues restent différentes si le capitaine change.

### Personnalisation

Le joueur choisit un nom, puis une option sur chaque axe :

| Axe | Rôle | Exemples |
|---|---|---|
| **Style** | Trait de style + profil de stats | Épéiste, Bagarreur, Tireur, Support |
| **Origine** | Trait de faction + effet sur le recrutement et la loyauté | Pirate, Marine déserteur, Révolutionnaire, Chasseur de primes |
| **Fruit** | Optionnel, avec un compromis | Aucun (stats bonus, pas de faiblesse à l'eau) ou un type Logia / Paramecia / Zoan |

Exemple : un capitaine « Marine déserteur » démarre avec le trait Marine. Les Marines le rejoignent plus facilement, mais les Pirates purs s'en méfient (+ traîtrise).

---

## 4. Équipage

- **Places sur le terrain fixées par île** (capitaine compris), pour suivre la taille de l'équipe ennemie : 3, 4, 4, 5, 5, 6 sur la route East Blue (`fieldSlots` dans `src/data/islands.ts`).
- **Réserve** : 1 place au départ, +1 par boon « Cabine supplémentaire ». Taille max de l'équipage = places de l'île + réserve.
- Les réservistes **ne combattent pas** et **ne comptent pas pour les synergies**, mais ils comptent pour la traîtrise (leur jet, et leurs effets sur le risque des autres : ennemis jurés, tensions, affiliations, Supports).
- Échanges terrain ↔ réserve librement pendant la préparation, avant chaque combat (glisser-déposer). Capitaine compris (voir §3). Le terrain ne reste jamais vide.
- Une recrue va sur le terrain s'il reste une place, sinon en réserve.
- Équipage plein → on choisit qui remplacer (le perso remplacé part sans rancune, il peut éventuellement revenir). La recrue prend sa place.
- Les membres sur le terrain sont **placés sur un plateau** avant chaque combat (voir §6).

---

## 5. Personnages

### Stats

| Stat | Rôle |
|---|---|
| **PV** | Points de vie |
| **ATK** | Dégâts infligés |
| **DEF** | Réduction des dégâts subis |
| **VIT** | Ordre d'action dans le tour |
| **Portée** | Distance d'attaque en cases (1 = corps à corps) |
| **Traîtrise de base** | 1–100, faible pour la plupart (5–15) |

### Traits (2 à 3 par perso)

Trois familles de traits, qui se croisent :

| Famille | Rôle | Exemples |
|---|---|---|
| **Affiliation** | Lore, loyauté, bonus de groupe | Mugiwara, Baroque Works, Shichibukai, Roger, Barbe Blanche, Rocks |
| **Faction** | Interaction avec les îles et les ennemis | Pirate, Marine, Révolutionnaire, Gouvernement |
| **Style** | Mécanique de combat | Épéiste, Bagarreur, Tireur, Support, Logia, Paramecia, Zoan, Haki |

Exemples de croisements :
- **Robin** : Mugiwara + Baroque Works + Paramecia
- **Crocodile** : Shichibukai + Baroque Works + Logia
- **Smoker** : Marine + Logia
- **Mihawk** : Shichibukai + Épéiste + Haki

### Paliers de synergie

Chaque trait a des paliers (ex. 2 / 4 / 6 persos). Le palier max est fort, mais les slots limités le rendent coûteux. On vise : **2 ou 3 synergies moyennes valent autant qu'une synergie max**.

---

## 6. Combat

Auto-battler **avec placement et déplacement**, à la TFT. Pas d'animation de déplacement : les persos sautent de case en case. Tour par tour automatique avec un journal de combat lisible.

### Plateau

Un **plateau unique de 6 rangées × 5 colonnes**. Chaque camp place ses persos dans ses 3 rangées. Le placement adverse est **visible avant le combat**, pour que le joueur puisse s'adapter.

```
  Ennemi   [rangée 1] .  .  .  .  .
           [rangée 2] .  .  .  .  .
           [rangée 3] .  .  .  .  .
           ──────────────────────────
  Joueur   [rangée 4] .  .  .  .  .
           [rangée 5] .  .  .  .  .
           [rangée 6] .  .  .  .  .
```

- **Cases carrées.** La distance compte les diagonales comme 1 case : les 8 cases autour d'un perso sont à distance 1.
- **Une case = un perso.** Les cases occupées bloquent le passage.
- **Adjacence** : certains effets dépendent des voisins, par exemple un Support qui buffe les alliés autour de lui. Certaines capacités touchent une zone (ligne, colonne, cases autour).

### Portée

Chaque perso a une **portée** en cases.

| Portée | Profil |
|---|---|
| 1 | Corps à corps (cases autour) |
| 2 | Allonge (lance, long sabre) |
| 3–4 | Distance (Tireur, certains fruits) |

### Action d'un combattant

À son tour, un combattant :
1. **choisit une cible** s'il n'en a pas (ou si elle est tombée) ;
2. si la cible est **à portée** → il attaque ;
3. sinon → il **avance d'une case** vers elle, par le chemin le plus court qui évite les cases occupées ;
4. si aucun chemin n'existe (bloqué par ses alliés) : s'il a un autre ennemi à portée, il le prend pour cible et l'attaque ; sinon il attend.

Il garde sa cible jusqu'à ce qu'elle tombe, pour éviter les allers-retours.

### Ciblage

Parmi tous les ennemis vivants, il choisit :
1. **le plus proche** ;
2. à égalité, celui qui a **le moins de PV** (il cherche à finir) ;
3. encore à égalité, celui **le plus à gauche** (règle fixe, pas de hasard).

Certains persos pourront ignorer ces règles via leur capacité (ex. un assassin qui vise toujours le plus fragile).

### Déroulé
1. Le joueur place son équipage (placement mémorisé d'un combat à l'autre).
2. Les synergies et les boons actifs sont appliqués (bonus de stats, effets spéciaux).
3. Chaque tour, tous les combattants vivants agissent par ordre de **VIT** décroissante (à égalité : règle fixe).
4. Le combat s'arrête quand un camp n'a plus de combattant debout (limite de tours → défaite du joueur, pour éviter les blocages).

### Formule de dégâts (point de départ)

```
dégâts = ATK × multiplicateurs × 100 / (100 + DEF)
```

Les **multiplicateurs** portent les forces et faiblesses (§7). Une part d'aléatoire (±10 %) peut être ajoutée. Le RNG est **seedé**, pour pouvoir rejouer et déboguer un combat.

### Rôle des styles

| Style | Mécanique |
|---|---|
| **Épéiste** | Ignore une partie de la DEF |
| **Bagarreur** | PV et DEF élevés, encaisse |
| **Tireur** | VIT élevée, frappe en premier |
| **Support** | « Glue guy » : réduit la traîtrise des alliés + petit effet de combat (soin léger ou buff) |
| **Logia** | Intangible : subit −50 % de dégâts des attaquants **sans Haki** |
| **Paramecia** | Effets variés selon le perso (capacité unique) |
| **Zoan** | Gros PV / ATK, se transforme quand ses PV sont bas |
| **Haki** | Ignore l'intangibilité Logia, petit bonus de dégâts |

---

## 6bis. Défaite

**Décidé** : une défaite ne doit pas tuer la run de façon frustrante.

**Décidé** : en cas de défaite, on peut retenter le combat **en changeant son placement**. Retenter sans rien changer ne doit pas suffire : c'est le placement qui fait la différence, pas la chance.

**Proposition, à valider** :
- **Même seed à chaque essai** : si le résultat change, c'est uniquement grâce au nouveau placement. Le joueur apprend ce qui marche.
- **Malus de score** en fin de run pour chaque défaite, comme dans ton autre jeu.
- **Le moral baisse** à chaque défaite : + traîtrise temporaire pour tout l'équipage. *(Décidé.)*
- Un mauvais draft reste souvent ingagnable, même bien placé.

---

## 7. Forces et faiblesses

- **Haki > Logia** : seul le Haki touche pleinement un Logia.
- **Granite marin** (via le trait Marine) : bonus de dégâts contre les utilisateurs de fruit.
- **Eau** (modificateur d'île) : les utilisateurs de fruit sont affaiblis, les hommes-poissons renforcés.
- **Contres spécifiques** issus du lore, en nombre limité et visibles sur la fiche du perso. Ex. : caoutchouc contre électricité, magma contre feu.

---

## 8. Îles

### Route
Linéaire pour commencer. On mélange deux types d'îles :
- **Îles d'arc fixes** : toujours au même endroit dans la route. Le joueur les connaît et prépare son équipage en conséquence.
- **Îles intermédiaires aléatoires** : recrues random, événements, boons.

### Modificateurs d'île (exemples)
- **Loguetown** (boss Smoker, Logia) : sans Haki ni Marine (granite marin), c'est très dur. Pousse à intégrer un Marine.
- **Arlong Park** : combat près de l'eau, hommes-poissons renforcés, utilisateurs de fruit affaiblis.
- **Skypiea** : boss électrique, contré par le caoutchouc.
- **Enies Lobby** : un membre Gouvernement ou Révolutionnaire donne un bonus.
- **Impel Down** : fruits du démon affaiblis.
- **Marineford** : nerf si l'équipage n'a aucun Marine (ou bonus massif contre les Pirates).

### Route MVP proposée (East Blue)
1. Shells Town (Morgan)
2. Orange Town (Baggy)
3. Village de Sirop (Kuro)
4. Baratie (Don Krieg)
5. Arlong Park (Arlong) — fixe
6. Loguetown (Smoker) — fixe, boss final du MVP

---

## 9. Recrutement

- 3 propositions par île.
- Mélange de persos **canon** (liés à l'arc de l'île) et **aléatoires** (rares, éventuellement hors arc : Crocodile à Loguetown).
- **Vaincu** : après chaque boss, un perso nommé de l'équipe battue (boss compris, sbires exclus) propose de rejoindre l'équipage. C'est un événement à part, avant les 3 cartes.
- Un perso parti par trahison **ne peut plus être proposé** pendant la run (sauf boon spécifique).

---

## 10. Traîtrise

### Calcul du risque (affiché avant chaque île)

Chaque perso a **une intention de trahir** (0–100 %), durable et propre à lui :
- elle part de sa **traîtrise de base** ;
- **soudure** : **−1** à chaque victoire **contre un boss** s'il était sur le terrain ;
- **bouderie** : **+1** à chaque victoire, **mobs compris**, s'il était en réserve. Les combats de mobs servent donc aussi à faire jouer les réservistes pour calmer leur rancœur. Sans plafond, sinon les bornes 0–100 : c'est la rotation de l'effectif qui équilibre.

À cette intention s'ajoutent des **modificateurs actifs**, en points, qui ne valent que tant que leur cause est là :

```
risque de départ = intention de trahir
       + ennemis jurés dans l'équipage        (fort bonus)
       + écart de faction (ex. Marine ↔ Pirate) (petit bonus)
       − même affiliation que d'autres membres
       − Supports présents (glue guys)
       ± origine du capitaine
       + capitaine en réserve                  (+3)
       ± boons (ex. Sake)
       + moral en berne (défaites, jusqu'au prochain jet)
```

Réserve comprise : un réserviste compte pour ces modificateurs comme n'importe quel membre. Si Arlong quitte l'équipage, le +20 de Nami disparaît.

Borné entre 0 et 100. La plupart des persos restent sous 10 %. Les ennemis jurés canon commencent haut.

Affichage : deux chiffres par perso, **🚪 risque de départ** et **🗡️ risque de trahison** (la part d'échecs critiques). Un traître est marqué « Traître » dans l'équipe ennemie.

**Ennemis devenus alliés** : les victoires partagées font baisser l'intention lentement. Comme dans le manga, un rival du début peut devenir loyal avec le temps.

### Résolution après la victoire contre le boss
Le jet a lieu **après le boss**, avant le vaincu et le recrutement : une recrue joue donc toujours une île entière avant son premier jet, et un départ peut être remplacé tout de suite.

1. Chaque membre fait un jet (1–100). Le jet échoue s'il est ≤ au risque.
2. **Au plus un départ par île** : si plusieurs échouent, seul le pire jet compte.
3. Issue :
   - **Départ** : le perso quitte l'équipage.
   - **Échec critique** (jet très bas : ≤ risque / 10) : le perso **rejoint le boss de l'île suivante** et doit y être combattu (annoncé à l'arrivée).
4. Un perso parti ne revient plus pendant la run (sauf boon).

---

## 11. Boons

Choix parmi 3 entre chaque île. Deux types :
- **Permanents** : stats, renfort d'une synergie, baisse de traîtrise…
- **Temporaires** : un effet pour la prochaine île seulement (ex. « Équipe soudée » : aucun départ au jet de fin de l'île).

*Détail à définir plus tard.*

---

## 12. Technique

- **Web app** dans le navigateur : Vite + TypeScript.
- **Données en JSON** (persos, traits, îles, boons) : faciles à modifier pour équilibrer.
- **Moteur de jeu séparé de l'UI** : logique pure, testable, RNG seedé.
- **Sauvegarde** : localStorage.
- **Visuels** : cartes texte, couleurs et emojis pour le MVP. Images perso éventuellement plus tard.
- Framework UI : **React**.
- **Interface** (inspirée de la disposition des auto-battlers comme Kanto Tactics) : un écran unique avec le plateau au centre (léger effet de perspective, décor coloré par île), la route des îles en haut, les synergies et la loyauté à gauche, l'adversaire ou le journal à droite, et un panneau contextuel en bas (recrues, boons, bouton Combattre, contrôles du combat). Placement au glisser-déposer. Fiche perso au survol. Glissement de 0,2 s entre les cases et chiffres de dégâts flottants.

---

## 13. Périmètre du MVP

- 1 capitaine créé (archétypes simples)
- ~15–20 persos East Blue
- 6 îles linéaires (dont 2 fixes)
- Places sur le terrain par île (3 à 6, capitaine compris) + 1 place de réserve
- Placement et déplacement sur plateau 6 × 5 + combat auto en tour par tour avec journal
- Traîtrise complète (affichage, jets, départ, échec critique)
- ~5 boons

**Hors MVP** : carte à embranchements, équipage de 8, arcs suivants, méta-progression entre les runs.

**À prévoir** : des choix de parcours (carte à embranchements façon Slay the Spire), pour que les runs ne se ressemblent pas trop. Aujourd'hui, on bat toujours les mêmes boss au même moment, donc les « vaincus » proposés sont toujours les mêmes. Îles intermédiaires (taverne, événements) : plus tard, peut-être.

---

## 14. Implémentation v0.1 — choix faits sans validation

Ces points ont été tranchés pendant le développement, pour avoir une version jouable. Ils sont à revoir après test.

- **Recrutement de départ** : avant Shells Town, on choisit 1 compagnon parmi 3. Sinon le capitaine affronte la première île seul.
- **Pas de jet de traîtrise à la première île.**
- **Synergies** : paliers et valeurs dans `src/data/traits.ts`. On compte les persos différents. Le capitaine compte. Les deux camps ont leurs synergies.
- **Support** : une action sur deux, soigne l'allié le plus blessé (sous 70 % PV) à 2 cases ou moins. Soin = ATK × 1,2.
- **Zoan** : sous 50 % PV, une fois par combat : +30 % ATK, +20 DEF, +15 % PV.
- **Paramecia** (capitaine) : +10 % ATK.
- **Effets du capitaine** :
  - Origine Pirate / Marine déserteur : ±5 traîtrise selon la faction des membres.
  - Révolutionnaire : −2 traîtrise pour tout l'équipage.
  - Chasseur de primes : +10 % ATK contre les boss.
  - Le rêve a été retiré pour simplifier (décision du 05/12/2026). Il pourra revenir plus tard.
  - Le Charisme a été supprimé (05/12/2026) : il faisait doublon avec la traîtrise. Le boon Jolly Roger a disparu avec lui.
  - Sans fruit : +15 % PV, +10 % ATK.
- **Traîtrise** (valeurs dans `src/game/treachery.ts`) : ennemi juré +20, tension Marine/Pirates +5, affiliation commune −3 par membre (max −9), Support −3 par Support, capitaine révolutionnaire −2, Sake −5, moral +5 par défaite, intention −1 par combattant (victoire contre un boss) / +1 par réserviste (toute victoire), trahison = risque / 10 (min 1 %).
- **Boons** (9, dans `src/data/boons.ts`) : Entraînement, Coque renforcée, Sake, Emblème, Éveil du Haki, Vivre Card, Équipe soudée, Festin, Log Pose. 3 proposés après les mobs, on peut passer.
- **Score** : +20 par mob, +100 par boss, −25 par défaite.
- **Équipage** : 5 alliés max + le capitaine. Un membre remplacé part sans rancune (il peut revenir).
- **Traître qui rejoint un boss dont il fait déjà partie** : pas de doublon, il disparaît simplement.
- **Équilibrage** : un bot qui recrute le plus fort et ne replace jamais gagne ses boss du premier coup environ 89 % (Shells Town), 67 % (Orange Town), 83 % (Sirop), 61 % (Baratie), 25 % (Arlong Park), 72 % (Loguetown). Mesure du 05/12/2026, après les capacités signature (avant : 80 / 64 / 83 / 61 / 36 / 67).


## 15. v0.2 — idées reprises de « Roi des Pirates » (~/OP), 05/12/2026

Demandé : aperçu au survol, game feel par paliers, bilan de run, illustrations, et s'inspirer du roster (capacité signature + persos hors East Blue ; capacités collectives par les traits, en haute verticalité).

### Capacités signature
- Chaque recrue a **une** capacité, prise dans un vocabulaire commun de 14 (`src/engine/abilities.ts`, textes dans `src/data/abilities.ts` générés depuis les valeurs).
- Brûlure, Aveuglement, Étourdissement, Riposte, Increvable, Tranchant, Rafale, Opportuniste, Vorace, Galvanise, Rempart, Rage, Foudre, Bara Bara.
- Une seule valeur à régler par capacité. Les ennemis (boss) ont aussi leur signature. Les sbires n'en ont pas.
- Bara Bara n'est plus un trait : c'est la signature de Baggy.
- Galvanise et Rempart sont des auras de début de combat sur les alliés collés : le placement compte.

### Traits verticaux (capacités collectives)
- Le plus haut palier de certains traits accorde une capacité à ses porteurs : Mugiwara 5 → Increvable, Chats Noirs 3 → Opportuniste, Flotte de Krieg 3 → Rempart, Équipage d'Arlong 4 → Rage, Hommes-poissons 4 → Riposte, Shichibukai 3 → Opportuniste, Révolutionnaires 3 → Galvanise, Pirates 6 → Rage, Marines 6 → Rempart.
- Nouveaux paliers : Shichibukai (2/3), Révolutionnaire (2/3), nouvelle affiliation Pirates de Barbe Blanche (2).

### Persos de Grand Line
- 16 recrues rares de passage (Ace, Marco, Brook, Robin, Chopper, Franky, Jinbe, Crocodile, Hancock, Kuma, Law, Sabo, Koala, Kuzan, Garp, Ener). Elles n'apparaissent que dans les offres aléatoires, avec le poids des raretés (×0,25).
- Stats un cran au-dessus d'East Blue. Les méchants ont une traîtrise haute (Crocodile, Ener 45 ; Hancock 40).
- Ennemis jurés ajoutés : Ace/Smoker, Robin/Crocodile, Jinbe/Arlong.

### Interface
- **Aperçu de recrue** : au survol d'une recrue (ou de qui elle remplacerait), paliers de synergie gagnés ou perdus et risque de départ de chaque membre avant → après.
- **Game feel** : palier d'impact 1–4 selon la part des PV max retirés (K.O. = 4). Le palier règle la taille du chiffre, la secousse du perso et, à 3–4, du plateau. Sons synthétisés (WebAudio, aucun fichier), bouton 🔊/🔇. En vitesse rapide, seuls les gros coups sonnent. Tout le mouvement est coupé si le système demande moins d'animations.
- **Bilan de run** : MVP, Mur, Médecin, Bourreau, plus gros coup, tableau par perso, départs. Dans l'écran de victoire et via « 📊 Bilan » à tout moment. Les défaites comptent dans les totaux.
- **Illustrations** : portraits d'oparchive.com (comme dans ~/OP), repli sur l'emoji si l'image ne charge pas. Capitaine et sbires gardent leur emoji.

### Lisibilité (v0.2, suite)
- **Plateau** : survoler ou sélectionner un perso allume sa portée (bleu pour ton équipage, rouge pour les ennemis) et, pour Galvanise et Rempart, les cases qui reçoivent l'aura (contour doré). Chaque jeton montre ses capacités en haut à gauche et ses états (🔥 🌫️ 💫 😤) en haut à droite.
- **Combat** : un trait relie l'attaquant à sa cible (violet pour une capacité, vert pointillé pour un soin). Un bandeau « 🌀 Zoro — Tranchant » apparaît au déclenchement d'une capacité. Le résultat s'affiche en grand au centre du plateau à la fin.
- **Rapport de force** : barre des PV restants des deux camps au-dessus du plateau. Elle est aussi affichée avant le combat (vide pendant les recrutements), pour que le plateau ne saute pas en changeant de phase.
- **Journal** : les déplacements consécutifs sont regroupés ; survoler une ligne met en valeur les persos concernés.
- **Équipage** : un panneau unique (portrait, signature, risque de départ et de trahison, réserve) remplace « Loyauté ». Le suivi des synergies montre les portraits des membres et la capacité du palier vertical (allumée quand elle est active).
- **Raccourcis** : Espace lecture/pause, ← → étape par étape, Maj maintenue ou bouton ⏩ maintenu pour accélérer, Entrée pour l'action principale (Débarquer, Combattre, Continuer, Retenter).
- **Règle d'interface** : un survol ne change jamais la taille d'un élément. Ce qui apparaît au survol va dans une infobulle flottante ou une zone de taille fixe.

### Capitaine et ciblage (05/12/2026)
- **Signature du capitaine** selon son style, sans nouveau choix à la création : Épéiste → Tranchant, Bagarreur → Riposte, Tireur → Aveuglement, Support → Galvanise.
- **Ciblage** : la règle « le plus proche, le moins de PV, le plus à gauche » tient compte des forces et faiblesses. Une cible qu'on contre (Haki contre Logia) compte une case plus près ; une cible qui nous contre (Logia sans Haki, Baggy pour un Épéiste) compte une case plus loin. Le granite marin (×1,25) ne départage qu'à distance égale. Valable pour les deux camps.
- **Effet mesuré** (même bot) : 93 % (Shells Town), 74 % (Orange Town), 86 % (Sirop), 67 % (Baratie), 28 % (Arlong Park), 80 % (Loguetown), soit +3 à +8 points.
- **Ciblage à pied** (05/12/2026) : « le plus proche » se mesure en pas réels pour avoir la cible à portée, en contournant les cases occupées (même calcul que les déplacements), et non plus à vol d'oiseau. Ordre : pas (corrigés par les forces et faiblesses) → celle qu'on contre le mieux → vol d'oiseau → moins de PV → plus à gauche. Corrige le capitaine qui partait contourner ses propres alliés vers une cible bloquée. Équilibrage inchangé à ±3 points (Loguetown 77 %).

---

## 16. Piste : mode « Flotte » (mort définitive), 09/12/2026

> Rien d'implémenté. Idée à prototyper plus tard ; on décidera alors si c'est le mode normal ou un mode hardcore.

### Principe
- **Mort définitive** : un perso qui meurt en combat est perdu pour la run.
- En échange, une **réserve illimitée** : la **flotte**.

### Trois niveaux d'effectif
| Niveau | Nom | Taille | Échanges | Bouderie | Traîtrise |
|---|---|---|---|---|---|
| Titulaires | **Équipage** (sur le terrain) | places de l'île | avant chaque combat | se soudent (−1 par victoire) | oui |
| Remplaçants | **Équipage « en attente »** | limitée (comme la réserve actuelle) | avant chaque combat | boudent (+1 par victoire) | oui |
| Réserve | **Flotte** | illimitée | entre deux îles seulement | non | **non** (ni jet, ni effet sur les autres) |

Point à surveiller : la flotte ne comptant pas pour la traîtrise, on peut y mettre un ennemi juré à l'abri. Une parade possible, pas encore validée : l'intention d'un perso de la flotte monte de +1 par île passée loin de l'équipage (il se sent oublié).

### Mort et traîtrise se répondent
- Moins de persos à bord = moins d'ennemis jurés et de tensions, donc moins de trahisons. Mais aussi moins de bonus (affiliations communes, Supports) : une mort peut calmer ou déstabiliser l'équipage.
- **Deuil** (validé) : une mort au combat fait **baisser l'intention des survivants** (le deuil rapproche) et **monter celle de ses ennemis jurés**. Valeurs à définir.

### Garde-fous (la mort ne doit pas être subie)
- **Validé : pas de mort sur une défaite qu'on retente.** Justification dans le jeu : un **pouvoir de fruit du démon propre au capitaine, fixe et inhérent au jeu**, quelle que soit sa personnalisation (il « rembobine » la défaite). Nom et mise en scène à trouver. Il s'ajoute à l'axe « Fruit » de la création, sans le remplacer.
- Pistes à choisir :
  - **K.O. = blessé** ; mort seulement sur un second K.O. avant guérison.
  - Mort seulement **contre le boss**, pas contre les mobs.
  - **Signaler le danger** avant le combat (« Zoro est blessé : s'il tombe encore, il meurt »).
  - Contre-mesures : soigneurs, boon qui sauve un perso par île, réanimation unique (Chopper).

### Inviter à rejoindre (piste validée pour ce mode)
- On ne tue pas les ennemis : ils sont juste battus. Comme Luffy, on **invite** à rejoindre.
- Après un combat de boss, le joueur voit **tous les persos nommés qu'il vient d'affronter** et peut en inviter **un**, qui rejoint sa **flotte**.
- Les autres repartent avec une **intention de trahir un peu plus haute** (rancune), qu'ils gardent pour la run : il faut donc retenir l'intention de chaque perso même hors de l'équipage.
- Ils peuvent **réapparaître** plus tard : chez l'ennemi ou en recrue aléatoire. Leur retour chez l'ennemi passera par des **îles plus aléatoires**, avec le système de parcours façon Slay the Spire (stats à adapter selon l'avancée).
- Remplacerait l'événement « vaincu » actuel (un seul perso tiré au sort). Pas d'application au mode normal pour l'instant : on décidera d'abord si les deux modes restent distincts.
- La traîtrise reste le frein : inviter le boss, souvent le plus fort, n'est pas toujours le bon choix (ex. Arlong et Nami).

### Îles et règle de mort (piste, non validée)
- **Îles mortelles** ☠️, signalées sur la route : la mort n'y est définitive que là (ex. Arlong Park, Impel Down, Marineford). Danger connu à l'avance, donc lisible ; donne du rythme (îles calmes puis pics de tension).
- **Îles refuges** : aucun perso n'y meurt sur une défaite (ex. le Baratie).
- Avec les choix de parcours (façon Slay the Spire) : la voie dangereuse rapporte plus, la voie sûre moins.
- Idée de réglage : **mode normal** = mort seulement sur les îles marquées ; **mode hardcore** = mort partout.

### Capacités de déplacement (utiles dans tous les modes)
Pour que la première ligne ne meure pas sans arrêt, et pour enrichir le placement :
- **Luffy** : grappin, attire une cible vers lui ou le rapproche d'elle.
- **Law** : échange de positions.
- **Sanji** : coup de pied qui repousse une cible.

### Ordre proposé
1. Tester la version actuelle (réserve, intention, vaincu).
2. Ajouter les capacités de déplacement.
3. Prototyper blessures et mort avec garde-fous, puis trancher : mode normal ou mode hardcore.
