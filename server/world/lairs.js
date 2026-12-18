// Guaridas de monstruos (épica #70, G1): lugares estampados en el mapa donde vive un grupo de monstruos con roles. Como las
// ermitas: generate.js las reparte (`placeLairs`, features.lairs = [{id, x, y, kind, tier, b}]: esquina del plano en metros,
// bioma macro `b` como carácter), chunk.js las estampa y map.js las carga. A diferencia de la ciudad y las ermitas, NO son
// zona protegida (inTown): se puede construir, desmontar y demoler adentro. Función pura: la misma guarida da siempre los
// mismos tiles.
//
// STRUCTURES: cómo se ve cada estructura. `site` = dónde puede ir ('land', tierra abierta; 'peak_edge', G2: en el borde de la
// roca de una montaña o un cerro, la boca hacia la tierra, lado `door` de la guarida: 0 N, 1 E, 2 S, 3 O); plano: fijo (`plan`)
// o procedural (`gen(l)`, G2: la cueva) + LEGEND (carácter → id de tile; '' = el suelo del bioma, sin entrada o ' ' =
// transparente: queda el terreno) + MARKS (carácter → [tile, nombre del punto]: lairSpots). El plano de cada guarida: planOf.
// LAIRS: los tipos de guarida (la clave se guarda en la DB, tabla `lairs`: no renombrar; art = artículo para el log). tier = tanda (1: nivel 0–5, 2: 5–10,
// 3: 10–15, 4: 15–20; rules/lairs.js), biomes = códigos de bioma macro donde puede ir (letras de B en generate.js), roles =
// quién vive ahí: cada rol pone una criatura `kind` en cada punto `spot` del plano (`sentry`: centinela, no duerme en sus horas de
// descanso (puede dormirse en el puesto) y da la alarma; `leader`: el jefe, lleva la llave del cofre y al morir los demás pueden huir). Los demás duermen en las horas de
// descanso de su especie (`active` en CREATURES; regla `guarida` de systems.js).

import { hash2 } from './noise.js';
import { reach, smooth, tunnel } from './shapes.js';
import { CAMP_W, CAMP_H, campPlan } from './camps.js';
import { VILLAGE_W, VILLAGE_H, villagePlan, LUMBER_W, LUMBER_H, lumberPlan } from './villages.js';
import { CRYPT_W, CRYPT_H, CRYPT_VARIANTS, cryptPlan } from './crypts.js';
import { STILT_W, STILT_H, STILT_VARIANTS, stiltPlan } from './stilts.js';
import { NEST_W, NEST_H, nestPlan } from './webs.js';

// Campamento: su receta orgánica (#105: forma propia por lugar; el cerco por `fort`, G3b3) en world/camps.js.
// # empalizada (muro de madera)   . suelo del bioma   ^ saco de dormir tendido   F fogón (punto fogon: comida y relevo)   X cofre del jefe (punto cofre)
// c centinela   G guerrero   H hondero (o arquero)   J jefe   B bestia (G3b1: lobos o huargo de los goblins; el kobold no la usa)
// ? trampa (#105: punto `trampa`, un foso oculto adentro, en un paso obligado: lo suma lairPits)
const CAMP_LEGEND = { '#': 'V', '.': '', '^': '_' };
const CAMP_MARKS = { F: ['\u00af', 'fogon'], X: ['X', 'cofre'], c: ['', 'centinela'], G: ['', 'guerrero'], H: ['', 'hondero'], J: ['', 'jefe'], B: ['', 'bestia'], '?': ['', 'trampa'] };

// Cueva (G2): galerías procedurales de CAVE × CAVE en la roca (cavePlan). # roca (transparente: queda la roca natural con
// sus vetas; chunk.js pone montaña donde el terreno no es roca: caveWall)   . suelo de cueva (oscuro)   ^ saco de dormir
// k d I vetas del plano (carbón, cobre, hierro: las pican los mineros y rebrotan solo aquí, lairVeins)   F fogón   X cofre
// c centinela   G guerrero   H hondero   M minero   J jefe (suelo de cueva con su punto)
export const CAVE = 24;
const CAVE_LEGEND = { '.': ',', '^': '_', k: 'k', d: 'd', I: 'I' };
const CAVE_MARKS = { F: ['\u00af', 'fogon'], X: ['X', 'cofre'], c: [',', 'centinela'], G: [',', 'guerrero'], H: [',', 'hondero'], M: [',', 'minero'], J: [',', 'jefe'], B: [',', 'bestia'], R: [',', 'bruto'] }; // G4a1: B bestias y R bruto (la mina orca)
export const CAVE_VEINS = new Set(['k', 'd', 'I']);

// Aldea y campamento maderero (G4a1, #86): planos y leyenda de los caracteres en world/villages.js. `res` = los recursos del
// plano que trabajan los de `miner` (vetas o árboles; lairVeinSpots) y que rebrotan solo en la guarida (lairVeins).
const VILLAGE_LEGEND = { '.': '', P: 'V', W: 'M', m: 'M', D: 'O', s: 'S', '^': '_', b: 'R', h: 'h', f: '\u00af' };
const VILLAGE_MARKS = { // #105: ? trampa (en el paso del cerco del jefe)
  '?': ['', 'trampa'], F: ['\u00af', 'fogon'], X: ['X', 'cofre'], c: ['', 'centinela'], G: ['', 'guerrero'], g: ['S', 'guerrero'], H: ['', 'hondero'],
  R: ['', 'bruto'], j: ['S', 'jefe'], B: ['', 'bestia'], L: ['M', 'luz'],
};
// #90: la aldea de la tanda 1 (kobolds y goblins): el mismo plano sin lámparas, de troncos y madera (sin piedra ni hierro). Casas
// de muro de troncos con piso de tierra; el cerco por `fort`: 1 troncos (P), 2–3 muro de madera (W, también el cerco del jefe).
const RUSTIC_LEGEND = { ...VILLAGE_LEGEND, m: '\u00b0', s: '', P: '\u00b0', W: 'V' };
const RUSTIC_MARKS = { ...VILLAGE_MARKS, g: ['', 'guerrero'], j: ['', 'jefe'] };
delete RUSTIC_MARKS.L;
const LUMBER_LEGEND = { '.': '', P: 'V', '^': '_', C: 'B', A: 'A', t: 't', '\u00f1': '\u00f1', '\u00f2': '\u00f2', '\u00f3': '\u00f3' }; // #105: tejo, fresno y madera oscura
const LUMBER_MARKS = { F: ['\u00af', 'fogon'], X: ['X', 'cofre'], c: ['', 'centinela'], G: ['', 'guerrero'], H: ['', 'hondero'], J: ['', 'jefe'], B: ['', 'bestia'], M: ['', 'minero'] };

// Cripta (G4b1, #87): planos y leyenda en world/crypts.js. Las tumbas con punto (E, Z) son tumbas: el muerto sale a su lado.
const CRYPT_LEGEND = { '.': '', ',': ',', '#': '\u00f8', C: '\u00ac', '!': '!', t: '\u00c1', A: '\u00dc' };
const CRYPT_MARKS = {
  X: ['X', 'cofre'], J: [',', 'jefe'], c: [',', 'centinela'], k: ['', 'centinela'], H: [',', 'hondero'], R: [',', 'bruto'], r: ['', 'bruto'],
  E: ['\u00c1', 'tumba_esqueleto'], Z: ['\u00c1', 'tumba_zombi'],
};
// Aldea palafítica (G4d2, #102): planos y leyenda en world/stilts.js. 205 = pasarela de madera (sobre el agua, también el piso
// de las chozas); `g` y `B` son puntos en el agua (los que nadan aparecen ahí: lairSystem).
const STILT_LEGEND = { '.': '', z: 'z', '=': '\u00cd', '#': 'V', D: 'O' };
const STILT_MARKS = {
  X: ['X', 'cofre'], K: ['}', 'barril'], F: ['\u00af', 'fogon'], J: ['\u00cd', 'jefe'], G: ['\u00cd', 'guerrero'], g: ['z', 'guerrero'],
  H: ['\u00cd', 'hondero'], h: ['', 'hondero'], B: ['z', 'bestia'], c: ['', 'centinela'],
};

// Madriguera del ettercap (G4c #109): plano orgánico en world/webs.js (blob de world/shapes.js). Los capullos (X D Q) son el tile
// 230 (contenedor sellado); el centinela va sobre un roble (la araña vigía en la copa); `w` telaraña visible (punto `tela`) y `o`
// oculta (punto `tela_oculta`): lairWeave las rehace mientras viva el ettercap. K = el saco de huevos (criatura inmóvil).
const NEST_LEGEND = { '.': '', T: 't' };
const NEST_MARKS = {
  c: ['t', 'centinela'], J: ['', 'jefe'], X: ['\u00e6', 'cofre'], K: ['', 'huevos'], D: ['\u00e6', 'despensa'], Q: ['\u00e6', 'capullo'],
  B: ['', 'bestia'], w: ['\u00ce', 'tela'], o: ['', 'tela_oculta'],
};

export const STRUCTURES = {
  campamento: { site: 'land', w: CAMP_W, h: CAMP_H, gen: campPlan, legend: CAMP_LEGEND, marks: CAMP_MARKS }, // G3b3: el cerco por `fort`; #105: forma orgánica
  cueva: { site: 'peak_edge', w: CAVE, h: CAVE, gen: cavePlan, legend: CAVE_LEGEND, marks: CAVE_MARKS, res: CAVE_VEINS },
  aldea: { site: 'land', w: VILLAGE_W, h: VILLAGE_H, gen: villagePlan, legend: VILLAGE_LEGEND, marks: VILLAGE_MARKS, forts: true },
  aldea_rustica: { site: 'land', w: VILLAGE_W, h: VILLAGE_H, gen: (l) => villagePlan(l, true), legend: RUSTIC_LEGEND, marks: RUSTIC_MARKS, forts: true }, // #90
  maderero: { site: 'land', w: LUMBER_W, h: LUMBER_H, gen: lumberPlan, legend: LUMBER_LEGEND, marks: LUMBER_MARKS, res: new Set(['A', 't', '\u00f1', '\u00f2', '\u00f3']), forts: true },
  // G4b1: `variants` = la variante va en `fort` pero la elige placeLairs al azar por el lugar (no por la distancia); /fort 0–2.
  cripta: { site: 'land', w: CRYPT_W, h: CRYPT_H, gen: cryptPlan, legend: CRYPT_LEGEND, marks: CRYPT_MARKS, forts: true, variants: CRYPT_VARIANTS },
  palafito: { site: 'land', w: STILT_W, h: STILT_H, gen: stiltPlan, legend: STILT_LEGEND, marks: STILT_MARKS, forts: true, variants: STILT_VARIANTS }, // G4d2
  madriguera: { site: 'land', w: NEST_W, h: NEST_H, gen: nestPlan, legend: NEST_LEGEND, marks: NEST_MARKS }, // G4c (#109)
};
const spotsOf = (plan, marks) => {
  const spots = {};
  plan.forEach((row, y) => [...row].forEach((ch, x) => { if (marks[ch]) (spots[marks[ch][1]] ??= []).push([x, y]); }));
  return spots;
};
for (const s of Object.values(STRUCTURES)) {
  if (s.gen) continue;
  s.w = s.plan[0].length;
  s.h = s.plan.length;
  s.spots = spotsOf(s.plan, s.marks);
}

export const LAIRS = {
  // Tanda 1 (VD 1/4–1): banda de kobolds (Manual de Monstruos 3.5: banda 4–9 + jefe). Activos de noche (sensibilidad a la luz).
  kobold_campamento: {
    name: 'campamento kobold', art: 'el', tier: 1, biomes: 'FPTS', structure: 'campamento', pits: 3, // G3a: fosos ocultos frente a la entrada (lairPits)
    roles: [
      { role: 'centinela', kind: 'kobold', spot: 'centinela', sentry: true },
      { role: 'guerrero', kind: 'kobold', spot: 'guerrero' },
      { role: 'hondero', kind: 'kobold_hondero', spot: 'hondero' },
      { role: 'jefe', kind: 'kobold_jefe', spot: 'jefe', leader: true },
    ],
  },
  // Tanda 1, G3b1 (#80): campamento goblin (Manual de Monstruos 3.5: banda 4–9, con lobos o huargos). Despiertos de día. Las
  // bestias de la entrada: `pick` = opciones [especie, cuántas]; cada guarida elige una (lairSlots, por su lugar).
  goblin_campamento: {
    name: 'campamento goblin', art: 'el', tier: 1, biomes: 'FPT', structure: 'campamento', pits: 3,
    roles: [
      { role: 'centinela', kind: 'goblin', spot: 'centinela', sentry: true },
      { role: 'guerrero', kind: 'goblin', spot: 'guerrero' },
      { role: 'arquero', kind: 'goblin_arquero', spot: 'hondero' },
      { role: 'bestia', spot: 'bestia', sentry: true, pick: [['lobo', 2], ['huargo', 1]] },
      { role: 'jefe', kind: 'goblin_jefe', spot: 'jefe', leader: true },
    ],
  },
  // Tanda 1, G2: mina kobold en una cueva (montaña o cerro). Los mineros pican las vetas del plano (rebrotan solo aquí).
  kobold_mina: {
    name: 'mina kobold', art: 'la', tier: 1, biomes: 'MNFPTS', structure: 'cueva', pits: 3,
    roles: [
      { role: 'centinela', kind: 'kobold', spot: 'centinela', sentry: true },
      { role: 'guerrero', kind: 'kobold', spot: 'guerrero' },
      { role: 'hondero', kind: 'kobold_hondero', spot: 'hondero' },
      { role: 'minero', kind: 'kobold_minero', spot: 'minero' },
      { role: 'jefe', kind: 'kobold_jefe', spot: 'jefe', leader: true },
    ],
  },
  // Tanda 1, #90: aldeas (estructura `aldea_rustica`: troncos y madera, sin lámparas) y campamentos madereros de kobolds y
  // goblins, con los roles de sus campamentos (los goblins con sus lobos o huargo; ningún bruto). Los leñadores talan los árboles
  // del plano, que rebrotan solo aquí.
  kobold_aldea: {
    name: 'aldea kobold', art: 'la', tier: 1, biomes: 'FPTS', structure: 'aldea_rustica', pits: 3,
    roles: [
      { role: 'centinela', kind: 'kobold', spot: 'centinela', sentry: true },
      { role: 'guerrero', kind: 'kobold', spot: 'guerrero' },
      { role: 'hondero', kind: 'kobold_hondero', spot: 'hondero' },
      { role: 'jefe', kind: 'kobold_jefe', spot: 'jefe', leader: true },
    ],
  },
  goblin_aldea: {
    name: 'aldea goblin', art: 'la', tier: 1, biomes: 'FPT', structure: 'aldea_rustica', pits: 3,
    roles: [
      { role: 'centinela', kind: 'goblin', spot: 'centinela', sentry: true },
      { role: 'guerrero', kind: 'goblin', spot: 'guerrero' },
      { role: 'arquero', kind: 'goblin_arquero', spot: 'hondero' },
      { role: 'bestia', spot: 'bestia', sentry: true, pick: [['lobo', 2], ['huargo', 1]] },
      { role: 'jefe', kind: 'goblin_jefe', spot: 'jefe', leader: true },
    ],
  },
  kobold_maderero: {
    name: 'campamento maderero kobold', art: 'el', tier: 1, biomes: 'FT', structure: 'maderero', pits: 3,
    roles: [
      { role: 'centinela', kind: 'kobold', spot: 'centinela', sentry: true },
      { role: 'guerrero', kind: 'kobold', spot: 'guerrero' },
      { role: 'hondero', kind: 'kobold_hondero', spot: 'hondero' },
      { role: 'lenador', kind: 'kobold_lenador', spot: 'minero' },
      { role: 'jefe', kind: 'kobold_jefe', spot: 'jefe', leader: true },
    ],
  },
  goblin_maderero: {
    name: 'campamento maderero goblin', art: 'el', tier: 1, biomes: 'FT', structure: 'maderero', pits: 3,
    roles: [
      { role: 'centinela', kind: 'goblin', spot: 'centinela', sentry: true },
      { role: 'guerrero', kind: 'goblin', spot: 'guerrero' },
      { role: 'arquero', kind: 'goblin_arquero', spot: 'hondero' },
      { role: 'lenador', kind: 'goblin_lenador', spot: 'minero' },
      { role: 'bestia', spot: 'bestia', sentry: true, pick: [['lobo', 2], ['huargo', 1]] },
      { role: 'jefe', kind: 'goblin_jefe', spot: 'jefe', leader: true },
    ],
  },
  // ---------- Tanda 2 (G4a1, #86): aldeas, mina orca y campamentos madereros ----------
  // Gnolls con hienas (Manual de Monstruos 3.5: banda con 5–8 hienas). Aldea en pradera y sabana.
  gnoll_aldea: {
    name: 'aldea gnoll', art: 'la', tier: 2, biomes: 'PS', structure: 'aldea', pits: 4,
    roles: [
      { role: 'centinela', kind: 'gnoll', spot: 'centinela', sentry: true },
      { role: 'guerrero', kind: 'gnoll', spot: 'guerrero' },
      { role: 'arquero', kind: 'gnoll_arquero', spot: 'hondero' },
      { role: 'bestia', spot: 'bestia', sentry: true, pick: [['hiena', 2], ['hiena', 1]] },
      { role: 'jefe', kind: 'gnoll_jefe', spot: 'jefe', leader: true },
    ],
  },
  // Orcos con su ogro (el bruto) y lobos (de la casa). Aldea en taiga, paso y tundra.
  orco_aldea: {
    name: 'aldea orca', art: 'la', tier: 2, biomes: 'TXU', structure: 'aldea', pits: 4,
    roles: [
      { role: 'centinela', kind: 'orco', spot: 'centinela', sentry: true },
      { role: 'guerrero', kind: 'orco', spot: 'guerrero' },
      { role: 'jabalinero', kind: 'orco_jabalinero', spot: 'hondero' },
      { role: 'bruto', kind: 'ogro', spot: 'bruto' },
      { role: 'bestia', spot: 'bestia', sentry: true, pick: [['lobo', 2]] },
      { role: 'jefe', kind: 'orco_jefe', spot: 'jefe', leader: true },
    ],
  },
  // Osgos (pícaros: sus roles de combate en G4a2, #94). Aldea en el bosque, sin bestias.
  osgo_aldea: {
    name: 'aldea osga', art: 'la', tier: 2, biomes: 'F', structure: 'aldea', pits: 4,
    roles: [
      { role: 'centinela', kind: 'osgo', spot: 'centinela', sentry: true },
      { role: 'guerrero', kind: 'osgo', spot: 'guerrero' },
      { role: 'osgo', kind: 'osgo', spot: 'hondero' },
      { role: 'jefe', kind: 'osgo_jefe', spot: 'jefe', leader: true },
    ],
  },
  // Mina orca en una cueva (montaña, cerros, paso, taiga y tundra): mineros, el ogro y lobos en la boca.
  orco_mina: {
    name: 'mina orca', art: 'la', tier: 2, biomes: 'MNXTU', structure: 'cueva', pits: 4,
    roles: [
      { role: 'centinela', kind: 'orco', spot: 'centinela', sentry: true },
      { role: 'guerrero', kind: 'orco', spot: 'guerrero' },
      { role: 'jabalinero', kind: 'orco_jabalinero', spot: 'hondero' },
      { role: 'minero', kind: 'orco_minero', spot: 'minero' },
      { role: 'bruto', kind: 'ogro', spot: 'bruto' },
      { role: 'bestia', spot: 'bestia', sentry: true, pick: [['lobo', 2]] },
      { role: 'jefe', kind: 'orco_jefe', spot: 'jefe', leader: true },
    ],
  },
  // Campamentos madereros (pedido del usuario): los leñadores talan los árboles del plano, que rebrotan solo aquí.
  orco_maderero: {
    name: 'campamento maderero orco', art: 'el', tier: 2, biomes: 'TF', structure: 'maderero', pits: 4,
    roles: [
      { role: 'centinela', kind: 'orco', spot: 'centinela', sentry: true },
      { role: 'guerrero', kind: 'orco', spot: 'guerrero' },
      { role: 'jabalinero', kind: 'orco_jabalinero', spot: 'hondero' },
      { role: 'lenador', kind: 'orco_lenador', spot: 'minero' },
      { role: 'bestia', spot: 'bestia', sentry: true, pick: [['lobo', 2]] },
      { role: 'jefe', kind: 'orco_jefe', spot: 'jefe', leader: true },
    ],
  },
  osgo_maderero: {
    name: 'campamento maderero osgo', art: 'el', tier: 2, biomes: 'F', structure: 'maderero', pits: 4,
    roles: [
      { role: 'centinela', kind: 'osgo', spot: 'centinela', sentry: true },
      { role: 'guerrero', kind: 'osgo', spot: 'guerrero' },
      { role: 'osgo', kind: 'osgo', spot: 'hondero' },
      { role: 'lenador', kind: 'osgo_lenador', spot: 'minero' },
      { role: 'jefe', kind: 'osgo_jefe', spot: 'jefe', leader: true },
    ],
  },
  // ---------- G4b1 (#87): cripta de no muertos (desierto, pantano y pradera) ----------
  // Esqueletos y zombis (rasgo `no_muerto`: no duermen, no comen, no huyen) salen de sus tumbas; el necrófago manda y junta lo
  // de los muertos. `leash`: correa corta (no se alejan de la cripta). `pantry: false`: sin despensa (no comen). `rise`: mientras
  // viva el jefe, los caídos se levantan cada noche (lairSystem → lairRise).
  cripta: {
    name: 'cripta', art: 'la', tier: 2, biomes: 'DWP', structure: 'cripta', pits: 4, leash: 6, pantry: false, rise: true,
    roles: [
      { role: 'centinela', kind: 'esqueleto', spot: 'centinela', sentry: true },
      { role: 'esqueleto', kind: 'esqueleto', spot: 'tumba_esqueleto' },
      { role: 'zombi', kind: 'zombi', spot: 'tumba_zombi' },
      { role: 'arquero', kind: 'esqueleto_arquero', spot: 'hondero' },
      { role: 'bruto', kind: 'zombi_ogro', spot: 'bruto' },
      { role: 'jefe', kind: 'necrofago', spot: 'jefe', leader: true },
    ],
  },
  // ---------- G4d2 (#102): aldea palafítica de hombres lagarto (pantano) ----------
  // Se esconden en el agua (rasgo `sumergirse`) y tiran al agua al que pisa las pasarelas (`al_agua`); los cazadores y el chamán
  // llevan el arma envenenada (`venom: true`: el veneno del anillo, poisonOfTier) y la aldea guarda un barril de veneno (lairStock).
  lagarto_aldea: {
    name: 'aldea de hombres lagarto', art: 'la', tier: 2, biomes: 'W', structure: 'palafito', pits: 3,
    roles: [
      { role: 'centinela', kind: 'hombre_lagarto', spot: 'centinela', sentry: true },
      { role: 'guerrero', kind: 'hombre_lagarto', spot: 'guerrero' },
      { role: 'cazador', kind: 'hombre_lagarto_cazador', spot: 'hondero', venom: true },
      { role: 'bestia', spot: 'bestia', sentry: true, kind: 'cocodrilo', n: 1 },
      { role: 'bestia_jefe', spot: 'bestia', from: 1, sentry: true, kind: 'cocodrilo_gigante' }, // G4d3: el del chamán
      { role: 'jefe', kind: 'chaman_lagarto', spot: 'jefe', leader: true, venom: true },
    ],
  },
  // ---------- G4c (#109): la madriguera del ettercap (bosque templado; 3.5: el ettercap con 2–4 arañas Medianas) ----------
  // Arañas vigías en los árboles de la entrada, arañas adentro (tejedoras o una cazadora grande), los sacos de huevos y el ettercap
  // al fondo. `pitKind`: los fosos de la entrada son telarañas ocultas. `weave`: mientras viva el jefe, la tela se rehace cada día
  // (lairWeave). `hatch` en un rol: mientras quede un saco (`huevos`), sus muertos eclosionan (lairHatch). `treasure: false`: sin
  // el tesoro de la tanda (LAIR_LOOT): lo de sus víctimas (capullos) y su gran capullo (LAIR_STASH.ettercap).
  ettercap_nido: {
    name: 'madriguera del ettercap', art: 'la', tier: 2, biomes: 'F', structure: 'madriguera', pits: 3, pitKind: 'telarana', weave: true, treasure: false,
    roles: [
      { role: 'centinela', kind: 'arana', spot: 'centinela', sentry: true, hatch: true },
      { role: 'bestia', spot: 'bestia', pick: [['arana', 2], ['arana_grande', 1]], hatch: true },
      { role: 'huevos', kind: 'saco_de_huevos', spot: 'huevos' },
      { role: 'jefe', kind: 'ettercap', spot: 'jefe', leader: true },
    ],
  },
};

export const structureOf = (l) => STRUCTURES[LAIRS[l.kind]?.structure ?? 'campamento'];
export const inLairRect = (l, x, y) => { const s = structureOf(l); return x >= l.x && y >= l.y && x < l.x + s.w && y < l.y + s.h; };

// El plano de la guarida l: {plan, spots}. Fijo, el de su estructura; procedural, calculado una vez por lugar (la misma guarida
// da siempre la misma cueva; repoblarse no cambia de estructura).
const plans = new Map();
export function planOf(l) {
  const s = structureOf(l);
  if (!s.gen) return s;
  const k = `${LAIRS[l.kind]?.structure},${l.x},${l.y},${l.door ?? 2},${l.fort ?? 1},${l.b}`; // G3b3: cambia con `fort`; G4a1: el maderero, con el bioma
  let p = plans.get(k);
  if (!p) {
    const plan = s.gen(l);
    plans.set(k, p = { plan, spots: spotsOf(plan, s.marks) });
  }
  return p;
}

// Tile de la guarida l en (x, y): id de tile, '' (el suelo del bioma) o null (fuera o transparente: queda el terreno).
export function lairTile(l, x, y) {
  if (!inLairRect(l, x, y)) return null;
  const s = structureOf(l), ch = planOf(l).plan[y - l.y][x - l.x];
  if (ch === ' ') return null;
  return s.marks[ch]?.[0] ?? s.legend[ch] ?? null;
}
// Roca de una cueva (G2): chunk.js deja el terreno si ya es roca y si no pone montaña.
export const caveWall = (l, x, y) => !!structureOf(l).gen && inLairRect(l, x, y) && planOf(l).plan[y - l.y][x - l.x] === '#';
// Los recursos del plano de la guarida l (G2: las vetas que pican los mineros; G4a1: también los árboles que talan los
// leñadores; `res` de su estructura) y que rebrotan solo ahí: [{x, y, id}] (id = el tile del recurso entero).
export function lairVeinSpots(l) {
  const out = [], res = structureOf(l).res;
  if (!res) return out;
  planOf(l).plan.forEach((row, y) => [...row].forEach((ch, x) => { if (res.has(ch)) out.push({ x: l.x + x, y: l.y + y, id: structureOf(l).legend[ch] }); }));
  return out;
}

// Los puntos `name` de la guarida l, en coordenadas del mundo.
// G3a (#73): los fosos de la guarida l ({x, y, kind}): `pits` de su tipo en LAIRS (3 o 4, mezclados foso y foso con estacas) en la
// franja de 2 a 6 casillas afuera de su entrada (los puntos `centinela`, hacia el lado de la boca `door`). Pura, con hash2.
// #105: los puntos `trampa` del plano (fosos adentro, en los pasos obligados: el embudo, el paso del cerco interior) cuentan en
// el total: afuera van los que faltan (al menos uno). lairTraps (game/lairs.js) no arma los que caen en algo que no se pisa.
export function lairPits(l) {
  const n = LAIRS[l.kind]?.pits ?? 0, guards = lairSpots(l, 'centinela');
  if (!n || !guards.length) return [];
  const s = structureOf(l), door = l.door ?? 2, out = [], seen = new Set(), inner = lairSpots(l, 'trampa');
  const cx = Math.round(guards.reduce((t, p) => t + p.x, 0) / guards.length), cy = Math.round(guards.reduce((t, p) => t + p.y, 0) / guards.length);
  const total = Math.max(1, n + (hash2(l.x, l.y, 7400) < 0.5 ? 1 : 0) - inner.length);
  for (let i = 0; i < total * 4 && out.length < total; i++) {
    const d = 2 + Math.floor(hash2(l.x + i, l.y, 7410) * 5), side = Math.floor(hash2(l.x, l.y + i, 7420) * 5) - 2;
    const x = door === 1 ? l.x + s.w - 1 + d : door === 3 ? l.x - d : cx + side;
    const y = door === 0 ? l.y - d : door === 2 ? l.y + s.h - 1 + d : cy + side;
    if (seen.has(`${x},${y}`)) continue;
    seen.add(`${x},${y}`);
    out.push({ x, y, kind: LAIRS[l.kind].pitKind ?? (hash2(x, y, 7430) < 0.5 ? 'foso_estacas' : 'foso') }); // G4c (#109): o telarañas
  }
  // #105: los de adentro del plano (punto `trampa`).
  for (const p of inner) out.push({ ...p, kind: LAIRS[l.kind].pitKind ?? (hash2(p.x, p.y, 7430) < 0.5 ? 'foso_estacas' : 'foso') });
  // G4c (#109): y las telarañas ocultas del plano (punto `tela_oculta`: el canal de la madriguera).
  for (const p of lairSpots(l, 'tela_oculta')) out.push({ ...p, kind: LAIRS[l.kind].pitKind ?? 'telarana' });
  return out;
}
export const lairSpots = (l, name) => (planOf(l).spots[name] ?? []).map(([x, y]) => ({ x: l.x + x, y: l.y + y }));
// G4c (#109): dónde guarda la guarida l: la comida (`food`) en los capullos de la despensa (puntos `despensa`) si los tiene; lo
// demás, y la comida de las que no tienen despensa, en el cofre del jefe (punto `cofre`). [{x, y}]
export const stores = (l, food) => (food && lairSpots(l, 'despensa').length ? lairSpots(l, 'despensa') : lairSpots(l, 'cofre'));
// El de `stores(l, food)` más cercano a (x, y), o undefined.
export const storeSpot = (l, x, y, food) => stores(l, food).sort((a, b) => Math.max(Math.abs(a.x - x), Math.abs(a.y - y)) - Math.max(Math.abs(b.x - x), Math.abs(b.y - y)))[0];
// Todos los puntos donde guarda (cofre y despensa): los montones de al lado son lo que no entró, no se juntan.
export const storeSpots = (l) => [...lairSpots(l, 'cofre'), ...lairSpots(l, 'despensa')];

// Los puestos de la guarida l: uno por punto de cada rol, con su clave estable (`slot`: rol + número; la tabla `lairs` guarda
// los muertos por esa clave).
// Un rol con `pick` (G3b1: lobos o huargo) elige una opción [especie, cuántas] por el lugar de la guarida: siempre la misma.
export function lairSlots(l) {
  const out = [];
  for (const r of LAIRS[l.kind]?.roles ?? []) {
    const [kind, n] = r.pick ? r.pick[Math.floor(hash2(l.x, l.y, 7500) * r.pick.length)] : [r.kind, r.n ?? Infinity];
    const from = r.from ?? 0; // G4d3: dos roles en el mismo punto (`from` = desde qué punto, `n` = cuántos)
    lairSpots(l, r.spot).slice(from, from + n).forEach((p, i) => out.push({ ...r, kind, slot: `${r.role}${i}`, x: p.x, y: p.y }));
  }
  return out;
}

// Cueva procedural (G2): función pura de (l.x, l.y) y la boca (l.door). Se arma con la boca al sur y se rota. Salas (círculos
// de borde irregular) unidas por túneles de 2 m a la boca, dos pasadas de autómata celular y solo lo conectado a la boca
// (#105: tunnel, smooth y reach de world/shapes.js, con el mismo resultado que antes: las cuevas guardadas no cambian).
// Puntos: centinelas en la boca, fogón en la sala grande, jefe y cofre en lo más hondo (BFS), el resto repartido; vetas del
// plano en paredes que dan a la galería, con un minero al lado de cada una de las dos primeras.
function cavePlan(l) {
  const N = CAVE, D = N >> 1;
  let n = 0;
  const rnd = () => hash2(l.x * 31 + n, l.y * 17 + n++, 7300);
  let g = Array.from({ length: N }, () => new Array(N).fill(false)); // true = galería
  const inside = (x, y) => x >= 1 && y >= 1 && x < N - 1 && y < N - 1;
  const dig = (x, y) => { if (inside(x, y)) g[y][x] = true; };
  // La boca: un túnel de 2 m desde el borde sur.
  const mouth = { x: D - 1, y: N - 5 };
  for (let y = N - 5; y < N; y++) { g[y][D - 1] = true; g[y][D] = true; }
  const rooms = [{ x: D - 1 + Math.floor(rnd() * 5) - 2, y: D - 1 + Math.floor(rnd() * 3) - 1, r: 4 }]; // la sala grande (fogón)
  const more = 2 + (rnd() < 0.5 ? 1 : 0);
  for (let i = 0; i < more; i++) rooms.push({ x: 5 + Math.floor(rnd() * (N - 10)), y: 4 + Math.floor(rnd() * (N - 13)), r: 3 + (rnd() < 0.5 ? 1 : 0) });
  for (const r of rooms) {
    for (let y = r.y - r.r - 1; y <= r.y + r.r + 1; y++) {
      for (let x = r.x - r.r - 1; x <= r.x + r.r + 1; x++) if ((x - r.x) ** 2 + (y - r.y) ** 2 <= r.r * r.r + rnd() * 3) dig(x, y);
    }
  }
  tunnel(dig, mouth, rooms[0]);
  for (let i = 1; i < rooms.length; i++) tunnel(dig, rooms[i - 1], rooms[i]);
  // Autómata celular (shapes.js): la roca rodeada de galería se cae, la galería suelta se cierra (la boca queda).
  g = smooth(g, 2, (x, y) => y >= N - 5);
  // Solo lo conectado a la boca; distancia (BFS, 4 vecinos) desde ella.
  const dist = reach(N, N, (x, y) => g[y][x], [[D - 1, N - 1], [D, N - 1]]);
  const out = g.map((row, y) => row.map((f, x) => (f && dist[y][x] >= 0 ? '.' : '#')));
  const floor = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (out[y][x] === '.') floor.push({ x, y, d: dist[y][x], h: hash2(l.x + x, l.y + y, 7310) });
  const around = (x, y) => { let f = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && out[y + dy]?.[x + dx] && out[y + dy][x + dx] !== '#') f++; return f; };
  const taken = [];
  const near = (p, r) => taken.some((t) => Math.max(Math.abs(t.x - p.x), Math.abs(t.y - p.y)) <= r);
  const put = (p, ch) => { out[p.y][p.x] = ch; taken.push(p); };
  // Boca: los centinelas, en la primera fila de adentro.
  put({ x: D - 1, y: N - 2 }, 'c');
  put({ x: D, y: N - 2 }, 'c');
  // Lo más hondo: el cofre, y el jefe al lado (más cerca de la boca).
  const deep = [...floor].sort((a, b) => b.d - a.d || a.h - b.h)[0];
  put(deep, 'X');
  const boss = floor.filter((p) => Math.max(Math.abs(p.x - deep.x), Math.abs(p.y - deep.y)) === 1 && p.d < deep.d).sort((a, b) => b.d - a.d)[0];
  if (boss) put(boss, 'J');
  // El fogón en el centro de la sala grande (si es galería), lejos de la boca.
  const hall = floor.filter((p) => !near(p, 2) && p.d >= 4 && around(p.x, p.y) === 8).sort((a, b) => Math.hypot(a.x - rooms[0].x, a.y - rooms[0].y) - Math.hypot(b.x - rooms[0].x, b.y - rooms[0].y))[0];
  if (hall) put(hall, 'F');
  // Vetas del plano: paredes con galería al lado (4 vecinos), separadas; carbón, cobre o hierro.
  const veins = [];
  for (let y = 1; y < N - 1; y++) {
    for (let x = 1; x < N - 1; x++) {
      if (out[y][x] !== '#') continue;
      const by = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: x + dx, y: y + dy })).find((p) => out[p.y][p.x] === '.' && dist[p.y][p.x] >= 3);
      if (by) veins.push({ x, y, by, h: hash2(l.x + x, l.y + y, 7320) });
    }
  }
  veins.sort((a, b) => a.h - b.h);
  const placed = [];
  for (const v of veins) {
    if (placed.length >= 8) break;
    if (placed.some((p) => Math.max(Math.abs(p.x - v.x), Math.abs(p.y - v.y)) <= 2)) continue;
    const t = hash2(l.x + v.x, l.y + v.y, 7330);
    out[v.y][v.x] = t < 0.45 ? 'k' : t < 0.8 ? 'd' : 'I';
    placed.push(v);
  }
  for (const v of placed) if (taken.filter((t) => out[t.y][t.x] === 'M').length < 2 && out[v.by.y][v.by.x] === '.' && !near(v.by, 0)) put(v.by, 'M');
  // El resto, en lo abierto y separados: guerreros, honderos, sacos de dormir.
  const open = floor.filter((p) => p.d >= 4).sort((a, b) => a.h - b.h);
  const spread = (ch, count) => {
    for (const p of open) {
      if (!count) return;
      if (out[p.y][p.x] !== '.' || near(p, 1) || around(p.x, p.y) < 5) continue;
      put(p, ch);
      count--;
    }
  };
  spread('G', 4);
  spread('H', 2);
  spread('^', 4);
  // G4a1: el bruto (ogro de la mina orca) en lo abierto, y las bestias (lobos) en la boca, detrás de los centinelas. Después de
  // todo lo anterior: las cuevas de antes no cambian sus puntos (las marcas nuevas quedan en suelo de cueva, el mismo tile).
  spread('R', 1);
  for (const p of [{ x: D - 1, y: N - 4 }, { x: D, y: N - 4 }]) if (out[p.y][p.x] === '.') put(p, 'B');
  // Rotar para que la boca dé al lado `door` (la base tiene la boca al sur, 2): cada giro horario lleva el sur al oeste.
  let grid = out;
  for (let k = ((l.door ?? 2) + 2) % 4; k > 0; k--) grid = grid.map((row, y) => row.map((_, x) => grid[N - 1 - x][y]));
  return grid.map((row) => row.join(''));
}
