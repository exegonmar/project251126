# ASCII MMO

MMORPG ASCII multijugador que corre en el navegador. Servidor en Node.js con WebSockets, SQLite y un Entity Component System (bitECS). Controles roguelike estilo DCSS (teclas vi).

## Requisitos
- Node.js ≥ 22.5 (usa `node:sqlite`, incluido en Node; desarrollado con Node 25).

## Uso
```bash
npm install
npm start                  # http://localhost:3000 (genera el mundo si no existe)
npm run generate           # regenera el mundo con una seed aleatoria
npm run generate -- 42     # regenera con la seed 42 (misma seed = mismo mundo)
```
Detén el servidor antes de `npm run generate`: el servidor guarda el mundo en memoria al arrancar. Regenerar **conserva las cuentas y resetea las posiciones** de todos los jugadores.

Variable de entorno: `PORT` (por defecto 3000).

## Controles
| Tecla | Acción |
|---|---|
| `h` `j` `k` `l` | mover ← ↓ ↑ → |
| `y` `u` `b` `n` | mover en diagonal ↖ ↗ ↙ ↘ |
| flechas / numpad | mover (alternativa) |
| `t` | abrir el chat |
| `Enter` / `Esc` | enviar / cancelar el mensaje |

Mientras se escribe en el chat las teclas de movimiento se ignoran.

## Arquitectura
```
Navegador (public/)                         Servidor (server/)
┌──────────────────────┐   HTTP POST       ┌───────────────────────────────┐
│ index.html / style   │ ───────────────▶  │ index.js   http + WebSocket   │
│ client.js            │  /api/login       │   ├─ auth.js     scrypt/token │
│  - login             │  /api/register    │   ├─ db.js       SQLite       │
│  - render del mapa   │                   │   └─ game.js     mundo ECS    │
│  - input vi-keys     │   WebSocket /ws   │        ├─ ecs/components.js   │
│  - chat              │ ◀───────────────▶ │        ├─ ecs/systems.js      │
└──────────────────────┘   JSON            │        └─ world/*  terreno    │
                                           └───────────────────────────────┘
```
El servidor es **autoritativo**: el cliente solo envía intenciones (`move`, `chat`) y dibuja lo que el servidor confirma.

### Estructura de carpetas
```
server/
  index.js            Servidor HTTP (estáticos + API de login) y WebSocketServer
  auth.js             register/login: validación, hash scrypt con sal, tokens de sesión
  db.js               SQLite: tablas users, sessions, world y sus consultas
  game.js             Mundo bitECS, conexiones, bucle de tick, protocolo de mensajes
  ecs/
    components.js     Position, Player, MoveIntent, Collider
    systems.js        movementSystem + índice de ocupación (colisiones)
  world/
    tiles.js          Catálogo de tiles (glifo, color, caminable)
    noise.js          Ruido determinista (hash2, valueNoise, fbm)
    path.js           Dijkstra con montículo binario (shortestPath, neighbors)
    generate.js       Generación procedural del mundo
    map.js            Mundo en memoria: ensureWorld, isWalkable, findSpawn
public/
  index.html, style.css, client.js
scripts/
  generate.js         CLI de `npm run generate`
data/game.db          Base SQLite (se crea sola, ignorar en git)
```
No hay clases: el código es funcional y los datos viven en componentes ECS (arrays por componente) y en módulos con estado simple.

### Módulos del servidor
- **`index.js`**: sirve `public/` (protegido contra path traversal), expone `POST /api/login` y `POST /api/register`, y acepta WebSockets en `/ws?token=...`. Al arrancar llama a `ensureWorld()` y `startLoop()`. Guarda posiciones al recibir SIGINT/SIGTERM.
- **`auth.js`**: usuario `[a-zA-Z0-9_]{3,16}`, contraseña de 4 a 128 caracteres. Hash `scrypt` con sal por usuario y comparación con `timingSafeEqual`. Cada login/registro crea un token (UUID) en `sessions`.
- **`db.js`**: usa `node:sqlite` (`DatabaseSync`). `saveWorld()` guarda el mundo y pone `x,y = NULL` a todos los usuarios en una sola transacción.
- **`game.js`**: crea el mundo bitECS (con `world.occupancy`, un `Map "x,y" → eid`) y mantiene `sockets` (eid→ws) y `byUser` (userId→eid).
  - `joinPlayer(ws, user)`: expulsa la sesión anterior del mismo usuario, crea la entidad, envía `init` y anuncia la entrada.
  - `leavePlayer(eid, ws, silent)`: guarda posición, elimina la entidad. Compara el `ws` para ignorar conexiones ya expulsadas.
  - `handleMessage(eid, ws, raw)`: valida y traduce `move` a `MoveIntent` (1 por tick) y difunde `chat` (máx. 200 caracteres).
  - `startLoop()`: tick cada 100 ms; ejecuta `movementSystem` y difunde `moves` solo si alguien se movió.
- **`ecs/components.js`**: `Position {x,y}`, `Player {userId,name}`, `MoveIntent {dx,dy}`, `Collider` (tag que bloquea el paso). bitECS 0.4: objetos con arrays (SoA).
- **`ecs/systems.js`**: `movementSystem` aplica cada `MoveIntent` si el destino es caminable y no está ocupado por otro `Collider`; `occupy/vacate/isOccupied` mantienen el índice de ocupación.
- **`world/map.js`**: objeto `world {width,height,rows,spawn}`; `isWalkable(x,y)` consulta `TILES[...].walkable`; `findSpawn` busca en espiral una casilla libre cerca del spawn.

### Protocolo WebSocket (JSON)
| Dirección | Mensaje | Contenido |
|---|---|---|
| cliente → servidor | `move` | `{dx, dy}` (se normaliza a -1, 0, 1) |
| cliente → servidor | `chat` | `{text}` |
| servidor → cliente | `init` | `{selfId, map, tileset, players}` |
| servidor → cliente | `join` / `leave` | `{player}` / `{id}` |
| servidor → cliente | `moves` | `{players: [{id,name,x,y}]}` solo los que se movieron |
| servidor → cliente | `chat` | `{from, text, ts}` (`from: null` = mensaje del sistema) |

Códigos de cierre: `4000` sesión iniciada en otro lugar, `4001` no autenticado.

### Base de datos (`data/game.db`)
- `users(id, username UNIQUE NOCASE, pass_hash, salt, x, y, created)`
- `sessions(token, user_id, created)`
- `world(id = 1, seed, width, height, rows, spawn_x, spawn_y)`: `rows` son las filas del mapa separadas por `\n`, un carácter por tile.

## Generación procedural (`server/world/generate.js`)
Mundo de 272×272 tiles (17×17 celdas × 16, tamaño "pocket" de Dwarf Fortress). Es función pura de la seed, sin dependencias.

1. **Campos**: elevación (con caída hacia los bordes), humedad y temperatura (norte frío, sur cálido) con fBm. Cada campo se pasa a percentiles para que las proporciones sean predecibles.
2. **Clasificación**: agua bajo el percentil 0.20, montaña sobre 0.88; el resto es bioma (tundra, desierto, bosque templado o pradera) según temperatura y humedad, con decoración (árboles, cactus, rocas, flores) por azar determinista.
3. **Océano y lagos**: el agua conectada al borde es océano; el agua interior aislada es lago.
4. **Lagos de montaña**: hasta 5, en tierra alta junto a montañas.
5. **Ríos**: de cada lago de montaña hasta el océano (Dijkstra de 4 vecinos, siguiendo valles). Afluentes se funden. Impasables salvo en vados. Si cruzan montañas, las orillas pasan a cañada.
6. **Cañadas**: pasos que conectan valles encerrados con la región principal.
7. **Conectividad**: se conserva la mayor región caminable (8 vecinos), el resto se sella como montaña, y el spawn es la casilla más cercana al centro.

### Tiles
| id | tile | glifo | caminable |
|---|---|---|---|
| `w` | océano | `~` | no |
| `l` | lago | `~` | no |
| `r` | río | `~` | no |
| `v` | vado | `:` | sí |
| `x` | cañada | `.` | sí |
| `m` | montaña | `^` | no |
| `s` / `c` | arena / cactus | `.` / `Y` | sí / no |
| `n` / `o` | nieve / roca | `.` / `O` | sí / no |
| `g` / `t` | hierba / árbol | `"` / `T` | sí / no |
| `p` / `f` | pasto / flores | `,` / `*` | sí |

Para añadir un tile basta agregarlo a `server/world/tiles.js`; el cliente lo recibe en `init`.

## Cliente (`public/client.js`)
Login → conexión WebSocket con el token → render del mapa en un `<pre>` centrado en el jugador. El tamaño de la vista se calcula con el tamaño de la ventana (`measure()`), y el render agrupa casillas consecutivas del mismo color en un solo `<span>`. El chat usa `textContent`/escape para evitar inyección de HTML.

## Limitaciones conocidas
- Los tokens de sesión no caducan.
- El mapa completo viaja en `init` al conectar (~74 KB).
- No hay límite de frecuencia de mensajes de chat ni de intentos de login.
