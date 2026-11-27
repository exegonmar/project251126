// Catálogo de objetos con estadísticas de D&D 3.5 (Manual del Jugador, tamaño Mediano).
// La clave es el id del objeto base (se guarda en la tabla `items`). Se envía al cliente en `init`.
// Se guardan todas las estadísticas aunque todavía no se usen todas (coste, peso, fallo arcano...).
//
// Armas:     prof (sencilla/marcial), hands (1/2), light, dmg, crit [desde, ×], dmgType
// Armaduras: weight (ligera/media/pesada), ac, maxDex, penalty (penalizador de armadura), arcane (%), speed (pies)
// Escudos:   ac, maxDex (null = sin límite), penalty, arcane

const W = (name, prof, hands, dmg, crit, dmgType, cost, lb, light = false) =>
  ({ name, cat: 'arma', glyph: ')', color: '#ccc', prof, hands, light, dmg, crit, dmgType, cost, lb });
const A = (name, weight, ac, maxDex, penalty, arcane, speed, cost, lb) =>
  ({ name, cat: 'armadura', glyph: '[', color: '#c96', weight, ac, maxDex, penalty, arcane, speed, cost, lb });
const S = (name, ac, maxDex, penalty, arcane, cost, lb) =>
  ({ name, cat: 'escudo', glyph: '[', color: '#a73', ac, maxDex, penalty, arcane, cost, lb });

export const ITEMS = {
  garrote:            W('garrote', 'sencilla', 1, '1d6', [20, 2], 'contundente', '0 po', 3),
  daga:               W('daga', 'sencilla', 1, '1d4', [19, 2], 'perforante o cortante', '2 po', 1, true),
  maza_ligera:        W('maza ligera', 'sencilla', 1, '1d6', [20, 2], 'contundente', '5 po', 4, true),
  lanza:              W('lanza', 'sencilla', 2, '1d8', [20, 3], 'perforante', '2 po', 6),
  espada_corta:       W('espada corta', 'marcial', 1, '1d6', [19, 2], 'perforante', '10 po', 2, true),
  espada_larga:       W('espada larga', 'marcial', 1, '1d8', [19, 2], 'cortante', '15 po', 4),
  hacha_de_batalla:   W('hacha de batalla', 'marcial', 1, '1d8', [20, 3], 'cortante', '10 po', 6),
  espadon:            W('espadón', 'marcial', 2, '2d6', [19, 2], 'cortante', '50 po', 8),

  acolchada:          A('armadura acolchada', 'ligera', 1, 8, 0, 5, 30, '5 po', 10),
  cuero:              A('armadura de cuero', 'ligera', 2, 6, 0, 10, 30, '10 po', 15),
  cuero_tachonado:    A('armadura de cuero tachonado', 'ligera', 3, 5, -1, 15, 30, '25 po', 20),
  camisote_de_mallas: A('camisote de mallas', 'ligera', 4, 4, -2, 20, 30, '100 po', 25),
  cota_de_mallas:     A('cota de mallas', 'media', 5, 2, -5, 30, 20, '150 po', 40),
  armadura_de_bandas: A('armadura de bandas', 'pesada', 6, 1, -6, 35, 20, '250 po', 35),

  escudo_ligero_de_madera: S('escudo ligero de madera', 1, null, -1, 5, '3 po', 5),
  escudo_pesado_de_madera: S('escudo pesado de madera', 2, null, -2, 15, '7 po', 10),
};

// Golpe desarmado (no es un objeto: se usa si no hay arma empuñada).
export const UNARMED = { name: 'puños', prof: 'sencilla', hands: 1, light: true, dmg: '1d3', crit: [20, 2], dmgType: 'contundente' };

// Kit inicial de todo personaje nuevo (se crea equipado). Arma sencilla y armadura ligera (competencias
// iniciales); el escudo empieza sin competencia y se entrena usándolo.
export const STARTING_KIT = ['maza_ligera', 'escudo_ligero_de_madera', 'cuero'];

export const CATEGORY_ORDER = ['arma', 'armadura', 'escudo'];
const SLOT = { arma: 'weapon', armadura: 'armor', escudo: 'shield' };
export const slotOf = (base) => SLOT[ITEMS[base]?.cat];

// Objetos equipados de un inventario [{id, base, equipped}] → {weapon, armor, shield} (datos del catálogo o null).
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
