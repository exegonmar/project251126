import { DAY_MS } from './time.js';
// Catálogo de criaturas con su bloque de estadísticas completo de D&D 3.5 (Manual de Monstruos).
// Se guarda todo aunque el combate todavía use solo una parte (CA, ataque, daño, iniciativa, velocidad, VD).
// Los PG se tiran con `hd` al aparecer. article: artículo para los mensajes ("el perro salvaje"). glyph/color: cómo se dibuja.
// perception: casillas a las que nota a alguien (además de tener línea de visión).
//
// Comportamiento (lo usa aiSystem, reglas BEHAVIOR en server/ecs/systems.js). Ninguna ataca "porque sí" salvo `hostil`:
//   diet     herbivoro (pasta), carnivoro (caza y come carne), omnivoro (las dos), carronero (carne y moribundos)
//   temper   asustadizo (huye de quien se acerca a `wary` casillas), defensivo (ignora, pero si lo atacan pelea),
//            territorial (avisa y ataca a quien entra en `territory` alrededor de su sitio), depredador (caza con
//            hambre), hostil (monstruo: ataca a las personas que ve)
//   prey     especies que caza con hambre;  huntsPeople: también caza personas heridas (< ½ PG) o en manada (3+)
//   pack     vive en grupo: se mantiene con los suyos y se envalentona con ellos
//   courage  huye con los PG por debajo de esta fracción (0 = pelea hasta morir; 1 = huye ante cualquier amenaza)
//   hungerMin  minutos en pasar de saciado a hambriento;  meat: trozos de carne que deja al morir
//   traits   rasgos especiales (rules/traits.js: olfato, nadar, veneno, derribo, agarrón…); `special` es solo descripción
//   bait     critter (pesca, fase 1): se atrapa chocando contra él (sin modo combate) y da esa carnada (clave de BAIT en rules/fishing.js); no
//            deja cadáver (meat 0). Dieta `insectivoro`: come lo que no se simula (no pasta ni come carne del suelo).
//   pez (pesca, fase 2; rasgo `acuatico`): waters = tiles donde vive (con `fish` en world/tiles.js); eats = carnadas
//            que lo atraen al anzuelo (no `bait`: eso marca a los critters atrapables); fishDc = CD de Supervivencia al picar; meatItem = lo que da al despiezarlo ('pescado');
//            feathers = plumas al despiezar (aves); hide/bone = piel y hueso al despiezar (si no, los de BUTCHER por tamaño); corpse = [nombre, plural] de su
//            cadáver (el pez entero) en lugar de "cadáver de …".

// MÁXIMA (regla del usuario): si un animal no existe en D&D 3.5, su ficha sale del más parecido que sí exista (se anota
// "Adaptado: ficha del …" encima de la entrada).

export const CREATURES = {
  perro: {
    name: 'perro salvaje', article: 'el', glyph: 'd', color: '#c84', perception: 12,
    traits: ['olfato'],
    diet: 'carnivoro', temper: 'depredador', prey: ['conejo', 'rata'], huntsPeople: true, pack: true, courage: 0.4, hungerMin: 4, meat: 1,
    size: 'pequeño', type: 'animal', hd: '1d8+2', hpAvg: 6, init: 3,
    speed: { land: 40 },
    ac: { total: 15, size: 1, dex: 3, natural: 1, touch: 14, flat: 12 },
    bab: 0, grapple: -3,
    attacks: [{ name: 'mordisco', verb: 'muerde', bonus: 2, dmg: '1d4+1', crit: [20, 2], dmgType: 'perforante' }],
    space: 5, reach: 5,
    special: ['visión en la penumbra', 'olfato'],
    saves: { fort: 4, ref: 5, vol: 1 },
    abilities: { fue: 13, des: 17, con: 15, int: 2, sab: 12, car: 6 },
    skills: { saltar: 7, escuchar: 5, avistar: 5, supervivencia: 1 },
    feats: ['Alerta', 'Rastrear (extra)'],
    environment: 'llanuras templadas', organization: 'solitario o manada (5–12)',
    cr: 1 / 3, treasure: 'ninguno', alignment: 'siempre neutral',
  },
  lobo: {
    name: 'lobo', article: 'el', glyph: 'd', color: '#999', perception: 14,
    traits: ['olfato', 'derribo'],
    diet: 'carnivoro', temper: 'depredador', prey: ['ciervo', 'conejo', 'jabali', 'rata', 'caballo'], huntsPeople: true, pack: true, courage: 0.3, hungerMin: 5, meat: 3,
    size: 'mediano', type: 'animal', hd: '2d8+4', hpAvg: 13, init: 2,
    speed: { land: 50 },
    ac: { total: 14, dex: 2, natural: 2, touch: 12, flat: 12 },
    bab: 1, grapple: 2,
    attacks: [{ name: 'mordisco', verb: 'muerde', bonus: 3, dmg: '1d6+1', crit: [20, 2], dmgType: 'perforante' }],
    space: 5, reach: 5,
    special: ['derribo (ataque especial)', 'visión en la penumbra', 'olfato'],
    saves: { fort: 5, ref: 5, vol: 1 },
    abilities: { fue: 13, des: 15, con: 15, int: 2, sab: 12, car: 6 },
    skills: { esconderse: 2, escuchar: 3, moverse_sigilosamente: 3, avistar: 3, supervivencia: 1 },
    feats: ['Rastrear (extra)', 'Soltura con arma (mordisco)'],
    environment: 'bosques templados', organization: 'solitario, pareja o manada (7–16)',
    cr: 1, treasure: 'ninguno', alignment: 'siempre neutral',
  },
  rata: {
    name: 'rata terrible', article: 'la', glyph: 'r', color: '#a86', perception: 10,
    traits: ['olfato', 'trepar', 'fiebre'],
    diet: 'carronero', temper: 'asustadizo', wary: 3, prey: [], pack: true, courage: 0.6, hungerMin: 3, meat: 1,
    size: 'pequeño', type: 'animal', hd: '1d8+1', hpAvg: 5, init: 3,
    speed: { land: 40, climb: 20 },
    ac: { total: 15, size: 1, dex: 3, natural: 1, touch: 14, flat: 12 },
    bab: 0, grapple: -4,
    attacks: [{ name: 'mordisco', verb: 'muerde', bonus: 4, dmg: '1d4', crit: [20, 2], dmgType: 'perforante' }],
    space: 5, reach: 5,
    special: ['enfermedad (fiebre de la mugre, pendiente)', 'visión en la penumbra', 'olfato'],
    saves: { fort: 3, ref: 5, vol: 3 },
    abilities: { fue: 10, des: 17, con: 12, int: 1, sab: 12, car: 4 },
    skills: { trepar: 11, esconderse: 8, escuchar: 4, moverse_sigilosamente: 4, avistar: 4, nadar: 11 },
    feats: ['Alerta', 'Sutileza con arma'],
    environment: 'cualquiera', organization: 'solitario o plaga (11–20)',
    cr: 1 / 3, treasure: 'ninguno', alignment: 'siempre neutral',
  },
  kobold: {
    name: 'kobold', article: 'el', glyph: 'k', color: '#d55', perception: 12,
    traits: [],
    diet: 'omnivoro', temper: 'hostil', prey: ['conejo', 'rata', 'perdiz'], pack: true, courage: 0.3, hungerMin: 10, meat: 0,
    // G3b2: `prey` = lo que sale a cazar si la despensa de su guarida está vacía; `drinks` = no se resiste al alcohol tirado.
    drinks: true,
    // Guaridas (épica #70, G1): `active` = cuándo está despierto en su guarida (sensibilidad a la luz: de noche; de día duerme
    // salvo los centinelas). `loot` = su equipo, que cae al morir ([clave de ITEMS, cantidad]). `hoard` = acumula: en su guarida,
    // sin intrusos a la vista, lleva al cofre lo que hay tirado (componente Hoarder; lo heredan el hondero y el jefe).
    active: 'noche', loot: [['lanza', 1], ['cuero', 1]], hoard: true,
    size: 'pequeño', type: 'humanoide (reptiliano)', hd: '1d8', hpAvg: 4, init: 1,
    speed: { land: 30 },
    ac: { total: 15, size: 1, dex: 1, natural: 1, armor: 2, touch: 12, flat: 14 },
    bab: 1, grapple: -4,
    attacks: [{ name: 'lanza', verb: 'ataca con su lanza', bonus: 1, dmg: '1d6-1', crit: [20, 3], dmgType: 'perforante' }],
    space: 5, reach: 5,
    special: ['visión en la oscuridad 60 pies', 'sensibilidad a la luz'],
    saves: { fort: 2, ref: 1, vol: -1 },
    abilities: { fue: 9, des: 13, con: 10, int: 10, sab: 9, car: 8 },
    skills: { oficio_trampas: 2, esconderse: 6, escuchar: 2, moverse_sigilosamente: 2, profesion_minero: 2, buscar: 2, avistar: 2 },
    feats: ['Alerta'],
    environment: 'montañas templadas', organization: 'banda (4–9), guarida (40–400)',
    cr: 1 / 4, treasure: 'estándar', alignment: 'normalmente legal malvado',
  },
  // Adaptado (no está en el Manual de Monstruos 3.5): animal Diminuto como el gato, sin garras.
  conejo: {
    name: 'conejo', article: 'el', glyph: 'c', color: '#dcb', perception: 10,
    traits: ['olfato'],
    diet: 'herbivoro', temper: 'asustadizo', wary: 6, prey: [], pack: false, courage: 1, hungerMin: 3, meat: 1,
    size: 'diminuto', type: 'animal', hd: '1d4', hpAvg: 2, init: 3,
    speed: { land: 40 },
    ac: { total: 15, size: 2, dex: 3, touch: 15, flat: 12 },
    bab: 0, grapple: -12,
    attacks: [{ name: 'mordisco', verb: 'muerde', bonus: 5, dmg: '1d2-4', crit: [20, 2], dmgType: 'perforante' }],
    space: 2.5, reach: 0,
    special: ['visión en la penumbra', 'olfato'],
    saves: { fort: 2, ref: 5, vol: 1 },
    abilities: { fue: 3, des: 16, con: 10, int: 2, sab: 12, car: 4 },
    skills: { esconderse: 14, escuchar: 4, moverse_sigilosamente: 6, avistar: 4 },
    feats: ['Alerta', 'Sutileza con arma'],
    environment: 'praderas y bosques templados', organization: 'solitario o grupo (2–6)',
    cr: 1 / 8, treasure: 'ninguno', alignment: 'siempre neutral',
  },
  // Adaptado (no está en el Manual de Monstruos 3.5): herbívoro Mediano, rápido, con cornamenta.
  ciervo: {
    name: 'ciervo', article: 'el', glyph: 'C', color: '#b85', perception: 16,
    traits: ['olfato'],
    diet: 'herbivoro', temper: 'asustadizo', wary: 8, prey: [], pack: true, courage: 1, hungerMin: 4, meat: 4,
    size: 'mediano', type: 'animal', hd: '2d8+2', hpAvg: 11, init: 3,
    speed: { land: 50 },
    ac: { total: 14, dex: 3, natural: 1, touch: 13, flat: 11 },
    bab: 1, grapple: 1,
    attacks: [{ name: 'cornamenta', verb: 'embiste', bonus: 1, dmg: '1d4', crit: [20, 2], dmgType: 'perforante' }],
    space: 5, reach: 5,
    special: ['visión en la penumbra', 'olfato'],
    saves: { fort: 4, ref: 6, vol: 1 },
    abilities: { fue: 11, des: 16, con: 12, int: 2, sab: 14, car: 5 },
    skills: { escuchar: 6, avistar: 6, saltar: 8 },
    feats: ['Alerta'],
    environment: 'bosques y praderas templadas', organization: 'solitario o manada (3–8)',
    cr: 1 / 3, treasure: 'ninguno', alignment: 'siempre neutral',
  },
  jabali: {
    name: 'jabalí', article: 'el', glyph: 'b', color: '#865', perception: 10,
    traits: ['olfato'],
    diet: 'omnivoro', temper: 'defensivo', prey: [], pack: false, courage: 0, hungerMin: 6, meat: 4, // ferocidad: pelea hasta morir
    size: 'mediano', type: 'animal', hd: '3d8+12', hpAvg: 25, init: 0,
    speed: { land: 40 },
    ac: { total: 16, natural: 6, touch: 10, flat: 16 },
    bab: 2, grapple: 4,
    attacks: [{ name: 'colmillos', verb: 'embiste con los colmillos', bonus: 4, dmg: '1d8+3', crit: [20, 2], dmgType: 'perforante' }],
    space: 5, reach: 5,
    special: ['ferocidad', 'visión en la penumbra', 'olfato'],
    saves: { fort: 6, ref: 3, vol: 2 },
    abilities: { fue: 15, des: 10, con: 17, int: 2, sab: 13, car: 4 },
    skills: { escuchar: 7, avistar: 5 },
    feats: ['Alerta', 'Dureza'],
    environment: 'bosques templados', organization: 'solitario o manada (5–8)',
    cr: 2, treasure: 'ninguno', alignment: 'siempre neutral',
  },
  oso: {
    name: 'oso pardo', article: 'el', glyph: 'B', color: '#a63', perception: 12,
    traits: ['olfato', 'nadar', 'agarron'],
    diet: 'omnivoro', temper: 'territorial', territory: 6, prey: ['ciervo', 'conejo', 'jabali'], pack: false, courage: 0.25, hungerMin: 8, meat: 8,
    size: 'grande', type: 'animal', hd: '6d8+24', hpAvg: 51, init: 1,
    speed: { land: 40 },
    ac: { total: 15, size: -1, dex: 1, natural: 5, touch: 10, flat: 14 },
    bab: 4, grapple: 16,
    attacks: [
      { name: 'garra', verb: 'zarpea', bonus: 11, dmg: '1d8+8', crit: [20, 2], dmgType: 'cortante' },
      { name: 'mordisco', verb: 'muerde', bonus: 6, dmg: '2d6+4', crit: [20, 2], dmgType: 'perforante' },
    ],
    space: 10, reach: 5,
    special: ['agarrón mejorado', 'visión en la penumbra', 'olfato'],
    saves: { fort: 9, ref: 6, vol: 3 },
    abilities: { fue: 27, des: 13, con: 19, int: 2, sab: 12, car: 6 },
    skills: { escuchar: 4, avistar: 7, nadar: 12 },
    feats: ['Aguante', 'Correr', 'Rastrear'],
    environment: 'bosques fríos', organization: 'solitario o pareja',
    cr: 4, treasure: 'ninguno', alignment: 'siempre neutral',
  },
  serpiente: {
    name: 'víbora', article: 'la', glyph: 'S', color: '#5a3', perception: 8,
    traits: ['olfato', 'nadar', 'trepar', 'veneno', 'emboscada', 'acecho'], poison: 'vibora', // G4d1: tabla POISONS
    diet: 'carnivoro', temper: 'defensivo', prey: ['conejo', 'rata'], pack: false, courage: 0.4, hungerMin: 10, meat: 1,
    yields: { glandula_de_veneno: 1 }, // G4d1: despiezarla bien da su glándula (una dosis para untar)
    size: 'mediano', type: 'animal', hd: '2d8', hpAvg: 9, init: 3,
    speed: { land: 20, climb: 20, swim: 20 },
    ac: { total: 16, dex: 3, natural: 3, touch: 13, flat: 13 },
    bab: 1, grapple: 0,
    attacks: [{ name: 'mordisco', verb: 'muerde', bonus: 4, dmg: '1d4-1', crit: [20, 2], dmgType: 'perforante' }],
    space: 5, reach: 5,
    special: ['veneno (CD 11, 1d6 Con / 1d6 Con)', 'olfato'],
    saves: { fort: 3, ref: 6, vol: 1 },
    abilities: { fue: 8, des: 17, con: 11, int: 1, sab: 12, car: 2 },
    skills: { equilibrio: 11, trepar: 11, esconderse: 12, escuchar: 5, avistar: 5, nadar: 7 },
    feats: ['Sutileza con arma'],
    environment: 'pantanos, bosques y desiertos templados o cálidos', organization: 'solitario',
    cr: 1, treasure: 'ninguno', alignment: 'siempre neutral',
  },
  oso_polar: {
    name: 'oso polar', article: 'el', glyph: 'B', color: '#eef', perception: 14,
    traits: ['olfato', 'nadar', 'agarron'],
    diet: 'carnivoro', temper: 'depredador', prey: ['ciervo', 'conejo', 'lobo'], huntsPeople: true, pack: false, courage: 0.25, hungerMin: 8, meat: 10,
    size: 'grande', type: 'animal', hd: '8d8+32', hpAvg: 68, init: 1,
    speed: { land: 40, swim: 30 },
    ac: { total: 15, size: -1, dex: 1, natural: 5, touch: 10, flat: 14 },
    bab: 6, grapple: 18,
    attacks: [
      { name: 'garra', verb: 'zarpea', bonus: 13, dmg: '1d8+8', crit: [20, 2], dmgType: 'cortante' },
      { name: 'mordisco', verb: 'muerde', bonus: 8, dmg: '2d6+4', crit: [20, 2], dmgType: 'perforante' },
    ],
    space: 10, reach: 5,
    special: ['agarrón mejorado (pendiente)', 'visión en la penumbra', 'olfato'],
    saves: { fort: 10, ref: 7, vol: 3 },
    abilities: { fue: 27, des: 13, con: 19, int: 2, sab: 12, car: 6 },
    skills: { esconderse: -2, escuchar: 5, avistar: 7, nadar: 16 },
    feats: ['Aguante', 'Correr', 'Rastrear'],
    environment: 'llanuras y colinas frías', organization: 'solitario o pareja',
    cr: 4, treasure: 'ninguno', alignment: 'siempre neutral',
  },
  bisonte: {
    name: 'bisonte', article: 'el', glyph: 'q', color: '#863', perception: 10,
    traits: ['olfato', 'estampida'],
    diet: 'herbivoro', temper: 'defensivo', prey: [], pack: true, courage: 0.3, hungerMin: 5, meat: 10,
    size: 'grande', type: 'animal', hd: '5d8+15', hpAvg: 37, init: 0,
    speed: { land: 40 },
    ac: { total: 13, size: -1, natural: 4, touch: 9, flat: 13 },
    bab: 3, grapple: 13,
    attacks: [{ name: 'cornada', verb: 'embiste', bonus: 8, dmg: '1d8+9', crit: [20, 2], dmgType: 'perforante' }],
    space: 10, reach: 5,
    special: ['estampida (pendiente)', 'visión en la penumbra', 'olfato'],
    saves: { fort: 7, ref: 4, vol: 1 },
    abilities: { fue: 22, des: 10, con: 16, int: 2, sab: 11, car: 4 },
    skills: { escuchar: 7, avistar: 5 },
    feats: ['Alerta', 'Dureza'],
    environment: 'llanuras templadas', organization: 'solitario o manada (6–30)',
    cr: 2, treasure: 'ninguno', alignment: 'siempre neutral',
  },
  caballo: {
    name: 'caballo salvaje', article: 'el', glyph: 'u', color: '#a64', perception: 14,
    traits: ['olfato'],
    diet: 'herbivoro', temper: 'asustadizo', wary: 8, prey: [], pack: true, courage: 1, hungerMin: 4, meat: 8,
    size: 'grande', type: 'animal', hd: '3d8+6', hpAvg: 19, init: 1,
    speed: { land: 60 },
    ac: { total: 13, size: -1, dex: 1, natural: 3, touch: 10, flat: 12 },
    bab: 2, grapple: 8,
    attacks: [{ name: 'coz', verb: 'cocea', bonus: -2, dmg: '1d4+1', crit: [20, 2], dmgType: 'contundente' }],
    space: 10, reach: 5,
    special: ['visión en la penumbra', 'olfato'],
    saves: { fort: 5, ref: 4, vol: 2 },
    abilities: { fue: 14, des: 13, con: 15, int: 2, sab: 12, car: 6 },
    skills: { escuchar: 4, avistar: 4 },
    feats: ['Correr', 'Aguante'],
    environment: 'llanuras templadas', organization: 'solitario o manada (4–12)',
    cr: 1, treasure: 'ninguno', alignment: 'siempre neutral',
  },
  leon: {
    name: 'león', article: 'el', glyph: 'f', color: '#db4', perception: 14,
    traits: ['olfato', 'agarron', 'abalanzarse', 'emboscada'],
    diet: 'carnivoro', temper: 'depredador', prey: ['caballo', 'bisonte', 'camello', 'ciervo', 'hiena'], huntsPeople: true, pack: true, courage: 0.3, hungerMin: 6, meat: 8,
    size: 'grande', type: 'animal', hd: '5d8+10', hpAvg: 32, init: 3,
    speed: { land: 40 },
    ac: { total: 15, size: -1, dex: 3, natural: 3, touch: 12, flat: 12 },
    bab: 3, grapple: 12,
    attacks: [
      { name: 'garra', verb: 'zarpea', bonus: 7, dmg: '1d4+5', crit: [20, 2], dmgType: 'cortante' },
      { name: 'mordisco', verb: 'muerde', bonus: 2, dmg: '1d8+2', crit: [20, 2], dmgType: 'perforante' },
    ],
    space: 10, reach: 5,
    special: ['abalanzarse, agarrón mejorado y arañar (pendientes)', 'visión en la penumbra', 'olfato'],
    saves: { fort: 6, ref: 7, vol: 2 },
    abilities: { fue: 21, des: 17, con: 15, int: 2, sab: 12, car: 6 },
    skills: { equilibrio: 7, esconderse: 3, escuchar: 5, moverse_sigilosamente: 11, avistar: 5 },
    feats: ['Alerta', 'Correr'],
    environment: 'llanuras cálidas', organization: 'solitario, pareja o manada (6–10)',
    cr: 3, treasure: 'ninguno', alignment: 'siempre neutral',
  },
  hiena: {
    name: 'hiena', article: 'la', glyph: 'd', color: '#b96', perception: 14,
    traits: ['olfato', 'derribo', 'rodear'], // G4a2: rodea en jauría para flanquear (también la salvaje)
    diet: 'carronero', temper: 'depredador', prey: ['conejo', 'ciervo', 'camello'], huntsPeople: true, pack: true, courage: 0.5, hungerMin: 4, meat: 3,
    size: 'mediano', type: 'animal', hd: '2d8+4', hpAvg: 13, init: 2,
    speed: { land: 50 },
    ac: { total: 14, dex: 2, natural: 2, touch: 12, flat: 12 },
    bab: 1, grapple: 3,
    attacks: [{ name: 'mordisco', verb: 'muerde', bonus: 3, dmg: '1d6+3', crit: [20, 2], dmgType: 'perforante' }],
    space: 5, reach: 5,
    special: ['derribo', 'visión en la penumbra', 'olfato'],
    saves: { fort: 5, ref: 5, vol: 1 },
    abilities: { fue: 14, des: 15, con: 15, int: 2, sab: 13, car: 6 },
    skills: { esconderse: 3, escuchar: 6, avistar: 4 },
    feats: ['Alerta'],
    environment: 'desiertos y llanuras cálidas', organization: 'solitario, pareja o manada (7–16)',
    cr: 1, treasure: 'ninguno', alignment: 'siempre neutral',
  },
  camello: {
    name: 'camello', article: 'el', glyph: 'u', color: '#dc9', perception: 12,
    traits: ['olfato'],
    diet: 'herbivoro', temper: 'defensivo', prey: [], pack: true, courage: 0.5, hungerMin: 10, meat: 8,
    size: 'grande', type: 'animal', hd: '3d8+6', hpAvg: 19, init: 3,
    speed: { land: 50 },
    ac: { total: 13, size: -1, dex: 3, natural: 1, touch: 12, flat: 10 },
    bab: 2, grapple: 10,
    attacks: [{ name: 'mordisco', verb: 'muerde', bonus: 0, dmg: '1d4', crit: [20, 2], dmgType: 'perforante' }],
    space: 10, reach: 5,
    special: ['visión en la penumbra', 'olfato'],
    saves: { fort: 5, ref: 6, vol: 1 },
    abilities: { fue: 18, des: 16, con: 14, int: 2, sab: 11, car: 4 },
    skills: { escuchar: 5, avistar: 5 },
    feats: ['Alerta', 'Aguante'],
    environment: 'desiertos', organization: 'solitario o caravana',
    cr: 1, treasure: 'ninguno', alignment: 'siempre neutral',
  },
  cocodrilo: {
    name: 'cocodrilo', article: 'el', glyph: ':', color: '#463', perception: 10,
    // G4d3 (#103): acecha sumergido (`sumergirse`), agarra con el mordisco y arrastra bajo el agua (`arrastrar`), come peces y no
    // se domestica (`untamable`). Con hambre caza a quien esté en el agua o en la orilla, aunque esté sano (`orilla`). Mordisco o coletazo (3.5): un dado elige cuál en cada ataque (el coletazo, `alt`, no agarra);
    // sujetando a su presa solo aprieta. #14: `anfibio`: acecha en el agua (va a buscarla) y no se aleja de ella al deambular.
    traits: ['nadar', 'agarron', 'emboscada', 'acecho', 'sumergirse', 'arrastrar', 'orilla', 'anfibio'], untamable: true,
    diet: 'carnivoro', temper: 'depredador', prey: ['ciervo', 'jabali', 'conejo', 'rata', 'caballo', 'bagre', 'anguila', 'carpa', 'lucio', 'perca', 'trucha'], huntsPeople: true, pack: false, courage: 0.3, hungerMin: 12, meat: 5,
    size: 'mediano', type: 'animal', hd: '3d8+9', hpAvg: 22, init: 1,
    speed: { land: 20, swim: 30 },
    ac: { total: 15, dex: 1, natural: 4, touch: 11, flat: 14 },
    bab: 2, grapple: 6,
    attacks: [{ name: 'mordisco', verb: 'muerde', bonus: 6, dmg: '1d8+6', crit: [20, 2], dmgType: 'perforante' },
      { name: 'coletazo', verb: 'da un coletazo a', bonus: 6, dmg: '1d12+6', crit: [20, 2], dmgType: 'contundente', alt: true }],
    space: 5, reach: 5,
    special: ['agarrón mejorado', 'arrastrar bajo el agua', 'contener el aliento', 'visión en la penumbra'],
    saves: { fort: 6, ref: 4, vol: 2 },
    abilities: { fue: 19, des: 12, con: 17, int: 1, sab: 12, car: 2 },
    skills: { esconderse: 7, escuchar: 4, avistar: 4, nadar: 12 },
    feats: ['Alerta', 'Sigilo'],
    environment: 'pantanos cálidos', organization: 'solitario o colonia (6–11)',
    cr: 2, treasure: 'ninguno', alignment: 'siempre neutral',
  },
};
// G4d3: cocodrilo gigante (Manual de Monstruos 3.5): el del cocodrilo, Enorme. Bestia del chamán lagarto y raro en el pantano.
CREATURES.cocodrilo_gigante = {
  ...CREATURES.cocodrilo, name: 'cocodrilo gigante', color: '#352', meat: 20, hungerMin: 16, courage: 0.1,
  size: 'enorme', hd: '7d8+28', hpAvg: 59, init: 1,
  ac: { total: 16, dex: 1, natural: 7, touch: 9, flat: 15 },
  bab: 5, grapple: 21,
  attacks: [{ name: 'mordisco', verb: 'muerde', bonus: 11, dmg: '2d8+12', crit: [20, 2], dmgType: 'perforante' },
    { name: 'coletazo', verb: 'da un coletazo a', bonus: 11, dmg: '1d12+12', crit: [20, 2], dmgType: 'contundente', alt: true }],
  space: 15, reach: 10,
  saves: { fort: 9, ref: 6, vol: 3 },
  abilities: { fue: 27, des: 12, con: 19, int: 1, sab: 12, car: 2 },
  skills: { esconderse: 1, escuchar: 5, avistar: 5, nadar: 16 },
  feats: ['Alerta', 'Sigilo', 'Soltura con habilidad (esconderse)'],
  organization: 'solitario', cr: 4,
};

// Aves (armas a distancia): Manual de Monstruos 3.5 (halcón, búho, cuervo, águila). Dan plumas al despiezarlas
// (`feathers`), para emplumar flechas. ADAPTACIÓN: todavía no hay vuelo. Mientras tanto se mueven por tierra a su
// velocidad de vuelo y son nadadoras y trepadoras excepcionales (rasgos `nadar` y `trepar`, Nadar/Trepar +16): así
// cruzan el agua y se suben a los árboles como lo haría un ave volando. Cuando exista el vuelo, esto se reemplaza.
const bird = (name, article, color, extra) => ({
  name, article, glyph: 'v', color, perception: 12, traits: ['nadar', 'trepar'],
  diet: 'carnivoro', temper: 'asustadizo', wary: 5, prey: ['conejo', 'rata'], pack: false, courage: 1, hungerMin: 6, meat: 1,
  size: 'diminuto', type: 'animal', hd: '1d8', hpAvg: 4, init: 3,
  ac: { total: 17, size: 2, dex: 3, natural: 2, touch: 15, flat: 14 },
  bab: 0, grapple: -10,
  space: 2.5, reach: 0, special: ['visión en la penumbra', 'vuela (adaptado: nada y trepa)'],
  saves: { fort: 2, ref: 5, vol: 2 },
  feats: ['Alerta', 'Sutileza con arma'], treasure: 'ninguno', alignment: 'siempre neutral',
  ...extra,
  skills: { avistar: 14, escuchar: 2, nadar: 16, trepar: 16, ...extra.skills },
});

Object.assign(CREATURES, {
  halcon: bird('halcón', 'el', '#b85', {
    feathers: 3, speed: { land: 60, swim: 60, climb: 60 }, // vuelo 60 pies
    prey: ['conejo', 'rata', 'gorrion', 'paloma', 'perdiz'],
    attacks: [{ name: 'garras', verb: 'araña', bonus: 5, dmg: '1d4-2', crit: [20, 2], dmgType: 'perforante' }],
    abilities: { fue: 6, des: 17, con: 10, int: 2, sab: 14, car: 6 },
    environment: 'bosques, colinas y llanuras templados', organization: 'solitario o pareja', cr: 1 / 3,
  }),
  buho: bird('búho', 'el', '#a98', {
    feathers: 3, speed: { land: 40, swim: 40, climb: 40 }, // vuelo 40 pies
    prey: ['rata', 'gorrion', 'paloma'],
    attacks: [{ name: 'garras', verb: 'araña', bonus: 5, dmg: '1d4-3', crit: [20, 2], dmgType: 'perforante' }],
    abilities: { fue: 4, des: 17, con: 10, int: 2, sab: 14, car: 4 },
    skills: { avistar: 6, escuchar: 14, moverse_sigilosamente: 17 },
    environment: 'bosques templados', organization: 'solitario', cr: 1 / 4,
  }),
  cuervo: bird('cuervo', 'el', '#557', {
    feathers: 2, diet: 'carronero', prey: [], hd: '1d2', hpAvg: 1, init: 2, speed: { land: 40, swim: 40, climb: 40 }, // vuelo 40 pies
    ac: { total: 14, size: 2, dex: 2, touch: 14, flat: 12 }, grapple: -13,
    attacks: [{ name: 'garras', verb: 'picotea', bonus: 4, dmg: '1d2-5', crit: [20, 2], dmgType: 'perforante' }],
    saves: { fort: 2, ref: 4, vol: 2 }, abilities: { fue: 1, des: 15, con: 10, int: 2, sab: 14, car: 6 },
    skills: { avistar: 5, escuchar: 3 }, environment: 'bosques templados', organization: 'solitario o bandada', cr: 1 / 6,
  }),
  aguila: bird('águila', 'el', '#753', {
    feathers: 6, prey: ['conejo', 'rata', 'perdiz', 'pato', 'gallina', 'paloma'], size: 'pequeño', hd: '1d8+1', hpAvg: 5, init: 2, speed: { land: 80, swim: 80, climb: 80 }, // vuelo 80 pies
    ac: { total: 14, size: 1, dex: 2, natural: 1, touch: 13, flat: 12 }, grapple: -4, space: 5,
    attacks: [{ name: 'garras', verb: 'araña', bonus: 3, dmg: '1d4', crit: [20, 2], dmgType: 'perforante' },
      { name: 'pico', verb: 'picotea', bonus: -2, dmg: '1d4', crit: [20, 2], dmgType: 'perforante' }],
    saves: { fort: 3, ref: 4, vol: 2 }, abilities: { fue: 10, des: 15, con: 12, int: 2, sab: 14, car: 6 },
    environment: 'montañas y llanuras templadas', organization: 'solitario o pareja', cr: 1 / 2,
  }),
  // Aves comunes (mascotas, fase 1). Adaptadas: no están en el Manual de Monstruos 3.5; ficha del más parecido, el cuervo
  // (Diminuto, 1/4 DG, garras 1d2−5), achicada o llevada a Pequeño. No cazan: comen semillas, forraje o pastan (herbívoras;
  // la gallina, omnívora) y huyen en bandada. Presas de las rapaces. Se domestican con semillas o forraje.
  // Granja silvestre, fase 3: `seeds` = granívoras: de lo sembrado y lo tirado solo buscan semillas y granos (GRAINS), y desde
  // el doble de lejos (issue #27: trepan y nadan, las cercas no las paran; las espanta el espantapájaros).
  gorrion: bird('gorrión', 'el', '#a86', {
    feathers: 1, diet: 'herbivoro', prey: [], pack: true, wary: 4, hungerMin: 3, perception: 10, seeds: true,
    hd: '1d2', hpAvg: 1, init: 3, speed: { land: 40, swim: 40, climb: 40 }, // vuelo 40 pies
    ac: { total: 16, size: 2, dex: 3, natural: 1, touch: 15, flat: 13 }, grapple: -17,
    attacks: [{ name: 'pico', verb: 'picotea', bonus: 5, dmg: '1d2-5', crit: [20, 2], dmgType: 'perforante' }],
    saves: { fort: 2, ref: 5, vol: 1 }, abilities: { fue: 1, des: 17, con: 10, int: 2, sab: 12, car: 6 },
    skills: { avistar: 6, escuchar: 4 }, environment: 'bosques, praderas y sabanas', organization: 'bandada (3–10)', cr: 1 / 10,
  }),
  paloma: bird('paloma', 'la', '#99a', {
    feathers: 2, diet: 'herbivoro', prey: [], pack: true, wary: 4, hungerMin: 4, perception: 10, seeds: true,
    hd: '1d4', hpAvg: 2, init: 2, speed: { land: 50, swim: 50, climb: 50 }, // vuelo 50 pies
    ac: { total: 15, size: 2, dex: 2, natural: 1, touch: 14, flat: 13 }, grapple: -15,
    attacks: [{ name: 'pico', verb: 'picotea', bonus: 4, dmg: '1d2-4', crit: [20, 2], dmgType: 'perforante' }],
    saves: { fort: 2, ref: 4, vol: 1 }, abilities: { fue: 2, des: 15, con: 10, int: 2, sab: 12, car: 6 },
    skills: { avistar: 5, escuchar: 3 }, environment: 'praderas, bosques y montañas', organization: 'bandada (3–12)', cr: 1 / 8,
  }),
  // La perdiz y la gallina corren más que vuelan: trepan (se posan en los árboles) pero no nadan.
  perdiz: bird('perdiz', 'la', '#b97', {
    feathers: 2, diet: 'herbivoro', prey: [], pack: true, wary: 5, hungerMin: 4, perception: 10, traits: ['trepar'], seeds: true,
    hd: '1d4', hpAvg: 2, init: 2, speed: { land: 40, climb: 20 }, // corre; vuelo corto
    ac: { total: 15, size: 2, dex: 2, natural: 1, touch: 14, flat: 13 }, grapple: -14,
    attacks: [{ name: 'pico', verb: 'picotea', bonus: 4, dmg: '1d2-4', crit: [20, 2], dmgType: 'perforante' }],
    saves: { fort: 2, ref: 4, vol: 1 }, abilities: { fue: 3, des: 15, con: 10, int: 2, sab: 12, car: 6 },
    skills: { avistar: 5, escuchar: 4, esconderse: 12 }, environment: 'praderas, bosques, tundra y montañas', organization: 'bandada (2–8)', cr: 1 / 8,
  }),
  gallina: bird('gallina', 'la', '#d95', {
    feathers: 3, diet: 'omnivoro', prey: [], pack: true, wary: 3, hungerMin: 4, perception: 8, traits: ['trepar'], seeds: true,
    hd: '1d4', hpAvg: 2, init: 1, speed: { land: 30, climb: 10 }, // corre; vuelo muy corto
    ac: { total: 14, size: 2, dex: 1, natural: 1, touch: 13, flat: 13 }, grapple: -13,
    attacks: [{ name: 'pico', verb: 'picotea', bonus: 3, dmg: '1d2-3', crit: [20, 2], dmgType: 'perforante' }],
    saves: { fort: 2, ref: 3, vol: 1 }, abilities: { fue: 4, des: 13, con: 10, int: 2, sab: 12, car: 6 },
    skills: { avistar: 4, escuchar: 4 }, environment: 'bosques y praderas (gallina silvestre)', organization: 'bandada (2–6)', cr: 1 / 8,
  }),
  // El pato: Pequeño, nada mucho mejor que lo que camina. Vive junto al agua dulce (near en fauna.js).
  pato: bird('pato', 'el', '#5a7', {
    feathers: 4, diet: 'herbivoro', prey: [], pack: true, wary: 5, hungerMin: 4, perception: 10, traits: ['nadar'], seeds: true,
    size: 'pequeño', hd: '1d6', hpAvg: 3, init: 1, speed: { land: 20, swim: 40 }, // vuelo 50 pies; anda torpe, nada bien
    ac: { total: 13, size: 1, dex: 1, natural: 1, touch: 12, flat: 12 }, grapple: -8, space: 5,
    attacks: [{ name: 'pico', verb: 'picotea', bonus: 2, dmg: '1d3-2', crit: [20, 2], dmgType: 'contundente' }],
    saves: { fort: 3, ref: 3, vol: 1 }, abilities: { fue: 6, des: 13, con: 12, int: 2, sab: 12, car: 6 },
    skills: { avistar: 5, escuchar: 4 }, environment: 'ríos, lagos y pantanos', organization: 'bandada (2–8)', cr: 1 / 6,
  }),
  // Adaptado (no está en el Manual de Monstruos 3.5; ficha del más parecido: el águila llevada a tamaño Mediano, sin vuelo
  // ni garras de rapaz): ave corredora de la pradera, sin vuelo. Fácil de cazar: pocos PG, CA baja y no se defiende (huye
  // en bandada). Da muchas plumas.
  nandu: {
    name: 'ñandú', article: 'el', glyph: 'v', color: '#bba', perception: 10, traits: [],
    diet: 'omnivoro', temper: 'asustadizo', wary: 7, prey: [], pack: true, courage: 1, hungerMin: 4, meat: 2, feathers: 8,
    size: 'mediano', type: 'animal', hd: '1d8+1', hpAvg: 5, init: 2,
    speed: { land: 50 },
    ac: { total: 12, dex: 2, touch: 12, flat: 10 },
    bab: 0, grapple: 0,
    attacks: [{ name: 'picotazo', verb: 'picotea', bonus: 0, dmg: '1d3', crit: [20, 2], dmgType: 'perforante' }],
    space: 5, reach: 5, special: ['visión en la penumbra', 'no vuela'],
    saves: { fort: 3, ref: 4, vol: 2 },
    abilities: { fue: 10, des: 15, con: 12, int: 2, sab: 14, car: 6 },
    skills: { avistar: 10, escuchar: 4 },
    feats: ['Alerta'], environment: 'praderas templadas', organization: 'bandada (3–8)',
    cr: 1 / 4, treasure: 'ninguno', alignment: 'siempre neutral',
  },
});

// Critters (pesca, fase 1): adaptados (no están en el Manual de Monstruos 3.5), animales Diminutos e inofensivos que
// huyen de la gente. Aparecen por bioma con su propio cupo (CRITTERS en fauna.js) y se atrapan para carnada chocando contra ellos.
// Los voladores (mariposa, mosca) vuelan bajo: usan su velocidad de vuelo como velocidad en tierra.
const critter = (name, article, glyph, color, bait, extra) => ({
  name, article, glyph, color, perception: 6, traits: [], bait,
  diet: 'insectivoro', temper: 'asustadizo', wary: 2, prey: [], pack: false, courage: 1, hungerMin: 10, meat: 0,
  size: 'diminuto', type: 'animal', hd: '1d2', hpAvg: 1, init: 2,
  speed: { land: 20 },
  ac: { total: 16, size: 2, dex: 4, touch: 16, flat: 12 },
  bab: 0, grapple: -17,
  attacks: [{ name: 'mordisco', verb: 'muerde', bonus: 0, dmg: '1d2-4', crit: [20, 2], dmgType: 'perforante' }],
  space: 1, reach: 0, special: [],
  saves: { fort: 2, ref: 4, vol: 0 },
  abilities: { fue: 1, des: 18, con: 10, int: 1, sab: 10, car: 2 },
  skills: { esconderse: 16, avistar: 2 },
  feats: [], cr: 1 / 10, treasure: 'ninguno', alignment: 'siempre neutral',
  ...extra,
});

Object.assign(CREATURES, {
  rana: critter('rana', 'la', '\'', '#5c4', 'rana', {
    traits: ['nadar'], wary: 3, speed: { land: 20, swim: 20 },
    attacks: [{ name: 'lengua', verb: 'lanza la lengua a', bonus: 0, dmg: '1d2-4', crit: [20, 2], dmgType: 'contundente' }],
    skills: { esconderse: 14, saltar: 10, avistar: 2, nadar: 8 },
    environment: 'pantanos y orillas de agua dulce', organization: 'solitario o coro (2–6)',
  }),
  cangrejo: critter('cangrejo', 'el', 'x', '#e63', 'cangrejo', {
    traits: ['nadar'], speed: { land: 15, swim: 15 },
    ac: { total: 18, size: 2, dex: 2, natural: 4, touch: 14, flat: 16 },
    attacks: [{ name: 'pinza', verb: 'pellizca', bonus: 0, dmg: '1d2-3', crit: [20, 2], dmgType: 'contundente' }],
    abilities: { fue: 3, des: 14, con: 12, int: 1, sab: 10, car: 2 },
    environment: 'costas marinas', organization: 'solitario o colonia (2–8)',
  }),
  mariposa: critter('mariposa', 'la', '`', '#e8e', 'mariposa', {
    wary: 1, speed: { land: 30, fly: 30 },
    attacks: [{ name: 'aleteo', verb: 'aletea contra', bonus: -5, dmg: '1d2-4', crit: [20, 2], dmgType: 'contundente' }],
    environment: 'praderas y bosques templados', organization: 'solitario o nube (2–8)',
  }),
  mosca: critter('mosca', 'la', '`', '#999', 'mosca', {
    wary: 1, speed: { land: 40, fly: 40 },
    ac: { total: 18, size: 2, dex: 6, touch: 18, flat: 12 },
    attacks: [{ name: 'picadura', verb: 'pica', bonus: 0, dmg: '1d2-4', crit: [20, 2], dmgType: 'perforante' }],
    abilities: { fue: 1, des: 22, con: 8, int: 1, sab: 10, car: 2 },
    environment: 'pantanos, sabanas y donde haya carroña', organization: 'enjambre (3–8)',
  }),
  // Supervivencia y agricultura, fase 7. Adaptado: ficha de la mosca (la abeja común no está en el Manual de Monstruos 3.5).
  // Vuelan alrededor de los panales (`near` en CRITTERS); son asustadizas, como los demás critters.
  abeja: critter('abeja', 'la', '`', '#fc4', 'abeja', {
    wary: 1, speed: { land: 30, fly: 30 },
    ac: { total: 18, size: 2, dex: 6, touch: 18, flat: 12 },
    attacks: [{ name: 'aguijón', verb: 'pica', bonus: 0, dmg: '1d2-4', crit: [20, 2], dmgType: 'perforante' }],
    abilities: { fue: 1, des: 22, con: 8, int: 1, sab: 10, car: 2 },
    environment: 'bosques y praderas templados, junto a sus panales', organization: 'enjambre (2–5)',
  }),
});

// Peces (pesca, fase 2): adaptados (no están en el Manual de Monstruos 3.5). Viven en el agua de su `waters`, se
// esconden en la profunda y huyen de la gente; con carnada de su `eats` se acercan al anzuelo (fishingSystem).
// Aparecen por bioma con su propio cupo (FISH en fauna.js). Al pescarlos (o matarlos) dejan el pez entero (su cadáver),
// que se despieza con cuchillo y da pescado.
// Grados, fase 5.2b: cada pez tiene su grado (`grade`) y su fishDc es la del grado (GRADE_DC de dnd.js, copiada: dnd.js importa
// items.js, que importa este módulo; si cambia GRADE_DC, cambiar la copia, como en farming.js).
const FISH_DC = { novato: 10, aprendiz: 17, experto: 22, maestro: 27 };
const fish = (name, plural, color, size, waters, eats, grade, extra) => ({
  name, article: 'el', glyph: '<', color, perception: 8, traits: ['acuatico'], waters, eats, grade, fishDc: FISH_DC[grade],
  diet: 'insectivoro', temper: 'asustadizo', wary: 3, prey: [], pack: false, courage: 1, hungerMin: 10,
  meat: size === 'pequeño' ? 2 : 1, meatItem: 'pescado', hide: 0, bone: 0, corpse: [name, plural],
  size, type: 'animal', hd: size === 'pequeño' ? '1d8' : '1d4', hpAvg: size === 'pequeño' ? 4 : 2, init: 3,
  speed: { land: 30, swim: 30 },
  ac: size === 'pequeño' ? { total: 14, size: 1, dex: 3, touch: 14, flat: 11 } : { total: 15, size: 2, dex: 3, touch: 15, flat: 12 },
  bab: 0, grapple: size === 'pequeño' ? -8 : -14,
  attacks: [{ name: 'mordisco', verb: 'muerde', bonus: 0, dmg: '1d2-4', crit: [20, 2], dmgType: 'perforante' }],
  space: size === 'pequeño' ? 5 : 2.5, reach: 0, special: [],
  saves: { fort: 2, ref: 5, vol: 0 },
  abilities: { fue: 4, des: 16, con: 10, int: 1, sab: 10, car: 2 },
  skills: { esconderse: size === 'pequeño' ? 10 : 14, avistar: 4, nadar: 16 },
  feats: [], cr: 1 / 8, treasure: 'ninguno', alignment: 'siempre neutral',
  environment: 'agua', organization: 'solitario o banco (2–6)',
  ...extra,
});
const RIVER = ['r', 'a', 'v'], STILL = ['l', 'z'], SEA = ['w'];

Object.assign(CREATURES, {
  trucha: fish('trucha', 'truchas', '#c96', 'diminuto', RIVER, ['gusano', 'mosca', 'mariposa', 'abeja'], 'novato'),
  salmon: fish('salmón', 'salmones', '#f86', 'pequeño', RIVER, ['camaron', 'mosca'], 'aprendiz'),
  carpa: fish('carpa', 'carpas', '#ca6', 'pequeño', [...STILL, 'r'], ['gusano', 'caracol'], 'novato'),
  bagre: fish('bagre', 'bagres', '#875', 'pequeño', [...STILL, 'r'], ['gusano', 'rana', 'camaron'], 'aprendiz'),
  anguila: fish('anguila', 'anguilas', '#664', 'diminuto', [...STILL, 'r'], ['gusano', 'camaron'], 'aprendiz'),
  perca: fish('perca', 'percas', '#9b5', 'diminuto', ['l', 'r'], ['gusano', 'mosca', 'camaron'], 'novato'),
  lucio: fish('lucio', 'lucios', '#7a6', 'pequeño', ['l', 'r'], ['rana', 'mosca'], 'aprendiz'),
  caballa: fish('caballa', 'caballas', '#6ac', 'diminuto', SEA, ['camaron', 'mejillon'], 'novato'),
  lubina: fish('lubina', 'lubinas', '#abc', 'pequeño', SEA, ['cangrejo', 'camaron'], 'aprendiz'),
  bacalao: fish('bacalao', 'bacalaos', '#998', 'pequeño', SEA, ['mejillon', 'cangrejo'], 'aprendiz'),
  // Grados, fase 5.2b: el pez del experto y el del maestro. El esturión vive en lagos y ríos fríos, da más pescado y su
  // caviar (`yields`, lo suma butcherYields). El atún, solo en el mar y escaso, es Mediano: adaptado de la ficha del tiburón
  // Mediano del Manual de Monstruos 3.5 (3d8+3, CA 15, mordisco +4 1d6+1, nadar 60), sin atacar (asustadizo como todo pez).
  esturion: fish('esturión', 'esturiones', '#889', 'pequeño', ['l', 'r'], ['gusano', 'caracol', 'camaron'], 'experto',
    { meat: 3, yields: { caviar: 1 }, corpseCost: '2 po' }),
  atun: fish('atún', 'atunes', '#46a', 'pequeño', SEA, ['camaron', 'cangrejo'], 'maestro', {
    size: 'mediano', meat: 4, corpseCost: '3 po', hd: '3d8+3', hpAvg: 16, init: 6, speed: { land: 40, swim: 60 }, // en su agua nada a `swim` (#14: msPerStep)
    ac: { total: 15, size: 0, dex: 2, natural: 3, touch: 12, flat: 13 }, grapple: 3, space: 5, reach: 5,
    attacks: [{ name: 'mordisco', verb: 'muerde', bonus: 4, dmg: '1d6+1', crit: [20, 2], dmgType: 'perforante' }],
    saves: { fort: 4, ref: 5, vol: 2 }, abilities: { fue: 13, des: 15, con: 13, int: 1, sab: 12, car: 2 },
    skills: { esconderse: 6, avistar: 6, nadar: 8 }, cr: 1,
  }),
});

// Ciudad, fase 3: vendedores de la ciudad de arranque. Adaptado: ficha del experto humano de nivel 6 (Guía del Dungeon
// Master 3.5, PNJ; un artesano veterano): 6d6 PG, CA 13 (armadura de cuero, Des 12), garrote; aguantan unos cuantos golpes
// mientras huyen (la guardia, fase 4, los protege). No son animales (no se domestican) y no dejan cadáver (meat 0).
//   npc   de la ciudad: aparece en su puesto del plano (world/town.js, punto con su misma clave), se queda ahí (regla `puesto`
//         en BEHAVIOR), faunaSystem no lo borra y reaparece cada día de juego si murió (game.js). Vende lo de su cofre
//         (rules/shops.js). Asustadizo con `wary` 0: no huye de quien se acerca, sí de quien lo ataca. Dieta `insectivoro`: no
//         come nada del suelo (como los critters).
//   Vida de los NPC, fase 1: tienen hambre dos veces por día de juego (hungerMin = medio DAY_MS) y se cansan atendiendo
//         (FATIGUE.npcWork): comen y duermen en la taberna (regla `taberna` en BEHAVIOR) y pagan el plato de su bolsa.
//   Vida de los NPC, fase 2: tienen nombre (rules/names.js) y `fem`, su oficio en femenino (para las mujeres).
const vendor = (name, color, fem) => ({
  name, fem, article: 'el', glyph: '@', color, perception: 10, traits: [], npc: true, vendor: true,
  witness: true, // da la voz: si nota un crimen, grita y llama a la guardia (componente Witness)
  diet: 'insectivoro', temper: 'asustadizo', wary: 0, prey: [], pack: false, courage: 1, hungerMin: DAY_MS / 2 / 60_000, meat: 0,
  size: 'mediano', type: 'humanoide (humano)', hd: '6d6+6', hpAvg: 27, init: 1,
  speed: { land: 30 },
  ac: { total: 13, size: 0, dex: 1, natural: 0, armor: 2, touch: 11, flat: 12 },
  bab: 4, grapple: 5,
  attacks: [{ name: 'garrote', verb: 'golpea con su garrote', bonus: 5, dmg: '1d6+1', crit: [20, 2], dmgType: 'contundente' }],
  space: 5, reach: 5, special: [],
  saves: { fort: 3, ref: 3, vol: 6 },
  abilities: { fue: 12, des: 12, con: 12, int: 12, sab: 12, car: 12 },
  skills: { avistar: 6, escuchar: 6 },
  feats: ['Dureza', 'Alerta'], cr: 3, treasure: 'su cofre', alignment: 'cualquiera',
  environment: 'ciudad', organization: 'solitario',
});
// Ciudad, fase 4: la guardia. Adaptado: ficha del guerrero humano de nivel 15 (Guía del Dungeon Master 3.5, PNJ) con armadura
// completa, escudo pesado de acero y espada larga de gran calidad; velocidad 30 (no 20 por la armadura) para que puedan
// perseguir. Épicos: casi nadie puede con ellos, pero no son invulnerables (decisión del usuario); si mueren, reaparecen al día
// siguiente. guard: persigue a los buscados (regla `justicia` en BEHAVIOR, world.wanted) y los apresa o los ejecuta; si no,
// patrulla (deambula a `territory` de su puesto). Defensivo: si lo atacan, pelea. guardian: 'town' (componente Guardian, regla
// `proteger`): ataca a las criaturas hostiles o que atacan a la gente (personas, NPC, mascotas) en la ciudad y GUARD_ZONE alrededor. Vida de los NPC, fase 1: como los vendedores,
// tienen hambre y se cansan patrullando; comen y duermen en la taberna por turnos (regla `taberna`) y la comida la paga el garito.
//   alguacil: el guardia del garito, un vendedor más (vende lo confiscado, de su cofre).
Object.assign(CREATURES, {
  guardia: {
    name: 'guardia', fem: 'guardia', article: 'el', glyph: '@', color: '#68f', perception: 20, traits: [], npc: true, guard: true, guardian: 'town',
    diet: 'insectivoro', temper: 'defensivo', prey: [], pack: false, courage: 0, hungerMin: DAY_MS / 2 / 60_000, meat: 0, territory: 22,
    size: 'mediano', type: 'humanoide (humano)', hd: '15d8+60', hpAvg: 127, init: 5,
    speed: { land: 30 },
    ac: { total: 21, size: 0, dex: 1, natural: 0, armor: 8, shield: 2, touch: 11, flat: 20 },
    bab: 15, grapple: 19,
    attacks: [{ name: 'espada larga', verb: 'golpea con su espada larga', bonus: 21, dmg: '1d8+6', crit: [19, 2], dmgType: 'cortante' }],
    space: 5, reach: 5, special: ['ataque completo +21/+16/+11 en el Manual (aquí uno por asalto)'],
    saves: { fort: 13, ref: 6, vol: 6 },
    abilities: { fue: 18, des: 12, con: 18, int: 10, sab: 13, car: 10 },
    skills: { avistar: 12, escuchar: 12, intimidar: 10 },
    feats: ['Dureza', 'Alerta', 'Soltura con un arma (espada larga)', 'Iniciativa mejorada', 'Ataque poderoso', 'Hendedura'],
    environment: 'ciudad', organization: 'patrulla (2)', cr: 14, treasure: 'ninguno', alignment: 'legal neutral',
  },
  alguacil: vendor('alguacil', '#89f', 'alguacila'),
  tabernero: vendor('tabernero', '#fc6', 'tabernera'),
  herrero: vendor('herrero', '#f84', 'herrera'),
  carpintero: vendor('carpintero', '#c95', 'carpintera'),
  curtidor: vendor('curtidor', '#a86', 'curtidora'),
  buhonero: vendor('buhonero', '#6cf', 'buhonera'),
  // Vida de los NPC, fase 6: el bardo de la taberna. Canta rumores junto al hogar (regla `bardo`); vive de las propinas y del
  // sueldo (su bolsa en memoria, componente Purse). Adaptado: bardo humano de nivel 6 (Guía del Dungeon Master 3.5, PNJ), como el
  // experto 6 de los vendedores: 6d6+6 PG, CA 15 (cuero tachonado +3, Des +2), estoque +6 (BAB +4, Des +2 con Sutileza).
  bardo: {
    ...vendor('bardo', '#d7f', 'barda'), vendor: false, bard: true, treasure: 'su bolsa',
    ac: { total: 15, size: 0, dex: 2, natural: 0, armor: 3, touch: 12, flat: 13 },
    attacks: [{ name: 'estoque', verb: 'pincha con su estoque', bonus: 6, dmg: '1d6', crit: [18, 2], dmgType: 'perforante' }],
    special: ['música de bardo', 'saber de bardo'],
    abilities: { fue: 10, des: 14, con: 12, int: 12, sab: 10, car: 16 },
    skills: { interpretar: 12, diplomacia: 10, saber: 8, avistar: 4, escuchar: 6 },
    feats: ['Soltura con una habilidad (Interpretar)', 'Sutileza con las armas', 'Persuasivo'], cr: 6,
  },
  // Supervivencia, fase 2: el sacerdote del templo. Se queda junto al altar (regla `templo`) y cura enfermedades por CURE_PC
  // (traits.js: el precio de «quitar enfermedad» de D&D 3.5) que van a su bolsa (en memoria, componente Purse, como el bardo);
  // come y duerme en la taberna como los demás. Adaptado: clérigo humano de nivel 5 (Guía del Dungeon Master 3.5, PNJ; nivel
  // de lanzador de «quitar enfermedad»): 5d8+5 PG, CA 16 (cota de escamas +4, escudo pesado +2), maza pesada +4 (BAB +3, Fue +1).
  sacerdote: {
    ...vendor('sacerdote', '#ffd', 'sacerdotisa'), vendor: false, priest: true, treasure: 'su bolsa',
    hd: '5d8+5', hpAvg: 27, init: 0,
    ac: { total: 16, size: 0, dex: 0, natural: 0, armor: 6, touch: 10, flat: 16 },
    bab: 3, grapple: 4,
    attacks: [{ name: 'maza pesada', verb: 'golpea con su maza', bonus: 4, dmg: '1d8+1', crit: [20, 2], dmgType: 'contundente' }],
    special: ['expulsar muertos vivientes', 'conjuros (quitar enfermedad)'],
    saves: { fort: 5, ref: 1, vol: 7 },
    abilities: { fue: 12, des: 10, con: 12, int: 10, sab: 15, car: 13 },
    skills: { concentracion: 9, sanar: 10, avistar: 2, escuchar: 2 },
    feats: ['Soltura con una habilidad (Sanar)', 'Dureza', 'Expulsión adicional'], cr: 5,
  },
  // Vida de los NPC, fase 4: el cazador de la ciudad. Sin puesto ni cofre: caza con arco (el primer ataque es el cuerpo a
  // cuerpo; el de `ranged` lo dispara la IA a distancia, en casillas) y lleva lo que caza en las alforjas de su perro.
  // Adaptado: explorador humano de nivel 6, estilo de combate arquería (Guía del Dungeon Master 3.5, PNJ; como el experto de
  // nivel 6 de los vendedores y el guerrero de nivel 15 del guardia). 6d8+12 PG, CA 16 (cuero tachonado, Des 16), BAB +6.
  // Arco largo compuesto (+1 Fue) obra maestra: +6 BAB +3 Des +1 obra maestra +1 Soltura = +11; con Disparo rápido, dos flechas
  // por asalto a +9 (`shots`). Enemigo predilecto (animales): +2 al daño (1d8+1+2). Incremento de 110 pies = 22 casillas.
  // Disparo preciso: sin el −4 por disparar a alguien trabado en cuerpo a cuerpo (su perro suele estar al lado de la presa).
  cazador: {
    ...vendor('cazador', '#7b5', 'cazadora'), vendor: false, hunter: true, treasure: 'su bolsa',
    perception: 20, temper: 'defensivo', courage: 0,
    prey: ['conejo', 'ciervo', 'jabali', 'pato', 'perdiz', 'paloma', 'gorrion', 'gallina', 'nandu'],
    hd: '6d8+12', hpAvg: 39, init: 3,
    ac: { total: 16, size: 0, dex: 3, natural: 0, armor: 3, touch: 13, flat: 13 },
    bab: 6, grapple: 7,
    attacks: [
      { name: 'espada corta', verb: 'acuchilla con su espada corta', bonus: 7, dmg: '1d6+1', crit: [19, 2], dmgType: 'perforante' },
      { name: 'arco largo compuesto', verb: 'dispara', bonus: 9, dmg: '1d8+3', crit: [20, 3], dmgType: 'perforante', ranged: { inc: 22, max: 30, ammo: 'flechas', shots: 2 } },
    ],
    special: ['enemigo predilecto (animales) +2', 'Disparo rápido: dos flechas por asalto (+9/+9)', 'empatía salvaje', 'rastrear'],
    saves: { fort: 7, ref: 8, vol: 3 },
    abilities: { fue: 13, des: 16, con: 14, int: 10, sab: 12, car: 8 },
    skills: { avistar: 10, escuchar: 10, esconderse: 12, moverse_sigilosamente: 12, supervivencia: 10 },
    feats: ['Rastrear', 'Aguante', 'Disparo a bocajarro', 'Disparo preciso', 'Soltura con un arma (arco largo)', 'Disparo rápido', 'Disparo múltiple'],
    cr: 6, alignment: 'neutral bueno',
  },
});

// Issue #8: maniquíes de práctica, solo por comando (/maniqui, mod o admin; no están en FAUNA). Adaptado: ficha del objeto
// animado Mediano del Manual de Monstruos 3.5 (constructo: d10 por DG + 20 PG por ser Mediano, golpe 1d6), con DG y CA que
// acompañan al nivel del jugador en 5 grados (DUMMY_GRADES). No se mueven, no atacan ni huyen y siempre están hostiles (el
// ataque automático los elige): regla `maniqui`, la primera de BEHAVIOR. Sin carne: no dejan cadáver.
export const DUMMY_GRADES = ['principiante', 'novato', 'experto', 'maestro', 'gran_maestro'];
const dummy = (grade, hd, hpAvg, ac, cr) => ({
  name: `maniquí ${grade.replace('_', ' ')}`, article: 'el', glyph: 'Y', color: '#c96', perception: 0, dummy: true,
  traits: [], diet: 'insectivoro', temper: 'asustadizo', prey: [], pack: false, courage: 1, hungerMin: 1e9, meat: 0,
  size: 'mediano', type: 'constructo', hd, hpAvg, init: 0, speed: { land: 30 },
  ac: { total: ac, size: 0, dex: 0, natural: ac - 10, armor: 0, touch: 10, flat: ac },
  bab: 0, grapple: 0,
  attacks: [{ name: 'golpe', verb: 'golpea', bonus: 0, dmg: '1d6', crit: [20, 2], dmgType: 'contundente' }],
  space: 5, reach: 5, special: ['práctica: no se mueve, no ataca ni huye'],
  saves: { fort: 0, ref: 0, vol: 0 }, abilities: { fue: 12, des: 10, con: 10, int: 1, sab: 1, car: 1 },
  skills: {}, feats: [], environment: 'solo por comando (/maniqui)', organization: 'solitario', cr, treasure: 'ninguno', alignment: 'siempre neutral',
});
// Grado = nivel del jugador al que acompaña: 1, 5, 10, 15 y 20 (DG = nivel; CA = 10 + 4 por grado: el ataque de un jugador de ese
// nivel le pega más o menos la mitad de las veces).
Object.assign(CREATURES, {
  maniqui_principiante: dummy('principiante', '1d10+20', 25, 10, 1 / 4),
  maniqui_novato: dummy('novato', '5d10+20', 47, 14, 3),
  maniqui_experto: dummy('experto', '10d10+20', 75, 18, 7),
  maniqui_maestro: dummy('maestro', '15d10+20', 102, 22, 11),
  maniqui_gran_maestro: dummy('gran_maestro', '20d10+20', 130, 26, 15),
});

// Guaridas de monstruos (épica #70, G1): los kobolds del campamento (world/lairs.js). Los dos salen de la ficha del kobold.
// Hondero: el kobold del Manual de Monstruos con su honda (+3 a distancia: ataque base +1, Des +1, Pequeño +1; 1d3 de honda
// Pequeña; incremento de 50 pies = 10 casillas). Adaptado: el jefe es un kobold con 2 niveles más de guerrero (3 DG, ataque
// base +3, cuero tachonado y escudo ligero: CA 17), VD 1.
Object.assign(CREATURES, {
  kobold_hondero: {
    ...CREATURES.kobold, name: 'kobold hondero', traits: [...CREATURES.kobold.traits, 'tirador'], // G4a2
    attacks: [
      { name: 'lanza', verb: 'ataca con su lanza', bonus: 1, dmg: '1d6-1', crit: [20, 3], dmgType: 'perforante' },
      { name: 'honda', verb: 'le arroja una piedra con su honda', bonus: 3, dmg: '1d3', crit: [20, 2], dmgType: 'contundente', ranged: { inc: 10, max: 20, ammo: 'piedras_de_honda' } },
    ],
    loot: [['honda', 1], ['piedras_de_honda', 10], ['cuero', 1]],
  },
  kobold_jefe: {
    ...CREATURES.kobold, name: 'jefe kobold', color: '#f66', courage: 0.15,
    hd: '3d8+3', hpAvg: 16,
    ac: { total: 17, size: 1, dex: 1, natural: 1, armor: 3, shield: 1, touch: 12, flat: 16 },
    bab: 3, grapple: -2,
    attacks: [{ name: 'lanza', verb: 'ataca con su lanza', bonus: 4, dmg: '1d6', crit: [20, 3], dmgType: 'perforante' }],
    saves: { fort: 4, ref: 2, vol: 0 },
    abilities: { fue: 11, des: 13, con: 12, int: 10, sab: 9, car: 10 },
    feats: ['Alerta', 'Soltura con un arma (lanza)'],
    organization: 'jefe de una banda', cr: 1, treasure: 'la llave del cofre del campamento',
    loot: [['lanza', 1], ['cuero_tachonado', 1], ['escudo_ligero_de_madera', 1]],
  },
  // G2: el minero de la mina kobold (cueva). Los kobolds del Manual de Monstruos son mineros (Oficio (minero) +2). Adaptado: ficha
  // del kobold con un pico ligero Pequeño (1d3, ×4) en lugar de la lanza; `miner`: pica las vetas de su cueva (componente Miner).
  kobold_minero: {
    ...CREATURES.kobold, name: 'kobold minero', miner: true,
    attacks: [{ name: 'pico', verb: 'ataca con su pico', bonus: 1, dmg: '1d3-1', crit: [20, 4], dmgType: 'perforante' }],
    loot: [['pico_ligero', 1], ['cuero', 1]],
  },
  // #90: el leñador del campamento maderero kobold. Adaptado: ficha del kobold con una hachuela Pequeña (1d4, ×3) en lugar de la
  // lanza; `miner`: tala los árboles de su guarida (componente Miner).
  kobold_lenador: {
    ...CREATURES.kobold, name: 'kobold leñador', miner: true,
    attacks: [{ name: 'hachuela', verb: 'ataca con su hachuela', bonus: 1, dmg: '1d4-1', crit: [20, 3], dmgType: 'cortante' }],
    loot: [['hachuela', 1], ['cuero', 1]],
  },
  // G3b1 (#80): el campamento goblin. Goblin del Manual de Monstruos 3.5 (VD 1/3): Pequeño, 1d8+1, cuero y escudo ligero (CA 15),
  // lucero del alba +2 (1d6 de Pequeño). Sin sensibilidad a la luz: despiertos de día (sin `active`: descansan de noche).
  goblin: {
    name: 'goblin', article: 'el', glyph: 'g', color: '#7b4', perception: 12,
    traits: [],
    diet: 'omnivoro', temper: 'hostil', prey: ['conejo', 'ciervo', 'jabali', 'perdiz'], pack: true, courage: 0.35, hungerMin: 10, meat: 0, drinks: true,
    loot: [['lucero_del_alba', 1], ['cuero', 1], ['escudo_ligero_de_madera', 1]], hoard: true,
    size: 'pequeño', type: 'humanoide (goblinoide)', hd: '1d8+1', hpAvg: 5, init: 1,
    speed: { land: 30 },
    ac: { total: 15, size: 1, dex: 1, armor: 2, shield: 1, touch: 12, flat: 14 },
    bab: 1, grapple: -3,
    attacks: [{ name: 'lucero del alba', verb: 'ataca con su lucero del alba', bonus: 2, dmg: '1d6', crit: [20, 2], dmgType: 'contundente y perforante' }],
    space: 5, reach: 5,
    special: ['visión en la oscuridad 60 pies'],
    saves: { fort: 3, ref: 1, vol: -1 },
    abilities: { fue: 11, des: 13, con: 12, int: 10, sab: 9, car: 6 },
    skills: { esconderse: 5, escuchar: 2, moverse_sigilosamente: 5, montar: 4, avistar: 2 },
    feats: ['Alerta'],
    environment: 'colinas templadas', organization: 'banda (4–9), con lobos o huargos',
    cr: 1 / 3, treasure: 'estándar', alignment: 'normalmente neutral malvado',
  },
});
// Adaptado: el arquero es el goblin con arco corto Pequeño (1d4, ×3; +3 a distancia: base +1, Des +1, Pequeño +1; incremento
// de 60 pies = 12 casillas). El jefe, como el jefe kobold: 2 niveles más de guerrero (3 DG, base +3, cuero tachonado y
// escudo: CA 17), VD 1.
Object.assign(CREATURES, {
  goblin_arquero: {
    ...CREATURES.goblin, name: 'goblin arquero', traits: [...CREATURES.goblin.traits, 'tirador'], // G4a2
    attacks: [
      { name: 'lucero del alba', verb: 'ataca con su lucero del alba', bonus: 2, dmg: '1d6', crit: [20, 2], dmgType: 'contundente y perforante' },
      { name: 'arco corto', verb: 'le dispara una flecha', bonus: 3, dmg: '1d4', crit: [20, 3], dmgType: 'perforante', ranged: { inc: 12, max: 24, ammo: 'flechas' } },
    ],
    loot: [['arco_corto', 1], ['flechas', 10], ['cuero', 1]],
  },
  goblin_jefe: {
    ...CREATURES.goblin, name: 'jefe goblin', color: '#9d5', courage: 0.15,
    hd: '3d8+3', hpAvg: 16,
    ac: { total: 17, size: 1, dex: 1, armor: 3, shield: 2, touch: 12, flat: 16 },
    bab: 3, grapple: -1,
    attacks: [{ name: 'lucero del alba', verb: 'ataca con su lucero del alba', bonus: 4, dmg: '1d6+1', crit: [20, 2], dmgType: 'contundente y perforante' }],
    saves: { fort: 4, ref: 2, vol: 0 },
    abilities: { fue: 13, des: 13, con: 12, int: 10, sab: 9, car: 8 },
    feats: ['Alerta', 'Soltura con un arma (lucero del alba)'],
    organization: 'jefe de una banda', cr: 1, treasure: 'la llave del cofre del campamento',
    loot: [['lucero_del_alba', 1], ['cuero_tachonado', 1], ['escudo_ligero_de_madera', 1]],
  },
  // #90: el leñador del campamento maderero goblin. Adaptado: ficha del goblin con una hachuela Pequeña (1d4, ×3) en lugar del
  // lucero del alba; `miner`: tala los árboles de su guarida.
  goblin_lenador: {
    ...CREATURES.goblin, name: 'goblin leñador', miner: true,
    attacks: [{ name: 'hachuela', verb: 'ataca con su hachuela', bonus: 2, dmg: '1d4', crit: [20, 3], dmgType: 'cortante' }],
    loot: [['hachuela', 1], ['cuero', 1], ['escudo_ligero_de_madera', 1]],
  },
  // Huargo (Worg, Manual de Monstruos 3.5, VD 2): bestia mágica Mediana, 4d10+8, mordisco +7 (1d6+4) con derribo. Anda con los
  // goblins (despierto de día con ellos) y monta guardia en la entrada del campamento.
  huargo: {
    name: 'huargo', article: 'el', glyph: 'W', color: '#776', perception: 14,
    traits: ['olfato', 'derribo'],
    diet: 'carnivoro', temper: 'hostil', prey: ['ciervo', 'conejo', 'jabali', 'rata', 'caballo'], huntsPeople: true, pack: true, courage: 0.2, hungerMin: 5, meat: 4,
    size: 'mediano', type: 'bestia mágica', hd: '4d10+8', hpAvg: 30, init: 2,
    speed: { land: 50 },
    ac: { total: 14, dex: 2, natural: 2, touch: 12, flat: 12 },
    bab: 4, grapple: 7,
    attacks: [{ name: 'mordisco', verb: 'muerde', bonus: 7, dmg: '1d6+4', crit: [20, 2], dmgType: 'perforante' }],
    space: 5, reach: 5,
    special: ['derribo (ataque especial)', 'visión en la oscuridad 60 pies', 'visión en la penumbra', 'olfato'],
    saves: { fort: 6, ref: 6, vol: 3 },
    abilities: { fue: 17, des: 15, con: 15, int: 6, sab: 14, car: 10 },
    skills: { esconderse: 4, escuchar: 6, moverse_sigilosamente: 6, avistar: 6, supervivencia: 2 },
    feats: ['Alerta', 'Rastrear (extra)'],
    environment: 'llanuras templadas', organization: 'solitario, pareja o manada (6–11)',
    cr: 2, treasure: '1/10 de monedas, 50 % de bienes y objetos', alignment: 'normalmente neutral malvado',
  },
});

// G4a (#86): tanda 2 (nivel 5–10). Humanoides de aldea con `doors` (abren puertas como la gente de la ciudad: canEnter/tryStep),
// `hoard`, `drinks` y su `prey` para salir a cazar. Los leñadores y mineros llevan `miner` (componente Miner: trabajan los
// recursos del plano, vetas o árboles).
// Gnoll (Manual de Monstruos 3.5, VD 1): Mediano, 2d8+2, cuero y escudo pesado (CA 15), hacha de batalla +3 (1d8+2, ×3) o arco
// largo +1 (1d8, ×3). Adaptado: activos de noche (cazan de noche con sus hienas). El jefe, +2 niveles de guerrero (como los otros).
// G4a2 (rol de combate): rodean con sus hienas para flanquear y rematan al caído.
const GNOLL = {
  name: 'gnoll', article: 'el', glyph: 'G', color: '#ca6', perception: 13,
  traits: ['rodear', 'rematador'],
  diet: 'carnivoro', temper: 'hostil', prey: ['ciervo', 'jabali', 'conejo', 'camello', 'bisonte'], pack: true, courage: 0.3, hungerMin: 10, meat: 0,
  drinks: true, doors: true, active: 'noche', hoard: true,
  loot: [['hacha_de_batalla', 1], ['cuero', 1], ['escudo_pesado_de_madera', 1]],
  size: 'mediano', type: 'humanoide (gnoll)', hd: '2d8+2', hpAvg: 11, init: 0,
  speed: { land: 30 },
  ac: { total: 15, natural: 1, armor: 2, shield: 2, touch: 10, flat: 15 },
  bab: 1, grapple: 3,
  attacks: [{ name: 'hacha de batalla', verb: 'ataca con su hacha de batalla', bonus: 3, dmg: '1d8+2', crit: [20, 3], dmgType: 'cortante' }],
  space: 5, reach: 5,
  special: ['visión en la oscuridad 60 pies'],
  saves: { fort: 4, ref: 0, vol: 0 },
  abilities: { fue: 15, des: 10, con: 13, int: 8, sab: 11, car: 8 },
  skills: { escuchar: 2, avistar: 3 },
  feats: ['Ataque poderoso'],
  environment: 'llanuras templadas', organization: 'banda (10–100) con 5–8 hienas',
  cr: 1, treasure: 'estándar', alignment: 'normalmente caótico malvado',
};
// Orco (Manual de Monstruos 3.5, guerrero 1, VD 1/2): 1d8+1, cuero tachonado (CA 13), sensibilidad a la luz (activo de noche).
// Adaptado: gran hacha +4 (1d12+4, ×3) en lugar del alfanje (no hay alfanje entre los objetos). Jabalinero: jabalina +1 (1d6+3,
// incremento 30 pies = 6 casillas). Jefe: +2 niveles de guerrero, camisote de mallas.
// G4a2 (rol de combate, de la casa): furia de bárbaro (TRAITS.furia).
const ORC = {
  name: 'orco', article: 'el', glyph: 'o', color: '#8a5', perception: 11,
  traits: ['furia'],
  diet: 'omnivoro', temper: 'hostil', prey: ['ciervo', 'jabali', 'conejo', 'bisonte'], pack: true, courage: 0.3, hungerMin: 10, meat: 0,
  drinks: true, doors: true, active: 'noche', hoard: true,
  loot: [['gran_hacha', 1], ['cuero_tachonado', 1]],
  size: 'mediano', type: 'humanoide (orco)', hd: '1d8+1', hpAvg: 5, init: 0,
  speed: { land: 30 },
  ac: { total: 13, armor: 3, touch: 10, flat: 13 },
  bab: 1, grapple: 4,
  attacks: [{ name: 'gran hacha', verb: 'ataca con su gran hacha', bonus: 4, dmg: '1d12+4', crit: [20, 3], dmgType: 'cortante' }],
  space: 5, reach: 5,
  special: ['visión en la oscuridad 60 pies', 'sensibilidad a la luz'],
  saves: { fort: 3, ref: 0, vol: -2 },
  abilities: { fue: 17, des: 11, con: 12, int: 8, sab: 7, car: 6 },
  skills: { escuchar: 1, avistar: 1 },
  feats: ['Alerta'],
  environment: 'colinas templadas', organization: 'banda (10–100), con lobos (de la casa)',
  cr: 1 / 2, treasure: 'estándar', alignment: 'normalmente caótico malvado',
};
// Osgo (bugbear, Manual de Monstruos 3.5, VD 2): goblinoide Mediano, 3d8+3, cuero y escudo ligero (CA 17), lucero del alba +5
// (1d8+2), muy sigiloso (Moverse sigilosamente +6, Esconderse +4), olfato. Sin `active`: despiertos de día, como los goblins.
// G4a2 (rol de combate: pícaro, como los osgos con niveles de pícaro del manual): ataque furtivo +2d6, embosca en sigilo con la
// alarma y le roba al que duerme cerca (Juego de manos +6, de la casa).
const BUGBEAR = {
  name: 'osgo', article: 'el', glyph: 'b', color: '#a64', perception: 14,
  traits: ['olfato', 'furtivo', 'ladron'],
  diet: 'omnivoro', temper: 'hostil', prey: ['ciervo', 'jabali', 'conejo', 'perdiz'], pack: true, courage: 0.25, hungerMin: 10, meat: 0,
  drinks: true, doors: true, hoard: true,
  loot: [['lucero_del_alba_hierro', 1], ['cuero', 1], ['escudo_ligero_de_madera', 1]],
  size: 'mediano', type: 'humanoide (goblinoide)', hd: '3d8+3', hpAvg: 16, init: 1,
  speed: { land: 30 },
  ac: { total: 17, dex: 1, natural: 3, armor: 2, shield: 1, touch: 11, flat: 16 },
  bab: 2, grapple: 4,
  attacks: [{ name: 'lucero del alba', verb: 'ataca con su lucero del alba', bonus: 5, dmg: '1d8+2', crit: [20, 2], dmgType: 'contundente y perforante' }],
  space: 5, reach: 5,
  special: ['visión en la oscuridad 60 pies', 'olfato'],
  saves: { fort: 2, ref: 4, vol: 1 },
  abilities: { fue: 15, des: 12, con: 13, int: 10, sab: 10, car: 9 },
  skills: { trepar: 3, esconderse: 4, escuchar: 4, moverse_sigilosamente: 6, avistar: 4, juego_de_manos: 6 },
  feats: ['Alerta', 'Soltura con un arma (lucero del alba)'],
  environment: 'montañas templadas', organization: 'banda (2–4), tribu (11–20)',
  cr: 2, treasure: 'estándar', alignment: 'normalmente caótico malvado',
};
const AXE = { name: 'hacha de batalla', verb: 'ataca con su hacha de batalla', crit: [20, 3], dmgType: 'cortante' };
Object.assign(CREATURES, {
  gnoll: GNOLL,
  gnoll_arquero: {
    ...GNOLL, name: 'gnoll arquero', traits: [...GNOLL.traits, 'tirador'],
    attacks: [
      { ...AXE, bonus: 3, dmg: '1d8+2' },
      { name: 'arco largo', verb: 'le dispara una flecha', bonus: 1, dmg: '1d8', crit: [20, 3], dmgType: 'perforante', ranged: { inc: 20, max: 40, ammo: 'flechas' } },
    ],
    loot: [['arco_largo', 1], ['flechas', 15], ['cuero', 1]],
  },
  gnoll_jefe: {
    ...GNOLL, name: 'jefe gnoll', color: '#eb7', courage: 0.15,
    hd: '4d8+4', hpAvg: 22,
    ac: { total: 17, natural: 1, armor: 4, shield: 2, touch: 10, flat: 17 },
    bab: 3, grapple: 6,
    attacks: [{ ...AXE, bonus: 7, dmg: '1d8+3' }],
    saves: { fort: 6, ref: 0, vol: 0 },
    abilities: { fue: 16, des: 10, con: 13, int: 8, sab: 11, car: 10 },
    feats: ['Ataque poderoso', 'Soltura con un arma (hacha de batalla)'],
    organization: 'jefe de una banda', cr: 2, treasure: 'la llave del cofre de la aldea',
    loot: [['hacha_de_batalla', 1], ['camisote_de_mallas', 1], ['escudo_pesado_de_madera', 1]],
  },
  orco: ORC,
  orco_jabalinero: {
    ...ORC, name: 'orco jabalinero', traits: [...ORC.traits, 'tirador'],
    attacks: [
      ORC.attacks[0],
      { name: 'jabalina', verb: 'le arroja una jabalina', bonus: 1, dmg: '1d6+3', crit: [20, 2], dmgType: 'perforante', ranged: { inc: 6, max: 12, ammo: 'jabalina' } },
    ],
    loot: [['gran_hacha', 1], ['jabalina', 4], ['cuero_tachonado', 1]],
  },
  orco_jefe: {
    ...ORC, name: 'jefe orco', color: '#ad6', courage: 0.15,
    hd: '3d8+3', hpAvg: 16,
    ac: { total: 14, armor: 4, touch: 10, flat: 14 },
    bab: 3, grapple: 6,
    attacks: [{ ...ORC.attacks[0], bonus: 7, dmg: '1d12+5' }],
    saves: { fort: 4, ref: 1, vol: -1 },
    abilities: { fue: 18, des: 11, con: 12, int: 8, sab: 7, car: 8 },
    feats: ['Alerta', 'Soltura con un arma (gran hacha)'],
    organization: 'jefe de una banda', cr: 1, treasure: 'la llave del cofre de la aldea',
    loot: [['gran_hacha', 1], ['camisote_de_mallas', 1]],
  },
  // Adaptado: orco con pico pesado (1d6+3, ×4) o hacha de batalla (1d8+3, ×3): mineros y leñadores de sus guaridas (`miner`).
  orco_minero: {
    ...ORC, name: 'orco minero', miner: true,
    attacks: [{ name: 'pico pesado', verb: 'ataca con su pico', bonus: 4, dmg: '1d6+3', crit: [20, 4], dmgType: 'perforante' }],
    loot: [['pico_pesado_hierro', 1], ['cuero_tachonado', 1]],
  },
  orco_lenador: {
    ...ORC, name: 'orco leñador', miner: true,
    attacks: [{ ...AXE, bonus: 4, dmg: '1d8+3' }],
    loot: [['hacha_de_batalla', 1], ['cuero_tachonado', 1]],
  },
  // Ogro (Manual de Monstruos 3.5, VD 3): gigante Grande, 4d8+11, armadura de pieles (CA 16), gran clava +8 (2d8+7), alcance
  // 10 pies. El bruto de los orcos (de la casa). Activo de noche con ellos.
  ogro: {
    name: 'ogro', article: 'el', glyph: 'O', color: '#b96', perception: 12,
    traits: ['embestida'], // G4a2: empuja al golpear (el alcance de 2 casillas y el barrido, por arma: issue #93)
    diet: 'omnivoro', temper: 'hostil', prey: ['ciervo', 'jabali', 'bisonte', 'caballo'], pack: true, courage: 0.2, hungerMin: 8, meat: 0,
    drinks: true, doors: true, active: 'noche', hoard: true,
    loot: [['gran_clava', 1], ['armadura_de_pieles', 1]],
    size: 'grande', type: 'gigante', hd: '4d8+11', hpAvg: 29, init: -1,
    speed: { land: 30 },
    ac: { total: 16, size: -1, dex: -1, natural: 5, armor: 3, touch: 8, flat: 16 },
    bab: 3, grapple: 12,
    attacks: [{ name: 'gran clava', verb: 'lo aplasta con su gran clava', bonus: 8, dmg: '2d8+7', crit: [20, 2], dmgType: 'contundente', sweep: 'arco' }], // A2 (#137): barre en arco
    space: 10, reach: 10,
    special: ['visión en la oscuridad 60 pies', 'visión en la penumbra'],
    saves: { fort: 6, ref: 0, vol: 1 },
    abilities: { fue: 21, des: 8, con: 15, int: 6, sab: 10, car: 7 },
    skills: { trepar: 5, escuchar: 2, avistar: 2 },
    feats: ['Dureza', 'Soltura con un arma (gran clava)'],
    environment: 'colinas templadas', organization: 'solitario, pareja, banda (3–4)',
    cr: 3, treasure: 'estándar', alignment: 'normalmente caótico malvado',
  },
  osgo: BUGBEAR,
  osgo_jefe: {
    ...BUGBEAR, name: 'jefe osgo', color: '#c75', courage: 0.15,
    hd: '5d8+5', hpAvg: 27,
    ac: { total: 19, dex: 1, natural: 3, armor: 4, shield: 1, touch: 11, flat: 18 },
    bab: 4, grapple: 7,
    attacks: [{ ...BUGBEAR.attacks[0], bonus: 8, dmg: '1d8+3' }],
    saves: { fort: 5, ref: 4, vol: 1 },
    abilities: { fue: 16, des: 12, con: 13, int: 10, sab: 10, car: 11 },
    organization: 'jefe de una tribu', cr: 3, treasure: 'la llave del cofre de la aldea',
    loot: [['lucero_del_alba_hierro', 1], ['camisote_de_mallas', 1], ['escudo_ligero_de_madera', 1]],
  },
  // Adaptado: osgo con hacha de batalla (1d8+2, ×3): el leñador de su campamento maderero.
  osgo_lenador: {
    ...BUGBEAR, name: 'osgo leñador', miner: true,
    attacks: [{ ...AXE, bonus: 4, dmg: '1d8+2' }],
    loot: [['hacha_de_batalla', 1], ['cuero', 1]],
  },
});

// ---------- G4b1 (#87): los no muertos de la cripta (Manual de Monstruos 3.5) ----------
// Rasgo `no_muerto` (rules/traits.js): no duermen, no comen, no huyen ni beben; inmunes a veneno, enfermedad, cansancio,
// críticos y ataque furtivo. Sin Constitución ni Inteligencia en 3.5: con, 10 (las fórmulas dan 0) e int, 0. Sin carne (meat 0):
// no dejan cadáver para despiezar; sus huesos van en `loot`. `diet` no se usa (sin hambre). La RD por tipo de arma y los zombis lentos, G4b2.
const UNDEAD = {
  article: 'el', perception: 12, diet: 'carnivoro', temper: 'hostil', prey: [], pack: true, courage: 0, hungerMin: 60, meat: 0,
  type: 'muerto viviente', space: 5, reach: 5, treasure: 'ninguno', alignment: 'siempre neutral malvado',
};
// Esqueleto humano (VD 1/3): 1d12, Des 13, armadura natural +2 y escudo pesado (CA 15), cimitarra +1 (1d6+1, 18–20). RD
// 5/contundente (`dr`, G4b2), inmune al frío.
const SKELETON = {
  ...UNDEAD, name: 'esqueleto', glyph: 'z', color: '#eed', traits: ['no_muerto'],
  dr: { n: 5, by: 'contundente' }, // G4b2: lo que no es contundente (espadas, dagas, flechas, lanzas) pierde 5 de daño
  loot: [['cimitarra', 1], ['escudo_pesado_de_madera', 1], ['hueso', 2]],
  size: 'mediano', hd: '1d12', hpAvg: 6, init: 5,
  speed: { land: 30 },
  ac: { total: 15, dex: 1, natural: 2, shield: 2, touch: 11, flat: 14 },
  bab: 0, grapple: 1,
  attacks: [{ name: 'cimitarra', verb: 'tajea con su cimitarra oxidada', bonus: 1, dmg: '1d6+1', crit: [18, 2], dmgType: 'cortante' }],
  special: ['visión en la oscuridad 60 pies', 'RD 5/contundente', 'inmune al frío', 'rasgos de muerto viviente'],
  saves: { fort: 0, ref: 1, vol: 2 },
  abilities: { fue: 13, des: 13, con: 10, int: 0, sab: 10, car: 1 },
  skills: {},
  feats: ['Iniciativa mejorada'],
  environment: 'cualquiera', organization: 'grupo (2–5), pelotón (6–11)', cr: 1 / 3,
};
// Zombi humano (VD 1/2): 2d12+3, Des 8, armadura natural +2 (CA 11), golpetazo +2 (1d6+1). Solo acciones parciales (rasgo
// `lento`) y RD 5/cortante (`dr`), G4b2.
const ZOMBIE = {
  ...UNDEAD, name: 'zombi', glyph: 'Z', color: '#8a7', traits: ['no_muerto', 'lento'],
  dr: { n: 5, by: 'cortante' }, // G4b2: lo que no es cortante (mazas, flechas, lanzas) pierde 5 de daño
  loot: [['hueso', 1]],
  size: 'mediano', hd: '2d12+3', hpAvg: 16, init: -1,
  speed: { land: 30 },
  ac: { total: 11, dex: -1, natural: 2, touch: 9, flat: 11 },
  bab: 1, grapple: 2,
  attacks: [{ name: 'golpetazo', verb: 'lo golpea con el puño podrido', bonus: 2, dmg: '1d6+1', crit: [20, 2], dmgType: 'contundente' }],
  special: ['visión en la oscuridad 60 pies', 'RD 5/cortante', 'solo acciones parciales', 'rasgos de muerto viviente'],
  saves: { fort: 0, ref: -1, vol: 3 },
  abilities: { fue: 12, des: 8, con: 10, int: 0, sab: 10, car: 1 },
  skills: {},
  feats: ['Dureza'],
  environment: 'cualquiera', organization: 'grupo (2–5), pelotón (6–11)', cr: 1 / 2,
};
Object.assign(CREATURES, {
  esqueleto: SKELETON,
  // Adaptado: el esqueleto con arco corto (1d6, ×3; +1 a distancia: base +0, Des +1; incremento de 60 pies = 12 casillas).
  esqueleto_arquero: {
    ...SKELETON, name: 'esqueleto arquero', traits: ['no_muerto', 'tirador'],
    attacks: [
      { name: 'garras', verb: 'lo araña con sus garras huesudas', bonus: 1, dmg: '1d4+1', crit: [20, 2], dmgType: 'cortante' },
      { name: 'arco corto', verb: 'le dispara una flecha', bonus: 1, dmg: '1d6', crit: [20, 3], dmgType: 'perforante', ranged: { inc: 12, max: 24, ammo: 'flechas' } },
    ],
    loot: [['arco_corto', 1], ['flechas', 8], ['hueso', 2]],
  },
  zombi: ZOMBIE,
  // Zombi de ogro (VD 3): Grande, 8d12+3, armadura natural +8 (CA 15), gran clava +9 (2d8+9), alcance 10 pies. El bruto.
  zombi_ogro: {
    ...ZOMBIE, name: 'zombi de ogro', glyph: 'O', color: '#7a6',
    loot: [['gran_clava', 1], ['hueso', 4]],
    size: 'grande', hd: '8d12+3', hpAvg: 55, init: -2,
    speed: { land: 40 },
    ac: { total: 15, size: -1, dex: -2, natural: 8, touch: 7, flat: 15 },
    bab: 4, grapple: 14,
    attacks: [{ name: 'gran clava', verb: 'lo aplasta con su gran clava', bonus: 9, dmg: '2d8+9', crit: [20, 2], dmgType: 'contundente', sweep: 'arco' }], // A2 (#137): barre en arco
    space: 10, reach: 10,
    saves: { fort: 2, ref: 0, vol: 6 },
    abilities: { fue: 23, des: 6, con: 10, int: 0, sab: 10, car: 1 },
    organization: 'solitario, o con zombis', cr: 3,
  },
  // Necrófago (ghoul, VD 1): 2d12, Des 15, armadura natural +2 (CA 14), mordisco +2 (1d6+1) y dos garras +0 (1d3). Su toque
  // paraliza (G4b2). Único de la cripta con mente (Int 13): manda (jefe, la llave del cofre) y junta lo de los muertos (hoard).
  necrofago: {
    ...UNDEAD, name: 'necrófago', glyph: 'G', color: '#b9c', traits: ['no_muerto', 'paralisis', 'come_muertos'], diet: 'carronero', hoard: true, doors: true,
    loot: [['hueso', 1]],
    size: 'mediano', hd: '2d12', hpAvg: 13, init: 2,
    speed: { land: 30 },
    ac: { total: 14, dex: 2, natural: 2, touch: 12, flat: 12 },
    bab: 1, grapple: 2,
    attacks: [
      { name: 'mordisco', verb: 'lo muerde', bonus: 2, dmg: '1d6+1', crit: [20, 2], dmgType: 'perforante' },
      { name: 'garra', verb: 'lo araña', bonus: 0, dmg: '1d3', crit: [20, 2], dmgType: 'cortante' },
    ],
    special: ['visión en la oscuridad 60 pies', 'parálisis', 'fiebre del necrófago', 'resistencia a expulsar +2', 'rasgos de muerto viviente'],
    saves: { fort: 0, ref: 2, vol: 5 },
    abilities: { fue: 13, des: 15, con: 10, int: 13, sab: 14, car: 12 },
    skills: { equilibrio: 6, trepar: 5, esconderse: 6, saltar: 5, moverse_sigilosamente: 6, avistar: 7 },
    feats: ['Multiataque'],
    environment: 'cualquiera', organization: 'solitario, banda (2–4) o manada (7–12)', cr: 1, treasure: 'la llave del cofre de la cripta',
    alignment: 'siempre caótico malvado',
  },
});

// ---------- G4d2 (#102): hombres lagarto (Manual de Monstruos 3.5, VD 1) ----------
// Humanoide Mediano (reptil), 2d8+2, armadura natural +5 y escudo pesado de madera (CA 17), garrote +2 (1d6+1) y mordisco +0
// (1d4), jabalina +1 (1d6+1, incremento 30 pies), nadar 15 pies, contener el aliento (Con × 4 asaltos). Despiertos de día.
// Rol de combate (pedido del usuario: que no repita el patrón de los orcos): se esconden en el agua (`sumergirse`) y tiran al
// agua al que está en la orilla o la pasarela (`al_agua`). Los cazadores y el chamán llevan el arma envenenada por su rol en la
// guarida (`venom` en LAIRS: el veneno del anillo).
const LIZARD = {
  name: 'hombre lagarto', article: 'el', glyph: 'L', color: '#6a4', perception: 10,
  traits: ['nadar', 'sumergirse', 'al_agua'],
  diet: 'omnivoro', temper: 'hostil', prey: ['ciervo', 'jabali', 'conejo', 'rata'], pack: true, courage: 0.3, hungerMin: 10, meat: 0,
  doors: true, hoard: true,
  loot: [['garrote', 1], ['escudo_pesado_de_madera', 1]],
  size: 'mediano', type: 'humanoide (reptil)', hd: '2d8+2', hpAvg: 11, init: 0,
  speed: { land: 30, swim: 15 },
  ac: { total: 17, natural: 5, shield: 2, touch: 10, flat: 17 },
  bab: 1, grapple: 2,
  attacks: [
    { name: 'garrote', verb: 'golpea con su garrote', bonus: 2, dmg: '1d6+1', crit: [20, 2], dmgType: 'contundente' },
    { name: 'mordisco', verb: 'muerde', bonus: 0, dmg: '1d4', crit: [20, 2], dmgType: 'perforante' },
  ],
  space: 5, reach: 5,
  special: ['contener el aliento (Con × 4 asaltos)', 'sumergirse y tirar al agua (de la casa)'],
  saves: { fort: 1, ref: 3, vol: 0 },
  abilities: { fue: 13, des: 10, con: 13, int: 9, sab: 10, car: 10 },
  skills: { equilibrio: 4, saltar: 5, nadar: 2 },
  feats: ['Multiataque'],
  environment: 'pantanos templados', organization: 'banda (6–10) con un jefe; tribu con cocodrilos',
  cr: 1, treasure: 'estándar', alignment: 'normalmente neutral',
};
Object.assign(CREATURES, {
  hombre_lagarto: LIZARD,
  hombre_lagarto_cazador: {
    ...LIZARD, name: 'hombre lagarto cazador', traits: [...LIZARD.traits, 'tirador'],
    attacks: [
      LIZARD.attacks[0],
      { name: 'jabalina', verb: 'le arroja una jabalina', bonus: 1, dmg: '1d6+1', crit: [20, 2], dmgType: 'perforante', ranged: { inc: 6, max: 12, ammo: 'jabalina' } },
    ],
    loot: [['garrote', 1], ['jabalina', 3]],
  },
  // Adaptado: el jefe de la tribu (en 3.5 sería un adepto o un druida; sin conjuros hasta que exista la magia): hombre lagarto
  // con +2 niveles de guerrero, como los jefes de las otras bandas. Lleva la llave del cofre y el arma envenenada.
  chaman_lagarto: {
    ...LIZARD, name: 'chamán lagarto', color: '#9c6', courage: 0.15,
    hd: '4d8+4', hpAvg: 22,
    bab: 3, grapple: 5,
    attacks: [{ ...LIZARD.attacks[0], bonus: 5, dmg: '1d6+2' }, { ...LIZARD.attacks[1], bonus: 3, dmg: '1d4+1' }],
    saves: { fort: 5, ref: 3, vol: 0 },
    abilities: { fue: 15, des: 10, con: 13, int: 10, sab: 12, car: 10 },
    feats: ['Multiataque', 'Soltura con un arma (garrote)'],
    organization: 'jefe de una tribu', cr: 2, treasure: 'la llave del cofre de la aldea',
    loot: [['garrote', 1], ['escudo_pesado_de_madera', 1], ['glandula_de_veneno', 1]],
  },
});

// ---------- G4c (#121): el ettercap (Manual de Monstruos 3.5, VD 3) ----------
// Aberración Mediana, 5d8+5, Des 17, armadura natural +1 (CA 14), mordisco +5 (1d8+2 y veneno: Fortaleza CD 15, 1d6/2d6 Des) y
// dos garras +3 (1d3+1). Red: 8 por día, como una red (alcance 50 pies, incremento 10), hasta Mediano; zafarse 13, romper 17.
// Rol (trampero cobarde, `cauto`): enreda desde lejos, no se acerca a quien puede moverse, baja a morder al atrapado y, sin
// redes, huye por las copas. Solo el mordisco envenena (`poisons`). Vive en su madriguera (#109); suelto solo con /spawn.
Object.assign(CREATURES, {
  ettercap: {
    name: 'ettercap', article: 'el', glyph: 'E', color: '#a8c', perception: 10,
    traits: ['trepar', 'tejedor', 'veneno', 'lanzared', 'cauto', 'envolver', 'nido'], poison: 'ettercap', active: 'noche', // #110: captura y caza de noche
    diet: 'carnivoro', temper: 'hostil', prey: ['ciervo', 'conejo', 'jabali'], pack: false, courage: 0.5, hungerMin: 10, meat: 2,
    hoard: true, // #109 (pedido del usuario): en su madriguera junta lo de los muertos en su gran capullo y la comida en la despensa
    yields: { glandula_de_ettercap: 1, seda_de_arana: 2 }, // #120: su glándula; y la seda de sus hileras
    size: 'mediano', type: 'aberración', hd: '5d8+5', hpAvg: 27, init: 3,
    speed: { land: 30, climb: 30 },
    ac: { total: 14, dex: 3, natural: 1, touch: 13, flat: 11 },
    bab: 3, grapple: 5,
    attacks: [ // los de cuerpo a cuerpo primero (el ataque completo los toma en orden); la red al final
      { name: 'mordisco', verb: 'muerde', bonus: 5, dmg: '1d8+2', crit: [20, 2], dmgType: 'perforante', poisons: true },
      { name: 'garra', verb: 'araña', bonus: 3, dmg: '1d3+1', crit: [20, 2], dmgType: 'cortante' },
      { name: 'garra', verb: 'araña', bonus: 3, dmg: '1d3+1', crit: [20, 2], dmgType: 'cortante' },
      { name: 'red', verb: 'arroja una red', bonus: 6, dmg: '0', crit: [20, 1], dmgType: '—', entangle: true, ranged: { inc: 2, max: 10, ammo: 'red_de_ettercap' } },
    ],
    space: 5, reach: 5,
    special: ['veneno (CD 15, 1d6 Des / 2d6 Des)', 'red (8 por día)', 'visión en la penumbra'],
    saves: { fort: 4, ref: 4, vol: 6 },
    abilities: { fue: 14, des: 17, con: 13, int: 6, sab: 15, car: 8 },
    skills: { trepar: 10, esconderse: 9, escuchar: 4, avistar: 8, trampas: 4 },
    feats: ['Gran Fortaleza', 'Multiataque'],
    environment: 'bosques templados', organization: 'solitario, pareja o grupo (1–2 más 2–4 arañas monstruosas Medianas)',
    cr: 3, treasure: 'estándar', alignment: 'siempre neutral malvado',
  },
});

// ---------- G4c (#122, #123): las arañas monstruosas (Manual de Monstruos 3.5) ----------
// Sabandijas sin mente (`sin_mente`: sin moral, no se distraen, no las espanta el fuego; no se domestican) con sentido del temblor
// (`temblor`) y veneno de Fuerza en el mordisco (`poisons`). Cada una con su rol (pedido del usuario: no la misma con más nivel):
// - La tejedora (Mediana, VD 1; variante tejedora de 3.5): emboscadora de los árboles (`colgarse`): teje telarañas ocultas junto a
//   su árbol, arroja red (`lanzared`, 8 por día, `red_de_arana` 12/16) y cae sobre quien pasa al lado. +8 a Esconderse y Moverse
//   sigilosamente sobre su tela (`webStealth`). Rara, suelta en el bosque templado, la taiga y el pantano.
// - La cazadora grande (Grande, VD 2; variante cazadora de 3.5: +10 de velocidad, +10 a Saltar, +8 a Avistar): no teje ni embosca;
//   corre, salta (`salto`) y se abalanza. Solo en la madriguera (#109) y con /spawn.
Object.assign(CREATURES, {
  arana: {
    name: 'araña', article: 'la', glyph: 's', color: '#bbb', perception: 10,
    traits: ['trepar', 'tejedor', 'veneno', 'lanzared', 'colgarse', 'temblor', 'sin_mente', 'envolver', 'nido'], poison: 'arana', webStealth: 8, active: 'noche',
    diet: 'carnivoro', temper: 'hostil', prey: ['conejo', 'rata', 'ciervo'], pack: false, courage: 0, hungerMin: 10, meat: 1, // sin mente: no huye (la tejedora sube al árbol: `colgarse`)
    yields: { glandula_de_arana: 1, seda_de_arana: 1 }, hide: 0, bone: 0, untamable: true, // sabandija: sin piel ni huesos
    size: 'mediano', type: 'sabandija', hd: '2d8+2', hpAvg: 11, init: 3,
    speed: { land: 30, climb: 20 },
    ac: { total: 14, dex: 3, natural: 1, touch: 13, flat: 11 },
    bab: 1, grapple: 1,
    attacks: [ // el mordisco primero; la red al final (solo `lanzared` la dispara)
      { name: 'mordisco', verb: 'muerde', bonus: 4, dmg: '1d6', crit: [20, 2], dmgType: 'perforante', poisons: true },
      { name: 'red', verb: 'arroja una red', bonus: 4, dmg: '0', crit: [20, 1], dmgType: '—', entangle: true, ranged: { inc: 2, max: 10, ammo: 'red_de_arana' } },
    ],
    space: 5, reach: 5,
    special: ['veneno (CD 12, 1d4 Fue / 1d4 Fue)', 'red (8 por día)', 'visión en la oscuridad 60 pies', 'sentido del temblor 60 pies', 'sin mente'],
    saves: { fort: 4, ref: 3, vol: 0 },
    abilities: { fue: 11, des: 17, con: 12, int: 0, sab: 10, car: 2 }, // Int — (sin mente)
    skills: { trepar: 11, esconderse: 7, avistar: 4, moverse_sigilosamente: 3, saltar: 0 },
    feats: ['Sutileza con arma'],
    environment: 'bosques y pantanos templados', organization: 'solitario o colonia (2–5)',
    cr: 1, treasure: 'ninguno', alignment: 'siempre neutral',
  },
  arana_grande: {
    name: 'araña grande', article: 'la', glyph: 's', color: '#a74', perception: 12,
    traits: ['trepar', 'tejedor', 'veneno', 'abalanzarse', 'salto', 'temblor', 'sin_mente', 'nido'], poison: 'arana_grande', active: 'noche', // #110: no envuelve (no teje), pero respeta los capullos; #109: cruza la tela (tejedor)
    diet: 'carnivoro', temper: 'hostil', prey: ['conejo', 'ciervo', 'jabali'], pack: false, courage: 0, hungerMin: 10, meat: 3,
    yields: { glandula_de_arana_grande: 1 }, hide: 0, bone: 0, untamable: true, // no teje: sin seda; sin piel ni huesos
    size: 'grande', type: 'sabandija', hd: '4d8+4', hpAvg: 22, init: 3,
    speed: { land: 40, climb: 20 }, // 30 + 10 de cazadora
    ac: { total: 14, dex: 3, natural: 2, size: -1, touch: 12, flat: 11 },
    bab: 3, grapple: 9,
    attacks: [{ name: 'mordisco', verb: 'muerde', bonus: 4, dmg: '1d8+3', crit: [20, 2], dmgType: 'perforante', poisons: true }],
    space: 10, reach: 5,
    special: ['veneno (CD 13, 1d6 Fue / 1d6 Fue)', 'visión en la oscuridad 60 pies', 'sentido del temblor 60 pies', 'sin mente'],
    saves: { fort: 5, ref: 4, vol: 1 },
    abilities: { fue: 15, des: 17, con: 12, int: 0, sab: 10, car: 2 }, // Int — (sin mente)
    skills: { trepar: 11, esconderse: 3, avistar: 12, saltar: 12 },
    feats: ['Sutileza con arma'],
    environment: 'bosques templados', organization: 'solitario o colonia (2–5)',
    cr: 2, treasure: 'ninguno', alignment: 'siempre neutral',
  },
  // G4c (#109): el saco de huevos de la madriguera del ettercap (puesto `huevos`). Adaptado: no hay ficha en 3.5; la de un objeto
  // Pequeño de la Guía del DM (sin Des: CA 6, toque 6; seda: unos 10 PG). Inmóvil (`inmovil`): no se mueve ni actúa, siempre
  // hostil (el ataque automático lo elige); pegarle hace temblar la tela y alerta a la madriguera. Mientras quede alguno, las arañas
  // muertas de la madriguera eclosionan (lairSystem). Roto, suelta seda (`loot`). Sin carne: no deja cadáver.
  saco_de_huevos: {
    name: 'saco de huevos', article: 'el', glyph: 'o', color: '#eec', perception: 0,
    traits: ['inmovil', 'sin_mente', 'nido'], diet: 'insectivoro', temper: 'hostil', prey: [], pack: false, courage: 1, hungerMin: 1e9, meat: 0,
    loot: [['seda_de_arana', 2]], hide: 0, bone: 0, untamable: true,
    size: 'pequeño', type: 'sabandija', hd: '2d4+5', hpAvg: 10, init: 0, speed: { land: 0 },
    ac: { total: 6, size: 1, dex: -5, natural: 0, touch: 6, flat: 6 },
    bab: 0, grapple: 0,
    attacks: [{ name: 'nada', verb: 'late', bonus: 0, dmg: '0', crit: [20, 1], dmgType: 'contundente' }], // no ataca (regla `maniqui`)
    space: 5, reach: 0, special: ['inmóvil', 'eclosión (mientras quede uno, nacen arañas)'],
    saves: { fort: 0, ref: 0, vol: 0 }, abilities: { fue: 1, des: 0, con: 10, int: 0, sab: 1, car: 1 },
    skills: {}, feats: [], environment: 'madriguera del ettercap', organization: 'nidada (3)', cr: 0, treasure: 'ninguno', alignment: 'siempre neutral',
  },
});

// Día y noche, fase 2: visión del Manual de Monstruos 3.5 (rules/light.js). 'penumbra' = visión en la penumbra (casi todos
// los animales, también los adaptados: el gato del conejo, las aves del cuervo); un número = visión en la oscuridad en
// casillas (60 pies = 12). Sin entrada: visión normal (personas, la víbora, peces y critters).
const SIGHT = {
  perro: 'penumbra', lobo: 'penumbra', rata: 'penumbra', kobold: 12, kobold_hondero: 12, kobold_jefe: 12, kobold_minero: 12, kobold_lenador: 12, goblin: 12, goblin_lenador: 12, goblin_arquero: 12, goblin_jefe: 12, huargo: 12,
  gnoll: 12, gnoll_arquero: 12, gnoll_jefe: 12, orco: 12, orco_jabalinero: 12, orco_jefe: 12, orco_minero: 12, orco_lenador: 12, ogro: 12, osgo: 12, osgo_jefe: 12, osgo_lenador: 12, conejo: 'penumbra', ciervo: 'penumbra',
  jabali: 'penumbra', oso: 'penumbra', oso_polar: 'penumbra', bisonte: 'penumbra', caballo: 'penumbra', leon: 'penumbra',
  hiena: 'penumbra', camello: 'penumbra', cocodrilo: 'penumbra', halcon: 'penumbra', buho: 'penumbra', cuervo: 'penumbra',
  aguila: 'penumbra', gorrion: 'penumbra', paloma: 'penumbra', perdiz: 'penumbra', gallina: 'penumbra', pato: 'penumbra',
  nandu: 'penumbra',
  esqueleto: 12, esqueleto_arquero: 12, zombi: 12, zombi_ogro: 12, necrofago: 12, // G4b1
  ettercap: 'penumbra', // #121
  arana: 12, arana_grande: 12, // #122, #123: visión en la oscuridad 60 pies
};
for (const [k, v] of Object.entries(SIGHT)) CREATURES[k].sight = v;
