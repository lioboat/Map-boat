// GPS marine web app (Netlify) — with fallback if the vector style fails
const START = [6.8449, 46.8515]; // [lng, lat]
const STYLE_URL = "https://demotiles.maplibre.org/style.json"; // replace with your own when ready

let map, watchId = null;
let current = null;
let waypoint = null;
let wpMarker = null;

function toast(msg, ms=2500) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.hidden = false;
  setTimeout(()=> t.hidden = true, ms);
}

function haversine(a, b) {
  const R = 6371000;
  const toRad = d => d * Math.PI / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat/2)**2 + Math.cos(lat1)*Math.cos(lat2)*Math.sin(dLon/2)**2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
function bearingTo(a, b) {
  const φ1 = a.lat * Math.PI/180;
  const φ2 = b.lat * Math.PI/180;
  const λ1 = a.lng * Math.PI/180;
  const λ2 = b.lng * Math.PI/180;
  const y = Math.sin(λ2-λ1) * Math.cos(φ2);
  const x = Math.cos(φ1)*Math.sin(φ2) - Math.sin(φ1)*Math.cos(φ2)*Math.cos(λ2-λ1);
  const brng = Math.atan2(y, x) * 180 / Math.PI;
  return (brng + 360) % 360;
}
function fmt(n, digits=1) { return (n==null || !isFinite(n)) ? "—" : n.toFixed(digits); }

function updateHUD() {
  const sp = document.getElementById('speed');
  const br = document.getElementById('bearing');
  sp.textContent = current?.speed ? fmt(current.speed * 3.6) : "—";
  br.textContent = (current?.heading!=null && isFinite(current.heading)) ? fmt(current.heading,0) : "—";

  const wpDistBox = document.getElementById('wpDistBox');
  const wpBrgBox  = document.getElementById('wpBrgBox');
  if (waypoint && current) {
    const dist = haversine(current, waypoint);
    const brg = bearingTo(current, waypoint);
    document.getElementById('wpDist').textContent = Math.round(dist);
    document.getElementById('wpBrg').textContent = Math.round(brg);
    wpDistBox.style.display = 'flex';
    wpBrgBox.style.display  = 'flex';
  } else {
    wpDistBox.style.display = 'none';
    wpBrgBox.style.display  = 'none';
  }
}

function ensureGeolocation() {
  if (!('geolocation' in navigator)) { toast('Géolocalisation non supportée.'); return false; }
  if (location.protocol !== 'https:' && location.hostname !== 'localhost') {
    toast('La localisation nécessite HTTPS (Netlify fournit HTTPS).');
  }
  return true;
}
function startWatch() {
  if (!ensureGeolocation()) return;
  if (watchId !== null) return;
  watchId = navigator.geolocation.watchPosition(pos => {
    const c = pos.coords;
    current = { lng: c.longitude, lat: c.latitude, speed: c.speed, heading: c.heading };
    updateHUD();
    if (map) {
      map.flyTo({ center: [current.lng, current.lat], zoom: Math.max(map.getZoom(), 13) });
    }
  }, err => {
    console.warn(err);
    toast('Autorise la géolocalisation dans le navigateur.');
  }, { enableHighAccuracy: true, maximumAge: 1000, timeout: 15000 });
}

function setWaypoint(lngLat) {
  waypoint = { lng: lngLat.lng, lat: lngLat.lat };
  if (!wpMarker) {
    wpMarker = new maplibregl.Marker().setLngLat(lngLat).addTo(map);
  } else {
    wpMarker.setLngLat(lngLat);
  }
  updateHUD();
  toast('Waypoint défini.');
}
function clearWaypoint() { waypoint=null; if (wpMarker) { wpMarker.remove(); wpMarker=null; } updateHUD(); toast('Waypoint effacé.'); }
function recenter() { current ? map.flyTo({ center:[current.lng,current.lat], zoom:Math.max(map.getZoom(),14) }) : toast('Position inconnue.'); }

function buildRasterFallbackStyle() {
  // Simple OSM raster fallback with correct attribution (for demo/testing only)
  return {
    "version": 8,
    "name": "OSM Raster Fallback",
    "sources": {
      "osm": {
        "type": "raster",
        "tiles": ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
        "tileSize": 256,
        "attribution": "© OpenStreetMap contributors"
      }
    },
    "layers": [
      { "id":"bg", "type":"background", "paint": {"background-color":"#dbe9f6"} },
      { "id":"osm", "type":"raster", "source":"osm" }
    ]
  };
}

function initMap(styleStringOrObject) {
  map = new maplibregl.Map({
    container: 'map',
    style: styleStringOrObject,
    center: START,
    zoom: 12.5,
    attributionControl: true
  });

  map.addControl(new maplibregl.NavigationControl({ visualizePitch: false }), 'top-right');
  map.addControl(new maplibregl.GeolocateControl({
    positionOptions: { enableHighAccuracy: true },
    trackUserLocation: true,
    showUserHeading: true
  }), 'top-right');

  map.on('load', () => { startWatch(); });

  map.on('error', (e) => {
    console.error('Map error:', e && e.error);
    if (e && e.error && String(e.error).match(/Failed to fetch|404|SSL|CORS/i)) {
      toast('Style indisponible, bascule en fond OSM…');
      try {
        map.setStyle(buildRasterFallbackStyle());
      } catch (_) {}
    }
  });

  map.on('click', (e) => setWaypoint(e.lngLat));
}

function webglSupported() {
  try {
    const canvas = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')));
  } catch (_) { return false; }
}

function init() {
  if (!webglSupported()) {
    toast('WebGL non supporté par ce device/navigateur.');
    return;
  }
  // First try vector style URL; if it fails to fetch, fall back
  fetch(STYLE_URL, { mode: 'cors' }).then(r => {
    if (!r.ok) throw new Error('Style HTTP ' + r.status);
    return r.json();
  }).then(json => initMap(json))
    .catch(err => {
      console.warn('Style fetch failed, falling back to raster:', err);
      initMap(buildRasterFallbackStyle());
      toast('Style vector indisponible — fond OSM de secours.');
    });

  document.getElementById('btnClearWp').addEventListener('click', clearWaypoint);
  document.getElementById('btnMyPos').addEventListener('click', recenter);

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(()=>{});
  }
}
window.addEventListener('DOMContentLoaded', init);
