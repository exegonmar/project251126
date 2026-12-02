// Vendedores de la ciudad (hoja de ruta de la ciudad, fase 3). Datos puros: los usa game.js (restock, trade, buy).
// Un vendedor (criatura con `npc` en rules/creatures.js, misma clave que su puesto en world/town.js) vende lo que hay en
// SU cofre (punto `cofre_<vendedor>` del plano), no de la nada: cada día de juego la ciudad repone ese cofre hasta `perDay`
// de cada artículo (no más). Lo que otro deje en el cofre también se vende, si tiene precio. Desde la fase 5 también compran,
// con su propia bolsa finita (más abajo): las monedas siguen naciendo solo al acuñar (y de las bolsas iniciales). Robar del cofre es un crimen (fase 4).
//
// Mercancía (decisión del usuario): herramientas de iniciación y lo más básico; nada de acero, espadas, cotas ni materiales.
import { priceOf, ITEMS } from './items.js';
import { RECIPES } from './recipes.js';

export const MARKUP = 2;   // precio = el de D&D (priceOf) × 2: el jugador que fabrica lo mismo vende más barato
export const PER_DAY = 2;  // por artículo y día de juego
export const FOOD_DAY = 10; // comida de la taberna por día


// Fase 5 (los NPC compran, decisión del usuario): cada vendedor arranca con PURSE_PC en monedas EN SU COFRE (no se repone: solo
// crece con lo que le compran los jugadores; lo que paga sale de ahí). Compra a BUY_RATE del precio de D&D lo de su oficio
// (`BUYS`: el oficio de la receta que fabrica el objeto) y lo que él mismo vende; lo guarda en su cofre y lo revende a × MARKUP.
export const PURSE_PC = 5000; // 50 po
export const BUY_RATE = 0.5;
const BUYS = { herrero: ['herrero'], carpintero: ['carpintero', 'flechero'], curtidor: ['curtidor'], tabernero: [], buhonero: [], alguacil: [] };

// vendedor → artículos que la ciudad repone en su cofre.
export const SHOPS = {
  tabernero: ['carne_asada', 'pescado_asado', 'huevo_asado'],
  herrero:   ['martillo', 'cincel', 'pico_ligero', 'hachuela', 'daga'],
  carpintero: ['serrucho', 'cana_de_pescar', 'lanza', 'arco_rustico', 'flechas_madera'],
  curtidor:  ['acolchada', 'cuero', 'odre', 'lazo_de_fibra'],
  buhonero:  ['cuchillo_de_cazador', 'nasa', 'jabalina'],
  alguacil:  [], // ciudad, fase 4: vende lo confiscado en el garito (su cofre); no se le repone ni compra
};
// Cuántos de `base` repone por día (la munición, de a pilas: 2 pilas).
export const dailyOf = (vendor, base, it) => (vendor === 'tabernero' ? FOOD_DAY : PER_DAY * (it.cat === 'municion' ? it.stack : 1));

// Precio de venta de una unidad (pc) o null si no se vende (sin precio; las monedas del cofre no se venden).
export function salePrice(base) {
  const pc = !ITEMS[base]?.coin && priceOf(base);
  return pc ? pc * MARKUP : null;
}
// Lo que paga el vendedor por una unidad (pc, al menos 1) o null si no tiene precio.
export function buyPrice(base) {
  const pc = !ITEMS[base]?.coin && priceOf(base);
  return pc ? Math.max(1, Math.floor(pc * BUY_RATE)) : null;
}
// Oficio que fabrica cada objeto (la primera receta que lo da; fundir no cuenta: da barras de cualquier cosa).
const SKILL_OF = {};
for (const [key, r] of Object.entries(RECIPES)) if (r.item && !key.startsWith('fundir_') && !SKILL_OF[r.item]) SKILL_OF[r.item] = r.skill;
// ¿Le compra `vendor` el objeto `base`? El tabernero, comida; el buhonero, de todo; los demás, lo de su oficio y lo que venden.
export function buys(vendor, base) {
  if (!BUYS[vendor] || !buyPrice(base)) return false;
  if (vendor === 'tabernero') return ITEMS[base].cat === 'comida';
  if (vendor === 'buhonero') return true;
  return SHOPS[vendor].includes(base) || BUYS[vendor].includes(SKILL_OF[base]);
}
