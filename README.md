# ASCII MMO

MMORPG ASCII multijugador que corre en el navegador. Servidor en Node.js con WebSockets, SQLite y un Entity Component System (bitECS). Controles roguelike estilo DCSS (teclas vi).

Cómo se juega (controles, reglas, objetos, criaturas): ver [`MANUAL.md`](MANUAL.md).

## Qué hay implementado (índice)
Lista corta para no olvidar lo que ya existe; el detalle está en la sección indicada (y en `MANUAL.md` para el jugador). **Toda funcionalidad nueva agrega aquí su línea.**
- **Mundo**: generación procedural en dos niveles (macro + chunks), biomas, ríos, vados y pasos; visor; arena de pruebas → "Uso", "Generación procedural", "Tiles".
- **Cuentas y roles**: login, sesiones, roles jugador/mod/admin y comandos de chat → "Roles y comandos", "Base de datos", `npm run db`.
- **Personaje sin clases**: arquetipos de inicio (guerrero, arquero, pícaro, asesino, leñador, minero, cazador, pescador, reciario, carpintero, mampostero, herrero), habilidades por uso, nivel, dotes por requisitos, títulos por estilo → "Combate y personaje".
- **Combate D&D 3.5 en tiempo real**: cuerpo a cuerpo, disparar y arrojar, sigilo, robo, golpe mortal, moribundos y fantasmas → "Combate y personaje".
- **Movimiento**: correr y aliento, nadar y trepar, carga y agotamiento → "Combate y personaje".
- **Oficios y supervivencia**: talar, picar, despiezar (Cazador), fabricar, fogata, descanso y campamento, comida que se pudre → "Combate y personaje", "Tiles".
- **Fauna** (hoja de ruta cerrada): comportamiento, aparición por bioma, ecología por zona, rasgos especiales, caza → "Combate y personaje" (Fauna, Ecología, Caza).
- **Pesca, fase 1** (sin probar): mirar `x`, leer la zona `X`, inspeccionar `e` (Buscar), bichos que se atrapan chocando contra ellos (Pesca), carnada → "Combate y personaje" (Pesca, fase 1).
- **Acciones por objeto** (sin probar; máxima: toda acción sobre un objeto se puede hacer desde su ficha): `ACTIONS` en `ui/items.js`: equipar, comer (`eat`, en cualquier momento), despiezar lo que llevas (`butcher`), cocinar o fabricar con él, pescar, disparar, trabajar con la herramienta, arrojar, soltar → "Cliente".
- **Pesca, fase 2** (sin probar): peces como criaturas acuáticas por agua y bioma (cupo propio), pescar con caña y carnada `p` (el pez se ve venir al anzuelo), pez entero que se despieza en pescado, fibra de juncos, caña fabricable, asar pescado, arquetipo Pescador, estilo de título pescador → "Combate y personaje" (Pesca, fase 2).
- **Pesca, fase 3** (sin probar): nasa y red que se tienden en el agua y se revisan con `c` (tabla `traps`), red arrojadiza que enreda (condición `Entangled`), tridente, arquetipo Reciario → "Combate y personaje" (Pesca, fase 3). Hoja de ruta de pesca completa.
- **Animaciones de foco y estado** (estilo Dwarf Fortress) → "Cliente".
- **Industria, fase 1**: madera por especie (pino, roble, acacia), vetas en las montañas (carbón, cobre, hierro, oro, gemas), fabricar como trabajo con duración (estación, herramienta y rango mínimo por receta), carbonera y carbón vegetal (Leñador 3), curtido de pieles (habilidad Curtidor, tina, cuero curtido, correas, honda, armadura de cuero) → "Combate y personaje" (Industria), "Tiles".
- **Industria, fase 2**: Carpintero y Mampostero (habilidades, arquetipos, títulos), serrucho/martillo/cincel, tablas (pino y roble), mangos, muebles colocables (silla, mesa, cama para descansar, cofre), muros y suelos de madera y piedra, columnas, puertas (chocar abre, `o` cierra; las criaturas no las abren), cofres para guardar objetos (sin dueño), lo construido tiene dueño (tabla `builds`): el dueño lo desmonta con martillo; los demás solo pueden derribarlo (lento, ruidoso, sin recuperar nada); las puertas las abre cualquiera hasta que haya cerrajería → "Combate y personaje" (Industria, fase 2), "Tiles".
- **Industria, fase 3**: Herrero (habilidad, arquetipo, título), horno de fundición y fragua, barras de cobre/hierro/oro/acero, forja de herramientas, armas, armaduras y escudos de metal, variantes de acero (obra maestra 3.5), cuero tachonado, joyería → "Combate y personaje" (Industria, fase 3).
- **Industria, fase 4**: menús de **construir** (`B`) y **fabricar** (`C`) como CDDA, con pestañas por lo que se obtiene y detalle de la receta; repetir lo último (`-` fabricar, `_` construir); se usan materiales y herramientas de los montones y cofres a la vista a ≤ 6 casillas → "Cliente", "Combate y personaje" (Industria, fase 4). Hoja de ruta de industria completa.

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
Servidor del juego con un mundo fijo de 64×64 m (`server/world/arena.js`): círculo de piedra rodeado de muro con columnas (tapan vista y paso), un estanque (bloquea el paso, no la vista), juncos (tapan la vista, caminables), árboles, un bosquecillo, rocas sueltas, un macizo de montaña (para probar los oficios), un parche de hierba y otro de barro junto a los juncos (para inspeccionar), un **río** de 3 m que la cruza de oeste a este con **dos vados** (`v`, x 20–22 y 40–42; el resto se nada), **mar con playa** al sur (`w` desde y = 55, arena `s` en y 53–54), un charco de **lava** junto a la montaña y un pasillo estrecho. Usa `data/arena.db`, que **se borra en cada arranque** (hay que registrarse de nuevo), y el puerto 3002 para no mezclar la sesión del navegador con el juego. Abre el navegador solo.

En la arena **todos son admin**: se pueden usar todos los comandos de chat (ver "Roles y comandos").

### Roles y comandos (`server/commands.js`)
Cada cuenta tiene un rol (`users.role`: `jugador`, `mod` o `admin`). Se asigna con `npm run db -- role <usuario> <rol>` (sin argumentos lista mods y admins; vale desde el próximo inicio de sesión) o con `/rol` en el juego (al momento). Los comandos se escriben en el chat; `@jugador` (conectado, en cualquier posición) hace que el comando actúe sobre él en lugar de sobre uno mismo. Nadie puede actuar sobre alguien de su mismo rol o superior (salvo sobre sí mismo; en la arena no hay límite). Los jugadores comunes no tienen comandos. En el mundo, cada comando de mod o admin se escribe en la consola del servidor.

| Comando | Rol | Efecto |
|---|---|---|
| `/ayuda`, `/lista` | mod | comandos que puedes usar; criaturas, objetos y biomas |
| `/pos [@j]` | mod | coordenadas, bioma y chunk |
| `/quien` | mod | jugadores conectados con su posición y rol |
| `/tp <x> <y> [@j]` | mod | a esas coordenadas (o la casilla libre más cercana) |
| `/tp @j` | mod | te lleva junto a ese jugador |
| `/traer @j` | mod | lo trae a tu lado |
| `/bioma <nombre> [@j]` | mod | a la zona más cercana de ese bioma (`bosque taiga tundra glaciar pradera sabana desierto pantano paso`) |
| `/inicio [@j]` | mod | al punto de aparición del mundo |
| `/expulsar @j [motivo]` | mod | lo desconecta (puede volver a entrar) |
| `/silenciar @j <min>` | mod | no puede chatear esos minutos (0 = quitar) |
| `/heal [@j]` | mod | PG al máximo |
| `/revivir [@j]` | mod | de fantasma a vivo |
| `/fatiga <0-100> [@j]` | mod | fija el agotamiento (50 fatigado, 90 exhausto) |
| `/give <objeto> [n] [@j]` | mod | objetos al inventario (máx. 10; no mira el peso) |
| `/cadaver <especie> [n]` | mod | deja cadáveres (1–5) en casillas libres junto a ti, para despiezar |
| `/xp <n> [@j]` | mod | experiencia general sin habilidad (sube de nivel) |
| `/set <car> <valor> [@j]` | mod | cambia una característica (`fue des con int sab car`) |
| `/hab <habilidad> <rango> [@j]` | mod | fija el rango de una habilidad (`cuerpo_a_cuerpo tiro_con_arco lanzar apunalar correr esconderse robar lenador minero supervivencia`, 0 a 20); al subir respeta el tope total |
| `/ecologia [@j]` | mod | población de cada especie en el área (chunk) del jugador: n / capacidad y cuántas andan vivas |
| `/ecologia avanzar <horas> [@j]` | admin | adelanta el reloj de esa área (1–72 h) para ver la recuperación y la depredación |
| `/spawn <criatura> [n] [distancia]` | admin | criaturas junto a ti (máx. 20); con distancia, a esas casillas en una dirección al azar |
| `/colocar <tile> [n\|s\|e\|o\|ne\|no\|se\|so]` | admin | pone un tile en la casilla vecina (por defecto al este): `fogata` (encendida), `arbol`, `roca`, `muro_de_piedra`, `columna`, `suelo_de_piedra`… o su letra; sin argumentos, la lista. Queda guardado en el mundo |
| `/hambre <criatura\|todas> <0-100>` | admin | fija el hambre de las criaturas (desde 50 los depredadores cazan) |
| `/reset [radio]` | admin | borra criaturas y objetos del suelo a ese radio (30 m por defecto; en la arena, toda) |
| `/rol <usuario> <jugador\|mod\|admin>` | admin | cambia el rol de una cuenta (conectada o no) |

## Controles
| Tecla | Acción |
|---|---|
| `h` `j` `k` `l` | mover ← ↓ ↑ → |
| `y` `u` `b` `n` | mover en diagonal ↖ ↗ ↙ ↘ |
| flechas / numpad | mover (alternativa). Mantener la tecla = seguir moviéndose (el cliente repite el `move` cada 50 ms) |
| `R` | correr / dejar de correr |
| `!` | activar/desactivar el modo combate (con él, chocar contra alguien lo ataca; sin él, chocar contra un bicho —rana, cangrejo, mariposa, mosca— intenta atraparlo para carnada) |
| `g` | recoger: pide la dirección (`.`/`5` tu casilla, o una vecina); con varios objetos abre un menú; hacia una trampa tendida, la levanta (la revisa) |
| `,` | recoger lo que tienes a los pies, sin preguntar |
| `d` | soltar (menú de marcar varios) |
| `w` | menú de armas: su letra, o cursor + `Enter`, la empuña (elegir la empuñada la guarda) |
| `W` | menú de armaduras y escudos: igual, para ponerse o quitarse |
| `i` | inventario (letra: ficha del objeto con **todas sus acciones según lo que es**: `w` empuñar arma, `W` ponerse armadura o escudo, `e` comer, `c` despiezar un cadáver o pez, `C` cocinar o fabricar con él, `p` pescar con una carnada o la caña, `f` disparar el arma empuñada o su munición, `c` trabajar con una herramienta, `F` arrojar, `d` soltar; `Enter` hace la primera) |
| `f` | disparar el arma a distancia empuñada: abre el apuntado |
| `F` | arrojar un objeto (menú) y apuntar; en la ficha del inventario, `F` arroja ese objeto |
| `s` | activar/desactivar el modo sigilo |
| `r` | robar: pide una dirección |
| `x` | mirar (estilo CDDA): lista a la derecha de lo que se ve, cursor libre que describe la casilla (tile, qué se hace en él, criaturas y su estado, objetos); `Tab`/`Espacio` salta al siguiente, **`Enter` abre las acciones de esa casilla** (recoger, talar/picar/cortar, despiezar, revisar una trampa, avivar, tender, inspeccionar, pescar ahí, robar, moverte contra un bicho), `Esc`/`x` sale |
| `X` | leer la zona: bioma, agua cercana y (con Supervivencia) cuánto hay de cada especie y qué carnada se encuentra aquí; gasta el asalto |
| `p` | pescar: con caña, elige la carnada (si llevas varias) y apunta el anzuelo a una casilla de agua a la vista (empieza en la más cercana); moverte o pelear recoge el sedal |
| `e` | inspeccionar una casilla vecina (o la tuya con `.`/`5`): unos segundos buscando carnada (Buscar) y lo que esté oculto ahí |
| `c` | trabajar (oficios): pide una dirección (`.`/`5`: tu casilla); con hacha tala un árbol, con pico pica una roca, la montaña o una veta, con martillo desmonta lo construido, con cuchillo despieza un cadáver o pez (también el que tienes a los pies) o corta juncos. Moverse o pelear lo interrumpe |
| `C` | fabricar (como CDDA): ventana con pestañas (Herramientas, Armas, Armaduras, Comida, Materiales, Muebles, Joyas) y el detalle de la receta (habilidad, dificultad, estación, herramienta, materiales: lo que llevas y lo que hay cerca); ←→ / Tab / numpad 4 6 / Ctrl+h l cambian de pestaña. Usa también lo que haya en montones y cofres a la vista a ≤ 6 casillas. Fabricar lleva un rato (barra `[CURTIENDO n s]`) y moverse lo interrumpe |
| `B` | construir: igual que fabricar, con las recetas que colocan algo (fuego y estaciones, muebles, muros y suelos, puertas, trampas); pide la dirección |
| `-` / `_` | repetir lo último que fabricaste / construiste (construir: en la misma dirección respecto de donde estés) |
| `z` | descansar junto a una fogata encendida o una cama (≤ 2 casillas) / dejar de descansar |
| `o` | abrir o cerrar (pide dirección): una puerta se abre o se cierra (chocar contra una cerrada también la abre); un cofre muestra su contenido (Tab alterna sacar / guardar, se marcan varias cosas) |
| apuntado | `Tab`/`Espacio`: siguiente objetivo · vi/flechas/numpad: mover el cursor · `f`/`.`/`Enter`: lanzar · `Esc`: cancelar |
| `@` | hoja de personaje. Dentro: flechas / numpad / `Ctrl+j`/`Ctrl+k` eligen una habilidad, `L` la bloquea/desbloquea, `+` gasta un punto de característica |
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
  ecology.js          Estado de la ecología: caché de áreas (chunks), avance perezoso, tabla fauna (area, kill, skip)
  commands.js         Comandos de chat por rol (tabla COMMANDS, ROLES, runCommand)
  ecs/
    components.js     Componentes (Position, Player, Actor, Creature, Pile, Ghost, Sneaking, Hidden, Working, Fishing…)
    systems.js        Movimiento, combate (cuerpo a cuerpo y distancia), IA, sigilo, robo, moribundos, curación, montones, ocupación y visión
  rules/              Reglas D&D 3.5 puras (sin ECS ni red)
    dnd.js            Dados, creación del personaje, XP de habilidades (rangos, tope total, bloqueo), nivel, dotes, competencias, perfiles de combate (cuerpo a cuerpo y distancia), hoja
    progression.js    Lo que da el nivel (CLASS), habilidades (SKILLS, SKILL_CAP), dotes (FEATS), umbrales de Armadura y Escudo (ARMOR_RANKS, SHIELD_RANKS, TRAINING_EVERY) y arquetipos iniciales (ARCHETYPES)
    traits.js         Rasgos especiales de criaturas (TRAITS: olfato, nadar, trepar, veneno, fiebre, derribo, agarron, abalanzarse, estampida, emboscada, acecho), agua (WATER) y árboles (TREES), DAY_MS
    ecology.js        Ecología por área: capacidad (capacity, desde FAUNA y CRITTERS con cupos separados), advance (crecimiento, depredación, migración) y constantes
    hunting.js        Caza: despiece por tamaño (BUTCHER), cadáveres, comida de campamento (MEALS)
    fauna.js          Fauna por bioma (FAUNA), critters (CRITTERS, CRITTER_MAX, near/NEAR_R) y peces (FISH, FISH_MAX) por bioma con cupos propios y constantes de aparición/desaparición (FAUNA_MAX, SPAWN_*, DESPAWN_*, SAFE_R)
    fishing.js        Pesca: lanzar y picar (CAST_TILES, LURE_R, LURE_MS, BITE_CHANCE, SPAWN_R, FISH_WAIT, SWIM_WAIT), carnada (BAIT), qué se encuentra inspeccionando (FORAGE por tile, SHORE_SEA/SHORE_FRESH en la orilla, forageList), leer la zona (SURVEY_R, SURVEY_DC, abundance)
    load.js           Carga por Fuerza (limits, LOADS, loadOf) y agotamiento (FATIGUE, fatigueState, conFactor)
    recipes.js        Recetas de fabricación (RECIPES: pedernal, fogata, avivar, asar, caña, asar pescado) y constantes de la fogata (FIRE_MS, REST_R, REST_MULT)
    titles.js         Título (clase emergente): por estilo según los rangos de habilidad (STYLES); sin rangos, por característica más alta y nivel
    items.js          Catálogo de objetos (armas cuerpo a cuerpo y a distancia, munición apilable, armaduras, escudos), alcances, kit inicial, equipar
    creatures.js      Catálogo de criaturas (bloque completo del Manual de Monstruos + comportamiento: diet, temper, prey, pack, courage, territory, hungerMin, meat), critters (`bait`, helper critter) y peces (`acuatico`, waters, eats, fishDc, meatItem, corpse; helper fish)
  world/
    tiles.js          Catálogo de tiles (glifo, color, caminable)
    noise.js          Ruido determinista (hash2, valueNoise, fbm)
    path.js           Dijkstra con montículo binario (shortestPath, neighbors)
    generate.js       Mapa macro: cuotas de biomas, lagos, ríos, pasos, volcanes, spawn
    chunk.js          Tiles de un chunk 64×64 a partir del macro (bajo demanda)
    map.js            Mundo en memoria: ensureWorld, getChunk (LRU), isWalkable, biomeAt (bioma macro de una casilla), findBiome (zona más cercana de un bioma), findSpawn (modo ARENA)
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
  ui/craft.js         Menús de fabricar (C) y construir (B) con pestañas, como CDDA (recetas de init, lo que llevas y lo cercano)
  ui/chest.js         Ventana del cofre: sacar y guardar (Tab alterna)
  ui/look.js          Mirar (x, estilo CDDA): lista lateral de lo que se ve + cursor que describe la casilla (solo cliente)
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
- **`index.js`**: sirve `public/` (protegido contra path traversal), expone `POST /api/login` y `POST /api/register`, y acepta WebSockets en `/ws?token=...`. Si la cuenta necesita personaje (`needsCharacter`: sin `stats` o sin `v: 2`) manda `create` y espera el `create` del cliente (`createCharacter`) antes de `joinPlayer`. Al arrancar llama a `ensureWorld()` y `startLoop()`. Guarda posiciones al recibir SIGINT/SIGTERM.
- **`auth.js`**: usuario `[a-zA-Z0-9_]{3,16}`, contraseña de 4 a 128 caracteres. Hash `scrypt` con sal por usuario y comparación con `timingSafeEqual`. Cada login/registro crea un token (UUID) en `sessions`.
- **`db.js`**: usa `node:sqlite` (`DatabaseSync`). La ruta sale de `DB_FILE` (por defecto `data/game.db`). `saveWorld()` guarda la meta del mundo, borra los chunks y pone `x,y = NULL` a todos los usuarios en una sola transacción. `loadChunk`/`saveChunk` leen y escriben chunks comprimidos con `node:zlib` (deflate).
- **`game.js`**: crea el mundo bitECS (con `occupancy`, `vision`, `piles`, `spotted`, `study`, `nextNetId`, `dirty`, `dirtySelf`; ver cabecera de `systems.js`) y mantiene `sockets` (eid→ws), `byUser` (userId→eid) y `views` (eid→`{cx, cy, sent, ents}` chunks y entidades que tiene cada cliente).
  - `createCharacter(user, raw)`: valida el arquetipo, tira los atributos (`newCharacter`), **borra el inventario** de la cuenta (`deleteInventory`) y crea el kit del arquetipo (equipa el primer objeto de cada ranura).
  - `joinPlayer(ws, user)`: expulsa la sesión anterior del mismo usuario; carga el personaje (`migrateCharacter`; si se acaba de crear, cuenta la tirada en el log); crea la entidad, envía `init`, `self`, los chunks cercanos y las entidades que ve (y lo muestra a quienes lo ven); difunde `online`.
  - `syncChunks(eid)`: cuando el jugador cambia de chunk envía los que falten a radio 2 (5×5) y olvida los que estén a más de 3 (el cliente aplica la misma regla).
  - `leavePlayer(eid, ws, silent)`: guarda posición y personaje, `despawn` (manda `gone` a quienes lo veían) y difunde `online`. Compara el `ws` para ignorar conexiones ya expulsadas.
  - `handleMessage(eid, ws, raw)`: despacha por la tabla `HANDLERS` (`move`, `chat`, `combat`, `pickup`, `drop`, `equip`, `fire`, `throw`, `sneak`, `steal`, `run`, `raise`, `lock`, `work`, `butcher`, `eat`, `search`, `survey`, `fish`, `craft`, `rest`, `door`, `chest`, `stash`, `unstash`, `near`); cada handler valida lo suyo. `launch` valida el disparo (casilla visible, alcance, asalto), llama a `rangedAttack` (systems.js) y mueve 1 unidad del objeto al suelo o la destruye (`launchOne`); recoger junta las pilas de munición (`addToInventory`). Un chat que empieza con `/` es un comando (solo en la arena).
  - `tick()` cada 100 ms: `faunaSystem` (aparece/desaparece fauna; despawnea lo que devuelve) → `aiSystem` → `movementSystem` → `combatSystem` → `dyingSystem` → `stealthSystem` → `runSystem` → `workSystem` → `regenSystem` → `fatigueSystem` → `conditionSystem` → `toxinSystem` → `burnOut` → `rot` (lo perecedero, `rotMin`, se pudre en el suelo y encima) → `camp` (comer descansando) (fogatas vencidas → ceniza); recalcula la visión de los jugadores que se movieron; `handleEvents` (log a los testigos, borra criaturas muertas, persiste); `syncVisibility` con lo movido + `world.dirty`; chunks y aviso “Ves aquí…” al pisar un montón; `self` a los de `world.dirtySelf`.
  - `syncVisibility(changed)`: por cada jugador compara qué entidades percibe (`perceives`: FOV + sigilo) con lo que ya tiene dibujado (`views[eid].ents`): manda `ents` con las nuevas o cambiadas y `gone` con las que salieron de la vista. Las entidades **nunca** se difunden a todos.
  - Pesca, fase 2: handler `fish` (`{id, x, y}` → `startFishing`); `fishingSystem` en `tick` (con `pop` de la ecología); `fished()` aplica `fishCatch`/`fishLost` (gasta la carnada; si sale, `ecology.kill`, `despawn` del pez y su cadáver al jugador con `giveOrDrop`). `dropCorpse` lleva a la orilla (≤ 4 casillas) el cadáver de lo que muere en el agua. `entView` manda `hook` y no marca `swim` a los peces; `self.fishing = {bait, lured}`. `createCharacter` acepta `['objeto', cantidad]` en el `kit`. `/spawn` usa `spawnSpot` (peces en su agua).
  - Pesca, fase 1: `forage` con `item` → `giveOrDrop` (al inventario si cabe, si no a los pies; también lo usa `craft`); `catch` → `caught()` (`ecology.kill` si el critter tenía área, `despawn`, su carnada al jugador). `FLASH` acepta `ev.at = [x, y]` para destellar una casilla en vez de una entidad (inspeccionar).
  - Oficios: el evento `harvest` (de `workSystem`) llama a `harvest()`: `changeTile` (si el tile se agota) y los materiales caen en un montón **a los pies del jugador** (`db.createItem` + `addToPile`). `changeTile(x, y, id)` guarda el tile (`setTile`), manda `tile` a quien tenga ese chunk y recalcula la visión de los jugadores a ≤ 20 casillas.
  - Supervivencia: `craft` (handler) llama a `craft()` de systems.js, que **empieza un trabajo** (industria); al terminar, los eventos `craft`/`craftFail` pasan por `crafted(ev)`: `consume(eid, spend)` gasta materiales (baja `qty` o borra la fila; un grupo como `tronco` gasta primero el objeto exacto y luego los de su grupo, `matches`), el objeto fabricado entra con `giveOrDrop` (o al suelo si no cabe) y `place` enciende la fogata con `lightFire` (`changeTile` a `F` + `fires` en memoria y en la DB). `burnOut(now)` en cada tick apaga las vencidas (`changeTile` a `e`). `rest` alterna el descanso (`toggleRest`).
  - Destellos: la tabla `FLASH` de `handleEvents` (`attack`, `bleed`, `down`, `death`) manda a cada testigo `fx {flash: {x, y, kind}}` con la casilla de `b`.
  - `witnesses(ev)`: el log de un evento llega a los implicados y a quien percibe a alguno de ellos (salvo eventos `private`: XP, nivel, habilidades, dotes, robo, descubrimientos, avisos). Si el evento trae `path` (proyectil), también les manda `fx`.
- **`messages.js`**: `describe(ev, viewer)` redacta el evento en 2.ª persona para el implicado y en 3.ª para el resto. Es el único lugar con frases del log.
- **`commands.js`**: tabla `COMMANDS` (`{role, target?, args, help, run(ctx, args)}`); `runCommand` valida el rol del autor (`Player.role`, leído al entrar; en la arena siempre `admin`), resuelve `@jugador` en `ctx.target` y no deja actuar sobre un rol igual o superior. `game.js` arma el contexto (`commandCtx`: `teleport`, `giveItem`, `findPlayer`, `kick`, `mute`, `setRole`, `deleteItems`…). `teleport` busca casilla libre (`freeTileNear`), corta movimiento/trabajo/descanso/carrera, manda chunks y recalcula la visión. El silencio (`muted`) vive en memoria.
- **`ecs/components.js`**: `Position`, `Player {userId,name,role}`, `MoveIntent {queue}` (pasos pendientes: 1, o 2 corriendo), `Collider` (bloquea el paso), `Net {id}` (id de red único: los eid se reciclan), `Look {glyph,color,name}`, `Actor {stats,nextMove,nextAttack,lastFight,lastRegen,lastMove,breath,nextBreath,windedUntil}` (combatiente), `Inventory {items}` (`{id, base, equipped, qty}`), `CombatMode`, `Creature {kind,target,nextWander,state,mood,hunger,homeX,homeY,lastHit,lastHitBy,warnedAt,nextThink,lastThink,awayFrom,areaX,areaY,chargedAt}` (IA, fauna por bioma y ecología), `AttackIntent {target}`, `Dying {nextBleed,stable}`, `Ghost`, `Pile {items}`, `Sneaking {nextCheck}` (modo sigilo), `Hidden` (oculto), `Running` (corriendo), `Working {x,y,until}` (trabajando un tile o despiezando), `Resting` (descansando junto a una fogata), `Prone {until}` (derribado), `Grappled {by,nextCrush,nextEscape}` (agarrado), `Underwater {air,extra,next}` (hundido). bitECS 0.4: objetos con arrays (SoA); los arrays pueden guardar objetos.
- **`ecs/systems.js`**: los sistemas no hablan con la red ni la DB: devuelven **eventos** (`{type, a, b, …}`).
  - `movementSystem(world, now)`: ejecuta los pasos encolados (`enqueueMove`) que ya tocan, varios por tick si la velocidad lo pide (tope 3): `nextMove` avanza desde su valor anterior cuando el paso dura menos que el tick, para que el ritmo medio sea exacto. Tiempo por paso (`msPerStep`): velocidad del perfil, ×2 en sigilo, ÷ multiplicador corriendo. Una criatura que corre pide el siguiente paso de persecución (`chase`) mientras le sobra tiempo. Si el destino está ocupado por un combatiente y el que se mueve tiene `CombatMode` (o es una criatura con ese objetivo), crea un `AttackIntent`; sin modo combate, o corriendo, emite `peaceful`. Moribundos no se mueven; fantasmas atraviesan todo y no ocupan casilla.
  - `combatSystem(world, now)`: un ataque por asalto y entidad, ordenados por iniciativa (d20 + Des), resueltos con `attack()`: d20 + ataque contra CA (desprevenido si el atacante está oculto y no detectado), 20 natural siempre impacta y 1 siempre falla, crítico con amenaza del arma + confirmación (daño × multiplicador), XP de la habilidad del arma (y de Apuñalar si era furtivo), XP de Armadura y Escudo del atacado (si los lleva), daño, moribundo/muerte y XP por la víctima a la habilidad del golpe final.
  - `trainSkill(world, eid, key, xp, events)`: única entrada de progreso (`gainSkill`); emite `skill`, `skillDown`, `skillCap`, `level`, `feat` y `title` (`watch` compara dotes y título antes y después). `setSkillRank`, `grantXp` (arena), `raiseAbility`, `toggleLock`.
  - `rangedAttack(world, a, tx, ty, shot, now)`: recorre la línea (`line()` de `fov.js`), ataca al primer combatiente con el perfil de distancia (`attack()` con `ranged`/`path`) y devuelve dónde cae el objeto y si se rompió; no toca DB ni inventario.
  - `stealthSystem(world, now)`, `perceives(world, r, p)`, `reveal`: sigilo (ver “Combate y personaje”); `stealthSystem` también cuenta los asaltos de estudio (`world.study`) para el golpe mortal. `attack()` suma el ataque furtivo (`flanked`, desprevenido) y llama a `deathAttack`. `steal(world, a, b, now)`: tiradas del robo; devuelve el objeto y `game.js` lo pasa de inventario.
  - `aiSystem`: la criatura persigue al jugador más cercano dentro de su `perception` que percibe (FOV + sigilo; por la simetría del FOV no necesita FOV propio), ataca si está adyacente y si no deambula. Al ser atacada se defiende.
  - Inspeccionar (pesca, fase 1): `startWork(…, search = true)` usa el trabajo `searchOf()` (Buscar, sin herramienta, `SEARCH_MS`) y marca `Working.search`; al vencer, `workSystem` llama a `search()`: descubre a quien esté oculto en la casilla (`world.spotted`, evento `spotted`), sortea de `forageList` y tira d20 + Buscar contra la CD de esa carnada (`forage`). `workVerb(world, eid)` da el verbo del trabajo en curso (`self.work`). Atrapar: `bump` (choque) de un jugador **sin modo combate** (ni corriendo ni nadando) contra un critter (`bait` en `CREATURES`) llama a `catchCritter`: d20 + Pesca contra su CA de toque, gasta el asalto (mientras se recupera, chocar no hace nada), cansa (`FATIGUE.catch`); `catch` o `catchFail` (huye: `lastHitBy`). Con modo combate, el choque lo ataca como a cualquiera. `survey(world, eid, pop, now)`: agua a `SURVEY_R` y, con Supervivencia CD 10, abundancia (n/K del área) de las especies del bioma y carnada de la casilla; evento `survey`. `faunaSystem` reparte por `SPAWN_GROUPS` (fauna, critters y peces, cada uno con su tabla y su tope; los peces en una casilla de agua con `fish`, filtrando por `waters`) y respeta `near` (`nearTile`). Pesca, fase 2: `startFishing(world, eid, x, y, itemId, now)` valida caña (`bestTool(…, 'cana')`), carnada, agua con `fish`, alcance `cast` y visión, y pone `Fishing`; `stopFishing` (dentro de `stopWork`: moverse, pelear, agotarse; también al trabajar) suelta al pez y cansa por el tiempo pescando (`FATIGUE.fishSecs`). `fishingSystem(world, now, pop)`: cada `LURE_MS` `lure()` busca un pez libre a ≤ `LURE_R` al que le guste la carnada (`eats`) en esa agua o, con `BITE_CHANCE` × abundancia, hace aparecer uno de `FISH` del bioma del anzuelo a `SPAWN_R` casillas; `world.hooks` (pez → pescador) y la regla `anzuelo` (primera de `BEHAVIOR`) lo llevan al anzuelo, revelado; al llegar `bite()` tira d20 + Pesca + caña contra `fishDc`. Sin pez a los `FISH_WAIT` → `noBite`; un pez que no llega en `SWIM_WAIT` se suelta. `destroyEntity` limpia `world.hooks`. Los peces: `canEnter` solo su `waters`; en agua profunda (`DEEP`) se esconden (sigilo sin el −10 por falta de cobertura, `deepFish`). `spawnSpot(world, kind, x, y, r)` da un sitio libre según la especie (`freeTileNear` con predicado).
  - Oficios: `startWork(world, eid, x, y, now)` valida el tile (`work` en `tiles.js`) y la herramienta en el inventario (`hasTool`) y pone `Working` (duración `dnd.workMs`); devuelve `workStart` o un texto de error. `workSystem(world, now)` resuelve los vencidos: d20 + oficio contra la CD del tile, XP con `rollXp`, y emite `harvest` o `workFail`. `stopWork` (en `tryStep` y en `attack()` para ambos) lo interrumpe con `workStop`. Empezar, cortar o terminar un trabajo marca `world.dirty` (los demás reciben `work` en la entidad).
  - Supervivencia e industria: `craft(world, eid, key, x, y, now)` comprueba con `craftCheck` (rango mínimo, materiales por grupo, fogata, estación a ≤ 1 con `stationNear`, casilla de destino) y empieza un trabajo con `beginWork` (`Working.recipe`; foco en la estación, la casilla donde se coloca o la propia; duración `workMs(ms, rango)` × `toolSlow`); devuelve `workStart` o un texto de error. Al vencer, `workSystem` llama a `finishCraft`: vuelve a comprobar (si ya no se puede, `craftStop`), tira d20 + habilidad + `toolBonus` contra la CD, entrena con `rollXp`, cansa por la duración (`FATIGUE.workSecs`) y devuelve `craft` (con `spend`, `item`, `qty`, `place`, `at`) o `craftFail` (`spend` = `lose`); no toca DB ni inventario. `toggleRest` pone/quita `Resting` (hace falta `nearFire`: un tile `F` a ≤ `REST_R`); `stopRest` va junto a `stopWork` (moverse, pelear). `regenSystem` cura cada `REGEN_MS / REST_MULT` a quien descansa y le quita `Resting` (evento `restStop` con `fireOut`) si ya no hay fuego cerca.
  - `runSystem(world, now)`: aliento, una vez por asalto (ver “Correr”).
  - `dyingSystem`: PG 0 = incapacitado; PG < 0 pierde 1 por asalto (10 % de estabilizarse); −10 = muerte. `regenSystem`: +nivel PG cada 60 s sin combatir (10 s).
  - Muerte de un jugador → fantasma (`makeGhost`): suelta todo el inventario en un montón y pierde `Collider`. Las criaturas mueren a 0 PG y `game.js` las borra.
  - Montones: `addToPile`/`takeFromPile`/`pileAt` (una entidad `Pile` por casilla, `world.piles`). Ocupación: `occupy/vacate/isOccupied/freeTileNear`. `updateVision` (solo jugadores) y `sees(a, b)` como antes.
- **`world/map.js`**: objeto `world {seed,width,height,spawn}`. Con `ARENA=1` no lee ni genera `world_meta`: mundo de 64×64 y `getChunk` usa `arenaChunk()`. `getChunk(cx,cy)` busca en una caché LRU (4096 chunks ≈ 16 MB), si no en la DB y si no lo genera y lo guarda. `isWalkable(x,y)` lee el byte del chunk y lo consulta en una tabla `WALK[código]`. `tileAt(x,y)` devuelve el id del tile; `setTile(x,y,id)` lo cambia en el chunk en caché y lo guarda (solo lo llama `game.js`). `findSpawn` busca en anillos una casilla libre cerca del spawn.
- `index.js` usa `perMessageDeflate` en el WebSocket: los chunks viajan comprimidos.

### Protocolo WebSocket (JSON)
| Dirección | Mensaje | Contenido |
|---|---|---|
| cliente → servidor | `move` | `{dx, dy}` (se normaliza a -1, 0, 1) |
| cliente → servidor | `chat` | `{text}` (si empieza con `/`, comando de arena) |
| cliente → servidor | `combat` | `{}`: alterna el modo combate |
| cliente → servidor | `pickup` | `{ids, dx?, dy?}`: objetos del montón de tu casilla o de la vecina `{dx, dy}` |
| cliente → servidor | `drop` | `{ids}`: objetos de tu inventario |
| cliente → servidor | `equip` | `{id}`: equipa o quita (gasta el asalto) |
| cliente → servidor | `fire` | `{x, y}`: dispara el arma empuñada (arco, ballesta, honda) hacia esa casilla con su munición |
| cliente → servidor | `throw` | `{id, x, y}`: arroja ese objeto hacia esa casilla |
| cliente → servidor | `sneak` | `{}`: alterna el modo sigilo |
| cliente → servidor | `steal` | `{dx, dy}`: intenta robar al jugador de esa casilla vecina |
| cliente → servidor | `run` | `{}`: alterna correr |
| cliente → servidor | `create` | `{archetype}`: elige arquetipo al crear el personaje (solo antes de entrar al mundo) |
| cliente → servidor | `raise` | `{ab}`: gasta un punto de característica (+1 a `fue`…`car`) |
| cliente → servidor | `lock` | `{skill}`: bloquea/desbloquea una habilidad (no pierde rangos por el tope total) |
| cliente → servidor | `work` | `{dx, dy}`: empieza a trabajar (talar, picar, cortar, despiezar) el tile vecino en esa dirección, o el propio con `{0, 0}` |
| cliente → servidor | `eat` | `{id}`: come esa comida del inventario (gasta el asalto; suma a la comida de campamento, hasta 15 min; lo crudo puede contagiar la fiebre) |
| cliente → servidor | `butcher` | `{id}`: despieza un cadáver o pez del inventario: se deja a tus pies y empieza el despiece ahí (hace falta cuchillo) |
| cliente → servidor | `search` | `{dx, dy}`: inspecciona la casilla vecina o la propia (`0, 0`): busca carnada y descubre a quien esté oculto ahí |
| cliente → servidor | `survey` | `{}`: lee la zona (bioma, agua cercana y, con Supervivencia, fauna y carnada) |
| cliente → servidor | `fish` | `{id, x, y}`: lanza el anzuelo a esa casilla de agua con la carnada `id` del inventario (hace falta caña) |
| cliente → servidor | `craft` | `{key, dx?, dy?}`: empieza a fabricar la receta `key` (`RECIPES`, un trabajo con duración); las que colocan algo usan la casilla vecina `{dx, dy}` |
| cliente → servidor | `rest` | `{}`: alterna descansar junto a una fogata o una cama |
| cliente → servidor | `near` | `{}`: pide lo que hay cerca para fabricar (montones y cofres a la vista a ≤ `CRAFT_R`) |
| servidor → cliente | `near` | `{items: {base: n}}`: respuesta a `near` (sin el inventario) |
| cliente → servidor | `door` | `{dx, dy}`: abre o cierra la puerta vecina (cerrar pide la casilla libre) |
| cliente → servidor | `chest` | `{dx, dy}`: pide el contenido del cofre vecino |
| cliente → servidor | `stash` / `unstash` | `{dx, dy, ids}`: guarda en el cofre vecino objetos del inventario / saca del cofre al inventario (peso y letras como al recoger) |
| servidor → cliente | `chest` | `{dx, dy, items: [{id, base, qty}], max}`: contenido del cofre vecino (al abrirlo y tras cada cambio); el cliente abre la ventana del cofre |
| servidor → cliente | `create` | `{archetypes: [{key, name, text}]}`: la cuenta necesita personaje; se responde con `create` |
| servidor → cliente | `init` | `{selfId, width, height, chunk, keep, fov, tileset, items, arena, recipes, tabs, ents}` (`selfId` = tu `Net.id`; `items` = catálogo de objetos; `recipes` = `[{key, name, needs, place}]`; `ents` solo uno mismo) |
| servidor → cliente | `self` | `{sheet, items, combat, down, sneak, hidden, seenBy, running, resting, swim, tree, air, prone, grappled, net, breath: {used, max}, winded, work}` (`seenBy` = cuántos te detectaron estando oculto; `winded` = ms que faltan para poder volver a correr; `work` = `{verb, ms}` del trabajo en curso o null; `fishing` = `{bait, lured}` mientras pescas o null): hoja de personaje (ver `sheet()` en `dnd.js`; incluye `load: {lb, light, medium, heavy, tier, name}`, `fatigue: {value, state, name, penalty}`, `poisoned`, `sick` y en cada característica `eff` y `damage`; `air` = asaltos de aire bajo el agua o null), inventario `[{id, base, equipped, qty}]`, modo combate, en el suelo |
| servidor → cliente | `chunks` | `{list: [{cx, cy, data}]}`: `data` es un string de `chunk²` ids de tile (fila por fila) |
| servidor → cliente | `tile` | `{x, y, id}`: un tile cambió (árbol talado, montaña picada); llega a quien tiene ese chunk |
| servidor → cliente | `ents` | `{list: [{id, kind, name, glyph, color, x, y, ghost?, down?, hidden?, running?, resting?, tired?, mood?, swim?, tree?, under?, prone?, grappled?, net?, sick?, work?, hook?, items?}]}`: entidades (`player`, `creature`, `pile`) que entraron a tu vista o cambiaron (incluido uno mismo). `items` solo en montones; `work` = `[x, y]` del tile que está trabajando (el cliente lo hace parpadear); `hook` = `[x, y]` de su anzuelo (pesca, también parpadea); `tired` = 1 fatigado, 2 exhausto (jugadores y criaturas); `mood` = intención de una criatura (`alerta`, `hostil`, `huye`); `swim`/`tree`/`under`/`prone`/`grappled`/`net`/`sick` = condiciones (nadando, en un árbol, bajo el agua, derribado, agarrado, enredado en una red, envenenado o enfermo) |
| servidor → cliente | `gone` | `{ids}`: salieron de tu vista, murieron o se desconectaron |
| servidor → cliente | `log` | `{kind, text}`: registro del juego (combate, avisos…); `kind` → clase CSS `log-<kind>` |
| servidor → cliente | `online` | `{names}`: todos los conectados (panel lateral), a todos |
| servidor → cliente | `chat` | `{from, text, ts}` (`from: null` = mensaje del sistema) |
| servidor → cliente | `fx` | `{path, glyph, color}`: proyectil para animar (a los testigos del disparo); o `{flash: {x, y, kind}}`: destello en una casilla (`hit`, `miss`, `down`, `death`) |

Códigos de cierre: `4000` sesión iniciada en otro lugar, `4001` no autenticado, `4002` expulsado por un moderador (el motivo va en `reason`).

### Base de datos (`data/game.db`)
- `users(id, username UNIQUE NOCASE, pass_hash, salt, x, y, created, stats, role)`: `role` = `jugador` (por defecto), `mod` o `admin` (migración con `ALTER TABLE`). `stats` = personaje D&D en JSON (ver cabecera de `server/rules/dnd.js`, `v: 2`; incluye `fatigue`, `abDamage`, `poison`, `disease`, `abHealAt`); NULL o un formato anterior (sin `v: 2`) = se vuelve a crear al entrar (arquetipo + tirada) y se le borra el inventario.
- `builds(x, y, owner)`: quién construyó cada casilla (industria, fase 2); la borra `npm run generate`. Sin fila = de nadie (arena, `/colocar`).
- `items(id, owner, x, y, base, equipped, qty, born)`: `born` = ms de creación (migración; lo perecedero se pudre a los `rotMin` minutos). un objeto (o una pila de munición, `qty`) por fila; `qty` se agregó con migración. `owner` = id del usuario, o NULL si está en el suelo en (`x`, `y`); `base` = id del catálogo (`server/rules/items.js`). Los del suelo se cargan como montones al arrancar; `saveWorld` (regenerar) los borra. Un objeto con `owner` NULL sobre un tile de cofre está **dentro del cofre** (industria, fase 2), no en el suelo.
- `sessions(token, user_id, created)`
- `fauna(cx, cy, kind, n, t)`: ecología por área (chunk de 64 m): cuántos animales de cada especie hay (`n`, real) y cuándo se calculó (`t`, ms). Un área sin filas nunca se visitó (intacta). `saveWorld` la borra.
- `traps(x, y, kind, under, since)`: trampas tendidas (pesca, fase 3): `kind` = tile de la trampa (`N` nasa, `H` red), `under` = tile de agua que tapan (vuelve al revisarla), `since` = ms desde que está tendida. Se cargan al arrancar (Map `traps` de game.js); `saveWorld` las borra.
- `fires(x, y, until)`: fogatas encendidas (tile `F`) y hasta cuándo arden (ms). Se cargan al arrancar; al vencer, el tile pasa a ceniza (`e`) y la fila se borra. `saveWorld` las borra.
- `world_meta(id = 1, seed, width, height, params, macro, features, spawn_x, spawn_y)`: `params` (JSON) son las opciones usadas; `macro` es el mapa regional (1 byte por celda de 16×16 m, deflate); `features` (JSON deflate) tiene `rivers` (polilíneas `[x,y,ancho,…]` en m), `fords` (`[x,y,radio,…]`) y `volcanoes` (`[x,y,radio,…]`).
- `chunks(cx, cy, data)`: tiles de cada chunk 64×64 ya generado (4096 bytes = código ASCII del id del tile, deflate). Se crean al visitarse; los tiles trabajados (oficios) se guardan acá (`setTile`); `saveWorld` los borra. La tabla vieja `world` se elimina al arrancar.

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
| `g` / `t` | hierba / roble | `"` / `T` | sí / no | no / sí | bosque templado |
| `p` / `f` | pasto / flores | `,` / `*` | sí | no | pradera |
| `y` / `q` | pasto seco / acacia | `,` / `T` | sí / no | no | sabana |
| `s` / `c` | arena / cactus | `.` / `Y` | sí / no | no / sí | desierto |
| `b` / `u` / `z` | barro / juncos / charco turbio | `.` / `\|` / `~` | sí / sí / no | no / sí / no | pantano |
| `S` / `M` / `C` | suelo de piedra / muro de piedra / columna | `.` / `#` / `#` | sí / no / no | no / sí / sí | construidos (arena y Mampostero); `S` también queda al picar montaña |
| `F` / `e` | fogata / ceniza | `&` / `,` | no / sí | no | colocados (Supervivencia); `F` titila (`anim`) y se apaga a ceniza (tabla `fires`) |
| `N` / `H` | nasa / red tendida | `0` / `#` | no | no | colocados en el agua (pesca, fase 3; campo `trap`, tabla `traps`); se revisan con `c` (`work` con `trap`) |
| `k` / `d` / `I` / `G` / `J` | veta de carbón / cobre / hierro / oro, vena de gemas | `%` / `%` / `%` / `$` / `*` | no | sí | dentro de montaña y cumbre (industria, fase 1; `VEINS` en `chunk.js`); gemas solo en cumbres |
| `B` / `U` | carbonera / tina de curtido | `O` / `u` | no | no | estaciones colocadas (industria, fase 1; `station` de las recetas); la carbonera titila (`anim`) |
| `W` / `T` / `Q` | banco de sierra / mesa de carpintero / banco de cantero | `\` / `n` / `n` | no | no | estaciones (industria, fase 2) |
| `h` / `E` / `R` / `X` | silla / mesa / cama / cofre | `h` / `n` / `8` / `=` | sí / no / sí / no | no | muebles colocados; la cama tiene `rest` (se descansa a su lado, como la fogata); el cofre `chest` (Map `chests` de game.js) |
| `V` / `P` | muro / suelo de madera | `#` / `.` | no / sí | sí / no | construidos (Carpintero) |
| `Y` / `Z` | horno de fundición / fragua | `0` / `&` | no | no | estaciones de herrería (industria, fase 3; titilan, `anim`) |
| `D` / `O` | puerta / puerta abierta | `+` / `'` | no / sí | sí / no | campo `door` (tile al abrir/cerrar): chocar abre, `o` cierra; las criaturas no abren |

`opaco` = bloquea la visión (campo `opaque`).

**Tiles trabajables** (campo `work`: oficio, herramienta, CD, duración base, material, tile resultante):

| tile | oficio / herramienta | CD | duración (rango 0) | da | queda |
|---|---|---|---|---|---|
| `A` conífera | Leñador / hacha | 10 | 12 s | 3 troncos de pino (`tronco`) | musgo |
| `t` roble | Leñador / hacha | 14 | 15 s | 3 troncos de roble (madera dura) | hierba |
| `q` acacia | Leñador / hacha | 13 | 12 s | 2 troncos de acacia (madera dura) | pasto seco |
| `o` roca | Minero / pico | 12 | 8 s | 1 piedra | nieve, con 1/3 de probabilidad por extracción (rinde 3 de media) |
| `m` montaña / `K` cumbre | Minero / pico | 15 / 18 | 15 s | 2 piedras | suelo de piedra (túnel) |
| `u` juncos | Supervivencia / cuchillo | 8 | 4 s | 2 fibras | barro |
| `k` veta de carbón | Minero / pico | 14 | 18 s | 2 trozos de carbón | suelo de piedra con 1/6 por extracción |
| `d` cobre / `I` hierro | Minero / pico | 15 / 17 | 18 s | 1 mineral | suelo de piedra con 1/5 |
| `G` oro | Minero / pico | 20 | 18 s | 1 mineral de oro | suelo de piedra con 1/3 |
| `J` vena de gemas | Minero / pico | 22 | 18 s | 1 gema sorteada (granate 6, esmeralda 3, diamante 1: `item` como lista con pesos) | suelo de piedra con 1/2 |
| `N` nasa / `H` red tendida | Pesca / — | 8 | 3 s | lo atrapado + la trampa (`trapHaul`) | el agua de debajo (`under` de `traps`) |
| lo construido (`BUILT`): estaciones, muebles, muros, suelos, puertas, columnas | su oficio (Carpintero, Mampostero, Leñador, Curtidor) / martillo | 8 | 6 s | parte del material (o el mueble/la puerta entera) | tierra `x` (la piedra deja `S`); un cofre vuelca su contenido a los pies |

**Agua donde se pesca** (campo `fish`): `w` océano, `l` lago, `r` río, `a` arroyo, `v` vado, `z` charco turbio. Los peces viven en las de su `waters` (creatures.js); `DEEP` (`w l r`, traits.js) es el agua donde se esconden.

El campo opcional `anim` (lista de colores) hace que el cliente alterne el color del tile con su reloj de animación.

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
- **Correr** (acción de 3.5, tecla `R`, componente `Running`): velocidad ×4 (×3 con armadura pesada; +1 con la dote Correr): un humano da un paso cada 62 ms, varios por tick. Mientras corres no atacas (chocar avisa; `fire`/`throw`/`steal` se rechazan) y estás **desprevenido** (CA sin Des, y vale para el ataque furtivo). Correr y sigilo se excluyen. `runSystem`, una vez por asalto: si corriste, +1 a `Actor.breath`; pasados tantos asaltos como la Con, tirada de Con contra CD 10 + asaltos de más (+4 con Aguante); si falla, dejas de correr y quedas **sin aliento** 10 asaltos (15 s, `windedUntil`). Sin correr, recuperas 1 asalto de aliento por asalto. Solo se entrena la habilidad Correr **en peligro** (combate en los últimos 10 s o perseguido por una criatura): `RUN_XP` (5) por asalto + la XP de la tirada de Con. **Las criaturas** corren cuando su presa corre y está a más de 2 casillas, con su propio aliento (Con de su bloque; Aguante si está en sus dotes).
- **Sin clases** (diseño en `WORKFLOW-SistemaDePersonajesProgresionYHabilitdades.md`): el personaje es lo que entrena. Atributos (tirada) → habilidades (uso) → nivel (XP total).
- **Creación**: el jugador elige un **arquetipo** (`ARCHETYPES`: guerrero, arquero, pícaro, asesino, leñador, minero, cazador), que no se guarda: solo ordena la tirada (6 × 4d6 sin el menor, de mayor a menor en el orden del arquetipo), da el kit y el rango 1 en sus habilidades. Todos empiezan con Armadura 1 (competentes con armadura ligera).
- **Atributos**: no suben con el uso. En los niveles 4, 8, 12, 16 y 20 se gana 1 punto (`abilityPoints`) que el jugador reparte en la hoja (`+`, mensaje `raise`). La Con recalcula los PG máximos (`hdHp` + nivel × mod Con).
- **Habilidades** (`SKILLS`): Cuerpo a cuerpo, Tiro con arco, Lanzar, Apuñalar, Correr, Esconderse, Robar, y los oficios Leñador y Minero. Cada una guarda XP (`skillXp`); su **rango** sale de la misma curva que el nivel (`rankXp(r) = 500·r·(r−1)`, la primera XP da el rango 1, máx. 20): un especialista puro tiene rango = nivel y repartir cuesta más (la curva es cuadrática). Bono de tirada = rango + mod. de su característica (+ penalizador de armadura y escudo en Esconderse y Robar).
- **XP por uso (antigrind)**: `rollXp(need, ok)` con `need` = lo que necesitaba el d20 (CA o CD − bono): 0 si no podía fallar (need ≤ 1), si no `min(20, need)`, la mitad si falla. Ataques: XP a la habilidad del arma (y a Apuñalar si el objetivo estaba desprevenido o flanqueado). Matar suma `xpForKill(nivel, VD)` (PvP: VD = nivel de la víctima) a la habilidad del golpe final (Apuñalar si llevaba furtivo). Esconderse: contra la tirada media del mejor observador nuevo, una vez por asalto, solo si alguien tiró. Robar: contra CD 20, éxito si no te pillan. Correr: ver arriba.
- **Oficios** (tecla `c`, `Working`): Leñador (hacha: hachuela o hacha de batalla) y Minero (pico ligero o pesado). Basta con **llevar** la herramienta. Se trabaja un tile vecino durante `workMs(base, rango) = base / (1 + rango/5)`; moverse o pelear lo interrumpe. Al terminar: d20 + rango + Fue contra la CD del tile (tabla en “Tiles”): si sale, el tile cambia y el material cae a tus pies; si falla, se puede repetir. XP con `rollXp(CD − bono)`: los árboles fáciles dejan de enseñar y hay que pasar a la montaña. Las herramientas vienen solo con el arquetipo de su oficio: Leñador (hacha de batalla), Minero (pico pesado) y Cazador (cuchillo de cazador, con 3 jabalinas: armas sencillas, sin el −4 del arco marcial), cada uno con rango 1 en su oficio. Las herramientas llevan `tool` y, opcionalmente, `toolBonus` (a la tirada) y `toolSlow` (× duración): `bestTool` elige la mejor que se lleva.
- **Caza** (fase 5 de fauna; `hunting.js`): un animal muerto deja `cadaver_<especie>` (generados en `ITEMS` desde `CREATURES` con carne: `cat: 'cadaver'`, peso y CD por tamaño en `BUTCHER`, `rotMin` 20). `workOf(world, x, y)` devuelve un trabajo de despiece si hay un cadáver en el montón (Cazador, herramienta `cuchillo`: cuchillo de cazador +2, daga −2 y ×1,5 tiempo); `workSystem` emite `butcher` y game.js borra el cadáver y deja carne (`meat` de la especie), piel (`piel`; la clave `cuero` es la armadura de cuero) y hueso (mitad de carne y sin piel si falla). Los carnívoros y carroñeros se comen los cadáveres enteros (−70 de hambre). Receta `asar` (`fire: true`: fogata a ≤ 2 casillas). **Comer** (acción de la ficha, handler `eat`): en cualquier momento, `eatMeal` suma la duración de la ración a `stats.fedUntil` (hasta `FED_MAX` = 15 min por delante). **Campamento** (`camp` en game.js): descansando, se come sola una ración de `MEALS` (asada 5 min, cruda 2 min con contagio de fiebre, `catchDisease`) y `stats.fedUntil` hace que `regenSystem` cure ×`REST_MULT`; sin comida, ritmo normal. **Podrirse**: `items.born` (ms de creación); `rot` revisa montones e inventarios cada 10 s y borra lo que tiene más de `rotMin` minutos; lo perecedero no se apila.
- **Fauna** (`aiSystem`, cada criatura decide cada `THINK_MS` = 400 ms): la primera regla de `BEHAVIOR` que decide gana: **huir** (de quien la caza, de personas si es asustadiza a `wary` casillas, o de quien la hirió si sus PG bajan de `courage`, dividido por 1 + ½ por aliado a la vista), **defender** (a quien la atacó hace < 15 s, si su `temper` pelea), **territorio** (gruñido `growl` y, a los 3 s, ataque; persigue hasta 1,5 × `territory` de su `home`), **cazar** (hambre ≥ 50: especies de `prey`; personas si `huntsPeople` y están heridas, en el suelo o la manada es de 3+; los `hostil` siempre), **rematar** (carroñeros o depredadores con hambre ≥ 30 van por los moribundos), **comer** (carne de un montón, −35 de hambre por trozo, evento `eat`; o pastar en `g p y j f`), **manada** (sigue al de menor eid), **descansar** (cansada) y **deambular** (cerca de `home`). El hambre sube hasta 50 en `hungerMin` minutos. Corre para huir o alcanzar (si no está cansada ni sin aliento). Las criaturas se ven entre sí con `lineOfSight` (Bresenham desde el extremo menor, simétrica). Al morir, un animal deja su cadáver (`dropCorpse` en game.js; ver Caza). El estado de la regla va en `Creature.state` y la intención para el cliente en `Creature.mood`. Las criaturas también se cansan (`tire`: −1/−3 al ataque y CA, exhaustas a media velocidad) y descansan fuera de combate (`FATIGUE.creatureRest`).
- **Fauna por bioma** (`faunaSystem`, `fauna.js`; solo el mundo real, en la arena `biomeAt` es null y se usa `/spawn`): cada `SPAWN_MS` (5 s) por jugador vivo, si tiene menos de `FAUNA_MAX` (10) criaturas a `FAUNA_R` (50 m), prueba una casilla transitable y libre en el anillo de 25–45 m que **ningún jugador vea** (`world.vision`), sortea por peso una especie de `FAUNA[biomeAt(x, y)]` y hace aparecer su grupo (`group`, con `freeTileNear`; el sitio de aparición es su `home`). A ≤ `SAFE_R` (100 m) del punto de aparición del mundo solo aparecen especies asustadizas o herbívoras. Una criatura sin jugadores a `DESPAWN_R` (80 m) durante `DESPAWN_MS` (1 min, `Creature.awayFrom`) se quita. Las criaturas **no se guardan** (las poblaciones por zona son la fase 3).
- **Rasgos especiales** (fase 4; `traits.js`, efectos en systems.js): cada criatura lista `traits`.
  - **Agua y árboles**: `canEnter(world, eid, x, y)` decide qué se pisa (transitable; agua `WATER` para jugadores y criaturas con `nadar`; árboles `TREES` para jugadores y criaturas con `trepar`); la usan `tryStep` y la IA. Los jugadores tiran **Nadar** (CD 10 lago/charco, 15 río, 20 océano; armadura ×2 y −1 por cada 5 lb sobre la carga ligera) o **Trepar** (CD 15) en `moveCheck`: si sale, el paso dura ×4; si falla, no avanza; fallar por 5+ en el agua **hunde** (`Underwater`: Con×2 asaltos de aire, luego Con contra CD 10 + asaltos o 1d6 por asalto; salir = un paso con éxito) y en un árbol tira (1d6). Nadar cansa `FATIGUE.swim`. Nadando o agarrado no se atacan ni se usan objetos (`canHandle`, `bump`). Una criatura sin `trepar` no ataca a quien está en un árbol.
  - **Combate**: ataque completo (todos los `attacks` de la criatura si no se movió en el asalto o si se abalanzó: `chargedAt` < 1 asalto); `onHit` al impactar cuerpo a cuerpo: `veneno` (Fortaleza CD 11 o 1d6 Con; secundaria al minuto, `stats.poison`), `fiebre` (Fortaleza CD 12 o `stats.disease`: incuba 1d3 días; cada día salvación o 1d3 Des y 1d3 Con; 2 seguidas la curan), `derribo` (Fue + tamaño enfrentada: `Prone` 1 asalto, +4 a los ataques cuerpo a cuerpo contra él, no se mueve ni ataca), `agarron` (presa enfrentada con el `grapple` del bloque; el jugador, Cuerpo a cuerpo + Fue: `Grappled`, no se mueve, el captor repite su daño cada asalto; moverse = intento de escape una vez por asalto); `estampida` (si uno de la manada huye, huyen todos y arrollan 1d12, Reflejos CD 18 la mitad).
  - **Daño de característica** (`dnd.damageAbility`/`healAbility`, `stats.abDamage`): baja `eff` (y con la Con, los PG); Con 0 = muerte, las demás no bajan de 1; se cura 1 punto por día de juego (`DAY_MS` = 5 min), ×5 descansando junto a la fogata (`toxinSystem`). A las criaturas el veneno y la fiebre les quitan PG.
  - **Sentidos**: `olfato` percibe a ≤ 6 casillas sin línea de visión ni sigilo; `emboscada` (regla `acechar`: con hambre se acerca oculta con `Sneaking` y sigue oculta al cazar) y `acecho` (regla `esperar`: quieta y oculta).
  - Sistemas: `conditionSystem` (derribado, agarrado, ahogarse) y `toxinSystem` (veneno, fiebre, curación), después de `fatigueSystem`.
- **Ecología por área** (fase 3; `rules/ecology.js` + `server/ecology.js`): cada chunk de 64 m guarda cuántos animales de cada especie tiene (tabla `fauna`). **Capacidad** `K`: cada zona de 16 m del chunk reparte `ZONE_ANIMALS` (1,25) animales según los pesos de `FAUNA` de su bioma (un chunk entero de bosque: ~20). Un área nueva nace intacta (`n = K`). Al consultarla (`ecology.area`, perezoso) avanza en pasos de 0,1 h desde su `t`: herbívoros logísticos a `R_PREY` 1,1/h (del 10 % a la mitad en ~2 h), omnívoros a `R_OMNI` 0,5/h; cada depredador come `EAT` 0,3 animales/h de sus `prey` (repartido por abundancia) y tiende a `K × comida` a `R_PRED` 0,3/h (sin presas modeladas en el área no pasa hambre); todas migran a `MIGRATE` 0,1/h hacia la fracción media de las vecinas (una vecina nunca visitada cuenta intacta). `faunaSystem` sortea la especie por **disponibles** = ⌊n⌋ − vivas de esa área (`Creature.areaX/Y`) entre las del bioma de la casilla. Cada muerte de un animal del mundo resta 1 (`ecology.kill`); desaparecer por lejanía no. Las de `/spawn` no tienen área. Caché LRU de 2048 áreas; se guarda cada 30 s o al morir un animal.
- **Carga** (`load.js`, tabla de 3.5 por Fuerza **base**): `limits(fue)` = ligera ⅓, media ⅔ y pesada = máximo de la tabla (Fue 10: 33/66/100 lb). El peso es `weightOf(items)` (Σ `lb × qty`, también lo equipado). Media: Des máx. +3, penalizador −3, 20 pies; pesada: Des máx. +1, −6, 20 pies, correr ×3. No se suman a los de la armadura: cuenta el peor. Recoger, robar o fabricar algo que pase de la carga pesada se rechaza (lo robado o fabricado cae a los pies); `/give` de la arena no mira el peso. Sigue el límite de 52 objetos. En systems.js el equipo para las reglas sale de `gear(world, eid)` = `{...equipped(items), lb, load}`.
- **Agotamiento** (`stats.fatigue` 0–100, `FATIGUE` en `load.js`): entra solo por `tire(world, eid, n, events)`; lo que cansa se multiplica por `conFactor` (−10 % por cada +1 de Con, mínimo la mitad). Cansan: el trabajo (+1 cada 3 s de trabajo terminado), cada ataque hecho (+1) y recibido (+0,5, impacte o no), cada asalto corriendo (+1) y cada paso con carga media/pesada (+0,05/+0,15). `fatigueSystem` (cada 1 s) recupera −0,5/s descansando junto a la fogata y −1/min quieto 5 s, fuera de combate, sin trabajar y con carga ligera. **Fatigado** (≥ 50): −2 Fue y Des (`eff`), no corre (`canRun`). **Exhausto** (≥ 90): −6 Fue y Des, media velocidad, no corre ni trabaja. Al cambiar de estado: evento `fatigue` (los testigos solo ven el exhausto), quita `Running`, corta el trabajo; `ents.tired` para los demás.
- **Pesca, fase 1** (`fishing.js`): habilidades **Buscar** (Int, grupo Percepción) y **Pesca** (`pescador`, Sab, Oficios). Carnada = `cat: 'carnada'` (`BAIT`: gusano, caracol, rana, mosca, mariposa, camarón, mejillón, cangrejo; apilable, no se pudre). **Inspeccionar** (tecla `e`): trabajo de `SEARCH_MS` (6 s con rango 0) sobre la casilla vecina o la propia; al terminar sortea de `forageList` (por tile: gusanos en hierba/pasto/barro, caracoles en musgo/juncos/árboles, mariposas en flores…; en el agua o junto a ella manda la orilla: salada `SHORE_SEA` mejillón/cangrejo/camarón, dulce `SHORE_FRESH` camarón/caracol/rana/gusano; nada en arena, nieve o hielo) y tira d20 + Buscar contra la CD de esa carnada (8–14). También descubre a quien esté oculto en esa casilla. **Critters** (`bait` en `CREATURES`: rana, cangrejo, mariposa, mosca; diminutos, asustadizos, dieta `insectivoro`, sin cadáver): aparecen por bioma desde `CRITTERS` con **cupo propio** (`ZONE_CRITTERS` = 2 por zona en la ecología y `CRITTER_MAX` = 6 cerca de cada jugador: no le quitan sitio a la fauna); las filas con `near` solo aparecen con ese agua a ≤ `NEAR_R` (cangrejo junto al mar, rana junto al agua dulce fuera del pantano). **Atrapar** (chocar contra el critter sin modo combate): d20 + Pesca contra la CA de toque del critter, gasta el asalto y cansa (`FATIGUE.catch`); si falla, huye. **Leer la zona** (tecla `X`): bioma y agua a ≤ 8 casillas; con Supervivencia CD 10, abundancia de cada especie del bioma (n/K del área: abunda ≥ 66 %, hay ≥ 33 %, escasea ≥ 5 %, casi no queda) y carnada de tu casilla. Gasta el asalto y cansa `FATIGUE.survey`.
- **Pesca, fase 2** (tecla `p`; `fishing.js`, `fishingSystem`): con una **caña** (`cana_de_pescar`, `cat: 'herramienta'`, `tool: 'cana'`, `cast` 6; basta llevarla) y una carnada, el anzuelo cae en agua con `fish` a ≤ 6 casillas a la vista. Cada 2 s se busca un pez cercano (≤ 8) libre al que le guste la carnada; si no hay, puede aparecer uno de la ecología del área del anzuelo (35 % × abundancia: **sobrepescar hace que piquen menos**). El pez sale de su escondite, nada hasta el anzuelo (se ve venir) y pica: d20 + Pesca + Sab (+ `toolBonus` de la caña) contra su `fishDc` (10–16). Salga o no se gasta 1 carnada; si sale, el **pez entero** (`cadaver_<pez>`, nombre propio por `corpse`, se pudre a los 20 min) va al inventario; si falla, el pez huye. Sin picada en 60 s se recoge el sedal y se conserva la carnada. Pescar cansa poco (`FATIGUE.fishSecs` = 10 s por punto). **Peces** (`acuatico`, adaptados; diminutos o pequeños, asustadizos, se esconden en agua profunda): agua dulce trucha, salmón (frío), carpa, bagre (cálido), anguila, perca, lucio; mar caballa, lubina, bacalao. Cada uno con `waters` y `eats` (carnadas). Por bioma en `FISH` (cupo propio `ZONE_FISH` = 3 por zona, `FISH_MAX` = 6 cerca del jugador): los de río en los biomas de tierra, los de lago en `LAKE`, los de mar en `OCEAN`. El despiece del pez (cuchillo, CD de su tamaño) da `pescado` (`meatItem`), sin piel ni hueso. **Fibra**: cortar juncos `u` con cuchillo (Supervivencia CD 8, 2 fibras, queda barro). Recetas: caña (1 tronco + 2 fibras, CD 10; fallar pierde 1 fibra) y asar pescado (CD 5, junto a una fogata). `MEALS`: carne asada 5 min, pescado asado 4, crudos 2 (fiebre). Arquetipo **Pescador** (caña, 6 gusanos, daga, acolchada; Pesca 1) y estilo de título `pescador`. Leer la zona muestra también los peces del agua cercana (de los biomas de esa agua).
- **Pesca, fase 3** (`fishing.js`: `TRAPS`, `TRAP_WATERS`, `NET`): **trampas**: nasa (Supervivencia CD 12: 2 troncos + 2 fibras) y red (CD 14: 6 fibras) se tienden con las recetas `tender_nasa`/`tender_red` (Pesca CD 5, `place` `N`/`H` sobre agua `w l r a z` sin nadie encima; los vados no). `place()` de game.js las registra con `setTrap` (Map y tabla `traps`, guarda el agua de debajo). Revisarlas (`c`, trabajo `CHECK` de tiles.js, Pesca CD 8, 3 s) emite `trapCheck` → `checkTrap`: `trapHaul(kind, under, x, y, minutos, pop)` tira cada `everyMin` (nasa 5 min, red 8) con `chance` (0,6 / 0,5) hasta `max` (6 / 4); la nasa saca bichos de su agua (salada: mejillón, cangrejo, camarón; dulce: camarón, caracol, rana), la red peces enteros del bioma que viven en esa agua, descontados de la ecología (`ecology.kill`, sin pasar de los que hay). Todo va al jugador con la trampa (`giveOrDrop`) y el agua vuelve (`changeTile`). **Red arrojadiza** (`red`, arma marcial con `entangle`, alcance 1 incremento = 2 casillas, habilidad Lanzar): `rangedAttack` marca `net` y `attack()` la resuelve como **ataque de toque** (`touchAc`: el bloque de la criatura; el jugador, su CA sin armadura ni escudo) **sin daño**; si impacta, `entangle()` pone `Entangled`: no se mueve (`tryStep` → `escapeNet` una vez por asalto: d20 + Des contra 20 o d20 + Fue + tamaño contra 25, la mejor), −2 al ataque y −2 a la CA (`NET`). La red cae en la casilla del blanco. **Tridente**: 1d8, ×2, perforante, marcial, arrojadizo (10 pies). Arquetipo **Reciario** (tridente empuñado, red, daga, acolchada; Cuerpo a cuerpo y Lanzar 1). Las recetas llegan al cliente con `skill` (el menú las agrupa por habilidad).
- **Supervivencia** (Sab, grupo Oficios; tecla `C`, `RECIPES` en `recipes.js`): fabricar = d20 + Supervivencia contra la CD de la receta al terminar el trabajo (un asalto por defecto; ver Industria), XP con `rollXp`. Pedernal (2 piedras, CD 10; fallar pierde 1 piedra), fogata (3 troncos + 1 pedernal, CD 12; se coloca en una casilla vecina libre o sobre ceniza; fallar no cuesta nada), avivar (1 tronco, CD 5, sobre fogata o ceniza: arde `FIRE_MS` = 30 min desde ahora). **Descanso** (tecla `z`, `Resting`) a ≤ `REST_R` = 2 casillas de una fogata encendida: la curación natural va `REST_MULT` = 6 veces más seguido (cada 10 s); sigue pidiendo estar fuera de combate. El agotamiento llega en la fase 3.
- **Nivel** (1–20): `stats.xp` = toda la XP ganada por las habilidades (no baja), con la tabla 3.5 (nivel n con 500·n·(n−1)). Da PG (d8, máximo en el 1) y salvaciones (las tres ⌊1 + 5·nivel/12⌋), y es el techo natural de cada rango. Pasado el 20 la XP sigue subiendo habilidades.
- **Tope total** (`SKILL_CAP` = 60 rangos sumados): un rango nuevo que lo pasaría quita uno a la habilidad **no bloqueada** con el uso más antiguo (`skillUsed`), nunca a la que se entrena. Si todas las demás están bloqueadas (`skillLock`, tecla `L` en la hoja), la barra se queda llena sin subir (`skillCap` avisa).
- **Dotes** (`FEATS`): se tienen mientras se cumplen los requisitos (no se guardan; se avisa al ganarlas o perderlas): **Correr** (Correr 3: ×5), **Aguante** (Correr 6: +4 a la tirada de Con), **Golpe mortal** (Apuñalar 8, Esconderse 6, DES 15). Una dote nueva = una fila con `requires: {skills, ab, level}`.
- **Armadura y Escudo** (habilidades, grupo Defensa; antes eran competencias): los rangos dan la **competencia** (`ARMOR_RANKS`: ligera 1, media 4, pesada 8; `SHIELD_RANKS` 1). Sin competencia, el penalizador del equipo se resta al ataque. **Entrenamiento**: cada `TRAINING_EVERY` (4) rangos, −1 al penalizador (hasta 0) y +1 a la Des máxima de la armadura; −1 al del escudo (`fitted()` en dnd.js, lo usan `characterProfile`, `rangedProfile` y `skillBonus`). Suben al **recibir ataques** con el equipo puesto: `rollXp(22 − (CA − ataque), !impacto)` (enseña más quien cuesta parar; nada quien nunca acierta). Cruzar un umbral avisa (`competence`, detectado en `watch`). Todos empiezan con Armadura 1. Los personajes con competencias viejas (`stats.prof`) se migran a rangos equivalentes (la XP suma al nivel). Las **armas** no tienen competencia: una marcial sin ningún rango en su habilidad da −4.
- **Título** (`titles.js`): la "clase" emergente. Cada estilo (`STYLES`) pondera rangos: combatiente (Cuerpo a cuerpo ×2, Correr ×0,5), arquero (Tiro con arco ×2, Esconderse y Correr ×0,5), hostigador (Lanzar ×2, Correr ×0,5), pícaro (Robar ×2, Esconderse ×1), asesino (Apuñalar ×2, Esconderse ×1), corredor (Correr ×2), leñador (Leñador ×2), minero (Minero ×2). Gana el de más puntos entre los que tienen rango en su habilidad principal (la primera); el título sube con ese rango (1, 5, 10, 15, 20). Sin rangos, el título sale de la característica más alta y del tramo de 5 niveles.
- **Ataque**: d20 + rango de Cuerpo a cuerpo (hace de ataque base) + Fue (−4 con arma marcial sin rangos; penalizador de armadura/escudo sin competencia) contra CA. Daño del arma + Fue (×1,5 a dos manos); crítico según el arma con tirada de confirmación.
- **PG ≤ 0**: 0 incapacitado, < 0 moribundo (−1 PG por asalto, 10 % de estabilizarse), −10 muerto → **fantasma** (sin colisión, no ataca ni toca objetos) y todo su inventario queda en el suelo. Revivir todavía no existe fuera de la arena (`/revivir`). Las criaturas mueren a 0 PG.
- **Curación**: +nivel PG cada 60 s fuera de combate (D&D da 1 por noche de descanso).
- **PvP** siempre habilitado: mismas reglas.
- **Criaturas** (`creatures.js`, solo en la arena por ahora): perro salvaje, lobo, rata terrible, kobold. Se guarda el bloque completo del Manual de Monstruos aunque se use solo una parte.
- **Objetos** (`items.js`): armas sencillas y marciales, armaduras ligeras/media/pesada y escudos con todas sus estadísticas. Un objeto por ranura (arma, armadura, escudo); arma a dos manos y escudo se excluyen. Equipar es instantáneo pero gasta el asalto. El fallo arcano se guarda sin aplicar. Con un arma de proyectiles en la mano, el cuerpo a cuerpo es a puñetazos.
- **A distancia** (1 casilla = 5 pies): arcos (marciales), ballesta ligera y honda (sencillas) disparan su munición (`f`); daga, lanza y jabalina son arrojadizas; **cualquier objeto se puede arrojar** (`F`) como arma improvisada (−4, 1d4, incremento 10 pies). Ataque = rango de Tiro con arco (disparar) o de Lanzar (arrojar) + Des, −2 por incremento completo de distancia, −4 con arma marcial sin rangos, −4 si el objetivo está trabado en cuerpo a cuerpo con otro. Alcance: 10 incrementos disparando, 5 arrojando (y siempre dentro del FOV). Daño: arrojadizas y honda suman Fue; los arcos solo la restan si es negativa; la ballesta no la usa. Comparte el asalto con el cuerpo a cuerpo. El proyectil sigue la línea de Bresenham: se para antes de una casilla opaca o en el primer combatiente. Lo lanzado queda en el suelo; la munición que impacta se rompe el 50 % de las veces.
- **Sigilo** (`stealthSystem`, una vez por asalto): con `Sneaking` se va a media velocidad y se pasa a `Hidden`. Quien ya te miraba al ocultarte te sigue viendo (`world.spotted`) hasta que te pierde de vista; cada observador nuevo tira Avistar (−1 cada 2 casillas) contra Esconderse (−10 sin ninguna casilla opaca alrededor) y, si te moviste en el último asalto, Escuchar contra Esconderse; si gana, te detecta. Los jugadores no entrenan Avistar ni Escuchar: su **percepción** es Sab + ½ nivel; las criaturas usan su bloque (`skill()` traduce las claves del bloque a las habilidades del jugador). `perceives()` (ver y no estar oculto para él) decide qué se envía (`syncVisibility`), quién lee el log (`witnesses`) y a quién persiguen las criaturas. Atacar o ser atacado te revela; si sigues en sigilo, al asalto siguiente vuelves a ocultarte. Un atacante no detectado deja al objetivo **desprevenido**: +2 al ataque y CA sin Des (`flat`).
- **Apuñalar**:
  - **Ataque furtivo**: +⌈Apuñalar/2⌉ d6 de daño al impactar a un objetivo **desprevenido** (no te detectó) o **flanqueado** (otro enemigo suyo —criatura que lo persigue o jugador en modo combate— en la casilla opuesta a la tuya). A distancia solo hasta 6 casillas (30 pies) y sin flanqueo. Los dados no se multiplican por crítico. Esos ataques entrenan Apuñalar aunque todavía no tengas dados.
  - **Golpe mortal** (dote): oculto y sin ser detectado, `stealthSystem` cuenta los asaltos que ves a cada objetivo (`world.study`; se borra al revelarte). Con 3 o más, un impacto cuerpo a cuerpo le exige Fortaleza contra CD 10 + dados de furtivo + mod. Int: si falla, una criatura muere y un jugador cae moribundo a −1 (`deathAttack`).
- **Robo** (`steal`): contra un jugador adyacente, Robar contra CD 20 se lleva un objeto no equipado al azar; la víctima tira Avistar contra la tirada del ladrón y, si la iguala, se da cuenta (y el ladrón queda a la vista). Gasta el asalto. Robar sin que te vean no te revela.
- **Munición** apilable (`stack`, columna `qty`): flechas, virotes, balas de honda; se crean en pilas de 20 y al recogerlas se juntan con la pila que ya tengas.
- **Herramientas y materiales**: las armas con `tool` (`hacha`, `pico`) sirven para los oficios. Los materiales (`cat: 'material'`, `stack: 1`: tronco 10 lb, piedra 5 lb) se apilan al recogerlos.
- **Industria, fase 1** (`recipes.js`, `tiles.js`, `chunk.js`): **madera por especie**: la conífera da `tronco` (pino, blanda, CD 10), el roble `tronco_roble` (CD 14, 15 s) y la acacia `tronco_acacia` (CD 13); los duros llevan `is: 'tronco'` y sirven donde una receta pide troncos (`matches`; `group` da el nombre "troncos" en las recetas, `needName`). **Vetas** (`VEINS` en `chunk.js`: manchas de `fbm` dentro de `m`/`K`, la primera fila que cumple gana): carbón (común), cobre, hierro, oro (más en cumbres) y gemas (solo cumbres); se trabajan con pico como la montaña pero rinden varias veces (`left`) y la de gemas sortea la gema (`item` como lista `[[objeto, peso]]`, `weighted`). **Fabricar es un trabajo** (`Working.recipe`, barra con el gerundio del `verb` de la receta, la estación parpadea, moverse o pelear lo corta, cansa por la duración) y las recetas aceptan `rank` (rango mínimo: "desbloquea"), `station` (tile a ≤ 1), `tool`, `ms`, `verb` y `qty`. **Carbonera** (`B`, Leñador 3, CD 12: 6 piedras + 2 troncos, se coloca) y **carbón vegetal** (junto a ella, Leñador 3, CD 12: 3 troncos → 2 carbón, 20 s; fallar pierde 1 tronco). **Curtidor** (Int, Oficios; estilo de título `curtidor`): **tina de curtido** (`U`, CD 10: 3 troncos + 2 piedras, se coloca), **cuero curtido** (junto a la tina, CD 10: 2 pieles → 1, 30 s), **correas** (cuchillo, CD 8: 1 cuero → 4), **honda** (cuchillo, CD 8: cuero + correa) y **armadura de cuero** (Curtidor 2, cuchillo, CD 14: 4 cueros + 2 correas). Objetos: `carbon`, `mineral_cobre`/`hierro`/`oro`, `granate`, `esmeralda`, `diamante` (sin uso hasta la herrería), `cuero_curtido`, `correa`. Las vetas necesitan `npm run generate` (los chunks ya guardados no cambian).
- **Industria, fase 2** (`recipes.js`, `tiles.js`, game.js): habilidades **Carpintero** y **Mampostero** (Int, Oficios; estilos de título y arquetipos con serrucho/martillo/hachuela o cincel/martillo/pico ligero). Herramientas `serrucho`, `martillo`, `cincel` (`cat: 'herramienta'`; las recetas las piden con `tool`). **Carpintero**: banco de sierra `W` (4 troncos + 2 piedras, serrucho) → tablas (1 tronco → 3 `tabla`; de roble → 3 `tabla_roble`, `is: 'tabla'`); mesa de carpintero `T` (4 tablas, martillo) → mangos de roble (rango 2), silla, mesa, cama (rango 2, + 2 pieles), cofre (rango 2, + correas), puerta (rango 3, + correas); muro (`V`, 4 tablas) y suelo de madera (`P`, 2 tablas) se construyen en su sitio. **Mampostero**: banco de cantero `Q` (4 piedras + 2 troncos, cincel) → bloques de piedra (2 piedras, cincel); muro de piedra (`M`, 3 bloques), suelo de piedra (`S`, 1), columna (`C`, 4, rango 3) y **colocar una puerta** (`D`). **Muebles** (`cat: 'mueble'`, `place`): se fabrican como objetos y se colocan con `colocar_<clave>` (recetas generadas desde `ITEMS` en recipes.js; `placeSkill` elige la habilidad: la puerta, Mampostero). **Descanso**: `nearRest` busca tiles con `rest` (fogata y cama); cocinar sigue pidiendo fogata (`nearFire`). **Puertas**: `tryStep` emite `door` cuando un jugador choca contra una cerrada (gasta el paso); el handler `door` abre o cierra la vecina; `handleEvents` cambia el tile con `changeTile` (`door` del tile). `canEnter` no deja pasar a las criaturas por una cerrada. **Cofres**: el contenido son objetos del suelo (`owner NULL`) en la casilla del cofre; `startLoop` los mete en el Map `chests` en vez de en montones; `stash`/`unstash` mueven filas (juntan pilas, `CHEST_MAX` = 30 filas, peso y letras al sacar); se pudren dentro (`rot`); desmontarlo o `/colocar` encima vuelca el contenido (`spillChest`). **Dueños** (tabla `builds` + `world.builds`, que lee systems.js y escribe game.js con `setOwner`): fabricar algo que se coloca (`crafted` → `place(…, owner)`) guarda a quien lo construyó; `/colocar` no pone dueño; desmontar o derribar lo borra. **Desmontar** (solo el dueño, o cualquiera si no tiene): `work` `BUILT` de tiles.js (martillo, CD 8, 6 s), devuelve parte del material. **Derribar** (lo de otro): `workOf(world, x, y, eid)` cambia el trabajo por `SIEGE[material]` (madera: hacha, CD 18, 60 s; puerta: hacha, CD 20, 120 s; piedra: pico, CD 22, 180 s; acortado por el rango, cansa por la duración), `workStart` y `harvest` dejan de ser privados (los testigos lo oyen) y destellan la casilla (`FLASH`), y no deja nada (`item: null`). **Puertas y cofres**: sin cerradura, los abre cualquiera (la cerrajería llegará más adelante). Los muros `M`/`C` de la arena no tienen dueño.
- **Industria, fase 3** (`recipes.js`: `FORGE`, `JEWELS`; `items.js`: `STEEL`): habilidad **Herrero** (Int, Oficios; estilo de título y arquetipo con martillo, cincel y maza ligera). **Horno de fundición** `Y` (6 bloques de piedra + 2 piedras, martillo: depende del mampostero) → barras: cobre (2 minerales + 1 carbón, CD 10), hierro (2 minerales + 2 carbones, CD 13), oro (rango 2, CD 14), **acero** (1 barra de hierro + 2 carbones, rango 4, CD 16); fallar pierde carbón. **Fragua** `Z` (4 bloques + 2 barras de hierro) + martillo → `FORGE`: cada fila (objeto → materiales, rango, CD, s) genera la receta de hierro y la de acero (`<clave>_acero`: barras de acero, rango +3, CD +4): martillo, cincel, serrucho, cuchillo de cazador, daga, hachuela, picos, hacha de batalla, maza ligera, lanza y tridente (con tabla de roble), espadas, espadón, escudos de hierro (nuevos: `escudo_ligero_de_hierro`, `escudo_pesado_de_hierro`), camisote, cota de mallas y armadura de bandas (con correas y cuero). Las herramientas piden **mangos de roble** (carpintero); las espadas y armaduras, **correas** (curtidor). **Cuero tachonado**: armadura de cuero + 1 barra de hierro. **Acero** (`STEEL` en items.js genera `<clave>_acero` = obra maestra 3.5): armas `mwAtk: 1` (lo suman `characterProfile` y `rangedProfile`), armaduras y escudos penalizador +1 (hasta 0), herramientas `toolBonus` +2; `mw: true` para la ficha. **Joyería** (`JEWELS`, fragua + cincel, `cat: 'joya'`): brazalete de cobre, anillo y collar de oro, anillos con granate, esmeralda o diamante; solo valen su `cost`.
- **Industria, fase 4** (menús como CDDA): `B` construir (recetas con `place`) y `C` fabricar (el resto) en `ui/craft.js`: pestañas por lo que se obtiene (`recipeTab` en recipes.js: por categoría del objeto o por el tile colocado; orden en `TABS`, mandado en `init.tabs`; cada receta trae `tab`, `dc`, `item`, `verb`), lista ordenada (lo que se puede hacer ya, lo que falta, lo bloqueado por rango) y detalle. `-`/`_` repiten la última fabricación / construcción (cliente: `lastCraft`, `lastBuild` con su dirección relativa). **Lo cercano**: `craftSources(world, eid)` (systems.js) = inventario + montones (`world.piles`) y cofres (`world.chests`, el Map de game.js) a ≤ `CRAFT_R` = 6 casillas que el jugador ve; `craftCheck` cuenta ahí y `toolFor` busca ahí la herramienta de una receta (los oficios siguen pidiendo llevarla); `crafted` gasta con `consumeNear` (inventario primero, luego montones —`takeFromPile`/`updatePileLook`/`despawn`— y cofres). El handler `near` manda `{base: n}` de lo cercano; el cliente lo pide al abrir los menús y tras cada `self` con el menú abierto.

Para agregar: una criatura → entrada en `CREATURES`; un objeto → entrada en `ITEMS`; un texto de log → entrada en `FORMAT` (`messages.js`) y su color `.log-<kind>` en `style.css`; un comando de chat → entrada en `COMMANDS` (con su `role`); un mensaje del cliente → entrada en `HANDLERS` (y en el cliente, `ON` para los del servidor).

## Cliente (`public/client.js`)
Login → conexión WebSocket con el token → (si llega `create`, menú de arquetipo que no se puede cerrar; `render()` sin jugador solo dibuja esa ventana) → recibe chunks alrededor del jugador (`Map "cx,cy" → string`, descarta los que quedan a más de `keep` chunks) → render del mapa en un `<pre>` centrado en el jugador. El tamaño de la vista se calcula con el tamaño de la ventana (`measure()`), y el render agrupa casillas consecutivas del mismo color en un solo `<span>`. El chat usa `textContent`/escape para evitar inyección de HTML. Las entidades se dibujan con el glifo y color que manda el servidor (vivos sobre fantasmas sobre montones; fantasmas translúcidos, caídos con fondo rojo). Las ventanas (`#overlay`) son objetos `{onKey, render}` de `public/ui/`: mientras hay una abierta, el teclado va a ella. Las que tienen `marks()`/`hint()` (apuntado `ui/target.js`, pedir dirección `directionPrompt`, mirar `ui/look.js`) no abren el panel: resaltan casillas del mapa y ponen su ayuda en la barra de estado; mirar además tiene `side` y muestra su lista en el panel, a la derecha (`#overlay.side`). `directionPrompt(title, onDir, self)` con `self` acepta `.`/`5` para la propia casilla (inspeccionar `e`, trabajar `c`, recoger `g`); si `onDir` abre otra ventana, esa queda abierta. **Acciones sobre una casilla** (`tileActions(x, y)` en client.js, `ui.tileMenu`): mirar (`x`) → `Enter` ofrece lo que se puede hacer en la casilla del cursor según lo que hay (montón, `work` del tile, cadáver, recetas con `on` que incluyen ese tile —`init.recipes` lleva `on`—, agua con `fish`, criatura o jugador al lado); una acción nueva sobre casillas = un `push` ahí. Recoger: `pickupAt(dx, dy)` (`g` con dirección, `,` aquí). **Ficha de objeto** (`itemView` en `ui/items.js`): sus acciones salen de la tabla `ACTIONS` (`key`, `label`, `when(c)` según la categoría o `tool` del catálogo, `run(ctx, it)`); cada objeto ofrece solo las que le aplican. Una acción nueva para un tipo de objeto = una fila. `ON.tile` reemplaza un tile en el chunk recibido (oficios); la barra de estado muestra `[TALANDO n s]` / `[PICANDO n s]` / `[INSPECCIONANDO n s]`, `[PESCANDO · carnada]` / `[PESCANDO · ¡ALGO SE ACERCA!]`, `[COMIDO n min]` (fuera del campamento, `fed` de `self`), `[FATIGADO n]`/`[EXHAUSTO n]` y `[CARGA MEDIA|PESADA lb/máx]`; el título del inventario lleva el peso. `ON.fx` anima los proyectiles (25 ms por casilla) o registra un destello (`flash`); los ocultos que detectaste se dibujan translúcidos. **Animaciones** (estilo Dwarf Fortress): un reloj (`FRAME_MS` = 250 ms, `phase()`/`blink()`) vuelve a dibujar el mapa en cada fase; el tile que alguien trabaja (`work` de la entidad) parpadea invertido, los destellos (`flashes`) pintan la casilla un instante, la tabla `STATUS` alterna el glifo de una entidad con el de su estado (en el suelo `↓`, criatura hostil en rojo, que avisa `!`, que huye en amarillo, descansando `z`, exhausto `~`, tú con pocos PG en rojo, fatigado en amarillo apagado) y los tiles con `anim` cambian de color (fogata). Detalle y convención en `.claude/rules/client.md`.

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
npm run db -- role <usuario> <rol>    # jugador | mod | admin (sin argumentos: lista mods y admins)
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
- Fantasmas sin forma de revivir fuera de la arena; magia, reentrenar y armaduras con tiempo de colocación pendientes. Las criaturas no se guardan (reiniciar el servidor las borra; la ecología por zona sí se guarda). Oficios: Leñador, Minero, Supervivencia, Cazador, Pesca, Curtidor, Carpintero, Mampostero y Herrero; sin cerrajería (puertas y cofres sin cerradura), sin durabilidad de herramientas y las joyas aún no tienen uso; los valores de agotamiento (`FATIGUE`) están sin balancear. Los árboles y rocas talados no vuelven a crecer.
- Las criaturas no se ocultan ni disparan; solo se roba a jugadores.
- Disparar antes de que termine el asalto se rechaza (no queda en cola como el cuerpo a cuerpo).
