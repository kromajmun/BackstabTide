# Backstab Tide — Pistes

> Ce qui **n'est pas encore dans le jeu**. Chaque point porte un statut :
> - **Validé** : décidé, reste à implémenter.
> - **À trancher** : plusieurs options, rien de décidé.
> - **Idée** : à creuser plus tard.
>
> Quand une piste est implémentée, on la retire d'ici et on met à jour [design.md](design.md).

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
- Pas de bonus pour les paires origine + rêve « cohérentes » (Marine + Justice) : ça pousserait tout le monde vers les mêmes paires.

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
- Les persos non invités peuvent **réapparaître** : chez l'ennemi ou en recrue aléatoire. Leur retour chez l'ennemi passera par des îles plus aléatoires (voir §4), avec des stats adaptées à l'avancée.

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
- **Arcs suivants** et leurs modificateurs : Skypiea (boss électrique, contré par le caoutchouc), Enies Lobby (bonus pour un membre Gouvernement ou Révolutionnaire), Impel Down (fruits affaiblis), Marineford (nerf sans Marine, ou bonus massif contre les Pirates).

---

## 5. Divers

- **Défaite, même seed à chaque essai** — à trancher : si le résultat change, c'est uniquement grâce au nouveau placement.
- **Boons rares** qui ramènent un traître ou un perso parti.
- **Équipage plus grand** (jusqu'à 8) pour les arcs suivants.
- **Méta-progression** entre les runs.
- **Contres du lore** supplémentaires (caoutchouc contre électricité, magma contre feu).
