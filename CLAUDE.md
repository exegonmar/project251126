# CLAUDE.md

Juego ASCII MMO en el navegador: Node + `ws` + `node:sqlite` + bitECS. Arquitectura y protocolo en `README.md`; visión del juego en `DESIGN_DOCUMENT.md`; manual del jugador en `MANUAL.md`; no duplicarlos aquí. Reglas por área en `.claude/rules/` (cliente, servidor/ECS, generación, reglas D&D, scripts, flujo de trabajo).

## Reglas de trabajo (preferencias del usuario)
- Responder en español.
- **KISS**: solución mínima, sin abstracciones de más, sin dependencias nuevas salvo necesidad real.
- **No ejecutar comprobaciones, tests, builds ni arrancar el servidor**: las hace el usuario. Escribir el código y terminar indicando cómo probarlo.
- Cambios grandes: usar modo plan y preguntar lo ambiguo antes de implementar.
- **Documentar siempre** ("¿de qué sirve implementar si luego nos olvidamos de que está?"): toda funcionalidad nueva agrega su línea al índice "Qué hay implementado" del README y se revisa que no quede texto viejo que la contradiga. Cada cambio, también los pequeños, actualiza `README.md` (módulos, protocolo, DB, tiles, controles), este archivo (convenciones/trampas nuevas), los `.claude/rules/*.md` afectados y la memoria del proyecto. Si el cambio lo nota el jugador (controles, reglas, objetos, criaturas, comandos de arena), también `MANUAL.md`.
- **Paridad de controles**: toda UI con teclado usa vi-keys + flechas + numpad (`public/ui/keys.js`).

## Comandos
- `npm start`: servidor en :3000 (genera el mundo si no existe).
- `npm run generate [-- seed] [--size N --ocean N ...]`: regenera el mundo y resetea posiciones (cuentas se conservan). Con el servidor detenido.
- `npm run db -- backup|dump|restore <archivo>|revoke-sessions|list`: respaldo y restauración de la base (`scripts/db.js`).
- `npm run viewer [-- flags]`: visor en :3001; sin flags muestra el mundo guardado, con flags una vista previa en memoria.
- `npm run arena`: arena de pruebas en :3002 (`data/arena.db`, se borra en cada arranque; comandos `/ayuda`).

## Convenciones del código
- ESM (`"type": "module"`), sin clases, sin bundler, sin TypeScript.
- bitECS **0.4**: componentes son objetos de arrays (`{x: [], y: []}`); `query(world, [A, B])`, `addComponent(world, eid, Comp)`. No usar la API de 0.3 (`defineComponent`, `defineQuery`).
- La lógica de juego va en sistemas (`server/ecs/systems.js`); `game.js` solo orquesta conexiones y mensajes. Los sistemas no envían ni escriben en la DB: devuelven eventos `{type, a, b, …}`; el texto del log solo en `server/messages.js` (`FORMAT`).
- Reglas D&D 3.5 puras en `server/rules/` (sin ECS ni red). Extender por tablas: `CREATURES`, `ITEMS`, `SKILLS`, `FEATS`, `ARCHETYPES`, `STYLES`, `TITLES`, `FORMAT`, `COMMANDS` (chat por rol, `server/commands.js`), `HANDLERS` (mensajes del cliente), `RECIPES` (fabricar), `FLASH` (destellos, game.js), `BEHAVIOR` (IA de criaturas, systems.js), `TRAITS` (rasgos de criaturas), `ON`/`MAP_KEYS`/`STATUS` (cliente).
- **Sin clases, progresión por habilidades** (diseño del usuario en `WORKFLOW-SistemaDePersonajesProgresionYHabilitdades.md`): atributos (tirada al crear, +1 manual en niveles 4/8/12/16/20) → habilidades (`SKILLS`, XP por uso) → nivel (suma de la XP de habilidades). No mostrar clases; la identidad es el título (`titles.js`, estilos ponderados por rangos). El arquetipo (`ARCHETYPES`) es solo el comienzo, no se guarda.
- **Toda acción nueva cansa** (decisión del usuario): al agregar una acción física (oficio, combate, movimiento, fabricar…) se le da su tasa en `FATIGUE` y se llama a `tire`. Correr cansa siempre, haya peligro o no (es a propósito: limita correr).
- **Todo agotamiento entra por `tire(world, eid, n, events)`** (systems.js; tasas en `FATIGUE` de `server/rules/load.js`), como la progresión por `trainSkill`. La carga sale de `gear(world, eid)` (`{...equipped, lb, load}`): en systems.js usar `gear`, no `equipped`, para todo lo que pase por `dnd.js`.
- **Toda progresión entra por `trainSkill(world, eid, key, xp, events)`** con XP antigrind (`rollXp(need, ok)`: 0 si no podía fallar). Una habilidad nueva = fila en `SKILLS` + `trainSkill` donde se use; una dote nueva = fila en `FEATS` con `requires` (se evalúan en vivo, no se guardan). Los atributos no suben con el uso.
- Rango de habilidad = misma curva que el nivel (`rankXp`), así rango ≤ nivel sin tope explícito. Las habilidades de combate hacen de ataque base (no hay BAB por nivel). Tope total `SKILL_CAP` (60) con pérdida de la menos usada no bloqueada (`skillLock`).
- **Animaciones de foco y estado** (estilo Dwarf Fortress, pedido del usuario): toda mecánica nueva con foco (casilla que se trabaja/apunta) o estado (del personaje o de un tile) se muestra en el mapa con el reloj del cliente (`FRAME_MS`, `STATUS`, `flashes`, `anim` de tiles), no solo con texto. Sin animaciones CSS. Detalle en `.claude/rules/client.md`.
- Cliente en módulos: `client.js` + `public/ui/` (menús, hoja, log, teclas, mirar). Una ventana con `marks()` y `side` (mirar) marca el mapa y además muestra su `render()` en el panel a la derecha. Las ventanas son objetos `{onKey, render}`; colores del log solo en `style.css` (`.log-<kind>`).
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
- Las entidades (jugadores, criaturas, montones) se envían filtradas por FOV (`syncVisibility` en `game.js`), nunca con `broadcast`. `broadcast` solo para chat y `online`. El log de combate va a los testigos (`witnesses`).
- La regla de descarte de chunks (`KEEP_R` en `game.js`, `keep` en el cliente) debe ser la misma en ambos lados o el cliente se queda sin chunks.
- Cambiar `CHUNK`, `REGION` o los ids de tiles invalida los mundos guardados.
- Las claves de `ITEMS` se guardan en la tabla `items`: renombrar o borrar una deja huérfanas las filas (se ignoran al cargar).
- Personajes sin `v: 2` (o `users.stats` NULL) pasan por la creación al conectarse (`index.js` manda `create` antes de `joinPlayer`) y **pierden su inventario** (`deleteInventory`). Si se agregan campos a un personaje v2, contemplarlos en `migrateCharacter`; si se cambia su forma de modo incompatible, subir `VERSION` en `dnd.js` (recrea a todos).
- El objeto `user` viene de `SELECT u.*` (`getUserByToken`): no ponerle campos temporales con nombres de columnas de `users` (`created` es la fecha de alta; por eso la creación usa `user.newChar`).
- El cliente identifica entidades por `Net.id` (creciente), nunca por eid (se reciclan). `selfId` es el `Net.id` propio.
- **Roles** (`users.role`: jugador, mod, admin): un comando nuevo es una fila de `COMMANDS` con su `role` (y `target: true` si acepta `@jugador`). El rol se lee al entrar (`Player.role`; `/rol` lo cambia al momento, el script `npm run db -- role` desde el próximo inicio de sesión). En la arena todos son admin. Nadie actúa sobre un rol igual o superior. Mover jugadores solo con `teleport` (game.js). `/colocar` usa `changeTile` (o `lightFire` para la fogata): cualquier tile nuevo de `TILES` (muebles, muros…) se puede colocar sin tocar el comando.
- `db.js` y `map.js` leen `DB_FILE`/`ARENA` al cargarse: `scripts/arena.js` los pone antes de un `import()` dinámico.
- bitECS 0.4 difiere las bajas de las queries hasta la siguiente `query()`: no llamar a `query()` dentro de un bucle que itera otra query y quita componentes.
- En las reglas de combate **1 casilla = 5 pies** (`msPerTile`, alcances): no confundir con la escala del mundo (1 tile = 1 m).
- `line()` de `public/fov.js` la usan el servidor (proyectiles) y el cliente (línea de apuntado): si cambia, cambia en ambos.
- Una ventana con `marks()` (apuntado) no usa `#overlay`: marca casillas del mapa y pone su `hint()` en la barra de estado.
- `rangedAttack` no toca la DB ni el inventario: devuelve dónde cae el proyectil y si se rompió; `game.js` (`launchOne`) mueve la unidad. Los objetos llevan `qty` en todos lados (inventario, montones, DB).
- Visibilidad entre entidades: usar `perceives(world, r, p)` (FOV + sigilo), no `sees`, para decidir qué se envía, quién es testigo y a quién persigue una criatura. `sees` solo sabe del FOV y necesita que `a` tenga visión (jugador).
- `world.spotted` y `world.study` guardan eids: `destroyEntity` los limpia (se reciclan). `reveal` borra el estudio: en `attack()` se lee `studied` **antes** de revelar.
- Movimiento con cola (`MoveIntent.queue`, `enqueueMove`): 1 paso pendiente, 2 corriendo. `nextMove` se acumula desde su valor anterior solo si el paso dura menos que el tick (`TICK_MS` de `systems.js` debe coincidir con el de `game.js`). El cliente repite `move` cada 50 ms mientras la tecla esté apretada (no usa el autorepeat del sistema).
- Correr y sigilo se excluyen (`run` quita `Sneaking`, `sneak` quita `Running`). Correr deja desprevenido en `attack()` (`flat`).
- `ROUND_MS` (1,5 s) es la base de ataques y velocidades (`msPerTile`); cambiarlo cambia el ritmo de todo.
- No usar Ctrl+letra para acciones: Chrome no deja capturar Ctrl+N/W/T. En menús las letras eligen objetos: el cursor va con flechas/numpad/Ctrl+j/k.
- Las letras de los objetos son las del inventario (orden por categoría y nombre, `rows()` en `ui/items.js`): los menús filtrados (`w` armas, `W` armaduras/escudos) conservan esa letra (`letter` en la fila), no reasignan desde `a`.
- Las competencias de armadura y escudo salen de los rangos de las habilidades `armadura` y `escudo` (`ARMOR_RANKS` por `weight` de la armadura, `SHIELD_RANKS`); no hay `stats.prof` (se migra). Todo lo que lea penalizadores o Des máxima de armadura/escudo pasa por `fitted()` (entrenamiento) en dnd.js, una sola vez. Las armas no tienen competencia: `prof: 'marcial'` da −4 sin `MARTIAL_RANKS` en la habilidad del arma (`weaponSkill`: cuerpo a cuerpo, `fire` → tiro con arco, `throw` → lanzar).
- Las claves de `SKILLS` se guardan en `stats.skillXp`/`skillLock`: renombrar una pierde su XP. Las tiradas de sigilo usan las claves del bloque de criaturas (`avistar`, `escuchar`, `esconderse`, `moverse_sigilosamente`, `juego_de_manos`); `skill()` en systems.js las traduce para jugadores (`PLAYER_SKILL`; percepción = Sab + ½ nivel).
- `stats.xp` (nivel) no baja aunque una habilidad pierda rangos por el tope total; la XP de cada habilidad sí.
- **Los tiles cambian en caliente** (oficios): solo con `changeTile` de `game.js` (`setTile` de `map.js` + mensaje `tile` + visión recalculada). Los sistemas no llaman a `setTile` (escribe en la DB): `workSystem` emite `harvest`. `npm run generate` borra los tiles trabajados.
- Lo que se puede trabajar (talar/picar) se define solo en el campo `work` de `server/world/tiles.js` (oficio, herramienta, CD, duración, material, tile resultante). Las herramientas son armas con `tool` (`hacha`, `pico`) y basta con llevarlas. El material cae en la casilla del jugador, no en la trabajada (puede seguir sin poder pisarse).
- `Working` se interrumpe con `stopWork` en `tryStep` y en `attack()`: una acción nueva que deba cortar el trabajo tiene que llamarlo.
- Fogatas: el tile `F` y la tabla `fires` (DB) + el Map `fires` de `game.js` van juntos: encender/apagar solo con `lightFire`/`burnOut`. `craft()` no toca DB ni inventario (game.js aplica `spend` con `consume`). `regenSystem` devuelve eventos.
- La capacidad de carga usa la Fue **base** (`s.ab.fue`), no la efectiva (`eff`, baja con el agotamiento): así cansarse no sobrecarga de golpe. Las características efectivas solo se usan en `dnd.js` (`eff`). El límite de 52 objetos sigue además del peso.
- **Fauna**: ninguna criatura ataca "porque sí" (salvo `temper: 'hostil'`, monstruos). Toda conducta nueva es una regla de `BEHAVIOR` (systems.js) que devuelve `{state, target, mood, act}`; los datos de cada especie van en `creatures.js`. Las criaturas se ven entre sí con `lineOfSight` (no tienen `world.vision`): `inView` la usa cuando ninguno es jugador. `aiSystem` devuelve eventos y solo quita carne del mundo (`eatFromPile`); game.js la borra de la DB (evento `eat`) y crea la carne de los muertos (`dropMeat`).
- Objetos perecederos (`rotMin` en `ITEMS`: carne, cadáveres): se pudren desde su creación (`items.born`) en el suelo **y** en el inventario (`rot()` en game.js; `rotting` cachea la edad). No se apilan con lo que ya llevas.
- Cadáveres: `cadaver_<especie>` se generan en `ITEMS` a partir de `CREATURES` (con `meat`): renombrar una especie deja huérfanos los cadáveres guardados. Despiezar = un trabajo más (`workOf(world, x, y)`), herramienta `cuchillo`.
- Comer es parte del descanso (`camp` en game.js): sin `stats.fedUntil` vigente, el descanso junto al fuego cura al ritmo normal.
- **Fauna por bioma** solo en `FAUNA` (`server/rules/fauna.js`) y los **critters** solo en `CRITTERS` (misma forma, **cupo propio**: `ZONE_CRITTERS` en la ecología y `CRITTER_MAX` cerca del jugador, para no quitarle sitio a la fauna; `SPAWN_GROUPS` en systems.js). Una fila con `near` solo aparece con ese tile a ≤ `NEAR_R`; `faunaSystem` la hace aparecer fuera de la vista de todos y la quita lejos de los jugadores. Las criaturas **no se guardan** en la DB (reiniciar las borra). En la arena no aparece nada solo (`biomeAt` es null sin macro). `biomeAt` lee el macro (`ctx`), no los tiles.
- **Ecología** (`server/ecology.js` + `rules/ecology.js`): los números por área (chunk) solo cambian por `advance` (al consultarla) y `kill` (muerte de un animal con área). `FAUNA` sigue siendo la única tabla de qué vive dónde (sus pesos dan la capacidad). Las criaturas de `/spawn` no tienen área (`areaX = -1`) y no cuentan. `npm run generate` borra la tabla `fauna`. En la arena las áreas quedan vacías.
- **Rasgos** (`server/rules/traits.js`): uno nuevo = fila en `TRAITS` + su efecto una sola vez en systems.js (`onHit`, `canEnter`, reglas de `BEHAVIOR`, `conditionSystem`). Quien se mueve usa `canEnter`, no `isWalkable` (el agua y los árboles dependen de quién). El daño de característica solo con `dnd.damageAbility`/`healAbility` (ajusta PG); `eff()` ya lo resta. 1 día de juego = `DAY_MS` (5 min). Si una criatura tiene una habilidad que tiene sentido para personas, también la tienen los jugadores (Nadar, Trepar).
- **Pesca** (`server/rules/fishing.js`): la carnada sale solo de `BAIT` (genera los objetos `cat: 'carnada'` en items.js; no se pudre para que se apile) y lo que se encuentra inspeccionando solo de `FORAGE`/`SHORE_*` (`forageList`). Un critter atrapable = criatura con `bait` (diminuta, asustadiza, `meat: 0`, dieta `insectivoro` para que no paste ni coma carne del suelo). Inspeccionar es un trabajo más (`startWork(…, search = true)`, `Working.search`): el verbo del trabajo en curso sale de `workVerb`, no de `workOf`.
- La clave `cuero` de `ITEMS` es la **armadura** de cuero; el material del despiece es `piel` (antes la clave estaba repetida y los kits entregaban el material en vez de la armadura).
- Hoja de ruta de pesca: 1) mirar (`x`), leer la zona (`X`), inspeccionar (`e`), critters que se atrapan chocando contra ellos sin modo combate (`bump` → `catchCritter`) (hecho, sin probar); 2) peces como criaturas acuáticas por agua y bioma, pescar con caña y carnada (`p`), pescado, caña y arquetipo Pescador; 3) nasa y red tendidas (tabla `traps`), tridente, red como arma (enredado) y arquetipo Reciario.
- Hoja de ruta de fauna: 1) comportamiento (hecho y probado); 2) aparición por bioma (hecho y probado); 3) ecología por zona (hecho y probado); 4) habilidades especiales (hecho y probado); 5) caza y productos (hecho y probado). Hoja de ruta de fauna cerrada. 3) ecología por zona; 4) habilidades (`TRAITS`; **si existe Nadar para criaturas, también para jugadores**); 5) caza y productos.
- Fantasmas no tienen `Collider` ni ocupan casilla; criaturas a ≤ 0 PG siguen existiendo hasta que `handleEvents` las borra en el mismo tick (`targetable` las excluye).

## Ideas pendientes (no implementadas)
- Caducidad de sesiones, límite de frecuencia de chat/login.
- Construir/colocar tiles en juego (muros, suelos): ya existe `changeTile` en `game.js` (lo usan los oficios).
- Profesiones (`WORKFLOW -  Sistema de Profesiones y Supervivencia.md`), en 3 fases: 1) Leñador y Minero (hecho); 2) Supervivencia, recetas (`RECIPES`), pedernal, fogata colocable y descanso (hecho y probado; el descanso cura ×6); 3) carga 3.5 por Fue y agotamiento (hecho y probado; valores de `FATIGUE` a balancear con el juego). Leñador se estanca con árboles fáciles (CD 10): aceptado por ahora.
- Revivir fantasmas fuera de la arena; criaturas en el mundo por bioma (spawn tables, fase 2 de fauna); más dotes por requisitos; magia como habilidades (mismo patrón que `SKILLS`); rebrote de árboles y minerales; criaturas que se ocultan o disparan; tiempo de colocarse armadura, enfermedades y ataques especiales de criaturas.
