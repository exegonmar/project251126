// Ermitas (sprint de muerte y resurrección, fase 2): capillas de 7×5 con un altar donde el fantasma vuelve a la vida, como
// en el templo de la ciudad. generate.js las reparte por la tierra firme (features.hermits = [{x, y}, …]: esquina del plano,
// en metros), chunk.js las estampa encima del terreno, map.js las cuenta como de la ciudad (inTown: nadie las desmonta ni
// construye adentro, no aparece fauna) y repairTown (game.js) las restaura cada día. Puerta al sur.
const PLAN = [
  '#######',
  '#_____#',
  '#__É__#',
  '#_____#',
  '###+###',
];
const LEGEND = { '#': 'M', _: 'S', É: '|', '+': 'D' };

export const HERMIT_W = PLAN[0].length, HERMIT_H = PLAN.length;
export const HERMIT_ALTAR = { x: 3, y: 2 }; // el altar (É) dentro del plano

export const inHermitRect = (h, x, y) => x >= h.x && y >= h.y && x < h.x + HERMIT_W && y < h.y + HERMIT_H;

// Tile de la ermita h en (x, y), o null si cae fuera.
export const hermitTile = (h, x, y) => (inHermitRect(h, x, y) ? LEGEND[PLAN[y - h.y][x - h.x]] : null);
