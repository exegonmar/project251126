---
paths:
  - "server/**"
---

# Servidor y ECS

- bitECS **0.4**: componentes = objetos de arrays (`{x: [], y: []}`), `query(world, [A, B])`, `addComponent(world, eid, Comp)`. Nunca la API 0.3 (`defineComponent`, `defineQuery`).
- La lógica de juego va en sistemas (`server/ecs/systems.js`); `game.js` solo orquesta conexiones y mensajes.
- Servidor autoritativo: validar todo lo que llega por WebSocket en `handleMessage` (tipos, rangos, longitud).
- Los `eid` se reciclan: comparar siempre el `ws` guardado con el recibido antes de actuar (`leavePlayer`, `handleMessage`).
- En `game.js` el mapa se importa como `gameMap` porque `world` es el mundo bitECS.
- Los jugadores se envían por destinatario filtrados por FOV (`syncVisibility`), nunca con `broadcast`.
- Si cambia el protocolo WebSocket, actualizar la tabla del README y `public/client.js` en el mismo cambio.
- Cambios en tablas de `db.js`: documentarlos en el README (sección Base de datos).
