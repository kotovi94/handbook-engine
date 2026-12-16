
# Relevo de personajes (rama de prueba)

Un relevo crea un **personaje nuevo del mismo jugador** en la misma campaña de D&D. El DM puede escoger todos los PX o el mínimo del nivel actual. No se mezclan los saldos de dos personajes existentes.

El anterior se retira del grupo activo y queda visible con la etiqueta Retirado con su ficha y sus PX históricos. Las sesiones antiguas no se reescriben; las futuras no lo seleccionan. El sucesor conserva únicamente el progreso inicial acordado: ni equipo, clase, poderes, retrato ni ficha vinculada se copian. La ficha nueva puede participar y hacer un relevo más adelante, pero la retirada no puede iniciar otro.

La copia de prueba solo opera en localhost. Guarda la campaña local en una sola escritura y rechaza una vista previa desactualizada. No prueba, migra ni modifica campañas compartidas. Antes de publicar: operación de servidor autenticada en una sola transacción, control de concurrencia, protección contra doble envío, registro explícito, validación del estado al repartir en el servidor y reglas para reabrir un personaje o corregir PX antiguos. No automatizar avisos ni ejecutar transiciones reales por instalar la función.


En esta copia ejecuta node tools/relevo-preview.mjs y abre http://127.0.0.1:8921/. La muestra usa fichas ficticias y almacenamiento de navegador aislado por puerto.
