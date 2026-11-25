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
- `npm run generate [-- seed]`: regenera el mundo y resetea posiciones (cuentas se conservan). Con el servidor detenido.

## Convenciones del código
- ESM (`"type": "module"`), sin clases, sin bundler, sin TypeScript.
- bitECS **0.4**: componentes son objetos de arrays (`{x: [], y: []}`); `query(world, [A, B])`, `addComponent(world, eid, Comp)`. No usar la API de 0.3 (`defineComponent`, `defineQuery`).
- La lógica de juego va en sistemas (`server/ecs/systems.js`); `game.js` solo orquesta conexiones y mensajes.
- Los tiles se definen solo en `server/world/tiles.js` (id de 1 carácter); el cliente recibe el catálogo en `init`, no tiene tiles hardcodeados.
- El servidor es autoritativo: validar todo lo que llega por WebSocket (`handleMessage`).

## Trampas conocidas
- `game.js` importa el objeto del mapa como `gameMap` porque `world` ya es el mundo bitECS.
- Los `eid` de bitECS se reciclan: por eso `leavePlayer`/`handleMessage` comparan el `ws` guardado con el recibido.
- El generador es determinista: no usar `Math.random()` dentro de `server/world/generate.js` (la seed aleatoria se elige en `map.js`/`scripts/generate.js`).
- Los ríos se trazan con 4 vecinos a propósito (el movimiento permite diagonales sin "corner cutting"; con 8 vecinos se podrían cruzar).
- Un mundo ya guardado en `data/game.db` no cambia si se edita el generador: hay que correr `npm run generate`.
- Cambiar el tamaño del mundo o los ids de tiles invalida los mundos guardados.

## Ideas pendientes (no implementadas)
- Caducidad de sesiones, límite de frecuencia de chat/login.
- Enviar el mapa por trozos si el mundo crece (p. ej. 816×816).
