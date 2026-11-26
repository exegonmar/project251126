---
paths:
  - "public/**"
---

# Cliente (navegador)

- JS vanilla en `client.js` (módulo ES), sin bundler ni frameworks. Único import: `fov.js`, compartido con el servidor.
- Todo texto que venga del servidor (nombres, chat) se pasa por `esc()` antes de `innerHTML`, o se usa `textContent`.
- El cliente no decide nada del juego: envía intenciones (`move`, `chat`) y dibuja lo que el servidor confirma.
- La vista se calcula del tamaño de la ventana (`measure()`, dimensiones impares para centrar al jugador); no fijar tamaños de vista a mano.
- El render agrupa casillas del mismo color en un solo `<span>`; mantenerlo para no crear miles de nodos por frame.
- Teclas: vi-keys de DCSS (`hjklyubn`), `t` abre el chat. Si se añade una tecla, documentarla en la tabla de controles del README.
