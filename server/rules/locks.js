// Cerrajería (hoja de ruta de cerrajería). Datos puros: niveles de cerradura (las de D&D 3.5: simple, media, buena, excelente).
// Una cerradura colocada vive en world.locks ("x,y" → {lvl, code}; tabla `locks`) y la abre la llave con ese código (objeto
// `llave`; su código va en world.fills, columna items.fill, como los tragos de un odre).
// dc: CD de Juego de manos para forzarla (fase 2). Las de 3.5 son 20/25/30/40; bajadas porque los rangos son limitados.
export const LOCKS = {
  1: { name: 'simple', item: 'cerradura', dc: 15 },
  2: { name: 'media', item: 'cerradura_media', dc: 20 },
  3: { name: 'buena', item: 'cerradura_buena', dc: 25 },
  4: { name: 'excelente', item: 'cerradura_excelente', dc: 30 },
};
export const lockName = (lvl) => `cerradura ${LOCKS[lvl].name}`;
// Código nuevo de una cerradura (5 cifras: lo que se ve en la llave, "llave nº 48213").
export const newCode = () => 10000 + Math.floor(Math.random() * 90000);
