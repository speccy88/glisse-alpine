# Musique de Glisse alpine

## Menu de la station

La boucle de 32 mesures dure 67,584 secondes. Le fichier station-menu.mid permet de modifier les parties dans un séquenceur. La grille d’accords et les notes sont dans station-menu.md. Le script station-menu.py contient la partition et les définitions des instruments.

## Descente alpine

La partition, les instruments et le mixage sont dans descent.py. La boucle comporte 48 mesures à 144 battements par minute. Le fichier descent.mp3 est distribué dans le jeu sous le nom descente.mp3.

## Reproduction

Les deux morceaux sont entièrement synthétisés. Les scripts nécessitent Python 3, NumPy, SciPy et FFmpeg avec libmp3lame. Exécuter les commandes suivantes dans une copie du répertoire. Le premier script régénère aussi le MIDI et la grille.

```sh
python3 -m pip install numpy scipy
python3 station-menu.py
python3 descent.py
```

## Licences

Les deux compositions, les partitions, les enregistrements et le script station-menu.py sont sous [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/deed.fr). Le script descent.py est sous GNU GPL version 2. Le texte est dans LICENSE.

Les morceaux de Kevin MacLeod disponibles dans les réglages du jeu relèvent de la licence CC BY 4.0. Leurs crédits figurent dans le fichier public/licenses/musique.txt du jeu complet.
