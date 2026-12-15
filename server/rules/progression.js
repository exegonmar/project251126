// Progresión del personaje sin clases: lo que el personaje es sale de las habilidades que entrena.
// - Habilidades (SKILLS): cada una acumula XP al usarla; su rango sale de la misma curva que el nivel.
// - Nivel (1–20): sale de toda la XP ganada por las habilidades. Da PG, salvaciones y puntos de característica.
// - Dotes (FEATS): se tienen mientras se cumplen sus requisitos (habilidades, características, nivel).
// - Arquetipos (ARCHETYPES): solo el punto de partida al crear el personaje (orden de la tirada y kit).
// Datos puros: sin ECS ni red. Ver sprints/ROADMAP - SistemaDePersonajesProgresionYHabilitdades.md.

export const SAVES = { fort: 'Fortaleza', ref: 'Reflejos', vol: 'Voluntad' };

// Lo que da el nivel a todos por igual (el ataque base ya no: lo da la habilidad de cada tipo de ataque).
export const CLASS = {
  hd: 8,                                        // d8 por nivel (el nivel 1 da el máximo)
  save: (n) => Math.floor(1 + (5 * n) / 12),    // las tres iguales: media entre buena (2 + n/2) y pobre (n/3)
};

// Competencias de armadura y escudo: salen de los rangos de las habilidades Armadura y Escudo (se entrenan
// recibiendo ataques con el equipo puesto). Sin competencia, el penalizador del equipo va al ataque.
// Cada TRAINING_EVERY rangos, el penalizador baja 1 y la Des máxima sube 1 (entrenamiento en armadura de 3.5).
// Las armas no tienen competencia: las marciales y las exóticas piden rangos en la habilidad del arma (grados, fase 2:
// las marciales desde aprendiz, las exóticas desde experto; las sencillas, nada).
// Grados, fase 3 (decisión del usuario): ligera/ligero novato, media/pesado aprendiz, pesada/torre experto.
export const ARMOR_RANKS = { ligera: 0, media: 5, pesada: 10 };   // rango de Armadura para cada peso (= armadura.weight)
export const SHIELD_RANKS = { ligero: 0, pesado: 5, torre: 10 };  // rango de Escudo para cada escudo (= escudo.weight)
export const TRAINING_EVERY = 4;
export const COMPETENCE_NAMES = { ligera: 'armadura ligera', media: 'armadura media', pesada: 'armadura pesada',
  escudo_ligero: 'escudos ligeros', escudo_pesado: 'escudos pesados', escudo_torre: 'escudos torre' };
export const MARTIAL_RANKS = 5;  // sin este rango en la habilidad del arma, un arma marcial da −4
export const EXOTIC_RANKS = 10;  // ídem, un arma exótica

// Habilidades. ab: característica que suma a sus tiradas; armor: aplica el penalizador de armadura y escudo (2 = doble).
// Para agregar una (oficios, magia…) basta una fila y llamar a trainSkill donde se use.
// Cuerpo a cuerpo, Tiro con arco y Lanzar hacen de ataque base de su tipo de ataque (rango = BAB).
export const SKILLS = {
  cuerpo_a_cuerpo: { name: 'Cuerpo a cuerpo', ab: 'fue', group: 'Combate' },
  tiro_con_arco:   { name: 'Tiro con arco', ab: 'des', group: 'Combate' },
  lanzar:          { name: 'Lanzar', ab: 'des', group: 'Combate' },
  apunalar:        { name: 'Apuñalar', ab: 'des', group: 'Combate' },
  armadura:        { name: 'Armadura', ab: 'con', group: 'Defensa' },  // rangos: competencia (ARMOR_RANKS) y entrenamiento
  escudo:          { name: 'Escudo', ab: 'fue', group: 'Defensa' },
  correr:          { name: 'Correr', ab: 'con', group: 'Movimiento' },
  nadar:           { name: 'Nadar', ab: 'fue', armor: 2, group: 'Movimiento' },  // armor 2: penalizador ×2 (3.5), y la carga
  trepar:          { name: 'Trepar', ab: 'fue', armor: true, group: 'Movimiento' },
  esconderse:      { name: 'Esconderse', ab: 'des', armor: true, group: 'Sigilo' },
  robar:           { name: 'Juego de manos', ab: 'des', armor: true, group: 'Criminalidad' }, // clave estable: robar (skillXp)
  // Día y noche, fase 2 (pedido del usuario): Avistar y Escuchar de 3.5 en una sola. Ver y oír al que se esconde, notar al
  // ladrón y ver más lejos a oscuras (rules/light.js). Se entrena al tirar para detectar a alguien (sigilo, robo).
  percepcion:      { name: 'Percepción', ab: 'sab', group: 'Percepción' },
  // Oficios: se usan trabajando el mundo (tecla c) con la herramienta del tile (`work` en world/tiles.js).
  lenador:         { name: 'Leñador', ab: 'fue', group: 'Oficios' },
  minero:          { name: 'Minero', ab: 'fue', group: 'Oficios' },
  // Fabricar a mano (tecla C, RECIPES), despiezar cadáveres (tecla c, con cuchillo), atrapar critters (chocando), pescar, tender
  // y revisar trampas, curar con remedios, leer la zona, inspeccionar casillas (tecla e). Grados, fase 5.2a (decisión del usuario):
  // Cazador, Pesca y Buscar se fusionaron aquí (las claves `cazador`, `pescador` y `buscar` de skillXp quedan huérfanas: totalRanks
  // solo cuenta SKILLS). Buscar puede volver con las trampas (encontrarlas) si el usuario lo decide.
  supervivencia:   { name: 'Supervivencia', ab: 'sab', group: 'Oficios' },
  curtidor:        { name: 'Curtidor', ab: 'int', group: 'Oficios' },      // curtir pieles y trabajar el cuero (industria, fase 1)
  carpintero:      { name: 'Carpintero', ab: 'int', group: 'Oficios' },    // tablas, muebles, muros de madera (industria, fase 2)
  mampostero:      { name: 'Mampostero', ab: 'int', group: 'Oficios' },    // bloques, muros de piedra, puertas (industria, fase 2)
  herrero:         { name: 'Herrero', ab: 'int', group: 'Oficios' },       // fundir, forjar, joyería (industria, fase 3)
  flechero:        { name: 'Flechero', ab: 'int', group: 'Oficios' },      // arcos, ballesta, flechas y virotes (Artesanía de arcos 3.5)
  trato_con_animales: { name: 'Trato con animales', ab: 'car', group: 'Oficios' }, // domesticar, alimentar y dar órdenes a mascotas (rules/pets.js)
  montar:          { name: 'Montar', ab: 'des', group: 'Movimiento' },   // mascotas, fase 4: subir a la montura y no caerse al recibir daño
  demolicion:      { name: 'Demolición', ab: 'fue', group: 'Oficios' },
  agricultura:     { name: 'Agricultura', ab: 'sab', group: 'Oficios' },   // arar, sembrar y cosechar (rules/farming.js; Oficio (granjero) de D&D 3.5)
  // Supervivencia y agricultura, fase 7: cocinar (asar, moler, pan, arroz: Oficio (cocinero) de D&D 3.5) y fermentar en el barril
  // (cerveza, hidromiel: Oficio (cervecero)). La XP de cocinar ganada antes en Supervivencia se queda allí.
  cocina:          { name: 'Cocina', ab: 'sab', group: 'Oficios' },
  cerveceria:      { name: 'Cervecería', ab: 'sab', group: 'Oficios' },
  // Embarcaciones, fase 1: Profesión (marinero) de D&D 3.5: subir a bordo y manejar la embarcación con oleaje o corriente (remar es
  // una prueba de Fuerza, no de habilidad). Servirá también para los barcos grandes.
  marinero:        { name: 'Marinero', ab: 'sab', group: 'Oficios' },
  // Cerrajería, fase 1 (Artesanía (cerrajería) de D&D 3.5): cerraduras en el torno de cerrajero y duplicar llaves (rules/locks.js).
  // Forzar una cerradura es Juego de manos (robar), no esta.
  cerrajeria:      { name: 'Cerrajería', ab: 'int', group: 'Oficios' },
};
// Tope total: la suma de rangos de todas las habilidades. Al llegar no se aprende nada más (grados, fase 0: sin olvido);
// la barra de la que iba a subir espera llena. = LEVEL_SKILLS (dnd.js) × MAX_LEVEL: 4 habilidades al máximo, lo que pide
// el nivel 20 (con 60 el nivel máximo alcanzable era 17).
export const SKILL_CAP = 80;
export const RUN_XP = 5; // XP de Correr por asalto corriendo en peligro

// Dotes: se tienen mientras se cumplen los requisitos (no se guardan). Una dote nueva = una fila.
export const FEATS = {
  correr:       { name: 'Correr', requires: { skills: { correr: 3 } }, text: 'corres a ×5 (×4 con armadura pesada).' },
  aguante:      { name: 'Aguante', requires: { skills: { correr: 6 } }, text: '+4 a las tiradas de Constitución para seguir corriendo.' },
  golpe_mortal: { name: 'Golpe mortal', requires: { skills: { apunalar: 8, esconderse: 6 }, ab: { des: 15 } } },
  // Mascotas, fase 4 (D&D 3.5). skill: bono a esas habilidades mientras se tiene la dote (dnd.skillBonus).
  afinidad:     { name: 'Afinidad con los animales', requires: { skills: { trato_con_animales: 4 } }, skill: { trato_con_animales: 2, montar: 2 }, text: '+2 a Trato con animales y a Montar.' },
  // Vida de los NPC, fase 4 (D&D 3.5; las tiene el cazador de la ciudad, así que también los jugadores). Sin Disparo a
  // bocajarro como requisito: lo reemplaza el rango en Tiro con arco. Valen para todo ataque a distancia (también arrojar).
  disparo_preciso: { name: 'Disparo preciso', requires: { skills: { tiro_con_arco: 4 } }, text: 'disparas a quien pelea cuerpo a cuerpo con otro sin el −4.' },
  disparo_rapido:  { name: 'Disparo rápido', requires: { skills: { tiro_con_arco: 6 }, ab: { des: 13 } }, text: 'dos disparos seguidos por asalto al mismo blanco, los dos a −2. No con red ni lazo.' },
  empatia:      { name: 'Empatía salvaje', requires: { skills: { trato_con_animales: 8 }, ab: { car: 13 } }, text: 'los animales salvajes confían antes en ti: −4 a la dificultad de domesticarlos.' },
};
// Sigilo (decisión del usuario, cerrajería fase 2): oculto (Hidden), +2 a Juego de manos al robar y al forzar, y quien no te
// descubrió tiene −5 para notarte (se suma a la noche: DARK_SPOT).
export const SNEAK_HAND = 2, SNEAK_NOTICE = -5;
// Fase 3 (decisión del usuario): un NPC que habla o comercia con un jugador casi no se da cuenta de nada (componente Busy, lo pone game.js).
export const BUSY_NOTICE = -15;
export const SNEAK_RANGE = 6;   // casillas (30 pies): ataque furtivo a distancia
export const STUDY_ROUNDS = 3;  // asaltos de estudio para el golpe mortal
export const HEAR_R = 8;        // oído automático: casillas a las que un jugador puede oír moverse a alguien en sigilo que no ve
export const HEAR_EVERY = 10000; // ms entre dos tiradas de oído del mismo jugador por el mismo (que no llene el registro)
export const WINDED_ROUNDS = 10; // sin aliento: asaltos de descanso (15 s; en 3.5 es 1 minuto)

// Bolsa de monedas con la que empieza todo personaje, sea cual sea su arquetipo (ciudad, fase 2): 5 po en total.
export const START_PURSE = [['moneda_oro', 2], ['moneda_plata', 20], ['moneda_cobre', 100]];
// Kit común de todo personaje, además del de su arquetipo: un odre (vacío, para llenarlo de agua), un saco de dormir y un
// cuchillo básico (la daga del Manual del Jugador). La daga se saltea si el arquetipo ya trae un cuchillo (daga o de cazador).
export const COMMON_KIT = ['odre', 'saco_de_dormir', 'daga'];

// Arquetipos al crear el personaje: la tirada (6 × 4d6, ordenada de mayor a menor) se reparte en `order`;
// `kit` se entrega (el primer objeto de cada ranura, equipado; [objeto, cantidad] para varios de un apilable) y cada habilidad de `skills` empieza en rango 1 (además,
// todos empiezan con Armadura 1: competentes con armadura ligera).
export const ARCHETYPES = {
  guerrero: {
    name: 'Guerrero', text: 'cuerpo a cuerpo con maza ligera, escudo y armadura de cuero',
    order: ['fue', 'con', 'des', 'sab', 'int', 'car'], kit: ['maza_ligera', 'escudo_ligero_de_madera', 'cuero'], skills: ['cuerpo_a_cuerpo'],
  },
  arquero: {
    name: 'Arquero', text: 'ballesta ligera, virotes, daga y armadura de cuero',
    order: ['des', 'sab', 'con', 'fue', 'int', 'car'], kit: ['ballesta_ligera', 'virotes', 'daga', 'cuero'], skills: ['tiro_con_arco'],
  },
  picaro: {
    name: 'Pícaro', text: 'daga y armadura de cuero; sabe esconderse y robar',
    order: ['des', 'int', 'car', 'con', 'sab', 'fue'], kit: ['daga', 'cuero'], skills: ['robar', 'esconderse'],
  },
  asesino: {
    name: 'Asesino', text: 'daga y armadura de cuero; sabe esconderse y apuñalar',
    order: ['des', 'fue', 'int', 'con', 'sab', 'car'], kit: ['daga', 'cuero'], skills: ['apunalar', 'esconderse'],
  },
  // Oficios: cada uno trae solo la herramienta de su oficio. La del leñador y el minero es marcial: pelean con −4
  // hasta tener rango en Cuerpo a cuerpo.
  lenador: {
    name: 'Leñador', text: 'hacha de batalla y armadura de cuero; sabe talar árboles',
    order: ['fue', 'con', 'des', 'sab', 'int', 'car'], kit: ['hacha_de_batalla', 'cuero'], skills: ['lenador'],
  },
  minero: {
    name: 'Minero', text: 'pico pesado y armadura de cuero; sabe picar roca y mineral',
    order: ['fue', 'con', 'sab', 'des', 'int', 'car'], kit: ['pico_pesado', 'cuero'], skills: ['minero'],
  },
  cazador: {
    // Armas sencillas (sin −4 por arma marcial): caza de cerca o arrojando jabalinas (Lanzar).
    name: 'Cazador', text: '3 jabalinas, cuchillo de cazador y armadura de cuero; sabe despiezar presas',
    order: ['sab', 'des', 'con', 'fue', 'int', 'car'], kit: ['jabalina', 'jabalina', 'jabalina', 'cuchillo_de_cazador', 'cuero'], skills: ['supervivencia'],
  },
  pescador: {
    // Pesca (fase 2): caña, carnada para empezar y daga para limpiar el pescado (y cortar juncos).
    name: 'Pescador', text: 'caña de pescar, 6 gusanos, daga y armadura acolchada; sabe pescar y atrapar carnada',
    order: ['sab', 'des', 'con', 'int', 'fue', 'car'], kit: ['cana_de_pescar', ['gusano', 6], 'daga', 'acolchada'], skills: ['supervivencia'],
  },
  reciario: {
    // Pesca, fase 3: el gladiador romano de la red y el tridente. Grados, fase 2: empieza con la lanza corta (sencilla); el
    // tridente y la red son marciales (−4 hasta el rango 5). Arroja la red (Lanzar) para enredar.
    name: 'Reciario', text: 'lanza corta, red, daga y armadura acolchada; enreda con la red y remata con la lanza (el tridente, cuando aprenda)',
    order: ['des', 'fue', 'con', 'sab', 'int', 'car'], kit: ['lanza_corta', 'red', 'daga', 'acolchada'], skills: ['cuerpo_a_cuerpo', 'lanzar'],
  },
  // Industria, fase 2: traen sus herramientas (la hachuela y el pico ligero son marciales: −4 en combate hasta tener rango).
  carpintero: {
    name: 'Carpintero', text: 'serrucho, martillo, hachuela y armadura de cuero; sabe aserrar y hacer muebles',
    order: ['int', 'fue', 'con', 'des', 'sab', 'car'], kit: ['serrucho', 'martillo', 'hachuela', 'cuero'], skills: ['carpintero'],
  },
  mampostero: {
    name: 'Mampostero', text: 'cincel, martillo, pico ligero y armadura de cuero; sabe labrar piedra y levantar muros',
    order: ['int', 'fue', 'con', 'sab', 'des', 'car'], kit: ['cincel', 'martillo', 'pico_ligero', 'cuero'], skills: ['mampostero'],
  },
  // Industria, fase 3: martillo y cincel para forjar y labrar; la maza ligera es sencilla (sin −4).
  herrero: {
    name: 'Herrero', text: 'martillo, cincel, maza ligera y armadura de cuero; sabe fundir y forjar metal',
    order: ['int', 'fue', 'con', 'des', 'sab', 'car'], kit: ['martillo', 'cincel', 'maza_ligera', 'cuero'], skills: ['herrero'],
  },
  // Armas a distancia: ballesta ligera para cazar aves (plumas; grados, fase 2: los kits llevan armas sencillas) y cuchillo para tallar.
  flechero: {
    name: 'Flechero', text: 'ballesta ligera, virotes, cuchillo de cazador, plumas y armadura de cuero; sabe hacer arcos y flechas',
    order: ['int', 'des', 'sab', 'con', 'fue', 'car'], kit: ['ballesta_ligera', 'virotes', 'cuchillo_de_cazador', ['pluma', 10], 'cuero'], skills: ['flechero'],
  },
  // Mascotas (fase 1): forraje y cuchillo para segar más; la jabalina para defenderse (sencilla, sin −4).
  granjero: {
    // Agricultura (supervivencia, fase 3): azada, semillas para empezar y odres de agua para regar.
    name: 'Granjero', text: 'azada, semillas de trigo y de nabo, un balde de agua y armadura acolchada; sabe arar, sembrar y cosechar',
    order: ['sab', 'con', 'fue', 'des', 'int', 'car'], kit: ['azada', ['semillas_de_trigo', 4], ['semillas_de_nabo', 4], 'balde_de_agua', 'acolchada'], skills: ['agricultura'],
  },
  pastor: {
    name: 'Pastor', text: '8 manojos de forraje, cuchillo de cazador, jabalina y armadura de cuero; sabe domesticar animales',
    order: ['car', 'sab', 'con', 'des', 'fue', 'int'], kit: [['forraje', 8], 'cuchillo_de_cazador', 'jabalina', 'cuero'], skills: ['trato_con_animales'],
  },
};
