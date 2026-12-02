// Vendedores de la ciudad (hoja de ruta de la ciudad, fase 3). Datos puros: los usa game.js (restock, trade, buy).
// Un vendedor (criatura con `npc` en rules/creatures.js, misma clave que su puesto en world/town.js) vende lo que hay en
// SU cofre (punto `cofre_<vendedor>` del plano), no de la nada: cada día de juego la ciudad repone ese cofre hasta `perDay`
// de cada artículo (no más). Lo que otro deje en el cofre también se vende, si tiene precio. Los vendedores NO compran:
// las monedas solo nacen al acuñar (decisión del usuario). Robar del cofre es un crimen (fase 4).
//
// Mercancía (decisión del usuario): herramientas de iniciación y lo más básico; nada de acero, espadas, cotas ni materiales.
import { priceOf } from './items.js';

export const MARKUP = 2;   // precio = el de D&D (priceOf) × 2: el jugador que fabrica lo mismo vende más barato
export const PER_DAY = 2;  // por artículo y día de juego
export const FOOD_DAY = 10; // comida de la taberna por día

// Precio base (pc) de lo que no tiene `cost` en D&D (comida de la taberna: comida común del Manual del Jugador, por ración).
const BASE_PC = { carne_asada: 30, pescado_asado: 20, huevo_asado: 10 };

// vendedor → artículos que la ciudad repone en su cofre.
export const SHOPS = {
  tabernero: ['carne_asada', 'pescado_asado', 'huevo_asado'],
  herrero:   ['martillo', 'cincel', 'pico_ligero', 'hachuela', 'daga'],
  carpintero: ['serrucho', 'cana_de_pescar', 'lanza', 'arco_rustico', 'flechas_madera'],
  curtidor:  ['acolchada', 'cuero', 'odre', 'lazo_de_fibra'],
  buhonero:  ['cuchillo_de_cazador', 'nasa', 'jabalina'],
};
// Cuántos de `base` repone por día (la munición, de a pilas: 2 pilas).
export const dailyOf = (vendor, base, it) => (vendor === 'tabernero' ? FOOD_DAY : PER_DAY * (it.cat === 'municion' ? it.stack : 1));

// Precio de venta de una unidad (pc) o null si no se vende (sin precio).
export function salePrice(base) {
  const pc = priceOf(base) ?? BASE_PC[base];
  return pc ? pc * MARKUP : null;
}
