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
- Dos niveles: macro (`generate.js`, celdas de 16 m) y tiles por chunk 64×64 (`chunk.js`, función pura, bajo demanda). Ids de tile ASCII de 1 carácter (= byte del chunk).
- Los ríos macro se trazan con 4 vecinos; en tiles miden ≥ 3 m de ancho, así que no se cruzan en diagonal. Los > 4 m solo se cruzan por vados.
- Conectividad: los pasos (`carvePasses`) y los vados conectan con la región del spawn; las islas inalcanzables se conservan como tierra.
- Si se añade un paso o un tile, actualizar en el README la lista de pasos de generación y la tabla de tiles.
