// Guaridas de monstruos (épica #70, G1): reglas puras. Los planos y los tipos están en world/lairs.js; el estado (quién murió,
// cuándo quedó vacía) en game/lairs.js y la tabla `lairs`; la conducta en la regla `guarida` de BEHAVIOR (systems.js).
import { DAY_MS } from './time.js';

// Tanda por distancia a la ciudad (decisión del usuario: distancia + bioma). Anillos en metros para un mundo del tamaño por
// defecto (DEFAULTS.size de generate.js); se escalan con el lado del mundo. Tanda 1 = nivel 0–5, 2 = 5–10, 3 = 10–15, 4 = 15–20.
export const LAIR_RINGS = [1500, 3500, 6000];
export const tierAt = (dist, scale = 1) => 1 + LAIR_RINGS.filter((r) => dist >= r * scale).length;

// Una guarida vacía (murieron todos) queda así REPOP_DAYS días de juego y después vuelve otro grupo de su tanda y bioma.
export const REPOP_DAYS = 7;
export const REPOP_MS = REPOP_DAYS * DAY_MS;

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
};
// Lo que sale de la tabla de la tanda `tier` (rnd = Math.random): [[clave, cantidad]].
export function rollLoot(tier, rnd = Math.random) {
  const out = [];
  for (const [base, lo, hi, p = 1] of LAIR_LOOT[tier] ?? []) {
    if (rnd() >= p) continue;
    out.push([base, lo + Math.floor(rnd() * (hi - lo + 1))]);
  }
  return out;
}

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
export const hoardable = (it) => !it.rotMin;

// Minas (G2): los golpes de pico de un minero se oyen a MINE_NOISE casillas (ayudan a encontrarlo y a colarse). Las vetas del
// plano de una guarida poblada rebrotan cada VEIN_REGROW_MS (decisión del usuario: solo en la guarida; las del mundo no rebrotan).
export const MINE_NOISE = 10;
export const VEIN_REGROW_MS = DAY_MS;
// G3a (#73): los fosos de una guarida poblada se rearman (los disparados y los desarmados) una vez por día de juego.
export const TRAP_REARM_MS = DAY_MS;
