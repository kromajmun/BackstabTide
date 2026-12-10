# Backstab Tide — Pistes

> Ce qui **n'est pas encore dans le jeu**. Chaque point porte un statut :
> - **Validé** : décidé, reste à implémenter.
> - **À trancher** : plusieurs options, rien de décidé.
> - **Idée** : à creuser plus tard.
> - ⚠️ *à valider* : ajouté par Claude, jamais validé explicitement.
>
> Quand une piste est implémentée, on la retire d'ici et on met à jour [design.md](design.md).

---

## 0. Combat en temps réel — prototype jouable sur `#banc`

Pour remplacer le combat automatique rejoué : le joueur lance lui-même les sorts. Roster et règles à part, sans lien avec la run. Moteur dans `src/battle/`, persos dans `src/data/fighters.ts`, combats dans `src/data/encounters.ts`.

### Règles — validé
- **Temps réel pur**, sans pause ni ralenti.
- Déplacements et attaques de base **automatiques** ; le joueur gère le placement et les sorts.
- **4 slots de touches** (A Z E R). Un nouveau perso va sur le terrain et dans le premier slot libre. Glisser un slot sur un autre les intervertit, avant le combat seulement. Clic sur un slot : auto ou manuel ; le mode appartient au slot, pas au perso.
- Maintenir la touche montre la portée et la zone, relâcher lance.
- **Espace** (ou Entrée) lance ou rejoue le combat, pour garder la souris sur le plateau.
- **Visée selon le type de sort** : sur soi, ennemi (corrige d'une case), allié (idem), perso (aucune aide), zone (ramenée à la portée), direction (l'angle seul), ruée (case libre exacte, ou à côté de l'ennemi visé), déplacement seul (case libre exacte, aucune aide ; pas encore codé).
- **Aucun hasard**, mais le moment exact de chaque sort change le combat.
- **Crocodile** : son corps de sable ne laisse passer que 40 % des dégâts, sauf mouillé ou **vulnérable** pendant 4 s, quand sa tempête est interrompue ou vient de partir. Toute équipe a ainsi un moment pour frapper.
- **IA normale** : chaque perso joue son meilleur coup selon son archétype, sans chercher de combo. La même IA joue les ennemis et les slots en auto.
- Plateau de 6 × 7 cases, 8 persos à un sort chacun, 5 combats.

### Réglages — ⚠️ *à valider*
- Valeurs dans `SPELL_TUNING` (`src/battle/spells.ts`). Les attaques de base ne font que 70 % de l'ATK, pour que les sorts décident. Cooldowns de 4 à 7 s pour le joueur.
- **Zoro** bondit sur une case libre (portée 3), ou à côté de l'ennemi visé, là où il touche le plus d'ennemis, et frappe tout autour ; en auto, il vise la case qui touche le plus d'ennemis. **Law** se bat au corps à corps. Demandés après le premier essai, réglages à confirmer.
- Les sorts ennemis sont annoncés (0,8 à 2 s), ceux du joueur partent tout de suite.

### Si le prototype est fun — validé
1. Brancher ce combat dans la run Flotte et **supprimer le mode normal** et l'ancien moteur.
2. Refaire synergies et boons autour des sorts.
3. **Pause et ralenti** comme augments à débloquer pendant la run.
4. **Second sort** par perso, avec Maj.
5. **IA difficile** : coordonne tous les persos pour chercher les meilleurs combos.

---

## 1. Capitaine en retrait et « Rêve »

Implémenté **en mode Flotte seulement** (design §13). Le mode normal garde son capitaine combattant.

### Starters faibles contre Morgan — à trancher
Coby a été remonté. Avec la meilleure recrue avant le boss, **Helmeppo** reste à 23 %, **Johnny** à 40 % et **Nami** à 50 % (voir [journal.md](journal.md)). Remonter Helmeppo renforce aussi l'équipage de Morgan, dont il fait partie. Pistes pour Helmeppo :
- un Helmeppo ennemi distinct du Helmeppo recrutable ;
- le remonter et alléger l'équipage de Morgan en même temps ;
- le remplacer comme starter Marine (ex. Fullbody).

### À trancher
- Étendre le capitaine en retrait au mode normal, ou garder deux sortes de capitaine.
- Rêves en mode normal (ex. Nakama : les réservistes ne boudent plus).
- Refaire les mesures d'équilibrage (voir [journal.md](journal.md)).
- Stats des nouveaux starters (Johnny, Yosaku, Hack, Belo Betty, Lindbergh) : valeurs de départ, à régler en jouant.

### Idées
- **Objectif de fin de run** lié au rêve, pour du score (ex. Nakama : finir avec 5 membres présents depuis la première île).
- Pas de bonus pour les paires origine + rêve « cohérentes » (Marine + Justice) : ça pousserait tout le monde vers les mêmes paires. ⚠️ *à valider*

---

## 2. Mode Flotte : suite

Le prototype est décrit dans design §13. Reste à faire ou à décider :

### Garde-fous contre la mort subie — à trancher
- **K.O. = blessé** ; mort seulement sur un second K.O. avant guérison.
- Mort seulement **contre le boss**, pas contre les mobs.
- **Signaler le danger** avant le combat (« Zoro est blessé : s'il tombe encore, il meurt »).
- Contre-mesures : soigneurs, boon qui sauve un perso par île, réanimation unique (Chopper).

### Îles et règle de mort — à trancher
- **Îles mortelles** ☠️, signalées sur la route : la mort n'est définitive que là (ex. Arlong Park, Impel Down, Marineford). Danger connu à l'avance, donc lisible ; donne du rythme.
- **Îles refuges** : personne n'y meurt (ex. le Baratie).
- Avec les choix de parcours : la voie dangereuse rapporte plus, la voie sûre moins.
- Réglage possible : **mode normal** = mort seulement sur les îles marquées ; **mode hardcore** = mort partout.

### Rancuniers — validé
- Les persos non invités peuvent **réapparaître** : chez l'ennemi ou en recrue aléatoire. Leur retour chez l'ennemi passera par des îles plus aléatoires (voir §4), avec des stats adaptées à l'avancée (⚠️ *à valider*).

### Invitation en mode normal — à trancher
- L'invitation remplace le « vaincu » seulement en mode Flotte. On décidera d'abord si les deux modes restent distincts.

---

## 3. Capacités de déplacement — validé (tous modes)

Pour que la première ligne ne meure pas sans arrêt, et pour enrichir le placement :
- **Luffy** : grappin, attire une cible vers lui ou le rapproche d'elle.
- **Law** : échange de positions.
- **Sanji** : coup de pied qui repousse une cible.

---

## 4. Route et îles

- **Carte à embranchements** (façon Slay the Spire) : aujourd'hui on bat toujours les mêmes boss au même moment, donc les « vaincus » proposés sont toujours les mêmes.
- Mélanger **îles d'arc fixes** (le joueur les connaît et s'y prépare) et **îles intermédiaires aléatoires** (taverne, événements, recrues random, boons).
- **Arcs suivants** et leurs modificateurs (⚠️ *à valider*) : Skypiea (boss électrique, contré par le caoutchouc), Enies Lobby (bonus pour un membre Gouvernement ou Révolutionnaire), Impel Down (fruits affaiblis), Marineford (nerf sans Marine, ou bonus massif contre les Pirates).

---

## 5. Divers

- **Équipage plus grand** (jusqu'à 8) pour les arcs suivants.
- **Méta-progression** entre les runs. ⚠️ *à valider*
- **Contres du lore** supplémentaires (caoutchouc contre électricité, magma contre feu).
