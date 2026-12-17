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
  cuerpo_a_cuerpo: { name: 'Cuerpo a cuerpo', ab: 'fue', group: 'Combate', text: 'Tu ataque con armas de mano y a puñetazos: el rango es tu ataque base. Las armas marciales piden aprendiz (rango 5) y las exóticas experto (10); antes, −4. Se entrena atacando cuerpo a cuerpo.' },
  tiro_con_arco:   { name: 'Tiro con arco', ab: 'des', group: 'Combate', text: 'Tu ataque con arco, ballesta u honda. Las armas marciales piden aprendiz (rango 5) y las exóticas experto (10); antes, −4. Se entrena disparando.' },
  lanzar:          { name: 'Lanzar', ab: 'des', group: 'Combate', text: 'Tu ataque al arrojar cosas: lanzas, dagas, redes, lazos, boleadoras o lo que tengas en la mano. Se entrena arrojando.' },
  apunalar:        { name: 'Apuñalar', ab: 'des', group: 'Combate', text: 'Ataque furtivo: +1d6 de daño cada 2 rangos contra quien está desprevenido o flanqueado; con Esconderse da el golpe mortal. Se entrena atacando así, aunque aún no tengas dados.' },
  armadura:        { name: 'Armadura', ab: 'con', group: 'Defensa', text: 'Saber llevar armadura: la media pide aprendiz (rango 5) y la pesada experto (10); cada 4 rangos estorba menos (−1 al penalizador, +1 a la Destreza máxima). Se entrena recibiendo ataques con ella puesta.' },  // rangos: competencia (ARMOR_RANKS) y entrenamiento
  escudo:          { name: 'Escudo', ab: 'fue', group: 'Defensa', text: 'Saber llevar escudo: el pesado pide aprendiz (rango 5) y el torre experto (10); cada 4 rangos su penalizador baja 1. Se entrena recibiendo ataques con el escudo.' },
  correr:          { name: 'Correr', ab: 'con', group: 'Movimiento', text: 'Aguantar la carrera: da las dotes Correr y Aguante. Se entrena corriendo en peligro (en combate o perseguido), no por el campo tranquilo.' },
  nadar:           { name: 'Nadar', ab: 'fue', armor: 2, group: 'Movimiento', text: 'Cruzar lagos, ríos y el mar sin hundirte; la armadura y la carga restan el doble. Se entrena nadando.' },  // armor 2: penalizador ×2 (3.5), y la carga
  trepar:          { name: 'Trepar', ab: 'fue', armor: true, group: 'Movimiento', text: 'Subir a los árboles (con el interruptor de trepar, tecla "); la armadura resta. Se entrena trepando.' },
  esconderse:      { name: 'Esconderse', ab: 'des', armor: true, group: 'Sigilo', text: 'Que no te vean ni te oigan en sigilo; la armadura resta. Se entrena estando oculto mientras alguien intenta descubrirte.' },
  robar:           { name: 'Juego de manos', ab: 'des', armor: true, group: 'Criminalidad', text: 'Quitarle cosas a otro (tecla r) y forzar cerraduras con ganzúas; la armadura resta. Se entrena robando y forzando.' }, // clave estable: robar (skillXp)
  // Día y noche, fase 2 (pedido del usuario): Avistar y Escuchar de 3.5 en una sola. Ver y oír al que se esconde, notar al
  // ladrón y ver más lejos a oscuras (rules/light.js). Se entrena al tirar para detectar a alguien (sigilo, robo).
  percepcion:      { name: 'Percepción', ab: 'sab', group: 'Percepción', text: 'Ver y oír al que se esconde, notar al ladrón, leer la zona (E, e) y ver más lejos a oscuras. Se entrena tirando para descubrir a alguien.' },
  // Oficios: se usan trabajando el mundo (tecla c) con la herramienta del tile (`work` en world/tiles.js).
  lenador:         { name: 'Leñador', ab: 'fue', group: 'Oficios', text: 'Talar árboles más rápido y con menos fallos. Se entrena talando (c con un hacha).' },
  minero:          { name: 'Minero', ab: 'fue', group: 'Oficios', text: 'Picar roca, vetas y montaña más rápido y con menos fallos. Se entrena picando (c con un pico).' },
  // Fabricar a mano (tecla C, RECIPES), despiezar cadáveres (tecla c, con cuchillo), atrapar critters (chocando), pescar, tender
  // y revisar trampas, curar con remedios, leer la zona, inspeccionar casillas (tecla e). Grados, fase 5.2a (decisión del usuario):
  // Cazador, Pesca y Buscar se fusionaron aquí (las claves `cazador`, `pescador` y `buscar` de skillXp quedan huérfanas: totalRanks
  // solo cuenta SKILLS). Buscar puede volver con las trampas (encontrarlas) si el usuario lo decide.
  supervivencia:   { name: 'Supervivencia', ab: 'sab', group: 'Oficios', text: 'Vivir del campo: fabricar a mano, fogatas, remedios y trampas, despiezar, pescar, atrapar bichos, recolectar e inspeccionar casillas, curar. Se entrena haciendo todo eso.' },
  curtidor:        { name: 'Curtidor', ab: 'int', group: 'Oficios', text: 'Curtir pieles y hacer cosas de cuero (correas, honda, armadura de cuero). Se entrena fabricando sus recetas (C).' },      // curtir pieles y trabajar el cuero (industria, fase 1)
  carpintero:      { name: 'Carpintero', ab: 'int', group: 'Oficios', text: 'Tablas, muebles, cofres, puertas, muros y suelos de madera. Se entrena fabricando y construyendo (C) y desmontando lo de madera.' },    // tablas, muebles, muros de madera (industria, fase 2)
  mampostero:      { name: 'Mampostero', ab: 'int', group: 'Oficios', text: 'Bloques de piedra, muros, suelos y columnas; colocar puertas. Se entrena fabricando y construyendo (C) y desmontando lo de piedra.' },    // bloques, muros de piedra, puertas (industria, fase 2)
  herrero:         { name: 'Herrero', ab: 'int', group: 'Oficios', text: 'Fundir barras y forjar herramientas, armas, armaduras, puntas, balas y joyas. Se entrena fundiendo y forjando (C).' },       // fundir, forjar, joyería (industria, fase 3)
  flechero:        { name: 'Flechero', ab: 'int', group: 'Oficios', text: 'Arcos, ballestas, flechas y virotes. Se entrena fabricando sus recetas (C).' },      // arcos, ballesta, flechas y virotes (Artesanía de arcos 3.5)
  trato_con_animales: { name: 'Trato con animales', ab: 'car', group: 'Oficios', text: 'Domesticar animales, mantener a tus mascotas y que te obedezcan. Se entrena dándoles de comer y órdenes.' }, // domesticar, alimentar y dar órdenes a mascotas (rules/pets.js)
  montar:          { name: 'Montar', ab: 'des', group: 'Movimiento', text: 'Subir a una montura y no caerte al recibir daño. Se entrena montando y galopando en peligro.' },   // mascotas, fase 4: subir a la montura y no caerse al recibir daño
  demolicion:      { name: 'Demolición', ab: 'fue', group: 'Oficios', text: 'Demoler lo que construyó otro (muros, puertas, muebles): más daño por golpe y golpes más seguidos. Se entrena demoliendo.' },
  agricultura:     { name: 'Agricultura', ab: 'sab', group: 'Oficios', text: 'Arar, sembrar, regar y cosechar. Se entrena trabajando la tierra.' },   // arar, sembrar y cosechar (rules/farming.js; Oficio (granjero) de D&D 3.5)
  // Supervivencia y agricultura, fase 7: cocinar (asar, moler, pan, arroz: Oficio (cocinero) de D&D 3.5) y fermentar en el barril
  // (cerveza, hidromiel: Oficio (cervecero)). La XP de cocinar ganada antes en Supervivencia se queda allí.
  cocina:          { name: 'Cocina', ab: 'sab', group: 'Oficios', text: 'Asar, moler grano, hornear pan, cocer arroz y guisos. Se entrena cocinando (C).' },
  cerveceria:      { name: 'Cervecería', ab: 'sab', group: 'Oficios', text: 'Preparar cerveza, hidromiel, venenos y antídotos en el barril. Se entrena preparando el barril (mirar → Enter).' },
  // Embarcaciones, fase 1: Profesión (marinero) de D&D 3.5: subir a bordo y manejar la embarcación con oleaje o corriente (remar es
  // una prueba de Fuerza, no de habilidad). Servirá también para los barcos grandes.
  marinero:        { name: 'Marinero', ab: 'sab', group: 'Oficios', text: 'Subir a una embarcación en el agua y mantenerla derecha con oleaje; remas más rápido y ayudas más a remar. Se entrena subiendo a bordo y remando con oleaje.' },
  // Cerrajería, fase 1 (Artesanía (cerrajería) de D&D 3.5): cerraduras en el torno de cerrajero y duplicar llaves (rules/locks.js).
  // Forzar una cerradura es Juego de manos (robar), no esta.
  cerrajeria:      { name: 'Cerrajería', ab: 'int', group: 'Oficios', text: 'Hacer cerraduras en el torno de cerrajero y duplicar llaves (forzarlas es Juego de manos). Se entrena fabricando sus recetas.' },
  // Guaridas, G3a (#73): Artesanía (trampas) de D&D 3.5: cavar fosos para personas (rules/traps.js). Cuanto mejor la tirada, más
  // difícil de ver. Desarmarlos es Juego de manos y verlos, Supervivencia o Percepción. Las trampas de caza y pesca siguen en Supervivencia.
  trampero:        { name: 'Trampero', ab: 'int', group: 'Oficios', text: 'Cavar fosos y fosos con estacas que atrapan a quien no los ve; cuanto mejor la tirada, más difícil verlos. Se entrena haciéndolos (B → Trampas).' },
};
// Tope total: la suma de rangos de todas las habilidades. Al llegar no se aprende nada más (grados, fase 0: sin olvido);
// la barra de la que iba a subir espera llena. = LEVEL_SKILLS (dnd.js) × MAX_LEVEL: 4 habilidades al máximo, lo que pide
// el nivel 20 (con 60 el nivel máximo alcanzable era 17).
export const SKILL_CAP = 80;
export const RUN_XP = 5; // XP de Correr por asalto corriendo en peligro

// Dotes: se tienen mientras se cumplen los requisitos (no se guardan). Una dote nueva = una fila.
// toggle: el jugador la puede apagar (D en la hoja; `stats.featOff`): sigue teniéndola, pero featSum no cuenta su efecto
// (decisión del usuario: las que gastan el doble, como Disparo rápido).
export const FEATS = {
  correr:       { name: 'Correr', requires: { skills: { correr: 3 } }, text: 'corres a ×5 (×4 con armadura pesada).' },
  aguante:      { name: 'Aguante', requires: { skills: { correr: 6 } }, text: '+4 a las tiradas de Constitución para seguir corriendo.' },
  golpe_mortal: { name: 'Golpe mortal', requires: { skills: { apunalar: 10, esconderse: 6 }, ab: { des: 15 } }, // D6 (#69): de 8 a 10 (experto)
    text: 'en sigilo, observa a tu objetivo 3 asaltos sin que te descubra y atácalo: si impactas y falla Fortaleza (CD 10 + dados de furtivo + Int), una criatura muere en el acto y un jugador cae moribundo.' },
  // Mascotas, fase 4 (D&D 3.5). skill: bono a esas habilidades mientras se tiene la dote (dnd.skillBonus).
  afinidad:     { name: 'Afinidad con los animales', requires: { skills: { trato_con_animales: 4 } }, skill: { trato_con_animales: 2, montar: 2 }, text: '+2 a Trato con animales y a Montar.' },
  // Vida de los NPC, fase 4 (D&D 3.5; las tiene el cazador de la ciudad, así que también los jugadores). Sin Disparo a
  // bocajarro como requisito: lo reemplaza el rango en Tiro con arco. Valen para todo ataque a distancia (también arrojar).
  disparo_preciso: { name: 'Disparo preciso', requires: { skills: { tiro_con_arco: 4 } }, text: 'disparas a quien pelea cuerpo a cuerpo con otro sin el −4.' },
    // D6 (#69, decisión del usuario): de Tiro con arco 6 a 10 (experto) y solo para disparar; arrojar es de Lanzamiento rápido.
  disparo_rapido:  { name: 'Disparo rápido', requires: { skills: { tiro_con_arco: 10 }, ab: { des: 13 } }, rapid: { fire: 1 }, toggle: true, text: 'dos disparos seguidos por asalto al mismo blanco con arco, ballesta u honda, los dos a −2 (gasta dos municiones). Se apaga y se enciende con D en la hoja.' },
  empatia:      { name: 'Empatía salvaje', requires: { skills: { trato_con_animales: 8 }, ab: { car: 13 } }, text: 'los animales salvajes confían antes en ti: −4 a la dificultad de domesticarlos.' },

  // Épica de dotes (#63), D2 (#65): combate y defensa, una por grado (5, 10, 15). El efecto es dato y lo lee `featSum` (dnd.js)
  // en un solo lugar; el modo es cómo se usa el arma: melee (cuerpo a cuerpo), fire (disparada), throw (arrojada).
  //   atk / dmg: {modo: n} al ataque y al daño (within: solo a esa distancia en casillas o menos);
  //   keen: {modo: 1} amenaza de crítico doble; reach: {throw: n} incrementos más de alcance al arrojar (no red ni lazo);
  //   rapid: {modo: 1} dos tiros por asalto al mismo blanco, los dos a −2 (`launch` de game.js);
  //   sneak: {engaged: 1} furtivo contra quien pelea con otro, {str: n} el furtivo resta Fuerza (systems.js, attack);
  //   gear: {armor: n} −n al penalizador y +n a la Des máxima de la armadura, {shield: n} +n a la CA del escudo (`fitted`).
  // Las competencias de armadura y escudo siguen saliendo de ARMOR_RANKS/SHIELD_RANKS: sus filas solo las muestran.
  soltura:        { name: 'Soltura con las armas', requires: { skills: { cuerpo_a_cuerpo: 5 } }, atk: { melee: 1 }, text: '+1 al ataque cuerpo a cuerpo.' },
  especializacion: { name: 'Especialización en armas', requires: { skills: { cuerpo_a_cuerpo: 10 } }, dmg: { melee: 2 }, text: '+2 al daño cuerpo a cuerpo.' },
  critico_mejorado: { name: 'Crítico mejorado', requires: { skills: { cuerpo_a_cuerpo: 15 } }, keen: { melee: 1 }, text: 'cuerpo a cuerpo, la amenaza de crítico de tu arma es el doble (20 → 19–20, 19–20 → 17–20, 18–20 → 15–20).' },
  bocajarro:      { name: 'Disparo a bocajarro', requires: { skills: { tiro_con_arco: 5 } }, atk: { fire: 1, throw: 1 }, dmg: { fire: 1, throw: 1 }, within: 6, text: '+1 al ataque y al daño a distancia a 6 casillas o menos.' },
  critico_distancia: { name: 'Crítico mejorado a distancia', requires: { skills: { tiro_con_arco: 15 } }, keen: { fire: 1 }, text: 'con arco, ballesta u honda, la amenaza de crítico es el doble.' },
  brazo_fuerte:   { name: 'Brazo fuerte', requires: { skills: { lanzar: 5 } }, reach: { throw: 1 }, text: 'arrojas un incremento más lejos (la jabalina, de 30 a 36 casillas). No la red ni el lazo.' },
  lanzamiento_rapido: { name: 'Lanzamiento rápido', requires: { skills: { lanzar: 10 } }, rapid: { throw: 1 }, toggle: true, text: 'dos arrojadizas iguales seguidas por asalto al mismo blanco, las dos a −2. No con red ni lazo. Se apaga y se enciende con D en la hoja.' },
  critico_arrojadizo: { name: 'Crítico mejorado arrojadizo', requires: { skills: { lanzar: 15 } }, keen: { throw: 1 }, text: 'con lo que arrojas, la amenaza de crítico es el doble.' },
  golpe_traicion: { name: 'Golpe a traición', requires: { skills: { apunalar: 5 } }, sneak: { engaged: 1 }, text: 'tu ataque furtivo vale también contra quien pelea con otro, aunque te vea.' },
  golpe_incapacitante: { name: 'Golpe incapacitante', requires: { skills: { apunalar: 15 } }, sneak: { str: 2 }, text: 'tu ataque furtivo además le quita 2 de Fuerza (a una criatura, 2 PG más).' },
  armadura_media: { name: 'Competencia: armadura media', requires: { skills: { armadura: ARMOR_RANKS.media } }, text: 'llevas armadura media sin que su penalizador te reste al ataque.' },
  armadura_pesada: { name: 'Competencia: armadura pesada', requires: { skills: { armadura: ARMOR_RANKS.pesada } }, text: 'llevas armadura pesada sin que su penalizador te reste al ataque.' },
  segunda_piel:   { name: 'Segunda piel', requires: { skills: { armadura: 15 } }, gear: { armor: 1 }, text: 'con cualquier armadura, −1 al penalizador y +1 a la Destreza máxima (además del entrenamiento).' },
  escudo_pesado:  { name: 'Competencia: escudo pesado', requires: { skills: { escudo: SHIELD_RANKS.pesado } }, text: 'llevas escudo pesado sin que su penalizador te reste al ataque.' },
  escudo_torre:   { name: 'Competencia: escudo torre', requires: { skills: { escudo: SHIELD_RANKS.torre } }, text: 'llevas escudo torre sin que su penalizador te reste al ataque.' },
  escudo_mejorado: { name: 'Escudo mejorado', requires: { skills: { escudo: 15 } }, gear: { shield: 1 }, text: '+1 a la CA de tu escudo.' },

  // D3 (#66): movimiento, sigilo y percepción. Campos nuevos (los lee featSum):
  //   speed: {walk: pies} a la velocidad; move: {sneak: 1} velocidad completa en sigilo (msPerStep);
  //   tire: {run|climb: fracción} que se ahorra de ese cansancio (1 = no cansa); sprint: {run: 1} habilita el sprint (V);
  //   air: {hold: ×} aire bajo el agua; gear: {swim: 1} la armadura no resta el doble a Nadar; climb: {grip: n} caes solo
  //   si fallas Trepar por SINK_BY + n; mount: {parry, shoot, charge} (attack/rangedAttack); hand: {trace: n} −n a notar tu
  //   robo o tu ganzúa, {choose: 1} eliges qué robar; hide: {sight: 1} te ocultas aunque te miren; sense: {hear: ×} radio
  //   del oído automático, {near: 1} ves sin tirada al oculto que tienes al lado.
  pies_ligeros:   { name: 'Pies ligeros', requires: { skills: { correr: 5 } }, speed: { walk: 10 }, text: '+10 pies a tu velocidad.' },
  incansable:     { name: 'Incansable', requires: { skills: { correr: 10 } }, tire: { run: 0.5 }, text: 'correr te cansa la mitad.' },
  sprint:         { name: 'Sprint', requires: { skills: { correr: 15 } }, sprint: { run: 1 }, text: 'una vez por día de juego, con V corres a ×10 durante 3 asaltos.' },
  nadador:        { name: 'Nadador', requires: { skills: { nadar: 5 } }, skill: { nadar: 2 }, text: '+2 a Nadar.' },
  pulmones:       { name: 'Pulmones', requires: { skills: { nadar: 10 } }, air: { hold: 2 }, text: 'bajo el agua aguantas la respiración el doble.' },
  nadar_armadura: { name: 'Nadar con armadura', requires: { skills: { nadar: 15 } }, gear: { swim: 1 }, text: 'el penalizador de la armadura ya no resta el doble a Nadar.' },
  escalador:      { name: 'Escalador', requires: { skills: { trepar: 5 } }, skill: { trepar: 2 }, text: '+2 a Trepar.' },
  agarre_firme:   { name: 'Agarre firme', requires: { skills: { trepar: 10 } }, climb: { grip: 5 }, text: 'solo te caes si fallas Trepar por 10 o más (sin la dote, por 5).' },
  trepador_incansable: { name: 'Trepador incansable', requires: { skills: { trepar: 15 } }, tire: { climb: 1 }, text: 'trepar no te cansa.' },
  combate_montado: { name: 'Combate montado', requires: { skills: { montar: 5 } }, mount: { parry: 1 }, text: 'una vez por asalto, cuando golpean a tu montura tiras Montar contra el ataque: si lo igualas, no la toca.' },
  disparo_montado: { name: 'Disparo montado', requires: { skills: { montar: 10 } }, mount: { shoot: 1 }, text: 'disparas o arrojas sin el −4 de hacerlo en movimiento: montado, conduciendo una carreta o a bordo.' },
  carga:          { name: 'Carga', requires: { skills: { montar: 15 } }, mount: { charge: 2 }, text: '+2 al daño cuerpo a cuerpo montado si te moviste en el asalto.' },
  sigiloso:       { name: 'Sigiloso', requires: { skills: { esconderse: 5 } }, skill: { esconderse: 2 }, text: '+2 a Esconderse.' },
  paso_sigiloso:  { name: 'Paso sigiloso', requires: { skills: { esconderse: 10 } }, move: { sneak: 1 }, text: 'en sigilo vas a velocidad completa (sin la dote, a la mitad).' },
  plena_vista:    { name: 'Esconderse a plena vista', requires: { skills: { esconderse: 15 } }, hide: { sight: 1 }, text: 'te ocultas aunque te estén mirando: quien te miraba tiene que volver a descubrirte.' },
  manos_rapidas:  { name: 'Manos rápidas', requires: { skills: { robar: 5 } }, skill: { robar: 2 }, text: '+2 a Juego de manos: robar y forzar cerraduras.' },
  sin_rastro:     { name: 'Sin rastro', requires: { skills: { robar: 10 } }, hand: { trace: 5 }, text: 'la víctima y los testigos tienen −5 para notar tu robo o tu ganzúa.' },
  elegir_robo:    { name: 'Elegir qué robar', requires: { skills: { robar: 15 } }, hand: { choose: 1 }, text: 'al robar eliges qué te llevas de lo que no tiene puesto (con la dificultad de su grado), en vez de algo al azar.' },
  alerta:         { name: 'Alerta', requires: { skills: { percepcion: 5 } }, skill: { percepcion: 2 }, text: '+2 a Percepción.' },
  oido_fino:      { name: 'Oído fino', requires: { skills: { percepcion: 10 } }, sense: { hear: 1.5 }, text: 'oyes moverse a los ocultos a 12 casillas (sin la dote, a 8).' },
  ojo_de_lince:   { name: 'Ojo de lince', requires: { skills: { percepcion: 15 } }, sense: { near: 1 }, text: 'ves sin tirada a quien se oculta a tu lado.' },

  // D4 (#67): animales y Marinero. pet: {train: n} sesiones de truco por éxito, {keep: ×} lo que pierden de lealtad con hambre,
  // {extra: n} mascotas de más sobre petLimit; tire.row (fracción que se ahorra al remar); boat: {speed: ×} velocidad de la
  // embarcación que remas, {steady: 1} nunca vuelcas por el oleaje (como mucho no avanzas).
  amansar:        { name: 'Amansar', requires: { skills: { trato_con_animales: 5 } }, pet: { train: 2 }, text: 'tus mascotas aprenden los trucos el doble de rápido: cada sesión que sale cuenta por dos.' },
  lealtad:        { name: 'Lealtad', requires: { skills: { trato_con_animales: 10 } }, pet: { keep: 0.5 }, text: 'con hambre, tus mascotas pierden la lealtad a la mitad.' },
  senor_bestias:  { name: 'Señor de las bestias', requires: { skills: { trato_con_animales: 15 } }, pet: { extra: 1 }, text: 'puedes tener una mascota más de las que te da tu rango.' },
  remero:         { name: 'Remero', requires: { skills: { marinero: 5 } }, tire: { row: 0.5 }, text: 'remar te cansa la mitad.' },
  buen_rumbo:     { name: 'Buen rumbo', requires: { skills: { marinero: 10 } }, boat: { speed: 1.25 }, text: 'la embarcación que remas va un 25 % más rápido.' },
  lobo_de_mar:    { name: 'Lobo de mar', requires: { skills: { marinero: 15 } }, boat: { steady: 1 }, text: 'nunca vuelcas por el oleaje, ni con mal tiempo: como mucho no avanzas.' },
};

// D5 (#68): los oficios, con una plantilla común y nombre propio (decisión del usuario). Claves estables `<oficio>_5|10|15`
// (los nombres se cambian aquí sin tocar nada más). Campos por oficio (sub = la clave de la habilidad, los lee featSum):
//   lose: {oficio: ×} lo que se pierde al fallar una receta o el barril (½, redondeando hacia abajo);
//   pace: {oficio: ×} la duración del trabajo (¾: dnd.skillMs); yield: {oficio: n} +n producto (recetas: +10 % si dan muchas,
//   mínimo 1: craftYield; tala, mina, recolección, despiece y cosecha: +1).
// Donde la plantilla no tiene efecto (decisión del usuario): +2 a la tirada del oficio (`skill`); Demolición 15, +1 al daño
// de cada golpe a lo construido (siege.dmg).
const CRAFT_FEATS = {
  lenador:      ['Hachazo certero', 'Talador veloz', 'Ojo para la madera'],
  minero:       ['Golpe seguro', 'Pico incansable', 'Ojo para la veta'],
  supervivencia: ['Manos curtidas', 'Hombre de campo', 'Cosecha del monte'],
  curtidor:     ['Cuchillo fino', 'Curtido rápido', 'Cuero generoso'],
  carpintero:   ['Medir dos veces', 'Cepillo ligero', 'Buen aprovechamiento'],
  mampostero:   ['Cincel firme', 'Mano de obra', 'Cantera generosa'],
  herrero:      ['Mano firme', 'Martillo rápido', 'Forja generosa'],
  flechero:     ['Pulso de flechero', 'Emplumado rápido', 'Haz generoso'],
  demolicion:   ['Ariete', 'Derribo rápido', 'Golpe demoledor'],
  agricultura:  ['Buen sembrador', 'Labrador incansable', 'Cosecha abundante'],
  cocina:       ['Buena sazón', 'Fogón rápido', 'Olla generosa'],
  cerveceria:   ['Malta cuidada', 'Fermento vivo', 'Maestro cervecero'],
  cerrajeria:   ['Lima fina', 'Torno rápido', 'Cerrajero generoso'],
  trampero:     ['Mano de trampero', 'Cavador rápido', 'Trampa invisible'],
};
const TRADE_TEXT = {
  lose: 'al fallar pierdes solo la mitad del material (redondeando hacia abajo).',
  pace: 'trabajas un 25 % más rápido.',
  yield: '+1 producto: las recetas dan uno más (o un 10 % más si dan muchos) y la tala, la mina, la recolección, el despiece o la cosecha, uno más.',
  skill: '+2 a la tirada del oficio.',
};
for (const [k, [n5, n10, n15]] of Object.entries(CRAFT_FEATS)) {
  const noMaterial = k === 'minero' || k === 'demolicion'; // sin recetas: al fallar no pierden nada
  const last = k === 'demolicion' ? { siege: { dmg: 1 }, text: '+1 al daño de cada golpe al demoler.' }
    : k === 'cerveceria' || k === 'trampero' ? { skill: { [k]: 2 }, text: TRADE_TEXT.skill } : { yield: { [k]: 1 }, text: TRADE_TEXT.yield }; // el trampero no hace más fosos: los esconde mejor
  FEATS[`${k}_5`] = { name: n5, requires: { skills: { [k]: 5 } }, ...(noMaterial ? { skill: { [k]: 2 }, text: TRADE_TEXT.skill } : { lose: { [k]: 0.5 }, text: TRADE_TEXT.lose }) };
  FEATS[`${k}_10`] = { name: n10, requires: { skills: { [k]: 10 } }, pace: { [k]: 0.75 }, text: k === 'cerveceria' ? 'el barril fermenta un 25 % más rápido.' : TRADE_TEXT.pace };
  FEATS[`${k}_15`] = { name: n15, requires: { skills: { [k]: 15 } }, ...last };
}
// Sigilo (decisión del usuario, cerrajería fase 2): oculto (Hidden), +2 a Juego de manos al robar y al forzar, y quien no te
// descubrió tiene −5 para notarte (se suma a la noche: DARK_SPOT).
export const SNEAK_HAND = 2, SNEAK_NOTICE = -5;
// Fase 3 (decisión del usuario): un NPC que habla o comercia con un jugador casi no se da cuenta de nada (componente Busy, lo pone game.js).
export const BUSY_NOTICE = -15;
export const SNEAK_RANGE = 6;   // casillas (30 pies): ataque furtivo a distancia
export const STUDY_ROUNDS = 3;  // asaltos de estudio para el golpe mortal
export const HEAR_R = 8;        // oído automático: casillas a las que un jugador puede oír moverse a alguien en sigilo que no ve
export const HEAR_EVERY = 10000; // ms entre dos tiradas de oído del mismo jugador por el mismo (que no llene el registro)
export const SPRINT_MULT = 10, SPRINT_ROUNDS = 3; // dote Sprint (dotes, D3): ×10 durante 3 asaltos, una vez por día de juego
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
