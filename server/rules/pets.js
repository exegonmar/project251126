// Domesticación y mascotas (fase 1): reglas puras, adaptadas de Trato con animales (D&D 3.5, Car). Sin ECS, red ni DB.
// Domesticar = alimentar poco a poco a un animal con comida de su dieta (`feeds` de cada objeto en items.js): cada vez,
// d20 + Trato con animales contra tameDc; un éxito suma 10 + el margen a su domesticación (`tame`, 0–100). Al llegar a
// LOYAL_MAX pasa a ser tuyo (si te cabe: petLimit) y `tame` pasa a ser su lealtad: baja con el hambre (también con el dueño
// desconectado, si quedó en el mundo: para eso están los comederos) y, si llega a 0, se asilvestra. Las órdenes (ORDERS) se obedecen sin tirada con lealtad ≥ OBEY_FREE; si no, tirada contra OBEY_DC.
import { DAY_MS } from './time.js';
import { hasTrait } from './traits.js';
import { ITEMS } from './items.js';
import { limits } from './load.js';
import { gradeOfDc } from './dnd.js';

export const LOYAL_MAX = 100;
export const LOYAL_DECAY_MS = DAY_MS; // −1 de lealtad (× LOYAL_LOSS de su grado) por día de juego con hambre (a balancear)
export const OBEY_DC = 10;            // "manejar" un animal (3.5: Trato con animales CD 10)
export const OBEY_FREE = 75;          // con esta lealtad obedece sin tirada
export const FOLLOW_R = 2;            // siguiendo, se acerca al dueño si está más lejos que esto
export const STAY_R = 2;              // quieta, deambula como mucho a esto de donde se la dejó
export const FED_FOOD = 35;           // hambre que le quita una ración de tu mano
// Comida en el suelo (soltada o arrojada): el animal salvaje que la come mientras alguien lo mira (el jugador más cercano que
// percibe a ≤ TRUST_R) le da a ese jugador una tirada de confianza más difícil (+GROUND_DC) y, desde lejos, la confianza no
// pasa de GROUND_MAX: el resto, de la mano. Con más confianza huye de más cerca (waryOf) y deja de echarte de su territorio.
export const TRUST_R = 8;
export const GROUND_DC = 5;
export const GROUND_MAX = 60;
export const LURE_HUNGER = 10;        // hambre desde la que va a por comida del suelo (la carne de siempre, desde PECKISH)
export const CALM_TAME = 30;          // con esta confianza un territorial ya no te echa
// Fase 2: corral, correa y arrear.
export const TIE_R = 1;               // atada con una correa: no se aleja más que esto de donde se la ató
export const FEEDER_R = 8;            // comederos a esta distancia (los huele: sin línea de visión)
export const HERD_R = 8;              // arreando: tus mascotas a esta distancia se alejan de ti
export const HERD_DC = 12;            // arrear: Trato con animales una vez por asalto (si falla, el rebaño no se mueve)

// Fase 3: trucos (Trato con animales 3.5: "enseñar un truco", CD 15 o 20). Seguir, quedarse, atar y liberar los sabe toda
// mascota; el resto se entrena (handler `train`, un trabajo de TRAIN_MS con la mascota al lado) en `sessions` sesiones
// buenas (d20 + Trato con animales contra `dc` al terminar). who(c): a qué animales se les puede enseñar (bloque de
// creatures.js). Lo aprendido se guarda en `Creature.tricks` ({truco: sesiones}) y en la tabla `pets` (tricks).
const fighter = (c) => c.temper !== 'asustadizo';
export const CARRY_LB = { diminuto: 3, pequeño: 15, mediano: 60, grande: 250 }; // lo que lleva en la boca o las garras (traer)
export const TRICKS = {
  atacar:   { name: 'atacar', dc: 20, sessions: 2, who: fighter, text: 'ataca al objetivo que le marques (A)' },
  defender: { name: 'defenderte', dc: 20, sessions: 2, who: fighter, text: 'siguiéndote, ataca a quien te ataque' },
  guardar:  { name: 'guardar', dc: 20, sessions: 2, who: fighter, text: 'cuida un sitio (G): gruñe y ataca a quien se acerque' },
  traer:    { name: 'traer', dc: 15, sessions: 1, who: (c) => ['carnivoro', 'carronero'].includes(c.diet), text: 'trae lo que haya en una casilla (F): una presa abatida, un objeto' },
  rastrear: { name: 'rastrear', dc: 20, sessions: 2, who: (c) => hasTrait(c, 'olfato'), text: 'olfatea el animal más cercano y te lleva hasta él (R)' },
};
export const TRAIN_MS = 60_000; // una sesión de entrenamiento con rango 0 (dnd.workMs la acorta con el rango)
export const knows = (tricks, key) => !TRICKS[key] || (tricks?.[key] ?? 0) >= TRICKS[key].sessions;
export const GUARD_R = 3;       // guardando: a quién se acerca a esto de su sitio, gruñe y luego ataca
export const TRACK_R = 40;      // rastrear: hasta dónde olfatea
export const TRACK_STOP = 4;    // rastrear: se detiene (y avisa con !) a esto de lo que encontró

// Fase 4: monturas, alforjas, crianza y productos.
// Montar (habilidad Montar, Des): solo mascotas adultas Grandes (más grandes que una persona, 3.5) con silla de montar.
export const mountable = (c) => c.size === 'grande';
export const MOUNT_DC = 10;    // subir a la montura (tirada de Montar; falla = pierdes el asalto)
export const STAY_DC = 5;      // no caerse al recibir daño montado (3.5: "mantenerse en la silla")
// Alforjas: un inventario propio que carga la carga media de su Fuerza × tamaño × 1,5 (cuadrúpedo, 3.5).
const PACK = { pequeño: 0.75, mediano: 1, grande: 2 };
export const packLb = (c) => (PACK[c.size] ? Math.round(limits(c.abilities.fue).medium * PACK[c.size] * 1.5) : 0);
// Carga máxima (pesada) de la especie c, con el mismo multiplicador: lo que puede tirar sale de aquí (vehículos, fase 2).
export const carryMax = (c) => Math.round(limits(c.abilities.fue).heavy * (PACK[c.size] ?? 1) * 1.5);
// Crianza: una hembra adulta, sin hambre, con lealtad ≥ BREED_TAME, quieta o atada (en su corral) junto a un comedero y con un
// macho adulto de su especie (del mismo dueño) a ≤ BREED_R tiene una cría cada BREED_DAYS[tamaño] días de juego más o menos
// (la granja se revisa cada FARM_MS). La cría nace tuya, con la mitad de PG, y es adulta a GROW_MS.
export const FARM_MS = DAY_MS / 5;
export const BREED_TAME = 75;
export const BREED_R = 3;
export const BREED_DAYS = { diminuto: 1, pequeño: 2, mediano: 3, grande: 5 };
export const GROW_MS = 3 * DAY_MS;
// Productos de mascotas adultas, sin matarlas, cada `days` días de juego. auto: aparece solo (huevos, a los pies de la hembra);
// los demás se sacan a mano a su lado (handler `produce`): tirada de Trato con animales contra `dc`, con `tool` (llevarla) y
// gastando `needs` (el odre vacío). female: solo hembras. who(c, kind): a qué especies.
export const PRODUCTS = {
  huevo: { name: 'huevos', verb: 'poner', auto: true, female: true, days: 1, item: 'huevo', qty: 1, who: (c, kind) => ['gallina', 'pato', 'perdiz'].includes(kind) },
  leche: { name: 'leche', verb: 'ordeñar', female: true, days: 1, dc: 10, needs: 'odre', item: 'odre_de_leche', qty: 1, who: (c, kind) => ['bisonte', 'camello', 'caballo'].includes(kind) },
  lana:  { name: 'lana', verb: 'esquilar', days: 3, dc: 12, tool: 'cuchillo', item: 'lana', qty: 2, who: (c, kind) => ['bisonte', 'camello'].includes(kind) },
  pluma: { name: 'plumas', verb: 'desplumar', days: 1, dc: 8, item: 'pluma', qty: 1, who: (c) => !!c.feathers },
};
// Lazo: largo de la cuerda (el enlazado no se aleja más de su dueño). Arrastrarlo más allá: tirada enfrentada de presa (Cuerpo a
// cuerpo + Fue de quien tira + `grip` del lazo contra el bono de presa del animal); soltarse: cada LASSO_ESCAPE asaltos, d20 + lo
// mejor entre Des y Fue + tamaño contra el `lasso` del lazo + el bono de presa de quien lo sostiene (su agarre).
export const LASSO_R = 3;
export const LASSO_ESCAPE = 3;
export const productDays = (key, kind) => (key === 'huevo' && kind !== 'gallina' ? 2 : PRODUCTS[key].days); // pato y perdiz, cada 2

// Órdenes (fase 1: todas las mascotas las saben; desde la fase 3 las que tienen `trick` exigen haberlo aprendido). Atar y desatar (cualquier otra
// orden a una atada, o liberarla) se hace a su lado y no tira: lo haces tú. Las de STAYS dejan a la mascota en el mundo al salir.
export const STAYS = ['quedarse', 'atar', 'guardar'];
export const ORDERS = {
  seguir:   { name: 'seguirme', text: 'te sigue a donde vayas (y se va contigo al salir del mundo)' },
  quedarse: { name: 'quedarse aquí', text: 'se queda cerca de esta casilla (y sigue en el mundo aunque salgas)' },
  atar:     { name: 'atarla', text: 'la atas con una correa a su casilla (gasta 1 correa; al desatarla vuelve): no se aleja ni te sigue' },
  desatar:  { name: 'desatarla', text: 'le quitas la correa (vuelve a ti) y se queda donde está, libre' }, // vehículos, fase 3: orden explícita
  atacar:   { name: 'atacar', trick: 'atacar', text: 'ataca al objetivo que elijas hasta que caiga o lo pierda de vista' },
  guardar:  { name: 'guardar este sitio', trick: 'guardar', text: 'se queda aquí y gruñe y ataca a quien se acerque (sigue en el mundo si sales)' },
  traer:    { name: 'traer', trick: 'traer', text: 'va a buscar algo de una casilla y te lo deja a los pies' },
  rastrear: { name: 'rastrear', trick: 'rastrear', text: 'olfatea el animal más cercano y te guía hasta él' },
  liberar:  { name: 'liberar', text: 'deja de ser tuya y vuelve a ser salvaje' },
};

// Se domestica: animales (Int ≤ 2) que no sean bichos (carnada) ni peces. Los monstruos (kobold…) no. G4d3: ni los `untamable`
// (el cocodrilo: sin vínculo posible, decisión del usuario).
export const tamable = (c) => c.type === 'animal' && c.abilities.int <= 2 && !c.bait && !c.untamable && !hasTrait(c, 'acuatico');

// Dados de golpe (el número antes de la d: '2d8+4' → 2).
export const hdOf = (c) => parseInt(c.hd, 10) || 1;

// CD de alimentar: 15 + DG (+5 si es depredador u hostil; −5 si ya es tuyo).
export const tameDc = (c, mine) => 15 + hdOf(c) + (['depredador', 'hostil'].includes(c.temper) ? 5 : 0) - (mine ? 5 : 0);

// Grados, fase 5.2b (decisión del usuario): el grado de doma de un animal es el de su tameDc de salvaje (gradeOfDc). Una
// mascota de más grado pierde la lealtad más rápido con hambre (LOYAL_LOSS por LOYAL_DECAY_MS: un lobo mal cuidado se va
// antes que una gallina) y tarda más en quedar domesticada: cada día de juego sin hambre y con lealtad ≥ OBEY_FREE suma un día
// de vínculo (`Creature.bond`); con BOND_DAYS de su grado queda **domesticada** (a 0 de lealtad deja de obedecer sin tirada,
// pero ya no se asilvestra; liberarla sigue siendo posible). Las crías de una mascota nacen domesticadas.
export const tameGrade = (c) => gradeOfDc(tameDc(c, false));
export const LOYAL_LOSS = { novato: 1, aprendiz: 2, experto: 3, maestro: 4 };
export const BOND_DAYS = { novato: 3, aprendiz: 5, experto: 7, maestro: 10 };
// Etapa del vínculo (para mirar y el menú m): amansada → mansa (la mitad) → domesticada.
export const bondStage = (c, bond) => (bond >= BOND_DAYS[tameGrade(c)] ? 'domesticada' : bond >= BOND_DAYS[tameGrade(c)] / 2 ? 'mansa' : 'amansada');
export const domesticated = (c, bond) => bond >= BOND_DAYS[tameGrade(c)];

// Casillas a las que huye de una persona un animal asustadizo según su confianza (a GROUND_MAX ya te deja acercarte).
export const waryOf = (c, tame) => Math.max(0, Math.round(c.wary * (1 - Math.min(tame, GROUND_MAX) / GROUND_MAX)));

// ¿Ese objeto es comida para esa dieta?
export const feeds = (base, diet) => !!ITEMS[base]?.feeds?.includes(diet);

// Cuántas mascotas y cuántos DG en total puede atender alguien con ese rango de Trato con animales.
// extra: mascotas de más (dote Señor de las bestias, dotes D4: dnd.featSum(s, 'pet', 'extra')).
export const petLimit = (rank, extra = 0) => ({ count: 1 + Math.floor(rank / 5) + extra, hd: Math.max(2, rank) });
