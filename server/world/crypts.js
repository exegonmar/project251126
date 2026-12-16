// Criptas de no muertos (G4b1, #87): planos puros que world/lairs.js estampa (planOf, con caché por lugar y `fort`), como
// camps.js y villages.js. Tres variantes del mismo tamaño y con los mismos puntos (la variante va en `fort`: placeLairs la
// elige al azar por el lugar, `variants` en STRUCTURES; en la arena, /fort 0–2). La entrada es siempre al sur (los puntos
// `centinela`, en la fila de abajo). Adentro, suelo de cueva (`dark`: noche cerrada; los no muertos ven en la oscuridad).
// Tiles: muro y columna de granito, reja de hierro y tumba se fabrican; el altar profanado no (decisión del usuario: decoración).
//
// Leyenda (CRYPT_LEGEND / CRYPT_MARKS en world/lairs.js):
// . suelo del bioma   , suelo de cueva (oscuro)   # muro de granito   C columna de granito   ! reja de hierro
// t tumba (sin nadie)   A altar profanado
// Puntos: E tumba de un esqueleto   Z tumba de un zombi (salen a su lado)   c centinela (adentro)   k centinela (afuera)
// H arquero   R bruto (adentro)   r bruto (afuera)   J jefe (el necrófago)   X cofre

export const CRYPT_W = 24, CRYPT_H = 16;
const grid = (ch) => Array.from({ length: CRYPT_H }, () => new Array(CRYPT_W).fill(ch));
const fill = (g, x0, y0, x1, y1, ch) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = ch; };
const ring = (g, x0, y0, x1, y1, ch) => {
  for (let x = x0; x <= x1; x++) { g[y0][x] = ch; g[y1][x] = ch; }
  for (let y = y0; y <= y1; y++) { g[y][x0] = ch; g[y][x1] = ch; }
};
const put = (g, list) => { for (const [ch, x, y] of list) g[y][x] = ch; };
const rows = (g) => g.map((r) => r.join(''));

// 0. Mausoleo: una sala grande con dos filas de columnas, las tumbas contra los muros y el altar al fondo.
function mausoleum() {
  const g = grid(',');
  ring(g, 0, 0, CRYPT_W - 1, CRYPT_H - 1, '#');
  for (const x of [5, 9, 14, 18]) for (const y of [5, 10]) g[y][x] = 'C';
  put(g, [
    ['A', 11, 1], ['A', 12, 1], ['X', 20, 2], ['J', 12, 3],
    ['E', 2, 3], ['Z', 2, 6], ['E', 2, 9], ['Z', 2, 12],
    ['Z', 21, 3], ['E', 21, 6], ['t', 21, 9], ['Z', 21, 12],
    ['t', 6, 13], ['t', 17, 13],
    ['H', 6, 3], ['H', 17, 3], ['R', 12, 8],
    ['c', 11, CRYPT_H - 1], ['c', 12, CRYPT_H - 1],              // la entrada (en el muro)
  ]);
  return rows(g);
}

// 1. Cripta de nichos: un pasillo desde la entrada hasta la sala del altar, con cuatro nichos de tumbas a los lados.
function niches() {
  const g = grid('#');
  fill(g, 10, 4, 13, CRYPT_H - 2, ',');                         // el pasillo
  fill(g, 3, 1, 20, 4, ',');                                    // la sala del altar
  fill(g, 2, 6, 8, 8, ','); fill(g, 2, 11, 8, 13, ',');         // nichos del oeste
  fill(g, 15, 6, 21, 8, ','); fill(g, 15, 11, 21, 13, ',');     // nichos del este
  for (const y of [7, 12]) { g[y][9] = ','; g[y][14] = ','; }   // sus pasos al pasillo
  put(g, [
    ['A', 11, 1], ['A', 12, 1], ['X', 19, 1], ['J', 12, 3], ['C', 5, 3], ['C', 18, 3],
    ['E', 3, 6], ['Z', 3, 8], ['Z', 3, 11], ['t', 3, 13],
    ['E', 20, 6], ['Z', 20, 8], ['E', 20, 11], ['Z', 20, 13],
    ['H', 6, 7], ['H', 17, 12], ['R', 11, 9],
    ['c', 11, CRYPT_H - 1], ['c', 12, CRYPT_H - 1],
  ]);
  return rows(g);
}

// 2. Cementerio con panteón: reja de hierro alrededor, tumbas al aire libre en dos filas y el panteón cerrado del necrófago al
// norte (con su altar y su cofre).
function graveyard() {
  const g = grid('.');
  ring(g, 0, 0, CRYPT_W - 1, CRYPT_H - 1, '!');
  ring(g, 6, 1, 17, 7, '#');                                    // el panteón
  fill(g, 7, 2, 16, 6, ',');
  g[7][11] = ','; g[7][12] = ',';                               // su puerta (abierta)
  put(g, [
    ['A', 11, 2], ['A', 12, 2], ['X', 15, 2], ['J', 12, 4], ['C', 8, 3], ['C', 15, 5],
    ['E', 3, 9], ['Z', 6, 9], ['t', 9, 9], ['t', 14, 9], ['Z', 17, 9], ['E', 20, 9],
    ['Z', 3, 12], ['t', 6, 12], ['E', 9, 12], ['t', 14, 12], ['t', 17, 12], ['Z', 20, 12],
    ['H', 8, 5], ['H', 16, 3], ['r', 12, 10],
    ['k', 11, CRYPT_H - 1], ['k', 12, CRYPT_H - 1],              // el portón (en la reja)
  ]);
  return rows(g);
}

const CRYPTS = [mausoleum(), niches(), graveyard()];
export const CRYPT_VARIANTS = CRYPTS.length;
export const cryptPlan = (l) => CRYPTS[Math.max(0, Math.min(CRYPTS.length - 1, l.fort ?? 0))];
