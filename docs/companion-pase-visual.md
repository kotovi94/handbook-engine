# Pase visual del Companion: referencias y decisiones

El Companion usa HTML, CSS y JavaScript. En este pase animamos cambios breves y usamos el SVG existente para hacer más legible el tablero. No se agregan dependencias ni se reescriben cálculos, guardado o arrastre.

| Referencia | Decisión |
| --- | --- |
| [AffectUI](https://github.com/flohoeller/affectui) | Tomar la idea de estados visibles (sección actual, foco y selección). Sus componentes React no encajan en esta app sin cambiar la arquitectura. |
| [Motion](https://github.com/motiondivision/motion), [Anime.js](https://github.com/juliangarnier/anime) | Usar como referencia para transiciones breves y no interrumpir la interacción; CSS nativo cubre este alcance. |
| [Shifty](https://github.com/jeremyckahn/shifty), [TweenJS](https://github.com/CreateJS/TweenJS), [Ola](https://github.com/franciscop/ola) | No sumar otros motores de interpolación; no se necesitan contadores animados ni bucles para estas mejoras. |
| [Konva](https://github.com/konvajs/konva), [Two.js](https://github.com/jonobr1/two.js) | Referencias para el tablero 2D; conservar su SVG actual y diferenciar enlaces relacionados sin cambiar coordenadas ni arrastre. |
| [Remotion Skills](https://github.com/remotion-dev/skills), [Motion Canvas](https://github.com/motion-canvas/motion-canvas), [Manim](https://github.com/ManimCommunity/manim), [gifenc](https://github.com/mattdesl/gifenc) | Reservar para exportaciones, GIF o material explicativo si surge esa necesidad; ninguno debe cargarse con la aplicación. |
| [Lottie-web](https://github.com/airbnb/lottie-web) | Solo reconsiderar si hay una ilustración animada real que necesite su reproductor. |
| [Lume](https://github.com/lume/lume) | No usar 3D donde un tablero 2D resuelve el trabajo y conserva sus interacciones. |

## Verificación

- Cambiar de sección con teclado: el elemento activo expone `aria-current`; se mantiene el foco visible.
- En el tablero, seleccionar un nodo, una conexión y limpiar la selección: las relaciones cambian de énfasis, pero las restantes siguen disponibles. El arrastre mantiene su geometría.
- Con movimiento reducido, no se anima la entrada ni el desplazamiento de navegación.
