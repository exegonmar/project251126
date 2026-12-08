# Flujo de trabajo

- Responder en español.
- **KISS**: la solución mínima que funcione; sin abstracciones, clases ni dependencias nuevas salvo necesidad real.
- **No ejecutar** tests, builds, `npm start`, `npm run generate`, `npm run arena`, `npm run viewer` ni `npm run db`: los corre el usuario. Solo se instalan dependencias si se piden.
- **Sí `node --check`** (decisión del usuario): antes de dar por terminado un cambio, `node --check <archivo>` sobre cada `.js` modificado (también los de `public/`). Solo revisa la sintaxis: no arranca el servidor ni toca datos. No reemplaza las pruebas del usuario: decir siempre qué no se probó.
- Cambios grandes o ambiguos: modo plan y preguntar antes de implementar (lo que sea decisión del usuario, con opciones y una recomendada).
- Informar con honestidad: lo que no se ejecutó no se da por verificado.
- **Paridad de controles**: toda interfaz con teclado (juego, menús, visor, herramientas) usa las mismas direcciones: vi-keys + flechas + numpad (tabla de `public/ui/keys.js`).
- Visión del juego (objetivo, economía, PvP, muerte, magia…): `DESIGN_DOCUMENT.md`. Consultarlo antes de diseñar mecánicas nuevas.

## Dónde se anota cada cosa (en el mismo cambio, también los pequeños)
| Qué cambió | Dónde | Notas |
|---|---|---|
| Algo que el jugador nota (controles, reglas, objetos, criaturas, comandos de arena) | `MANUAL.md` | Sin código, rutas ni funciones. Si es una mecánica o tecla importante, también su línea en la ayuda rápida (`TOPICS` de `public/ui/help.js`; las teclas de `BAR` ya salen solas). |
| Cómo funciona por dentro (módulos, protocolo, DB, tiles, controles) | `README.md` | Toda funcionalidad o fase nueva: su línea en "Qué hay implementado" (con su estado: sin probar / probada). Corregir texto viejo que la contradiga ("Limitaciones conocidas"). |
| Una trampa (algo que rompe si no se sabe) o una regla del usuario que vale para todo el proyecto | `CLAUDE.md` | Corto: nada de historia ni estado de hojas de ruta. |
| Un patrón o una trampa de un área (servidor, cliente, reglas D&D, generación, scripts) | `.claude/rules/<área>.md` | Se cargan solo al tocar esa área. |
| Una decisión o preferencia del usuario, el estado de una hoja de ruta | memoria del proyecto | Con el porqué; actualizar la que exista antes de crear otra. |
| La visión del juego cambia (algo pasa de idea a hecho) | `DESIGN_DOCUMENT.md` | Solo el estado, una línea. |
| Algo llega a `main` (merge de una hoja de ruta o cambio suelto que el jugador nota) | `public/changelog.js` | Entrada nueva arriba de `CHANGELOG`: fecha, título y resumen en lenguaje natural para el jugador. |

## Hojas de ruta (flujo fijo)
1. Plan aprobado por el usuario, con las fases. Si hay decisiones suyas, preguntarlas antes de cada fase.
2. **Una rama por hoja de ruta** (`git checkout -b <nombre>` desde `main`).
3. Cada fase: código + documentación + `node --check` → entregar la **prueba como checklist** (casillas `- [ ]` con los comandos exactos de la arena, agrupadas por tema) → el usuario prueba.
4. Cuando el usuario aprueba la fase: marcarla como "probada" en el README y la memoria, y **un commit por fase** (`FEAT - <Hoja>, fase N: …`).
5. Al cerrar la hoja de ruta: **merge squash a `main`** (un commit `FEAT - <Hoja>: …` que resuma las fases) y un commit `DOCS - Hoja de ruta de <hoja> cerrada y en main` que incluye la entrada nueva de **Novedades** (`CHANGELOG` de `public/changelog.js`). La rama queda (el usuario decide si borrarla).
6. **Nunca push** salvo que el usuario lo pida.

## Probar sin esperar
- Toda mecánica que tarde (días de juego, azar, entrenar, criar, crecer) o dependa de condiciones difíciles de armar trae, en el mismo cambio, su **comando de arena** para saltear la espera o forzar el estado (como `/domar`, `/confianza`, `/sexo`, `/truco`, `/hambre`, `/fatiga`, `/xp`). Va en `COMMANDS` (`server/commands.js`, rol admin), en `/ayuda` y en las tablas de comandos del README y del MANUAL.
- El checklist de cada fase usa esos comandos y dice qué hay que hacer en `npm start` (lo que necesita salir y volver o reiniciar el servidor: la arena se borra al arrancar).
