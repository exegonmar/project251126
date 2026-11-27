---
paths:
  - "public/**"
---

# Cliente (navegador)

- JS vanilla en módulos ES, sin bundler ni frameworks: `client.js` (red, estado, mapa), `fov.js` (compartido con el servidor) y `ui/` (keys, log, menu, items, sheet).
- Todo texto que venga del servidor (nombres, chat) se pasa por `esc()` antes de `innerHTML`, o se usa `textContent`.
- El cliente no decide nada del juego: envía intenciones (`move`, `chat`, `combat`, `pickup`, `drop`, `equip`) y dibuja lo que el servidor confirma (hoja e inventario llegan calculados en `self`).
- La vista se calcula del tamaño de la ventana (`measure()`, dimensiones impares para centrar al jugador); no fijar tamaños de vista a mano.
- El render agrupa casillas del mismo color en un solo `<span>`; mantenerlo para no crear miles de nodos por frame.
- Teclas: vi-keys de DCSS (`hjklyubn`) + flechas + numpad (tabla única en `ui/keys.js`); acciones del mapa en `MAP_KEYS`. Si se añade una tecla, documentarla en la tabla de controles del README.
- Ventanas: objetos `{onKey, render}` en `ui/`; el menú genérico es `ui/menu.js`. Colores del log como clases `.log-<kind>` en `style.css`.
- Objetos como DCSS: `i` inventario, `w` empuñar arma, `W` ponerse/quitarse armadura o escudo, `g`/`,` recoger, `d` soltar. Cada objeto conserva su letra del inventario en todos los menús; se elige con la letra o con cursor + `Enter`.
- La hoja (`@`) muestra título, nivel y competencias (sí / % de práctica), nunca nombres de clase.
