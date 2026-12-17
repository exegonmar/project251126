// Vendedores de la ciudad (hoja de ruta de la ciudad, fase 3). Datos puros: los usa game.js (restock, trade, buy).
// Un vendedor (criatura con `npc` en rules/creatures.js, misma clave que su puesto en world/town.js) vende lo que hay en
// SU cofre (punto `cofre_<vendedor>` del plano), no de la nada: cada día de juego la ciudad repone ese cofre hasta `perDay`
// de cada artículo (no más). Lo que otro deje en el cofre también se vende, si tiene precio. Desde la fase 5 también compran,
// con su propia bolsa finita (más abajo): las monedas siguen naciendo solo al acuñar (y de las bolsas iniciales). Robar del cofre es un crimen (fase 4).
//
// Mercancía (decisión del usuario): herramientas de iniciación y lo más básico; nada de acero, espadas, cotas ni materiales.
import { priceOf, ITEMS, matches, LIQUIDS } from './items.js';
import { RECIPES } from './recipes.js';

export const MARKUP = 2;   // precio = el de D&D (priceOf) × 2: el jugador que fabrica lo mismo vende más barato (las herramientas, a costo: isTool)
export const PER_DAY = 2;  // por artículo y día de juego
export const FOOD_DAY = 10; // comida de la taberna por día
// Vida de los NPC, fase 4: el cazador sale cuando la taberna tiene menos de HUNT_WANT platos y carne (cruda o asada) y vende lo
// que trae en este orden (cada uno lo que le compra: carne y pescado, pieles, plumas, y el buhonero el resto, como los huesos).
export const HUNT_WANT = FOOD_DAY;
export const HUNT_SELL = ['tabernero', 'curtidor', 'carpintero', 'buhonero'];


// Fase 5 (los NPC compran, decisión del usuario): cada vendedor arranca con PURSE_PC en monedas EN SU COFRE (no se repone: solo
// crece con lo que le compran los jugadores; lo que paga sale de ahí). Compra a BUY_RATE del precio de D&D lo de su oficio
// (`BUYS`: el oficio de la receta que fabrica el objeto) y lo que él mismo vende; lo guarda en su cofre y lo revende a × MARKUP.
export const PURSE_PC = 5000; // 50 po
export const BUY_RATE = 0.5;

// Vida de los NPC (decisión del usuario): el ayuntamiento les paga un SUELDO SEMANAL (WEEK_MS) a la gente de la ciudad, para la
// comida: SALARY_RATE (ajustable) de lo más que pueden gastar en una semana (MEALS_WEEK platos del más caro de la taberna).
// Excepción decidida por el usuario a "las monedas solo nacen al acuñar": el sueldo las crea. Lo cobran los vendedores en su
// cofre (no el tabernero, que come de lo suyo) y, por cada guardia, el cofre del garito (que paga su comida).
export const SALARY_RATE = 0.8;
export const MEALS_WEEK = 14; // 2 comidas por día de juego (hungerMin de los NPC) × 7
export const salary = () => Math.round(SALARY_RATE * MEALS_WEEK * Math.max(...SHOPS.tabernero.filter((b) => !ITEMS[b].holds).map(salePrice).filter(Boolean))); // los platos, no los odres
const BUYS = { herrero: ['herrero'], carpintero: ['carpintero', 'flechero'], curtidor: ['curtidor'], tabernero: [], buhonero: [], alguacil: [] };

// vendedor → artículos que la ciudad repone en su cofre.
export const SHOPS = {
  tabernero: ['carne_asada', 'pescado_asado', 'huevo_asado', 'pan', 'arroz_cocido', 'guiso', 'odre_de_cerveza', 'odre_de_hidromiel'], // supervivencia, fases 5 y 7: pan, arroz, cerveza e hidromiel (los compra)
  herrero:   ['martillo', 'cincel', 'pico_ligero', 'hachuela', 'daga', 'azada', 'maza_ligera'], // inicio rápido (#115): la maza ligera, para Demolición
  carpintero: ['serrucho', 'cana_de_pescar', 'lanza', 'baston', 'flechas_madera', 'balde', 'remo'], // fase 7: el balde; embarcaciones: el remo
  curtidor:  ['acolchada', 'cuero', 'odre', 'saco_de_dormir', 'lazo_de_fibra'],
  buhonero:  ['cuchillo_de_cazador', 'nasa', 'jabalina', 'semillas_de_trigo', 'semillas_de_cebada', 'semillas_de_nabo', 'antorcha', 'pedernal'], // agricultura: las semillas comunes; día y noche, fase 4: antorchas y pedernal
  alguacil:  [], // ciudad, fase 4: vende lo confiscado en el garito (su cofre); no se le repone ni compra
};
// Cuántos de `base` repone por día (la munición, de a pilas: 2 pilas).
export const dailyOf = (vendor, base, it) => (vendor === 'tabernero' ? FOOD_DAY : PER_DAY * (it.cat === 'municion' ? it.stack : 1));

// Inicio rápido (épica #125, issue #115; decisión del usuario: promover la economía y el emprendimiento): las herramientas
// (objetos con `tool` o de categoría herramienta) se venden a precio de costo (el de D&D, sin MARKUP), y cada vendedor arranca
// una vez por mundo con START_TOOLS de cada herramienta que vende, ya hechas (`restock` de game/city.js), para que nadie tenga
// que esperar a que el NPC las fabrique al empezar el mundo.
export const START_TOOLS = 5;
export const isTool = (base) => !!(ITEMS[base]?.tool || ITEMS[base]?.cat === 'herramienta');
// Precio de venta de una unidad (pc) o null si no se vende (sin precio; las monedas del cofre no se venden).
export function salePrice(base) {
  const pc = !ITEMS[base]?.coin && priceOf(base);
  return pc ? pc * (isTool(base) ? 1 : MARKUP) : null;
}
// Supervivencia, fase 7: el trago del barril del tabernero, al venderlo (lo sirve o te llena el odre) y al comprarlo (le vendes un odre lleno).
export const tragoSale = (l) => LIQUIDS[l].pc * MARKUP;
export const tragoBuy = (l) => Math.max(1, Math.floor(LIQUIDS[l].pc * BUY_RATE));
// Lo que paga el vendedor por una unidad (pc, al menos 1) o null si no tiene precio.
export function buyPrice(base) {
  const pc = !ITEMS[base]?.coin && priceOf(base);
  return pc ? Math.max(1, Math.floor(pc * BUY_RATE)) : null;
}
// Oficio que fabrica cada objeto (la primera receta que lo da; fundir no cuenta: da barras de cualquier cosa).
const SKILL_OF = {};
for (const [key, r] of Object.entries(RECIPES)) if (r.item && !key.startsWith('fundir_') && !SKILL_OF[r.item]) SKILL_OF[r.item] = r.skill;
// ¿Le compra `vendor` el objeto `base`? El tabernero, comida; el buhonero, de todo; los demás, lo de su oficio, lo que venden y
// la materia prima de sus recetas.
export function buys(vendor, base) {
  if (!BUYS[vendor] || !buyPrice(base)) return false;
  if (vendor === 'tabernero') return (ITEMS[base].cat === 'comida' && ITEMS[base].holds !== 'agua') || NEEDS.tabernero.has(base) || base === 'trigo' || base === 'cebada'; // fase 5: la cosecha; fase 7: el agua no
  if (vendor === 'buhonero') return true;
  // Vida de los NPC, fase 3: también la materia prima de lo que fabrica (NEEDS: mineral, troncos, pieles, fibra…).
  return SHOPS[vendor].includes(base) || BUYS[vendor].includes(SKILL_OF[base]) || [...(NEEDS[vendor] ?? [])].some((n) => matches(base, n));
}

// ---------- Vida de los NPC, fase 3: producción en el puesto ----------
// Decisiones del usuario: sin reposición gratis (salvo la comida de la taberna hasta que llegue el cazador, fase 4); cada
// artesano fabrica desde la materia prima lo de su oficio, se compran entre ellos lo que hace otro y arrancan (una vez por
// mundo) con material para una semana. Los NPC no fallan ni necesitan herramienta: son veteranos con su taller.
// MAKES: vendedor → claves de RECIPES que fabrica (intermedios incluidos).
export const MAKES = {
  herrero: ['barra_cobre', 'carbon', 'martillo', 'cincel', 'pico_ligero', 'hachuela', 'daga', 'serrucho', 'lanza', 'cuchillo_de_cazador', 'jabalina', 'maza_ligera'],
  carpintero: ['tablas', 'tablas_roble', 'mango', 'cana', 'baston', 'flechas_madera', 'nasa', 'balde', 'remo'],
  curtidor: ['cuero_curtido', 'correas', 'armadura_cuero', 'odre', 'saco_de_dormir', 'lazo_de_fibra', 'acolchada'],
  tabernero: ['asar', 'asar_pescado', 'asar_huevo', 'pan', 'cocer_arroz', 'guiso'], // supervivencia, fase 5: con la harina y el arroz que le venden; granja silvestre, fase 2: el guiso
  buhonero: ['antorcha', 'pedernal'], // día y noche, fase 4: las hace él (Supervivencia, sin estación) con troncos y piedras
};
export const START_UNITS = 7; // material inicial: para fabricar 7 de cada artículo a la venta (≈ una venta por día, una semana)
// Derivados: MAKER[vendedor][objeto] = receta; PRODUCER[objeto] = quién lo fabrica; NEEDS[vendedor] = materiales de sus recetas.
export const MAKER = {}, PRODUCER = {}, NEEDS = {};
for (const [v, keys] of Object.entries(MAKES)) {
  MAKER[v] = {};
  NEEDS[v] = new Set();
  for (const key of keys) {
    const r = RECIPES[key];
    if (!r?.item) throw new Error(`shops.js: MAKES.${v} pide la receta ${key}, que no existe o no da un objeto`);
    // Grados, fase 5.4 (decisión del usuario): los NPC solo fabrican lo de novato o aprendiz; lo demás es de los jugadores.
    if (!['novato', 'aprendiz'].includes(r.grade)) throw new Error(`shops.js: MAKES.${v} pide ${key}, de grado ${r.grade}: los NPC solo fabrican novato o aprendiz`);
    MAKER[v][r.item] = key;
    PRODUCER[r.item] = v;
    for (const need of Object.keys(r.needs)) NEEDS[v].add(need);
  }
}
// Stock que cada vendedor quiere tener: lo que vende (dailyOf) y, lo que fabrica para otro NPC (a la venta o de material),
// lo que alcance para dos veces lo que pide la receta más golosa (al menos PER_DAY).
export const TARGETS = {};
for (const v of Object.keys(SHOPS)) TARGETS[v] = new Map(SHOPS[v].map((b) => [b, dailyOf(v, b, ITEMS[b])]));
for (const v of Object.keys(SHOPS)) {
  for (const need of [...(NEEDS[v] ?? []), ...SHOPS[v]]) {
    const p = PRODUCER[need];
    if (!p || p === v) continue;
    const per = Math.max(0, ...(MAKES[v] ?? []).map((k) => RECIPES[k].needs[need] ?? 0));
    TARGETS[p].set(need, Math.max(TARGETS[p].get(need) ?? 0, PER_DAY, 2 * per));
  }
}
// Material inicial (STARTING[vendedor] = {materia prima: cantidad}): para START_UNITS de cada artículo a la venta (menos la
// comida, que se pudre), bajando por las recetas hasta la materia prima; cada paso lo pone en el cofre de quien lo fabrica.
export const STARTING = {};
function expand(v, key, times) {
  const r = RECIPES[key];
  for (const [need, n] of Object.entries(r.needs)) {
    const p = PRODUCER[need], total = n * times;
    if (p) expand(p, MAKER[p][need], Math.ceil(total / (RECIPES[MAKER[p][need]].qty ?? 1)));
    else (STARTING[v] ??= {})[need] = (STARTING[v][need] ?? 0) + total;
  }
}
for (const [v, items] of Object.entries(SHOPS)) {
  for (const b of items) {
    const p = PRODUCER[b];
    if (p && p !== 'tabernero') expand(p, MAKER[p][b], Math.ceil(START_UNITS / (RECIPES[MAKER[p][b]].qty ?? 1)));
  }
}
