# Flujo de trabajo

- Responder en español.
- **KISS**: la solución mínima que funcione; sin abstracciones, clases ni dependencias nuevas salvo necesidad real.
- **No ejecutar** tests, builds, `npm start`, `npm run generate`, `npm run arena`, `node --check` ni comprobaciones: las hace el usuario. Escribir el código y terminar indicando cómo probarlo. Solo se instalan dependencias si se piden.
- Cambios grandes o ambiguos: modo plan y preguntar antes de implementar.
- **En cada cambio** (también los pequeños de seguimiento): actualizar `README.md` (para el desarrollador), `CLAUDE.md` (convenciones/trampas), los `.claude/rules/*.md` afectados y la memoria del proyecto. No duplicar contenido entre ellos.
- Informar con honestidad: lo que no se ejecutó no se da por verificado.
- **Paridad de controles**: toda interfaz con teclado (juego, menús, visor, herramientas) usa las mismas direcciones: vi-keys + flechas + numpad (tabla de `public/ui/keys.js`).
- Visión del juego (objetivo, economía, PvP, muerte, magia…): `DESIGN_DOCUMENT.md`. Consultarlo antes de diseñar mecánicas nuevas.
