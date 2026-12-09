# Backstab Tide — Journal

> Décisions datées et mesures d'équilibrage, du plus récent au plus ancien. On ajoute en haut, on ne réécrit pas.
> Les règles en vigueur sont dans [design.md](design.md).

---

## 10/12/2026

- **Relecture de la doc** : les choix faits sans validation sont marqués ⚠️ *à valider* dans design.md et pistes.md.
- **Validés** : recrutement de départ (1 compagnon parmi 3), Support qui soigne une action sur deux, Zoan qui se transforme une fois, recrue sur le terrain sinon en réserve, terrain jamais vide, perso remplacé sans rancune, synergies pour l'ennemi (persos différents comptés), placement mémorisé, glissement de 0,2 s, intention et risque bornés 0–100 sans plancher, pire jet seul retenu et jet de 1 toujours critique, pas de jet après le dernier boss, starters recrutables en mode normal.
- **Validés (mode Flotte)** : rembobiner une victoire gratuitement, pas d'Éveil du Haki, recrutement de Shells Town après le boon, deuil sans effet sur la flotte, « Devenir le plus fort » à +5 % par boss.
- **Capacités de déplacement** (pistes) : validées, tous modes.
- **Doc alignée sur le code** : tout perso parti (départ ou trahison) est écarté du recrutement, et la Vivre Card les ramène (pas les morts). Une défaite se retente avec la même seed. Ces deux points sont retirés des pistes.

## 09/12/2026

- **Capitaine en retrait et Rêve** : implémenté **en mode Flotte seulement**. Le mode se choisit désormais en tout premier, avant la création du capitaine.
  - Une place de terrain en moins par île. Le starter arrive seul ; Shells Town étant infranchissable ainsi, un recrutement a été ajouté entre le boon et le boss de Shells Town. Un compagnon de départ a été essayé avant, puis abandonné.
  - Le pouvoir de rembobinage s'affiche « 🌀 Rembobiner » sur le bouton de nouvelle tentative.
  - Starters créés : Johnny, Yosaku (chasseurs), Hack, Belo Betty, Lindbergh (révolutionnaires).
  - Rêves **sans contrepartie** : les malus validés sur le papier (Nakama −1 choix de recrue, Plus fort sans soudure, Liberté +3 d'intention, Justice sans invitation) ont été retirés.
  - **Devenir le plus fort** : +5 % ATK par boss vaincu, cumulé, au lieu de +10 % fixe.
  - Boon Éveil du Haki retiré du mode Flotte.
- **Rembobiner une victoire** (mode Flotte) : possible et gratuit, le combat est simplement annulé.
- **Aperçu d'échange** : survoler un échange terrain ↔ réserve ou flotte montre l'effet sur les synergies.
- **Recrutement obligatoire**, tous modes : on ne peut plus passer un recrutement, un vaincu ni une invitation (passer n'apportait rien).
- **Mesures** (mode Flotte, Morgan, placement par défaut, 40 seeds) :
  - Starter seul : **0 %** pour les 12 starters.
  - (Essai abandonné) starter + compagnon de départ, meilleur des 3 proposés : de 3 % (Coby) à 100 % (Zoro, Tashigi).
  - **Coby remonté** (420/34/25 → 560/46/30 en PV/ATK/DEF), mesuré avec le compagnon de départ : starter Coby de 3 à 73 % ; mode normal de 98 à 100 % (Coby y est un compagnon de départ).
  - **Helmeppo non remonté** : il est aussi dans l'équipage de Morgan. Le remonter (480/48/18) renforce Morgan, et tout baisse : starter Helmeppo de 30 à 0 %, mode normal de 98 à 91 %.
  - **Recrutement avant le boss de Shells Town** (Coby remonté), meilleur des 3 proposés / pris au hasard : Zoro, Tashigi, Coby, Hack et Lindbergh 100 %, Usopp et Belo Betty 88 %, Yosaku 80 %, Buchi 68 %, Nami 50 %, Johnny 40 %, Helmeppo 23 %. Au hasard : de 8 % (Helmeppo) à 100 % (Tashigi), souvent 20 à 50 %.
- **Mode Flotte** : prototype implémenté en mode à part. Après test, la réserve et la flotte ont été fusionnées (au lieu de trois niveaux équipage / en attente / flotte).
- **Abandon** ajouté dans tous les modes.

## 05/12/2026

- **Rêve du capitaine** retiré pour simplifier (il revient le 09/12 sous une autre forme).
- **Charisme** supprimé : il faisait doublon avec la traîtrise. Le boon Jolly Roger disparaît avec lui.
- **v0.2**, idées reprises de « Roi des Pirates » : capacités signature, traits verticaux, persos de Grand Line, aperçu de recrue, game feel, bilan de run, illustrations.
- **Signature du capitaine** selon son style, sans nouveau choix à la création.
- **Ciblage** : tient compte des forces et faiblesses, puis se mesure en pas réels plutôt qu'à vol d'oiseau (corrige le capitaine qui contournait ses propres alliés vers une cible bloquée).

## v0.1 — choix faits sans validation

Tranchés pendant le développement pour avoir une version jouable, à revoir après test :
- Recrutement de départ : 1 compagnon parmi 3 avant Shells Town.
- Support : soigne une action sur deux. Zoan : transformation unique sous 50 % PV.
- Effets d'origine du capitaine et bonus « sans fruit ».
- Un traître qui rejoint un boss dont il fait déjà partie disparaît (pas de doublon).

---

## Mesures d'équilibrage

Bot qui recrute le plus fort et ne replace jamais. Taux de victoire contre le boss au premier essai.

| Date | Contexte | Shells Town | Orange Town | Sirop | Baratie | Arlong Park | Loguetown |
|---|---|---|---|---|---|---|---|
| 05/12/2026 | Ciblage à pied | — | — | — | — | — | 77 % |
| 05/12/2026 | Ciblage avec forces et faiblesses | 93 % | 74 % | 86 % | 67 % | 28 % | 80 % |
| 05/12/2026 | Capacités signature | 89 % | 67 % | 83 % | 61 % | 25 % | 72 % |
| v0.1 | Avant les signatures | 80 % | 64 % | 83 % | 61 % | 36 % | 67 % |

Ciblage à pied : équilibrage inchangé à ±3 points, seul Loguetown a été noté.

À refaire après le capitaine en retrait.
