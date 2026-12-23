# Glisse alpine

Glisse alpine est un jeu de planche à neige en français pour navigateur. Les trois pistes, le personnage, les sons synthétisés, les commandes et la scène 3D ont été créés pour ce projet. Les illustrations du menu et le panorama de montagnes ont été générés pour le jeu. Les fichiers WebP livrés sont les ressources de référence du projet.

## Provenance du moteur

Cette adaptation réutilise le moteur de simulation de [TuxRacer.js](https://github.com/ebbejan/tux-racer-js/tree/8d2a6aea698db0a199ca39f3f4d754a134105bc8) de Jan Ebbe, dérivé d’Extreme Tux Racer et de Tux Racer. Le dossier src/tux contient les modules repris de cette révision. La licence du projet est la GNU GPL version 2, reproduite dans LICENSE. Les licences de Three.js, de Lucide et des polices sont dans dist/licenses.

Les modules de calcul vectoriel, de matrices, de quaternions, de forces, du solveur différentiel et de collision avec un objet ont été conservés. Le 23 décembre 2026, les éléments suivants ont été adaptés.

- Les classes Course et Items délèguent le dessin au nouveau moteur. Le calcul des coordonnées barycentriques, des normales, du frottement et des collisions reste dans les modules de TuxRacer.js.
- Player utilise le solveur d’origine pour faire évoluer sa position et sa vitesse. L’ancien squelette a été retiré. Une méthode de recalcul des forces prend en compte les impulsions de la planche. Les sons et les limites de collecte ont été adaptés.
- Le contexte et les types d’entrée ont été simplifiés. La classe Control traite la direction et le freinage simultanés.
- src/race.js produit les champs de terrain, les objets et les accélérateurs. Il exécute la simulation à 90 Hz, avec une assistance de trajectoire et une impulsion de saut.
- src/world.js construit les secteurs du terrain à partir de la même triangulation. Le rendu de Three.js sélectionne WebGPU puis WebGL 2. src/software.js dessine les mêmes maillages sur le processeur si aucun des deux n’est accessible. Ce dernier mode simplifie les textures, les ombres et la densité de la forêt.
- src/rider.js construit et anime le panda roux. src/game.js pilote les menus, les entrées multitactiles et les sauvegardes locales. src/sound.js crée les effets sonores avec Web Audio.

## Compilation et vérification

Les commandes suivantes nécessitent Node.js 22 ou 24, npm et Python 3. Le fichier package-lock.json fixe les versions. Les images, les polices et les styles présents dans dist sont des fichiers sources à conserver.

```sh
npm ci
npm run bundle
npm test
python3 -m http.server 8080 --directory dist
```

Ouvrir http://localhost:8080/ sur le même ordinateur. Utiliser HTTPS pour un accès sur tablette. Le menu Réglages indique le moteur sélectionné. Pour mettre à jour l’archive téléchargeable, exécuter la commande suivante depuis le dossier racine avec l’utilitaire zip.

```sh
zip -q -r dist/glisse-alpine-source.zip LICENSE README.md package.json package-lock.json src test dist/index.html dist/style.css dist/*.webp dist/*.woff2 dist/licenses
```

## Utilisation

Choisir une piste, puis toucher Jouer. Les virages se font en déplaçant le curseur horizontal. Maintenir Frein pour ralentir. Toucher Saut pour franchir un rocher. Les zones bleues à chevrons accélèrent la planche. Les records de temps et d’étoiles sont enregistrés indépendamment dans le navigateur. Au clavier, utiliser les flèches gauche et droite, la flèche bas pour freiner, la barre d’espace pour sauter et Échap pour mettre en pause.

## Crédits du moteur en amont

- TuxRacer.js — Jan Ebbe.
- Extreme Tux Racer — Steven Bell, Kristian Picon, Nicosmos, R. Niehoff, Philipp Kloke et Marko Lindqvist.
- Tux Racer — Eric Hall, Jasmin Patry, Mark Riddell, Patrick Gilhuly, Rick Knowles et Vincent Ma.
