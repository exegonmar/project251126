# 1. Objetivos

Hoy el usuario muere y se vuelve un fantasma, la idea de este roadmap/sprint es enriquecer el sistema relacionado con la muerte. 
El usuario tiene que poder revivir de alguna forma pero queremos mantener la filosofia del juego, la jugabilidad y la ambientacion DnD. Ademas nos planteamos varias preguntas relacionadas a esto:

Como revive?
Quien lo revive?
Que pasa cuando muere? 
Que pasa cuando revive?


# 2. Muerte

Hoy cuando muere un jugador simplemente caen sus cosas y se convierte en fantasma, ahora cuando muere un jugador o un npc deja un cadaver y sus cosas -estoy pensando en el futuro cuando tengamos criaturas mas complejas - y el jugador se vuelve un fantasma. 

# 3. Fantasma

No puede equipar nada, puede flotar y es incorporeo, o sea q tiene los mismos traits q un pajaro nadar y volar. 

# 4. Resureccion

Templo en la ciudad con un altar, en algunos biomas agregamos ermitas donde si el fantasma se acerca al altar puede revivir:

Templo - o la idea de uno altar É sillas h.
```
#############
#.....É.....#
#..hh...hh..#
#..hh...hh..#
#..hh...hh..#
#...........#  
######+######
```

Ermita

```
#######
#.....#
#..É..#
#.....#
###+###
```

Lamentablemente cuando revive hoy vuelve como dios lo traho al mundo. Ahora si bien el cadaver puede desaparecer, porque se pudre.

# 5. Plan (aprobado)

Decisiones del usuario (2026-12-04):
- Revivir en un **altar** (templo de la ciudad y ermitas), con **debilidad temporal**: vuelve desnudo, con la mitad de los PG, fatigado y con −2 a Fuerza, Destreza y Constitución. Esas pérdidas se recuperan como las demás pérdidas temporales: 1 punto por día de juego, más rápido junto a una fogata. Nunca bajan de 1, así que revivir no puede matar.
- **Cadáver = contenedor**: las cosas del muerto van dentro y cualquiera puede saquearlo. Al pudrirse, lo que quedaba cae al suelo como montón: nada se pierde.
- **Fantasma incorpóreo**: atraviesa todo (muros, puertas, agua, personas) y no se cansa ni se hunde. Que se abuse hasta que los jugadores den feedback.
- Las **ermitas** van en una fase aparte (piden `npm run generate`).

Rama: `muerte-y-resurreccion` (desde `main`). Un commit por fase aprobada; al final, squash a `main` y commit `DOCS`.

## Fase 1: cadáver, fantasma y templo — probada
Decidido al empezarla: el templo va en la mitad este de la plaza (reemplaza el jardín noreste y corta el camino de la fuente hacia el este) y el cadáver se pudre a los **3 días de juego**. Al revivir no hay tirada ni cansancio extra: la acción pone directamente la fatiga en 50.
- **Cadáver de jugador/NPC**: al morir deja un objeto `cadaver_persona` (`%`) en su casilla, y sus cosas en el mismo montón. Mirar → `Enter` → *registrar el cadáver* abre la ventana de cofre (`ui/chest.js`) sobre ese montón. Se pudre en N días de juego (múltiplo de `DAY_MS`) con `rot()`: desaparece el cadáver y el resto queda como montón. Los NPC humanos (vendedores, guardias, cazador, bardo) también dejan cadáver; lo que confisca la guardia al ejecutado no cambia.
- **Fantasma**: `canEnter` lo deja pasar por cualquier casilla (muros, puertas cerradas, agua) sin tirar Nadar ni cansarse. Sigue sin tocar nada. Puede usar `goto` para ir caminando (solo para moverse y para *rezar*).
- **Templo** en la ciudad: tile nuevo **altar** (glifo `É`, id libre de la tabla de `world-generation.md`) más el plano que propusiste (bancos `h`, puerta `+`). Va en el plano de `town.js`, reemplazando una parte de la plaza. En los mundos ya generados aparece solo con `repairTown` al arrancar, sin regenerar.
- **Revivir**: mirar el altar → `Enter` → *volver a la vida* (al lado del altar; si está lejos, el fantasma va solo). Lo de arriba: PG/2, fatiga, −2 Fue/Des/Con. `/revivir` de mod sigue igual (sin castigo).
- Arena: `/morir [@j]` (muere en el acto, para probar todo sin pelear) y `/pudrir` (pudre ya los cadáveres a tu alrededor). El templo también en la arena.

## Fase 2: ermitas — probada
Decidido al empezarla: **pocas y repartidas**, en cualquier bioma de tierra: 6 por cada 13×13 km (crece con `--size`/`--area`, se ajusta con `--hermits`), a ≥ 3 km entre sí y de la ciudad.
- `placeHermits` (generate.js) las elige y las guarda en `features.hermits`. `generateChunk` estampa el plano de la ermita (7×5 con altar, `world/hermitage.js`), como hace con la ciudad. También una en la arena.
- Son "de la ciudad" (nadie las desmonta ni construye adentro) y se reparan solas cada día.
- Arena: `/ermita [n]`.
- Pide `npm run generate`.

## Fase 3: animación de muerte y ayuda para fantasmas — descartada
Decisión del usuario (2026-12-04): no se hace. El fantasma explora por su cuenta: sin tecla para ir al altar ni ventana de ayuda; el log al morir ya dice qué hacer.

Documentación en cada fase: MANUAL (§ Caer y morir, comandos de arena), README (índice, tiles, comandos), `world-generation.md` (ids de tile, ermitas), DESIGN_DOCUMENT §15 (estado) y memoria.
