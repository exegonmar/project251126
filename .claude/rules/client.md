---
paths:
  - "public/**"
---

# Cliente (navegador)

- JS vanilla en módulos ES, sin bundler ni frameworks: `client.js` (red, estado, mapa), `fov.js` (compartido con el servidor) y `ui/` (keys, log, menu, items, sheet, target, craft).
- Todo texto que venga del servidor (nombres, chat) se pasa por `esc()` antes de `innerHTML`, o se usa `textContent`.
- El cliente no decide nada del juego: envía intenciones (`move`, `chat`, `combat`, `pickup`, `drop`, `equip`, `fire`, `throw`, `sneak`, `steal`, `run`, `create`, `raise`, `lock`, `work`, `craft`, `rest`) y dibuja lo que el servidor confirma (hoja e inventario llegan calculados en `self`).
- La vista se calcula del tamaño de la ventana (`measure()`, dimensiones impares para centrar al jugador); no fijar tamaños de vista a mano.
- El render agrupa casillas del mismo color en un solo `<span>`; mantenerlo para no crear miles de nodos por frame.
- Teclas: vi-keys de DCSS (`hjklyubn`) + flechas + numpad (tabla única en `ui/keys.js`); acciones del mapa en `MAP_KEYS`. Si se añade una tecla, documentarla en la tabla de controles del README.
- Ventanas: objetos `{onKey, render}` en `ui/`; el menú genérico es `ui/menu.js`. Colores del log como clases `.log-<kind>` en `style.css`.
- Movimiento: mantener una dirección repite `move` cada 50 ms (`hold`, keydown/keyup); `R` alterna correr. Barra de estado: `[CORRIENDO · aliento]`, `[SIN ALIENTO n s]`.
- Objetos como DCSS: `i` inventario, `w` empuñar arma, `W` ponerse/quitarse armadura o escudo, `g`/`,` recoger, `d` soltar. Cada objeto conserva su letra del inventario en todos los menús; se elige con la letra o con cursor + `Enter`.
- Apuntado (`ui/target.js`, teclas `f`/`F`): ventana con `marks()`/`hint()` en vez de panel; la línea usa `line()` de `fov.js` (la misma que el servidor). El cliente solo propone la casilla; el servidor valida alcance y visión. `fx` es solo animación.
- Oficios: `c` pide dirección y manda `work`; `ON.tile` reemplaza el carácter en el chunk (el FOV del cliente se recalcula solo en el render). Barra: `[TALANDO n s]`/`[PICANDO n s]` (gerundio del `verb` del tile) con cuenta atrás.
- Peticiones de dirección (robar con `r`, trabajar con `c`) con `directionPrompt` en `client.js`: misma forma que el apuntado (`marks`/`hint`), no tapa el mapa.
- La hoja (`@`, `ui/sheet.js`, recibe `ui`) muestra título, estilo, nivel, características, habilidades (rango, bono, % y bloqueo, total/tope), dotes y competencias (las que dan los rangos de Armadura y Escudo, y su entrenamiento), nunca nombres de clase. Cursor de habilidades con `menuDir`; `L` bloquea (`lock`), `+` abre el menú de característica (`raise`) y al cerrarlo vuelve a la hoja.
- Creación (`ON.create`): menú de arquetipo que ignora `Esc`; antes de `init` no hay jugador y `render()` solo dibuja `#overlay`.
- Supervivencia: `C` abre `ui/craft.js` (recetas de `init.recipes`); las que tienen `place` piden dirección con `directionPrompt` y mandan `craft {key, dx, dy}`. `z` manda `rest`. Barra: `[DESCANSANDO]`.

## Animaciones (estilo Dwarf Fortress): foco y estado
Pedido del usuario: el jugador tiene que **ver dónde está su foco y qué le pasa** sin leer el log. **Toda mecánica nueva que tenga foco (algo que se trabaja/apunta) o un estado (condición del personaje o de un tile) se muestra con este sistema**, no con texto solo.
- Un reloj: `FRAME_MS` (250 ms), `phase()` y `blink()`; un `setInterval` vuelve a dibujar en cada fase. Todo se deriva de estado + reloj; **no usar animaciones/transiciones CSS** (render() regenera el HTML y las reiniciaría).
- **Foco**: el servidor manda en la entidad dónde actúa (`work: [x, y]`); el cliente hace parpadear esa casilla (`.anim-work`). Una acción nueva sobre una casilla → mismo patrón (campo en `entView` + `world.dirty` al empezar/terminar).
- **Destellos** (algo pasó en una casilla): `fx {flash: {x, y, kind}}` desde la tabla `FLASH` de `handleEvents` (game.js) → `flashes` con duración `FLASH_MS[kind]` y clase `.fx-<kind>` en `style.css`. Un evento nuevo que deba destellar = una fila en `FLASH` + `FLASH_MS` + clase.
- Estados actuales en `STATUS`: en el suelo (`↓`), bajo el agua, agarrado, derribado (`_`), nadando (`~`), en un árbol, envenenado/enfermo, criatura hostil (rojo), que avisa (`!`), que huye (amarillo claro) por `p.mood`, descansando (`z`), exhausto (`~`), pocos PG propios (rojo), fatigado (amarillo apagado; `p.tired` o `self.sheet.fatigue`).
- **Estados en el glifo**: tabla `STATUS` (`when(p, mine)`, `glyph` alterno, `cls`), el primero que aplica gana; se ve en las fases impares. Un estado nuevo = una fila (y el flag en `entView` si es de otra entidad).
- **Tiles animados**: campo `anim` (lista de colores) en `server/world/tiles.js`; `tileColor()` lo cicla con `phase()`.
- Las clases de animación van en el bloque "Animaciones" de `style.css` (con `!important` para ganarle al color en línea de la entidad).
- Caza: inventario con grupos Comida y Cadáveres (y su vida útil en la ficha); barra `[CAMPAMENTO · comida n min]` / `[DESCANSANDO · SIN COMIDA]` (`fed` de `self`); recetas con `fire` dicen "junto a una fogata".
- Pesca, fase 1: `x` abre mirar (`ui/look.js`, estilo CDDA: `marks()` con la casilla del cursor `.look-cur`, `hint()` la describe, `side: true` muestra la lista de lo visible en `#overlay.side` a la derecha; solo usa lo que ya llegó: `tileset`, `ents`). `X` manda `survey`; `e` pide dirección con `directionPrompt(…, self = true)` (`.`/`5` = tu casilla) y manda `search`. Atrapar no tiene tecla: es chocar contra el bicho sin modo combate (lo decide el servidor). Destello `found` (`.fx-found`, ámbar) al encontrar o atrapar carnada. Inventario: grupo Carnada.
- Pesca, fase 2: `p` → si llevas varias carnadas, `baitMenu` (ui/items.js, letras del inventario) → `ui.cast(id)`: `targetView` con el agua visible más cercana como objetivo y `max` = `cast` de la caña; manda `fish {id, x, y}`. El anzuelo (`hook` de la entidad) parpadea con `.anim-hook` en las fases pares; destello `splash` al lanzar. Barra `[PESCANDO · carnada]` / `[PESCANDO · ¡ALGO SE ACERCA!]` (`self.fishing`). Inventario: grupo Herramientas. Mirar describe el agua con "se pesca (p)".
- **Máxima**: toda acción sobre un objeto del inventario se puede hacer desde su ficha (`itemView`). Acciones en la tabla `ACTIONS` de `ui/items.js` (`key`, `label(c, it, ctx)`, `when(c, it, ctx)`, `run(ctx, it)` → 'close' | 'back' | nada): `w`/`W` equipar, `e` comer (`eat`), `c` despiezar (`butcher`), `C` cocinar/fabricar (recetas que lo usan, `ui.craft(filter)`), `p` pescar (`ui.cast`/`ui.fish`), `f` disparar (arma empuñada o su munición), `c` trabajar con la herramienta (`ui.work`), `F` arrojar, `d` soltar; Enter = la primera. Las teclas del mapa usan las mismas funciones de `ui`. `c` acepta tu casilla (`.`/`5`). Barra `[COMIDO n min]` fuera del campamento (`fed` de `self`).
