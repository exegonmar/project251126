---
paths:
  - "server/world/**"
  - "scripts/generate.js"
---

# Generación procedural y tiles

- `generate.js` es una función pura de la seed: **sin `Math.random()`** ni `Date`; usar `hash2`/`fbm` de `noise.js`. La seed aleatoria se elige en `map.js` y `scripts/generate.js`.
- Los tiles se definen solo en `tiles.js` (id de 1 carácter). El cliente recibe el catálogo en `init`; no hardcodear tiles en otro sitio.
- Cambiar ids de tiles o el tamaño del mundo invalida los mundos guardados: avisar al usuario de que debe correr `npm run generate`.
- Un mundo guardado en `data/game.db` no cambia al editar el generador.
- Los ríos se trazan con 4 vecinos a propósito (el movimiento diagonal permitiría cruzarlos con 8).
- Mantener la garantía de conectividad: todo lo caminable que quede debe pertenecer a una sola región (`keepLargestRegion`).
- Si se añade un paso o un tile, actualizar en el README la lista de pasos de generación y la tabla de tiles.
