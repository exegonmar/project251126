# CLAUDE.md

Juego ASCII MMO en el navegador: Node + `ws` + `node:sqlite` + bitECS. Arquitectura, protocolo, DB e índice "Qué hay implementado" en `README.md`; visión del juego en `DESIGN_DOCUMENT.md`; manual del jugador en `MANUAL.md`. Reglas y trampas por área en `.claude/rules/` (se cargan al tocar esa área): `server-ecs.md`, `client.md`, `dnd-rules.md`, `world-generation.md`, `scripts.md`; el flujo de trabajo completo en `workflow.md`. Este archivo tiene solo lo que vale para todo el proyecto: no repetir aquí lo de las reglas por área ni el estado de las hojas de ruta (eso va en el índice del README).

## Reglas de trabajo (preferencias del usuario)
- Responder en español. **KISS**: solución mínima, sin abstracciones de más ni dependencias nuevas salvo necesidad real.
- **No ejecutar** tests, builds, `npm start`, `npm run generate`/`arena`/`viewer` ni la base: los corre el usuario. **Sí** `node --check <archivo>` sobre cada `.js` modificado antes de dar un cambio por terminado (solo sintaxis: no arranca nada ni toca datos; decisión del usuario tras un `const` duplicado que rompió el arranque). Terminar indicando cómo probarlo.
- Cambios grandes o ambiguos: modo plan y preguntar lo que sea del usuario antes de implementar.
- **Documentar siempre**, en el mismo cambio y según la tabla "dónde se anota cada cosa" de `.claude/rules/workflow.md` (README, MANUAL, CLAUDE.md, reglas por área, memoria). Toda funcionalidad nueva o fase agrega su línea al índice del README; buscar y corregir texto viejo que la contradiga.
- **Novedades de la portada**: en cada merge a `main` (fin de hoja de ruta o cambio suelto), agregar arriba de `CHANGELOG` (`public/changelog.js`) una entrada `{date, title, text}`: fecha del merge, título corto y resumen amigable para el jugador, sin código.
- **Hojas de ruta** (flujo fijo, detalle en `workflow.md`): una rama por hoja de ruta; un commit por fase cuando el usuario la aprueba; al cerrarla, merge squash a `main` + commit `DOCS`; nunca push salvo que lo pida.
- **Probar sin esperar**: toda mecánica que tarde (días de juego, azar, entrenar, criar) trae en el mismo cambio su comando de arena para saltear la espera (como `/domar`, `/sexo`, `/truco`, `/hambre`). Al cerrar cada fase, entregar la prueba como checklist con los comandos exactos.
- **Paridad de controles**: toda UI con teclado usa vi-keys + flechas + numpad (`public/ui/keys.js`).

## Comandos
- Producción: `deploy/` (systemd + Caddy + backup.sh) y la sección "Despliegue" del README; variables `HOST`, `TRUST_PROXY`.
- `npm start`: servidor en :3000 (genera el mundo si no existe).
- `npm run generate [-- seed] [--size N --ocean N ...]`: regenera el mundo y resetea posiciones (cuentas se conservan). Con el servidor detenido.
- `npm run db -- backup|dump|restore <archivo>|revoke-sessions|list`: respaldo y restauración de la base (`scripts/db.js`).
- `npm run viewer [-- flags]`: visor en :3001; sin flags muestra el mundo guardado, con flags una vista previa en memoria.
- `npm run arena`: arena de pruebas en :3002 (`data/arena.db`, se borra en cada arranque; comandos `/ayuda`; todos son admin).

## Convenciones del código
- ESM (`"type": "module"`), sin clases, sin bundler, sin TypeScript. `client.js` es un módulo ES (sin globales).
- bitECS **0.4**: componentes son objetos de arrays (`{x: [], y: []}`); `query(world, [A, B])`, `addComponent(world, eid, Comp)`. Nunca la API de 0.3 (`defineComponent`, `defineQuery`).
- **Las 3 capas** (decisión del usuario: mantener ECS y ordenar los límites, épica #35):
  1. **Reglas puras** (`server/rules/`): tablas y funciones sin estado (D&D 3.5, recetas, precios); no conocen el mundo.
  2. **Decisiones** (sistemas: `server/ecs/systems.js`; los de la ciudad en `server/ecs/town.js`, los de las guaridas en `server/ecs/lairs.js`): leen el mundo, deciden y **devuelven eventos** `{type, a, b, …}`; pueden cambiar componentes, pero **nunca** escriben en la DB ni envían (no importan `db` ni `send`).
  3. **Efectos** (`game.js` y sus módulos de `server/game/`: `state`, `items`, `lights`, `farm`, `vehicles`, `pets`, `city`, `justice`, `barter`; «de game.js» en estas notas incluye esos módulos): aplican los eventos (`handleEvents`), guardan, envían y mantienen el estado persistente del mundo. **No deciden reglas de juego.** El texto del log solo en `server/messages.js` (`FORMAT`).
  - **Prueba rápida** al escribir en game.js: ¿tiene un `if` que es una regla del juego (quién, cuándo, cuánto, si puede)? Entonces va en un sistema.
- **¿Componente o Map de `world`?** Estado **de una entidad** que los sistemas consultan → **componente** (se va solo al destruir la entidad, se recorre con `query`). Estado **de una casilla** o del mundo → Map en `world` con un solo dueño que lo escribe (`locks`, `chests`, `crops`, `fills`, `lights`). Estado **de un personaje** (sobrevive a desconectarse) → Map por `charId` o `Actor.stats` (`wanted`). **Índices inversos y cachés** derivados de componentes → Map documentado como índice (`lassos`, `hooks`, `dogs`, `vision`, `explored`). **Relaciones entre dos entidades** → Map (`spotted`, `study`, `heard`). Quien agrega un componente inicializa todos sus campos (el eid se recicla con los valores viejos). Detalle y deuda conocida en `.claude/rules/server-ecs.md`.
- Extender por tablas: `CREATURES`, `ITEMS`, `SKILLS`, `FEATS`, `ARCHETYPES`, `STYLES`, `RECIPES`, `TRAITS`, `TRICKS`, `PRODUCTS`, `FORMAT`, `COMMANDS`, `HANDLERS`, `FLASH`, `BEHAVIOR` (servidor); `ON`, `MAP_KEYS`, `BAR`, `STATUS`, `ACTIONS` (cliente).
- El servidor es autoritativo: validar todo lo que llega por WebSocket. Los tiles se definen solo en `server/world/tiles.js`; el cliente los recibe en `init`.
- **Sin clases de personaje** (diseño del usuario, `sprints/ROADMAP - SistemaDePersonajesProgresionYHabilitdades.md`): atributos (tirada, +1 manual en niveles 4/8/12/16/20) → habilidades (`SKILLS`, XP por uso) → nivel. La identidad es el título (`titles.js`); el arquetipo es solo el comienzo.
- **Grados de habilidad** (decisión del usuario): novato 0–4, aprendiz 5–9, experto 10–14, maestro 15–20 (`gradeOf`). Nada exige un grado: la dificultad la pone la CD (`GRADE_DC` ≈ inicio del grado + 12) y fallar gasta el material (`lose`). Las recetas llevan `grade` (de ahí su CD y su `lose`) y no hay `rank`; lo sencillo es de cobre (`COPPER`). Épica #44.
- **Toda progresión** entra por `trainSkill(world, eid, key, xp, events)` con XP antigrind (`rollXp(need, ok)`: 0 si no podía fallar o si falló lo imposible). **Todo agotamiento** entra por `tire(world, eid, n, events)` con su tasa en `FATIGUE` (`rules/load.js`). Equipo para las reglas: `gear(world, eid)`, no `equipped`.

## Reglas del usuario (MÁXIMAS)
- **Componentes reutilizables** («es la gracia del ECS»): todo rol o comportamiento nuevo (testigo, guardián, bolsa, atrapable…) es un componente que cualquier entidad puede tener, agregado desde la tabla (`CREATURES`/`ITEMS`) o a mano; los sistemas consultan el componente, nunca el `kind` concreto. Ejemplos: `Witness` (flag `witness` → `spawnCreature`), `Guardian` (flag `guardian`, o la orden «guardar» de una mascota).
- **Toda acción nueva cansa**: tasa en `FATIGUE` + `tire`. Correr cansa siempre (a propósito).
- **Objetos y casillas**: toda acción sobre un objeto del inventario se puede hacer desde su ficha (`ACTIONS` de `ui/items.js`, misma función de `ui` que su tecla del mapa; si necesita el servidor, un handler que valide que es suyo y de ese tipo). Toda acción sobre una casilla o una entidad (también las que hoy piden dirección: construir, colocar, demoler, abrir…, y desplazarse) se ofrece en mirar → `Enter` **a cualquier distancia**: una fila en `TILE_ACTIONS` (`public/ui/actions.js`) con su `reach`; si está lejos, el servidor camina y la hace (`goto`, su `t` en `GOTO_THEN`). Las teclas que piden dirección aceptan la propia casilla cuando tiene sentido. Lo mismo con las mascotas: `m` → `Enter` (`ui.petActions`).
- **Animaciones de foco y estado** (estilo Dwarf Fortress): toda mecánica con foco o estado se ve en el mapa (`FRAME_MS`, `STATUS`, `FLASH`/`flashes`, `anim` de tiles), no solo en el log. Sin animaciones CSS.
- **Menús**: en dos columnas `| lista | info de lo seleccionado |` (`.split`); la barra de acciones (`#bar`, tabla `BAR`) a la derecha del chat, y una ventana con `col: true` la reemplaza en el mismo lugar sin achicar nunca el mapa (se cierra con `Esc` o con una tecla que no use, `'pass'`). Toda tecla nueva del mapa va en `MAP_KEYS` y en `BAR`. **El texto siempre se acomoda en su caja**: parte sus líneas, nunca se corre a la derecha ni queda fuera de la vista (`overflow-wrap: anywhere` y `min-width: 0` en las columnas de `.split`).
- **Las cualidades son de la criatura** (máxima del usuario): un rasgo o propiedad de una especie (comer cadáveres, robar, beber, rematar, emboscar, no dormir…) vale **donde esté la criatura**: en su guarida, suelta, traída con `/spawn` o de mascota. Se implementa en las reglas generales de `BEHAVIOR` (o donde aplique a todos); la guarida solo agrega lo suyo (alarma, correa, puestos, rutinas, cofre).
- **Criaturas**: si un animal no existe en D&D 3.5, su ficha sale del más parecido que sí (anotarlo: "Adaptado: ficha del …"). Ninguna ataca "porque sí" (salvo `temper: 'hostil'`). Si una criatura tiene una habilidad que tiene sentido para personas, también la tienen los jugadores (Nadar, Trepar).
- **Tiempo de juego**: la unidad es el día de juego, `DAY_MS` = **2 horas** (`rules/time.js`, que reexporta el reloj de `public/clock.js`: la hora del día es `hourOf(Date.now(), world.clockShift)`, nunca guardada); todo lo que dure días se expresa en múltiplos de `DAY_MS`. Vale para todo (cárcel, enfermedades, mascotas, granja, rebrote, ciudad, NPC); el balance de cada mecánica lo hace el usuario con jugadores reales.
- **Mascotas**: el instinto (defenderse, huir, comer, descansar) manda sobre las órdenes.
- **El trabajo es libre** (cooperativo, aunque haya riesgo de robo): cualquiera puede hacer cualquier trabajo sobre lo de otro (sembrar, cosechar, regar, preparar el barril, avivar el fuego, reparar…); nada de comprobar dueño en un trabajo. La propiedad (`isMine`) solo decide desmontar vs. demoler (destruir lo ajeno es demolición y, en la ciudad, delito), el robo de cofres en la ciudad y a quién le llegan los avisos.
- **No es una economía de consumo**: arreglar o mantener algo nunca cuesta más que hacerlo de nuevo (≤ costo total y más benigno). Ej.: reparar estructuras = ½ del material principal de su receta (`repairPlan`).

## Patrones: dónde tocar
- **Condición que impide o limita moverse** (red `Entangled`, agarre `Grappled`, lazo `Lassoed`, correa, montura, cárcel `Jailed`, parálisis `Paralyzed` y capullo `Cocooned`: estas dos también en `canAct`): restringirla en `tryStep`/`canEnter` (todo movimiento de criaturas y jugadores pasa por `canEnter`) y quitarla en `makeGhost`, `teleport` y, si guarda eids, en `destroyEntity` (se reciclan).
- **Cambiar un tile en caliente**: solo `changeTile` de game.js (los sistemas emiten eventos; nunca `setTile`). Colocar cualquier tile: `place()` (fogata → `lightFire`, trampa → `setTrap`, cofre/comedero → `chestAt`); un tile con contenido (cofre, comedero) nunca se pisa sin `spillChest`.
- **Vehículo** (algo que otro mueve: carretilla; luego carro y carreta): entidad con `Vehicle` + `Collider`; se mueve solo dentro de `tryStep` (`cartStep`) y se marca `world.dirty` (game.js guarda su posición en el tick); quien lo empuja (o el animal enganchado: también `Grabbing`) lo suelta con `ungrab` en todas las limpiezas (como la montura; el animal, también en `goWild`). Lo que puede tirar alguien: `pullCap` (jugador: `Actor.stats.ab.fue`; criatura: la ficha de su especie en `CREATURES`, que no está en `Actor.stats`). Solución simple para todos (decisión del usuario): cada pieza una casilla que sigue a la de adelante y se acomoda si está tapada; nada de cuerpo rígido. Un vehículo de varias piezas (carreta): buscarlo por casilla con `vehicleIn` y usar `mainOf` (carga, enganche y fila en la principal); quien conduce (`Driving`) baja con `undrive` en las mismas limpiezas que la montura. Arrastrar (fase 4): lo que no es vehículo lleva `Dragged {by}`; leer lo agarrado solo con `grabbed()` y su peso con `rawLb`/`haulLb`; un mueble arrastrado es una entidad `Furniture` que `settleFurniture` (game.js) vuelve a tile cuando nadie lo arrastra.
- **Embarcación** (vehículo con `boat`: canoa, bote; luego barcos): piezas en fila (`spawnVehicle(…, rest)`, `piecesOf`, `followChain`; colocar con `rowSpots`, guardar con `rest`: `x2, y2` + `trail`); quien va sentado lleva `Aboard {piece}` (+ `Vehicle.driver` de la pieza, que pierde la `Collider`) y baja con `unboard` en las mismas limpiezas que `undrive`. Un asiento nuevo (montura, pescante, a bordo, vehículos futuros) entra también en `carriedMoving` (systems.js: el −4 de disparar en movimiento y la dote Disparo montado). **Salir del juego no baja a nadie**: `leavePlayer` guarda el asiento (`stay`) o la montura (`stats.riding`) y `joinPlayer` lo vuelve a sentar o montar; un asiento o montura nuevos tienen que entrar ahí. Remar = `rowStep` desde `tryStep` (remo empuñado, `oar`): Fuerza contra la corriente, **Marinero** contra el oleaje. A bordo no se nada: todo chequeo de "está en el agua" de un jugador excluye `Aboard` (`inWater`, `swim`, `canHandle`).
- **Contenedor** (cofre, comedero, alforjas, carga de un vehículo): pasa por `chestDir` de game.js (`list`, `store`, `maxLb`, `max` = filas, del `chestMax` del tile) y la ventana de `ui/chest.js`; si guarda perecederos, `rot()` lo recorre. Un contenedor **llevable** (`carry` en `ITEMS`: cofre, armario, estante) se desmonta con lo de adentro: `packChest`/`unpackChest` (game/items.js, `world.inner`, columnas `items.inside`/`items.seal`); todo peso de lo que se carga o transporta va por `lbOf(world, items)` (systems.js), nunca `weightOf`.
- **Acción encadenable en un área** (mirar + Shift + dirección → Enter): `area` en su fila de `TILE_ACTIONS` (true, o `{name, msg}` si su mensaje depende de la casilla) + su `t` en `AREA_THEN` (game.js). El mensaje tiene que valer igual en todas las casillas (sin ids de la casilla). Lo que corta la tarea: `AREA_STOP_EVENTS`, `AREA_STOPS` y cualquier `log(…, 'warn')` del handler de una casilla.
- **Acción a distancia** (ir y hacer): el handler de siempre con `dx, dy`; el cliente agrega la fila en `TILE_ACTIONS` y game.js su `t` en `GOTO_THEN`. Nada de caminar en el cliente ni handlers "de lejos".
- **Trabajo con duración** (oficio, inspeccionar, fabricar, entrenar): `beginWork` + campo en `Working` + rama en `currentWork` y `workSystem`; se corta con `stopWork` (moverse, pelear, agotarse).
- **Objeto fuera del mundo** (lo que carga una mascota, lo que va en alforjas, un lazo en la mano, la carga de un `Hoarder`): al soltarlo vuelve al suelo **y** a la DB en el mismo paso (`dropCarried`/`dropCarry`, `dropPetGear`, `dropLoad`).
- **Pertenencia de lo construido** (desmontar o demoler, más adelante facciones): solo `isMine(world, eid, x, y)` de systems.js. Un crimen nuevo (ciudad, fase 4) = un caso en `crimeOf` (`server/ecs/town.js`) sobre su evento; todo lo que la guardia castiga pasa por `judge` → `applyCrime` (game.js: `crime()` en los handlers). Lo de la ciudad de arranque (`inTown` de map.js) no es de nadie: `isMine` da falso y `craftCheck` no deja construir dentro; su plano es `server/world/town.js` y `repairTown` (game.js) lo restaura cada día.
- **Relación "es de los suyos"** (mascota, dueño): `friend()` en todo lo que use `Creature.target` como hostilidad (flanqueo, `bump`, `inDanger`, reglas de `BEHAVIOR`).
- **Algo oculto en el mapa** (fosos, guaridas G3a): nunca un tile (el chunk llega entero al cliente); una capa de game.js que se envía por jugador con lo que cada uno conoce (`server/game/pits.js`: `pitsIn`, `notify`) y un `knows…` en systems.js. Una trampa para personas nueva = fila en `PITS` (`rules/traps.js`) + receta con `pit`.
- **Guarida de monstruos nueva** (épica #70): un tipo en `LAIRS` (`server/world/lairs.js`: tanda, biomas, estructura, roles) y, si la estructura es nueva, su plano en `STRUCTURES`; los roles son componentes (`Sentry`, `Leader`, `Hoarder`: lleva al cofre lo que hay tirado) que lee la regla `guarida`; su botín es `loot` en `CREATURES` y `LAIR_LOOT` (sin monedas). El estado (muertos, vacía) solo por `server/game/lairs.js`.
- **Evento nuevo**: texto en `FORMAT`, color `.log-<kind>` si es un tipo nuevo, destello en `FLASH` si tiene foco, y su efecto en `handleEvents`/`petEvent` (game.js) si toca la DB.
- **Comida o bebida nueva** (hambre y sed del jugador, `rules/needs.js`): `food`/`water` en su fila de `ITEMS` (y `raw`, `drink`); una bebida es un **líquido** (fila en `LIQUIDS` de items.js: se generan sus odres y baldes) y se bebe de a un trago; su lugar en `MEALS`/`DRINKS` (hunting.js) si el campamento debe usarla. Toda curación o recuperación nueva respeta `needy` (con hambre o sed no se cura).
- **Líquidos** (odre, balde, barril) y **combustible de las luces** (antorcha, lámparas: minutos de juego): lo que le queda a un recipiente o a una luz va en `world.fills` (id → n, columna `items.fill`; sin entrada = lleno), no en `qty`: leer con `fillOf`/`tragosIn` (systems.js), gastar con `spendLiquid`/`sip` y llenar con `fillVessels` (game.js). Los llenos no se apilan (`giveOrDrop` los da sueltos). Una receta que pide líquido usa `liquid` (no `needs`).
- **Luz nueva**: fija = `light` (radio) en su tile de `tiles.js` (fogata, hogar, faroles de la ciudad); colocada = una entrada en la capa `lights` de game.js (`saveLight`); llevada = `lightOf` (systems.js). En el servidor la única fuente de verdad de "¿está iluminada?" es `litAt` (que lee las tres); el cliente las dibuja con `lightMap`.
- **Cerradura** (cerrajería): la de cada casilla solo por `setLock` de game.js (`world.locks`, tabla `locks`); se borra donde se borra el dueño (desmontar devuelve el objeto, demoler, `place` encima) y viaja con el mueble arrastrado (`Furniture.lock`). Quién abre: solo `opensLock(world, eid, x, y)` (systems.js; un acceso nuevo a una puerta o a un cofre tiene que preguntarle). El código de una llave va en `world.fills` (como los tragos): dar llaves con `giveKey`/`lockUp`. Un tile nuevo con cerradura = `lock` en tiles.js. Lo colocado no trae cerradura (decisión del usuario): se pone con `fitLock` y la llave es del dueño (`ownerNear`).
- **Objeto con usos** (ganzúas; la durabilidad de herramientas cuando llegue): `uses: true` + `cap` en `ITEMS`, los usos en `world.fills`; gastar solo con `wearItem` (game.js: separa de la pila y rompe en 0), elegir con `wornest` (systems.js). Solo lo entero se apila: toda comprobación nueva de «se junta con» usa `plain(i)`. Una herramienta que sirve para dos cosas (estuche de ladrón: ganzúa y desarmador) lleva `also`: preguntar con `toolIs`/`bestTool`, nunca `.tool ===`.
- **Columna nueva en la DB**: migración con `ALTER TABLE` en db.js (nada de comillas invertidas en el SQL del esquema) y su línea en la sección "Base de datos" del README.

## Trampas que cruzan áreas
- **Nunca commitear `data/` ni `backups/`**: contienen hashes de contraseñas y tokens de sesión. Ya se filtró una vez a GitHub (historial no reescrito; sesiones revocadas).
- En `server/db.js` el esquema va dentro de un template literal: **nada de comillas invertidas** en sus comentarios SQL y **ninguna columna con nombre de palabra reservada SQL** (`into`, `from`, `order`…).
- **Todo objeto tiene precio** (`priceOf`): uno nuevo sin `cost` de D&D lleva su fila en `COSTS` (items.js), con el valor de lo más parecido; si no, vale 0 en el trueque y el alguacil no puede vender lo confiscado.
- **La ciudad rota** (ciudad costera: `features.town.rot`, la puerta del mar mira a la costa): su geometría solo por `townSize`, `townSpots` y marcas del plano (como `puerta_celda`); nunca `TOWN_W`/`TOWN_H` ni desplazamientos fijos ("la casilla de arriba", "al sur").
- **Ids de tile ≥ 128** (CP437 de DF, recursos por bioma): la clave va con escape `\u00XX` y toda tabla indexada por código de tile mide 256 (no 128). Un recurso que debe dejar el suelo del bioma usa `into: 'suelo'` (lo resuelve `groundAt`), no un id por suelo.
- **Claves estables**: las de `ITEMS` (tabla `items`), `SKILLS` (`stats.skillXp`), `CREATURES` (cadáveres, mascotas) y los ids de tile (byte del chunk) se guardan: renombrar o borrar una deja datos huérfanos o invalida el mundo. Ids de tile libres: tabla en `world-generation.md`.
- Los `eid` de bitECS se reciclan: comparar el `ws` guardado con el recibido (`leavePlayer`, `handleMessage`) y limpiar en `destroyEntity` todo Map que guarde eids (por eso el estado de una entidad va en un componente: se va solo). El cliente identifica entidades por `Net.id`, nunca por eid.
- **Módulos de `server/game/`** (ciclo de ESM con game.js): al cargarse solo usan `world` (`state.js`) y lo de fuera; un `let` importado no se reasigna (el dueño exporta una función, como `rushRot`). `node --check` no ve ninguna de las dos cosas.
- bitECS 0.4 difiere las bajas de las queries hasta la siguiente `query()`: no llamar a `query()` dentro de un bucle que itera otra query y quita componentes (armar los Maps antes del bucle, como `owners` en `aiSystem`).
- **Cuenta ≠ personaje**: `Player.userId` es la cuenta (rol, silencio, una conexión por cuenta, dueño de `builds`) y `Player.charId` el personaje (stats, posición, inventario, mascotas). `items.owner` y `pets.owner` son ids de personaje; `builds.owner` es id de cuenta.
- Las entidades se envían filtradas por FOV (`syncVisibility`), nunca con `broadcast` (solo chat y `online`). Visibilidad: `perceives(world, r, p)`, no `sees` (incluye la luz de noche: `visibleAt`/`litAt` de systems.js; la oscuridad de una casilla con `darknessAt`, que hace de las cuevas noche cerrada).
- `public/fov.js` lo usan cliente y servidor: ESM puro y **simétrico**; `line()` la comparten el apuntado y los proyectiles. La regla de descarte de chunks (`KEEP_R` / `keep`) debe ser la misma en ambos lados.
- En combate **1 casilla = 5 pies** (`msPerTile`, alcances); en el mundo 1 tile = 1 m. `ROUND_MS` (1,5 s) es la base de ataques y velocidades.

## Ideas pendientes (no implementadas)
- Caducidad de sesiones, límite de frecuencia de chat (el de login ya está, en `server/index.js`).
- Durabilidad de herramientas. Cerraduras en vehículos y alforjas (decisión del usuario: por ahora sin cerradura).
- Guardar el ganado sin dueño (hoy se pierde al reiniciar); sed y bebederos.
- Animal enganchado al salir del juego: hoy pasa a «quedarse» y queda con el vehículo (pierde lealtad sin comedero; el enganche no sobrevive a reiniciar). Alternativa: que se vaya con el dueño y se reenganche al volver (guardar el enganche). Decisión del usuario: así por ahora (issue #16).
- Guardar la bolsa del cazador y del bardo y las alforjas del perro (hoy en memoria: reiniciar borra lo ganado y les da 10 po nuevas, una excepción no decidida a "las monedas solo nacen al acuñar").
- Huellas y vuelo (grados, fase 5.2c): cuando exista el vuelo, una criatura volando no deja pisadas; idea del usuario: que dé otro indicio (plumas, un rastro de ave) en vez de nada. Tampoco deja temblor (G4c #122: `feels` en systems.js; hoy las aves andan por tierra y se sienten).
- Magia como habilidades (mismo patrón que `SKILLS`); más dotes; rebrote de árboles y minerales (basta `regrow` en su `work`); criaturas que se ocultan (disparar ya: ataque con `ranged` en su ficha); vuelo; tiempo de colocarse armadura.
- **Semillas genéricas** (`semillas`, «puñado de semillas»): hoy solo alimentan y domestican aves y herbívoros; no se siembran (eso es de las `semillas_de_<cultivo>`). Decidir qué hacer: que se reemplacen por las del cultivo, que sean «semillas desconocidas» que dan un cultivo al azar del bioma al sembrarlas, o dejarlas como alimento (decisión pendiente del usuario).
- Balancear `FATIGUE` con el juego; Leñador se estanca con árboles fáciles (aceptado por ahora).
- **Mejoras de calidad de vida/juego** (lista abierta del usuario; agregar aquí las nuevas):
  - Confirmar las acciones muy difíciles: si una acción depende de una prueba (d20 + bonificador contra una CD) que el jugador casi no puede superar, preguntarle antes si la quiere hacer (sí/no), como el aviso de DCSS. Falta definir qué es "muy difícil" (p. ej. solo pasa con un 20 natural, o probabilidad < 25 %) y en qué acciones aplica.

## Explorar el código: el grafo primero (regla del usuario)
1. **Grafo antes que búsqueda de texto.** Para ubicar funciones, dependencias, quién llama a qué y la arquitectura, usar siempre las herramientas MCP de `code-review-graph`: `semantic_search_nodes_tool`, `query_graph_tool` (`callers_of`, `importers_of`, `tests_for`…), `get_impact_radius_tool`, `get_architecture_overview_tool`.
2. **Prohibido** explorar de entrada con `grep`, `find`, `ls` o leyendo directorios enteros.
3. **Después, el código.** Leer solo el archivo o tramo que señaló el grafo, y siempre antes de cambiar algo. Si el grafo y el código no coinciden, manda el código.
4. **Mantenimiento.** Si el grafo parece desactualizado (falta un símbolo que existe, las líneas no coinciden, cambios recientes sin indexar), correr `build_or_update_graph_tool` antes de seguir consultando. Lo que no se indexa (dependencias, `data/`, `backups/`, configuración local) está en `.code-review-graphignore`.
5. **Excepción: texto suelto.** El grafo no indexa literales, mensajes de `FORMAT`, claves de configuración ni comentarios: para eso, una búsqueda de texto puntual, avisando que se hizo.

<!-- code-review-graph MCP tools -->
## MCP Tools: code-review-graph

**This project has a knowledge graph. Start with the code-review-graph
MCP tools to narrow scope, then read the source.** The graph is cheaper than scanning files and
gives you structural context (callers, dependents, test coverage) that file search cannot.

### When to use graph tools FIRST

- **Exploring code**: `semantic_search_nodes_tool(include_source=True, expand_neighbors=True)`
- **Understanding impact**: `get_impact_radius_tool` instead of manually tracing imports
- **Code review**: `detect_changes_tool` + `get_review_context_tool` instead of reading entire files
- **Finding relationships**: `query_graph_tool` with callers_of/callees_of/imports_of/tests_for
- **Architecture questions**: `get_architecture_overview_tool` + `list_communities_tool`

### Verify in the source

- Answer from `include_source=True, expand_neighbors=True`; read a file only if truncated.
- Do not change code from graph output alone: for any non-trivial change,
  read the implementation and the relevant tests before concluding.
- Verify the exact source when touching behavior, database logic, migrations, retries, fallbacks,
  recovery, or compatibility code.
- When the graph and the source disagree, the source wins. The graph may be stale.
- An empty graph result can mean "not indexed" or "not statically visible", not "does not exist".

### Key Tools

| Tool | Use when |
| ------ | ---------- |
| `detect_changes_tool` | Reviewing code changes — gives risk-scored analysis |
| `get_review_context_tool` | Need source snippets for review — token-efficient |
| `get_impact_radius_tool` | Understanding blast radius of a change |
| `get_affected_flows_tool` | Finding which execution paths are impacted |
| `query_graph_tool` | Tracing callers, callees, imports, tests, dependencies |
| `semantic_search_nodes_tool` | Finding functions/classes by name or keyword |
| `get_architecture_overview_tool` | Understanding high-level codebase structure |
| `refactor_tool` | Planning renames, finding dead code |

### Workflow

1. The graph auto-updates on file changes (via hooks).
2. Use `detect_changes_tool` for code review.
3. Use `get_affected_flows_tool` to understand impact.
4. Use `query_graph_tool` pattern="tests_for" to check coverage.
<!-- /code-review-graph MCP tools -->
