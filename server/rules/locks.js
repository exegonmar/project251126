// Cerrajería (hoja de ruta de cerrajería). Datos puros: niveles de cerradura (las de D&D 3.5: simple, media, buena, excelente).
// Una cerradura colocada vive en world.locks ("x,y" → {lvl, code}; tabla `locks`) y la abre la llave con ese código (objeto
// `llave`; su código va en world.fills, columna items.fill, como los tragos de un odre).
// dc: CD de Juego de manos para forzarla (fase 2): d20 + Juego de manos (robar) + toolBonus de la ganzúa. Cada cerradura apunta a
// un grado (GRADE_DC de rules/dnd.js, + 2 la simple): simple novato, media aprendiz, buena experto, excelente maestro. Sin grado
// mínimo: por debajo es casi imposible. Las de 3.5 son 20/25/30/40; bajadas porque los rangos llegan a 20.
export const LOCKS = {
  1: { name: 'simple', item: 'cerradura', dc: 12 },
  2: { name: 'media', item: 'cerradura_media', dc: 17 },
  3: { name: 'buena', item: 'cerradura_buena', dc: 22 },
  4: { name: 'excelente', item: 'cerradura_excelente', dc: 27 },
};
// Forzar dura 2 asaltos (una acción de asalto completo de 3.5, ROUND_MS 1,5 s; dnd.workMs lo acorta con el rango).
export const PICK_MS = 3000;
// Forzada, la cerradura queda destrancada (world.locks: `loose`, columna locks.loose): la abre cualquiera hasta que quien tiene
// la llave la tranque (mirar → Enter, handler relock). Cambiarla también pide la llave.
export const lockName = (lvl) => `cerradura ${LOCKS[lvl].name}`;
// Código nuevo de una cerradura (5 cifras: lo que se ve en la llave, "llave nº 48213").
export const newCode = () => 10000 + Math.floor(Math.random() * 90000);
