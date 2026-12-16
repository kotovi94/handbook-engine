
# Relevo de personajes en D&D

En **Personajes → Traspasar PX**, el DM crea una ficha nueva para el mismo jugador. De forma predeterminada hereda los PX exactos; opcionalmente puede comenzar en el mínimo de su nivel. No se mezclan fichas existentes ni se copian la clase, el retrato, equipo o habilidades del personaje anterior.

El asistente separa ficha, apariencia y experiencia. El jugador no se puede cambiar. El retrato es opcional y la ficha tiene color propio. Si se interrumpe la subida de la apariencia, el relevo no se repite: se puede reintentar el retrato y color o editarlos luego.

El anterior queda marcado **Retirado** y conserva su ficha y sus acciones en sesiones anteriores. La lista de asistencia y el resumen de personajes activos excluyen a los retirados. Cada ficha muestra el vínculo con su sucesor o predecesor; por diseño no hay un botón para reactivar o borrar el historial del relevo. No se envía aviso a Discord.

Para campañas compartidas, se requiere una campaña con contraseña y desbloqueada. Aplicar la migración aditiva en `docs/supabase-character-succession.sql` antes de publicar. La operación vuelve a verificar el acceso y el saldo, realiza ambas escrituras en una transacción y rechaza reintentos que intenten retirar al mismo personaje otra vez. La función de base de datos solo está disponible al servidor. La prueba local sigue siendo optativa y usa fichas ficticias almacenadas en otro puerto.
