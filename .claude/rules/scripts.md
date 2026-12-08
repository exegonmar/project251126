---
paths:
  - "scripts/**"
---

# Scripts (CLI y herramientas)

- `generate.js` y `viewer.js` comparten los flags de mundo de `args.js` (`parseWorldArgs`): un flag nuevo se agrega ahí y en el README.
- `npm run generate -- visual` (`generate.js` → `import()` de `generate-visual.js` + `.html`, puerto 3003): los rangos, pasos y textos de ayuda de cada valor viven en `PARAMS` de `generate-visual.js` (un flag nuevo de `args.js` = una fila ahí también). Genera en memoria y **solo guarda con POST `/api/save`** (el último generado). La tabla objetivo vs. obtenido y la máscara de ríos están en `report.js` (las usan generate, el generador visual y el visor).
- `viewer.js` (+ `viewer.html`) es de **solo lectura**: nunca `saveChunk`/`saveWorld`. Con flags hace una vista previa en memoria. Controles iguales al juego (vi + flechas + numpad).
- `db.js` **no importa `server/db.js`** (ese módulo abre la base al cargarse y `restore` la reemplaza). `restore` exige el servidor detenido y respalda antes en `backups/`.
- `arena.js` borra `data/arena.db*` y pone `ARENA`, `DB_FILE` y `PORT` **antes** de un `import()` dinámico de `server/index.js` (db.js y map.js leen el entorno al cargarse). Puerto propio (3002) para no mezclar la sesión del navegador.
- Los scripts que sirven una página la abren con `open`/`xdg-open`/`start` (mismo patrón en `viewer.js` y `arena.js`).
- `data/` y `backups/` nunca van a git.
- `db.js role [usuario rol]`: cambia `users.role` (jugador, mod, admin) o lista mods y admins; exige que el servidor ya haya migrado la columna. Vale desde el próximo inicio de sesión.
- Cuentas en `db.js` (`user`, `passwd`, `ban`, `delete-user`): `openUsers()` agrega las columnas del ban si faltan (misma migración que `server/db.js`). **`passwd` copia el hash de `server/auth.js`** (scrypt, 64 bytes, salt de 16 bytes en hex): si uno cambia, cambiar el otro o nadie podrá entrar. `ban` y `passwd` borran las sesiones de la cuenta, pero el CLI no puede expulsar a quien juega (eso lo hace `/banear`). `delete-user` exige el servidor detenido (el servidor seguiría guardando un personaje borrado), confirma con el usuario repetido, respalda con `backup()` y confía en `ON DELETE CASCADE` (node:sqlite activa las claves foráneas).

## Trampas (movidas de CLAUDE.md: solo se cargan al tocar esta área)
- `scripts/db.js` no importa `server/db.js` porque ese módulo abre la base al cargarse (y `restore` la reemplaza).
- El visor (`scripts/viewer.js`) es de solo lectura: nunca llamar a `saveChunk`/`saveWorld` desde ahí.
- `db.js` y `map.js` leen `DB_FILE`/`ARENA` al cargarse: `scripts/arena.js` los pone antes de un `import()` dinámico.
