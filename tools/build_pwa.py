"""Genera los íconos, manifest.webmanifest y sw.js para instalar la demo como app y jugar sin internet.

Ejecutar después de cualquier cambio en la demo:  python tools/build_pwa.py   (desde la carpeta demo)
La versión cambia sola cuando cambia cualquier archivo, y así los dispositivos instalados se actualizan.
"""
from pathlib import Path
import hashlib, json, re
from PIL import Image

DEMO = Path(__file__).resolve().parent.parent
EMBLEM = DEMO.parent / 'Soplo_Arte_Kit' / 'PNG' / '08_Interfaz' / '8.1_emblema_1024.png'
SKIP_DIRS = {'tools', '.git', '.claude'}
SKIP_FILES = {'README.md', 'sw.js'}
BG = (14, 76, 110, 255)   # #0E4C6E

MANIFEST = {
    'name': 'Soplo · Ballenas de Mejillones (demo)',
    'short_name': 'Soplo',
    'description': 'Demo del juego educativo Soplo: aprende a reconocer y cuidar las ballenas de la bahía de Mejillones.',
    'lang': 'es',
    'start_url': './',
    'scope': './',
    'display': 'fullscreen',
    'display_override': ['fullscreen', 'standalone'],
    'orientation': 'landscape',
    'background_color': '#08202d',
    'theme_color': '#0E4C6E',
    'categories': ['games', 'education'],
    'icons': [
        {'src': 'icons/icon-192.png', 'sizes': '192x192', 'type': 'image/png', 'purpose': 'any'},
        {'src': 'icons/icon-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'any'},
        {'src': 'icons/icon-maskable-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'maskable'},
    ],
}

SW = r"""/* Service worker de la demo de Soplo (generado por tools/build_pwa.py; no editar a mano). */
const VERSION = '__VERSION__';
const PREFIX = 'soplo-demo-';   // cada versión borra solo sus propias copias
const CACHE = PREFIX + VERSION;
const FONTS = PREFIX + 'fuentes';
const CORE = __CORE__;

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
"""


def icons():
    out = DEMO / 'icons'
    out.mkdir(exist_ok=True)
    em = Image.open(EMBLEM).convert('RGBA')
    em = em.crop(em.getbbox())

    def on_bg(size, frac, bg):
        canvas = Image.new('RGBA', (size, size), bg)
        s = round(size * frac)
        e = em.copy(); e.thumbnail((s, s), Image.Resampling.LANCZOS)
        canvas.alpha_composite(e, ((size - e.width) // 2, (size - e.height) // 2))
        return canvas

    clear = (0, 0, 0, 0)
    on_bg(192, 0.98, clear).save(out / 'icon-192.png', optimize=True)
    on_bg(512, 0.98, clear).save(out / 'icon-512.png', optimize=True)
    on_bg(512, 0.78, BG).save(out / 'icon-maskable-512.png', optimize=True)   # zona segura: 80 % central
    on_bg(180, 0.88, BG).convert('RGB').save(out / 'apple-touch-icon.png', optimize=True)
    on_bg(64, 1.0, clear).save(out / 'favicon-64.png', optimize=True)


def main():
    icons()
    (DEMO / 'manifest.webmanifest').write_text(json.dumps(MANIFEST, ensure_ascii=False, indent=2), encoding='utf-8')
    files = []
    for p in sorted(DEMO.rglob('*')):
        rel = p.relative_to(DEMO)
        if p.is_file() and rel.parts[0] not in SKIP_DIRS and p.name not in SKIP_FILES:
            files.append(rel.as_posix())
    h = hashlib.sha256()
    for f in files:
        data = (DEMO / f).read_bytes()
        if f == 'index.html':   # la versión que se escribe en index.html no cuenta para el cálculo
            data = re.sub(rb'\?v=[0-9a-f]+', b'', data)
        h.update(f.encode()); h.update(data)
    version = h.hexdigest()[:12]
    # El script lleva la versión en su dirección para que el navegador nunca use una copia vieja.
    idx = DEMO / 'index.html'
    html = re.sub(r'src="game\.js(\?v=[0-9a-f]+)?"', f'src="game.js?v={version}"', idx.read_text(encoding='utf-8'))
    idx.write_text(html, encoding='utf-8')
    core = ['./'] + files
    sw = SW.replace('__VERSION__', version).replace('__CORE__', json.dumps(core, indent=0))
    (DEMO / 'sw.js').write_text(sw, encoding='utf-8')
    size = sum((DEMO / f).stat().st_size for f in files) / 1e6
    print(f'sw.js versión {version}: {len(core)} archivos ({size:.1f} MB)')


if __name__ == '__main__':
    main()
