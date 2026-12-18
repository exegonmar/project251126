// Guaridas de monstruos (épica #70, G1): reglas puras. Los planos y los tipos están en world/lairs.js; el estado (quién murió,
// cuándo quedó vacía) en game/lairs.js y la tabla `lairs`; la conducta en la regla `guarida` de BEHAVIOR (systems.js).
import { DAY_MS } from './time.js';
import { ITEMS, PERSON_CORPSE } from './items.js';

// Tanda por distancia a la ciudad (decisión del usuario: distancia + bioma). Anillos en metros para un mundo del tamaño por
// defecto (DEFAULTS.size de generate.js); se escalan con el lado del mundo. Tanda 1 = nivel 0–5, 2 = 5–10, 3 = 10–15, 4 = 15–20.
export const LAIR_RINGS = [1500, 3500, 6000];
export const tierAt = (dist, scale = 1) => 1 + LAIR_RINGS.filter((r) => dist >= r * scale).length;

// Una guarida vacía (murieron todos) queda así REPOP_DAYS días de juego y después vuelve otro grupo de su tanda y bioma.
export const REPOP_DAYS = 7;
export const REPOP_MS = REPOP_DAYS * DAY_MS;
// G4c (#109): mientras quede algún saco de huevos en la madriguera, las arañas muertas eclosionan cada HATCH_MS (la mitad).
export const HATCH_MS = REPOP_MS / 2;

// La alarma (centinela, o alguien atacado) dura ALARM_MS: todos los de la guarida van por el intruso. Sin alarma, nadie se
// aleja más de LAIR_LEASH casillas del borde de su guarida persiguiendo a alguien (vuelve a su puesto).
export const ALARM_MS = 60_000;
export const LAIR_LEASH = 12;
export const ALARM_NOISE = 20; // casillas a las que se oye el grito de alarma

// Cerradura del cofre del jefe por tanda (niveles de rules/locks.js). La llave la lleva el jefe.
export const LAIR_LOCK = { 1: 1, 2: 2, 3: 3, 4: 4 };

// El tesoro del cofre (decisión del usuario: sin monedas): objetos y materiales por tanda, [clave de ITEMS, mín, máx]. Cada
// fila sale con su probabilidad `p` (1 si falta). Se llena al poblarse la guarida (la primera vez y al repoblarse).
export const LAIR_LOOT = {
  1: [
    ['mineral_cobre', 2, 6], ['mineral_hierro', 1, 4, 0.6], ['piedras_de_honda', 10, 20], ['flechas', 5, 15, 0.5],
    ['piel', 1, 3], ['antorcha', 1, 3], ['cuerda', 1, 1, 0.4], ['lanza_corta', 1, 1, 0.5], ['escudo_ligero_de_madera', 1, 1, 0.3],
  ],
  // G4a1 (#86): la tanda 2, con hierro y algo de acero (pedido del usuario: mejores materiales).
  2: [
    ['mineral_hierro', 2, 6], ['barra_hierro', 1, 3, 0.6], ['barra_acero', 1, 1, 0.25], ['carbon', 3, 8, 0.7], ['flechas', 10, 20, 0.6],
    ['jabalina', 2, 5, 0.5], ['piel', 2, 4], ['cuero_curtido', 1, 3, 0.5], ['lampara_hierro', 1, 1, 0.4], ['cuerda', 1, 2, 0.5],
    ['hacha_de_batalla', 1, 1, 0.4], ['camisote_de_mallas', 1, 1, 0.2], ['escudo_pesado_de_madera', 1, 1, 0.3], ['remedio_de_hierbas', 1, 2, 0.4],
  ],
};
// G3b2 (#81): la despensa con la que se puebla el cofre (comida para unas cuantas comidas; se pudre como siempre).
export const LAIR_FOOD = {
  1: [['pan', 2, 4], ['queso', 1, 3], ['carne', 1, 3, 0.5]],
  2: [['pan', 3, 6], ['queso', 2, 4], ['carne', 2, 4, 0.6]],
};
// Lo que sale de la tabla de la tanda `tier` (rnd = Math.random): [[clave, cantidad]]. `table`: LAIR_LOOT o LAIR_FOOD.
// G4a2 (decisión del usuario): además del tesoro de la tanda, una parte según la banda que vive ahí (lo que usan y hacen), por el
// prefijo del tipo de guarida (`bandOf`): kobolds mineros, goblins jinetes de lobo, gnolls cazadores, orcos mineros y herreros
// toscos, osgos pícaros (lo robado: un poco de todo). Misma forma que LAIR_LOOT; sale con rollLoot(banda, rnd, LAIR_STASH).
export const LAIR_STASH = {
  kobold: [['mineral_cobre', 2, 6], ['piedras_de_honda', 10, 20], ['antorcha', 1, 2, 0.5]],
  goblin: [['piel', 1, 3], ['flechas', 10, 20], ['arco_corto', 1, 1, 0.4], ['carne', 1, 3, 0.6]],
  gnoll: [['piel', 2, 5], ['cuero_curtido', 1, 3], ['flechas', 15, 30], ['arco_largo', 1, 1, 0.5], ['carne_asada', 2, 4]],
  orco: [['mineral_hierro', 3, 8], ['barra_hierro', 1, 3], ['carbon', 4, 10], ['barra_acero', 1, 1, 0.4], ['gran_hacha', 1, 1, 0.5]],
  osgo: [['ganzua_hierro', 1, 3], ['desarmador_hierro', 1, 2, 0.6], ['cuerda', 1, 2], ['lampara_hierro', 1, 1, 0.5], ['pedernal', 1, 1, 0.5],
    ['odre', 1, 2, 0.5], ['remedio_de_hierbas', 1, 2, 0.5], ['brazalete_cobre', 1, 1, 0.4], ['anillo_oro', 1, 1, 0.15]],
  // G4b1 (#87): el ajuar de los muertos de la cripta (joyas y armas viejas con las que los enterraron) y sus huesos.
  // G4d2 (#102): la aldea lagarto (ingredientes de veneno, jabalinas, una glándula; el veneno del anillo está en su barril).
  lagarto: [['jabalina', 3, 6], ['rana', 2, 5], ['hierbas', 2, 4], ['glandula_de_veneno', 1, 2, 0.5], ['escudo_pesado_de_madera', 1, 1, 0.4]],
  cripta: [['anillo_oro', 1, 2, 0.5], ['collar_oro', 1, 1, 0.3], ['brazalete_cobre', 1, 3, 0.7], ['espada_larga', 1, 1, 0.5],
    ['escudo_pesado_de_hierro', 1, 1, 0.3], ['hueso', 3, 8]],
};
// G4c (#109): la madriguera del ettercap (`ettercap_nido`): lo mejor de víctimas viejas, en el gran capullo (su `cofre`).
LAIR_STASH.ettercap = [['anillo_oro', 1, 1, 0.5], ['collar_oro', 1, 1, 0.3], ['anillo_granate', 1, 1, 0.25], ['espada_larga', 1, 1, 0.4],
  ['arco_largo', 1, 1, 0.3], ['camisote_de_mallas', 1, 1, 0.25], ['red_de_seda', 1, 1, 0.2], ['seda_de_arana', 3, 8], ['hueso', 4, 10]];
export const bandOf = (kind) => kind.split('_')[0];

// G4c (#109, pedido del usuario: que el botín cuente una historia): cada capullo de víctima (punto `capullo`) guarda a alguien
// que cayó en la arboleda, con lo que llevaba: uno de estos perfiles por capullo, elegido por su lugar (hash). Sin monedas.
// Lo que quedó de ellos son huesos (el cadáver de una persona se pudre en 3 días: no sirve para un capullo viejo).
export const VICTIMS = [
  { who: 'leñador', items: [['hachuela', 1, 1], ['ropa_campesino', 1, 1, 0.7], ['odre', 1, 1, 0.5], ['cuerda', 1, 1, 0.4], ['hueso', 2, 5]] },
  { who: 'cazador', items: [['arco_corto', 1, 1, 0.8], ['flechas', 5, 15, 0.8], ['cuchillo_de_cazador', 1, 1, 0.6], ['ropa_explorador', 1, 1, 0.6], ['hueso', 2, 5]] },
  { who: 'viajero', items: [['odre', 1, 2], ['ropa_abrigo', 1, 1, 0.7], ['pedernal', 1, 1, 0.6], ['anillo_oro', 1, 1, 0.2], ['mochila', 1, 1, 0.3], ['hueso', 2, 5]] },
  { who: 'guardia', items: [['lanza', 1, 1, 0.8], ['escudo_ligero_de_hierro', 1, 1, 0.5], ['camisote_de_mallas', 1, 1, 0.3], ['hueso', 2, 5]] },
  { who: 'buhonero', items: [['ganzua_hierro', 1, 2, 0.7], ['brazalete_cobre', 1, 2, 0.6], ['lampara_hierro', 1, 1, 0.5], ['harapos', 1, 1, 0.5], ['hueso', 2, 5]] },
];
// La despensa (puntos `despensa`): un cadáver de presa en cada capullo (se pudre como siempre).
export const LAIR_LARDER = [['cadaver_conejo', 0.6], ['cadaver_ciervo', 0.25], ['cadaver_jabali', 0.15]];
// Abrir un capullo de víctima puede despertar a una araña que dormía adentro (los de hash bajo: siempre los mismos).
export const COCOON_SURPRISE = 0.2;
// `e` sobre un capullo: Percepción contra COCOON_HINT_DC para adivinar formas a través de la seda (hasta COCOON_HINT_MAX pistas).
export const COCOON_HINT_DC = 15;
const COCOON_HINT_MAX = 3;
const COCOON_HINTS = {
  arma: 'algo largo y rígido', armadura: 'algo duro con forma de torso', escudo: 'algo plano y redondo', joya: 'un brillo a través de la seda',
  ropa: 'tela: unas botas, una manga', herramienta: 'algo con mango', luz: 'algo de metal con un asa', municion: 'un manojo de varillas',
  cadaver: 'un bulto peludo, de animal', restos: 'una forma humana', comida: 'algo blando', material: 'hebras', mueble: 'algo grande y plano',
};
// Las pistas de lo que hay en un capullo (bases de ITEMS; `alive`: el de sorpresa). Los huesos son «una forma humana».
export function cocoonHints(bases, alive = false) {
  const out = alive ? ['algo se mueve adentro'] : [];
  for (const b of bases) {
    const h = b === 'hueso' ? COCOON_HINTS.restos : COCOON_HINTS[ITEMS[b]?.cat];
    if (h && !out.includes(h)) out.push(h);
  }
  return out.slice(0, COCOON_HINT_MAX + (alive ? 1 : 0));
}
// G4d2: tragos de veneno con que se llena el barril de la aldea lagarto al poblarse (de 160 que entran).
export const LAIR_POISON = 24;
export function rollLoot(tier, rnd = Math.random, table = LAIR_LOOT) {
  const out = [];
  for (const [base, lo, hi, p = 1] of table[tier] ?? []) {
    if (rnd() >= p) continue;
    out.push([base, lo + Math.floor(rnd() * (hi - lo + 1))]);
  }
  return out;
}

// G4b1 (#87, decisión del usuario): en una guarida con `rise` (la cripta), mientras viva el jefe (el necrófago) los muertos de los
// demás puestos se levantan cada noche, a la hora RISE_H (la primera hora después; una vez por noche). Muerto el jefe, ya no.
export const RISE_H = 0;
export const riseTime = (h) => (h - RISE_H + 24) % 24 < 1;

// Al caer el jefe, cada uno de los suyos tira Voluntad contra MORALE_DC + DG del jefe: si falla, huye.
export const MORALE_DC = 10;

// Rutinas (pedido del usuario: ventanas para colarse, como en la ciudad). Horas de juego (hourOf del reloj).
// Relevo: cada SHIFT_H horas (0, 6, 12, 18) los centinelas van al fogón el primer RELIEF_H de hora y la entrada queda sola.
export const SHIFT_H = 6;
export const RELIEF_H = 0.25;
export const relief = (h) => h % SHIFT_H < RELIEF_H;
// Comida: a esas horas los que están despiertos comen alrededor del fogón MEAL_H horas; distraídos (y los centinelas en el
// relevo), solo notan a un intruso a ≤ MEAL_NOTICE casillas. Por especie: `active: 'noche'` (kobolds) o de día.
export const MEALS = { noche: [21, 4], dia: [8, 19] };
export const MEAL_H = 1;
export const MEAL_NOTICE = 3;
export const mealTime = (active, h) => MEALS[active === 'noche' ? 'noche' : 'dia'].some((s) => (h - s + 24) % 24 < MEAL_H);
// Centinela que se duerme: en las horas de descanso de su especie tira Voluntad contra DOZE_DC cada DOZE_EVERY ms; si falla,
// se duerme en el puesto hasta que lo despierte la alarma, un golpe o el relevo.
export const DOZE_DC = 5;
export const DOZE_EVERY = 60_000;

// Acumular (pedido del usuario: si matan a los jugadores, se quedan con sus cosas y las guardan en su cofre): los de `hoard`,
// sin intrusos a la vista, juntan los montones a ≤ LAIR_LEASH de la guarida (lo que no se pudre: ni cadáveres ni carne) y los
// llevan al cofre de a una carga (carryMax de la especie; siempre al menos un objeto).
// G3b2: también la comida y los cadáveres de animales (van a la despensa), pero nunca el cadáver de una persona.
export const hoardable = (base) => !!ITEMS[base] && base !== PERSON_CORPSE && (!ITEMS[base].rotMin || ITEMS[base].cat === 'comida' || ITEMS[base].cat === 'cadaver');
// Despensa (G3b2, decisión del usuario): la comida del fogón sale del cofre del jefe. Lo que cuenta como comida de la despensa.
export const pantryFood = (base) => !!ITEMS[base] && (ITEMS[base].cat === 'cadaver' ? base !== PERSON_CORPSE : ITEMS[base].cat === 'comida' && !ITEMS[base].drink);
// En la guarida el hambre llega a «hambriento» (HUNGRY) en LAIR_HUNGER_MS: más o menos de una comida a la siguiente (no los
// minutos de `hungerMin`, que son para la fauna). Sin despensa, uno a la vez sale a cazar a ≤ LAIR_HUNT_R casillas del fogón,
// como mucho HUNT_MS. Con hambre desde LURE_HUNGER (rules/pets.js) se distraen con la comida tirada.
export const LAIR_HUNGER_MS = DAY_MS / 2;
export const LAIR_HUNT_R = 40;
export const HUNT_MS = DAY_MS / 4;
// Alcohol (G3b2, decisión del usuario): los de `drinks` (kobolds, goblins; no las bestias) no se resisten al alcohol tirado.
// Fortaleza contra BEER_DC (+ strong) como el jugador; ebrio: solo notan a ≤ MEAL_NOTICE; mareado: se duermen la borrachera.

// Minas (G2): los golpes de pico de un minero se oyen a MINE_NOISE casillas (ayudan a encontrarlo y a colarse). Las vetas del
// plano de una guarida poblada rebrotan cada VEIN_REGROW_MS (decisión del usuario: solo en la guarida; las del mundo no rebrotan).
export const MINE_NOISE = 10;
export const VEIN_REGROW_MS = DAY_MS;
// G3a (#73): los fosos de una guarida poblada se rearman (los disparados y los desarmados) una vez por día de juego.
export const TRAP_REARM_MS = DAY_MS;
// G4a1: cuánto más difícil es ver un foso de una guarida, por tanda (se suma a la CD de su fila en PITS).
export const LAIR_PIT_DC = { 1: 0, 2: 4, 3: 8, 4: 12 };
// G4a1: lámparas de las aldeas (puntos `luz`). De noche, si falta o está apagada, la reponen; a lo sumo una vez por LAMP_EVERY.
export const LAIR_LAMP = 'lampara_hierro';
export const LAMP_EVERY = DAY_MS / 4;
