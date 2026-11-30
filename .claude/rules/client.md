---
paths:
  - "public/**"
---

# Cliente (navegador)

- JS vanilla en módulos ES, sin bundler ni frameworks: `client.js` (red, estado, mapa), `fov.js` (compartido con el servidor) y `ui/` (keys, log, menu, items, sheet, target).
- Todo texto que venga del servidor (nombres, chat) se pasa por `esc()` antes de `innerHTML`, o se usa `textContent`.
- El cliente no decide nada del juego: envía intenciones (`move`, `chat`, `combat`, `pickup`, `drop`, `equip`, `fire`, `throw`, `sneak`, `steal`, `run`, `create`, `raise`, `lock`) y dibuja lo que el servidor confirma (hoja e inventario llegan calculados en `self`).
- La vista se calcula del tamaño de la ventana (`measure()`, dimensiones impares para centrar al jugador); no fijar tamaños de vista a mano.
- El render agrupa casillas del mismo color en un solo `<span>`; mantenerlo para no crear miles de nodos por frame.
- Teclas: vi-keys de DCSS (`hjklyubn`) + flechas + numpad (tabla única en `ui/keys.js`); acciones del mapa en `MAP_KEYS`. Si se añade una tecla, documentarla en la tabla de controles del README.
- Ventanas: objetos `{onKey, render}` en `ui/`; el menú genérico es `ui/menu.js`. Colores del log como clases `.log-<kind>` en `style.css`.
- Movimiento: mantener una dirección repite `move` cada 50 ms (`hold`, keydown/keyup); `R` alterna correr. Barra de estado: `[CORRIENDO · aliento]`, `[SIN ALIENTO n s]`.
- Objetos como DCSS: `i` inventario, `w` empuñar arma, `W` ponerse/quitarse armadura o escudo, `g`/`,` recoger, `d` soltar. Cada objeto conserva su letra del inventario en todos los menús; se elige con la letra o con cursor + `Enter`.
- Apuntado (`ui/target.js`, teclas `f`/`F`): ventana con `marks()`/`hint()` en vez de panel; la línea usa `line()` de `fov.js` (la misma que el servidor). El cliente solo propone la casilla; el servidor valida alcance y visión. `fx` es solo animación.
- Peticiones de dirección (robar con `r`) con `directionPrompt` en `client.js`: misma forma que el apuntado (`marks`/`hint`), no tapa el mapa.
- La hoja (`@`, `ui/sheet.js`, recibe `ui`) muestra título, estilo, nivel, características, habilidades (rango, bono, % y bloqueo, total/tope), dotes y competencias, nunca nombres de clase. Cursor de habilidades con `menuDir`; `L` bloquea (`lock`), `+` abre el menú de característica (`raise`) y al cerrarlo vuelve a la hoja.
- Creación (`ON.create`): menú de arquetipo que ignora `Esc`; antes de `init` no hay jugador y `render()` solo dibuja `#overlay`.
