---
paths:
  - "server/rules/**"
  - "server/messages.js"
---

# Reglas D&D 3.5 (server/rules/)

- Módulos **puros**: datos + funciones sobre objetos. Sin ECS, red ni DB (así se pueden probar sin servidor). Aquí sí se usa `Math.random()` (dados), a diferencia del generador del mundo.
- Base: D&D 3.5 (Manual del Jugador, de Monstruos, DMG) adaptado a tiempo real. Guardar las estadísticas completas aunque todavía no se usen todas (coste, peso, habilidades, dotes, salvaciones…).
- Tiempo real: `ROUND_MS` (1,5 s) = 1 asalto; un ataque por asalto; velocidad en pies → `msPerTile`. Cambiarlo cambia el ritmo de todo.
- Personaje (`users.stats`, JSON): forma documentada en la cabecera de `dnd.js`. Si se agrega un campo, contemplar personajes ya guardados sin él.
- **No hay clases visibles**: `CLASSES` son perfiles de crecimiento internos (tablas de clase genérica de Unearthed Arcana) elegidos por la actividad que más XP dio. En textos usar `.activity` ("combate"), nunca `.name`. La identidad mostrada es el título (`titles.js`).
- Progresión: XP (tabla 3.5, máx. nivel 20) + práctica por característica (FUE al impactar, DES al esquivar, CON al recibir daño).
- Las claves de `ITEMS` y `CREATURES` son ids estables (snake_case ASCII): las de `ITEMS` se guardan en la tabla `items`. Renombrar o borrar una deja huérfanas las filas (se ignoran al cargar).
- Textos del log solo en `messages.js` (`FORMAT`): 2.ª persona para el implicado, 3.ª para testigos; `kind` → `.log-<kind>` en `public/style.css`.
- Al cambiar reglas, actualizar la sección "Combate y personaje" del README.
