---
paths:
  - "server/**"
---

# Servidor y ECS

- bitECS **0.4**: componentes = objetos de arrays (`{x: [], y: []}`), `query(world, [A, B])`, `addComponent(world, eid, Comp)`. Nunca la API 0.3 (`defineComponent`, `defineQuery`).
- La lógica de juego va en sistemas (`server/ecs/systems.js`), que devuelven eventos; `game.js` solo orquesta conexiones, mensajes (`HANDLERS`) y persistencia; textos del log en `messages.js`; reglas D&D puras en `server/rules/`.
- Servidor autoritativo: validar todo lo que llega por WebSocket en `handleMessage` (tipos, rangos, longitud).
- Los `eid` se reciclan: comparar siempre el `ws` guardado con el recibido antes de actuar (`leavePlayer`, `handleMessage`).
- En `game.js` el mapa se importa como `gameMap` porque `world` es el mundo bitECS.
- Las entidades (jugadores, criaturas, montones) se envían por destinatario filtradas por FOV (`syncVisibility`), nunca con `broadcast`. Identificarlas por `Net.id`, no por eid.
- Si cambia el protocolo WebSocket, actualizar la tabla del README y `public/client.js` en el mismo cambio.
- Cambios en tablas de `db.js`: documentarlos en el README (sección Base de datos).
- Los sistemas devuelven eventos `{type, a, b, …, private?}`; para un tipo nuevo, agregar su texto en `FORMAT` (`messages.js`) y su color `.log-<kind>` en `style.css`. Cambios de título se detectan con `watchTitle` (en `train` y `grantXp`).
- La práctica se reparte en `attack()`: `train` (características) y `trainCompetence` (competencias que faltan, según `profile().missing`).
