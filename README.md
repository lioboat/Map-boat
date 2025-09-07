# Lac Nav (Web) — Netlify
App GPS marin minimaliste pour les lacs suisses, prête à être déployée sur Netlify.

## Déploiement rapide
1. Crée un nouveau site sur Netlify et **glisse-dépose** ce dossier (ou connecte un repo).
2. Aucun build requis (site statique). La carte utilise MapLibre et un style public.

## Utilisation
- Clique sur la carte pour poser un **waypoint** (affiche distance et relèvement).
- Bouton **Ma position** pour te recentrer (autorise la géolocalisation).
- **Effacer WP** pour supprimer le waypoint.

## Personnalisation (optionnel)
- Remplace `STYLE_URL` dans `app.js` par ton style MapLibre (ou ton serveur de tuiles).
- Ajoute des couches GeoJSON (zones protégées, roselières…) via `map.addSource`/`map.addLayer`.
- Tu peux servir des tuiles vectorielles **PMTiles** en local/CDN et les charger avec maplibre-plugins.

## Limitations
- La vitesse et le cap dépendent des capteurs du device (browsers mobiles : ok, desktop : limité).
- Les tuiles de démo ne sont pas nautiques. Remplacer par un style nautique adapté.
