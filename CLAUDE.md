# CLAUDE.md

## 1. Réfléchir avant de coder

**Ne pas supposer. Ne pas cacher une confusion. Exposer les compromis.**

Avant d'implémenter :
- Annoncer ses hypothèses. En cas de doute, demander.
- Si une demande peut se lire de plusieurs façons, présenter ces lectures plutôt que d'en choisir une en silence.
- S'il existe une approche plus simple, le dire. Contester quand c'est justifié.
- Si quelque chose n'est pas clair, s'arrêter, nommer ce qui bloque et demander.

Chaque ligne modifiée doit découler directement de la demande.

## 2. Laisser l'utilisateur tester

- Toutes les validations visuelles et les tests dans l'application sont faits par l'utilisateur.
- Le projet tourne déjà chez lui : ne jamais lancer de serveur de développement (`npm run dev`, etc.).
- Pour avoir un retour, le demander à l'utilisateur.

## 3. Échanges avec l'utilisateur

- Toujours répondre en français.
- Terminer chaque réponse par l'étape suivante, en une ligne.
- Ne jamais rien enregistrer en mémoire de sa propre initiative : proposer la règle et attendre l'accord explicite de l'utilisateur.
- Quand l'utilisateur hésite (« j'hésite », « qu'en penses-tu ? »), donner un avis tranché : la recommandation en une ligne, puis la raison principale. La décision lui appartient : une fois qu'il a tranché, appliquer sans reprendre le débat.
- Tout ce que l'utilisateur doit savoir ou trancher va dans le message, jamais seulement dans un commentaire ou un en-tête de fichier (il ne les lit pas).

## 4. Workflow : Research → Plan → Implement → Validate

1. Research : comprendre les patterns et l'architecture existants.
2. Plan : proposer l'approche et la valider avec l'utilisateur.
3. Implement : implémenter avec gestion d'erreurs.
4. Validate : lancer la vérification de types et le lint du projet avant de rendre la main (et toujours avant un commit).


## 5. Code

- Supprimer complètement l'ancien code, sans dépréciation.
- Pas de noms versionnés (processV2, handleNew, ClientOld).
- Pas de code de migration, sauf demande explicite.
- Pas de commentaires « removed code » : on supprime.

## 6. Résolution de problèmes

- En cas de blocage : s'arrêter. La solution simple est souvent la bonne.
- Face à plusieurs approches : présenter les options avec leurs compromis et demander laquelle l'utilisateur préfère.
- Éviter la sur-ingénierie ; en cas de doute, demander.

## 7. Textes et interface

- Pas de virgule avant « et » (« son temps et ses valeurs », pas « son temps, et ses valeurs »).
- Juger chaque titre ou texte du point de vue d'un visiteur ordinaire du public visé : il doit le comprendre sans contexte. Préférer le terme connu du public au terme technique.
- Écrire les textes du site dans la voix de l'auteur (relire ses textes existants avant de rédiger), pas dans un registre neutre ou institutionnel.

## 8. Documents destinés à l'extérieur

- Présenter le projet tel qu'il est aujourd'hui, comme si aucune version antérieure n'avait existé : décrire les pratiques actuelles (« le site applique… »), jamais les corrections passées (« a été retiré », « avant l'audit »).

## 9. Ce projet

- Stack : React 18, TypeScript, Vite, Vitest. Tout tourne dans le navigateur, sans serveur.
- Vérification avant de rendre la main : `npx tsc --noEmit` (types) puis `npm test` (tests). Le projet n'a pas de linter.
- Git : commit et push directement sur `main`, sans branche, sauf demande contraire.
- Design : règles en vigueur dans `docs/design.md`, idées pas encore dans le jeu dans `docs/pistes.md`, décisions datées dans `docs/journal.md`.
