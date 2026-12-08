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
- Escalas: región 768 m (`REGION`, solo visor) > chunk 64 m (`CHUNK`) > zona 16 m (`ZONE`, celda macro) > tile 1 m. No confundir región con zona.
- Tamaño del mundo: múltiplo de 64 (lo redondea `generateWorld`). Cambiar `CHUNK` o `REGION` invalida los mundos guardados.
- **Arena** (`arena.js`): mundo fijo de `ARENA_SIZE` (128, múltiplo de `CHUNK`; círculo en el chunk 0,0 con `ARENA_SPAWN`, ciudad en `ARENA_TOWN` unida por un pasillo) para `npm run arena`. `arenaChunk(cx, cy)` es función pura como `chunk.js`; no usa el macro ni `world_meta`. `map.js` lo elige con `ARENA=1` (variable leída al cargar el módulo).
- Tiles **mutables**: los oficios cambian tiles en caliente (`setTile` en `map.js`, solo desde `changeTile` de `game.js`) y se guardan en el chunk de la DB. El campo `work` de `tiles.js` dice qué se puede talar/picar y en qué tile se convierte (`into`, la base del bioma de `LOOK` o `S` en la montaña). Si se agrega un tile decorativo de árbol o roca, darle su `work`.
- Tiles construidos (`S` suelo de piedra, `M` muro, `C` columna): no meterlos en `LOOK` de `chunk.js` sin decidirlo. La única excepción es la **ciudad de arranque** (`town.js`): un plano fijo (`PLAN` + `LEGEND`/`MARKS`, puntos con nombre en `townSpots`) que `generateChunk` y la arena estampan encima de todo; su lugar lo elige `placeTown` (generate.js) y queda en `features.town`. Cambiar el plano exige `npm run generate` (y lo que ya está guardado se "repara" al plano nuevo cada día: `repairTown` en game.js). En la ciudad no se tala ni se siega (`workOf`): sus robles y su hierba son de adorno. El foso `~` está en `WATER` (traits.js: se nada). Marcas de la fase 3/4 ya en el plano (y `6` = punto `bardo`, vida de los NPC, fase 6: solo punto, tile `P` como antes, no hace falta regenerar): `aparicion`, `guardia`, `celda`, `garito`, puestos de vendedores; `n` = `barril_taberna` (supervivencia, fase 7: tile `}`, cambia el plano; los mundos ya guardados lo reciben con `repairTown` al arrancar, sin regenerar).
- `biomeAt(x, y)` (map.js) devuelve el código macro de la zona (lo usa la fauna por bioma). Cambiar los códigos de `B` en generate.js obliga a revisar `FAUNA` (`server/rules/fauna.js`).
- Arena: parches de hierba (`g`) y barro (`b`), un río (`r`, y 9–11) que la cruza con dos vados (`v`), mar (`w`, y ≥ 55) con playa (`s`) y lava (`L`) junto a la montaña, para probar inspeccionar, nadar y la pesca (cada pez vive en su agua: estanque = lago, río y vados = río, sur = mar). El río y el mar van antes que los demás parches en `tileAt` (los tapan).
- El campo `fish` de `tiles.js` marca el agua donde se pesca; los peces viven en la de su `waters` (creatures.js). Un tile de agua nuevo: decidir si lleva `fish` y qué peces lo tienen en `waters`.
- Tiles de trampa (`N` nasa, `H` red tendida; campo `trap`): solo se colocan con `place()` de game.js sobre agua (`TRAP_WATERS`) y guardan el agua de debajo en la tabla `traps`. No meterlos en `LOOK`.
- **Vetas** (industria, fase 1): `VEINS` en `chunk.js` convierte `m`/`K` en `k` carbón, `d` cobre, `I` hierro, `^` plata, `G` oro, `J` gemas por manchas de `fbm` (seeds 9400–9800; la primera fila que cumple gana, umbrales distintos en montaña y cumbre). Ajustar abundancia = cambiar umbrales/escala; cualquier cambio exige `npm run generate`. Estaciones colocadas (`B` carbonera, `U` tina): no meterlas en `LOOK`.
- Industria, fase 2: tiles construidos `W T Q` (estaciones), `h E R X` (muebles), `V P` (madera), `D O` (puerta cerrada/abierta); se desmontan a `x` (la piedra a `S`). No meterlos en `LOOK`.
- Industria, fase 3: estaciones `Y` (horno de fundición) y `Z` (fragua), construidas; no van en `LOOK`.
- **Sueltos** (armas a distancia): `LOOSE` en `chunk.js` pone, sobre el suelo base de cada bioma (no sobre la decoración), muy pocas ramas (`1` hierba, `2` musgo, `3` pasto seco), piedras (`4` paso, `5` arena, `6` nieve) y plumas (`7` hierba, `8` pasto) con `hash2` (seed + 9900). Un id por suelo de debajo (su `work.into`). Cambiar la tabla exige `npm run generate`.
- Los sueltos rebrotan (`regrow` en su `work`, tiles.js) sin tocar el generador: el rebrote vive en la tabla `regrow`, que `npm run generate` borra.
- **Ermitas** (muerte y resurrección, fase 2, `hermitage.js`): plano fijo de 7×5 con altar que `generateChunk` estampa encima de todo, como la ciudad; `placeHermits` (generate.js) las reparte (`hermits` por cada 13056² m, ≥ `HERMIT_GAP` entre sí y de la ciudad) en `features.hermits`. Cuentan como de la ciudad (`inTown` de map.js) y `repairTown` las restaura. Cambiar el plano o el reparto exige `npm run generate`. La arena tiene una (`ARENA_HERMIT`).

## Ids de tile (byte del chunk: ASCII de 1 carácter)
- **Usados** (85): `|` (altar, muerte y resurrección: templo de la ciudad y ermitas), `^` (veta de plata, ciudad fase 2), `&` (hogar), `:` (empedrado), `~` (foso), `=` (puente), `{` (fuente) y `-` (banco) (ciudad), todas las letras `a`–`z` y `A`–`Z`, los dígitos `0`–`9` (`1`–`8` sueltos, `9`/`0` tranquera), `#` (cerca), `$` (comedero), `%` (escombros, estructuras: lo deja la piedra demolida), `!` (reja de hierro), `(`/`)` (puerta de hierro) y `[`/`]` (puerta reforzada) (estructuras, fase 3), `;` (surco arado, supervivencia y agricultura, fase 3: los cultivos van encima, en la tabla `crops`), `}` `<` (barril y barril fermentando; supervivencia, fases 5 y 7), `>` (molino de piedra; fase 7: antes era el barril de cerveza), `*` `+` (panal y panal vacío; fase 7, en `LOOSE` sobre hierba y pasto), `/` `?` (farol y muro de piedra con farol, día y noche, fase 4: solo en el plano de la ciudad, `o` y `L`; los mundos guardados los reciben con `repairTown`), `_` (saco de dormir tendido, kit común). Ninguno de estructuras va en `LOOK`.
- **Libres**: `, . @`. Evitar `"`, `'`, `\` y la comilla invertida (piden escapar la clave en JS y en el SQL del esquema) y el espacio.
- Un tile nuevo: elegir de los libres, sacarlo de esta lista y agregarlo a "Usados" en el mismo cambio. El id no es el glifo: el glifo se elige aparte (`glyph`).

