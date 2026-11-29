# Dashboard des ventes de jeux vidéo (D3.js)

**Démo en ligne : https://momod0u.github.io/video-game-sales-dashboard/***

Tableau de bord interactif sur les 100 jeux vidéo les plus vendus, regroupés par plateforme. Les ventes sont en millions d'exemplaires.

Projet de visualisation de données réalisé en HTML, CSS et JavaScript avec D3.js, sans framework. Il est parti d'un exercice d'examen, que j'ai ensuite repris pour en faire un vrai projet.

## Ce que fait le dashboard

- Un diagramme en barres des ventes par plateforme, trié du plus grand au plus petit
- Un diagramme en anneau de la répartition des ventes
- Un treemap : un rectangle par jeu, dont la surface est proportionnelle aux ventes
- Un classement des 10 meilleurs jeux
- Quatre indicateurs : nombre de jeux, nombre de plateformes, exemplaires vendus, meilleure vente
- Filtres : choix d'une plateforme (liste, clic sur un graphique ou sur la légende) et recherche d'un jeu par son nom. Tout se met à jour en même temps.
- Infobulle au survol de chaque graphique
- Affichage adapté au téléphone et thème clair ou sombre selon l'appareil

## Choix de conception

- Chaque plateforme garde la même couleur dans tous les graphiques. Seules les 7 plateformes les plus vendues ont une couleur, les autres sont en gris (au-delà de 7 couleurs, on ne distingue plus rien).
- Les barres sont triées et étiquetées directement, sans légende à consulter.
- Les graphiques se redessinent selon la largeur de l'écran.

## Technologies

HTML, CSS, JavaScript et D3.js (version 7).

## Données

Fichier JSON public de freeCodeCamp : [Video Game Sales Data](https://cdn.freecodecamp.org/testable-projects-fcc/data/tree_map/video-game-sales-data.json).

La page cherche d'abord le fichier `data/video-game-sales-data.json` dans le projet, puis l'adresse d'origine si elle ne le trouve pas.

## Lancer le projet

Le plus simple est de l'ouvrir avec un petit serveur local, depuis le dossier du projet :

```bash
python -m http.server 8000
```

Puis ouvrir http://localhost:8000 dans le navigateur. Une connexion internet est nécessaire pour charger D3.js.

## Structure

- `index.html` : la page
- `css/style.css` : styles et couleurs
- `js/main.js` : chargement des données, filtres et graphiques
