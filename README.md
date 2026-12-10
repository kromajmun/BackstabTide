# Backstab Tide

Roguelite auto-battler dans l'univers de One Piece : tu crées ton capitaine, tu recrutes un équipage et tu voyages d'île en île. Les combats se jouent tout seuls, mais attention : entre deux îles, tes membres d'équipage peuvent te lâcher… voire te trahir et rejoindre le boss suivant.

> Fan game perso, non commercial, sans lien avec les ayants droit de One Piece.

## Le jeu

- **Deux modes**, choisis en premier : **normal** ou **Flotte** (mort définitive).
- **Capitaine** : en mode normal, choisis un style (Épéiste, Bagarreur, Tireur, Support), une origine (Pirate, Marine déserteur, Révolutionnaire, Chasseur de primes) et un fruit du démon (ou aucun) ; il combat, ne trahit jamais et compte dans les synergies. En mode Flotte, il reste en retrait : choisis son origine, son rêve et un starter parmi 3 persos de son origine ; il arrive seul à Shells Town et recrute avant le boss.
- **Équipage** : recrute des persos, place-les sur un plateau de 6 × 5 cases et gère ta réserve par glisser-déposer.
- **Synergies** : chaque perso a 2 ou 3 traits (affiliation, faction, style) qui débloquent des bonus par paliers.
- **Combat automatique** : tour par tour, avec un journal lisible, une relecture pas à pas et plusieurs vitesses.
- **Traîtrise** : plus ton équipage est puissant et hétéroclite, plus il est instable. Le risque de chaque membre est affiché avant chaque île.
- **Route East Blue** : plusieurs îles, chacune avec ses combats de mobs, un boon à choisir et un équipage boss.

Le design est dans [docs/design.md](docs/design.md) (règles en vigueur), avec [docs/pistes.md](docs/pistes.md) (idées pas encore dans le jeu) et [docs/journal.md](docs/journal.md) (décisions datées, mesures d'équilibrage).

## Lancer le projet

Il faut [Node.js](https://nodejs.org/) (version 18 ou plus récente, à confirmer).

```bash
npm install
npm run dev
```

Puis ouvre l'adresse affichée par Vite (par défaut http://localhost:5173).

Ajoute `#banc` à l'adresse pour ouvrir le **prototype du combat en temps réel** (sorts au clavier, visée à la souris) au lieu du jeu.

## Scripts

| Commande | Rôle |
|---|---|
| `npm run dev` | Serveur de développement |
| `npm run build` | Vérification des types puis build de production dans `dist/` |
| `npm run preview` | Sert le build de production |
| `npm test` | Lance les tests une fois |
| `npm run test:watch` | Lance les tests en continu |

## Structure

```
src/
  engine/   moteur de combat (plateau, ciblage, dégâts, capacités)
  battle/   prototype : moteur du combat en temps réel (sorts, visée, IA)
  game/     logique de run (capitaine, équipage, synergies, traîtrise)
  data/     contenu : persos, traits, capacités, boons, îles
  ui/       interface React (plateau, panneaux, relecture, infobulles)
docs/
  design.md  règles en vigueur
  pistes.md  idées pas encore dans le jeu
  journal.md décisions datées et mesures d'équilibrage
```

## Technique

React 18, TypeScript, Vite et Vitest. Aucun serveur : tout tourne dans le navigateur.
