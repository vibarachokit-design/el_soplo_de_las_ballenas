/* Service worker de la demo de Soplo (generado por tools/build_pwa.py; no editar a mano). */
const VERSION = '6cdf8e7f40ce';
const PREFIX = 'soplo-demo-';   // cada versión borra solo sus propias copias
const CACHE = PREFIX + VERSION;
const FONTS = PREFIX + 'fuentes';
const CORE = [
"./",
"assets/barcos/granelero_detenido.webp",
"assets/barcos/granelero_lento_estela_corta.webp",
"assets/barcos/granelero_rapido_estela_larga.webp",
"assets/barcos/lancha_jugador_detenido.webp",
"assets/barcos/lancha_jugador_lento_estela_corta.webp",
"assets/barcos/lancha_jugador_rapido_estela_larga.webp",
"assets/barcos/pesquero_detenido.webp",
"assets/barcos/pesquero_lento_estela_corta.webp",
"assets/barcos/pesquero_rapido_estela_larga.webp",
"assets/barcos/portacontenedores_detenido.webp",
"assets/barcos/portacontenedores_lento_estela_corta.webp",
"assets/barcos/portacontenedores_rapido_estela_larga.webp",
"assets/bg/baranda.webp",
"assets/bg/binoculares.webp",
"assets/bg/cielo.webp",
"assets/bg/mapa.webp",
"assets/bg/mar.webp",
"assets/bg/particulas.webp",
"assets/bg/sub_fondo.webp",
"assets/bg/sub_lejano.webp",
"assets/bg/sub_superficie.webp",
"assets/icons/barco_lento.webp",
"assets/icons/binoculares.webp",
"assets/icons/camara.webp",
"assets/icons/catalogo.webp",
"assets/icons/cola.webp",
"assets/icons/corazon_ballena.webp",
"assets/icons/krill.webp",
"assets/icons/soplo.webp",
"assets/items/anchovetas.webp",
"assets/items/bolsa.webp",
"assets/items/botellas.webp",
"assets/items/boya.webp",
"assets/items/krill.webp",
"assets/items/red.webp",
"assets/items/surgencia.webp",
"assets/screens/cap1.webp",
"assets/screens/cap2.webp",
"assets/screens/cap3.webp",
"assets/screens/completado.webp",
"assets/screens/sabias_barbas.webp",
"assets/screens/sabias_barco_lento.webp",
"assets/screens/sabias_distancia.webp",
"assets/screens/sabias_foto_id.webp",
"assets/screens/sabias_mandibula.webp",
"assets/screens/sabias_surgencia.webp",
"assets/screens/titulo.webp",
"assets/sprites/aletas.webp",
"assets/sprites/alimentarse.webp",
"assets/sprites/ballena_arriba.webp",
"assets/sprites/ballena_sumergida.webp",
"assets/sprites/estados.webp",
"assets/sprites/nadar.webp",
"assets/sprites/siluetas.webp",
"assets/sprites/soplos.webp",
"assets/ui/barra_energia.webp",
"assets/ui/emblema.webp",
"assets/ui/medidor_aire.webp",
"assets/ui/velocimetro.webp",
"game.js",
"icons/apple-touch-icon.png",
"icons/favicon-64.png",
"icons/icon-192.png",
"icons/icon-512.png",
"icons/icon-maskable-512.png",
"index.html",
"manifest.webmanifest"
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith(PREFIX) && k !== CACHE && k !== FONTS) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Tipografía de Google: se guarda la primera vez para que el juego se vea igual sin internet.
  if (url.host === 'fonts.googleapis.com' || url.host === 'fonts.gstatic.com') {
    e.respondWith(caches.open(FONTS).then(async (c) => {
      const hit = await c.match(req);
      const net = fetch(req).then((res) => { if (res.ok || res.type === 'opaque') c.put(req, res.clone()); return res; });
      return hit || net;
    }));
    return;
  }
  if (url.origin !== location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(() => caches.match('./index.html')));
    return;
  }
  // Código: primero la red (siempre la versión nueva), la copia guardada solo sin conexión.
  if (/\.(js|webmanifest)$/.test(url.pathname)) {
    e.respondWith(fetch(req).then((res) => {
      if (res.ok) caches.open(CACHE).then((c) => c.put(req.url.split('?')[0], res.clone()));
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true })));
    return;
  }
  // Imágenes: la copia guardada primero.
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req)));
});
