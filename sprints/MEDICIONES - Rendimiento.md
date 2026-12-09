# Mediciones de rendimiento (sprint #18)

Cifras de `/perf` (issue #19) para decidir qué issues del sprint hacen falta (#21 paso inmediato, #24 transacción por tick, #25 grilla de visibilidad). Cada medición nueva va abajo, con fecha, dónde se tomó y cómo.

## 2026-12-09 · Arena, en local (línea de base)

**Cómo**: `npm run arena` (mundo de 128×128, base vacía) en la misma máquina, con bots por WebSocket que hacen lo mismo que el cliente: un `move` cada 50 ms mientras caminan y un `ping` por segundo. Sin red de por medio: el ping es solo el ida y vuelta local.

**Ojo: esto es un piso, no la respuesta.** El mundo es chico, la base está vacía, no hay fauna ni ciudad y no hay red real. Antes de descartar #21, #24 o #25, repetir `/perf` en `npm start` (mundo grande, base con datos) y, si se puede, en producción con jugadores reales.

| Escenario | Tick p50 | Tick p99 | Tick máx | SQLite/tick (media · p99) | Lag del event loop (p50 · p99 · máx) | Enviado | Ping |
|---|---|---|---|---|---|---|---|
| 2 jugadores, arranque (8 s) | 0,5 ms | 28,0 ms | 28,0 ms | 0,1 · 8,3 ms | 1,1 · 4,0 · 33,2 ms | 39,1 KB/s (incluye `init` y chunks) | 1–2 ms |
| 10 jugadores caminando sin parar (60 s) | 2,7 ms | 10,8 ms | 41,7 ms | 0,0 · 1,2 ms | 1,1 · 3,8 · 41,7 ms | 32,1 KB/s (~3,2 KB/s por jugador) | 1–2 ms |
| 10 jugadores quietos (30 s) | 1,4 ms | 9,2 ms | 35,3 ms | 0,0 · 1,0 ms | 1,1 · 1,7 · 10,4 ms | 14,5 KB/s (~1,5 KB/s por jugador) | 2–3 ms |

(Tick = ventana de los últimos 600 ticks: la fila "quietos" incluye los 30 s finales de la anterior.)

**Lectura**:
- El tick usa entre 1 % y 3 % de sus 100 ms (p50), y menos de 11 % en p99. En la arena, el tick no es el cuello de botella. Los picos de 30–40 ms son aislados (arranque, entrada de jugadores).
- SQLite casi no pesa: unos 18 ms en total en 60 s con 10 jugadores caminando. No justifica #24 con estas cifras, pero la arena tiene la base vacía.
- Con ping local, la latencia que se siente sale sobre todo de esperar al tick (hasta 100 ms por paso), no del procesamiento. Eso apunta a #21 (paso inmediato) y #23 (predicción) más que a optimizar el tick.
- `/lag` funciona como simulador: con 500 ms el ping medido fue de 502 ms y con 800 ms (sobre otro jugador), de 803 ms, sin desordenar mensajes.

**Prueba funcional de #19** (automática, con bots): ping/pong con el mismo `ts`, «? ms» antes del primer ping, `/lag` 500/0/sin número/3000/abc/@otro, `(+N /lag)` en `/perf`, posición guardada al salir y volver (las sentencias de la DB envueltas siguen funcionando). Sin errores en la consola del servidor. No se probó: el panel del navegador (color amarillo > 200 ms), `/perf` y `/lag` rechazados a un jugador sin rol admin (en la arena todos son admin; se probó después en el mundo local) y el lobby por inactividad.

**Corrección hecha al medir**: el lag del event loop daba ~11 ms con el servidor ocioso, porque `monitorEventLoopDelay` suma su resolución (10 ms) a cada medida. `/perf` ahora la resta (`LOOP_RES`).

## 2026-12-09 · Mundo local (copia de `data/game.db`)

**Cómo**: copia de la base del usuario (`VACUUM INTO`, sin tocar el original) servida en `:3004` como el juego normal (sin `ARENA`): mundo de 13056×13056 (semilla 1156365283, 46 chunks guardados al empezar), con fauna, ciudad costera y NPC. Seis bots guerreros que aparecen en el embarcadero (12549, 3884), un `ping` por segundo. Cada escenario dura 45 s, entre dos `/perf`.

| Escenario | Tick p50 | Tick p99 | Tick máx | SQLite/tick (media · p99 · máx) | Lag del event loop (p50 · p99 · máx) | Enviado | Entidades con red |
|---|---|---|---|---|---|---|---|
| 6 caminando al azar en la ciudad | 2,9 ms | 12,1 ms | 21,5 ms | 0,0 · 0,8 · 1,0 ms | 1,1 · 6,1 · 12,6 ms | 45,7 KB/s (~7,6 KB/s por jugador) | 183 |
| 6 en línea recta, 3 de ellos llevados a 300–400 m tierra adentro (**sin verificar que caminaran**: ver abajo) | 6,6 ms | 32,2 ms | 36,8 ms | 0,0 · 0,9 · 4,1 ms | 1,1 · 19,1 · 34,3 ms | 28,2 KB/s | 712 |
| **Explorando, verificado** (repetido con otra copia): los 6 llevados a 300–600 m tierra adentro, caminando en línea recta y cambiando de rumbo al trabarse; recorrieron 8–145 casillas cada uno y se guardaron 15 chunks nuevos (148 → 163) | 9,0 ms | 52,0 ms | 67,2 ms | 0,0 · 1,1 · 4,9 ms | 1,0 · 37,8 · 65,6 ms | 20,3 KB/s | 1240 |
| 6 quietos (tras explorar) | 12,4 ms | 35,0 ms | 46,9 ms | 0,0 · 0,6 · 1,6 ms | 1,1 · 23,0 · 40,8 ms | 11,9 KB/s | 725 |
| 1 jugador (fantasma) en el embarcadero, 60 s | 5,0 ms | 29,5 ms | 33,8 ms | 0,0 · 1,0 · 1,8 ms | 1,1 · 17,6 · 30,4 ms | 0,1 KB/s | 159 |

El primer «explorando» no comprobó que los bots se movieran (el que medía avanzó 0 casillas y no se pudo leer la posición de los demás, porque `/pos` es de mod). Se repitió con el admin leyendo `/pos` de cada uno cada 3 s: esa es la fila «verificado», la que vale.

**Lectura**:
- En el mundo real, el tick cuesta de 2 a 10 veces más que en la arena, y lo que lo sube son **las entidades**, no los jugadores: al llevar bots lejos de la ciudad, la fauna de sus áreas activas pasó de 183 a 725 entidades con red y el p50 subió de 3 a 12 ms, **con los bots quietos**. Explorando de verdad, con 1240 entidades, el p99 llegó a 52 ms y el máximo a 67 ms: más de la mitad del tick de 100 ms.
- La ciudad sola (NPC, guardias, vendedores) mantiene el tick en unos 5 ms p50 con un solo jugador conectado.
- SQLite sigue sin pesar: como mucho 4,9 ms en un tick y 20 ms en total en 45 s explorando de verdad, con 15 chunks nuevos guardados. Con estas cifras, **#24 (transacción por tick) no hace falta todavía**.
- Lo que crece es el p99 del event loop (hasta 38 ms explorando, máximo 66 ms): son los ticks pesados (IA de la fauna), que frenan durante ese rato los mensajes entrantes. Si la fauna sigue creciendo con más jugadores en zonas distintas, eso es lo primero a mirar (perfilar `aiSystem`/`faunaSystem` y `syncVisibility`, que es lo de #25).
- En la ciudad se envían ~7,6 KB/s por jugador (el doble que en la arena: hay mucho más para ver); es lo que mide #26.
- La latencia que se siente sigue saliendo de esperar al tick (hasta 100 ms por paso) → #21 y #23 siguen siendo lo que más se nota.

**Prueba funcional**: `/perf` y `/lag` **rechazados a un jugador** sin rol admin («/perf es solo para administradores.»); con `/lag 300 @medir6` solo ese jugador marcó 302 ms y el resto 2 ms. Sin errores en la consola del servidor. Detalle de la prueba: un bot murió (quedó fantasma) junto al embarcadero, cosa del juego (agua o fauna), no del servidor.
