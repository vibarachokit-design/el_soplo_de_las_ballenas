# Soplo — demo (capítulos 1 a 3)

Juego educativo sobre las ballenas de la bahía de Mejillones. HTML5 canvas sin dependencias ni compilación.

## Jugar en el computador

Desde `C:\Claude`:

```
py -m http.server 8124 --directory juego-ballenas/demo
```

y abrir http://localhost:8124.

## Instalar como app

Al publicarla en un sitio con `https`, se puede instalar desde el navegador. En Android: menú › *Instalar app*. En iPhone: Compartir › *Agregar a inicio*. La primera vez descarga todo (unos 4 MB) y después funciona sin internet.

## Después de cambiar algo

1. Si cambió el arte del kit: `python tools/build_assets.py`. Copia y comprime las imágenes de `../Soplo_Arte_Kit/PNG` a `assets/`.
2. Siempre: `python tools/build_pwa.py`. Rehace los íconos, el manifest y `sw.js` con una versión nueva, para que los equipos que ya la instalaron se actualicen.

Los dos se corren desde esta carpeta.

## Archivos

- `index.html`, `game.js`: el juego.
- `assets/`: imágenes en WebP (las genera `build_assets.py`).
- `icons/`, `manifest.webmanifest`, `sw.js`: instalación y modo sin conexión (los genera `build_pwa.py`).
- Guardado local en el navegador, bajo la clave `soplo_demo_v1`.
