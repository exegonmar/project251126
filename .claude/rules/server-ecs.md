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
- Los sistemas devuelven eventos `{type, a, b, …, private?}`; para un tipo nuevo, agregar su texto en `FORMAT` (`messages.js`) y su color `.log-<kind>` en `style.css`. Cambios de título y dotes ganadas/perdidas se detectan con `watch` (en `trainSkill`, `grantXp`, `setSkillRank`, `raiseAbility`).
- `attack()` sirve para cuerpo a cuerpo y distancia (perfil `p` y campos extra del evento). `rangedAttack` no toca DB ni inventario: `game.js` mueve el objeto lanzado (`launchOne`). Los objetos son `{id, base, equipped, qty}` en inventario, montones y DB.
- Sigilo: `stealthSystem` (Sneaking/Hidden, `world.spotted`); visibilidad con `perceives`, nunca `sees` a secas. `attack()` revela a ambos y aplica desprevenido. Tiradas: `skill()` (jugador o criatura, con claves del bloque de criaturas traducidas por `PLAYER_SKILL`). Golpe mortal = `dnd.hasFeat(s, 'golpe_mortal')`; `world.study` cuenta asaltos de estudio.
- Movimiento: pasos encolados con `enqueueMove` (nunca `addComponent(MoveIntent)` a mano); `movementSystem` hace varios pasos por tick. `runSystem` lleva el aliento (`Actor.breath`, `windedUntil`); la IA decide si la criatura corre.
- Progreso: solo `trainSkill(world, eid, key, xp, events)` (XP con `dnd.rollXp`; en `attack()`, `kill()`, `runSystem` en peligro, `stealthSystem`, `steal`) y `trainCompetence` (armadura/escudo del atacado, `profile().missing`). `kill`/`damage` reciben la habilidad del golpe para la XP por la víctima.
- Oficios: `startWork` (handler `work`) pone `Working`; `workSystem` tira d20 + oficio contra la CD del `work` del tile y emite `harvest`/`workFail`; `stopWork` lo corta al moverse o pelear. `game.js` aplica `harvest` (`changeTile` + montón a los pies). Los tiles solo cambian con `changeTile` (manda `tile` a quien tiene el chunk y recalcula la visión cercana).
- Creación del personaje: `index.js` manda `create` y espera `createCharacter` (game.js) antes de `joinPlayer`; no hay entidad ni `eid` hasta entonces.
- Supervivencia: `craft()` (systems.js) devuelve `{events, spend, item, place}` y no toca DB ni inventario: game.js aplica (`consume`, `addToInventory`, `lightFire`). Las fogatas son tile `F` + fila en la tabla `fires` + Map `fires` en game.js; `burnOut` las apaga a ceniza `e` con `changeTile`. `Resting` (`toggleRest`/`stopRest`): `stopRest` va donde `stopWork` (moverse, pelear); `regenSystem` devuelve eventos (`restStop` si se apagó el fuego).
- Animaciones: lo que el cliente debe mostrar de otra entidad (foco `work`, `resting`…) va en `entView` y se marca `world.dirty` al cambiar; los destellos salen de la tabla `FLASH` de `handleEvents` (ver `.claude/rules/client.md`).
- Agotamiento: toda acción nueva debe cansar (tasa en `FATIGUE` + `tire`). Solo `tire(world, eid, n, events)` (o `setFatigue` para fijarlo, arena); lo llaman `workSystem`, `attack()` (atacante y defensor), `runSystem` y `tryStep` (carga). `fatigueSystem` recupera (fogata o quieto). El cambio de estado emite `fatigue`, quita `Running` y corta el trabajo. Peso en game.js: `fits(eid, lb)` en `pickup`, `steal`, `craft`.
