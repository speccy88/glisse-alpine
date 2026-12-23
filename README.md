# Glisse alpine

Glisse alpine est un jeu de planche à neige en français pour navigateur. La sélection comprend 20 pistes issues de TuxRacer.js et trois pistes conçues pour ce projet. Le personnage, les sons synthétisés, les commandes et la scène 3D ont été créés pour le jeu. Les illustrations du menu, la carte et les panoramas ont été générés pour ce projet. Les fichiers WebP livrés sont les ressources de référence du projet.

## Provenance du moteur

Cette adaptation réutilise le moteur de simulation de [TuxRacer.js](https://github.com/ebbejan/tux-racer-js/tree/8d2a6aea698db0a199ca39f3f4d754a134105bc8) de Jan Ebbe, dérivé d’Extreme Tux Racer et de Tux Racer. Le dossier game/src/tux contient les modules repris de cette révision. La licence du projet est la GNU GPL version 2, reproduite dans LICENSE. Les licences de Three.js, de Lucide et des polices sont dans public/licenses.

Les modules de calcul vectoriel, de matrices, de quaternions, de forces, du solveur différentiel et de collision avec un objet ont été conservés. Le 23 décembre 2026, les éléments suivants ont été adaptés.

- Les classes Course et Items délèguent le dessin au nouveau moteur. Le calcul des coordonnées barycentriques, des normales, du frottement et des collisions reste dans les modules de TuxRacer.js.
- Player utilise le solveur d’origine pour faire évoluer sa position et sa vitesse. L’ancien squelette a été retiré. Une méthode de recalcul des forces prend en compte les impulsions de la planche. Les sons et les limites de collecte ont été adaptés.
- Le contexte et les types d’entrée ont été simplifiés. La classe Control traite la direction et le freinage simultanés et utilise le temps de simulation pour les impulsions.
- game/src/race.js produit les champs de terrain, les objets et les accélérateurs. Il exécute la simulation à 90 Hz, avec une assistance de trajectoire et une impulsion de saut.
- game/src/world.js construit les secteurs du terrain à partir de la même triangulation. Le rendu de Three.js sélectionne WebGPU puis WebGL 2. game/src/software.js dessine les mêmes maillages sur le processeur si aucun des deux n’est accessible. Ce dernier mode simplifie les textures, les ombres et la densité de la forêt.
- game/src/rider.js construit et anime le panda roux. game/src/game.js pilote les menus, les entrées multitactiles et les sauvegardes locales. game/src/sound.js crée les effets sonores avec Web Audio.

## Données des pistes et variantes

Les 60 fichiers de public/course et le fichier course-configs.ts sont repris sans changement de l’archive tux-racer-js-main.zip. Chaque piste conserve ses fichiers elevation.png, terrain.png et items.json. Le navigateur décode les données de la piste demandée. Le calcul du relief utilise le pas, la pente, l’échelle, la largeur jouable et la position de départ propres à cette piste. Les positions de collecte sont représentées par des étoiles. La caméra réduit la pente apparente à l’écran pour préserver la visibilité.

Le mode Classique utilise les altitudes et les surfaces importées. La conduite sur planche, le personnage et les règles sont adaptés. Le mode Station recalcule une trajectoire à partir du relief, des arbres et des surfaces. Il adoucit certains murs, ajoute des bosses au maillage et insère des branches en neige rapide, des accélérateurs et des arbres. Les skieurs évitent le joueur et ne bloquent pas sa progression. Les bâtiments, les pylônes et les télésièges sont des éléments visuels.

Le plan associe chaque numéro à une piste. Les pointillés symbolisent les variantes en sous-bois. Une piste peut en comporter plusieurs. Les destinations sont des interprétations artistiques. Le plan ne sert pas à s’orienter dans une vraie station. Le mode Massif complet enchaîne les pistes du sommet au village avec un écran de résultats entre les étapes. Rejouer une étape remplace son résultat avant de continuer.

La commande npm test vérifie 15 scénarios de conduite et les 46 combinaisons de piste et de mode. Le test compare toutes les hauteurs des terrains classiques importés aux données PNG et vérifie le franchissement de chaque tiers des 86 raccourcis avec les commandes de conduite.

## Progression et profils

Bunny Hill est la première étape. Obtenir 12 étoiles en mode Station ou 10 en mode Classique et passer l’arrivée débloque Vallée des pins dans les deux modes. Le fichier game/src/targets.js définit l’ordre, les seuils et les temps cibles des 23 étapes. Les trois défis et les trois objets par piste sont communs aux deux modes. Terminer une descente conserve les découvertes, même si le seuil de passage n’est pas atteint. Le nombre cumulé de défis et d’objets uniques donne accès aux tenues.

La sélection de profil, les réglages et les records résident dans le stockage local du navigateur, sous la clé glisse-alpine-3. Au premier lancement, les anciens records de glisse-2 sont repris dans Joueur 1. Les étapes consécutives réussies sont créditées. Effacer les données du site efface les profils locaux. Une installation sur l’écran d’accueil peut disposer de son propre stockage.

## Classement

Le classement local compare les profils de l’appareil. La lecture du classement en ligne est publique. La participation requiert une connexion à ChatGPT et une inscription explicite dans le jeu. Le nom local reste sur l’appareil. Un pseudonyme généré par le serveur, l’avatar choisi à l’inscription et les records sont publics. Le bouton de retrait efface la participation en ligne du profil et ses scores. Une connexion au même compte sur un autre appareil ne transfère pas la sauvegarde locale.

Le service app/api/ranking utilise la base D1 liée à DB et l’identité vérifiée par l’hébergement. Chaque résultat est lié à un départ et contrôlé par rapport aux bornes du parcours et au temps écoulé. La simulation reste sur le client. Le serveur ne rejoue pas les descentes. Sur un hébergement indépendant, remplacer la couche d’identité par une authentification vérifiée côté serveur avant d’ouvrir les écritures.

## Son et logo

Le jeu lit un morceau à la fois depuis public/music, après une interaction. Les réglages du profil séparent la musique des effets. Les partitions et les scripts de synthèse des deux créations originales sont dans compositions. Les deux enregistrements de Kevin MacLeod, « Cipher » et « Funk Game Loop », sont sous CC BY 4.0. Les attributions et les modifications figurent dans public/licenses/musique.txt. Les illustrations, dont le logo public/icons/glisse-alpine.png, ont été générées pour ce projet.

## Compilation et vérification

Utiliser Node.js 24, npm et le répertoire racine. L’archive téléchargeable contient un identifiant de projet local dans .openai/hosting.json. Les ressources de public, à l’exception des fichiers produits par le script de compilation et des archives, sont à conserver.

```sh
npm ci
npm --prefix game ci
npm run bundle
npm test
npm run test:progression
npm run build
```

La commande npm test vérifie aussi les profils et le classement à l’aide d’une base SQLite en mémoire. La commande npm run test:progression simule 14 stratégies sur les 46 variantes.

Pour une base locale neuve, exécuter une fois la migration après la compilation.

```sh
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_shocking_red_skull.sql
npm run dev
```

Ouvrir l’adresse indiquée par le serveur. Pour tester sur une tablette, utiliser une origine HTTPS. Les réglages indiquent le moteur sélectionné au démarrage de la course. Relancer npm run bundle après modification des modules du jeu. Le script scripts/archives.sh prépare les archives du jeu et des partitions avec zip.

## Utilisation

Choisir une piste, puis toucher Jouer. Les virages se font en déplaçant le curseur horizontal. Maintenir Frein pour ralentir. Toucher Saut pour franchir un rocher. Les zones bleues à chevrons accélèrent la planche. Les records de temps et d’étoiles sont enregistrés indépendamment dans le navigateur. Au clavier, utiliser les flèches gauche et droite, la flèche bas pour freiner, la barre d’espace pour sauter et Échap pour mettre en pause.

Maintenir Saut pour un 360° ou glisser rapidement vers le haut pour un salto. Un deuxième appui en l’air ou la touche F lance également un salto. Un 360° réussi rapporte 360 points et un salto 600 points. Le multiplicateur augmente si deux réceptions réussies sont séparées de moins de quatre secondes, dans la limite de cinq. Un raccourci franchi au milieu vaut 250 points. Le temps et les points sont suivis séparément pour chaque mode.

Ajouter #plan à l’adresse ouvre la carte. Ajouter ?course=bunny-hill#plan présélectionne Bunny Hill. Les identifiants reconnus correspondent aux noms des dossiers de public/course.

## Crédits du moteur en amont

- TuxRacer.js — Jan Ebbe.
- Extreme Tux Racer — Steven Bell, Kristian Picon, Nicosmos, R. Niehoff, Philipp Kloke et Marko Lindqvist.
- Tux Racer — Eric Hall, Jasmin Patry, Mark Riddell, Patrick Gilhuly, Rick Knowles et Vincent Ma.
