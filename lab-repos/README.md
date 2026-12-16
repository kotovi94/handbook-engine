# Laboratorio visual · D20 Travesías

Prototipo aislado de los 14 repos de referencia. Usar `/lab-repos/` en la vista previa de esta rama. No incorpora las bibliotecas al Companion ni toca la configuración de producción. Los casos usan ejemplos ficticios y no solicitan datos a las rutas de campaña.

- **Movimiento:** Motion, Anime.js, Shifty, TweenJS y Ola se ejecutan en el navegador.
- **Interfaz y gráficos:** AffectUI, Lottie-web, Konva y Two.js se cargan por separado al abrir cada muestra. Lume se ejecutó localmente en Chromium; la ficha presenta el resultado y la prueba reproducible sin redistribuir su paquete WebGL.
- **Exportación:** gifenc 1.0.3 codifica un GIF ficticio en el navegador. No reutiliza la función de exportación de tablero descartada.
- **Producción:** Remotion Skills es una colección de guías, no un motor. Se verificó su receta de interpolación recortada en Remotion 4.0.550. Se verificó `easeInOutCubic` de Motion Canvas 3.17.2 y se ejecutó la curva `smootherstep` publicada de Manim 0.22.1 en Python. Los paneles grafican los valores de esas pruebas, no fingen mostrar renders. El render completo de Manim quedó bloqueado por dependencias nativas de Cairo/Pango no disponibles en el entorno. No se abrió el editor ni se exportó video con Motion Canvas.

Las muestras de movimiento tienen versiones fijadas en `vendor/motion-versions.json`. Los avisos de licencia están junto a los módulos y en `graphics/LICENSES.md`. Cada ficha enlaza a su repositorio original.
