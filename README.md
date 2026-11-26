# ASCII MMO

MMORPG ASCII multijugador que corre en el navegador. Servidor en Node.js con WebSockets, SQLite y un Entity Component System (bitECS). Controles roguelike estilo DCSS (teclas vi).

## Requisitos
- Node.js ≥ 22.5 (usa `node:sqlite`, incluido en Node; desarrollado con Node 25).

## Uso
```bash
npm install
npm start                  # http://localhost:3000 (genera el mundo si no existe, 13056×13056 m)
npm run generate           # regenera el mundo con una seed aleatoria y los valores por defecto
npm run generate -- 42     # regenera con la seed 42 (misma seed + mismas opciones = mismo mundo)
npm run generate -- --seed 42 --size 4096          # lado en metros (o --size 4096x2048)
npm run generate -- --area 16000000                # superficie en m² (mundo cuadrado)
npm run generate -- --ocean 30 --mountains 10 --lakes 1 --rivers 0.3 \
                    --forest 40 --grassland 25 --desert 15 --cold 12 --swamp 8 --volcanoes 1
```
npm run viewer             # visor del mundo guardado en http://localhost:3001 (VIEWER_PORT)
npm run viewer -- --seed 7 --size 2048 --ocean 50   # vista previa en memoria, sin guardar

1 tile = 1 m². El tamaño se redondea a un múltiplo de 64 (mínimo 256). `--ocean`, `--mountains`, `--lakes` y `--rivers` son % de la superficie total; `--forest`, `--grassland`, `--desert`, `--cold` y `--swamp` son % de la tierra y se normalizan si no suman 100. El script imprime una tabla **objetivo vs. obtenido** medida sobre el mapa macro.
Detén el servidor antes de `npm run generate`: el servidor guarda el mundo en memoria al arrancar. Regenerar **conserva las cuentas y resetea las posiciones** de todos los jugadores.

Variable de entorno: `PORT` (por defecto 3000).

### Escalas del mundo
| Nivel | Tamaño | Qué es |
|---|---|---|
| Región | 768 m (12×12 chunks) | Como la región de DF (17×17 en el mundo por defecto). Solo la usa el visor. |
| Chunk | 64 m | Unidad de generación, guardado (`chunks`) y envío al cliente. |
| Zona | 16 m | Celda del mapa macro (`ZONE`): bioma, lagos, ríos y pasos se deciden acá. |
| Tile | 1 m | Escala real, la que ve el jugador. |

### Visor (`npm run viewer`)
Abre el navegador con cuatro columnas (Región → Chunk → Zona → Tile) centradas en un cursor común. Región y chunk muestran el bioma dominante de sus zonas; zona, el bioma macro con ríos y volcanes; tile, los chunks reales. Cada columna resalta el área que muestra la siguiente. Es de solo lectura: con el mundo guardado lee los chunks de la DB y genera en memoria los que faltan, sin guardarlos.

| Tecla | Acción |
|---|---|
| `Tab` / `Shift+Tab` | cambiar de columna |
| `h j k l y u b n` / flechas / numpad | mover el cursor 1 casilla de la columna activa |
| las mismas con `Shift` | mover 10 casillas |
| `s` | volver al spawn |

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
    systems.js        movementSystem + índice de ocupación (colisiones) + visión (updateVision, sees)
  world/
    tiles.js          Catálogo de tiles (glifo, color, caminable)
    noise.js          Ruido determinista (hash2, valueNoise, fbm)
    path.js           Dijkstra con montículo binario (shortestPath, neighbors)
    generate.js       Mapa macro: cuotas de biomas, lagos, ríos, pasos, volcanes, spawn
    chunk.js          Tiles de un chunk 64×64 a partir del macro (bajo demanda)
    map.js            Mundo en memoria: ensureWorld, getChunk (LRU), isWalkable, findSpawn
public/
  index.html, style.css, client.js (módulo ES)
  fov.js              FOV symmetric shadowcasting, compartido con el servidor
scripts/
  args.js             Flags de mundo compartidos (--seed, --size, --area, porcentajes)
  generate.js         CLI de `npm run generate`
  viewer.js           Servidor del visor (`npm run viewer`): /api/world y /api/chunk, solo lectura
  viewer.html         Página del visor (columnas Región/Chunk/Zona/Tile)
  db.js               Respaldo, dump, restauración y revocación de sesiones (`npm run db`)
data/game.db          Base SQLite (se crea sola). En .gitignore: contiene cuentas y tokens
backups/              Respaldos de `npm run db` (en .gitignore)
```
No hay clases: el código es funcional y los datos viven en componentes ECS (arrays por componente) y en módulos con estado simple.

### Módulos del servidor
- **`index.js`**: sirve `public/` (protegido contra path traversal), expone `POST /api/login` y `POST /api/register`, y acepta WebSockets en `/ws?token=...`. Al arrancar llama a `ensureWorld()` y `startLoop()`. Guarda posiciones al recibir SIGINT/SIGTERM.
- **`auth.js`**: usuario `[a-zA-Z0-9_]{3,16}`, contraseña de 4 a 128 caracteres. Hash `scrypt` con sal por usuario y comparación con `timingSafeEqual`. Cada login/registro crea un token (UUID) en `sessions`.
- **`db.js`**: usa `node:sqlite` (`DatabaseSync`). `saveWorld()` guarda la meta del mundo, borra los chunks y pone `x,y = NULL` a todos los usuarios en una sola transacción. `loadChunk`/`saveChunk` leen y escriben chunks comprimidos con `node:zlib` (deflate).
- **`game.js`**: crea el mundo bitECS (con `world.occupancy`, un `Map "x,y" → eid`) y mantiene `sockets` (eid→ws), `byUser` (userId→eid) y `views` (eid→`{cx, cy, sent}` chunks que tiene cada cliente).
  - `joinPlayer(ws, user)`: expulsa la sesión anterior del mismo usuario, crea la entidad, envía `init`, los chunks cercanos y los jugadores que ve (y lo muestra a quienes lo ven); difunde `online`.
  - `syncChunks(eid)`: cuando el jugador cambia de chunk envía los que falten a radio 2 (5×5) y olvida los que estén a más de 3 (el cliente aplica la misma regla).
  - `leavePlayer(eid, ws, silent)`: guarda posición, manda `leave` a quienes lo veían, elimina la entidad y difunde `online`. Compara el `ws` para ignorar conexiones ya expulsadas.
  - `handleMessage(eid, ws, raw)`: valida y traduce `move` a `MoveIntent` (1 por tick) y difunde `chat` (máx. 200 caracteres).
  - `startLoop()`: tick cada 100 ms; ejecuta `movementSystem`, recalcula la visión de quien se movió, `syncVisibility` y sincroniza sus chunks.
  - `syncVisibility(moved)`: por cada jugador compara a quién ve (`sees`) con lo que ya tiene dibujado (`views[eid].players`): manda `moves` con los nuevos o movidos y `leave` con los que salieron de la vista. Los jugadores **nunca** se difunden a todos.
- **`ecs/components.js`**: `Position {x,y}`, `Player {userId,name}`, `MoveIntent {dx,dy}`, `Collider` (tag que bloquea el paso). bitECS 0.4: objetos con arrays (SoA).
- **`ecs/systems.js`**: `movementSystem` aplica cada `MoveIntent` si el destino es caminable y no está ocupado por otro `Collider`; `occupy/vacate/isOccupied` mantienen el índice de ocupación. `updateVision` guarda en `world.vision` (eid → Set de `y*width+x`) el FOV de radio `FOV_RADIUS` = 20; `sees(a, b)` consulta si b está en el FOV de a.
- **`world/map.js`**: objeto `world {seed,width,height,spawn}`. `getChunk(cx,cy)` busca en una caché LRU (4096 chunks ≈ 16 MB), si no en la DB y si no lo genera y lo guarda. `isWalkable(x,y)` lee el byte del chunk y lo consulta en una tabla `WALK[código]`. `findSpawn` busca en anillos una casilla libre cerca del spawn.
- `index.js` usa `perMessageDeflate` en el WebSocket: los chunks viajan comprimidos.

### Protocolo WebSocket (JSON)
| Dirección | Mensaje | Contenido |
|---|---|---|
| cliente → servidor | `move` | `{dx, dy}` (se normaliza a -1, 0, 1) |
| cliente → servidor | `chat` | `{text}` |
| servidor → cliente | `init` | `{selfId, width, height, chunk, keep, fov, tileset, players}` (`chunk` = lado en tiles, `keep` = radio de descarte, `fov` = radio de visión; `players` solo uno mismo) |
| servidor → cliente | `chunks` | `{list: [{cx, cy, data}]}`: `data` es un string de `chunk²` ids de tile (fila por fila) |
| servidor → cliente | `moves` | `{players: [{id,name,x,y}]}`: jugadores que entraron a tu vista o se movieron dentro de ella (incluido uno mismo) |
| servidor → cliente | `leave` | `{id}`: salió de tu vista o se desconectó |
| servidor → cliente | `online` | `{names}`: todos los conectados (panel lateral), a todos |
| servidor → cliente | `chat` | `{from, text, ts}` (`from: null` = mensaje del sistema) |

Códigos de cierre: `4000` sesión iniciada en otro lugar, `4001` no autenticado.

### Base de datos (`data/game.db`)
- `users(id, username UNIQUE NOCASE, pass_hash, salt, x, y, created)`
- `sessions(token, user_id, created)`
- `world_meta(id = 1, seed, width, height, params, macro, features, spawn_x, spawn_y)`: `params` (JSON) son las opciones usadas; `macro` es el mapa regional (1 byte por celda de 16×16 m, deflate); `features` (JSON deflate) tiene `rivers` (polilíneas `[x,y,ancho,…]` en m), `fords` (`[x,y,radio,…]`) y `volcanoes` (`[x,y,radio,…]`).
- `chunks(cx, cy, data)`: tiles de cada chunk 64×64 ya generado (4096 bytes = código ASCII del id del tile, deflate). Se crean al visitarse; `saveWorld` los borra. La tabla vieja `world` se elimina al arrancar.

## Generación procedural (`server/world/generate.js` + `chunk.js`)
1 tile = 1 m². Por defecto 13056×13056 m (tamaño "Pocket" de Dwarf Fortress, 170 M tiles). Se genera en **dos niveles**:

**Mapa macro** (`generate.js`, zonas de 16×16 m: 816×816 para el tamaño por defecto). Es función pura de la seed y las opciones; corre en `npm run generate`.
1. **Campos**: elevación (con caída hacia los bordes), humedad y temperatura (norte frío, sur cálido) con fBm. La escala del ruido es relativa al tamaño (~6 rasgos a lo ancho).
2. **Agua y montaña por cuota**: el `ocean` % más bajo es agua y el `mountains` % más alto, montaña. El borde siempre es océano.
3. **Lagos**: el agua interior se conserva como lago (los cuerpos más grandes) hasta la cuota `lakes`; el resto pasa a pantano. Si falta, se completa con hasta 5 lagos de montaña que crecen por lo más bajo.
4. **Biomas de tierra por cuotas exactas** (`take(puntaje, n)`), en orden: frío (más frío; el 25 % más frío es glaciar, el resto tundra) → pantano (húmedo y bajo) → desierto (cálido y seco) → bosque (más húmedo; el 40 % más frío es taiga) → el resto pradera (la mitad más cálida es sabana). Las montañas de la franja fría son cumbres nevadas.
5. **Ríos con caudal**: fuentes = lagos de montaña + manantiales (tierra alta, por hash, separados) hasta cubrir el área `rivers`. Cada una hace Dijkstra de 4 vecinos hasta el océano o un río (afluente: suma caudal aguas abajo). Ancho según caudal: 1 → arroyo 3–4 m (caminable), 2 → 4–6 m, 3–4 → río menor 7–10 m, 5–8 → río 10–20 m, 9+ → río mayor 20–40 m. La línea se desvía, se suaviza (Chaikin ×2) y se guarda en metros. **Vados** cada ~400 m en tramos de más de 4 m (al menos uno por río).
6. **Pasos**: conectan los valles encerrados (≥ 30 celdas) con la región principal. Los ríos cuentan como caminables (tienen vados). Las islas quedan como tierra (no se sellan).
7. **Volcanes**: `volcanoes` celdas de montaña rodeadas de montaña, con cráter de lava de 5–12 m de radio.
8. **Spawn**: celda de la región principal más cercana al centro.

**Tiles por chunk** (`chunk.js`, 64×64, bajo demanda): cada tile toma el bioma del macro con *domain warp* (bordes orgánicos), su tile base y una decoración por hash; los pantanos tienen charcos turbios (fbm fino). Luego se rasterizan los ríos por distancia a sus segmentos (≤ medio ancho → `a`/`r`, disco de vado → `v`, montaña a ≤ 3 m del río → paso `x`) y la lava de los volcanes. El byte de cada tile es el código ASCII de su id. Se guardan en la tabla `chunks` la primera vez que alguien los necesita.

### Tiles
| id | tile | glifo | caminable | opaco | bioma |
|---|---|---|---|---|---|
| `w` | océano | `~` | no | no | océano |
| `l` | lago | `~` | no | no | lago |
| `r` | río | `~` | no | no | ríos > 4 m |
| `a` | arroyo | `~` | sí | no | ríos de 3–4 m |
| `v` | vado | `:` | sí | no | ríos |
| `x` | paso | `.` | sí | no | pasos y gargantas |
| `m` / `K` | montaña / cumbre nevada | `^` | no | sí | montaña |
| `L` | lava | `~` | no | no | volcán |
| `i` / `n` | hielo / nieve | `_` / `.` | sí | no | glaciar |
| `n` / `o` | nieve / roca | `.` / `O` | sí / no | no / sí | tundra |
| `j` / `A` | musgo / conífera | `.` / `A` | sí / no | no / sí | taiga |
| `g` / `t` | hierba / árbol | `"` / `T` | sí / no | no / sí | bosque templado |
| `p` / `f` | pasto / flores | `,` / `*` | sí | no | pradera |
| `y` / `q` | pasto seco / acacia | `,` / `T` | sí / no | no | sabana |
| `s` / `c` | arena / cactus | `.` / `Y` | sí / no | no / sí | desierto |
| `b` / `u` / `z` | barro / juncos / charco turbio | `.` / `\|` / `~` | sí / sí / no | no / sí / no | pantano |

`opaco` = bloquea la visión (campo `opaque`).

Para añadir un tile basta agregarlo a `server/world/tiles.js` (id ASCII de 1 carácter); el cliente lo recibe en `init`. Para usarlo en un bioma, agregarlo a `LOOK` en `chunk.js`.

## Campo de visión (FOV)
`public/fov.js` implementa *symmetric shadowcasting* (Albert Ford) con radio 20 m y círculo redondeado. Es **simétrico** (si A ve a B, B ve a A) y lo usan los dos lados:
- **Servidor**: `updateVision` al moverse o entrar; `syncVisibility` envía a cada cliente solo los jugadores en su FOV (anti-trampa: lo que no ves no viaja por la red).
- **Cliente**: calcula el mismo FOV en cada render para dibujar el terreno: lo visible con color, lo ya visto en la sesión en gris (`#444`, sin jugadores), lo nunca visto en blanco. Un chunk que aún no llegó cuenta como opaco.

Bloquean la vista los tiles con `opaque: true`: montaña, cumbre nevada, árbol, conífera, roca, cactus y juncos. Fuera del mundo también es opaco.

## Cliente (`public/client.js`)
Login → conexión WebSocket con el token → recibe chunks alrededor del jugador (`Map "cx,cy" → string`, descarta los que quedan a más de `keep` chunks) → render del mapa en un `<pre>` centrado en el jugador. El tamaño de la vista se calcula con el tamaño de la ventana (`measure()`), y el render agrupa casillas consecutivas del mismo color en un solo `<span>`. El chat usa `textContent`/escape para evitar inyección de HTML.

## Respaldo y restauración (`npm run db`)
`data/` y `backups/` están en `.gitignore`: la base contiene hashes de contraseñas y **tokens de sesión que no caducan**. Nunca commitearlas ni compartirlas.

```bash
npm run db -- backup                  # copia en backups/game-AAAAMMDD-HHMMSS.db (con el servidor en marcha, OK)
npm run db -- dump                    # dump SQL de texto en backups/game-AAAAMMDD-HHMMSS.sql
npm run db -- dump mi-dump.sql        # dump a un archivo concreto
npm run db -- list                    # respaldos existentes (tamaño y fecha)
npm run db -- restore backups/game-20261126-153000.db   # servidor DETENIDO
npm run db -- restore mi-dump.sql                       # también desde un .sql
npm run db -- revoke-sessions         # cierra la sesión de todos
```
- **`backup` (`.db`)**: `VACUUM INTO`, copia atómica y compacta; la forma recomendada de respaldar y restaurar.
- **`dump` (`.sql`)**: texto legible y portable (`CREATE` + `INSERT`, BLOB como `X'hex'`); para inspeccionar, comparar o migrar. Es más grande que el `.db` por los chunks. También se puede abrir con `sqlite3 nueva.db < dump.sql`.
- **`restore`**: detener el servidor antes. Respalda automáticamente la base actual en `backups/`, borra `game.db`/`-wal`/`-shm` y la reemplaza (copia del `.db` o ejecución del `.sql`).

**Procedimiento habitual**
1. Antes de algo riesgoso (`npm run generate`, migraciones, cambios en `db.js`): `npm run db -- backup`.
2. Si algo sale mal: detener el servidor → `npm run db -- list` → `npm run db -- restore backups/<archivo>.db` → `npm start`.
3. Copiar `backups/` fuera de la máquina si se quiere un respaldo real (no está en git).

**Si la base se filtra** (p. ej. quedó en un commit):
1. `npm run db -- revoke-sessions`: invalida todos los tokens (los jugadores vuelven a iniciar sesión).
2. `git rm --cached data/game.db data/game.db-shm data/game.db-wal` y commit (si `data/` no estaba en `.gitignore`, agregarlo).
3. Las copias quedan en el historial de git; para borrarlas habría que reescribirlo (`git filter-repo`) y hacer force push. Las contraseñas están con scrypt + sal, pero si son débiles conviene cambiarlas.

## Limitaciones conocidas
- Los tokens de sesión no caducan.
- Los chunks ya guardados no cambian si se edita el generador: mezclar código viejo y nuevo produce costuras; hay que regenerar.
- Con el tamaño por defecto, generar el macro tarda varios segundos (también al primer `npm start` sin mundo).
- No hay límite de frecuencia de mensajes de chat ni de intentos de login.
