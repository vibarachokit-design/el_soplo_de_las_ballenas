"""Copia y optimiza el arte del kit procesado hacia demo/assets.

Uso (desde la carpeta demo):  python tools/build_assets.py
Lee ../Soplo_Arte_Kit/PNG y escribe assets/ en WebP (fondos y pantallas con pérdida,
sprites con alfa en calidad alta).
"""
from pathlib import Path
import shutil, sys
from PIL import Image

DEMO = Path(__file__).resolve().parent.parent
KIT = DEMO.parent / 'Soplo_Arte_Kit' / 'PNG'
OUT = DEMO / 'assets'

# destino: (origen relativo a KIT, ancho máximo o None, calidad)
FILES = {
    'bg/cielo': ('03_Escenarios/3.1a_costanera_cielo_1920x1080.png', 1280, 82),
    'bg/mar': ('03_Escenarios/3.1c_costanera_mar_1920x1280.png', None, 85),
    'bg/baranda': ('03_Escenarios/3.1d_costanera_primer_plano_1920x1080.png', 1280, 88),
    'bg/binoculares': ('03_Escenarios/3.2_overlay_binoculares_1920x1080.png', 1280, 90),
    'bg/sub_superficie': ('03_Escenarios/3.3a_submarino_superficie_franja.png', 1280, 85),
    'bg/sub_lejano': ('03_Escenarios/3.3b_submarino_lejano_1920x1080.png', 1280, 80),
    'bg/sub_fondo': ('03_Escenarios/3.3c_submarino_fondo_franja.png', 1280, 85),
    'bg/particulas': ('03_Escenarios/3.3d_submarino_particulas_1920x1080.png', 1280, 90),
    'bg/mapa': ('03_Escenarios/3.4_mapa_bahia_1920x1080.png', None, 85),
    'screens/titulo': ('08_Interfaz/8.4a_pantalla_titulo_1920x1080.png', 1280, 84),
    'screens/completado': ('08_Interfaz/8.4b_pantalla_capitulo_completado_1920x1080.png', 1280, 84),
    'screens/cap1': ('06_Capitulos/6.1_capitulo_1_primer_soplo_1920x1080.png', 1280, 84),
    'screens/cap2': ('06_Capitulos/6.2_capitulo_2_aguas_frias_1920x1080.png', 1280, 84),
    'screens/cap3': ('06_Capitulos/6.3_capitulo_3_barcos_lentos_1920x1080.png', 1280, 84),
    'screens/sabias_mandibula': ('09_Sabias_Que/9.1_sabias_mandibula_asimetrica_512.png', None, 86),
    'screens/sabias_barbas': ('09_Sabias_Que/9.2_sabias_barbas_512.png', None, 86),
    'screens/sabias_surgencia': ('09_Sabias_Que/9.3_sabias_surgencia_512.png', None, 86),
    'screens/sabias_distancia': ('09_Sabias_Que/9.5_sabias_distancia_avistamiento_512.png', None, 86),
    'screens/sabias_barco_lento': ('09_Sabias_Que/9.6_sabias_barco_lento_512.png', None, 86),
    'screens/sabias_foto_id': ('09_Sabias_Que/9.7_sabias_foto_identificacion_512.png', None, 86),
    'sprites/nadar': ('01_Protagonista/1.2_nadar_sheet_4096x256.png', None, 92),
    'sprites/alimentarse': ('01_Protagonista/1.3_alimentarse_sheet_1536x160.png', None, 92),
    'sprites/estados': ('01_Protagonista/1.5_estados_sheet_768x768.png', None, 90),
    'sprites/soplos': ('02_Soplos_Siluetas/2.1_soplos_especies_sheet_1280x1024.png', None, 92),
    'sprites/siluetas': ('02_Soplos_Siluetas/2.2_siluetas_lejanas_sheet_1024x1024.png', None, 92),
    'sprites/ballena_arriba': ('04_Alimento_Amenazas_Barcos/4.5_ballena_desde_arriba_sheet_768x640.png', None, 92),
    'sprites/ballena_sumergida': ('04_Alimento_Amenazas_Barcos/4.5_ballena_desde_arriba_sumergida.png', None, 90),
    'sprites/aletas': ('07_Catalogo/7.3_aletas_foto_id_sheet_1024x768.png', None, 92),
    'items/krill': ('04_Alimento_Amenazas_Barcos/4.1_alimento/krill_enjambre.png', None, 90),
    'items/anchovetas': ('04_Alimento_Amenazas_Barcos/4.1_alimento/anchovetas_cardumen.png', None, 90),
    'items/surgencia': ('04_Alimento_Amenazas_Barcos/4.1_alimento/surgencia.png', None, 90),
    'items/red': ('04_Alimento_Amenazas_Barcos/4.2_amenazas/red_a_la_deriva.png', 420, 90),
    'items/bolsa': ('04_Alimento_Amenazas_Barcos/4.2_amenazas/bolsa_plastica.png', 300, 90),
    'items/botellas': ('04_Alimento_Amenazas_Barcos/4.2_amenazas/botellas_y_cuerda.png', 300, 90),
    'items/boya': ('04_Alimento_Amenazas_Barcos/4.2_amenazas/boya_perdida.png', 200, 90),
    'ui/emblema': ('08_Interfaz/8.1_emblema_1024.png', 512, 92),
    'ui/barra_energia': ('08_Interfaz/8.2_hud/barra_energia_ballena.png', 600, 92),
    'ui/medidor_aire': ('08_Interfaz/8.2_hud/medidor_aire.png', 160, 92),
    'ui/velocimetro': ('08_Interfaz/8.2_hud/velocimetro_barco.png', 360, 92),
}
for boat in ['granelero', 'portacontenedores', 'pesquero', 'lancha_jugador']:
    for v in ['detenido', 'lento_estela_corta', 'rapido_estela_larga']:
        FILES[f'barcos/{boat}_{v}'] = (f'04_Alimento_Amenazas_Barcos/4.4_barcos_desde_arriba/{boat}_{v}.png', 260, 90)
for icon in ['binoculares', 'camara', 'corazon_ballena', 'krill', 'soplo', 'catalogo', 'barco_lento', 'cola']:
    FILES[f'icons/{icon}'] = (f'08_Interfaz/8.3_iconos_128/{icon}.png', None, 92)


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    if OUT.exists():
        shutil.rmtree(OUT)
    total = 0
    for dst, (src, maxw, q) in FILES.items():
        im = Image.open(KIT / src)
        im = im.convert('RGBA') if im.mode in ('RGBA', 'LA', 'P') else im.convert('RGB')
        if maxw and im.width > maxw:
            im = im.resize((maxw, round(im.height * maxw / im.width)), Image.Resampling.LANCZOS)
        p = OUT / f'{dst}.webp'
        p.parent.mkdir(parents=True, exist_ok=True)
        im.save(p, 'WEBP', quality=q, method=6, alpha_quality=95)
        total += p.stat().st_size
    print(f'{len(FILES)} archivos, {total / 1e6:.1f} MB')


if __name__ == '__main__':
    main()
