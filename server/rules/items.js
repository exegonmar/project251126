// Catálogo de objetos con estadísticas de D&D 3.5 (Manual del Jugador, tamaño Mediano).
// La clave es el id del objeto base (se guarda en la tabla `items`). Se envía al cliente en `init`.
// Se guardan todas las estadísticas aunque todavía no se usen todas (coste, peso, fallo arcano...).
//
// Armas:     prof (sencilla/marcial), hands (1/2), light, dmg, crit [desde, ×], dmgType
//            A distancia: range (incremento en pies; 1 casilla = 5 pies), ammo (munición que dispara) o
//            thrown (arrojadiza), strDmg ('penalty' = solo resta la Fue negativa, 'none' = no la suma; por defecto suma)
// Munición:  ammo (tipo), stack (cantidad de una pila nueva), plural
// Armaduras: weight (ligera/media/pesada), ac, maxDex, penalty (penalizador de armadura), arcane (%), speed (pies)
// Escudos:   ac, maxDex (null = sin límite), penalty, arcane
// Herramientas: tool ('hacha'/'pico'/'cuchillo') en armas que además sirven para un oficio (ver `work` en world/tiles.js
//            y el despiece); toolBonus a la tirada del oficio, toolSlow multiplica su duración (herramienta improvisada)
// Comida:    cat 'comida' (se come descansando en el campamento: rules/hunting.js). rotMin: se pudre (también encima)
// Cadáveres: cat 'cadaver', uno por especie con carne (`cadaver_<especie>`, generados de CREATURES); se despiezan
// Materiales: cat 'material', stack 1 (se juntan en una pila al recogerlos)
// Red: arma con `entangle` (enreda en vez de dañar) y alcance de un solo incremento; también se tiende (trampa H).
// Herramientas que no son armas: cat 'herramienta' con `tool`, o `trap` (nasa: el tile de su trampa) (caña de pescar: tool 'cana', cast = alcance del anzuelo)
// Carnada:   cat 'carnada', una por critter (gusano, rana, cangrejo…), generadas de BAIT (rules/fishing.js); no se pudre
// rotMin: se pudre en el suelo a los N minutos (y no sobrevive a un reinicio del servidor). En el inventario no.

import { CREATURES } from './creatures.js';
import { BUTCHER, CORPSE_ROT_MIN } from './hunting.js';
import { BAIT } from './fishing.js';

const W = (name, prof, hands, dmg, crit, dmgType, cost, lb, light = false, extra = {}) =>
  ({ name, cat: 'arma', glyph: ')', color: '#ccc', prof, hands, light, dmg, crit, dmgType, cost, lb, ...extra });
const M = (name, plural, ammo, cost, lb) =>
  ({ name, plural, cat: 'municion', glyph: '(', color: '#db8', ammo, stack: 20, cost, lb });
const A = (name, weight, ac, maxDex, penalty, arcane, speed, cost, lb) =>
  ({ name, cat: 'armadura', glyph: '[', color: '#c96', weight, ac, maxDex, penalty, arcane, speed, cost, lb });
const R = (name, plural, glyph, color, lb) => ({ name, plural, cat: 'material', glyph, color, stack: 1, cost: '—', lb });
const S = (name, ac, maxDex, penalty, arcane, cost, lb) =>
  ({ name, cat: 'escudo', glyph: '[', color: '#a73', ac, maxDex, penalty, arcane, cost, lb });

export const ITEMS = {
  garrote:            W('garrote', 'sencilla', 1, '1d6', [20, 2], 'contundente', '0 po', 3),
  daga:               W('daga', 'sencilla', 1, '1d4', [19, 2], 'perforante o cortante', '2 po', 1, true, { range: 10, thrown: true, tool: 'cuchillo', toolBonus: -2, toolSlow: 1.5 }),
  cuchillo_de_cazador: W('cuchillo de cazador', 'sencilla', 1, '1d4', [19, 2], 'cortante', '3 po', 1, true, { range: 10, thrown: true, tool: 'cuchillo', toolBonus: 2 }),
  maza_ligera:        W('maza ligera', 'sencilla', 1, '1d6', [20, 2], 'contundente', '5 po', 4, true),
  lanza:              W('lanza', 'sencilla', 2, '1d8', [20, 3], 'perforante', '2 po', 6, false, { range: 20, thrown: true }),
  jabalina:           W('jabalina', 'sencilla', 1, '1d6', [20, 2], 'perforante', '1 po', 2, false, { range: 30, thrown: true }),
  honda:              W('honda', 'sencilla', 1, '1d4', [20, 2], 'contundente', '0 po', 0, false, { range: 50, ammo: 'bala' }),
  ballesta_ligera:    W('ballesta ligera', 'sencilla', 2, '1d8', [19, 2], 'perforante', '35 po', 4, false, { range: 80, ammo: 'virote', strDmg: 'none' }),
  espada_corta:       W('espada corta', 'marcial', 1, '1d6', [19, 2], 'perforante', '10 po', 2, true),
  espada_larga:       W('espada larga', 'marcial', 1, '1d8', [19, 2], 'cortante', '15 po', 4),
  hacha_de_batalla:   W('hacha de batalla', 'marcial', 1, '1d8', [20, 3], 'cortante', '10 po', 6, false, { tool: 'hacha' }),
  tridente:           W('tridente', 'marcial', 1, '1d8', [20, 2], 'perforante', '15 po', 4, false, { range: 10, thrown: true }),
  // Red (3.5: exótica; aquí marcial): ataque de toque arrojado, sin daño, enreda (NET en rules/fishing.js). También se tiende.
  red:                W('red', 'marcial', 1, '0', [20, 1], '—', '20 po', 6, false, { range: 10, thrown: true, entangle: true, glyph: '#', color: '#9bd' }),
  hachuela:           W('hachuela', 'marcial', 1, '1d6', [20, 3], 'cortante', '6 po', 3, true, { tool: 'hacha' }),
  pico_ligero:        W('pico ligero', 'marcial', 1, '1d4', [20, 4], 'perforante', '4 po', 3, true, { tool: 'pico' }),
  pico_pesado:        W('pico pesado', 'marcial', 1, '1d6', [20, 4], 'perforante', '8 po', 6, false, { tool: 'pico' }),
  espadon:            W('espadón', 'marcial', 2, '2d6', [19, 2], 'cortante', '50 po', 8),
  arco_corto:         W('arco corto', 'marcial', 2, '1d6', [20, 3], 'perforante', '30 po', 2, false, { range: 60, ammo: 'flecha', strDmg: 'penalty' }),
  arco_largo:         W('arco largo', 'marcial', 2, '1d8', [20, 3], 'perforante', '75 po', 3, false, { range: 100, ammo: 'flecha', strDmg: 'penalty' }),

  flechas:            M('flecha', 'flechas', 'flecha', '1 po (20)', 0.15),
  virotes:            M('virote', 'virotes', 'virote', '1 po (10)', 0.1),
  balas_de_honda:     M('bala de honda', 'balas de honda', 'bala', '1 pp (10)', 0.5),

  acolchada:          A('armadura acolchada', 'ligera', 1, 8, 0, 5, 30, '5 po', 10),
  cuero:              A('armadura de cuero', 'ligera', 2, 6, 0, 10, 30, '10 po', 15),
  cuero_tachonado:    A('armadura de cuero tachonado', 'ligera', 3, 5, -1, 15, 30, '25 po', 20),
  camisote_de_mallas: A('camisote de mallas', 'ligera', 4, 4, -2, 20, 30, '100 po', 25),
  cota_de_mallas:     A('cota de mallas', 'media', 5, 2, -5, 30, 20, '150 po', 40),
  armadura_de_bandas: A('armadura de bandas', 'pesada', 6, 1, -6, 35, 20, '250 po', 35),

  escudo_ligero_de_madera: S('escudo ligero de madera', 1, null, -1, 5, '3 po', 5),
  escudo_pesado_de_madera: S('escudo pesado de madera', 2, null, -2, 15, '7 po', 10),

  tronco:             R('tronco', 'troncos', '=', '#a73', 10),
  piedra:             R('piedra', 'piedras', '*', '#aaa', 5),
  pedernal:           R('pedernal', 'pedernales', '*', '#ddc', 1),
  carne:              { ...R('trozo de carne cruda', 'trozos de carne cruda', '%', '#c44', 1), cat: 'comida', rotMin: 30 }, // del despiece; se asa en la fogata
  carne_asada:        { ...R('trozo de carne asada', 'trozos de carne asada', '%', '#c84', 1), cat: 'comida', rotMin: 180 },
  piel:               R('piel', 'pieles', '"', '#a75', 3), // del despiece (la clave `cuero` es la armadura)
  hueso:              R('hueso', 'huesos', '/', '#eed', 1),
  // Pesca (fase 2)
  fibra:              R('fibra', 'fibras', '~', '#9b6', 0.5),  // cortando juncos con cuchillo
  nasa:               { name: 'nasa', plural: 'nasas', cat: 'herramienta', glyph: '0', color: '#c96', trap: 'N', cost: '1 po', lb: 5 },
  cana_de_pescar:     { name: 'caña de pescar', cat: 'herramienta', glyph: '/', color: '#c96', tool: 'cana', cast: 6, cost: '1 po', lb: 4 },
  pescado:            { ...R('trozo de pescado crudo', 'trozos de pescado crudo', '%', '#f99', 0.5), cat: 'comida', rotMin: 20 },
  pescado_asado:      { ...R('trozo de pescado asado', 'trozos de pescado asado', '%', '#fb7', 0.5), cat: 'comida', rotMin: 120 },
};

// Un cadáver por especie con carne (fauna, fase 5): pesa según su tamaño (BUTCHER) y se pudre.
for (const [kind, c] of Object.entries(CREATURES)) {
  if (!c.meat) continue;
  ITEMS[`cadaver_${kind}`] = { // los peces: el pez entero (`corpse`)
    name: c.corpse?.[0] ?? `cadáver de ${c.name}`, plural: c.corpse?.[1] ?? `cadáveres de ${c.name}`, cat: 'cadaver', glyph: '%', color: c.color,
    stack: 1, cost: '—', lb: BUTCHER[c.size].lb, rotMin: CORPSE_ROT_MIN, kind,
  };
}

// Carnada (pesca, fase 1): un objeto por critter de BAIT. Se encuentra inspeccionando (e) o atrapando (a).
for (const [key, b] of Object.entries(BAIT)) {
  ITEMS[key] = { name: b.name, plural: b.plural, cat: 'carnada', glyph: ',', color: b.color, stack: 1, cost: '—', lb: 0.05 };
}

// Golpe desarmado (no es un objeto: se usa si no hay arma empuñada).
export const UNARMED = { name: 'puños', prof: 'sencilla', hands: 1, light: true, dmg: '1d3', crit: [20, 2], dmgType: 'contundente' };

// El kit inicial depende del arquetipo elegido al crear el personaje (ARCHETYPES en progression.js).

// Alcance máximo en casillas de cada objeto, para disparar (fire: 10 incrementos) y para arrojar
// (throw: 5 incrementos; lo que no es arma arrojadiza es improvisado, incremento 10 pies). Viaja en el catálogo.
const IMPROVISED_RANGE = 10;
for (const it of Object.values(ITEMS)) {
  it.fireTiles = it.ammo && it.cat === 'arma' ? (it.range / 5) * 10 : 0;
  it.throwTiles = it.entangle ? it.range / 5 : ((it.thrown ? it.range : IMPROVISED_RANGE) / 5) * 5; // la red: 1 incremento (3.5)
}
export const rangeIncrement = (it, mode) => (mode === 'fire' || it.thrown ? it.range : IMPROVISED_RANGE) / 5; // casillas
export const isImprovised = (it, mode) => mode === 'throw' && !it.thrown;

// Peso total (lb) de una lista de objetos [{base, qty}].
export const weightOf = (items) => items.reduce((t, i) => t + (ITEMS[i.base]?.lb ?? 0) * i.qty, 0);

// Nombre con cantidad: "flecha", "20 flechas".
export const itemName = (base, qty = 1) => (qty > 1 ? `${qty} ${ITEMS[base].plural ?? ITEMS[base].name}` : ITEMS[base].name);

export const CATEGORY_ORDER = ['arma', 'armadura', 'escudo', 'municion', 'herramienta', 'comida', 'carnada', 'material', 'cadaver'];
const SLOT = { arma: 'weapon', armadura: 'armor', escudo: 'shield' };
export const slotOf = (base) => SLOT[ITEMS[base]?.cat];
// La mejor herramienta de tipo `tool` que lleva (equipada o no; la de mayor toolBonus), del catálogo, o null.
export function bestTool(items, tool) {
  let best = null;
  for (const i of items) {
    const it = ITEMS[i.base];
    if (it?.tool === tool && (!best || (it.toolBonus ?? 0) > (best.toolBonus ?? 0))) best = it;
  }
  return best;
}
export const hasTool = (items, tool) => !!bestTool(items, tool);

// Objetos equipados de un inventario [{id, base, equipped, qty}] → {weapon, armor, shield} (datos del catálogo o null).
export function equipped(items) {
  const eq = { weapon: null, armor: null, shield: null };
  for (const it of items) if (it.equipped) eq[slotOf(it.base)] = ITEMS[it.base];
  return eq;
}

// Alterna equipar/quitar el objeto `id` (muta los items). Un objeto por ranura; un arma a dos manos
// no se puede usar con escudo (equipar uno quita el otro). Devuelve false si el id no está.
export function toggleEquip(items, id) {
  const it = items.find((i) => i.id === id);
  if (!it || !slotOf(it.base)) return false;
  if (it.equipped) {
    it.equipped = false;
    return true;
  }
  const slot = slotOf(it.base);
  const twoHanded = (i) => ITEMS[i.base].cat === 'arma' && ITEMS[i.base].hands === 2;
  for (const o of items) {
    if (!o.equipped) continue;
    if (slotOf(o.base) === slot) o.equipped = false;
    if (slot === 'shield' && twoHanded(o)) o.equipped = false;
    if (twoHanded(it) && slotOf(o.base) === 'shield') o.equipped = false;
  }
  it.equipped = true;
  return true;
}
