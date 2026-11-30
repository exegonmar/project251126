---
paths:
  - "server/rules/**"
  - "server/messages.js"
---

# Reglas D&D 3.5 (server/rules/)

- Módulos **puros**: datos + funciones sobre objetos. Sin ECS, red ni DB (así se pueden probar sin servidor). Aquí sí se usa `Math.random()` (dados), a diferencia del generador del mundo.
- Base: D&D 3.5 (Manual del Jugador, de Monstruos, DMG) adaptado a tiempo real. Guardar las estadísticas completas aunque todavía no se usen todas (coste, peso, habilidades, dotes, salvaciones…).
- Escala de combate: 1 casilla = 5 pies (velocidades y alcances en pies / 5). A distancia: `rangedProfile` (Des, −2 por incremento, improvisado −4 y 1d4); alcances precalculados en el catálogo (`fireTiles`, `throwTiles`).
- Tiempo real: `ROUND_MS` (1,5 s) = 1 asalto; un ataque por asalto; velocidad en pies → `msPerTile`. Cambiarlo cambia el ritmo de todo.
- **Sin clases** (diseño: `WORKFLOW-SistemaDePersonajesProgresionYHabilitdades.md`): atributos (tirada al crear según `ARCHETYPES`; +1 manual en niveles 4/8/12/16/20, `abilityPoints`/`raiseAbility`) → habilidades (`SKILLS`, XP por uso) → nivel (`stats.xp` = toda la XP ganada, tabla 3.5). `CLASS` solo da PG (d8) y salvaciones por nivel; no hay BAB por nivel.
- Habilidades (`SKILLS`): XP en `stats.skillXp`; rango = `rankOf(xp)` con la misma curva que el nivel (`rankXp`). Bono = rango + mod. + armadura (`armor: true`). Cuerpo a cuerpo / Tiro con arco / Lanzar hacen de ataque base (`characterProfile`/`rangedProfile`, `weaponSkill`). `gainSkill` aplica el tope total `SKILL_CAP` (baja la no bloqueada menos usada, `skillUsed`/`skillLock`; si no hay, la barra espera llena).
- **Antigrind**: la XP de una tirada sale de `rollXp(need, ok)` (need = lo que necesitaba el d20; 0 si no podía fallar, mitad si falla). Matar: `xpForKill` a la habilidad del golpe final. Cualquier fuente nueva de XP debe medir dificultad o riesgo así.
- Dotes (`FEATS`): por requisitos (`requires: {skills, ab, level}`), evaluadas en vivo con `hasFeat` (no se guardan; se pueden perder). Ataque furtivo = ⌈Apuñalar/2⌉ d6 (`sneakDice`).
- Percepción de jugadores = Sab + ½ nivel (`perception`); criaturas: total de su bloque (`creatureSkill`).
- Oficios (Leñador, Minero; grupo `Oficios`): duración `workMs(base, rango)`, tirada d20 + `skillBonus` contra la CD del `work` del tile, XP con `rollXp`. Herramienta = arma con `tool`; materiales `cat: 'material'` con `stack: 1`. Estilos de título `lenador`/`minero`/`superviviente`.
- Supervivencia (Sab, grupo `Oficios`): recetas en `server/rules/recipes.js` (`RECIPES`: `skill`, `dc`, `needs`, `lose`, `item`, `place`, `on`) + `FIRE_MS`, `REST_R`, `REST_MULT`. Fabricar: d20 + `skillBonus` contra `dc`, XP con `rollXp`, gasta 1 asalto. Una receta nueva = una fila (si coloca otro tile que no sea fogata, revisar `lightFire`/`burnOut` en game.js).
- Carga y agotamiento (`server/rules/load.js`): `limits(fue)` (tabla 3.5, Fue base), `LOADS` (Des máx., penalizador, velocidad, correr; se usa el peor entre carga y armadura), `loadOf`; `FATIGUE` (tasas), `fatigueState` (50 fatigado, 90 exhausto), `FATIGUE_PENALTY` a Fue/Des vía `eff(s, a)` en `characterProfile`, `rangedProfile`, `skillBonus` y Reflejos; exhausto = media velocidad. `canRun`. Los perfiles reciben `eq.load` (de `gear()` en systems.js). `stats.fatigue` en `migrateCharacter`.
- Correr: `runMultiplier` (dote Correr), `runCheck`/`creatureRunCheck` (Con contra CD 10 + asaltos de más; dote Aguante), `WINDED_ROUNDS`.
- Competencias (`COMPETENCES`): solo armadura y escudo, por práctica al ser atacado (`practiceCompetence`). Armas: marcial sin `MARTIAL_RANKS` en su habilidad = −4.
- Título (`titles.js`): estilos ponderados por rangos (`STYLES`, la primera habilidad es la principal y su rango pone el tramo); sin rangos, característica más alta + tramo de 5 niveles.
- Formato del personaje `v: 2` (cabecera de `dnd.js`): `needsCharacter` recrea los anteriores; campos nuevos en `migrateCharacter`.
- Las claves de `ITEMS`, `CREATURES`, `COMPETENCES` y `SKILLS` son ids estables (snake_case ASCII): las de `ITEMS` se guardan en la tabla `items`. Renombrar o borrar una deja huérfanas las filas (se ignoran al cargar).
- Textos del log solo en `messages.js` (`FORMAT`): 2.ª persona para el implicado, 3.ª para testigos; `kind` → `.log-<kind>` en `public/style.css`.
- Al cambiar reglas, actualizar la sección "Combate y personaje" del README.
