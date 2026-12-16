# Companion Atlas

La portada usa un mapa vectorial original, una jerarquía renovada y un resumen de campañas, personajes y sesiones. La barra lateral agrupa los mismos controles en Biblioteca, Campaña, Durante la partida y Archivo y dirección. Los IDs, acciones, datos y temas de campaña se conservan.

## Dependencia opcional de presentación

[Motion mini](https://motion.dev/docs/animate) se usa solo para una entrada del mapa. Se importa dinámicamente cuando es visible y el sistema no solicita movimiento reducido. Si falla la carga, el SVG y la interfaz siguen funcionando. No se usa CDN ni se añade un paso de construcción a Vercel.

El módulo vendorizado incluye Motion 12.23.12, Framer Motion 12.43.0, motion-dom 12.43.0 y motion-utils 12.39.0. Sus avisos MIT se conservan en `campaigns/vendor/MOTION-LICENSE.md`. Tras instalar esas versiones y esbuild 0.28.2 en un directorio de construcción separado, el archivo de entrada es `export { animate } from 'motion/mini'`; empaquetar con `esbuild entry.mjs --bundle --minify --format=esm --target=es2020 --outfile=motion-mini.mjs`.

## Exportación local del tablero

`Tablero → Exportar GIF` usa [gifenc 1.0.3](https://github.com/mattdesl/gifenc). El módulo ESM distribuido se acompaña de su licencia MIT en `campaigns/vendor/GIFENC-LICENSE.md`. Se carga únicamente al descargar, en un Worker con OffscreenCanvas. Cada descarga se genera en el navegador: no se envía ni se escribe información de la campaña.

Se exporta la estructura de hasta 60 nodos y 120 conexiones. El GIF no incluye nombres, notas, imágenes ni etiquetas de forma predeterminada. Si se solicita explícitamente, incluye solo los títulos y etiquetas que ya aparecen en el tablero, no su contenido interno. Con movimiento reducido genera un único cuadro.
