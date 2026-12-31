# Glisse alpine sur GitHub Pages

[Jouer sur GitHub Pages](https://speccy88.github.io/glisse-alpine/) · [Version avec classement partagé](https://glisse-alpine.nice-goose-5646.chatgpt.site/#classement)

Cette édition conserve les profils et les records dans le navigateur. Le jeu d’origine et cette version ont des sauvegardes distinctes.

## Reproduire la version statique

Les sources sous GPL v2 et les crédits sont dans [la version de départ](https://github.com/speccy88/glisse-alpine/tree/864d0c8a24ffef91c84e4deed65f39dfeb1f518e). Le fichier [adaptation-pages.patch](adaptation-pages.patch) contient les modifications du 31 décembre 2026 pour le classement local et les crédits. Enregistrer ce fichier en dehors du dossier des sources, puis exécuter ces commandes depuis la racine du dépôt.

```sh
git checkout 864d0c8a24ffef91c84e4deed65f39dfeb1f518e
git apply ../adaptation-pages.patch
npm --prefix game ci
npm --prefix game run bundle
cp game/index.html public/
cp ../adaptation-pages.patch public/
touch public/.nojekyll
```

Le serveur statique héberge le contenu de `public/`. Les ressources et les licences du jeu d’origine restent inchangées.
