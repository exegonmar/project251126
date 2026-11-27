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
- Los sistemas devuelven eventos `{type, a, b, …, private?}`; para un tipo nuevo, agregar su texto en `FORMAT` (`messages.js`) y su color `.log-<kind>` en `style.css`. Cambios de título se detectan con `watchTitle` (en `train`, `grantXp` y `deed`, que cuenta hazañas para el estilo).
- `attack()` sirve para cuerpo a cuerpo y distancia (perfil `p` y campos extra del evento). `rangedAttack` no toca DB ni inventario: `game.js` mueve el objeto lanzado (`launchOne`). Los objetos son `{id, base, equipped, qty}` en inventario, montones y DB.
- Sigilo: `stealthSystem` (Sneaking/Hidden, `world.spotted`); visibilidad con `perceives`, nunca `sees` a secas. `attack()` revela a ambos y aplica desprevenido. Habilidades: `skill()` (jugador o criatura) y `trainSkill`. Talentos: `trainTalent`; `watchUnlock` avisa cuando se desbloquea el golpe mortal; `world.study` cuenta asaltos de estudio.
- Movimiento: pasos encolados con `enqueueMove` (nunca `addComponent(MoveIntent)` a mano); `movementSystem` hace varios pasos por tick. `runSystem` lleva el aliento (`Actor.breath`, `windedUntil`); la IA decide si la criatura corre.
- La práctica se reparte en `attack()`: `train` (características) y `trainCompetence` (competencias que faltan, según `profile().missing`).
