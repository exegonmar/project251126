// Recetas de fabricación (tecla C). Datos puros: los resuelve `craft` en server/ecs/systems.js.
// Una receta nueva = una fila. Campos:
//   name    nombre en el menú          skill  habilidad que tira y entrena (d20 + habilidad contra dc)
//   needs   {objeto: cantidad} que se gasta al salir bien
//   lose    {objeto: cantidad} que se pierde al fallar (si no, fallar no cuesta nada)
//   item    objeto que se obtiene (al inventario, o a los pies si está lleno)
//   place   id de tile que se coloca en una casilla vecina (pide dirección)
//   on      tiles sobre los que se puede colocar (sin nadie encima); sin `on`, una casilla transitable, libre y sin objetos
//   fire    hace falta una fogata encendida a REST_R casillas o menos (cocinar)
//   liquid  {líquido: tragos} que se gastan de los recipientes que lleva (el agua del pan; LIQUIDS en rules/items.js)
//   loseLiquid {líquido: tragos} que se pierden al fallar (grados, fase 5.1: el queso sin otro material); si no, fallar no gasta líquido
//   qty     cuántos `item` salen (si no, la pila nueva del objeto o 1)
// Industria (fase 1): fabricar es un trabajo con duración (Working, como talar): moverse o pelear lo corta y cansa.
//   ms      duración con rango 0 (dnd.workMs la acorta con el rango; por defecto un asalto)
//   verb    verbo del trabajo ('fabricar' por defecto): barra [CURTIENDO n s]
//   grade   grado de la receta (novato|aprendiz|experto|maestro; épica #44): sin rango mínimo, `dc` = GRADE_DC del grado (salvo
//           `dc` explícito) y fallar gasta `lose` (por defecto, todo `needs`). Sin `grade`, se deduce de la `dc` (solo para mostrarlo)
//   station tiles de la estación que hace falta a ≤ 1 casilla (la carbonera, la tina…); el foco parpadea en ella
//   tool    herramienta que hay que llevar, no se gasta (`tool` de rules/items.js, también un material como el pedernal; suma su toolBonus y aplica su toolSlow)
//   vehicle clave de VEHICLES (rules/vehicles.js): sale el vehículo en una casilla libre a tu lado (no va al inventario)
// En `needs` vale un grupo: `tronco` acepta cualquier objeto con `is: 'tronco'` (matches en rules/items.js).
import { TRAP_WATERS, TRAP_LANDS } from './fishing.js';
// Guaridas, G3a: dónde se cava un foso (la tierra de las trampas de lazo, la arena, el barro y el suelo de cueva).
const PIT_LANDS = [...TRAP_LANDS, 's', 'b', ','];
import { ITEMS, COPPER, SPECIALS, DARKWOOD, PREDATOR_LEATHER } from './items.js';
import { GRADES, GRADE_DC, gradeOfDc } from './dnd.js';

export const RECIPES = {
  // Supervivencia y agricultura, fases 5 y 7 (Cocina): moler en el molino de piedra (estación `>`), hornear pan con harina y agua,
  // cocer arroz. La cerveza y el hidromiel no son recetas: se preparan en el barril (handler brew de game.js, Cervecería).
  moler: { name: 'Moler trigo', skill: 'cocina', dc: 5, needs: { trigo: 1 }, item: 'harina', qty: 2, station: ['>'], ms: 6000, verb: 'moler' },
  // Granja silvestre, fase 2: todo grano da harina (el pan la acepta igual); la cebada como el trigo, el arroz y la alfalfa menos.
  moler_cebada: { name: 'Moler cebada', skill: 'cocina', dc: 5, needs: { cebada: 1 }, item: 'harina', qty: 2, station: ['>'], ms: 6000, verb: 'moler' },
  moler_arroz: { name: 'Moler arroz', skill: 'cocina', dc: 5, needs: { arroz: 1 }, item: 'harina', qty: 1, station: ['>'], ms: 6000, verb: 'moler' },
  moler_alfalfa: { name: 'Moler alfalfa', skill: 'cocina', dc: 8, needs: { alfalfa: 2 }, item: 'harina', qty: 1, station: ['>'], ms: 6000, verb: 'moler' },
  // Granja silvestre, fase 2: guiso (carne, nabo y hierbas con agua, al fuego).
  guiso: { name: 'Guiso', skill: 'cocina', dc: 12, needs: { carne: 1, nabo: 1, hierbas: 1 }, liquid: { agua: 2 }, lose: { nabo: 1 }, item: 'guiso', qty: 2, fire: true, ms: 10000, verb: 'cocinar' },
  pan: { name: 'Pan', skill: 'cocina', dc: 10, needs: { harina: 2 }, liquid: { agua: 1 }, lose: { harina: 1 }, item: 'pan', qty: 2, fire: true, ms: 8000, verb: 'hornear' },
  // Grados, fase 5.1: la cocina de cada grado (lo de antes es de novato). El pastel llena más y dura un día; el queso (leche
  // cuajada) casi no se pudre; el banquete (todo lo anterior con azafrán) sacia hambre y sed de cuatro.
  pastel_de_carne: { name: 'Pastel de carne', skill: 'cocina', grade: 'aprendiz', needs: { harina: 2, carne: 1 }, liquid: { agua: 1 }, lose: { harina: 1, carne: 1 },
    item: 'pastel_de_carne', qty: 2, fire: true, ms: 12000, verb: 'hornear' },
  queso: { name: 'Queso', skill: 'cocina', grade: 'experto', needs: {}, liquid: { leche: 4 }, loseLiquid: { leche: 2 }, item: 'queso', qty: 2, fire: true, ms: 15000, verb: 'cuajar' },
  banquete: { name: 'Banquete', skill: 'cocina', grade: 'maestro', needs: { carne_asada: 2, pan: 2, queso: 1, azafran: 1 }, lose: { azafran: 1, queso: 1 },
    item: 'banquete', qty: 4, fire: true, ms: 30000, verb: 'cocinar' },
  cocer_arroz: { name: 'Cocer arroz', skill: 'cocina', dc: 8, needs: { arroz: 1 }, liquid: { agua: 1 }, lose: { arroz: 1 }, item: 'arroz_cocido', qty: 2, fire: true, ms: 6000, verb: 'cocer' },
  // Supervivencia y agricultura, fase 3: arar un surco (tile `;`, rules/farming.js) donde se siembra. Es de quien lo ara (`field`: le llegan los avisos), pero cualquiera siembra y cosecha.
  arar: { name: 'Arar un surco', skill: 'agricultura', dc: 5, needs: {}, tool: 'azada', place: ';', on: ['g', 'p', 'f', 'y', 'j', 'b', 'e'], ms: 6000, verb: 'arar' },
  pedernal: { name: 'Pedernal', skill: 'supervivencia', dc: 10, needs: { piedra: 2 }, lose: { piedra: 1 }, item: 'pedernal' },
  fogata:   { name: 'Fogata', skill: 'supervivencia', dc: 12, needs: { tronco: 3, fibra: 1 }, tool: 'pedernal', place: 'F' }, // la fibra es la yesca; el pedernal no se gasta
  avivar:   { name: 'Avivar una fogata (o la ceniza)', skill: 'supervivencia', dc: 5, needs: { tronco: 1 }, place: 'F', on: ['F', 'e'] },
  asar:     { name: 'Asar carne', skill: 'cocina', dc: 5, needs: { carne: 1 }, lose: { carne: 1 }, item: 'carne_asada', fire: true },
  // Pesca (fase 2): la fibra sale de cortar juncos con cuchillo (tecla c).
  cana:     { name: 'Caña de pescar', skill: 'supervivencia', dc: 10, needs: { tronco: 1, fibra: 2 }, lose: { fibra: 1 }, item: 'cana_de_pescar' },
  lazo_de_fibra: { name: 'Lazo de fibra', skill: 'supervivencia', grade: 'novato', needs: { fibra: 4 }, lose: { fibra: 2 }, item: 'lazo_de_fibra', ms: 8000, verb: 'trenzar' }, // lazos por grado (#113)
  asar_huevo: { name: 'Asar un huevo', skill: 'cocina', dc: 3, needs: { huevo: 1 }, lose: { huevo: 1 }, item: 'huevo_asado', fire: true },
  // Supervivencia, fase 2: el remedio de hierbas (se aplica contra una enfermedad: handler treat de game.js).
  remedio_de_hierbas: { name: 'Remedio de hierbas', skill: 'supervivencia', dc: 10, needs: { hierbas: 2 }, lose: { hierbas: 1 }, item: 'remedio_de_hierbas', fire: true, ms: 8000, verb: 'preparar' },
  asar_pescado: { name: 'Asar pescado', skill: 'cocina', dc: 5, needs: { pescado: 1 }, lose: { pescado: 1 }, item: 'pescado_asado', fire: true },
  // Pesca, fase 3: trampas. Se fabrican (Supervivencia) y se tienden en el agua vecina (también Supervivencia, place + on).
  // Grados, fase 5.2b: la nasa y la red son de aprendiz (antes CD 12 y 14); pierden lo mismo que antes al fallar.
  nasa:     { name: 'Nasa', skill: 'supervivencia', grade: 'aprendiz', needs: { tronco: 2, fibra: 2 }, lose: { fibra: 1 }, item: 'nasa' },
  red:      { name: 'Red', skill: 'supervivencia', grade: 'aprendiz', needs: { fibra: 6 }, lose: { fibra: 2 }, item: 'red' },
  // Grados, fase 5.2b (Supervivencia): la trampa de lazo (aprendiz) y la red de cáñamo (experto); remedios con hierbas raras.
  trampa_de_lazo: { name: 'Trampa de lazo', skill: 'supervivencia', grade: 'aprendiz', needs: { fibra: 3, tronco: 1 }, lose: { fibra: 1 }, item: 'trampa_de_lazo', ms: 8000, verb: 'trenzar' },
  tender_lazo: { name: 'Tender una trampa de lazo', skill: 'supervivencia', dc: 5, needs: { trampa_de_lazo: 1 }, place: '\u00fc', on: TRAP_LANDS },
  cuerda:   { name: 'Cuerda', skill: 'supervivencia', grade: 'novato', needs: { fibra: 8 }, lose: { fibra: 2 }, item: 'cuerda', ms: 12000, verb: 'trenzar' },
  red_de_canamo: { name: 'Red de cáñamo', skill: 'supervivencia', grade: 'experto', needs: { canamo: 6 }, lose: { canamo: 3 }, item: 'red_de_canamo', ms: 15000, verb: 'trenzar' },
  // G4c (#111, #113): lo que se trenza con la seda de las telarañas (Supervivencia, maestro; decisión del usuario).
  red_de_seda: { name: 'Red de seda', skill: 'supervivencia', grade: 'maestro', needs: { seda_de_arana: 6 }, lose: { seda_de_arana: 3 }, item: 'red_de_seda', ms: 15000, verb: 'trenzar' },
  lazo_de_seda: { name: 'Lazo de seda', skill: 'supervivencia', grade: 'maestro', needs: { seda_de_arana: 4 }, lose: { seda_de_arana: 2 }, item: 'lazo_de_seda', ms: 10000, verb: 'trenzar' },
  remedio_fuerte: { name: 'Remedio fuerte', skill: 'supervivencia', grade: 'experto', needs: { hierba_de_sangre: 2, hierbas: 1 }, lose: { hierba_de_sangre: 1 },
    item: 'remedio_fuerte', fire: true, ms: 10000, verb: 'preparar' },
  elixir_flor_de_luna: { name: 'Elixir de flor de luna', skill: 'supervivencia', grade: 'maestro', needs: { flor_de_luna: 1, hierbas: 1 }, lose: { flor_de_luna: 1 },
    item: 'elixir_flor_de_luna', fire: true, ms: 15000, verb: 'preparar' },
  tender_nasa: { name: 'Tender una nasa', skill: 'supervivencia', dc: 5, needs: { nasa: 1 }, place: 'N', on: TRAP_WATERS },
  tender_red:  { name: 'Tender la red', skill: 'supervivencia', dc: 5, needs: { red: 1 }, place: 'H', on: TRAP_WATERS },
  // Industria, fase 1: carbón vegetal (Leñador 3 desbloquea la carbonera) y curtido de pieles (Curtidor).
  carbonera:  { name: 'Carbonera', skill: 'lenador', grade: 'novato', needs: { piedra: 6, tronco: 2 }, place: 'B', ms: 10000, verb: 'construir' },
  carbon:     { name: 'Carbón vegetal', skill: 'lenador', grade: 'novato', needs: { tronco: 3 }, lose: { tronco: 1 }, item: 'carbon', qty: 2,
    station: ['B'], ms: 20000, verb: 'carbonear' },
  tina:       { name: 'Tina de curtido', skill: 'curtidor', dc: 10, needs: { tronco: 3, piedra: 2 }, place: 'U', ms: 8000, verb: 'construir' },
  // Grados, fase 4.5 (#56): curtir cada piel con su grado.
  cuero_grueso: { name: 'Cuero grueso', skill: 'curtidor', grade: 'aprendiz', needs: { piel_gruesa: 2 }, lose: { piel_gruesa: 1 }, item: 'cuero_grueso', station: ['U'], ms: 25000, verb: 'curtir' },
  cuero_depredador: { name: 'Cuero de depredador', skill: 'curtidor', grade: 'experto', needs: { piel_depredador: 2 }, lose: { piel_depredador: 1 }, item: 'cuero_depredador', station: ['U'], ms: 30000, verb: 'curtir' },
  cuero_oso: { name: 'Cuero de oso', skill: 'curtidor', grade: 'maestro', needs: { piel_oso: 2 }, lose: { piel_oso: 1 }, item: 'cuero_oso', station: ['U'], ms: 40000, verb: 'curtir' },
  // Grados, fase 5.3b: equipo de cuero, la acolchada de lino y la ropa (Curtidor: también cose la tela).
  mochila:    { name: 'Mochila de cuero', skill: 'curtidor', grade: 'aprendiz', needs: { cuero_curtido: 2, correa: 2 }, lose: { correa: 1 }, item: 'mochila', tool: 'cuchillo', ms: 15000, verb: 'coser' },
  carcaj:     { name: 'Carcaj de cuero', skill: 'curtidor', grade: 'aprendiz', needs: { cuero_curtido: 2, correa: 1 }, lose: { correa: 1 }, item: 'carcaj', tool: 'cuchillo', ms: 12000, verb: 'coser' },
  silla_depredador: { name: 'Silla de montar de depredador', skill: 'curtidor', grade: 'experto', needs: { cuero_depredador: 3, correa: 2 }, lose: { correa: 1 },
    item: 'silla_depredador', tool: 'cuchillo', ms: 30000, verb: 'coser' },
  acolchada_de_lino: { name: 'Armadura acolchada de lino', skill: 'curtidor', grade: 'aprendiz', needs: { lino: 6, correa: 1 }, lose: { lino: 2 }, item: 'acolchada_de_lino', tool: 'cuchillo', ms: 20000, verb: 'coser' },
  harapos:    { name: 'Harapos', skill: 'curtidor', dc: 5, needs: { fibra: 3 }, item: 'harapos', ms: 6000, verb: 'coser' },
  ropa_campesino: { name: 'Ropa de campesino', skill: 'curtidor', grade: 'aprendiz', needs: { lino: 4, correa: 1 }, lose: { lino: 1 }, item: 'ropa_campesino', tool: 'cuchillo', ms: 15000, verb: 'coser' },
  ropa_abrigo: { name: 'Ropa de abrigo', skill: 'curtidor', grade: 'aprendiz', needs: { piel: 3, correa: 1 }, lose: { piel: 1 }, item: 'ropa_abrigo', tool: 'cuchillo', ms: 20000, verb: 'coser' },
  ropa_explorador: { name: 'Ropa de explorador', skill: 'curtidor', grade: 'experto', needs: { cuero_curtido: 2, lino: 3 }, lose: { lino: 1 }, item: 'ropa_explorador', tool: 'cuchillo', ms: 25000, verb: 'coser' },
  cuero_curtido: { name: 'Cuero curtido', skill: 'curtidor', dc: 10, needs: { piel: 2 }, lose: { piel: 1 }, item: 'cuero_curtido',
    station: ['U'], ms: 30000, verb: 'curtir' },
  // Mascotas, fase 4: equipo de cuero para las mascotas y el odre para ordeñar.
  silla_de_montar: { name: 'Silla de montar', skill: 'curtidor', grade: 'aprendiz', needs: { cuero_grueso: 3, correa: 2 }, lose: { correa: 1 }, item: 'silla_de_montar', tool: 'cuchillo', ms: 20000, verb: 'coser' },
  alforjas:   { name: 'Alforjas', skill: 'curtidor', dc: 10, needs: { cuero_curtido: 2, correa: 2 }, item: 'alforjas', tool: 'cuchillo', ms: 12000, verb: 'coser' },
  lazo_de_cuero: { name: 'Lazo de cuero', skill: 'curtidor', grade: 'aprendiz', needs: { cuero_curtido: 1, correa: 2 }, lose: { correa: 1 }, item: 'lazo_de_cuero', tool: 'cuchillo', ms: 10000, verb: 'trenzar' },
  lazo_de_depredador: { name: 'Lazo de cuero de depredador', skill: 'curtidor', grade: 'experto', needs: { cuero_depredador: 1, correa: 2 }, lose: { correa: 1 }, item: 'lazo_de_depredador', tool: 'cuchillo', ms: 12000, verb: 'trenzar' },
  odre:       { name: 'Odre', skill: 'curtidor', dc: 8, needs: { cuero_curtido: 1, correa: 1 }, item: 'odre', tool: 'cuchillo', ms: 8000, verb: 'coser' },
  saco_de_dormir: { name: 'Saco de dormir', skill: 'curtidor', dc: 8, needs: { cuero_curtido: 2, correa: 1 }, item: 'saco_de_dormir', tool: 'cuchillo', ms: 10000, verb: 'coser' },
  // Tenderlo en el suelo (tile `_`): cualquiera, sin herramienta ni tirada (dc 0); fuera de la ciudad, como todo lo colocado.
  colocar_saco_de_dormir: { name: 'Tender el saco de dormir', skill: 'supervivencia', dc: 0, needs: { saco_de_dormir: 1 }, place: '_', ms: 2000, verb: 'tender' },
  // Vida de los NPC, fase 3: la armadura acolchada (la vende el curtidor) no tenía receta: tela de fibra acolchada y cosida.
  acolchada:  { name: 'Armadura acolchada', skill: 'curtidor', dc: 10, needs: { fibra: 6, correa: 1 }, item: 'acolchada', tool: 'cuchillo', ms: 15000, verb: 'coser' },
  correas:    { name: 'Correas', skill: 'curtidor', dc: 8, needs: { cuero_curtido: 1 }, item: 'correa', qty: 4, tool: 'cuchillo', ms: 5000, verb: 'cortar' },
  honda:      { name: 'Honda', skill: 'curtidor', dc: 8, needs: { cuero_curtido: 1, correa: 1 }, item: 'honda', tool: 'cuchillo', ms: 6000, verb: 'coser' },
  armadura_cuero: { name: 'Armadura de cuero', skill: 'curtidor', grade: 'novato', needs: { cuero_curtido: 4, correa: 2 }, lose: { correa: 1 },
    item: 'cuero', tool: 'cuchillo', ms: 20000, verb: 'coser' },
  // Industria, fase 2: carpintería (banco de sierra → tablas; mesa de carpintero → mangos y muebles; muros y suelos de madera).
  banco_sierra: { name: 'Banco de sierra', skill: 'carpintero', dc: 10, needs: { tronco: 4, piedra: 2 }, tool: 'serrucho', place: 'W', ms: 10000, verb: 'construir' },
  tablas:     { name: 'Tablas', skill: 'carpintero', dc: 8, needs: { tronco: 1 }, item: 'tabla', qty: 3, station: ['W'], ms: 8000, verb: 'aserrar' },
  // Grados, fase 4.3 (#54): aserrar las maderas de experto y de maestro (grado de la madera).
  tablas_tejo:   { name: 'Tablas de tejo', skill: 'carpintero', grade: 'experto', needs: { tronco_tejo: 1 }, item: 'tabla_tejo', qty: 3, station: ['W'], ms: 12000, verb: 'aserrar' },
  tablas_fresno: { name: 'Tablas de fresno', skill: 'carpintero', grade: 'experto', needs: { tronco_fresno: 1 }, item: 'tabla_fresno', qty: 3, station: ['W'], ms: 12000, verb: 'aserrar' },
  tablas_oscuras: { name: 'Tablas de madera oscura', skill: 'carpintero', grade: 'maestro', needs: { tronco_oscuro: 1 }, item: 'tabla_oscura', qty: 3, station: ['W'], ms: 15000, verb: 'aserrar' },
  tablas_roble: { name: 'Tablas de roble', skill: 'carpintero', dc: 12, needs: { tronco_roble: 1 }, item: 'tabla_roble', qty: 3, station: ['W'], ms: 10000, verb: 'aserrar' },
  mesa_carpintero: { name: 'Mesa de carpintero', skill: 'carpintero', dc: 10, needs: { tabla: 4 }, tool: 'martillo', place: 'T', ms: 10000, verb: 'construir' },
  mango:      { name: 'Mangos de roble', skill: 'carpintero', grade: 'novato', needs: { tabla_roble: 1 }, item: 'mango', qty: 2, station: ['T'], tool: 'serrucho', ms: 8000, verb: 'tallar' },
  silla:      { name: 'Silla', skill: 'carpintero', dc: 10, needs: { tabla: 3 }, item: 'silla', station: ['T'], tool: 'martillo', ms: 10000 },
  mesa:       { name: 'Mesa', skill: 'carpintero', dc: 12, needs: { tabla: 5 }, item: 'mesa', station: ['T'], tool: 'martillo', ms: 15000 },
  cama:       { name: 'Cama', skill: 'carpintero', grade: 'novato', needs: { tabla: 4, piel: 2 }, item: 'cama', station: ['T'], tool: 'martillo', ms: 15000 },
  balde:      { name: 'Balde', skill: 'carpintero', dc: 8, needs: { tabla: 3 }, item: 'balde', station: ['T'], tool: 'martillo', ms: 8000 }, // fase 7: 12 tragos
  barril:     { name: 'Barril', skill: 'carpintero', grade: 'novato', needs: { tabla: 4, correa: 2 }, lose: { correa: 1 }, item: 'barril', station: ['T'], tool: 'martillo', ms: 15000 }, // cerveza (supervivencia, fase 5)
  cofre:      { name: 'Cofre', skill: 'carpintero', grade: 'novato', needs: { tabla: 5, correa: 2 }, lose: { correa: 1 }, item: 'cofre', station: ['T'], tool: 'martillo', ms: 15000 },
  // Grados, fase 5.3a: muebles por grado (roble aprendiz, fresno experto, madera oscura maestro); estante y armario (aprendiz).
  silla_roble: { name: 'Silla de roble', skill: 'carpintero', grade: 'aprendiz', needs: { tabla_roble: 3 }, lose: { tabla_roble: 1 }, item: 'silla_roble', station: ['T'], tool: 'martillo', ms: 12000 },
  mesa_roble: { name: 'Mesa de roble', skill: 'carpintero', grade: 'aprendiz', needs: { tabla_roble: 5 }, lose: { tabla_roble: 2 }, item: 'mesa_roble', station: ['T'], tool: 'martillo', ms: 16000 },
  cama_roble: { name: 'Cama de roble', skill: 'carpintero', grade: 'aprendiz', needs: { tabla_roble: 4, piel: 2 }, lose: { tabla_roble: 2 }, item: 'cama_roble', station: ['T'], tool: 'martillo', ms: 16000 },
  cama_fresno: { name: 'Cama de fresno', skill: 'carpintero', grade: 'experto', needs: { tabla_fresno: 4, cuero_curtido: 2 }, lose: { tabla_fresno: 2 }, item: 'cama_fresno', station: ['T'], tool: 'martillo', ms: 18000 },
  sillon_fresno: { name: 'Sillón de fresno', skill: 'carpintero', grade: 'experto', needs: { tabla_fresno: 3, cuero_curtido: 1 }, lose: { tabla_fresno: 1 }, item: 'sillon_fresno', station: ['T'], tool: 'martillo', ms: 16000 },
  estante:    { name: 'Estante', skill: 'carpintero', grade: 'aprendiz', needs: { tabla: 3 }, lose: { tabla: 1 }, item: 'estante', station: ['T'], tool: 'martillo', ms: 10000 },
  armario:    { name: 'Armario', skill: 'carpintero', grade: 'aprendiz', needs: { tabla: 8, correa: 2 }, lose: { tabla: 3 }, item: 'armario', station: ['T'], tool: 'martillo', ms: 20000 },
  cofre_oscuro: { name: 'Cofre de madera oscura', skill: 'carpintero', grade: 'maestro', needs: { tabla_oscura: 5, correa: 2 }, lose: { tabla_oscura: 2 }, item: 'cofre_oscuro', station: ['T'], tool: 'martillo', ms: 20000 },
  // Vehículos, fase 1: la carretilla (de madera, rueda incluida). Sale a tu lado: G la agarra, o abre su carga.
  carretilla: { name: 'Carretilla', skill: 'carpintero', grade: 'novato', needs: { tabla: 6, mango: 2 }, lose: { tabla: 2 }, vehicle: 'carretilla',
    station: ['T'], tool: 'martillo', ms: 20000, tab: 'Vehículos' },
  // Vehículos, fase 2: el carro. El herrero hace las ruedas (madera dura + aro de hierro, en la fragua), el curtidor el arnés con
  // riendas y hebillas, y el carpintero arma el carro (el chasis de roble con sus piezas). Rangos medio-altos.
  rueda:      { name: 'Rueda de roble', skill: 'herrero', grade: 'aprendiz', needs: { tabla_roble: 2, barra_hierro: 1 }, lose: { tabla_roble: 1 }, item: 'rueda',
    station: ['Z'], tool: 'martillo', ms: 20000, verb: 'forjar', tab: 'Vehículos' },
  arnes:      { name: 'Arnés con riendas', skill: 'curtidor', grade: 'aprendiz', needs: { cuero_grueso: 2, correa: 4, barra_hierro: 1 }, lose: { correa: 1 }, item: 'arnes',
    tool: 'cuchillo', ms: 20000, verb: 'coser', tab: 'Vehículos' },
  carro:      { name: 'Carro', skill: 'carpintero', grade: 'aprendiz', needs: { tabla_roble: 8, rueda: 2, arnes: 1 }, lose: { tabla_roble: 2 }, vehicle: 'carro',
    station: ['T'], tool: 'martillo', ms: 40000, tab: 'Vehículos' },
  // Fase 3: la carreta (dos casillas; se conduce desde el pescante). Rango alto.
  carreta:    { name: 'Carreta', skill: 'carpintero', grade: 'experto', needs: { tabla_fresno: 16, rueda: 4, arnes: 1 }, lose: { tabla_fresno: 4 }, vehicle: 'carreta',
    station: ['T'], tool: 'martillo', ms: 60000, tab: 'Vehículos' },
  // Embarcaciones, fase 1: el remo (en el banco de carpintero) y la canoa, que se arma donde estés (en la orilla: sin estación) y
  // sale a tu lado, en tierra o en el agua.
  remo:       { name: 'Remo', skill: 'carpintero', grade: 'novato', needs: { tabla: 2 }, item: 'remo', station: ['T'], tool: 'serrucho', ms: 10000, verb: 'tallar', tab: 'Vehículos' },
  canoa:      { name: 'Canoa', skill: 'carpintero', grade: 'aprendiz', needs: { tabla: 8, correa: 2 }, lose: { tabla: 2 }, vehicle: 'canoa',
    tool: 'martillo', ms: 30000, tab: 'Vehículos' },
  // Fase 2: el bote de remos (cuatro casillas), de roble. Rango alto; también sin estación.
  bote:       { name: 'Bote de remos', skill: 'carpintero', grade: 'experto', needs: { tabla_fresno: 12, correa: 4 }, lose: { tabla_fresno: 3 }, vehicle: 'bote',
    tool: 'martillo', ms: 60000, tab: 'Vehículos' },
  puerta:     { name: 'Puerta', skill: 'carpintero', grade: 'novato', needs: { tabla: 4, correa: 2 }, lose: { correa: 1 }, item: 'puerta', station: ['T'], tool: 'martillo', ms: 15000 },
  muro_madera: { name: 'Muro de madera', skill: 'carpintero', dc: 8, needs: { tabla: 4 }, tool: 'martillo', place: 'V', ms: 8000, verb: 'construir' },
  suelo_madera: { name: 'Suelo de madera', skill: 'carpintero', dc: 5, needs: { tabla: 2 }, tool: 'martillo', place: 'P', ms: 5000, verb: 'construir' },
  // G4d2 (#102): pasarela sobre pilotes, solo sobre charco turbio (agua poco profunda del pantano); desmontarla devuelve el agua.
  pasarela: { name: 'Pasarela de madera', skill: 'carpintero', grade: 'novato', needs: { tabla: 2 }, tool: 'martillo', place: '\u00cd', on: ['z'], ms: 6000, verb: 'construir' },
  // Mampostería (banco de cantero → bloques; muros, suelos y columnas de piedra; colocar puertas).
  banco_cantero: { name: 'Banco de cantero', skill: 'mampostero', dc: 10, needs: { piedra: 4, tronco: 2 }, tool: 'cincel', place: 'Q', ms: 10000, verb: 'construir' },
  // Supervivencia y agricultura, fase 7: el molino de piedra (dos piedras y una palanca; estación de moler, tile `>`).
  molino:     { name: 'Molino de piedra', skill: 'mampostero', dc: 12, needs: { bloque_piedra: 2, mango: 1 }, tool: 'cincel', place: '>', ms: 12000, verb: 'construir' },
  bloque:     { name: 'Bloque de piedra', skill: 'mampostero', dc: 10, needs: { piedra: 2 }, lose: { piedra: 1 }, item: 'bloque_piedra', station: ['Q'], tool: 'cincel', ms: 8000, verb: 'labrar' },
  // Grados, fase 4.4 (#55): granito (experto) y mármol (maestro): labrar y levantar muros más fuertes.
  bloque_granito: { name: 'Bloque de granito', skill: 'mampostero', grade: 'experto', needs: { granito: 2 }, lose: { granito: 1 }, item: 'bloque_granito', station: ['Q'], tool: 'cincel', ms: 12000, verb: 'labrar' },
  bloque_marmol: { name: 'Bloque de mármol', skill: 'mampostero', grade: 'maestro', needs: { marmol: 2 }, lose: { marmol: 1 }, item: 'bloque_marmol', station: ['Q'], tool: 'cincel', ms: 15000, verb: 'labrar' },
  muro_granito: { name: 'Muro de granito', skill: 'mampostero', grade: 'experto', needs: { bloque_granito: 3 }, lose: { bloque_granito: 1 }, tool: 'martillo', place: '\u00f8', ms: 14000, verb: 'construir' },
  muro_marmol: { name: 'Muro de mármol', skill: 'mampostero', grade: 'maestro', needs: { bloque_marmol: 3 }, lose: { bloque_marmol: 1 }, tool: 'martillo', place: '\u00fa', ms: 16000, verb: 'construir' },
  muro_piedra: { name: 'Muro de piedra', skill: 'mampostero', dc: 10, needs: { bloque_piedra: 3 }, tool: 'martillo', place: 'M', ms: 10000, verb: 'construir' },
  suelo_piedra: { name: 'Suelo de piedra', skill: 'mampostero', dc: 5, needs: { bloque_piedra: 1 }, tool: 'martillo', place: 'S', ms: 5000, verb: 'construir' },
  columna:    { name: 'Columna', skill: 'mampostero', grade: 'novato', needs: { bloque_piedra: 4 }, tool: 'martillo', place: 'C', ms: 12000, verb: 'construir' },
  // Grados, fase 5.3a: el pozo (aprendiz: agua dulce donde se construya) y suelos y columnas de granito (experto) y mármol (maestro).
  pozo:       { name: 'Pozo', skill: 'mampostero', grade: 'aprendiz', needs: { bloque_piedra: 6, balde: 1, cuerda: 1 }, lose: { bloque_piedra: 2 }, tool: 'martillo', place: '\u00a9', ms: 25000, verb: 'construir' },
  suelo_granito: { name: 'Suelo de granito', skill: 'mampostero', grade: 'experto', needs: { bloque_granito: 1 }, tool: 'martillo', place: '\u00aa', ms: 6000, verb: 'construir' },
  suelo_marmol: { name: 'Suelo de mármol', skill: 'mampostero', grade: 'maestro', needs: { bloque_marmol: 1 }, tool: 'martillo', place: '\u00ab', ms: 7000, verb: 'construir' },
  columna_granito: { name: 'Columna de granito', skill: 'mampostero', grade: 'experto', needs: { bloque_granito: 4 }, lose: { bloque_granito: 1 }, tool: 'martillo', place: '\u00ac', ms: 14000, verb: 'construir' },
  columna_marmol: { name: 'Columna de mármol', skill: 'mampostero', grade: 'maestro', needs: { bloque_marmol: 4 }, lose: { bloque_marmol: 1 }, tool: 'martillo', place: '\u00ad', ms: 16000, verb: 'construir' },
  // G4b1 (#87): la tumba (lápida de piedra sobre una fosa); la cripta de no muertos tiene las suyas.
  tumba:      { name: 'Tumba', skill: 'mampostero', grade: 'aprendiz', needs: { bloque_piedra: 2 }, lose: { bloque_piedra: 1 }, tool: 'martillo', place: '\u00c1', ms: 10000, verb: 'construir' },
  // Mascotas, fase 2: corrales (sin estación). La cerca rústica (troncos, Supervivencia) es para quien no sabe carpintería.
  cerca:      { name: 'Cerca', skill: 'carpintero', dc: 6, needs: { tabla: 2 }, tool: 'martillo', place: '#', ms: 6000, verb: 'construir' },
  // Inicio rápido (#118, épica #125; decisión del usuario): construcción rústica, 1 a 1 con troncos o rocas, sin herramienta ni
  // estación (para instalarse en los páramos al empezar). Aguanta menos que lo trabajado (`hp` en tiles.js). La roca se rompe a
  // mano en 3 piedras. El hogar rústico es una fogata de piedra que arde el doble; apagado se aviva con un tronco.
  romper_roca: { name: 'Romper una roca', skill: 'supervivencia', dc: 0, needs: { roca: 1 }, item: 'piedra', qty: 3, ms: 3000, verb: 'romper' },
  muro_troncos: { name: 'Muro de troncos', skill: 'carpintero', grade: 'novato', needs: { tronco: 1 }, place: '\u00b0', ms: 10000, verb: 'construir' },
  suelo_troncos: { name: 'Suelo de troncos', skill: 'carpintero', grade: 'novato', needs: { tronco: 1 }, place: '\u00b1', ms: 6000, verb: 'construir' },
  puerta_improvisada: { name: 'Puerta improvisada', skill: 'carpintero', grade: 'novato', needs: { tronco: 2, fibra: 1 }, lose: { fibra: 1 }, place: '\u00b2', ms: 10000, verb: 'construir' },
  muro_roca: { name: 'Muro de roca', skill: 'mampostero', grade: 'novato', needs: { roca: 1 }, place: '\u00b4', ms: 12000, verb: 'construir' },
  suelo_roca: { name: 'Suelo de roca', skill: 'mampostero', grade: 'novato', needs: { roca: 1 }, place: '\u00b5', ms: 6000, verb: 'construir' },
  hogar_rustico: { name: 'Hogar rústico', skill: 'supervivencia', grade: 'novato', needs: { roca: 4, tronco: 2 }, lose: { tronco: 1 }, tool: 'pedernal', place: '\u00b6', ms: 12000, verb: 'construir' },
  avivar_hogar: { name: 'Avivar el hogar rústico', skill: 'supervivencia', dc: 5, needs: { tronco: 1 }, place: '\u00b6', on: ['\u00b6', '\u00b7'] },
  cerca_rustica: { name: 'Cerca rústica', skill: 'supervivencia', dc: 8, needs: { tronco: 2 }, place: '#', ms: 10000, verb: 'construir' },
  tranquera:  { name: 'Tranquera', skill: 'carpintero', dc: 10, needs: { tabla: 3, correa: 2 }, lose: { correa: 1 }, tool: 'martillo', place: '9', ms: 10000, verb: 'construir' },
  // Granja silvestre, fase 3 (issue #27): espantapájaros (Agricultura, como una silla: troncos y paja, o forraje).
  espantapajaros: { name: 'Espantapájaros', skill: 'agricultura', dc: 5, needs: { tronco: 2, paja: 3 }, place: '\u00ea', ms: 8000, verb: 'construir' },
  espantapajaros_forraje: { name: 'Espantapájaros (de forraje)', skill: 'agricultura', dc: 5, needs: { tronco: 2, forraje: 3 }, place: '\u00ea', ms: 8000, verb: 'construir' },
  comedero:   { name: 'Comedero', skill: 'carpintero', dc: 8, needs: { tabla: 3 }, tool: 'martillo', place: '$', ms: 8000, verb: 'construir' },
  colocar_puerta: { name: 'Colocar una puerta', skill: 'mampostero', dc: 8, needs: { puerta: 1 }, tool: 'martillo', place: 'D', ms: 6000, verb: 'colocar' },
  // Industria, fase 3: herrería. Estaciones (bloques del mampostero) y fundir barras; forjar y joyería, más abajo (FORGE, JEWELS).
  horno_fundicion: { name: 'Horno de fundición', skill: 'herrero', dc: 12, needs: { bloque_piedra: 6, piedra: 2 }, tool: 'martillo', place: 'Y', ms: 15000, verb: 'construir' },
  fragua:     { name: 'Fragua', skill: 'herrero', dc: 12, needs: { bloque_piedra: 4, barra_hierro: 2 }, tool: 'martillo', place: 'Z', ms: 15000, verb: 'construir' },
  // Estructuras, fase 3: defensas de metal. La reja se levanta en su sitio; las puertas se forjan y se colocan (colocar_<clave>).
  reja:       { name: 'Reja de hierro', skill: 'herrero', grade: 'aprendiz', needs: { barra_hierro: 4 }, tool: 'martillo', place: '!', ms: 15000, verb: 'construir' },
  puerta_reforzada: { name: 'Puerta reforzada', skill: 'herrero', grade: 'aprendiz', needs: { puerta: 1, barra_hierro: 2 }, item: 'puerta_reforzada', station: ['Z'], tool: 'martillo', ms: 20000, verb: 'remachar' },
  puerta_hierro: { name: 'Puerta de hierro', skill: 'herrero', grade: 'aprendiz', needs: { barra_hierro: 6 }, item: 'puerta_hierro', station: ['Z'], tool: 'martillo', ms: 30000, verb: 'forjar' },
  // Cerrajería, fase 1: la puerta de reja (barrotes que dejan ver; la de las celdas) y el torno de cerrajero, donde se hacen las
  // cerraduras (rules/locks.js: cobre → hierro → más hierro → acero) y se duplican las llaves (la llave a copiar va en la mochila).
  // Pestaña propia en fabricar (`tab`). Las cerraduras se ponen después de colocar (mirar → Enter: handler fitLock de game.js).
  puerta_reja: { name: 'Puerta de reja', skill: 'herrero', grade: 'aprendiz', needs: { barra_hierro: 4 }, item: 'puerta_reja', station: ['Z'], tool: 'martillo', ms: 20000, verb: 'forjar' },
  torno_cerrajero: { name: 'Torno de cerrajero', skill: 'cerrajeria', dc: 10, needs: { tabla: 4, barra_hierro: 2 }, tool: 'martillo', place: '\u00e9', ms: 15000, verb: 'construir' },
  // Fase 2: sin rango mínimo; la CD apunta a un grado (GRADE_DC de rules/dnd.js: novato 10, aprendiz 17, experto 22, maestro 27)
  // y fallar gasta el material (`lose` = `needs`). Las ganzúas (forzar con Juego de manos: handler pick de game.js): las
  // improvisadas con Supervivencia y un cuchillo, en cualquier lado; las de metal en el torno.
  cerradura: { name: 'Cerradura simple', skill: 'cerrajeria', dc: 10, needs: { barra_cobre: 1 }, lose: { barra_cobre: 1 }, item: 'cerradura', station: ['\u00e9'], tool: 'martillo', ms: 10000, tab: 'Cerrajería' },
  cerradura_media: { name: 'Cerradura media', skill: 'cerrajeria', dc: 17, needs: { barra_hierro: 1 }, lose: { barra_hierro: 1 }, item: 'cerradura_media', station: ['\u00e9'], tool: 'martillo', ms: 15000, tab: 'Cerrajería' },
  cerradura_buena: { name: 'Cerradura buena', skill: 'cerrajeria', dc: 22, needs: { barra_hierro: 2 }, lose: { barra_hierro: 2 }, item: 'cerradura_buena', station: ['\u00e9'], tool: 'martillo', ms: 20000, tab: 'Cerrajería' },
  cerradura_excelente: { name: 'Cerradura excelente', skill: 'cerrajeria', dc: 27, needs: { barra_acero: 1, barra_hierro: 1 }, lose: { barra_acero: 1, barra_hierro: 1 }, item: 'cerradura_excelente', station: ['\u00e9'], tool: 'martillo', ms: 30000, tab: 'Cerrajería' },
  duplicar_llave: { name: 'Duplicar una llave', skill: 'cerrajeria', dc: 10, needs: { barra_cobre: 1 }, lose: { barra_cobre: 1 }, item: 'llave', copyKey: true, station: ['\u00e9'], tool: 'cincel', ms: 8000, verb: 'copiar', tab: 'Cerrajería' },
  ganzua_madera: { name: 'Ganzúa de madera', skill: 'supervivencia', dc: 10, needs: { tronco: 1 }, lose: { tronco: 1 }, item: 'ganzua_madera', tool: 'cuchillo', ms: 6000, verb: 'tallar', tab: 'Cerrajería' },
  ganzua_hueso: { name: 'Ganzúa de hueso', skill: 'supervivencia', dc: 10, needs: { hueso: 1 }, lose: { hueso: 1 }, item: 'ganzua_hueso', tool: 'cuchillo', ms: 6000, verb: 'tallar', tab: 'Cerrajería' },
  ganzua_hierro: { name: 'Ganzúa de hierro', skill: 'cerrajeria', dc: 10, needs: { barra_hierro: 1 }, lose: { barra_hierro: 1 }, item: 'ganzua_hierro', station: ['\u00e9'], tool: 'cincel', ms: 10000, tab: 'Cerrajería' },
  ganzua_acero: { name: 'Ganzúa de acero', skill: 'cerrajeria', dc: 22, needs: { barra_acero: 1 }, lose: { barra_acero: 1 }, item: 'ganzua_acero', station: ['\u00e9'], tool: 'cincel', ms: 15000, tab: 'Cerrajería' },
  // Guaridas, G3a (#73): desarmadores de trampas, igual que las ganzúas (improvisados con cuchillo; los de metal en el torno).
  desarmador_madera: { name: 'Desarmador de madera', skill: 'supervivencia', dc: 10, needs: { tronco: 1 }, lose: { tronco: 1 }, item: 'desarmador_madera', tool: 'cuchillo', ms: 6000, verb: 'tallar', tab: 'Cerrajería' },
  desarmador_hueso: { name: 'Desarmador de hueso', skill: 'supervivencia', dc: 10, needs: { hueso: 1 }, lose: { hueso: 1 }, item: 'desarmador_hueso', tool: 'cuchillo', ms: 6000, verb: 'tallar', tab: 'Cerrajería' },
  desarmador_hierro: { name: 'Desarmador de hierro', skill: 'cerrajeria', dc: 10, needs: { barra_hierro: 1 }, lose: { barra_hierro: 1 }, item: 'desarmador_hierro', station: ['\u00e9'], tool: 'cincel', ms: 10000, tab: 'Cerrajería' },
  // Herramientas de ladrón: una ganzúa y un desarmador del mismo material en un estuche (doble de usos, +1). Al fallar se
  // pierde el desarmador. Las improvisadas con cuchillo (Supervivencia); las de metal, el cerrajero en el torno.
  ladron_madera: { name: 'Estuche de ladrón de madera', skill: 'supervivencia', dc: 12, needs: { ganzua_madera: 1, desarmador_madera: 1 }, lose: { desarmador_madera: 1 }, item: 'ladron_madera', tool: 'cuchillo', ms: 8000, verb: 'armar', tab: 'Cerrajería' },
  ladron_hueso: { name: 'Estuche de ladrón de hueso', skill: 'supervivencia', dc: 12, needs: { ganzua_hueso: 1, desarmador_hueso: 1 }, lose: { desarmador_hueso: 1 }, item: 'ladron_hueso', tool: 'cuchillo', ms: 8000, verb: 'armar', tab: 'Cerrajería' },
  ladron_hierro: { name: 'Estuche de ladrón de hierro', skill: 'cerrajeria', dc: 15, needs: { ganzua_hierro: 1, desarmador_hierro: 1 }, lose: { desarmador_hierro: 1 }, item: 'ladron_hierro', station: ['\u00e9'], tool: 'cincel', ms: 12000, tab: 'Cerrajería' },
  ladron_acero: { name: 'Estuche de ladrón de acero', skill: 'cerrajeria', dc: 25, needs: { ganzua_acero: 1, desarmador_acero: 1 }, lose: { desarmador_acero: 1 }, item: 'ladron_acero', station: ['\u00e9'], tool: 'cincel', ms: 18000, tab: 'Cerrajería' },
  desarmador_acero: { name: 'Desarmador de acero', skill: 'cerrajeria', dc: 22, needs: { barra_acero: 1 }, lose: { barra_acero: 1 }, item: 'desarmador_acero', station: ['\u00e9'], tool: 'cincel', ms: 15000, tab: 'Cerrajería' },
  // Fosos (Trampero): se cavan con azada en una casilla vecina libre (`pit` = fila de PITS de rules/traps.js; no es un tile: capa
  // `pits`). La tirada sube la CD para verlo (pitDc). El de estacas lleva troncos.
  foso: { name: 'Cavar un foso', skill: 'trampero', grade: 'novato', needs: {}, pit: 'foso', on: PIT_LANDS, tool: 'azada', ms: 20000, verb: 'cavar', tab: 'Trampas' },
  // G4c (#111): trampas del Trampero que enredan (ocultas como un foso). La de red gasta una red común (al disparar, envuelve a
  // quien la pisa y cae a sus pies al soltarse); la de telaraña, seda (disparada, queda una telaraña a la vista).
  trampa_red: { name: 'Tender una trampa de red', skill: 'trampero', grade: 'aprendiz', needs: { red: 1 }, lose: {}, pit: 'trampa_red', on: PIT_LANDS, ms: 15000, verb: 'tender', tab: 'Trampas' },
  trampa_telarana: { name: 'Tender una trampa de telaraña', skill: 'trampero', grade: 'experto', needs: { seda_de_arana: 3 }, lose: { seda_de_arana: 1 }, pit: 'telarana', on: PIT_LANDS, ms: 20000, verb: 'tejer', tab: 'Trampas' },
  foso_estacas: { name: 'Cavar un foso con estacas', skill: 'trampero', grade: 'aprendiz', needs: { tronco: 2 }, lose: { tronco: 1 }, pit: 'foso_estacas', on: PIT_LANDS, tool: 'azada', ms: 30000, verb: 'cavar', tab: 'Trampas' },
  barra_cobre: { name: 'Barra de cobre', skill: 'herrero', dc: 10, needs: { mineral_cobre: 2, carbon: 1 }, lose: { carbon: 1 }, item: 'barra_cobre', station: ['Y'], ms: 15000, verb: 'fundir' },
  barra_hierro: { name: 'Barra de hierro', skill: 'herrero', grade: 'aprendiz', needs: { mineral_hierro: 2, carbon: 2 }, lose: { carbon: 1 }, item: 'barra_hierro', station: ['Y'], ms: 20000, verb: 'fundir' },
  barra_plata: { name: 'Barra de plata', skill: 'herrero', grade: 'experto', needs: { mineral_plata: 2, carbon: 1 }, lose: { carbon: 1 }, item: 'barra_plata', station: ['Y'], ms: 20000, verb: 'fundir' },
  barra_oro:  { name: 'Barra de oro', skill: 'herrero', grade: 'experto', needs: { mineral_oro: 2, carbon: 1 }, lose: { carbon: 1 }, item: 'barra_oro', station: ['Y'], ms: 20000, verb: 'fundir' },
  // Grados, fase 4.2 (#53): los metales del maestro (vetas muy raras en las cumbres).
  barra_mithral: { name: 'Barra de mithral', skill: 'herrero', grade: 'maestro', needs: { mineral_mithral: 2, carbon: 2 }, lose: { carbon: 2 }, item: 'barra_mithral', station: ['Y'], ms: 30000, verb: 'fundir' },
  barra_adamantina: { name: 'Barra de adamantina', skill: 'herrero', grade: 'maestro', needs: { mineral_adamantina: 2, carbon: 3 }, lose: { carbon: 3 }, item: 'barra_adamantina', station: ['Y'], ms: 40000, verb: 'fundir' },
  barra_acero: { name: 'Barra de acero', skill: 'herrero', grade: 'experto', needs: { barra_hierro: 1, carbon: 2 }, lose: { carbon: 2 }, item: 'barra_acero', station: ['Y'], ms: 30000, verb: 'fundir' },
};

// Forjar (fragua + martillo): objeto → [materiales con barras de hierro, grado de su categoría, segundos]. Grados (épica #44,
// fase 1): el grado de la receta es el mayor entre el de su material (cobre novato, hierro aprendiz, acero experto) y el de su
// categoría (sencilla/herramienta/ligera novato, marcial/media aprendiz, pesada experto). Cada fila da la receta de hierro y la de
// acero (`<objeto>_acero`, obra maestra, ver STEEL); las de COPPER (items.js) además la de cobre, que es la clave base
// (`<objeto>`, lo sencillo) y su hierro pasa a `<objeto>_hierro`.
const FORGE = {
  martillo:            [{ barra_hierro: 1, mango: 1 }, 'novato', 15],
  cincel:              [{ barra_hierro: 1 }, 'novato', 10],
  serrucho:            [{ barra_hierro: 1, mango: 1 }, 'novato', 15],
  cuchillo_de_cazador: [{ barra_hierro: 1, mango: 1 }, 'novato', 15],
  daga:                [{ barra_hierro: 1 }, 'novato', 15],
  hachuela:            [{ barra_hierro: 1, mango: 1 }, 'novato', 20],
  azada:               [{ barra_hierro: 1, mango: 1 }, 'novato', 15], // agricultura (supervivencia, fase 3)
  pico_ligero:         [{ barra_hierro: 1, mango: 1 }, 'novato', 20],
  pico_pesado:         [{ barra_hierro: 2, mango: 1 }, 'novato', 25],
  hacha_de_batalla:    [{ barra_hierro: 2, mango: 1 }, 'aprendiz', 25],
  maza_ligera:         [{ barra_hierro: 2, mango: 1 }, 'novato', 20],
  lanza:               [{ barra_hierro: 1, tabla_roble: 1 }, 'novato', 20],
  jabalina:            [{ barra_hierro: 1, tabla_roble: 1 }, 'novato', 15],
  tridente:            [{ barra_hierro: 2, tabla_roble: 1 }, 'aprendiz', 25],
  espada_corta:        [{ barra_hierro: 2, correa: 1 }, 'aprendiz', 25],
  espada_larga:        [{ barra_hierro: 3, correa: 1 }, 'aprendiz', 30],
  espadon:             [{ barra_hierro: 5, correa: 1 }, 'aprendiz', 40],
  escudo_ligero_de_hierro: [{ barra_hierro: 2, correa: 1 }, 'novato', 20],
  escudo_pesado_de_hierro: [{ barra_hierro: 4, correa: 2 }, 'aprendiz', 30],
  camisote_de_mallas:  [{ barra_hierro: 4, correa: 1 }, 'novato', 40],
  cota_de_mallas:      [{ barra_hierro: 6, correa: 2 }, 'aprendiz', 50],
  armadura_de_bandas:  [{ barra_hierro: 8, correa: 4, cuero_curtido: 2 }, 'experto', 60],
  // Grados, fase 3: armaduras nuevas (la categoría sigue el peso: media aprendiz, pesada experto, la completa maestro) y la rodela.
  cota_de_escamas:     [{ barra_hierro: 5, correa: 2, cuero_curtido: 1 }, 'aprendiz', 50],
  coraza:              [{ barra_hierro: 6, correa: 2 }, 'experto', 60],
  armadura_laminada:   [{ barra_hierro: 8, correa: 3, cuero_curtido: 2 }, 'experto', 60],
  media_armadura:      [{ barra_hierro: 10, correa: 4, cuero_curtido: 2 }, 'experto', 80],
  armadura_completa:   [{ barra_hierro: 12, correa: 4, cuero_curtido: 2 }, 'maestro', 120],
  rodela:              [{ barra_hierro: 1, correa: 1 }, 'novato', 15],
  // Grados, fase 2: armas nuevas del Manual del Jugador (sencillas con cobre, marciales y exóticas de hierro y acero).
  maza_pesada:         [{ barra_hierro: 2, mango: 1 }, 'novato', 20],
  lucero_del_alba:     [{ barra_hierro: 2, mango: 1 }, 'novato', 20],
  hoz:                 [{ barra_hierro: 1, mango: 1 }, 'novato', 15],
  lanza_corta:         [{ barra_hierro: 1, tabla_roble: 1 }, 'novato', 15],
  dardos:              [{ barra_hierro: 1 }, 'novato', 15, 10], // 10 dardos por barra
  estoque:             [{ barra_hierro: 2, correa: 1 }, 'aprendiz', 25],
  cimitarra:           [{ barra_hierro: 2, correa: 1 }, 'aprendiz', 25],
  martillo_de_guerra:  [{ barra_hierro: 2, mango: 1 }, 'aprendiz', 25],
  mangual_ligero:      [{ barra_hierro: 2, mango: 1 }, 'aprendiz', 25],
  mangual_pesado:      [{ barra_hierro: 3, mango: 1 }, 'aprendiz', 30],
  gran_hacha:          [{ barra_hierro: 3, mango: 1 }, 'aprendiz', 30],
  alabarda:            [{ barra_hierro: 3, tabla_roble: 1 }, 'aprendiz', 30],
  hacha_arrojadiza:    [{ barra_hierro: 1, mango: 1 }, 'aprendiz', 20],
  martillo_ligero:     [{ barra_hierro: 1, mango: 1 }, 'aprendiz', 20],
  espada_bastarda:     [{ barra_hierro: 4, correa: 1 }, 'experto', 40],
  hacha_de_guerra_enana: [{ barra_hierro: 3, mango: 1 }, 'experto', 40],
  cadena_armada:       [{ barra_hierro: 4 }, 'experto', 40],
  // A1 (#136): armas de alcance (asta larga de roble y la moharra de metal).
  lanza_larga:         [{ barra_hierro: 1, tabla_roble: 2 }, 'novato', 20],
  guja:                [{ barra_hierro: 2, tabla_roble: 2 }, 'aprendiz', 30],
  bisarma:             [{ barra_hierro: 2, tabla_roble: 2 }, 'aprendiz', 30],
  ranseur:             [{ barra_hierro: 2, tabla_roble: 2 }, 'aprendiz', 30],
  guadana:             [{ barra_hierro: 2, tabla_roble: 1 }, 'aprendiz', 30], // A2 (#137)
};
const GRADE_ORDER = GRADES.map((g) => g.name);
const atLeast = (a, b) => GRADE_ORDER[Math.max(GRADE_ORDER.indexOf(a), GRADE_ORDER.indexOf(b))];
const metal = (needs, bar) => Object.fromEntries(Object.entries(needs).map(([b, n]) => [b === 'barra_hierro' ? bar : b, n]));
const title = (item) => ITEMS[item].name[0].toUpperCase() + ITEMS[item].name.slice(1);
for (const [key, [needs, grade, secs, qty]] of Object.entries(FORGE)) {
  const base = { skill: 'herrero', station: ['Z'], tool: 'martillo', ms: secs * 1000, verb: 'forjar' };
  const forge = (item, bar, g) => ({ ...base, name: title(item), grade: atLeast(g, grade), needs: metal(needs, bar), item, ...(qty ? { qty } : {}) });
  const iron = COPPER.includes(key) ? `${key}_hierro` : key;
  if (iron !== key) RECIPES[key] = forge(key, 'barra_cobre', 'novato');
  RECIPES[iron] = forge(iron, 'barra_hierro', 'aprendiz');
  RECIPES[`${key}_acero`] = forge(`${key}_acero`, 'barra_acero', 'experto');
  // Grados, fase 4.2: mithral y adamantina, de maestro (lo que existe en items.js: SPECIALS; sin escudos de adamantina).
  if (!SPECIALS.includes(key)) continue;
  RECIPES[`${key}_mithral`] = forge(`${key}_mithral`, 'barra_mithral', 'maestro');
  if (ITEMS[`${key}_adamantina`]) RECIPES[`${key}_adamantina`] = forge(`${key}_adamantina`, 'barra_adamantina', 'maestro');
}
// Cuero tachonado: la armadura de cuero con remaches de hierro.
RECIPES.cuero_tachonado = { name: 'Armadura de cuero tachonado', skill: 'herrero', grade: 'aprendiz', needs: { cuero: 1, barra_hierro: 1 }, item: 'cuero_tachonado',
  station: ['Z'], tool: 'martillo', ms: 20000, verb: 'remachar' };
// Joyería (fragua + cincel): por ahora solo valen su coste (comercio). Grado del metal (oro experto) o de la gema (maestro).
const JEWELS = {
  brazalete_cobre:  [{ barra_cobre: 1 }, 'novato'],
  anillo_oro:       [{ barra_oro: 1 }, 'experto'],
  collar_oro:       [{ barra_oro: 2 }, 'experto'],
  anillo_granate:   [{ barra_oro: 1, granate: 1 }, 'experto'],
  anillo_esmeralda: [{ barra_oro: 1, esmeralda: 1 }, 'maestro'],
  anillo_diamante:  [{ barra_oro: 1, diamante: 1 }, 'maestro'],
};
for (const [key, [needs, grade]] of Object.entries(JEWELS)) {
  RECIPES[key] = { name: title(key), skill: 'herrero', grade, needs, item: key, station: ['Z'], tool: 'cincel', ms: 20000, verb: 'labrar' };
}

// Ciudad, fase 2: monedas. Acuñar (fragua + martillo): 1 barra → COIN_BAR monedas de su metal (fallar no la gasta); fundirlas (horno + 1 carbón)
// devuelve la barra. Un herrero que acuña no fabrica otra cosa: las monedas cuestan mineral, carbón y trabajo.
export const COIN_BAR = 50;
const MINT = { moneda_cobre: ['barra_cobre', 'novato'], moneda_plata: ['barra_plata', 'aprendiz'], moneda_oro: ['barra_oro', 'aprendiz'] }; // acuñar no gasta la barra al fallar
for (const [coin, [bar, grade]] of Object.entries(MINT)) {
  const metal = ITEMS[bar].name.replace('barra ', '');
  RECIPES[`acunar_${coin}`] = { name: `Acuñar monedas ${metal}`, skill: 'herrero', grade, needs: { [bar]: 1 }, lose: {}, item: coin, qty: COIN_BAR,
    station: ['Z'], tool: 'martillo', ms: 20000, verb: 'acuñar' };
  RECIPES[`fundir_${coin}`] = { name: `Fundir ${COIN_BAR} monedas ${metal}`, skill: 'herrero', dc: 8, needs: { [coin]: COIN_BAR, carbon: 1 }, lose: { carbon: 1 },
    item: bar, qty: 1, station: ['Y'], ms: 10000, verb: 'fundir', tab: 'Fundir' };
}

// Armas a distancia: arcos, ballesta y munición por material. Supervivencia hace lo rústico (sin estación, con cuchillo:
// rinde menos), el carpintero lo de madera en su mesa, el herrero las puntas y las balas en la fragua, y el flechero
// (Artesanía de arcos 3.5) arcos, ballesta y flechas/virotes de hueso, hierro y acero en la mesa de carpintero.
const SURV = { skill: 'supervivencia', tool: 'cuchillo', verb: 'tallar' };
const CARP = { skill: 'carpintero', station: ['T'], tool: 'serrucho', verb: 'tallar' };
const FLETCH = { skill: 'flechero', station: ['T'], tool: 'cuchillo', verb: 'tallar' };
const SMITH = { skill: 'herrero', station: ['Z'], tool: 'martillo', verb: 'forjar' };
Object.assign(RECIPES, {
  arco_rustico:      { ...SURV, name: 'Arco rústico', dc: 12, needs: { tronco: 1, fibra: 2 }, lose: { fibra: 1 }, item: 'arco_rustico', ms: 15000 },
  flechas_madera_s:  { ...SURV, name: 'Flechas de madera (rústicas)', dc: 8, needs: { tronco: 1, pluma: 1 }, item: 'flechas_madera', qty: 5, ms: 8000 },
  flechas_piedra:    { ...SURV, name: 'Flechas de piedra', dc: 10, needs: { tronco: 1, piedra: 1, pluma: 1 }, item: 'flechas_piedra', qty: 5, ms: 10000 },
  antorcha:          { ...SURV, name: 'Antorchas', dc: 5, needs: { tronco: 1 }, item: 'antorcha', qty: 2, ms: 6000 }, // día y noche, fase 3: solo madera
  lampara_cobre:     { ...SMITH, name: 'Lámpara de cobre', grade: 'novato', needs: { barra_cobre: 1 }, item: 'lampara_cobre', ms: 15000 },
  lampara_hierro:    { ...SMITH, name: 'Lámpara de hierro', grade: 'aprendiz', needs: { barra_hierro: 1 }, item: 'lampara_hierro', ms: 20000 },
  piedras_de_honda:  { ...SURV, name: 'Piedras de honda', dc: 5, needs: { piedra: 1 }, item: 'piedras_de_honda', qty: 10, ms: 4000, verb: 'buscar' },
  flechas_madera:    { ...CARP, name: 'Flechas de madera', dc: 8, needs: { tabla: 1, pluma: 2 }, item: 'flechas_madera', qty: 10, ms: 8000 },
  virotes_madera:    { ...CARP, name: 'Virotes de madera', dc: 8, needs: { tabla: 1 }, item: 'virotes_madera', qty: 10, ms: 8000 },
  puntas_hierro:     { ...SMITH, name: 'Puntas de flecha de hierro', grade: 'aprendiz', needs: { barra_hierro: 1 }, item: 'puntas_hierro', qty: 10, ms: 15000 },
  puntas_acero:      { ...SMITH, name: 'Puntas de flecha de acero', grade: 'experto', needs: { barra_acero: 1 }, item: 'puntas_acero', qty: 10, ms: 20000 },
  balas_de_honda:    { ...SMITH, name: 'Balas de honda', grade: 'aprendiz', needs: { barra_hierro: 1 }, item: 'balas_de_honda', qty: 10, ms: 10000, verb: 'fundir' },
  arco_corto:        { ...FLETCH, name: 'Arco corto', dc: 12, needs: { tabla_roble: 1, cuerda_arco: 1 }, lose: { tabla_roble: 1 }, item: 'arco_corto', ms: 20000 },
  arco_largo:        { ...FLETCH, name: 'Arco largo', grade: 'aprendiz', needs: { tabla_roble: 2, cuerda_arco: 1 }, lose: { tabla_roble: 1 }, item: 'arco_largo', ms: 30000 },
  flechas_hueso:     { ...FLETCH, name: 'Flechas de hueso', dc: 10, needs: { tabla: 1, hueso: 2, pluma: 2 }, item: 'flechas_hueso', qty: 10, ms: 10000 },
  virotes_hueso:     { ...FLETCH, name: 'Virotes de hueso', dc: 10, needs: { tabla: 1, hueso: 2 }, item: 'virotes_hueso', qty: 10, ms: 10000 },
  flechas:           { ...FLETCH, name: 'Flechas de hierro', grade: 'aprendiz', needs: { tabla: 1, puntas_hierro: 10, pluma: 2 }, item: 'flechas', qty: 10, ms: 12000 },
  virotes:           { ...FLETCH, name: 'Virotes de hierro', grade: 'aprendiz', needs: { tabla: 1, puntas_hierro: 10 }, item: 'virotes', qty: 10, ms: 12000 },
  // Grados, fase 5.3b: la cuerda de arco de cáñamo (la piden todos los arcos del Flechero) y las flechas de caza.
  cuerda_arco:       { ...FLETCH, name: 'Cuerda de arco', grade: 'aprendiz', needs: { canamo: 2 }, lose: { canamo: 1 }, item: 'cuerda_arco', station: undefined, tool: undefined, ms: 8000, verb: 'trenzar' },
  flechas_caza:      { ...FLETCH, name: 'Flechas de caza', grade: 'aprendiz', needs: { tabla: 1, puntas_hierro: 10, pluma: 2 }, item: 'flechas_caza', qty: 10, ms: 12000 },
  flechas_acero:     { ...FLETCH, name: 'Flechas de acero', grade: 'experto', needs: { tabla: 1, puntas_acero: 10, pluma: 2 }, item: 'flechas_acero', qty: 10, ms: 15000 },
  virotes_acero:     { ...FLETCH, name: 'Virotes de acero', grade: 'experto', needs: { tabla: 1, puntas_acero: 10 }, item: 'virotes_acero', qty: 10, ms: 15000 },
  // Grados, fase 2: armas nuevas. El grado es el mayor entre el del material y el de la categoría del arma (la ballesta pesada
  // es sencilla pero lleva hierro: aprendiz; los arcos compuestos, marciales de roble, hueso y cuero: experto por su hechura).
  // Grados, fase 3: escudos de madera (Carpintero, por su peso) y la armadura de pieles (Curtidor, media: aprendiz).
  escudo_ligero_de_madera: { ...CARP, name: 'Escudo ligero de madera', grade: 'novato', needs: { tabla: 2, correa: 1 }, item: 'escudo_ligero_de_madera', ms: 15000 },
  escudo_pesado_de_madera: { ...CARP, name: 'Escudo pesado de madera', grade: 'aprendiz', needs: { tabla_roble: 3, correa: 2 }, item: 'escudo_pesado_de_madera', ms: 25000 },
  escudo_torre:      { ...CARP, name: 'Escudo torre', grade: 'experto', needs: { tabla_fresno: 6, correa: 3 }, item: 'escudo_torre', ms: 40000 },
  armadura_de_pieles: { name: 'Armadura de pieles', skill: 'curtidor', grade: 'aprendiz', needs: { piel_gruesa: 3, correa: 2 }, item: 'armadura_de_pieles',
    tool: 'cuchillo', ms: 30000, verb: 'coser' },
  baston:            { ...CARP, name: 'Bastón', grade: 'novato', needs: { tabla_roble: 1 }, item: 'baston', ms: 10000 },
  gran_clava:        { ...CARP, name: 'Gran clava', grade: 'aprendiz', needs: { tabla_roble: 2 }, item: 'gran_clava', ms: 15000 },
  ballesta_de_mano:  { ...FLETCH, name: 'Ballesta de mano', grade: 'experto', needs: { tabla_roble: 1, barra_hierro: 1, fibra: 1 }, lose: { fibra: 1 },
    item: 'ballesta_de_mano', tool: 'martillo', ms: 40000, verb: 'montar' },
  arco_corto_compuesto: { ...FLETCH, name: 'Arco corto compuesto', grade: 'experto', needs: { tabla_tejo: 1, hueso: 2, correa: 1, cuerda_arco: 1 },
    item: 'arco_corto_compuesto', ms: 40000 },
  arco_largo_compuesto: { ...FLETCH, name: 'Arco largo compuesto', grade: 'experto', needs: { tabla_tejo: 2, hueso: 3, correa: 1, cuerda_arco: 1 },
    item: 'arco_largo_compuesto', ms: 50000 },
  // Las boleadoras: tres piedras atadas con correas (Curtidor; exóticas, de experto).
  boleadoras:        { name: 'Boleadoras', skill: 'curtidor', grade: 'experto', needs: { piedra: 3, correa: 3 }, item: 'boleadoras', qty: 1,
    tool: 'cuchillo', ms: 15000, verb: 'trenzar' },
});
// Las ballestas (sencillas) siguen la escalera del metal de sus herrajes, como lo forjado: de cobre novato (la clave de
// siempre), de hierro aprendiz y de acero experto. Al fallar se pierde parte de la fibra (la madera y el metal se recuperan).
const CROSSBOWS = { ballesta_ligera: [{ tabla_roble: 1, fibra: 2 }, { fibra: 1 }, 30], ballesta_pesada: [{ tabla_roble: 2, fibra: 3 }, { fibra: 2 }, 40] };
for (const [key, [needs, lose, secs]] of Object.entries(CROSSBOWS)) {
  for (const [suffix, bar, grade] of [['', 'barra_cobre', 'novato'], ['_hierro', 'barra_hierro', 'aprendiz'], ['_acero', 'barra_acero', 'experto']]) {
    const item = key + suffix;
    RECIPES[item] = { ...FLETCH, name: title(item), grade, needs: { ...needs, [bar]: 1 }, lose, item, tool: 'martillo', ms: secs * 1000, verb: 'montar' };
  }
}
// Grados, fase 4.3: madera oscura (maestro) de lo que se hace de madera (DARKWOOD de items.js): la misma receta con sus tablas.
const WOODS = new Set(['tabla', 'tabla_roble', 'tabla_tejo', 'tabla_fresno']);
for (const key of DARKWOOD) {
  const r = RECIPES[key], swap = (o) => o && Object.fromEntries(Object.entries(o).map(([b, n]) => [WOODS.has(b) ? 'tabla_oscura' : b, n]));
  RECIPES[`${key}_oscuro`] = { ...r, name: title(`${key}_oscuro`), grade: 'maestro', needs: swap(r.needs), lose: swap(r.lose), item: `${key}_oscuro` };
}
// Grados, fase 4.5: las armaduras de cuero de depredador (experto): la receta de siempre con cuero o piel de depredador.
const HIDE_SWAP = { cuero: 'cuero_depredador', cuero_curtido: 'cuero_depredador', piel_gruesa: 'piel_depredador', piel: 'piel_depredador' };
for (const key of PREDATOR_LEATHER) {
  const r = Object.values(RECIPES).find((x) => x.item === key), swap = (o) => o && Object.fromEntries(Object.entries(o).map(([b, n]) => [HIDE_SWAP[b] ?? b, n]));
  // Todas del Curtidor (también el tachonado, que de hierro es del Herrero): en la tina, con martillo para los remaches.
  RECIPES[`${key}_de_depredador`] = { ...r, name: title(`${key}_de_depredador`), skill: 'curtidor', grade: 'experto', needs: swap(r.needs), lose: swap(r.lose),
    item: `${key}_de_depredador`, ...(r.skill === 'curtidor' ? {} : { station: ['U'], tool: 'martillo' }) };
  // Grados, fase 5.3b: la de oso (maestro): la de depredador con cuero o piel de oso.
  const p = RECIPES[`${key}_de_depredador`], bear = (o) => o && Object.fromEntries(Object.entries(o).map(([b, n]) => [b === 'cuero_depredador' ? 'cuero_oso' : b === 'piel_depredador' ? 'piel_oso' : b, n]));
  RECIPES[`${key}_de_oso`] = { ...p, name: title(`${key}_de_oso`), grade: 'maestro', needs: bear(p.needs), lose: bear(p.lose), item: `${key}_de_oso` };
}
// La jabalina, la lanza corta y los dardos se forjan como el resto (FORGE, más arriba): cobre, hierro y acero.

// Colocar un mueble (silla, mesa, cama, cofre): una receta por objeto con `place` que no tenga la suya (colocar_<clave>).
for (const [key, it] of Object.entries(ITEMS)) {
  if (!it.place || RECIPES[`colocar_${key}`]) continue;
  RECIPES[`colocar_${key}`] = { name: `Colocar ${it.name}`, skill: it.placeSkill ?? 'carpintero', dc: 5, needs: { [key]: 1 }, place: it.place, ms: 3000, verb: 'colocar' };
}

// Ciudad, fase 2: fundir lo forjado (horno + 1 carbón) devuelve las barras de su receta; lo demás (mangos, correas, cuero) se
// quema. Uno por cada objeto de la fragua que sale de a uno con barras (armas, herramientas, armaduras, escudos, puertas
// de metal, joyas sin gema). Nunca da más de lo que costó hacerlo.
const BARS = new Set(['barra_cobre', 'barra_hierro', 'barra_acero', 'barra_plata', 'barra_oro', 'barra_mithral', 'barra_adamantina']), GEMS = new Set(['granate', 'esmeralda', 'diamante']);
for (const r of Object.values({ ...RECIPES })) {
  const bars = Object.entries(r.needs).filter(([b]) => BARS.has(b));
  if (!r.station?.includes('Z') || !r.item || (r.qty ?? 1) !== 1 || ITEMS[r.item].coin || !bars.length) continue;
  if (Object.keys(r.needs).some((b) => GEMS.has(b))) continue; // joyas con gema: no se funden (la gema se perdería)
  const [bar, qty] = bars[0]; // una sola clase de barra por receta
  RECIPES[`fundir_${r.item}`] = { name: `Fundir ${ITEMS[r.item].name}`, skill: 'herrero', dc: 8, needs: { [r.item]: 1, carbon: 1 }, lose: { carbon: 1 },
    item: bar, qty, station: ['Y'], ms: 10000, verb: 'fundir', tab: 'Fundir' };
}

// Grados (épica #44, fase 1): una receta con `grade` toma la CD de su grado (salvo `dc` explícito) y al fallar pierde todo lo
// que pide (salvo `lose` explícito, más benigno); sin `grade`, el grado se deduce de su CD para mostrarlo en el menú.
for (const r of Object.values(RECIPES)) {
  if (r.grade) {
    r.dc ??= GRADE_DC[r.grade];
    r.lose ??= { ...r.needs };
  } else r.grade = gradeOfDc(r.dc);
}

// Industria, fase 4 (menús como CDDA): construir (`B`) = las recetas con `place`; fabricar (`C`) = el resto. Se usan los materiales
// y herramientas del inventario y de los montones y cofres a la vista a ≤ CRAFT_R casillas (el PICKUP_RANGE de CDDA).
export const CRAFT_R = 6;
// Pestaña de cada receta según lo que se obtiene (como CDDA). Fabricar: por categoría del objeto; construir: por el tile.
const CRAFT_TABS = { herramienta: 'Herramientas', arma: 'Armas', municion: 'Munición', armadura: 'Armaduras', escudo: 'Armaduras',
  comida: 'Comida', remedio: 'Comida', material: 'Materiales', carnada: 'Materiales', mueble: 'Muebles', joya: 'Joyas', moneda: 'Monedas', luz: 'Herramientas' };
const BUILD_TABS = { '}': 'Fuego y estaciones', '>': 'Fuego y estaciones', F: 'Fuego y estaciones', B: 'Fuego y estaciones', U: 'Fuego y estaciones', W: 'Fuego y estaciones', T: 'Fuego y estaciones',
  Q: 'Fuego y estaciones', Y: 'Fuego y estaciones', Z: 'Fuego y estaciones', '\u00e9': 'Fuego y estaciones', '\u00ec': 'Puertas', h: 'Muebles', E: 'Muebles', R: 'Muebles', X: 'Muebles',
  V: 'Muros y suelos', P: 'Muros y suelos', '\u00cd': 'Muros y suelos', M: 'Muros y suelos', S: 'Muros y suelos', C: 'Muros y suelos', '!': 'Muros y suelos',
  D: 'Puertas', '(': 'Puertas', '[': 'Puertas', '\u00b2': 'Puertas', '\u00b0': 'Muros y suelos', '\u00b1': 'Muros y suelos', '\u00b4': 'Muros y suelos',
  '\u00b5': 'Muros y suelos', '\u00b6': 'Fuego y estaciones', N: 'Trampas', H: 'Trampas', '\u00fc': 'Trampas',
  '\u00a1': 'Muebles', '\u00a2': 'Muebles', '\u00a3': 'Muebles', '\u00a4': 'Muebles', '\u00a5': 'Muebles', '\u00a6': 'Muebles', '\u00a7': 'Muebles', '\u00a8': 'Muebles',
  '\u00a9': 'Fuego y estaciones', '\u00aa': 'Muros y suelos', '\u00ab': 'Muros y suelos', '\u00ac': 'Muros y suelos', '\u00ad': 'Muros y suelos',
  '#': 'Corrales', 9: 'Corrales', $: 'Corrales', ';': 'Campo', '\u00ea': 'Campo' };
// Lo que se tiende como trampa (lo que gasta una receta de la pestaña Trampas de construir: nasa, red, trampa de lazo) va en
// la pestaña Trampas de fabricar; una trampa nueva con su receta de tender entra sola.
const TRAP_ITEMS = new Set(Object.values(RECIPES).filter((r) => BUILD_TABS[r.place] === 'Trampas').flatMap((r) => Object.keys(r.needs)));
// `tab` en la receta la pisa (fundir: todas juntas en su pestaña).
export const recipeTab = (r) => r.tab ?? (r.place ? BUILD_TABS[r.place] ?? 'Otros'
  : TRAP_ITEMS.has(r.item) ? 'Trampas' : CRAFT_TABS[ITEMS[r.item]?.cat] ?? 'Otros');
// Orden de las pestañas en el cliente.
export const TABS = { craft: ['Herramientas', 'Armas', 'Munición', 'Trampas', 'Armaduras', 'Comida', 'Materiales', 'Muebles', 'Vehículos', 'Cerrajería', 'Joyas', 'Monedas', 'Fundir', 'Otros'],
  build: ['Fuego y estaciones', 'Muebles', 'Muros y suelos', 'Puertas', 'Trampas', 'Corrales', 'Campo', 'Otros'] };

export const FIRE_MS = 30 * 60_000; // lo que arde una fogata (avivarla la renueva)
export const REST_R = 2;            // casillas hasta la fogata para cocinar (nearFire) y cuidarla de la lluvia
// Descanso (comfort en systems.js): puntos de comodidad; cansancio y curación van ×(1 + puntos). Los muebles suman su `rest`
// (tiles.js: silla 1, saco 2, cama 3). Ajustar aquí el balance.
export const COMFORT = { fire: 1, seatFire: 1, shelter: 1 }; // dentro de la luz del fuego; asiento junto al fuego (extra); refugio
export const SHELTER_MAX = 400;     // refugio = espacio cerrado (muros, puertas, rejas o roca) de hasta tantas casillas
export const FIRE_LIGHT = 5;        // la luz más grande de un tile con `fire` (hasta dónde buscar el fuego)
export const REST_MULT = 3;         // descansando (z), la curación natural es además 3 veces más frecuente (×6 junto al fuego, como antes)
