# Flujo de trabajo

- Responder en español.
- **KISS**: la solución mínima que funcione; sin abstracciones, clases ni dependencias nuevas salvo necesidad real.
- **No ejecutar** tests, builds, `npm start`, `npm run generate`, `npm run arena`, `node --check` ni comprobaciones: las hace el usuario. Escribir el código y terminar indicando cómo probarlo. Solo se instalan dependencias si se piden.
- Cambios grandes o ambiguos: modo plan y preguntar antes de implementar.
- **Índice de funcionalidades**: toda funcionalidad nueva (o fase) agrega o actualiza su línea en "Qué hay implementado" del README; al documentar, buscar y corregir texto viejo que la contradiga (p. ej. "Limitaciones conocidas").
- **En cada cambio** (también los pequeños de seguimiento): actualizar `README.md` (para el desarrollador), `CLAUDE.md` (convenciones/trampas), los `.claude/rules/*.md` afectados y la memoria del proyecto. No duplicar contenido entre ellos.
- **`MANUAL.md`** es para el jugador (sin código, rutas ni funciones): todo cambio visible en el juego (controles, reglas, progresión, objetos, criaturas, comandos de arena) lo actualiza en el mismo cambio.
- Informar con honestidad: lo que no se ejecutó no se da por verificado.
- **Paridad de controles**: toda interfaz con teclado (juego, menús, visor, herramientas) usa las mismas direcciones: vi-keys + flechas + numpad (tabla de `public/ui/keys.js`).
- Visión del juego (objetivo, economía, PvP, muerte, magia…): `DESIGN_DOCUMENT.md`. Consultarlo antes de diseñar mecánicas nuevas.
