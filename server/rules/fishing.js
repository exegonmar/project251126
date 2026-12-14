// Pesca y lo que la rodea (hoja de ruta de pesca). Datos puros: los usan server/ecs/systems.js y items.js.
// Fase 1: carnada (critters), inspeccionar casillas (tecla e, habilidad Buscar), atrapar critters (chocando contra ellos,
// habilidad Pesca) y leer la zona (tecla X, Supervivencia). Fase 2: pescar con caña. Fase 3: trampas y red arrojadiza.

// Carnada: cada critter es un objeto (cat 'carnada', generado en items.js) con la CD de Buscar para encontrarlo
// inspeccionando. Algunos además andan a la vista como criaturas diminutas (`bait` en creatures.js) y se atrapan.
// La carnada no se pudre (se lleva viva en tierra húmeda): así se apila.
export const BAIT = {
  gusano:   { name: 'gusano', plural: 'gusanos', color: '#d98', dc: 8 },
  caracol:  { name: 'caracol', plural: 'caracoles', color: '#ba8', dc: 10 },
  rana:     { name: 'rana', plural: 'ranas', color: '#5c4', dc: 13 },
  mosca:    { name: 'mosca', plural: 'moscas', color: '#999', dc: 14 },
  mariposa: { name: 'mariposa', plural: 'mariposas', color: '#e8e', dc: 14 },
  abeja:    { name: 'abeja', plural: 'abejas', color: '#fc4', dc: 16 }, // supervivencia, fase 7: andan junto a los panales
  camaron:  { name: 'camarón', plural: 'camarones', color: '#f98', dc: 12 },
  mejillon: { name: 'mejillón', plural: 'mejillones', color: '#66a', dc: 10 },
  cangrejo: { name: 'cangrejo', plural: 'cangrejos', color: '#e63', dc: 13 },
};

// Agua salada y dulce (ids de tile). Una casilla de agua o junto al agua es "orilla": manda su lista.
export const SEA = new Set(['w']);
export const FRESH = new Set(['l', 'r', 'a', 'v', 'z']);

// Materiales que también se encuentran inspeccionando (armas a distancia), con su CD de Buscar: plumas entre la hierba y
// bajo los árboles, ramas (un tronco) bajo los árboles, piedras en el suelo pelado. Pocos: peso bajo en FORAGE.
export const FIND = { pluma: 12, tronco: 10, piedra: 6, semillas: 6, hierbas: 14, // hierbas medicinales: supervivencia, fase 2
  // Agricultura (fase 3): semillas silvestres de cada cultivo en el suelo de su bioma (hierba → trigo, pasto → cebada y alfalfa,
  // pasto seco → alfalfa, musgo → nabo, barro → arroz).
  semillas_de_trigo: 12, semillas_de_cebada: 12, semillas_de_nabo: 12, semillas_de_arroz: 14, semillas_de_alfalfa: 12,
  // Grados, fase 5.1: semillas de lino, cáñamo y azafrán, cada vez más raras y difíciles de ver.
  semillas_de_lino: 15, semillas_de_canamo: 18, semillas_de_azafran: 22 };

// Qué se puede encontrar inspeccionando: [carnada | material de FIND | null (nada), peso]. Por tile (cada bioma tiene los suyos:
// el pantano barro y juncos, el bosque hierba y árboles…); en la orilla, la lista de su agua. Sin fila: nada
// (arena del desierto, nieve, hielo, roca, ceniza).
export const FORAGE = {
  g: [['gusano', 5], ['caracol', 2], ['pluma', 1], ['semillas', 3], ['hierbas', 1], ['semillas_de_trigo', 1], ['semillas_de_canamo', 1], [null, 3]],             // hierba (bosque)
  p: [['gusano', 4], ['mariposa', 1], ['pluma', 1], ['semillas', 4], ['hierbas', 1], ['semillas_de_cebada', 1], ['semillas_de_alfalfa', 1], ['semillas_de_lino', 1], [null, 4]],            // pasto (pradera)
  f: [['mariposa', 3], ['gusano', 2], ['hierbas', 2], [null, 3]],            // flores
  y: [['gusano', 1], ['mosca', 1], ['piedra', 1], ['semillas', 3], ['semillas_de_alfalfa', 1], ['semillas_de_azafran', 1], [null, 6]],               // pasto seco (sabana)
  j: [['gusano', 3], ['caracol', 3], ['hierbas', 2], ['semillas_de_nabo', 1], [null, 3]],             // musgo (taiga)
  t: [['caracol', 2], ['mosca', 1], ['tronco', 1], ['pluma', 1], [null, 4]],              // árbol (corteza)
  A: [['caracol', 1], ['tronco', 1], ['pluma', 1], [null, 4]],                            // conífera
  q: [['mosca', 1], ['tronco', 1], [null, 5]],                              // acacia
  b: [['gusano', 5], ['caracol', 2], ['rana', 1], ['semillas_de_arroz', 1], [null, 2]], // barro (pantano)
  u: [['caracol', 3], ['rana', 3], ['mosca', 2], [null, 2]],  // juncos
  s: [['piedra', 1], [null, 6]],                             // arena
  x: [['piedra', 2], [null, 4]],                             // paso / tierra
  n: [['piedra', 1], [null, 6]],                             // nieve
};
export const SHORE_SEA = [['mejillon', 4], ['cangrejo', 3], ['camaron', 2], [null, 2]];
export const SHORE_FRESH = [['camaron', 3], ['caracol', 2], ['rana', 2], ['gusano', 2], [null, 2]];

// Lista de búsqueda de la casilla (x, y); tileAt(x, y) → id de tile. Agua o vecina del agua: su orilla (el mar manda).
export function forageList(tileAt, x, y) {
  let sea = false, fresh = false;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const t = tileAt(x + dx, y + dy);
      if (SEA.has(t)) sea = true;
      else if (FRESH.has(t)) fresh = true;
    }
  }
  return sea ? SHORE_SEA : fresh ? SHORE_FRESH : FORAGE[tileAt(x, y)] ?? [];
}

// Pescar (fase 2, tecla p): caña (`tool: 'cana'`, se lleva) + 1 carnada; el anzuelo cae en agua con `fish` a ≤
// CAST_TILES casillas a la vista. Cada LURE_MS se busca un pez cercano (≤ LURE_R del anzuelo, en agua de su `waters`)
// al que le guste la carnada; si no hay, puede aparecer uno (BITE_CHANCE × abundancia del área) a SPAWN_R casillas.
// El pez nada hasta el anzuelo y pica: d20 + Pesca + caña contra su fishDc. Sin pez a los FISH_WAIT ms, no pican.
export const CAST_TILES = 6;
export const LURE_R = 8;
export const LURE_MS = 2000;
export const BITE_CHANCE = 0.35;
export const SPAWN_R = [4, 8];
export const FISH_WAIT = 60_000;
export const SWIM_WAIT = 20_000; // un pez que no llega al anzuelo en este tiempo se suelta

// Trampas (fase 3): nasa (tile N) y red tendida (tile H) en el agua, guardadas en la tabla `traps` con el tile que
// tapan (`under`). Cada `everyMin` minutos tendida hay `chance` de que caiga algo, hasta `max` (revisar con c las
// recoge y devuelve la trampa). La nasa atrapa bichos de su agua (sea/fresh); la red, peces de la ecología del área.
export const TRAPS = {
  N: { item: 'nasa', everyMin: 5, chance: 0.6, max: 6,
    sea: [['mejillon', 3], ['cangrejo', 3], ['camaron', 2]], fresh: [['camaron', 3], ['caracol', 2], ['rana', 1]] },
  H: { item: 'red', everyMin: 8, chance: 0.5, max: 4, fish: true },
};
export const TRAP_WATERS = ['w', 'l', 'r', 'a', 'z']; // donde se tienden (los vados no: son el único paso del río)

// Red arrojadiza (fase 3, D&D 3.5): ataque de toque a distancia (máx. 10 pies), sin daño; si impacta, el blanco queda
// enredado: no se mueve, −2 al ataque y −2 a la CA (−4 Des). Al intentar moverse, una vez por asalto: Escapismo
// (d20 + Des) CD 20 o romperla (d20 + Fue) CD 25, lo que le convenga.
export const NET = { escapeDc: 20, burstDc: 25, atk: -2, ac: -2 };

export const SEARCH_MS = 6000;  // inspeccionar una casilla, con rango 0 de Buscar (dnd.workMs lo acorta)
export const SURVEY_R = 8;      // leer la zona: casillas alrededor en las que mira el agua y la fauna "cercana"
export const SURVEY_DC = 10;    // Supervivencia para sacar en claro qué vive en la zona
export const SEARCH_SPOT = 10;  // inspeccionar (e) busca a fondo (unos segundos): +10 a Percepción contra quien se oculta ahí o al lado
export const SURVEY_SPOT = 5;   // leer la zona (E) presta atención: +5 a Percepción (ver ocultos y oír) sobre la detección automática
export const HEAR_DC = 10;      // leer la zona (E): Percepción (escuchar) para oír lo que no ves; + Moverse sigilosamente si va en sigilo
// Abundancia (n/K de la ecología) → palabra que da leer la zona.
export const abundance = (f) => (f >= 0.66 ? 'abunda' : f >= 0.33 ? 'hay' : f >= 0.05 ? 'escasea' : 'casi no queda');
