// Guaridas de monstruos (épica #70, G1): lugares estampados en el mapa donde vive un grupo de monstruos con roles. Como las
// ermitas: generate.js las reparte (`placeLairs`, features.lairs = [{id, x, y, kind, tier, b}]: esquina del plano en metros,
// bioma macro `b` como carácter), chunk.js las estampa y map.js las carga. A diferencia de la ciudad y las ermitas, NO son
// zona protegida (inTown): se puede construir, desmontar y demoler adentro. Función pura: la misma guarida da siempre los
// mismos tiles.
//
// STRUCTURES: cómo se ve cada estructura. `site` = dónde puede ir (G1: 'land', tierra abierta; G2 suma 'peak_edge' para las
// cuevas); plano fijo: PLAN + LEGEND (carácter → id de tile; '' = el suelo del bioma, ' ' = transparente: queda el terreno)
// + MARKS (carácter → [tile, nombre del punto]: lairSpots).
// LAIRS: los tipos de guarida (la clave se guarda en la DB, tabla `lairs`: no renombrar; art = artículo para el log). tier = tanda (1: nivel 0–5, 2: 5–10,
// 3: 10–15, 4: 15–20; rules/lairs.js), biomes = códigos de bioma macro donde puede ir (letras de B en generate.js), roles =
// quién vive ahí: cada rol pone una criatura `kind` en cada punto `spot` del plano (`sentry`: centinela, no duerme en sus horas de
// descanso (puede dormirse en el puesto) y da la alarma; `leader`: el jefe, lleva la llave del cofre y al morir los demás pueden huir). Los demás duermen en las horas de
// descanso de su especie (`active` en CREATURES; regla `guarida` de systems.js).

const CAMP_PLAN = [
  '####################',
  '#..................#',
  '#..G.^....^...^.G..#',
  '#..................#',
  '#..H....F.......H..#',
  '#..................#',
  '#..G.....^......G..#',
  '#..................#',
  '#..^....JX.....^...#',
  '#..................#',
  '########c..c########',
];
// # empalizada (muro de madera)   . suelo del bioma   ^ saco de dormir tendido   F fogón (punto fogon: comida y relevo)   X cofre del jefe (punto cofre)
// c centinela   G guerrero   H hondero   J jefe (suelo del bioma con su punto)
const CAMP_LEGEND = { '#': 'V', '.': '', '^': '_' };
const CAMP_MARKS = { F: ['\u00af', 'fogon'], X: ['X', 'cofre'], c: ['', 'centinela'], G: ['', 'guerrero'], H: ['', 'hondero'], J: ['', 'jefe'] };

export const STRUCTURES = {
  campamento: { site: 'land', plan: CAMP_PLAN, legend: CAMP_LEGEND, marks: CAMP_MARKS },
};
for (const s of Object.values(STRUCTURES)) {
  s.w = s.plan[0].length;
  s.h = s.plan.length;
  s.spots = {};
  s.plan.forEach((row, y) => [...row].forEach((ch, x) => { if (s.marks[ch]) (s.spots[s.marks[ch][1]] ??= []).push([x, y]); }));
}

export const LAIRS = {
  // Tanda 1 (VD 1/4–1): banda de kobolds (Manual de Monstruos 3.5: banda 4–9 + jefe). Activos de noche (sensibilidad a la luz).
  kobold_campamento: {
    name: 'campamento kobold', art: 'el', tier: 1, biomes: 'FPTS', structure: 'campamento',
    roles: [
      { role: 'centinela', kind: 'kobold', spot: 'centinela', sentry: true },
      { role: 'guerrero', kind: 'kobold', spot: 'guerrero' },
      { role: 'hondero', kind: 'kobold_hondero', spot: 'hondero' },
      { role: 'jefe', kind: 'kobold_jefe', spot: 'jefe', leader: true },
    ],
  },
};

export const structureOf = (l) => STRUCTURES[LAIRS[l.kind]?.structure ?? 'campamento'];
export const inLairRect = (l, x, y) => { const s = structureOf(l); return x >= l.x && y >= l.y && x < l.x + s.w && y < l.y + s.h; };

// Tile de la guarida l en (x, y): id de tile, '' (el suelo del bioma) o null (fuera o transparente: queda el terreno).
export function lairTile(l, x, y) {
  if (!inLairRect(l, x, y)) return null;
  const s = structureOf(l), ch = s.plan[y - l.y][x - l.x];
  if (ch === ' ') return null;
  return s.marks[ch]?.[0] ?? s.legend[ch] ?? null;
}

// Los puntos `name` de la guarida l, en coordenadas del mundo.
export const lairSpots = (l, name) => (structureOf(l).spots[name] ?? []).map(([x, y]) => ({ x: l.x + x, y: l.y + y }));

// Los puestos de la guarida l: uno por punto de cada rol, con su clave estable (`slot`: rol + número; la tabla `lairs` guarda
// los muertos por esa clave).
export function lairSlots(l) {
  const out = [];
  for (const r of LAIRS[l.kind]?.roles ?? []) lairSpots(l, r.spot).forEach((p, i) => out.push({ ...r, slot: `${r.role}${i}`, x: p.x, y: p.y }));
  return out;
}
