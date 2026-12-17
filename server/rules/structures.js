// Integridad y demolición de lo construido (hoja de ruta de estructuras; diseño en
// "sprints/ROADMAP - Sistema de Integridad y Destrucción de.md"). Datos puros: sin ECS ni red.
//
// Lo construido por otro no se desmonta: se demuele por ciclos (tecla c, habilidad Demolición). Cada ciclo es una tirada
// d20 + Demolición (+ bono de la herramienta) contra la CD del material; si sale, resta integridad según herramienta ×
// material. El daño queda guardado (tabla `integrity`) aunque el que demuele se vaya. A cero, la casilla queda en `into`.

import { RECIPES } from './recipes.js';
import { ITEMS } from './items.js';

// Por material (`built` de BUILT en world/tiles.js). hp: integridad máxima (un tile puede pisarla con su propio `hp`,
// como la columna); dc: CD de cada golpe. Valores iniciales: balancear jugando.
export const STRUCT = {
// Grados, fase 4.4: la CD de Demolición es la del grado del material (GRADE_DC): madera y puerta novato, piedra y reforzada
// aprendiz, metal y granito experto, mármol maestro.
  puerta: { hp: 30, dc: 10 },
  madera: { hp: 50, dc: 10 },
  piedra: { hp: 150, dc: 17 },
  reforzada: { hp: 60, dc: 17 },  // fase 3: puerta de madera con remaches de hierro
  metal: { hp: 150, dc: 22 },      // fase 3: reja (hp 100) y puerta de hierro (hp 180)
  granito: { hp: 250, dc: 22 },    // grados, fase 4.4: la CD es la del grado de la piedra (experto / maestro) para Demolición
  marmol: { hp: 350, dc: 27 },
};

// Herramienta (`tool` del objeto) × material: multiplicador del daño de cada golpe. Lo que no está acá no sirve para
// demoler (una espada, por ejemplo): hay que prepararse con la herramienta adecuada.
export const DEMOLISH = {
  hacha:    { madera: 1,    puerta: 1,    piedra: 0.25, reforzada: 0.75, metal: 0.1,  granito: 0.1,  marmol: 0.1 },
  pico:     { madera: 0.5,  puerta: 0.5,  piedra: 1,    reforzada: 0.5,  metal: 0.75, granito: 0.75, marmol: 0.6 },
  maza:     { madera: 0.75, puerta: 0.75, piedra: 0.75, reforzada: 0.75, metal: 1,    granito: 0.6,  marmol: 0.5 },
  martillo: { madera: 0.5,  puerta: 0.5,  piedra: 0.5,  reforzada: 0.5,  metal: 0.25, granito: 0.25, marmol: 0.2 },
};
export const DEMOLISH_TOOLS = Object.keys(DEMOLISH);
export const DEMOLISH_MS = 6000; // un ciclo (lo acorta el rango de Demolición, dnd.workMs)
export const DEMOLISH_DICE = '1d4'; // daño de una herramienta que no es arma (martillo)
export const NOISE_R = 15;       // casillas a las que se oyen los golpes (aunque no se vea quién golpea)

// Integridad máxima del tile `t` (de TILES) o 0 si no es algo construido.
export const maxHp = (t) => (t?.work?.built ? t.hp ?? STRUCT[t.work.built].hp : 0);

// Etapa de daño según lo que queda (hp de max): 0 intacta, 1 dañada, 2 muy dañada, 3 crítica.
export const STAGES = ['intacta', 'dañada', 'muy dañada', 'crítica'];
export const stage = (hp, max) => (hp >= max ? 0 : hp > max * 0.5 ? 1 : hp > max * 0.25 ? 2 : 3);

// La mejor herramienta para demoler `material` entre los objetos `items` del catálogo: {…objeto, mult} o null.
export function demolishTool(catalog, items, material) {
  let best = null;
  for (const i of items) {
    const it = catalog[i.base], mult = (DEMOLISH[it?.tool]?.[material] ?? 0) * (it?.adamant ? 2 : 1); // adamantina: el doble (grados, fase 4.2)
    if (!mult) continue;
    if (!best || mult > best.mult || (mult === best.mult && (it.toolBonus ?? 0) > (best.toolBonus ?? 0))) best = { ...it, mult };
  }
  return best;
}

// ---------- Fase 2: reparar y desmantelar ----------
// Reparar (cualquiera, con martillo: se puede contratar a un albañil): un trabajo por ciclos con el oficio de lo construido
// (Carpintero, Mampostero…). Cada ciclo es una tirada contra REPAIR_DC; si sale, gasta 1 unidad del material principal
// de lo construido y devuelve su parte de integridad. Reparar de cero nunca cuesta más que construirlo: cuesta la mitad
// (redondeando hacia arriba) del material principal de su receta, y sin los secundarios (correas, pieles…). No vivimos
// en una economía de consumo (decisión del usuario): reparar tiene que salir más barato que tirar y volver a hacer.
export const REPAIR_ITEM = { puerta: 'tabla', madera: 'tabla', piedra: 'bloque_piedra', granito: 'bloque_granito', marmol: 'bloque_marmol', reforzada: 'barra_hierro', metal: 'barra_hierro' }; // si no hay receta (por material)
export const REPAIR_DC = 10;
export const REPAIR_MS = 6000;

// Material principal (el que más se gasta) y cantidad para construir el tile `id`: la receta que lo coloca; si coloca un
// mueble (puerta, cofre…), la receta del mueble. null si no hay receta.
const costs = new Map();
export function buildCost(id) {
  if (costs.has(id)) return costs.get(id);
  const r = Object.values(RECIPES).find((x) => x.place === id && !x.on);
  let needs = r?.needs;
  const placed = needs && Object.keys(needs).find((base) => ITEMS[base]?.place);
  if (placed) needs = Object.values(RECIPES).find((x) => x.item === placed)?.needs;
  const main = needs ? Object.entries(needs).sort((a, b) => b[1] - a[1])[0] : null;
  const cost = main ? { item: main[0], qty: main[1] } : null;
  costs.set(id, cost);
  return cost;
}

// Qué gasta reparar el tile `id` de `tiles` (TILES) y en cuántas unidades se repara de cero: {need, units}.
export function repairPlan(tiles, id) {
  const lit = Object.keys(tiles).find((k) => tiles[k].fireOut === id); // el hogar rústico apagado cuesta lo del encendido (#118)
  const t = tiles[id], cost = buildCost(id) ?? (t.door ? buildCost(t.door) : null) ?? (lit ? buildCost(lit) : null) ?? { item: REPAIR_ITEM[t.work.built], qty: 2 };
  return { need: cost.item, units: Math.max(1, Math.ceil(cost.qty / 2)) };
}
// Integridad que devuelve cada unidad: su parte del máximo, más el rango del oficio.
export const repairHp = (max, units, rank) => Math.ceil(max / units) + rank;
// Desmantelar lo propio da esta fracción de la XP normal (construir y desmontar no debe servir para subir el oficio).
export const DISMANTLE_XP = 0.25;
