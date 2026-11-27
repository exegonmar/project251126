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
- Personaje (`users.stats`, JSON): forma documentada en la cabecera de `dnd.js`. Si se agrega o cambia un campo, contemplar los personajes ya guardados en `migrateCharacter`.
- **Una sola clase genérica** (`progression.js`, `CLASS`) igual para todos; nada de clases visibles. La identidad mostrada es el título (`titles.js`): estilo dominante según `stats.deeds` (pesos en `STYLES`) con tramo por maestría (`MASTERY`), o característica más alta + nivel si aún no hay estilo. Una hazaña nueva = contarla con `deed()` en systems.js y sumarla a algún estilo.
- Habilidades (`SKILLS`): claves iguales a las de los bloques de `CREATURES`; práctica + puntos (`practiceSkill`, tope nivel + 3); `skillBonus` aplica el penalizador de armadura en las que lo llevan.
- Correr: `runMultiplier`, `runCheck`/`creatureRunCheck` (Con contra CD 10 + asaltos de más), `WINDED_ROUNDS`.
- Talentos (`TALENTS`): con tramos y práctica (`dice: true` si los tramos son dados, o `max: 1` si se aprenden una vez) (`need`, `max`, `practiceTalent`) o desbloqueados por requisitos (`requires`, `meetsTalent`). Un talento nuevo sigue uno de esos dos patrones.
- Competencias (`COMPETENCES`): se ganan por práctica al usar el equipo sin tenerla (`practiceCompetence`), con `need` y `requires`. Las habilidades futuras deben seguir el mismo patrón (tabla + práctica por uso).
- **Entrenamiento simple**: todo sube solo con el uso; nada se paga ni se elige. El nivel pone el tope de cada cosa (`trainedMax` por característica, `maxRanks`, `max` de los talentos); en el tope la barra espera llena (`Math.min(need, …)`). `feats`/`skillPoints` se guardan sin gastarse. Algo entrenable nuevo = barra por uso + tope por nivel.
- Progresión: XP (tabla 3.5, máx. nivel 20) + práctica por característica (FUE al impactar, DES al esquivar, CON al recibir daño) + práctica de competencias (arma al atacar, armadura/escudo al ser atacado).
- Las claves de `ITEMS`, `CREATURES` y `COMPETENCES` son ids estables (snake_case ASCII): las de `ITEMS` se guardan en la tabla `items`. Renombrar o borrar una deja huérfanas las filas (se ignoran al cargar).
- Textos del log solo en `messages.js` (`FORMAT`): 2.ª persona para el implicado, 3.ª para testigos; `kind` → `.log-<kind>` en `public/style.css`.
- Al cambiar reglas, actualizar la sección "Combate y personaje" del README.
