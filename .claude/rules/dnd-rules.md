---
paths:
  - "server/rules/**"
  - "server/messages.js"
---

# Reglas D&D 3.5 (server/rules/)

- Módulos **puros**: datos + funciones sobre objetos. Sin ECS, red ni DB (así se pueden probar sin servidor). Aquí sí se usa `Math.random()` (dados), a diferencia del generador del mundo.
- Base: D&D 3.5 (Manual del Jugador, de Monstruos, DMG) adaptado a tiempo real. Guardar las estadísticas completas aunque todavía no se usen todas (coste, peso, habilidades, dotes, salvaciones…).
- Tiempo real: `ROUND_MS` (1,5 s) = 1 asalto; un ataque por asalto; velocidad en pies → `msPerTile`. Cambiarlo cambia el ritmo de todo.
- Personaje (`users.stats`, JSON): forma documentada en la cabecera de `dnd.js`. Si se agrega o cambia un campo, contemplar los personajes ya guardados en `migrateCharacter`.
- **Una sola clase genérica** (`progression.js`, `CLASS`) igual para todos; nada de clases visibles. La identidad mostrada es el título (`titles.js`).
- Competencias (`COMPETENCES`): se ganan por práctica al usar el equipo sin tenerla (`practiceCompetence`), con `need` y `requires`. Las habilidades futuras deben seguir el mismo patrón (tabla + práctica por uso).
- Progresión: XP (tabla 3.5, máx. nivel 20) + práctica por característica (FUE al impactar, DES al esquivar, CON al recibir daño) + práctica de competencias (arma al atacar, armadura/escudo al ser atacado).
- Las claves de `ITEMS`, `CREATURES` y `COMPETENCES` son ids estables (snake_case ASCII): las de `ITEMS` se guardan en la tabla `items`. Renombrar o borrar una deja huérfanas las filas (se ignoran al cargar).
- Textos del log solo en `messages.js` (`FORMAT`): 2.ª persona para el implicado, 3.ª para testigos; `kind` → `.log-<kind>` en `public/style.css`.
- Al cambiar reglas, actualizar la sección "Combate y personaje" del README.
