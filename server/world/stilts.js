// Aldea palafítica de los hombres lagarto (G4d2, #102): planos puros que world/lairs.js estampa (planOf, con caché por lugar y
// `fort`), como crypts.js. Tres variantes del mismo tamaño y con los mismos puntos (la variante va en `fort`: placeLairs la elige
// al azar por el lugar, `variants` en STRUCTURES; en la arena, /fort 0–2). Va en tierra del pantano y trae su propia laguna de
// charco turbio (`z`: se nada). La entrada es siempre al sur (los puntos `centinela`, en la fila de abajo, en tierra).
// Solo tiles que el jugador puede fabricar: pasarela de madera sobre el agua (205), muro de madera, puerta, cofre, barril, fogón.
//
// Leyenda (STILT_LEGEND / STILT_MARKS en world/lairs.js):
// . suelo del bioma   z charco turbio (agua)   = pasarela de madera (sobre el agua; también el piso de las chozas)
// # muro de madera   D puerta abierta
// Puntos: c centinela (tierra)   G guerrero (en una choza)   g guerrero (sumergido en el agua)   H cazador (en la pasarela)
// h cazador (en tierra)   B bestia (cocodrilo, en el agua)   J jefe (el chamán)   X cofre   K barril de veneno   F fogón

export const STILT_W = 24, STILT_H = 14;
const grid = (ch) => Array.from({ length: STILT_H }, () => new Array(STILT_W).fill(ch));
const fill = (g, x0, y0, x1, y1, ch) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = ch; };
const ring = (g, x0, y0, x1, y1, ch) => {
  for (let x = x0; x <= x1; x++) { g[y0][x] = ch; g[y1][x] = ch; }
  for (let y = y0; y <= y1; y++) { g[y][x0] = ch; g[y][x1] = ch; }
};
const put = (g, list) => { for (const [ch, x, y] of list) g[y][x] = ch; };
const rows = (g) => g.map((r) => r.join(''));
// Una choza sobre pilotes: muro de madera alrededor y piso de pasarela adentro.
const hut = (g, x0, y0, x1, y1) => { ring(g, x0, y0, x1, y1, '#'); fill(g, x0 + 1, y0 + 1, x1 - 1, y1 - 1, '='); };

// 0. Laguna: la choza del chamán al norte y dos chozas a los lados, unidas por una pasarela en cruz que sale a la orilla sur.
function lagoon() {
  const g = grid('.');
  fill(g, 1, 1, 22, 9, 'z');
  hut(g, 8, 1, 15, 4); g[4][11] = 'D'; g[4][12] = 'D';
  hut(g, 2, 2, 6, 6); g[6][4] = 'D'; g[7][4] = '=';
  hut(g, 17, 2, 21, 6); g[6][19] = 'D'; g[7][19] = '=';
  fill(g, 4, 8, 19, 8, '=');                                    // la pasarela de este a oeste
  fill(g, 11, 5, 12, 9, '=');                                   // y la que baja a la orilla
  put(g, [
    ['J', 12, 2], ['X', 14, 2], ['K', 9, 2], ['G', 4, 4], ['G', 19, 4], ['H', 7, 8], ['H', 16, 8],
    ['g', 8, 6], ['g', 15, 6], ['g', 9, 9], ['g', 14, 9], ['B', 1, 4], ['B', 22, 4], ['F', 5, 11],
    ['c', 11, STILT_H - 1], ['c', 12, STILT_H - 1],
  ]);
  return rows(g);
}

// 1. Isla: la choza del chamán en un islote rodeado de agua, dos chozas sobre pilotes a los lados y una pasarela desde la orilla.
function island() {
  const g = grid('.');
  fill(g, 1, 1, 22, 10, 'z');
  fill(g, 6, 1, 17, 6, '.');                                    // el islote
  hut(g, 9, 1, 14, 4); g[4][11] = 'D'; g[4][12] = 'D';
  hut(g, 1, 2, 4, 6); g[4][4] = 'D'; g[4][5] = '=';
  hut(g, 19, 2, 22, 6); g[4][19] = 'D'; g[4][18] = '=';
  fill(g, 11, 7, 12, 10, '=');                                  // la pasarela del islote a la orilla
  put(g, [
    ['J', 12, 2], ['X', 13, 2], ['K', 10, 2], ['G', 2, 4], ['G', 21, 4], ['h', 7, 6], ['h', 16, 6],
    ['g', 5, 8], ['g', 18, 8], ['g', 8, 9], ['g', 15, 9], ['B', 1, 9], ['B', 22, 9], ['F', 16, 12],
    ['c', 11, STILT_H - 1], ['c', 12, STILT_H - 1],
  ]);
  return rows(g);
}

// 2. Orilla: tres chozas sobre pilotes en fila, en el agua del norte, cada una con su pasarela a la orilla sur.
function shore() {
  const g = grid('.');
  fill(g, 1, 1, 22, 7, 'z');
  hut(g, 1, 1, 6, 5); g[5][3] = 'D'; fill(g, 3, 6, 3, 7, '=');
  hut(g, 9, 1, 14, 5); g[5][11] = 'D'; g[5][12] = 'D'; fill(g, 11, 6, 12, 7, '=');
  hut(g, 17, 1, 22, 5); g[5][20] = 'D'; fill(g, 20, 6, 20, 7, '=');
  put(g, [
    ['J', 12, 3], ['X', 13, 2], ['K', 10, 2], ['G', 3, 3], ['G', 20, 3], ['h', 7, 9], ['h', 16, 9],
    ['g', 7, 3], ['g', 16, 3], ['g', 8, 7], ['g', 15, 7], ['B', 1, 7], ['B', 22, 7], ['F', 5, 10],
    ['c', 11, STILT_H - 1], ['c', 12, STILT_H - 1],
  ]);
  return rows(g);
}

const STILTS = [lagoon(), island(), shore()];
export const STILT_VARIANTS = STILTS.length;
export const stiltPlan = (l) => STILTS[Math.max(0, Math.min(STILTS.length - 1, l.fort ?? 0))];
