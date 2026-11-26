# CLAUDE.md

Juego ASCII MMO en el navegador: Node + `ws` + `node:sqlite` + bitECS. Arquitectura y protocolo en `README.md`; no duplicarlos aquí.

## Reglas de trabajo (preferencias del usuario)
- Responder en español.
- **KISS**: solución mínima, sin abstracciones de más, sin dependencias nuevas salvo necesidad real.
- **No ejecutar comprobaciones, tests, builds ni arrancar el servidor**: las hace el usuario. Escribir el código y terminar indicando cómo probarlo.
- Cambios grandes: usar modo plan y preguntar lo ambiguo antes de implementar.
- **Documentar siempre**: cada cambio relevante actualiza `README.md` (módulos, protocolo, DB, tiles) y este archivo (convenciones/trampas nuevas), y la memoria del proyecto.

## Comandos
- `npm start`: servidor en :3000 (genera el mundo si no existe).
- `npm run generate [-- seed] [--size N --ocean N ...]`: regenera el mundo y resetea posiciones (cuentas se conservan). Con el servidor detenido.
- `npm run db -- backup|dump|restore <archivo>|revoke-sessions|list`: respaldo y restauración de la base (`scripts/db.js`).
- `npm run viewer [-- flags]`: visor en :3001; sin flags muestra el mundo guardado, con flags una vista previa en memoria.

## Convenciones del código
- ESM (`"type": "module"`), sin clases, sin bundler, sin TypeScript.
- bitECS **0.4**: componentes son objetos de arrays (`{x: [], y: []}`); `query(world, [A, B])`, `addComponent(world, eid, Comp)`. No usar la API de 0.3 (`defineComponent`, `defineQuery`).
- La lógica de juego va en sistemas (`server/ecs/systems.js`); `game.js` solo orquesta conexiones y mensajes.
- Los tiles se definen solo en `server/world/tiles.js` (id de 1 carácter); el cliente recibe el catálogo en `init`, no tiene tiles hardcodeados.
- El servidor es autoritativo: validar todo lo que llega por WebSocket (`handleMessage`).

## Trampas conocidas
- **Nunca commitear `data/` ni `backups/`**: contienen hashes de contraseñas y tokens de sesión. Ya se filtró una vez a GitHub (historial no reescrito; sesiones revocadas).
- `scripts/db.js` no importa `server/db.js` porque ese módulo abre la base al cargarse (y `restore` la reemplaza).
- `game.js` importa el objeto del mapa como `gameMap` porque `world` ya es el mundo bitECS.
- Los `eid` de bitECS se reciclan: por eso `leavePlayer`/`handleMessage` comparan el `ws` guardado con el recibido.
- El generador es determinista: no usar `Math.random()` dentro de `server/world/generate.js` (la seed aleatoria se elige en `map.js`/`scripts/generate.js`).
- Terminología de escalas: región 768 m (solo visor) > chunk 64 m > zona 16 m (`ZONE`, celda macro) > tile 1 m. No confundir `REGION` (768) con la zona.
- El visor (`scripts/viewer.js`) es de solo lectura: nunca llamar a `saveChunk`/`saveWorld` desde ahí.
- El mundo tiene dos niveles: macro (zonas de `ZONE`=16 m, `generate.js`) y tiles por chunk (`CHUNK`=64, `chunk.js`, bajo demanda). La lógica global va en el macro; `chunk.js` debe ser función pura de (macro, features, seed, cx, cy) sin mirar chunks vecinos.
- 1 tile = 1 m². Los ids de tile deben ser **ASCII de 1 carácter**: su código es el byte guardado en el chunk y el carácter enviado al cliente (latin1).
- El tamaño del mundo es múltiplo de 64 (lo redondea `generateWorld`).
- Los ríos macro se trazan con 4 vecinos; a escala de tiles su ancho (≥ 3 m) evita cruces en diagonal. Los ríos > 4 m solo se cruzan por vados.
- Ya no se sellan las regiones inalcanzables (las islas quedan como tierra): la conectividad la garantizan los pasos y los vados para la región del spawn.
- Un mundo guardado (meta + chunks ya visitados) no cambia si se edita el generador; mezclar chunks viejos y nuevos crea costuras: correr `npm run generate`.
- `public/fov.js` lo importan el cliente y el servidor (`server/ecs/systems.js`): ESM puro, sin dependencias ni APIs de Node/navegador. Debe seguir siendo **simétrico** (la visibilidad entre jugadores depende de eso).
- `client.js` es un módulo ES (`<script type="module">`): no hay globales.
- Los jugadores se envían filtrados por FOV (`syncVisibility` en `game.js`), nunca con `broadcast`. `broadcast` solo para chat y `online`.
- La regla de descarte de chunks (`KEEP_R` en `game.js`, `keep` en el cliente) debe ser la misma en ambos lados o el cliente se queda sin chunks.
- Cambiar `CHUNK`, `REGION` o los ids de tiles invalida los mundos guardados.

## Ideas pendientes (no implementadas)
- Caducidad de sesiones, límite de frecuencia de chat/login.
- Edición de tiles en juego (los chunks ya se guardan en la DB; bastaría `saveChunk` + avisar a los clientes).
