// Aldeas y campamentos madereros de monstruos (G4a1, #86; pedido del usuario: aldeas más complejas que el campamento, con casas,
// con o sin muralla, iluminación y mejores materiales, con variantes; y campamentos madereros además de aldeas y minas). Como
// camps.js: planos puros que world/lairs.js estampa (planOf, con caché por lugar y `fort`). Cada variante sale de la misma base
// (mismo tamaño y mismos puntos) y cambia solo el cerco: así inLairRect, placeLairs y lairPits no cambian. Solo tiles que el
// jugador puede fabricar (decisión de G1): muro de piedra, puerta, suelo de piedra, empalizada, fogón, saco, cama, silla, cofre,
// carbonera. La entrada es siempre al sur (los puntos `centinela`, en la fila de abajo).
//
// Leyenda (VILLAGE_LEGEND / LUMBER_LEGEND en world/lairs.js):
// . suelo del bioma   ' ' transparente (queda el terreno)   P empalizada   W muro de piedra (cerco)   m muro de piedra (casa)
// D puerta abierta   s suelo de piedra   ^ saco de dormir   b cama   h silla   f fogón (sin punto)   C carbonera
// A t árbol del plano (conífera o roble según el bioma: los talan los leñadores y rebrotan solo aquí)
// Puntos: c centinela   G guerrero (afuera)   g guerrero (en una casa)   H hondero/arquero   R bruto (el ogro)   j jefe (en su
// casa)   J jefe (afuera)   X cofre   F fogón (comida y relevo)   B bestia   L lámpara (en un muro de piedra)   M leñador

const grid = (w, h, ch = '.') => Array.from({ length: h }, () => new Array(w).fill(ch));
const ring = (g, x0, y0, x1, y1, ch) => {
  for (let x = x0; x <= x1; x++) { g[y0][x] = ch; g[y1][x] = ch; }
  for (let y = y0; y <= y1; y++) { g[y][x0] = ch; g[y][x1] = ch; }
};
// Una casa de piedra: muros `m`, suelo `s`, la puerta abierta en (dx, dy).
const house = (g, x0, y0, x1, y1, door) => {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = 's';
  ring(g, x0, y0, x1, y1, 'm');
  g[door[1]][door[0]] = 'D';
};
const put = (g, list) => { for (const [ch, x, y] of list) g[y][x] = ch; };

// Aldea de 32×20. fort: 0 abierta (casas sueltas, sin cerco), 1 empalizada, 2 muralla de piedra, 3 muralla de piedra y la casa
// del jefe cercada por dentro (con su portón).
export const VILLAGE_W = 32, VILLAGE_H = 20;
function villageBase(fort) {
  const g = grid(VILLAGE_W, VILLAGE_H);
  if (fort === 0) ring(g, 0, 0, VILLAGE_W - 1, VILLAGE_H - 1, ' ');
  else ring(g, 0, 0, VILLAGE_W - 1, VILLAGE_H - 1, fort === 1 ? 'P' : 'W');
  if (fort === 3) { ring(g, 18, 1, 30, 10, 'W'); g[10][24] = g[10][25] = '.'; }
  house(g, 2, 2, 10, 7, [6, 7]);     // casa de los guerreros
  house(g, 20, 2, 29, 8, [24, 8]);   // casa del jefe (cama, cofre)
  house(g, 2, 12, 9, 17, [5, 12]);
  house(g, 22, 12, 29, 17, [25, 12]);
  put(g, [
    ['L', 6, 2], ['L', 24, 2], ['L', 5, 17], ['L', 25, 17],              // lámparas colgadas en un muro de cada casa
    ['^', 3, 3], ['^', 5, 3], ['^', 7, 3], ['^', 9, 3], ['g', 4, 5], ['g', 8, 5],
    ['b', 21, 3], ['X', 28, 3], ['j', 25, 5], ['h', 21, 6],
    ['^', 3, 16], ['^', 8, 16], ['g', 6, 15],
    ['^', 23, 16], ['^', 28, 16], ['g', 26, 15],
    ['F', 15, 8], ['h', 14, 7], ['h', 16, 7], ['f', 12, 14], ['f', 19, 14],
    ['H', 12, 4], ['H', 17, 4], ['R', 15, 11], ['B', 14, 17], ['B', 17, 17],
    ['c', 15, VILLAGE_H - 1], ['c', 16, VILLAGE_H - 1],                   // la entrada (en el cerco)
  ]);
  return g.map((r) => r.join(''));
}
const VILLAGE_FORTS = [0, 1, 2, 3].map(villageBase);
export const villagePlan = (l) => VILLAGE_FORTS[Math.max(0, Math.min(3, l.fort ?? 1))];

// Campamento maderero de 24×14: árboles del plano al norte, el claro con el fogón, la carbonera, los sacos y el cofre. fort 0–1:
// abierto; 2–3: con empalizada. El árbol depende del bioma de la guarida (l.b): roble en el bosque, conífera en los demás.
export const LUMBER_W = 24, LUMBER_H = 14;
function lumberBase(fort) {
  const g = grid(LUMBER_W, LUMBER_H);
  ring(g, 0, 0, LUMBER_W - 1, LUMBER_H - 1, fort >= 2 ? 'P' : ' ');
  for (let y = 1; y <= 3; y++) for (let x = 2; x <= LUMBER_W - 3; x++) if ((x + 2 * y) % 3 === 0) g[y][x] = 'Y';
  put(g, [
    ['M', 5, 4], ['M', 11, 4], ['M', 17, 4],
    ['G', 8, 6], ['G', 15, 6], ['F', 12, 8], ['^', 4, 7], ['^', 4, 9], ['^', 19, 7], ['^', 19, 9],
    ['H', 7, 10], ['H', 17, 10], ['J', 11, 11], ['X', 12, 11], ['C', 20, 11],
    ['B', 10, 12], ['B', 13, 12], ['c', 11, LUMBER_H - 1], ['c', 12, LUMBER_H - 1],
  ]);
  return g.map((r) => r.join(''));
}
const LUMBER_FORTS = [0, 1, 2, 3].map(lumberBase);
export const lumberPlan = (l) => LUMBER_FORTS[Math.max(0, Math.min(3, l.fort ?? 1))].map((r) => r.replaceAll('Y', l.b === 'F' ? 't' : 'A'));
