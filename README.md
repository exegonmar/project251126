# ASCII MMO

MMORPG ASCII multijugador que corre en el navegador. Servidor en Node.js con WebSockets, SQLite y un Entity Component System (bitECS). Controles roguelike estilo DCSS (teclas vi).

Cómo se juega (controles, reglas, objetos, criaturas): ver [`MANUAL.md`](MANUAL.md).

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
npm run arena              # arena de pruebas en http://localhost:3002 (ARENA_PORT), base nueva en cada arranque

1 tile = 1 m². El tamaño se redondea a un múltiplo de 64 (mínimo 256). `--ocean`, `--mountains`, `--lakes` y `--rivers` son % de la superficie total; `--forest`, `--grassland`, `--desert`, `--cold` y `--swamp` son % de la tierra y se normalizan si no suman 100. El script imprime una tabla **objetivo vs. obtenido** medida sobre el mapa macro.
Detén el servidor antes de `npm run generate`: el servidor guarda el mundo en memoria al arrancar. Regenerar **conserva las cuentas y resetea las posiciones** de todos los jugadores.

Variables de entorno: `PORT` (por defecto 3000), `DB_FILE` (base, por defecto `data/game.db`), `ARENA=1` (mundo de arena y comandos; lo pone `npm run arena`), `ARENA_PORT` (por defecto 3002).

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

### Arena (`npm run arena`)
Servidor del juego con un mundo fijo de 64×64 m (`server/world/arena.js`): círculo de piedra rodeado de muro con columnas (tapan vista y paso), un estanque (bloquea el paso, no la vista), juncos (tapan la vista, caminables), árboles y un pasillo estrecho. Usa `data/arena.db`, que **se borra en cada arranque** (hay que registrarse de nuevo), y el puerto 3002 para no mezclar la sesión del navegador con el juego. Abre el navegador solo.

Solo en la arena existen los comandos de chat (`server/arena.js`):
| Comando | Efecto |
|---|---|
| `/ayuda` | lista los comandos |
| `/lista` | criaturas y objetos disponibles |
| `/spawn <criatura> [n] [distancia]` | criaturas cerca de uno (máx. 20); con distancia, a esas casillas en una dirección al azar (útil para probar el sigilo) |
| `/give <objeto> [n]` | objetos al inventario (máx. 10) |
| `/heal` | PG al máximo |
| `/revivir` | de fantasma a vivo |
| `/xp <n>` | suma experiencia |
| `/set <car> <valor>` | cambia una característica (`fue des con int sab car`) |
| `/hab <habilidad> <rangos>` | fija los rangos de una habilidad (`esconderse moverse_sigilosamente avistar escuchar juego_de_manos`) |
| `/dotes <n>` | fija tus dotes libres (0 a 20) |
| `/talento <talento> <tramo>` | fija un talento: `ataque_furtivo` 0 a 10, `correr` y `aguante` 0 o 1; el golpe mortal se aprende al cumplir sus requisitos con una dote libre |
| `/comp <competencia>` | da o quita una competencia (`sencilla marcial ligera media pesada escudo`) |
| `/reset` | borra criaturas y objetos del suelo |

## Controles
| Tecla | Acción |
|---|---|
| `h` `j` `k` `l` | mover ← ↓ ↑ → |
| `y` `u` `b` `n` | mover en diagonal ↖ ↗ ↙ ↘ |
| flechas / numpad | mover (alternativa). Mantener la tecla = seguir moviéndose (el cliente repite el `move` cada 50 ms) |
| `R` | correr / dejar de correr |
| `!` | activar/desactivar el modo combate (con él, chocar contra alguien lo ataca) |
| `g` / `,` | recoger (con varios objetos abre un menú) |
| `d` | soltar (menú de marcar varios) |
| `w` | menú de armas: su letra, o cursor + `Enter`, la empuña (elegir la empuñada la guarda) |
| `W` | menú de armaduras y escudos: igual, para ponerse o quitarse |
| `i` | inventario (letra: ficha del objeto; `w` arma / `W` armadura o escudo / `Enter` equipar o quitar, `d` soltar) |
| `f` | disparar el arma a distancia empuñada: abre el apuntado |
| `F` | arrojar un objeto (menú) y apuntar; en la ficha del inventario, `F` arroja ese objeto |
| `s` | activar/desactivar el modo sigilo |
| `r` | robar: pide una dirección |
| apuntado | `Tab`/`Espacio`: siguiente objetivo · vi/flechas/numpad: mover el cursor · `f`/`.`/`Enter`: lanzar · `Esc`: cancelar |
| `@` | hoja de personaje |
| `t` | abrir el chat |
| `Enter` / `Esc` | enviar / cancelar el mensaje |

Mientras se escribe en el chat las teclas de movimiento se ignoran. Con una ventana abierta (inventario, hoja, menús) las teclas van a la ventana: `Esc` la cierra.

**Menús** (estilo DCSS): las letras `a`–`z`, `A`–`Z` se asignan en orden por categoría (Armas, Armaduras, Escudos) y nombre; lo equipado sale en verde con “(equipado)”. Los menús `w`/`W` muestran solo una categoría pero cada objeto conserva su letra del inventario. Como las letras eligen objetos, el cursor se mueve con flechas, numpad `8`/`2` o `Ctrl+j`/`Ctrl+k`. En los menús de recoger/soltar: letra o `Espacio` marca, `,` marca todos, `Enter` confirma.

No se ataca con Ctrl+dirección: Chrome no deja capturar `Ctrl+N`/`Ctrl+W`/`Ctrl+T` (y `n` es ↘). Por eso se ataca chocando con el modo combate activo.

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
El servidor es **autoritativo**: el cliente solo envía intenciones (`move`, `chat`, `combat`, `pickup`, `drop`, `equip`, `fire`, `throw`, `sneak`, `steal`) y dibuja lo que el servidor confirma.

### Estructura de carpetas
```
server/
  index.js            Servidor HTTP (estáticos + API de login) y WebSocketServer
  auth.js             register/login: validación, hash scrypt con sal, tokens de sesión
  db.js               SQLite: tablas users, sessions, world y sus consultas
  game.js             Mundo bitECS, conexiones, bucle de tick, protocolo de mensajes (tabla HANDLERS)
  messages.js         Textos y tipos del log (tabla FORMAT): evento → {kind, text} según quién mira
  arena.js            Comandos de chat de la arena (tabla COMMANDS)
  ecs/
    components.js     Componentes (Position, Player, Actor, Creature, Pile, Ghost, Sneaking, Hidden…)
    systems.js        Movimiento, combate (cuerpo a cuerpo y distancia), IA, sigilo, robo, moribundos, curación, montones, ocupación y visión
  rules/              Reglas D&D 3.5 puras (sin ECS ni red)
    dnd.js            Dados, personaje (y migración), XP/niveles, práctica de características, competencias y habilidades, perfiles de combate (cuerpo a cuerpo y distancia), hoja
    progression.js    Clase genérica única (CLASS), competencias (COMPETENCES), habilidades (SKILLS) y talentos (TALENTS)
    titles.js         Título: por estilo (STYLES, hazañas) y maestría; si no hay estilo, por característica más alta y nivel
    items.js          Catálogo de objetos (armas cuerpo a cuerpo y a distancia, munición apilable, armaduras, escudos), alcances, kit inicial, equipar
    creatures.js      Catálogo de criaturas (bloque completo del Manual de Monstruos)
  world/
    tiles.js          Catálogo de tiles (glifo, color, caminable)
    noise.js          Ruido determinista (hash2, valueNoise, fbm)
    path.js           Dijkstra con montículo binario (shortestPath, neighbors)
    generate.js       Mapa macro: cuotas de biomas, lagos, ríos, pasos, volcanes, spawn
    chunk.js          Tiles de un chunk 64×64 a partir del macro (bajo demanda)
    map.js            Mundo en memoria: ensureWorld, getChunk (LRU), isWalkable, findSpawn (modo ARENA)
    arena.js          Tiles de la arena (círculo de piedra con obstáculos)
public/
  index.html, style.css
  client.js           Red (tabla ON por mensaje), estado, render del mapa y teclas del mapa (MAP_KEYS)
  fov.js              FOV symmetric shadowcasting y línea de Bresenham, compartidos con el servidor
  ui/keys.js          Tabla única de direcciones (vi + flechas + numpad), esc()
  ui/log.js           Chat + log (clase CSS log-<kind>)
  ui/menu.js          Menú genérico de letras (selección simple o múltiple)
  ui/items.js         Inventario, ficha de objeto, recoger, soltar y arrojar
  ui/sheet.js         Hoja de personaje
  ui/target.js        Apuntado para disparar/arrojar (marca casillas del mapa, no es un panel)
scripts/
  args.js             Flags de mundo compartidos (--seed, --size, --area, porcentajes)
  generate.js         CLI de `npm run generate`
  viewer.js           Servidor del visor (`npm run viewer`): /api/world y /api/chunk, solo lectura
  viewer.html         Página del visor (columnas Región/Chunk/Zona/Tile)
  arena.js            `npm run arena`: borra data/arena.db y arranca el servidor en modo ARENA
  db.js               Respaldo, dump, restauración y revocación de sesiones (`npm run db`)
data/game.db          Base SQLite (se crea sola). En .gitignore: contiene cuentas y tokens
backups/              Respaldos de `npm run db` (en .gitignore)
```
No hay clases: el código es funcional y los datos viven en componentes ECS (arrays por componente) y en módulos con estado simple.

### Módulos del servidor
- **`index.js`**: sirve `public/` (protegido contra path traversal), expone `POST /api/login` y `POST /api/register`, y acepta WebSockets en `/ws?token=...`. Al arrancar llama a `ensureWorld()` y `startLoop()`. Guarda posiciones al recibir SIGINT/SIGTERM.
- **`auth.js`**: usuario `[a-zA-Z0-9_]{3,16}`, contraseña de 4 a 128 caracteres. Hash `scrypt` con sal por usuario y comparación con `timingSafeEqual`. Cada login/registro crea un token (UUID) en `sessions`.
- **`db.js`**: usa `node:sqlite` (`DatabaseSync`). La ruta sale de `DB_FILE` (por defecto `data/game.db`). `saveWorld()` guarda la meta del mundo, borra los chunks y pone `x,y = NULL` a todos los usuarios en una sola transacción. `loadChunk`/`saveChunk` leen y escriben chunks comprimidos con `node:zlib` (deflate).
- **`game.js`**: crea el mundo bitECS (con `occupancy`, `vision`, `piles`, `spotted`, `study`, `nextNetId`, `dirty`, `dirtySelf`; ver cabecera de `systems.js`) y mantiene `sockets` (eid→ws), `byUser` (userId→eid) y `views` (eid→`{cx, cy, sent, ents}` chunks y entidades que tiene cada cliente).
  - `joinPlayer(ws, user)`: expulsa la sesión anterior del mismo usuario; si la cuenta no tiene personaje (`users.stats` NULL) lo crea (`newCharacter`) con el kit inicial equipado; crea la entidad, envía `init`, `self`, los chunks cercanos y las entidades que ve (y lo muestra a quienes lo ven); difunde `online`.
  - `syncChunks(eid)`: cuando el jugador cambia de chunk envía los que falten a radio 2 (5×5) y olvida los que estén a más de 3 (el cliente aplica la misma regla).
  - `leavePlayer(eid, ws, silent)`: guarda posición y personaje, `despawn` (manda `gone` a quienes lo veían) y difunde `online`. Compara el `ws` para ignorar conexiones ya expulsadas.
  - `handleMessage(eid, ws, raw)`: despacha por la tabla `HANDLERS` (`move`, `chat`, `combat`, `pickup`, `drop`, `equip`, `fire`, `throw`, `sneak`, `steal`); cada handler valida lo suyo. `launch` valida el disparo (casilla visible, alcance, asalto), llama a `rangedAttack` (systems.js) y mueve 1 unidad del objeto al suelo o la destruye (`launchOne`); recoger junta las pilas de munición (`addToInventory`). Un chat que empieza con `/` es un comando (solo en la arena).
  - `tick()` cada 100 ms: `aiSystem` → `movementSystem` → `combatSystem` → `dyingSystem` → `stealthSystem` → `runSystem` → `regenSystem`; recalcula la visión de los jugadores que se movieron; `handleEvents` (log a los testigos, borra criaturas muertas, persiste); `syncVisibility` con lo movido + `world.dirty`; chunks y aviso “Ves aquí…” al pisar un montón; `self` a los de `world.dirtySelf`.
  - `syncVisibility(changed)`: por cada jugador compara qué entidades percibe (`perceives`: FOV + sigilo) con lo que ya tiene dibujado (`views[eid].ents`): manda `ents` con las nuevas o cambiadas y `gone` con las que salieron de la vista. Las entidades **nunca** se difunden a todos.
  - `witnesses(ev)`: el log de un evento llega a los implicados y a quien percibe a alguno de ellos (salvo eventos `private`: XP, nivel, práctica, habilidades, robo, descubrimientos, avisos). Si el evento trae `path` (proyectil), también les manda `fx`.
- **`messages.js`**: `describe(ev, viewer)` redacta el evento en 2.ª persona para el implicado y en 3.ª para el resto. Es el único lugar con frases del log.
- **`arena.js`**: tabla `COMMANDS` (`{args, help, run(ctx, args)}`); `/ayuda` se genera de la tabla.
- **`ecs/components.js`**: `Position`, `Player {userId,name}`, `MoveIntent {queue}` (pasos pendientes: 1, o 2 corriendo), `Collider` (bloquea el paso), `Net {id}` (id de red único: los eid se reciclan), `Look {glyph,color,name}`, `Actor {stats,nextMove,nextAttack,lastFight,lastRegen,lastMove,breath,nextBreath,windedUntil}` (combatiente), `Inventory {items}` (`{id, base, equipped, qty}`), `CombatMode`, `Creature {kind,target,nextWander}`, `AttackIntent {target}`, `Dying {nextBleed,stable}`, `Ghost`, `Pile {items}`, `Sneaking {nextCheck}` (modo sigilo), `Hidden` (oculto), `Running` (corriendo). bitECS 0.4: objetos con arrays (SoA); los arrays pueden guardar objetos.
- **`ecs/systems.js`**: los sistemas no hablan con la red ni la DB: devuelven **eventos** (`{type, a, b, …}`).
  - `movementSystem(world, now)`: ejecuta los pasos encolados (`enqueueMove`) que ya tocan, varios por tick si la velocidad lo pide (tope 3): `nextMove` avanza desde su valor anterior cuando el paso dura menos que el tick, para que el ritmo medio sea exacto. Tiempo por paso (`msPerStep`): velocidad del perfil, ×2 en sigilo, ÷ multiplicador corriendo. Una criatura que corre pide el siguiente paso de persecución (`chase`) mientras le sobra tiempo. Si el destino está ocupado por un combatiente y el que se mueve tiene `CombatMode` (o es una criatura con ese objetivo), crea un `AttackIntent`; sin modo combate, o corriendo, emite `peaceful`. Moribundos no se mueven; fantasmas atraviesan todo y no ocupan casilla.
  - `combatSystem(world, now)`: un ataque por asalto y entidad, ordenados por iniciativa (d20 + Des), resueltos con `attack()`: d20 + ataque contra CA (desprevenido si el atacante está oculto y no detectado), 20 natural siempre impacta y 1 siempre falla, crítico con amenaza del arma + confirmación (daño × multiplicador), práctica de características y competencias, daño, moribundo/muerte y XP.
  - `rangedAttack(world, a, tx, ty, shot, now)`: recorre la línea (`line()` de `fov.js`), ataca al primer combatiente con el perfil de distancia (`attack()` con `ranged`/`path`) y devuelve dónde cae el objeto y si se rompió; no toca DB ni inventario.
  - `stealthSystem(world, now)`, `perceives(world, r, p)`, `reveal`: sigilo (ver “Combate y personaje”); `stealthSystem` también cuenta los asaltos de estudio (`world.study`) para el golpe mortal. `attack()` suma el ataque furtivo (`flanked`, desprevenido) y llama a `deathAttack`. `steal(world, a, b, now)`: tiradas del robo; devuelve el objeto y `game.js` lo pasa de inventario.
  - `aiSystem`: la criatura persigue al jugador más cercano dentro de su `perception` que percibe (FOV + sigilo; por la simetría del FOV no necesita FOV propio), ataca si está adyacente y si no deambula. Al ser atacada se defiende.
  - `runSystem(world, now)`: aliento, una vez por asalto (ver “Correr”).
  - `dyingSystem`: PG 0 = incapacitado; PG < 0 pierde 1 por asalto (10 % de estabilizarse); −10 = muerte. `regenSystem`: +nivel PG cada 60 s sin combatir (10 s).
  - Muerte de un jugador → fantasma (`makeGhost`): suelta todo el inventario en un montón y pierde `Collider`. Las criaturas mueren a 0 PG y `game.js` las borra.
  - Montones: `addToPile`/`takeFromPile`/`pileAt` (una entidad `Pile` por casilla, `world.piles`). Ocupación: `occupy/vacate/isOccupied/freeTileNear`. `updateVision` (solo jugadores) y `sees(a, b)` como antes.
- **`world/map.js`**: objeto `world {seed,width,height,spawn}`. Con `ARENA=1` no lee ni genera `world_meta`: mundo de 64×64 y `getChunk` usa `arenaChunk()`. `getChunk(cx,cy)` busca en una caché LRU (4096 chunks ≈ 16 MB), si no en la DB y si no lo genera y lo guarda. `isWalkable(x,y)` lee el byte del chunk y lo consulta en una tabla `WALK[código]`. `findSpawn` busca en anillos una casilla libre cerca del spawn.
- `index.js` usa `perMessageDeflate` en el WebSocket: los chunks viajan comprimidos.

### Protocolo WebSocket (JSON)
| Dirección | Mensaje | Contenido |
|---|---|---|
| cliente → servidor | `move` | `{dx, dy}` (se normaliza a -1, 0, 1) |
| cliente → servidor | `chat` | `{text}` (si empieza con `/`, comando de arena) |
| cliente → servidor | `combat` | `{}`: alterna el modo combate |
| cliente → servidor | `pickup` | `{ids}`: objetos del montón de tu casilla |
| cliente → servidor | `drop` | `{ids}`: objetos de tu inventario |
| cliente → servidor | `equip` | `{id}`: equipa o quita (gasta el asalto) |
| cliente → servidor | `fire` | `{x, y}`: dispara el arma empuñada (arco, ballesta, honda) hacia esa casilla con su munición |
| cliente → servidor | `throw` | `{id, x, y}`: arroja ese objeto hacia esa casilla |
| cliente → servidor | `sneak` | `{}`: alterna el modo sigilo |
| cliente → servidor | `steal` | `{dx, dy}`: intenta robar al jugador de esa casilla vecina |
| cliente → servidor | `run` | `{}`: alterna correr |
| servidor → cliente | `init` | `{selfId, width, height, chunk, keep, fov, tileset, items, arena, ents}` (`selfId` = tu `Net.id`; `items` = catálogo de objetos; `ents` solo uno mismo) |
| servidor → cliente | `self` | `{sheet, items, combat, down, sneak, hidden, seenBy, running, breath: {used, max}, winded}` (`seenBy` = cuántos te detectaron estando oculto; `winded` = ms que faltan para poder volver a correr): hoja de personaje (ver `sheet()` en `dnd.js`), inventario `[{id, base, equipped, qty}]`, modo combate, en el suelo |
| servidor → cliente | `chunks` | `{list: [{cx, cy, data}]}`: `data` es un string de `chunk²` ids de tile (fila por fila) |
| servidor → cliente | `ents` | `{list: [{id, kind, name, glyph, color, x, y, ghost?, down?, hidden?, running?, items?}]}`: entidades (`player`, `creature`, `pile`) que entraron a tu vista o cambiaron (incluido uno mismo). `items` solo en montones |
| servidor → cliente | `gone` | `{ids}`: salieron de tu vista, murieron o se desconectaron |
| servidor → cliente | `log` | `{kind, text}`: registro del juego (combate, avisos…); `kind` → clase CSS `log-<kind>` |
| servidor → cliente | `online` | `{names}`: todos los conectados (panel lateral), a todos |
| servidor → cliente | `chat` | `{from, text, ts}` (`from: null` = mensaje del sistema) |
| servidor → cliente | `fx` | `{path, glyph, color}`: proyectil para animar (a los testigos del disparo) |

Códigos de cierre: `4000` sesión iniciada en otro lugar, `4001` no autenticado.

### Base de datos (`data/game.db`)
- `users(id, username UNIQUE NOCASE, pass_hash, salt, x, y, created, stats)`: `stats` = personaje D&D en JSON (ver cabecera de `server/rules/dnd.js`); NULL = se crea al entrar (migración con `ALTER TABLE` al arrancar). Los personajes con el formato viejo (`classes`/`activity`) se convierten al entrar (`migrateCharacter`).
- `items(id, owner, x, y, base, equipped, qty)`: un objeto (o una pila de munición, `qty`) por fila; `qty` se agregó con migración. `owner` = id del usuario, o NULL si está en el suelo en (`x`, `y`); `base` = id del catálogo (`server/rules/items.js`). Los del suelo se cargan como montones al arrancar; `saveWorld` (regenerar) los borra.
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
| `S` / `M` / `C` | suelo de piedra / muro de piedra / columna | `.` / `#` / `#` | sí / no / no | no / sí / sí | construidos (arena) |

`opaco` = bloquea la visión (campo `opaque`).

Para añadir un tile basta agregarlo a `server/world/tiles.js` (id ASCII de 1 carácter); el cliente lo recibe en `init`. Para usarlo en un bioma, agregarlo a `LOOK` en `chunk.js`.

## Campo de visión (FOV)
`public/fov.js` implementa *symmetric shadowcasting* (Albert Ford) con radio 20 m y círculo redondeado. Es **simétrico** (si A ve a B, B ve a A) y lo usan los dos lados:
- **Servidor**: `updateVision` al moverse o entrar; `syncVisibility` envía a cada cliente solo los jugadores en su FOV (anti-trampa: lo que no ves no viaja por la red).
- **Cliente**: calcula el mismo FOV en cada render para dibujar el terreno: lo visible con color, lo ya visto en la sesión en gris (`#444`, sin jugadores), lo nunca visto en blanco. Un chunk que aún no llegó cuenta como opaco.

Bloquean la vista los tiles con `opaque: true`: montaña, cumbre nevada, árbol, conífera, roca, cactus y juncos. Fuera del mundo también es opaco.

## Combate y personaje (D&D 3.5 en tiempo real)
Reglas en `server/rules/` (funciones puras). Resumen de la adaptación:
- **Asalto = 1,5 s** (`ROUND_MS`). Cada combatiente ataca como mucho una vez por asalto; la iniciativa (d20 + Des) ordena los ataques que caen en el mismo tick.
- **Velocidad**: pies por asalto escalados al asalto: `ms por casilla = ROUND_MS / (pies / 5)`. Humano 30 ft → 250 ms; perro 40 ft → 188 ms; armadura media/pesada 20 ft → 375 ms.
- **Correr** (acción de 3.5, tecla `R`, componente `Running`): velocidad ×4 (×3 con armadura pesada; +1 con el talento Correr): un humano da un paso cada 62 ms, varios por tick. Mientras corres no atacas (chocar avisa; `fire`/`throw`/`steal` se rechazan) y estás **desprevenido** (CA sin Des, y vale para el ataque furtivo). Correr y sigilo se excluyen. `runSystem`, una vez por asalto: si corriste, +1 a `Actor.breath` (practica CON y el talento Correr, hazaña `run`); pasados tantos asaltos como la Con, tirada de Con contra CD 10 + asaltos de más (+4 con Aguante; practica Aguante); si falla, dejas de correr y quedas **sin aliento** 10 asaltos (15 s, `windedUntil`). Sin correr, recuperas 1 asalto de aliento por asalto. **Las criaturas** corren cuando su presa corre y está a más de 2 casillas, con su propio aliento (Con de su bloque; Aguante si está en sus dotes).
- **Talentos de correr** (`TALENTS`, se aprenden una vez, `max: 1`, cuestan una dote): **Correr** (100 asaltos corriendo) y **Aguante** (30 tiradas de Con por correr).
- **Personaje**: humano, atributos 4d6 descartando el menor (en orden), dote y 4 puntos de habilidad extra. Empieza con maza ligera, escudo ligero de madera y armadura de cuero equipados (CA = 10 + 2 + 1 + Des) y competencia con armas sencillas y armadura ligera.
- **Una sola clase genérica** (`progression.js`, `CLASS`): igual para todos, de progresión media: d8 PG por nivel (máximo en el 1), ataque base ¾ del nivel, las tres salvaciones iguales (⌊1 + 5·nivel/12⌋), 4 + Int puntos de habilidad (+1 humano), dote en el nivel 1 y cada 3. Lo que diferencia a los personajes es lo que entrenan: características, competencias, habilidades y talentos.
- **El nivel pone el techo** (fiel a 3.5): la práctica solo **habilita**; para quedarse con la mejora se paga con lo que da el nivel. Si no hay con qué pagar, la barra espera llena y se completa en el siguiente uso cuando se pueda.
  - **Dotes** (`stats.feats`: 2 en nivel 1, +1 cada 3 niveles): las gastan las competencias nuevas, Correr, Aguante y el golpe mortal (en 3.5 son dotes). Las competencias iniciales son gratis.
  - **Puntos de habilidad**: cada rango gasta uno (tope nivel + 3).
  - **Características por práctica**: como mucho `trainedMax(nivel) = 1 + ⌊nivel/4⌋` subidas en total (`stats.trained`), aparte del +1 de nivel de 3.5. Tope de 20 por práctica.
  - El ataque furtivo no gasta dote: su tope ⌈nivel/2⌉ ya lo limita (rasgo de clase en 3.5).
  - Pendiente: reentrenar (Manual del Jugador II) para cambiar una dote o rangos al subir de nivel.
- **Competencias** (`COMPETENCES`): armas sencillas, marciales; armadura ligera, media, pesada; escudos. Sin competencia: −4 al ataque con el arma; el penalizador de la armadura o el escudo se resta al ataque. Se ganan **usando el equipo sin tenerla**: cada ataque entrena la del arma, cada ataque recibido la de la armadura y la del escudo; con `need` usos (sencillas 50, marciales 100, ligera 50, media 150, pesada 200, escudos 100) se obtiene **gastando una dote**. Marciales requiere sencillas; media requiere ligera; pesada requiere media. La hoja muestra el % de cada una.
- **Título** (`titles.js`): sale del **estilo**, lo que más haces. `systems.js` cuenta hazañas en `stats.deeds` (`melee` impacto cuerpo a cuerpo, `ranged` impacto a distancia, `sneak` impacto con ataque furtivo, `steal` robo logrado, `deathblow` golpe mortal logrado); cada estilo (`STYLES`) las pondera: combatiente = melee ×1, arquero = ranged ×1, pícaro = sneak ×2 + steal ×5, asesino = deathblow ×25, corredor = run (asalto corriendo) ×1. Gana el de más puntos si llega a 20. El título dentro del estilo depende de la **maestría** en él (sus puntos; umbrales `MASTERY` 20, 150, 500, 1500, 4000), no del nivel general. Ej.: pícaro → Ratero, Pícaro, Sombra, Maestro ladrón, Príncipe de los ladrones. Sin estilo todavía, el título sale de la característica más alta (empate: la más usada) y cambia cada 5 niveles (FUE → Camorrista, Combatiente, Azote del campo, Coloso, Leyenda de acero). La hoja muestra el estilo y cuánto falta para el siguiente título; el log avisa cuando cambia.
- **XP**: tabla 3.5 (nivel n con 500·n·(n−1) XP, máx. 20). Por matar: VD × 300 en niveles ≤ 3 (perro VD 1/3 = 100 XP); más arriba 300 × nivel × 2^((VD−nivel)/2). Solo para quien da el golpe final. PvP: VD = nivel de la víctima. +1 a la característica más usada cada 4 niveles.
- **Práctica**: impactar cuerpo a cuerpo entrena FUE, que te fallen entrena DES, recibir daño entrena CON. Con `10 × puntuación` puntos sube +1 si el tope por nivel lo permite (tope 20). La Con recalcula los PG máximos (`hdHp` + nivel × mod Con).
- **Ataque**: d20 + ataque base + Fue (−4 sin competencia con el arma; penalizador de armadura/escudo sin competencia) contra CA. Daño del arma + Fue (×1,5 a dos manos); crítico según el arma con tirada de confirmación.
- **PG ≤ 0**: 0 incapacitado, < 0 moribundo (−1 PG por asalto, 10 % de estabilizarse), −10 muerto → **fantasma** (sin colisión, no ataca ni toca objetos) y todo su inventario queda en el suelo. Revivir todavía no existe fuera de la arena (`/revivir`). Las criaturas mueren a 0 PG.
- **Curación**: +nivel PG cada 60 s fuera de combate (D&D da 1 por noche de descanso).
- **PvP** siempre habilitado: mismas reglas.
- **Criaturas** (`creatures.js`, solo en la arena por ahora): perro salvaje, lobo, rata terrible, kobold. Se guarda el bloque completo del Manual de Monstruos aunque se use solo una parte.
- **Objetos** (`items.js`): armas sencillas y marciales, armaduras ligeras/media/pesada y escudos con todas sus estadísticas. Un objeto por ranura (arma, armadura, escudo); arma a dos manos y escudo se excluyen. Equipar es instantáneo pero gasta el asalto. Carga y fallo arcano se guardan sin aplicar. Con un arma de proyectiles en la mano, el cuerpo a cuerpo es a puñetazos.
- **A distancia** (1 casilla = 5 pies): arcos (marciales), ballesta ligera y honda (sencillas) disparan su munición (`f`); daga, lanza y jabalina son arrojadizas; **cualquier objeto se puede arrojar** (`F`) como arma improvisada (−4, 1d4, incremento 10 pies). Ataque = ataque base + Des, −2 por incremento completo de distancia, −4 sin competencia, −4 si el objetivo está trabado en cuerpo a cuerpo con otro. Alcance: 10 incrementos disparando, 5 arrojando (y siempre dentro del FOV). Daño: arrojadizas y honda suman Fue; los arcos solo la restan si es negativa; la ballesta no la usa. Comparte el asalto con el cuerpo a cuerpo. El proyectil sigue la línea de Bresenham: se para antes de una casilla opaca o en el primer combatiente. Impactar a distancia entrena DES. Lo lanzado queda en el suelo; la munición que impacta se rompe el 50 % de las veces.
- **Habilidades** (`progression.js`, `SKILLS`): Esconderse, Moverse sigilosamente, Avistar, Escuchar, Juego de manos (claves iguales a los bloques de `CREATURES`). Bono = rangos + mod. de la característica + penalizador de armadura y escudo (las de Des). Suben por **práctica + puntos**: cada uso suma 1 a la barra (`10 × (rangos + 1)`); al llenarse gasta 1 punto de habilidad y sube 1 rango, con tope nivel + 3. Si no hay puntos o se llegó al tope, la barra espera llena. Las criaturas usan el total de su bloque.
- **Sigilo** (`stealthSystem`, una vez por asalto): con `Sneaking` se va a media velocidad y se pasa a `Hidden`. Quien ya te miraba al ocultarte te sigue viendo (`world.spotted`) hasta que te pierde de vista; cada observador nuevo tira Avistar (−1 cada 2 casillas) contra Esconderse (−10 sin ninguna casilla opaca alrededor) y, si te moviste en el último asalto, Escuchar contra Moverse sigilosamente; si gana, te detecta. `perceives()` (ver y no estar oculto para él) decide qué se envía (`syncVisibility`), quién lee el log (`witnesses`) y a quién persiguen las criaturas. Atacar o ser atacado te revela; si sigues en sigilo, al asalto siguiente vuelves a ocultarte. Un atacante no detectado deja al objetivo **desprevenido**: +2 al ataque y CA sin Des (`flat`).
- **Talentos** (`TALENTS`): el pícaro y el asesino sin clase.
  - **Ataque furtivo**: +1d6 de daño por tramo al impactar a un objetivo **desprevenido** (no te detectó) o **flanqueado** (otro enemigo suyo —criatura que lo persigue o jugador en modo combate— en la casilla opuesta a la tuya). A distancia solo hasta 6 casillas (30 pies) y sin flanqueo. Los dados no se multiplican por crítico. Cada impacto así suma práctica (también con tramo 0): el tramo n+1 pide 20·(n+1) impactos; tope ⌈nivel / 2⌉.
  - **Golpe mortal**: se aprende al cumplir ataque furtivo 3, Esconderse 8 y Moverse sigilosamente 8 **y tener una dote libre** (`learnPending`, al subir de nivel o al subir un requisito; se avisa en el log). Oculto y sin ser detectado, `stealthSystem` cuenta los asaltos que ves a cada objetivo (`world.study`; se borra al revelarte). Con 3 o más, un impacto cuerpo a cuerpo le exige Fortaleza contra CD 10 + tramo de furtivo + mod. Int: si falla, una criatura muere y un jugador cae moribundo a −1 (`deathAttack`).
- **Robo** (`steal`): contra un jugador adyacente, Juego de manos contra CD 20 se lleva un objeto no equipado al azar; la víctima tira Avistar contra la tirada del ladrón y, si la iguala, se da cuenta (y el ladrón queda a la vista). Gasta el asalto. Robar sin que te vean no te revela.
- **Munición** apilable (`stack`, columna `qty`): flechas, virotes, balas de honda; se crean en pilas de 20 y al recogerlas se juntan con la pila que ya tengas.

Para agregar: una criatura → entrada en `CREATURES`; un objeto → entrada en `ITEMS`; un texto de log → entrada en `FORMAT` (`messages.js`) y su color `.log-<kind>` en `style.css`; un comando de arena → entrada en `COMMANDS`; un mensaje del cliente → entrada en `HANDLERS` (y en el cliente, `ON` para los del servidor).

## Cliente (`public/client.js`)
Login → conexión WebSocket con el token → recibe chunks alrededor del jugador (`Map "cx,cy" → string`, descarta los que quedan a más de `keep` chunks) → render del mapa en un `<pre>` centrado en el jugador. El tamaño de la vista se calcula con el tamaño de la ventana (`measure()`), y el render agrupa casillas consecutivas del mismo color en un solo `<span>`. El chat usa `textContent`/escape para evitar inyección de HTML. Las entidades se dibujan con el glifo y color que manda el servidor (vivos sobre fantasmas sobre montones; fantasmas translúcidos, caídos con fondo rojo). Las ventanas (`#overlay`) son objetos `{onKey, render}` de `public/ui/`: mientras hay una abierta, el teclado va a ella. Las que tienen `marks()`/`hint()` (apuntado `ui/target.js`, pedir dirección `directionPrompt`) no abren el panel: resaltan casillas del mapa y ponen su ayuda en la barra de estado. `ON.fx` anima los proyectiles (25 ms por casilla); los ocultos que detectaste se dibujan translúcidos.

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
- Fantasmas sin forma de revivir fuera de la arena; criaturas solo en la arena; magia, carga, reentrenar y armaduras con tiempo de colocación pendientes. Solo existen 5 habilidades (las del sigilo y el robo).
- Las criaturas no se ocultan ni disparan; solo se roba a jugadores.
- Disparar antes de que termine el asalto se rechaza (no queda en cola como el cuerpo a cuerpo).
