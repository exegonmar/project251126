// Catálogo de objetos con estadísticas de D&D 3.5 (Manual del Jugador, tamaño Mediano).
// La clave es el id del objeto base (se guarda en la tabla `items`). Se envía al cliente en `init`.
// Se guardan todas las estadísticas aunque todavía no se usen todas (coste, peso, fallo arcano...).
//
// Armas:     prof (sencilla/marcial/exotica: rangos para no llevar −4, MARTIAL_RANKS/EXOTIC_RANKS), hands (1/2), light, dmg, crit [desde, ×], dmgType
//            A distancia: range (incremento en pies; 1 casilla = 5 pies), ammo (munición que dispara) o
//            thrown (arrojadiza), strDmg ('penalty' = solo resta la Fue negativa, 'none' = no la suma; por defecto suma)
// Munición:  ammo (tipo), stack (cantidad de una pila nueva), plural
// Armaduras: weight (ligera/media/pesada), ac, maxDex, penalty (penalizador de armadura), arcane (%), speed (pies)
// Escudos:   ac, maxDex (null = sin límite), penalty, arcane
// Herramientas: tool ('hacha'/'pico'/'cuchillo') en armas que además sirven para un oficio (ver `work` en world/tiles.js
//            y el despiece); toolBonus a la tirada del oficio, toolSlow multiplica su duración (herramienta improvisada)
// Comida:    cat 'comida' con `food` (hambre que quita) y/o `water` (sed que quita), `raw` (puede contagiar la fiebre),
//            `drink` (se bebe: el verbo). Las bebidas van en recipientes (odre, balde: LIQUIDS y VESSELS, más abajo; se bebe de a
//            un trago y `empty` es el recipiente que queda). Hambre y sed: rules/needs.js;
//            orden en que se come sola en el campamento: MEALS (rules/hunting.js). rotMin: se pudre (también encima)
// Cadáveres: cat 'cadaver', uno por especie con carne (`cadaver_<especie>`, generados de CREATURES); se despiezan
// Materiales: cat 'material', stack 1 (se juntan en una pila al recogerlos)
// Grupos (industria): `group` en el objeto base da el nombre del grupo en las recetas ("3 troncos", sirve cualquiera); `is: 'tronco'` hace que el objeto cuente como `tronco` en las recetas (matches); la calidad sale
//            del material (tronco de roble = madera dura). Minerales, carbón, gemas y cuero curtido: materiales.
// Red: arma con `entangle` (enreda en vez de dañar) y alcance de un solo incremento; también se tiende (trampa H).
// Muebles:  cat 'mueble' con `place` (tile que se coloca) y `placeSkill` (habilidad de colocarlo; carpintero por defecto)
// Herramientas que no son armas: cat 'herramienta' con `tool` (serrucho, martillo, cincel: carpintería y mampostería), o `trap` (nasa: el tile de su trampa) (caña de pescar: tool 'cana', cast = alcance del anzuelo)
// Carnada:   cat 'carnada', una por critter (gusano, rana, cangrejo…), generadas de BAIT (rules/fishing.js); no se pudre
// Luces (día y noche, fase 3): cat 'luz' con `light` (radio en casillas), `cap` (minutos de juego de combustible; lo que le queda
//            a cada una va en world.fills como los tragos: sin entrada = llena) y `refuel` (se carga con carbón o madera: FUELS).
//            Se empuñan en la mano del escudo (ranura `light`: excluye el escudo y las armas a dos manos). No se apilan.
// Remedios (supervivencia, fase 2): cat 'remedio' con `cure` (se aplica a uno mismo o a otro al lado contra una enfermedad)
// Monedas (ciudad, fase 2): cat 'moneda', `coin` = valor en piezas de cobre (1 po = 10 pp = 100 pc); 50 pesan 1 lb (3.5).
//            Se acuñan de una barra y se funden de vuelta (rules/recipes.js). priceOf(base) da el valor de cualquier objeto.
// rotMin: se pudre en el suelo a los N minutos (y no sobrevive a un reinicio del servidor). En el inventario no.

import { CREATURES } from './creatures.js';
import { BUTCHER, CORPSE_ROT_MIN } from './hunting.js';
import { BAIT } from './fishing.js';
import { DAY_MS } from './time.js';

const W = (name, prof, hands, dmg, crit, dmgType, cost, lb, light = false, extra = {}) =>
  ({ name, cat: 'arma', glyph: ')', color: '#ccc', prof, hands, light, dmg, crit, dmgType, cost, lb, ...extra });
const M = (name, plural, ammo, cost, lb, extra = {}) =>
  ({ name, plural, cat: 'municion', glyph: '(', color: '#db8', ammo, stack: 20, cost, lb, ...extra });
const A = (name, weight, ac, maxDex, penalty, arcane, speed, cost, lb) =>
  ({ name, cat: 'armadura', glyph: '[', color: '#c96', weight, ac, maxDex, penalty, arcane, speed, cost, lb });
// Grados, fase 5.3b: ropa (ranura propia, debajo de la armadura; sin penalizador ni falla arcana). cold: + a Fortaleza contra el
// frío; skill: + a habilidades (como las dotes).
const C = (name, plural, color, cost, lb, extra = {}) => ({ name, plural, cat: 'ropa', glyph: '[', color, cost, lb, ...extra });
const R = (name, plural, glyph, color, lb) => ({ name, plural, cat: 'material', glyph, color, stack: 1, cost: '—', lb });
// feeds: dietas (`diet` de rules/creatures.js) para las que el objeto es comida de mascota (domesticar, rules/pets.js).
const MEAT_EATERS = ['carnivoro', 'carronero', 'omnivoro'];
// weight: ligero/pesado/torre (competencia con SHIELD_RANKS, grados, fase 3); buckler: se lleva con arco o ballesta; atk: al ataque siempre.
const S = (name, ac, maxDex, penalty, arcane, cost, lb, weight = 'ligero', extra = {}) =>
  ({ name, cat: 'escudo', glyph: '[', color: '#a73', ac, maxDex, penalty, arcane, cost, lb, weight, ...extra });

export const ITEMS = {
  garrote:            W('garrote', 'sencilla', 1, '1d6', [20, 2], 'contundente', '0 po', 3),
  daga:               W('daga', 'sencilla', 1, '1d4', [19, 2], 'perforante o cortante', '2 po', 1, true, { range: 10, thrown: true, tool: 'cuchillo', toolBonus: -2, toolSlow: 1.5 }),
  cuchillo_de_cazador: W('cuchillo de cazador', 'sencilla', 1, '1d4', [19, 2], 'cortante', '3 po', 1, true, { range: 10, thrown: true, tool: 'cuchillo', toolBonus: 2 }),
  maza_ligera:        W('maza ligera', 'sencilla', 1, '1d6', [20, 2], 'contundente', '5 po', 4, true, { tool: 'maza' }), // maza: demoler (rules/structures.js)
  lanza:              W('lanza', 'sencilla', 2, '1d8', [20, 3], 'perforante', '2 po', 6, false, { range: 20, thrown: true }),
  jabalina:           W('jabalina', 'sencilla', 1, '1d6', [20, 2], 'perforante', '1 po', 2, false, { range: 30, thrown: true, stack: 1, plural: 'jabalinas' }), // issue #8: se apilan (van al carcaj)
  honda:              W('honda', 'sencilla', 1, '1d4', [20, 2], 'contundente', '0 po', 0, false, { range: 50, ammo: 'bala' }),
  ballesta_ligera:    W('ballesta ligera', 'sencilla', 2, '1d8', [19, 2], 'perforante', '35 po', 4, false, { range: 80, ammo: 'virote', strDmg: 'none' }),
  espada_corta:       W('espada corta', 'marcial', 1, '1d6', [19, 2], 'perforante', '10 po', 2, true),
  espada_larga:       W('espada larga', 'marcial', 1, '1d8', [19, 2], 'cortante', '15 po', 4),
  hacha_de_batalla:   W('hacha de batalla', 'marcial', 1, '1d8', [20, 3], 'cortante', '10 po', 6, false, { tool: 'hacha' }),
  tridente:           W('tridente', 'marcial', 1, '1d8', [20, 2], 'perforante', '15 po', 4, false, { range: 10, thrown: true }),
  // Red (3.5: exótica; aquí marcial): ataque de toque arrojado, sin daño, enreda (NET en rules/fishing.js). También se tiende.
  red:                W('red', 'marcial', 1, '0', [20, 1], '—', '20 po', 6, false, { range: 10, thrown: true, entangle: true, glyph: '#', color: '#9bd', stack: 1, plural: 'redes' }), // se apilan y van al carcaj
  // Grados, fase 5.2b: red de cáñamo (Supervivencia, experto): más difícil de escapar y de romper (`net`, lo lee escapeNet; sin
  // `net`, NET de fishing.js). Solo arrojadiza: la red que se tiende es la común.
  red_de_canamo:      W('red de cáñamo', 'marcial', 1, '0', [20, 1], '—', '30 po', 6, false, { range: 10, thrown: true, entangle: true, glyph: '#', color: '#ac6', stack: 1, plural: 'redes de cáñamo',
    net: { escapeDc: 24, burstDc: 29 } }),
  // G4c (#111): red de seda de araña (Supervivencia, maestro; decisión del usuario): la más difícil de escapar y de romper.
  red_de_seda:        W('red de seda', 'marcial', 1, '0', [20, 1], '—', '50 po', 3, false, { range: 10, thrown: true, entangle: true, glyph: '#', color: '#eef', stack: 1, plural: 'redes de seda',
    net: { escapeDc: 28, burstDc: 33 } }),
  // #121: la red pegajosa que arroja el ettercap (3.5: zafarse 13, romper 17). No se fabrica; queda donde cae o envuelve al
  // enredado y se recoge (decisión del usuario: «si la red queda, que quede»). Mala red para el jugador: la más fácil de escapar.
  red_de_ettercap:    W('red de ettercap', 'marcial', 1, '0', [20, 1], '—', '10 po', 3, false, { range: 10, thrown: true, entangle: true, glyph: '#', color: '#dcd', stack: 1, plural: 'redes de ettercap',
    net: { escapeDc: 13, burstDc: 17 } }),
  // #122: la que arroja la araña tejedora (Mediana, VD 1: más floja que la del ettercap; decisión del usuario 12/16). Como la del
  // ettercap, no se fabrica: queda donde cae o envuelve al enredado.
  red_de_arana:       W('red de araña', 'marcial', 1, '0', [20, 1], '—', '5 po', 3, false, { range: 10, thrown: true, entangle: true, glyph: '#', color: '#ccc', stack: 1, plural: 'redes de araña',
    net: { escapeDc: 12, burstDc: 16 } }),
  // Lazo (mascotas): se arroja como la red (ataque de toque, sin daño, un incremento); al acertar el animal queda atado a tu mano
  // (Lassoed) y se lo arrastra con tiradas. Mejor material, más difícil de soltar (lasso: CD base, a la que se suma el agarre de
  // quien lo sostiene) y mejor agarre al arrastrar (grip: bono a la tirada de arrastre).
  lazo_de_fibra:      W('lazo de fibra', 'sencilla', 1, '0', [20, 1], '—', '2 pp', 2, false, { range: 15, thrown: true, lasso: 14, grip: 0, glyph: '&', color: '#9b6', stack: 1, plural: 'lazos de fibra' }), // se apilan y van al carcaj
  lazo_de_cuero:      W('lazo de cuero', 'sencilla', 1, '0', [20, 1], '—', '1 po', 3, false, { range: 15, thrown: true, lasso: 18, grip: 2, glyph: '&', color: '#b84', stack: 1, plural: 'lazos de cuero' }),
  // Lazos por grado (#113, decisión del usuario): un material por grado; con el grado suben la CD de soltarse (lasso) y el agarre (grip).
  // El de depredador, como el cuero en el doble; el de seda, como la seda de los bienes de comercio.
  lazo_de_depredador: W('lazo de cuero de depredador', 'sencilla', 1, '0', [20, 1], '—', '4 po', 3, false, { range: 15, thrown: true, lasso: 22, grip: 4, glyph: '&', color: '#da7', stack: 1, plural: 'lazos de cuero de depredador' }),
  lazo_de_seda:       W('lazo de seda', 'sencilla', 1, '0', [20, 1], '—', '10 po', 1, false, { range: 15, thrown: true, lasso: 26, grip: 6, glyph: '&', color: '#eef', stack: 1, plural: 'lazos de seda' }),
  hachuela:           W('hachuela', 'marcial', 1, '1d6', [20, 3], 'cortante', '6 po', 3, true, { tool: 'hacha' }),
  pico_ligero:        W('pico ligero', 'marcial', 1, '1d4', [20, 4], 'perforante', '4 po', 3, true, { tool: 'pico' }),
  // Agricultura (fase 3): arma improvisada como el garrote (contundente 1d6). Adaptado: la pala del Manual del Jugador (2 po, 8 lb).
  azada:              W('azada', 'sencilla', 2, '1d6', [20, 2], 'contundente', '2 po', 8, false, { tool: 'azada' }),
  pico_pesado:        W('pico pesado', 'marcial', 1, '1d6', [20, 4], 'perforante', '8 po', 6, false, { tool: 'pico' }),
  espadon:            W('espadón', 'marcial', 2, '2d6', [19, 2], 'cortante', '50 po', 8, false, { sweep: 'arco' }), // A2 (#137)
  arco_corto:         W('arco corto', 'marcial', 2, '1d6', [20, 3], 'perforante', '30 po', 2, false, { range: 60, ammo: 'flecha', strDmg: 'penalty' }),
  // Arco rústico (Supervivencia): un arco corto de mala calidad, −1 al ataque (adaptación).
  arco_rustico:       W('arco rústico', 'marcial', 2, '1d6', [20, 3], 'perforante', '5 po', 2, false, { range: 60, ammo: 'flecha', strDmg: 'penalty', mwAtk: -1, color: '#a73' }),
  arco_largo:         W('arco largo', 'marcial', 2, '1d8', [20, 3], 'perforante', '75 po', 3, false, { range: 100, ammo: 'flecha', strDmg: 'penalty' }),
  // Grados, fase 2 (épica #44): armas del Manual del Jugador 3.5 para cada grado de uso (sencillas novato, marciales desde el
  // rango 5, exóticas desde el 10). Sin las de alcance ni las dobles (no hay mecánica: el bastón pega como arma a dos manos).
  maza_pesada:        W('maza pesada', 'sencilla', 1, '1d8', [20, 2], 'contundente', '12 po', 8, false, { tool: 'maza' }),
  lucero_del_alba:    W('lucero del alba', 'sencilla', 1, '1d8', [20, 2], 'contundente y perforante', '8 po', 6),
  hoz:                W('hoz', 'sencilla', 1, '1d6', [20, 2], 'cortante', '6 po', 2, true),
  baston:             W('bastón', 'sencilla', 2, '1d6', [20, 2], 'contundente', '0 po', 4, false, { color: '#a73' }),
  lanza_corta:        W('lanza corta', 'sencilla', 1, '1d6', [20, 2], 'perforante', '1 po', 3, false, { range: 20, thrown: true }),
  lanza_larga:        W('lanza larga', 'sencilla', 2, '1d8', [20, 3], 'perforante', '5 po', 9, false, { reach: 2, sweep: 'fila' }), // A1 (#136): alcance; A2 (#137): barre en fila
  dardos:             W('dardo', 'sencilla', 1, '1d4', [20, 2], 'perforante', '5 pp', 0.5, false, { range: 20, thrown: true, stack: 1, plural: 'dardos' }),
  ballesta_pesada:    W('ballesta pesada', 'sencilla', 2, '1d10', [19, 2], 'perforante', '50 po', 8, false, { range: 120, ammo: 'virote', strDmg: 'none' }),
  estoque:            W('estoque', 'marcial', 1, '1d6', [18, 2], 'perforante', '20 po', 2),
  cimitarra:          W('cimitarra', 'marcial', 1, '1d6', [18, 2], 'cortante', '15 po', 4),
  martillo_de_guerra: W('martillo de guerra', 'marcial', 1, '1d8', [20, 3], 'contundente', '12 po', 5, false, { tool: 'maza' }),
  mangual_ligero:     W('mangual ligero', 'marcial', 1, '1d8', [20, 2], 'contundente', '8 po', 5),
  mangual_pesado:     W('mangual pesado', 'marcial', 2, '1d10', [19, 2], 'contundente', '15 po', 10),
  gran_hacha:         W('gran hacha', 'marcial', 2, '1d12', [20, 3], 'cortante', '20 po', 12, false, { tool: 'hacha', sweep: 'arco' }),
  alabarda:           W('alabarda', 'marcial', 2, '1d10', [20, 3], 'perforante o cortante', '10 po', 12, false, { sweep: 'fila' }), // 3.5: de asta pero sin alcance; A2: barre en fila
  // A1 (#136): armas de alcance de 3.5 (`reach`: pegan a 2 casillas y no al de al lado; `adj`: también al lado).
  guja:               W('guja', 'marcial', 2, '1d10', [20, 3], 'cortante', '8 po', 10, false, { reach: 2, sweep: 'fila' }),
  bisarma:            W('bisarma', 'marcial', 2, '2d4', [20, 3], 'cortante', '9 po', 12, false, { reach: 2 }),
  ranseur:            W('ranseur', 'marcial', 2, '2d4', [20, 3], 'perforante', '10 po', 12, false, { reach: 2, sweep: 'fila' }),
  // A2 (#137): barrido (`sweep`): 'fila' = también al de atrás del blanco; 'arco' = a los de las 3 casillas hacia el blanco.
  guadana:            W('guadaña', 'marcial', 2, '2d4', [20, 4], 'perforante o cortante', '18 po', 10, false, { sweep: 'arco' }),
  gran_clava:         W('gran clava', 'marcial', 2, '1d10', [20, 2], 'contundente', '5 po', 8, false, { color: '#a73' }),
  hacha_arrojadiza:   W('hacha arrojadiza', 'marcial', 1, '1d6', [20, 2], 'cortante', '8 po', 2, true, { range: 10, thrown: true }),
  martillo_ligero:    W('martillo ligero', 'marcial', 1, '1d4', [20, 2], 'contundente', '1 po', 2, true, { range: 20, thrown: true }),
  // Compuestos: suman la Fuerza al daño (3.5 pide un arco a la medida de tu Fuerza; aquí siempre lo es).
  arco_corto_compuesto: W('arco corto compuesto', 'marcial', 2, '1d6', [20, 3], 'perforante', '75 po', 2, false, { range: 70, ammo: 'flecha' }),
  arco_largo_compuesto: W('arco largo compuesto', 'marcial', 2, '1d8', [20, 3], 'perforante', '100 po', 3, false, { range: 110, ammo: 'flecha' }),
  espada_bastarda:    W('espada bastarda', 'exotica', 1, '1d10', [19, 2], 'cortante', '35 po', 6),
  hacha_de_guerra_enana: W('hacha de guerra enana', 'exotica', 1, '1d10', [20, 3], 'cortante', '30 po', 8, false, { tool: 'hacha' }),
  cadena_armada:      W('cadena armada', 'exotica', 2, '2d4', [20, 2], 'perforante', '25 po', 10, false, { reach: 2, adj: true }),
  boleadoras:         W('boleadoras', 'exotica', 1, '1d4', [20, 2], 'contundente', '5 po', 2, false, { range: 10, thrown: true, stack: 1, plural: 'boleadoras', glyph: '&', color: '#b84' }),
  ballesta_de_mano:   W('ballesta de mano', 'exotica', 1, '1d4', [19, 2], 'perforante', '100 po', 2, false, { range: 30, ammo: 'virote', strDmg: 'none' }),

  // Munición por material (armas a distancia): ammoAtk suma al ataque y ammoDmg reemplaza el dado del arma (rangedProfile).
  // 3.5 solo tiene la obra maestra (+1, el acero); madera −2 y piedra/hueso −1 son adaptación. Las claves `flechas`,
  // `virotes` y `balas_de_honda` se conservan (son las de metal).
  flechas_madera:     M('flecha de madera', 'flechas de madera', 'flecha', '1 pc (20)', 0.15, { color: '#a73', ammoAtk: -2 }),
  flechas_piedra:     M('flecha de piedra', 'flechas de piedra', 'flecha', '2 pc (20)', 0.15, { color: '#aaa', ammoAtk: -1 }),
  flechas_hueso:      M('flecha de hueso', 'flechas de hueso', 'flecha', '5 pc (20)', 0.15, { color: '#eed', ammoAtk: -1 }),
  flechas:            M('flecha de hierro', 'flechas de hierro', 'flecha', '1 po (20)', 0.15),
  // Grados, fase 5.3b: punta ancha de caza (adaptado): +1 al daño contra animales (ammoVs).
  flechas_caza:       M('flecha de caza', 'flechas de caza', 'flecha', '2 po (20)', 0.15, { color: '#c95', ammoVs: { animal: 1 } }),
  flechas_acero:      M('flecha de acero', 'flechas de acero', 'flecha', '7 po (20)', 0.15, { color: '#dde', ammoAtk: 1, mw: true }),
  virotes_madera:     M('virote de madera', 'virotes de madera', 'virote', '1 pc (10)', 0.1, { color: '#a73', ammoAtk: -2 }),
  virotes_hueso:      M('virote de hueso', 'virotes de hueso', 'virote', '5 pc (10)', 0.1, { color: '#eed', ammoAtk: -1 }),
  virotes:            M('virote de hierro', 'virotes de hierro', 'virote', '1 po (10)', 0.1),
  virotes_acero:      M('virote de acero', 'virotes de acero', 'virote', '7 po (10)', 0.1, { color: '#dde', ammoAtk: 1, mw: true }),
  // Piedras comunes (3.5): la honda las dispara con −1 al ataque y daño de una categoría menos (1d3).
  piedras_de_honda:   M('piedra de honda', 'piedras de honda', 'bala', '—', 0.5, { color: '#aaa', ammoAtk: -1, ammoDmg: '1d3' }),
  balas_de_honda:     M('bala de honda', 'balas de honda', 'bala', '1 pp (10)', 0.5),

  acolchada:          A('armadura acolchada', 'ligera', 1, 8, 0, 5, 30, '5 po', 10),
  // Grados, fase 5.3b: de lino, obra maestra (la acolchada no tiene penalizador): más liviana y +1 a la Des máxima.
  acolchada_de_lino:  { ...A('armadura acolchada de lino', 'ligera', 1, 9, 0, 5, 30, '155 po', 5), color: '#cce', mw: true, material: 'lino' },
  cuero:              A('armadura de cuero', 'ligera', 2, 6, 0, 10, 30, '10 po', 15),
  cuero_tachonado:    A('armadura de cuero tachonado', 'ligera', 3, 5, -1, 15, 30, '25 po', 20),
  camisote_de_mallas: A('camisote de mallas', 'ligera', 4, 4, -2, 20, 30, '100 po', 25),
  cota_de_mallas:     A('cota de mallas', 'media', 5, 2, -5, 30, 20, '150 po', 40),
  armadura_de_bandas: A('armadura de bandas', 'pesada', 6, 1, -6, 35, 20, '250 po', 35),
  // Grados, fase 3: las que faltaban del Manual del Jugador (la completa se fabrica de maestro).
  armadura_de_pieles: A('armadura de pieles', 'media', 3, 4, -3, 20, 20, '15 po', 25),
  cota_de_escamas:    A('cota de escamas', 'media', 4, 3, -4, 25, 20, '50 po', 30),
  coraza:             A('coraza', 'media', 5, 3, -4, 25, 20, '200 po', 30),
  armadura_laminada:  A('armadura laminada', 'pesada', 6, 0, -7, 40, 20, '200 po', 45),
  media_armadura:     A('media armadura', 'pesada', 7, 0, -7, 40, 20, '600 po', 50),
  armadura_completa:  A('armadura completa', 'pesada', 8, 1, -6, 35, 20, '1500 po', 50),

  escudo_ligero_de_madera: S('escudo ligero de madera', 1, null, -1, 5, '3 po', 5),
  escudo_pesado_de_madera: S('escudo pesado de madera', 2, null, -2, 15, '7 po', 10, 'pesado'),
  // Grados, fase 3: rodela (se lleva con arco o ballesta) y escudo torre (Des máx. 2, −2 al ataque; 3.5).
  rodela:             { ...S('rodela', 1, null, -1, 5, '15 po', 5, 'ligero', { buckler: true }), color: '#bbb' },
  escudo_torre:       S('escudo torre', 4, 2, -10, 50, '30 po', 45, 'torre', { atk: -2 }),
  // Industria, fase 3: escudos de metal (3.5: "de acero"; aquí de hierro, y la variante de acero es la obra maestra).
  escudo_ligero_de_hierro: { ...S('escudo ligero de hierro', 1, null, -1, 5, '9 po', 6), color: '#bbb' },
  escudo_pesado_de_hierro: { ...S('escudo pesado de hierro', 2, null, -2, 15, '20 po', 15, 'pesado'), color: '#bbb' },

  tronco:             { ...R('tronco de pino', 'troncos de pino', '=', '#a73', 10), group: ['tronco', 'troncos'] }, // madera blanda (conífera); la clave se conserva
  tronco_roble:       { ...R('tronco de roble', 'troncos de roble', '=', '#862', 12), is: 'tronco' }, // madera dura (árbol)
  tronco_acacia:      { ...R('tronco de acacia', 'troncos de acacia', '=', '#b94', 10), is: 'tronco' }, // madera dura (acacia)
  // Grados, fase 4.3: maderas de experto (tejo: arcos; fresno: carros, botes, escudos) y de maestro (madera oscura, darkwood).
  tronco_tejo:        { ...R('tronco de tejo', 'troncos de tejo', '=', '#3a5', 10), is: 'tronco' },
  tronco_fresno:      { ...R('tronco de fresno', 'troncos de fresno', '=', '#8b6', 12), is: 'tronco' },
  tronco_oscuro:      { ...R('tronco de madera oscura', 'troncos de madera oscura', '=', '#646', 5), is: 'tronco' }, // pesa la mitad
  piedra:             { ...R('piedra', 'piedras', '*', '#aaa', 5), quiver: true }, // hotfix issue #8: va al carcaj (se arroja improvisada)
  roca:               R('roca', 'rocas', '*', '#998', 15), // inicio rápido (#118): = 3 piedras (romper_roca); sale de picar la montaña y las rocas sueltas
  pedernal:           { ...R('pedernal', 'pedernales', '*', '#ddc', 1), tool: 'pedernal' }, // herramienta de fuego: la fogata lo pide como `tool` y las luces se encienden con él; no se gasta
  carne:              { ...R('trozo de carne cruda', 'trozos de carne cruda', '%', '#c44', 1), cat: 'comida', rotMin: 30, feeds: MEAT_EATERS, food: 35, raw: true }, // del despiece; se asa en la fogata
  carne_asada:        { ...R('trozo de carne asada', 'trozos de carne asada', '%', '#c84', 1), cat: 'comida', rotMin: 180, feeds: MEAT_EATERS, food: 50 },
  piel:               { ...R('piel', 'pieles', '"', '#a75', 3), group: ['piel', 'pieles'] }, // del despiece (la clave `cuero` es la armadura)
  // Grados, fase 4.5 (#56): pieles por especie (HIDES de rules/hunting.js) y sus cueros. Sirven donde sirve cualquier piel o cuero.
  piel_gruesa:        { ...R('piel gruesa', 'pieles gruesas', '"', '#865', 5), is: 'piel' },
  piel_depredador:    { ...R('piel de depredador', 'pieles de depredador', '"', '#c96', 4), is: 'piel' },
  piel_oso:           { ...R('piel de oso', 'pieles de oso', '"', '#753', 6), is: 'piel' }, // grados, fase 5.3b: se curte de maestro
  hueso:              R('hueso', 'huesos', '/', '#eed', 1),
  // G4d1 (#101): la glándula de una víbora despiezada (`yields` de su ficha): una dosis de su veneno para untar (`poison`).
  glandula_de_veneno: { ...R('glándula de veneno', 'glándulas de veneno', ',', '#9c4', 0.1), poison: 'vibora' },
  // #120: las glándulas de las arañas y del ettercap (`yields` de sus fichas en #121–#123): una dosis cada una, o al barril.
  glandula_de_arana: { ...R('glándula de araña', 'glándulas de araña', ',', '#8a6', 0.1), poison: 'arana' },
  glandula_de_arana_grande: { ...R('glándula de araña grande', 'glándulas de araña grande', ',', '#7a5', 0.2), poison: 'arana_grande' },
  glandula_de_ettercap: { ...R('glándula de ettercap', 'glándulas de ettercap', ',', '#a8c', 0.1), poison: 'ettercap' },
  pluma:              R('pluma', 'plumas', '\'', '#eee', 0.01), // del despiece de las aves (`feathers`): emplumar flechas
  // Industria, fase 1: vetas de las montañas (world/tiles.js), carbonera y curtido (rules/recipes.js)
  carbon:             R('trozo de carbón', 'trozos de carbón', '*', '#777', 1),
  mineral_cobre:      R('mineral de cobre', 'minerales de cobre', '*', '#4b9', 5),
  mineral_hierro:     R('mineral de hierro', 'minerales de hierro', '*', '#c64', 5),
  mineral_oro:        R('mineral de oro', 'minerales de oro', '*', '#fd0', 5),
  // Grados, fase 4.2 (#53): los metales del maestro, de vetas muy raras en las cumbres.
  mineral_mithral:    R('mineral de mithral', 'minerales de mithral', '*', '#9cf', 5),
  mineral_adamantina: R('mineral de adamantina', 'minerales de adamantina', '*', '#3c9', 5),
  mineral_plata:      R('mineral de plata', 'minerales de plata', '*', '#ccd', 5), // ciudad, fase 2 (veta ^)
  granate:            R('granate en bruto', 'granates en bruto', '*', '#c23', 0.1),
  esmeralda:          R('esmeralda en bruto', 'esmeraldas en bruto', '*', '#2c6', 0.1),
  diamante:           R('diamante en bruto', 'diamantes en bruto', '*', '#eff', 0.1),
  cuero_curtido:      { ...R('cuero curtido', 'cueros curtidos', '"', '#b84', 2), group: ['cuero curtido', 'cueros curtidos'] },
  cuero_grueso:       { ...R('cuero grueso', 'cueros gruesos', '"', '#964', 3), is: 'cuero_curtido' },
  cuero_depredador:   { ...R('cuero de depredador', 'cueros de depredador', '"', '#da7', 2), is: 'cuero_curtido' },
  cuero_oso:          { ...R('cuero de oso', 'cueros de oso', '"', '#964', 3), is: 'cuero_curtido' },
  correa:             R('correa', 'correas', '~', '#a63', 0.5),
  cuerda:             { ...R('cuerda', 'cuerdas', '~', '#cb8', 10), cost: '1 po' }, // cuerda de cáñamo de 50 pies (Manual del Jugador 3.5); pozo
  // Industria, fase 2: carpintería y mampostería
  tabla:              { ...R('tabla de pino', 'tablas de pino', '=', '#da6', 4), group: ['tabla', 'tablas'] },
  tabla_roble:        { ...R('tabla de roble', 'tablas de roble', '=', '#a74', 5), is: 'tabla' }, // madera dura: mangos (herrería)
  tabla_tejo:         { ...R('tabla de tejo', 'tablas de tejo', '=', '#5b6', 4), is: 'tabla' },
  tabla_fresno:       { ...R('tabla de fresno', 'tablas de fresno', '=', '#ac7', 5), is: 'tabla' },
  tabla_oscura:       { ...R('tabla de madera oscura', 'tablas de madera oscura', '=', '#757', 2), is: 'tabla' },
  mango:              R('mango de roble', 'mangos de roble', '/', '#a74', 1),
  // Vehículos, fase 2: piezas del carro (la rueda la hace el herrero con madera dura y un aro de hierro; el arnés, el curtidor).
  rueda:              R('rueda de roble', 'ruedas de roble', 'o', '#a74', 30),
  arnes:              R('arnés con riendas', 'arneses con riendas', '&', '#a63', 10),
  bloque_piedra:      { ...R('bloque de piedra', 'bloques de piedra', '=', '#ccc', 15), group: ['bloque de piedra', 'bloques de piedra'] },
  // Grados, fase 4.4: piedras de experto (granito) y de maestro (mármol), de las rocas de la montaña; sus bloques sirven
  // donde sirve cualquier bloque y levantan sus propios muros, más fuertes.
  granito:            R('granito', 'granitos', '*', '#b98', 6),
  marmol:             R('mármol', 'mármoles', '*', '#edc', 6),
  bloque_granito:     { ...R('bloque de granito', 'bloques de granito', '=', '#b98', 16), is: 'bloque_piedra' },
  bloque_marmol:      { ...R('bloque de mármol', 'bloques de mármol', '=', '#edc', 16), is: 'bloque_piedra' },
  // Industria, fase 3: barras (horno de fundición) y joyas (fragua; por ahora solo valen su coste).
  barra_cobre:        R('barra de cobre', 'barras de cobre', '-', '#d84', 2),
  barra_hierro:       R('barra de hierro', 'barras de hierro', '-', '#aaa', 2),
  barra_acero:        R('barra de acero', 'barras de acero', '-', '#dde', 2),
  barra_mithral:      R('barra de mithral', 'barras de mithral', '-', '#9cf', 1),
  barra_adamantina:   R('barra de adamantina', 'barras de adamantina', '-', '#3c9', 2),
  barra_oro:          R('barra de oro', 'barras de oro', '-', '#fd0', 2),
  barra_plata:        R('barra de plata', 'barras de plata', '-', '#ccd', 2),
  // Ciudad, fase 2: monedas (50 por barra).
  moneda_cobre:       { name: 'moneda de cobre', plural: 'monedas de cobre', cat: 'moneda', glyph: '$', color: '#d84', stack: 1, coin: 1, cost: '1 pc', lb: 0.02 },
  moneda_plata:       { name: 'moneda de plata', plural: 'monedas de plata', cat: 'moneda', glyph: '$', color: '#ccd', stack: 1, coin: 10, cost: '1 pp', lb: 0.02 },
  moneda_oro:         { name: 'moneda de oro', plural: 'monedas de oro', cat: 'moneda', glyph: '$', color: '#fd0', stack: 1, coin: 100, cost: '1 po', lb: 0.02 },
  // Armas a distancia: puntas que forja el herrero para el flechero (10 por barra).
  puntas_hierro:      R('punta de flecha de hierro', 'puntas de flecha de hierro', ',', '#aaa', 0.05),
  puntas_acero:       R('punta de flecha de acero', 'puntas de flecha de acero', ',', '#dde', 0.05),
  brazalete_cobre:    { name: 'brazalete de cobre', plural: 'brazaletes de cobre', cat: 'joya', glyph: '"', color: '#d84', cost: '5 po', lb: 0.2 },
  anillo_oro:         { name: 'anillo de oro', plural: 'anillos de oro', cat: 'joya', glyph: '=', color: '#fd0', cost: '25 po', lb: 0.1 },
  collar_oro:         { name: 'collar de oro', plural: 'collares de oro', cat: 'joya', glyph: '"', color: '#fd0', cost: '50 po', lb: 0.2 },
  anillo_granate:     { name: 'anillo con granate', plural: 'anillos con granate', cat: 'joya', glyph: '=', color: '#c23', cost: '75 po', lb: 0.1 },
  anillo_esmeralda:   { name: 'anillo con esmeralda', plural: 'anillos con esmeralda', cat: 'joya', glyph: '=', color: '#2c6', cost: '150 po', lb: 0.1 },
  anillo_diamante:    { name: 'anillo con diamante', plural: 'anillos con diamante', cat: 'joya', glyph: '=', color: '#eff', cost: '400 po', lb: 0.1 },
  serrucho:           { name: 'serrucho', cat: 'herramienta', glyph: '/', color: '#ccc', tool: 'serrucho', cost: '1 po', lb: 2 },
  martillo:           { name: 'martillo', cat: 'herramienta', glyph: '/', color: '#bbb', tool: 'martillo', cost: '1 po', lb: 2 },
  cincel:             { name: 'cincel', cat: 'herramienta', glyph: '/', color: '#ddd', tool: 'cincel', cost: '1 po', lb: 1 },
  // Muebles (cat 'mueble'): se fabrican en la mesa de carpintero y se colocan (`place`: tile; receta colocar_<clave> en recipes.js).
  silla:              { name: 'silla', plural: 'sillas', cat: 'mueble', glyph: 'h', color: '#a73', place: 'h', cost: '1 po', lb: 8 },
  mesa:               { name: 'mesa', plural: 'mesas', cat: 'mueble', glyph: 'n', color: '#a73', place: 'E', cost: '2 po', lb: 30 },
  cama:               { name: 'cama', plural: 'camas', cat: 'mueble', glyph: '8', color: '#c66', place: 'R', cost: '3 po', lb: 40 },
  cofre:              { name: 'cofre', plural: 'cofres', cat: 'mueble', glyph: '=', color: '#b85', place: 'X', cost: '2 po', lb: 25, carry: true },
  // Grados, fase 5.3a: muebles por grado. `carry`: contenedor que, desmontado, se lleva con lo que tiene dentro y su cerradura
  // (world.inner de game/items.js). El cofre de madera oscura pesa la mitad y trae cerradura excelente al colocarlo (`locked`).
  silla_roble:        { name: 'silla de roble', plural: 'sillas de roble', cat: 'mueble', glyph: 'h', color: '#a74', place: '\u00a1', cost: '3 po', lb: 8 },
  mesa_roble:         { name: 'mesa de roble', plural: 'mesas de roble', cat: 'mueble', glyph: 'n', color: '#a74', place: '\u00a2', cost: '5 po', lb: 30 },
  cama_roble:         { name: 'cama de roble', plural: 'camas de roble', cat: 'mueble', glyph: '8', color: '#c75', place: '\u00a3', cost: '8 po', lb: 40 },
  cama_fresno:        { name: 'cama de fresno', plural: 'camas de fresno', cat: 'mueble', glyph: '8', color: '#dc8', place: '\u00a4', cost: '20 po', lb: 40 },
  sillon_fresno:      { name: 'sillón de fresno', plural: 'sillones de fresno', cat: 'mueble', glyph: 'h', color: '#dc8', place: '\u00a5', cost: '15 po', lb: 20 },
  estante:            { name: 'estante', plural: 'estantes', cat: 'mueble', glyph: '=', color: '#da6', place: '\u00a6', cost: '1 po', lb: 20, carry: true },
  armario:            { name: 'armario', plural: 'armarios', cat: 'mueble', glyph: '=', color: '#a74', place: '\u00a7', cost: '6 po', lb: 60, carry: true },
  cofre_oscuro:       { name: 'cofre de madera oscura', plural: 'cofres de madera oscura', cat: 'mueble', glyph: '=', color: '#757', place: '\u00a8', cost: '60 po', lb: 12, carry: true, locked: 4 },
  puerta:             { name: 'puerta', plural: 'puertas', cat: 'mueble', glyph: '+', color: '#a73', place: 'D', placeSkill: 'mampostero', cost: '2 po', lb: 30 },
  // Estructuras, fase 3: puertas de defensa (las forja el herrero; las coloca el mampostero, como la de madera).
  puerta_reforzada:   { name: 'puerta reforzada', plural: 'puertas reforzadas', cat: 'mueble', glyph: '+', color: '#b86', place: '[', placeSkill: 'mampostero', cost: '20 po', lb: 45 },
  puerta_hierro:      { name: 'puerta de hierro', plural: 'puertas de hierro', cat: 'mueble', glyph: '+', color: '#9ab', place: '(', placeSkill: 'mampostero', cost: '60 po', lb: 80 },
  // Cerrajería, fase 1: la puerta de reja (barrotes: deja ver; la de las celdas de la ciudad). La forja el herrero.
  puerta_reja:        { name: 'puerta de reja', plural: 'puertas de reja', cat: 'mueble', glyph: '#', color: '#9ab', place: '\u00ec', placeSkill: 'mampostero', lb: 60 },
  // Cerraduras (rules/locks.js: `lock` = nivel). `cerradura` es la simple y nombra al grupo (`is`). Se ponen en un cofre o una
  // puerta ya colocados (mirar → Enter; se usa la mejor que lleves). Precios del Manual del Jugador.
  cerradura:          { name: 'cerradura simple', plural: 'cerraduras simples', cat: 'herramienta', glyph: '*', color: '#b96', lock: 1, group: ['cerradura', 'cerraduras'], cost: '20 po', lb: 1 },
  cerradura_media:    { name: 'cerradura media', plural: 'cerraduras medias', cat: 'herramienta', glyph: '*', color: '#bbb', lock: 2, is: 'cerradura', cost: '40 po', lb: 1 },
  cerradura_buena:    { name: 'cerradura buena', plural: 'cerraduras buenas', cat: 'herramienta', glyph: '*', color: '#ddd', lock: 3, is: 'cerradura', cost: '80 po', lb: 1 },
  cerradura_excelente: { name: 'cerradura excelente', plural: 'cerraduras excelentes', cat: 'herramienta', glyph: '*', color: '#eff', lock: 4, is: 'cerradura', cost: '150 po', lb: 1 },
  // La llave abre la cerradura con su código (world.fills, como los tragos: se ve "llave nº 48213"). No se apila.
  llave:              { name: 'llave', plural: 'llaves', cat: 'herramienta', glyph: '-', color: '#db5', key: true, lb: 0.1 },
  // Fase 2: ganzúas para forzar (Juego de manos + toolBonus contra la CD de LOCKS). `cap` = usos (los que le quedan van en
  // world.fills, como el combustible de una luz); cada fallo gasta uno y sin usos se rompe. Se apilan por tipo salvo la gastada, que va suelta (`plain` de game.js).
  // `uses: true` = objeto con usos que se gastan (genérico: `wearItem` de game.js, `wornest` de systems.js, el inventario muestra «(n/cap usos)»). Madera y hueso son
  // improvisadas (−2 de 3.5); la de acero, las herramientas de ladrón de gran calidad (+2).
  ganzua_madera:      { name: 'ganzúa de madera', plural: 'ganzúas de madera', cat: 'herramienta', glyph: '~', color: '#a73', tool: 'ganzua', toolBonus: -2, cap: 3, uses: true, stack: 1, cost: '1 pc', lb: 0.1 },
  ganzua_hueso:       { name: 'ganzúa de hueso', plural: 'ganzúas de hueso', cat: 'herramienta', glyph: '~', color: '#eed', tool: 'ganzua', toolBonus: -2, cap: 5, uses: true, stack: 1, cost: '2 pc', lb: 0.1 },
  ganzua_hierro:      { name: 'ganzúa de hierro', plural: 'ganzúas de hierro', cat: 'herramienta', glyph: '~', color: '#99a', tool: 'ganzua', toolBonus: 0, cap: 15, uses: true, stack: 1, cost: '5 po', lb: 0.1 },
  ganzua_acero:       { name: 'ganzúa de acero', plural: 'ganzúas de acero', cat: 'herramienta', glyph: '~', color: '#dde', tool: 'ganzua', toolBonus: 2, cap: 30, uses: true, stack: 1, cost: '30 po', lb: 0.1 },
  // Guaridas, G3a (#73): herramientas de desarmar trampas (alambres y cuñas), como las ganzúas: improvisadas de madera o hueso
  // (Supervivencia y cuchillo) y profesionales de hierro o acero (el cerrajero en el torno). Cada intento gasta un uso.
  desarmador_madera:  { name: 'desarmador de madera', plural: 'desarmadores de madera', cat: 'herramienta', glyph: '/', color: '#a73', tool: 'desarmar', toolBonus: -2, cap: 3, uses: true, stack: 1, cost: '1 pc', lb: 0.2 },
  desarmador_hueso:   { name: 'desarmador de hueso', plural: 'desarmadores de hueso', cat: 'herramienta', glyph: '/', color: '#eed', tool: 'desarmar', toolBonus: -2, cap: 5, uses: true, stack: 1, cost: '2 pc', lb: 0.2 },
  desarmador_hierro:  { name: 'desarmador de hierro', plural: 'desarmadores de hierro', cat: 'herramienta', glyph: '/', color: '#99a', tool: 'desarmar', toolBonus: 0, cap: 15, uses: true, stack: 1, cost: '5 po', lb: 0.2 },
  desarmador_acero:   { name: 'desarmador de acero', plural: 'desarmadores de acero', cat: 'herramienta', glyph: '/', color: '#dde', tool: 'desarmar', toolBonus: 2, cap: 30, uses: true, stack: 1, cost: '30 po', lb: 0.2 },
  // Herramientas de ladrón (decisión del usuario): ganzúa + desarmador del mismo material en un estuche. Sirven para las dos
  // cosas (`tool` + `also`: leer con `toolIs`), con el doble de usos y +1 sobre sus partes.
  ladron_madera:      { name: 'estuche de ladrón de madera', plural: 'estuches de ladrón de madera', cat: 'herramienta', glyph: '&', color: '#a73', tool: 'ganzua', also: 'desarmar', toolBonus: -1, cap: 6, uses: true, stack: 1, cost: '3 pc', lb: 0.3 },
  ladron_hueso:       { name: 'estuche de ladrón de hueso', plural: 'estuches de ladrón de hueso', cat: 'herramienta', glyph: '&', color: '#eed', tool: 'ganzua', also: 'desarmar', toolBonus: -1, cap: 10, uses: true, stack: 1, cost: '5 pc', lb: 0.3 },
  ladron_hierro:      { name: 'estuche de ladrón de hierro', plural: 'estuches de ladrón de hierro', cat: 'herramienta', glyph: '&', color: '#99a', tool: 'ganzua', also: 'desarmar', toolBonus: 1, cap: 30, uses: true, stack: 1, cost: '12 po', lb: 0.3 },
  ladron_acero:       { name: 'estuche de ladrón de acero', plural: 'estuches de ladrón de acero', cat: 'herramienta', glyph: '&', color: '#dde', tool: 'ganzua', also: 'desarmar', toolBonus: 3, cap: 60, uses: true, stack: 1, cost: '70 po', lb: 0.3 },
  // Pesca (fase 2)
  fibra:              { ...R('fibra', 'fibras', '~', '#9b6', 0.5), group: ['fibra', 'fibras'] },  // cortando juncos con cuchillo
  // G4c (#108): seda de araña, cortando telarañas con cuidado (Supervivencia); material de maestro de los lazos (#113).
  seda_de_arana:      R('hebra de seda de araña', 'hebras de seda de araña', '~', '#eef', 0.1),
  // Grados, fase 5.1: fibras cultivadas (Agricultura de aprendiz y de experto); cuentan como fibra en las recetas.
  lino:               { ...R('haz de lino', 'haces de lino', '~', '#cce', 0.5), is: 'fibra' },
  canamo:             { ...R('haz de cáñamo', 'haces de cáñamo', '~', '#ac6', 0.5), is: 'fibra' },
  // Mascotas (fase 1): pasto segado con cuchillo (world/tiles.js); para domesticar y alimentar herbívoros.
  forraje:            { ...R('manojo de forraje', 'manojos de forraje', '"', '#9c4', 1), feeds: ['herbivoro', 'omnivoro'] },
  // Mascotas: semillas que se encuentran inspeccionando hierba y pasto (FIND/FORAGE en fishing.js); para las aves y los herbívoros.
  // Mascotas, fase 4: equipo de las mascotas (se les pone desde el menú m), productos y el odre para la leche.
  silla_de_montar:    { name: 'silla de montar', plural: 'sillas de montar', cat: 'herramienta', glyph: '[', color: '#a63', cost: '10 po', lb: 25, saddle: true },
  // Grados, fase 5.3b: silla de cuero de depredador (adaptado de la silla militar de 3.5: +2 a Montar).
  silla_depredador:   { name: 'silla de montar de depredador', plural: 'sillas de montar de depredador', cat: 'herramienta', glyph: '[', color: '#da7', cost: '20 po', lb: 30, saddle: true, ride: 2 },
  // Grados, fase 5.3b: equipo de cuero. La mochila sube los límites de carga (pack, lb) y el carcaj aligera la munición a la mitad.
  mochila:            { name: 'mochila de cuero', plural: 'mochilas de cuero', cat: 'herramienta', glyph: '[', color: '#b84', cost: '2 po', lb: 2, pack: 10 },
  carcaj:             { name: 'carcaj de cuero', plural: 'carcajes de cuero', cat: 'herramienta', glyph: '[', color: '#a63', cost: '1 po', lb: 1, quiverLb: 0.5 },
  cuerda_arco:        { ...R('cuerda de arco', 'cuerdas de arco', '~', '#ac6', 0.1), cost: '5 pp' }, // de cáñamo: la piden todos los arcos
  harapos:            C('harapos', 'harapos', '#998', '1 pc', 1),
  ropa_campesino:     C('ropa de campesino', 'ropas de campesino', '#cce', '1 pp', 2),
  ropa_abrigo:        C('ropa de abrigo', 'ropas de abrigo', '#865', '8 po', 7, { cold: 5 }),
  ropa_explorador:    C('ropa de explorador', 'ropas de explorador', '#9a6', '10 po', 8, { skill: { supervivencia: 2 } }), // adaptado: 3.5 no da bonificador
  alforjas:           { name: 'alforjas', plural: 'alforjas', cat: 'herramienta', glyph: '[', color: '#b84', cost: '2 po', lb: 8 },
  // Supervivencia y agricultura, fase 7: el odre y el balde son recipientes (`vessel`: tragos que les caben); lleno de un
  // líquido es `<recipiente>_de_<líquido>` (se generan más abajo, de VESSELS y LIQUIDS).
  odre:               { name: 'odre', plural: 'odres', cat: 'herramienta', glyph: '!', color: '#a75', cost: '1 po', lb: 1, stack: 1, vessel: 2 },
  // Kit común (todo personaje empieza con uno: COMMON_KIT de progression.js): el saco de dormir (bedroll del Manual del
  // Jugador: 1 pp, 5 lb), de cuero. Se tiende en el suelo (tile `_`, receta colocar_saco_de_dormir) y se descansa a su lado
  // (`rest`, como la cama); cualquiera lo levanta sin herramienta.
  saco_de_dormir:     { name: 'saco de dormir', plural: 'sacos de dormir', cat: 'mueble', glyph: '=', color: '#a75', place: '_', rest: true, cost: '1 pp', lb: 5 },
  balde:              { name: 'balde', plural: 'baldes', cat: 'herramienta', glyph: 'u', color: '#a86', cost: '5 pc', lb: 2, stack: 1, vessel: 12 },
  huevo:              { ...R('huevo', 'huevos', '0', '#eed', 0.1), cat: 'comida', rotMin: 600, food: 15, raw: true },
  huevo_asado:        { ...R('huevo asado', 'huevos asados', '0', '#ec8', 0.1), cat: 'comida', rotMin: 600, food: 20 },
  lana:               R('vellón de lana', 'vellones de lana', '"', '#ddc', 2), // esquilar (bisonte, camello)
  semillas:           { ...R('puñado de semillas', 'puñados de semillas', ',', '#db7', 0.1), feeds: ['herbivoro', 'omnivoro'] },
  // Supervivencia, fase 2 (enfermedad y curación): hierbas medicinales (se encuentran inspeccionando: FIND/FORAGE en fishing.js) y
  // el remedio que se prepara con ellas junto al fuego (Supervivencia). cat 'remedio' con `cure`: se aplica (handler treat).
  hierbas:            { ...R('manojo de hierbas medicinales', 'manojos de hierbas medicinales', '"', '#6c8', 0.1), feeds: ['herbivoro', 'omnivoro'] },
  // Grados, fase 5.2b: hierbas raras (FIND/FORAGE de fishing.js): la de sangre en el musgo y el barro (experto) y la flor de luna
  // entre las flores, solo de noche (maestro: NIGHT_FINDS).
  hierba_de_sangre:   { ...R('manojo de hierba de sangre', 'manojos de hierba de sangre', '"', '#c44', 0.1), feeds: ['herbivoro', 'omnivoro'] },
  flor_de_luna:       { ...R('flor de luna', 'flores de luna', '*', '#ccf', 0.1), feeds: ['herbivoro', 'omnivoro'] },
  // Supervivencia y agricultura, fase 3 (rules/farming.js): semillas de cada cultivo (`seed`), lo cosechado y la azada (arar).
  semillas_de_trigo:   { ...R('puñado de semillas de trigo', 'puñados de semillas de trigo', ',', '#ec5', 0.1), seed: true, feeds: ['herbivoro', 'omnivoro'] },
  semillas_de_cebada:  { ...R('puñado de semillas de cebada', 'puñados de semillas de cebada', ',', '#cb7', 0.1), seed: true, feeds: ['herbivoro', 'omnivoro'] },
  semillas_de_nabo:    { ...R('puñado de semillas de nabo', 'puñados de semillas de nabo', ',', '#dbd', 0.1), seed: true, feeds: ['herbivoro', 'omnivoro'] },
  semillas_de_arroz:   { ...R('puñado de semillas de arroz', 'puñados de semillas de arroz', ',', '#efe', 0.1), seed: true, feeds: ['herbivoro', 'omnivoro'] },
  semillas_de_alfalfa: { ...R('puñado de semillas de alfalfa', 'puñados de semillas de alfalfa', ',', '#8c5', 0.1), seed: true, feeds: ['herbivoro', 'omnivoro'] },
  semillas_de_lino:    { ...R('puñado de semillas de lino', 'puñados de semillas de lino', ',', '#cce', 0.1), seed: true, feeds: ['herbivoro', 'omnivoro'] },
  semillas_de_canamo:  { ...R('puñado de semillas de cáñamo', 'puñados de semillas de cáñamo', ',', '#ac6', 0.1), seed: true, feeds: ['herbivoro', 'omnivoro'] },
  semillas_de_azafran: { ...R('puñado de bulbos de azafrán', 'puñados de bulbos de azafrán', ',', '#c6f', 0.1), seed: true, feeds: ['herbivoro', 'omnivoro'] },
  azafran:            { ...R('pizca de azafrán', 'pizcas de azafrán', '"', '#f84', 0.1), feeds: ['herbivoro', 'omnivoro'] }, // especia del maestro (grados, fase 5.1)
  // Fase 6 (animales y cultivos): el grano es comida de aves y herbívoros (también en el comedero) y la paja, de herbívoros.
  // Granja silvestre, fase 3: todo vegetal tirado (semillas, grano, nabo, arroz, hierbas) lo comen los herbívoros y omnívoros.
  trigo:              { ...R('haz de trigo', 'haces de trigo', '"', '#ec5', 1), feeds: ['herbivoro', 'omnivoro'] },
  cebada:             { ...R('haz de cebada', 'haces de cebada', '"', '#cb7', 1), feeds: ['herbivoro', 'omnivoro'] },
  paja:               { ...R('haz de paja', 'haces de paja', '"', '#dc8', 1), feeds: ['herbivoro'] },
  // Granja silvestre, fase 2: la alfalfa cosechada (o cortada silvestre) es grano para el molino y comida de animales; al
  // cosecharla da además forraje.
  alfalfa:            { ...R('manojo de alfalfa', 'manojos de alfalfa', '"', '#8c5', 1), feeds: ['herbivoro', 'omnivoro'] },
  arroz:              { ...R('saco de arroz', 'sacos de arroz', '%', '#efe', 1), feeds: ['herbivoro', 'omnivoro'] },
  nabo:               { ...R('nabo', 'nabos', '%', '#dbd', 0.5), cat: 'comida', rotMin: 2880, food: 15, feeds: ['herbivoro', 'omnivoro'] },
  // Cocina y cerveza (supervivencia y agricultura, fase 5; fase 7): moler el trigo (molino de piedra, tile `>`), el pan (harina
  // y agua; dura mucho: para viajar), el arroz cocido. La cerveza y el hidromiel son líquidos (LIQUIDS): fermentan en el barril.
  harina:             R('saco de harina', 'sacos de harina', '%', '#fff', 1),
  pan:                { ...R('hogaza de pan', 'hogazas de pan', '%', '#da7', 0.5), cat: 'comida', rotMin: 2880, food: 40 },
  arroz_cocido:       { ...R('cuenco de arroz cocido', 'cuencos de arroz cocido', '%', '#eee', 0.5), cat: 'comida', rotMin: 240, food: 30 },
  // Granja silvestre, fase 2: el guiso (carne, nabo, hierbas y agua al fuego) llena más que nada y quita algo de sed.
  guiso:              { ...R('cuenco de guiso', 'cuencos de guiso', '%', '#b74', 0.5), cat: 'comida', rotMin: 240, food: 60, water: 15 },
  // Fase 7: la miel sale de los panales silvestres (tile `*`, se recolecta con c); con agua fermenta en hidromiel (barril).
  // Grados, fase 5.1: la cocina de cada grado (aprendiz el pastel, experto el queso, que casi no se pudre, maestro el banquete).
  pastel_de_carne:    { ...R('pastel de carne', 'pasteles de carne', '%', '#c96', 0.5), cat: 'comida', rotMin: 1440, food: 70 },
  queso:              { ...R('queso', 'quesos', '%', '#fe8', 0.5), cat: 'comida', rotMin: 20160, food: 45 },
  banquete:           { ...R('plato de banquete', 'platos de banquete', '%', '#fc6', 1), cat: 'comida', rotMin: 480, food: 100, water: 40 },
  miel:               { ...R('tarro de miel', 'tarros de miel', '%', '#fc4', 1), cat: 'comida', food: 10 },
  barril:             { name: 'barril', plural: 'barriles', cat: 'mueble', glyph: '0', color: '#a73', place: '}', cost: '2 po', lb: 30 },
  // Día y noche, fase 3 (decisión del usuario: el metal da el radio y el combustible la duración). Antorcha del Manual del Jugador
  // (1 pc, luz a 20 pies = 4 casillas; dura 4 horas de juego, no se recarga). Las lámparas no son de D&D: cobre radio 5 y hierro 7
  // (como la linterna de capucha), 8 horas de combustible.
  antorcha:           { name: 'antorcha', plural: 'antorchas', cat: 'luz', glyph: '¡', color: '#fa4', light: 4, cap: 240, cost: '1 pc', lb: 1 },
  lampara_cobre:      { name: 'lámpara de cobre', plural: 'lámparas de cobre', cat: 'luz', glyph: 'ö', color: '#d84', light: 5, cap: 480, refuel: true, cost: '1 po', lb: 2 },
  lampara_hierro:     { name: 'lámpara de hierro', plural: 'lámparas de hierro', cat: 'luz', glyph: 'ö', color: '#99a', light: 7, cap: 480, refuel: true, cost: '7 po', lb: 2 },
  remedio_de_hierbas: { name: 'remedio de hierbas', plural: 'remedios de hierbas', cat: 'remedio', glyph: '!', color: '#8d8', stack: 1, cost: '—', lb: 0.5, cure: true },
  nasa:               { name: 'nasa', plural: 'nasas', cat: 'herramienta', glyph: '0', color: '#c96', trap: 'N', cost: '1 po', lb: 5 },
  // Grados, fase 5.2b (Supervivencia): remedios de experto y de maestro con las hierbas raras (FIND en fishing.js). `treat`
  // suma a la tirada de tratar (treatDisease); `cure: 'sure'` cura sin tirada. La trampa de lazo (aprendiz) se tiende en
  // tierra (`land`, tile de TRAPS) y atrapa a los bichos diminutos que la pisan (fitsTrap, Snared).
  remedio_fuerte:     { name: 'remedio fuerte', plural: 'remedios fuertes', cat: 'remedio', glyph: '!', color: '#d66', stack: 1, cost: '—', lb: 0.5, cure: true, treat: 4 },
  elixir_flor_de_luna: { name: 'elixir de flor de luna', plural: 'elixires de flor de luna', cat: 'remedio', glyph: '!', color: '#bbf', stack: 1, cost: '—', lb: 0.5, cure: 'sure' },
  trampa_de_lazo:     { name: 'trampa de lazo', plural: 'trampas de lazo', cat: 'herramienta', glyph: '^', color: '#a86', trap: '\u00fc', land: true, stack: 1, cost: '—', lb: 1 },
  cana_de_pescar:     { name: 'caña de pescar', cat: 'herramienta', glyph: '/', color: '#c96', tool: 'cana', cast: 6, cost: '1 po', lb: 4,
    // Issue #8: se empuña (`wield`, ranura del arma) para pescar con f; en cuerpo a cuerpo es un arma improvisada (3.5: −4, 1d6).
    wield: true, improvised: true, prof: 'sencilla', hands: 2, dmg: '1d6', crit: [20, 2], dmgType: 'contundente' },
  // Embarcaciones, fase 1: el remo se empuña (ranura del arma) para remar; en cuerpo a cuerpo, arma improvisada (−4, 1d6) como la
  // caña. No está en el Manual del Jugador: el precio, como el de una vara de madera labrada (`cost` adaptado).
  remo:               { name: 'remo', plural: 'remos', cat: 'herramienta', glyph: '/', color: '#b85', oar: true, cost: '2 pp', lb: 4,
    wield: true, improvised: true, prof: 'sencilla', hands: 2, dmg: '1d6', crit: [20, 2], dmgType: 'contundente' },
  pescado:            { ...R('trozo de pescado crudo', 'trozos de pescado crudo', '%', '#f99', 0.5), cat: 'comida', rotMin: 20, feeds: MEAT_EATERS, food: 20, raw: true },
  pescado_asado:      { ...R('trozo de pescado asado', 'trozos de pescado asado', '%', '#fb7', 0.5), cat: 'comida', rotMin: 120, feeds: MEAT_EATERS, food: 30 },
  // Grados, fase 5.2b: el caviar del esturión (despiece de un pez de experto). Un manjar: poco alimento, caro, tarda en echarse a perder.
  caviar:             { ...R('tarro de caviar', 'tarros de caviar', '%', '#334', 0.2), cat: 'comida', rotMin: 600, feeds: MEAT_EATERS, food: 10 },
};

// Líquidos (supervivencia y agricultura, fase 7). Un trago = ¼ de galón (≈ TRAGO_LB lb): se beben 4 al día. Los recipientes
// (`vessel` en su fila: odre ½ galón como en D&D 3.5, balde 3 galones) y el barril (tile `}`, BARREL_CAP: 40 galones) llevan
// un solo líquido a la vez. LIQUIDS: lo que quita cada trago (`food`, `water`), `beer` (alcohol: rules/needs.js), `rotMin` y su
// precio por trago (pc). `<recipiente>_de_<líquido>` se genera: `holds` (el líquido), `cap` (tragos), `empty` (el recipiente);
// no se apila: los tragos que le quedan van en `fill` (world.fills y items.fill en game.js; sin fill = lleno).
export const TRAGO_LB = 2;
export const BARREL_CAP = 160;
export const LIQUIDS = {
  agua:      { name: 'agua', color: '#5af', water: 60, pc: 0 },
  leche:     { name: 'leche', color: '#eee', water: 50, food: 25, rotMin: 120, pc: 3 },
  cerveza:   { name: 'cerveza', color: '#da4', water: 40, food: 5, beer: true, pc: 5 },
  hidromiel: { name: 'hidromiel', color: '#fd6', water: 30, food: 10, beer: true, pc: 8 },
  // Grados, fase 5.1: `strong` suma a la CD de Fortaleza de cada trago (rules/needs.js).
  cerveza_fuerte: { name: 'cerveza fuerte', color: '#b82', water: 30, food: 10, beer: true, strong: 3, pc: 12 },
  aguardiente: { name: 'aguardiente', color: '#eef', water: 10, beer: true, strong: 6, pc: 25 },
  // G4d1 (#101): venenos fermentados en el barril (BREWS); `poison` = su fila de POISONS (rules/poisons.js). Beber uno envenena
  // (Fortaleza); un trago unta un arma, una pila de munición o una comida o bebida. pc = precio del Manual del DM por dosis.
  veneno: { name: 'veneno', color: '#9c4', poison: 'veneno', pc: 9000 },
  veneno_fuerte: { name: 'veneno fuerte', color: '#7b3', poison: 'veneno_fuerte', pc: 12000 },
  veneno_muy_fuerte: { name: 'veneno muy fuerte', color: '#5a2', poison: 'veneno_muy_fuerte', pc: 20000 },
  veneno_mortal: { name: 'veneno mortal', color: '#3c6', poison: 'veneno_mortal', pc: 180000 },
  // #120: de araña (Fue) y de ettercap (Des), con su glándula y bichos (BREWS). Precio: el de los venenos de araña del DM.
  veneno_de_arana: { name: 'veneno de araña', color: '#8a6', poison: 'arana', pc: 15000 },
  veneno_de_arana_grande: { name: 'veneno de araña grande', color: '#7a5', poison: 'arana_grande', pc: 20000 },
  veneno_de_ettercap: { name: 'veneno de ettercap', color: '#a8c', poison: 'ettercap', pc: 30000 },
  // G4d1 (pedido del usuario): el antídoto (antitoxina del Manual del Jugador, 50 po la dosis): hierbas y miel en el barril.
  antidoto: { name: 'antídoto', color: '#8cf', water: 10, antidote: true, pc: 5000 },
};
export const VESSELS = Object.keys(ITEMS).filter((k) => ITEMS[k].vessel);
for (const v of VESSELS) {
  const c = ITEMS[v], cap = c.vessel;
  for (const [l, L] of Object.entries(LIQUIDS)) {
    ITEMS[`${v}_de_${l}`] = {
      name: `${c.name} de ${L.name}`, plural: `${c.plural} de ${L.name}`, cat: 'comida', glyph: c.glyph, color: L.color,
      cost: L.pc ? `${c.cost} + ${L.pc * cap} pc` : c.cost, lb: c.lb + TRAGO_LB * cap, drink: true, holds: l, cap, empty: v,
      water: L.water ?? 0, ...(L.food ? { food: L.food } : {}), ...(L.poison ? { poison: L.poison } : {}), ...(L.antidote ? { antidote: true } : {}), ...(L.beer ? { beer: true } : {}), ...(L.rotMin ? { rotMin: L.rotMin } : {}),
    };
  }
}
// El recipiente lleno de `liquid` hecho con el vacío `vessel` (odre → odre_de_agua).
export const filled = (vessel, liquid) => `${vessel}_de_${liquid}`;

// Acero (industria, fase 3): cada objeto de metal de STEEL tiene su variante `<clave>_acero`, de calidad de obra maestra (3.5):
// armas +1 al ataque (`mw`, lo suma dnd.js), armaduras y escudos 1 menos de penalizador, herramientas +2 a la tirada del
// oficio (`toolBonus`). Las versiones normales son de hierro. Las forja el herrero (rules/recipes.js, FORGE).
export const STEEL = [
  'daga', 'cuchillo_de_cazador', 'maza_ligera', 'lanza', 'jabalina', 'espada_corta', 'espada_larga', 'hacha_de_batalla', 'tridente', 'hachuela',
  'pico_ligero', 'pico_pesado', 'espadon', 'camisote_de_mallas', 'cota_de_mallas', 'armadura_de_bandas',
  'escudo_ligero_de_hierro', 'escudo_pesado_de_hierro', 'serrucho', 'martillo', 'cincel', 'azada',
  // Grados, fase 2: las armas nuevas de metal.
  'maza_pesada', 'lucero_del_alba', 'hoz', 'lanza_corta', 'dardos', 'estoque', 'cimitarra', 'martillo_de_guerra', 'mangual_ligero',
  'mangual_pesado', 'gran_hacha', 'alabarda', 'hacha_arrojadiza', 'martillo_ligero', 'espada_bastarda', 'hacha_de_guerra_enana', 'cadena_armada',
  'lanza_larga', 'guja', 'bisarma', 'ranseur', // A1 (#136): armas de alcance
  'guadana', // A2 (#137)
  'ballesta_ligera', 'ballesta_pesada', // sencillas con herrajes: cobre, hierro y acero (Flechero)
  'cota_de_escamas', 'coraza', 'armadura_laminada', 'media_armadura', 'armadura_completa', 'rodela', // grados, fase 3
];
for (const key of STEEL) {
  const it = ITEMS[key], name = `${it.name.replace(' de hierro', '')} de acero`;
  ITEMS[`${key}_acero`] = {
    // Lo que se apila (dardos, jabalinas) suma lo de la munición de obra maestra (6 po por unidad), no los 300 po de un arma.
    ...it, name, plural: it.plural && `${it.plural} de acero`, color: '#dde', mw: true, cost: `${it.cost} + ${it.stack ? 6 : 300} po`,
    ...(it.cat === 'arma' ? { mwAtk: 1 } : {}),
    ...(it.penalty !== undefined ? { penalty: Math.min(0, it.penalty + 1) } : {}),
    ...(it.tool ? { toolBonus: (it.toolBonus ?? 0) + 2 } : {}),
  };
}

// Grados, fase 4.2 (#53): mithral y adamantina (Guía del DM 3.5), generados desde la ficha de hierro como el acero (por eso
// van antes de COPPER). Solo armas, armaduras y escudos de metal que no se apilan ni disparan munición; los dos son obra maestra.
// - Mithral: la mitad de peso; armadura una categoría más ligera (competencia y velocidad: pesada→media, media→ligera),
//   penalizador 3 menos, Des máxima +2, fallo arcano −10 %; escudos, penalizador 3 menos; armas +1 al ataque.
// - Adamantina: armas +1 al ataque y el doble para demoler (`adamant`, structures.js); armaduras con reducción de daño
//   (`dr`: ligera 1, media 2, pesada 3, la resta `attack()` de systems.js) y penalizador 1 menos. Sin escudos de adamantina.
const LIGHTER = { pesada: 'media', media: 'ligera', ligera: 'ligera' };
const MITHRAL_COST = { ligera: 1000, media: 4000, pesada: 9000 }, ADAMANT_COST = { ligera: 5000, media: 10000, pesada: 15000 };
const DR = { ligera: 1, media: 2, pesada: 3 };
export const SPECIALS = STEEL.filter((k) => ['arma', 'armadura', 'escudo'].includes(ITEMS[k].cat) && !ITEMS[k].stack && !ITEMS[k].ammo);
for (const key of SPECIALS) {
  const it = ITEMS[key], base = it.name.replace(' de hierro', ''), armor = it.cat === 'armadura';
  ITEMS[`${key}_mithral`] = {
    ...it, name: `${base} de mithral`, color: '#9cf', mw: true, material: 'mithral', lb: it.lb / 2,
    cost: `${it.cost} + ${armor ? MITHRAL_COST[it.weight] : it.cat === 'escudo' ? 1000 : 500 * it.lb} po`,
    ...(it.cat === 'arma' ? { mwAtk: 1 } : { penalty: Math.min(0, it.penalty + 3), arcane: Math.max(0, it.arcane - 10) }),
    ...(armor ? { weight: LIGHTER[it.weight], heavy: it.weight, maxDex: it.maxDex + 2 } : {}),
  };
  if (it.cat === 'escudo') continue;
  ITEMS[`${key}_adamantina`] = {
    ...it, name: `${base} de adamantina`, color: '#3c9', mw: true, material: 'adamantina',
    cost: `${it.cost} + ${armor ? ADAMANT_COST[it.weight] : 3000} po`,
    ...(armor ? { penalty: Math.min(0, it.penalty + 1), dr: DR[it.weight] } : { mwAtk: 1, adamant: true }),
  };
}

// Grados, fase 4.3 (#54): madera oscura (darkwood de la Guía del DM 3.5): la mitad de peso, obra maestra; escudos con 2 menos de
// penalizador, armas +1 al ataque. De lo que se hace de madera (escudos, arcos, bastón, gran clava).
export const DARKWOOD = ['escudo_ligero_de_madera', 'escudo_pesado_de_madera', 'escudo_torre', 'arco_corto', 'arco_largo',
  'arco_corto_compuesto', 'arco_largo_compuesto', 'baston', 'gran_clava'];
for (const key of DARKWOOD) {
  const it = ITEMS[key];
  ITEMS[`${key}_oscuro`] = {
    ...it, name: `${it.name.replace(' de madera', '')} de madera oscura`, color: '#646', mw: true, material: 'madera oscura', lb: it.lb / 2,
    cost: `${it.cost} + ${10 * it.lb} po`,
    ...(it.cat === 'escudo' ? { penalty: Math.min(0, it.penalty + 2) } : { mwAtk: 1 }),
  };
}

// Grados, fase 4.5 (#56): armaduras de cuero de depredador (experto): obra maestra, 1 menos de penalizador y, por ser un
// cuero más flexible (decisión del usuario), +1 a la Des máxima.
export const PREDATOR_LEATHER = ['cuero', 'cuero_tachonado', 'armadura_de_pieles'];
for (const key of PREDATOR_LEATHER) {
  const it = ITEMS[key];
  ITEMS[`${key}_de_depredador`] = { // `_de_`: `cuero_depredador` ya es el material
    ...it, name: `${it.name} de depredador`, color: '#da7', mw: true, material: 'depredador', cost: `${it.cost} + 150 po`,
    penalty: Math.min(0, it.penalty + 1), maxDex: it.maxDex + 1,
  };
  // Grados, fase 5.3b: de cuero de oso (maestro): la de depredador con +1 a la CA.
  const p = ITEMS[`${key}_de_depredador`];
  ITEMS[`${key}_de_oso`] = { ...p, name: `${it.name} de oso`, color: '#964', material: 'oso', ac: p.ac + 1, cost: `${it.cost} + 400 po` };
}

// Grados, fase 1 (épica #44, decisión del usuario): lo sencillo es de cobre. Las armas sencillas y las herramientas de COPPER
// se forjan con cobre en grado novato y conservan su clave y su nombre (el pico ligero es el de cobre), un escalón peor que
// el hierro de D&D: armas −1 al ataque y al daño (`mwAtk`, `mwDmg`), herramientas −1 a la tirada del oficio, la mitad de
// precio. La de hierro (la ficha de D&D tal cual) pasa a `<clave>_hierro` (aprendiz) y la de acero sigue en `<clave>_acero`
// (experto; STEEL ya la generó desde la de hierro). Lo marcial no tiene cobre: de hierro ya es de aprendiz.
export const COPPER = [
  'daga', 'cuchillo_de_cazador', 'maza_ligera', 'lanza', 'jabalina', 'hachuela', 'pico_ligero', 'pico_pesado', 'azada',
  'serrucho', 'martillo', 'cincel', 'maza_pesada', 'lucero_del_alba', 'hoz', 'lanza_corta', 'dardos', // fase 2: sencillas nuevas
  'lanza_larga', // A1 (#136)
  'ballesta_ligera', 'ballesta_pesada', // la ballesta de novato (decisión del usuario: el flechero novato fabrica un arma que usa bien)
];
const UNIT_PC = { pc: 1, pp: 10, po: 100 };
// La mitad de un coste de D&D ('2 po' → '1 po', '3 po' → '15 pp'), en la unidad más grande que dé un número entero.
function halfCost(cost) {
  let pc = 0;
  for (const [, n, u] of String(cost).matchAll(/(\d+(?:[.,]\d+)?)\s*(po|pp|pc)\b/g)) pc += Number(n.replace(',', '.')) * UNIT_PC[u];
  pc = Math.max(1, Math.ceil(pc / 2));
  return pc % 100 === 0 ? `${pc / 100} po` : pc % 10 === 0 ? `${pc / 10} pp` : `${pc} pc`;
}
for (const key of COPPER) {
  const it = ITEMS[key];
  ITEMS[`${key}_hierro`] = { ...it, name: `${it.name} de hierro`, plural: it.plural && `${it.plural} de hierro` };
  ITEMS[key] = {
    ...it, color: '#c84', copper: true, cost: halfCost(it.cost),
    ...(it.cat === 'arma' ? { mwAtk: -1, mwDmg: -1 } : {}),
    ...(it.tool ? { toolBonus: (it.toolBonus ?? 0) - 1 } : {}),
  };
}

// Precio de un cadáver por tamaño (ciudad, fase 6; adaptado del ganado de la tabla de bienes de comercio de D&D 3.5: gallina 2 pc,
// cabra 1 po, vaca 10 po; aquí algo menos porque hay que despiezarlo).
const CORPSE_COST = { diminuto: '2 pc', pequeño: '1 pp', mediano: '1 po', grande: '5 po', enorme: '15 po' };
// Un cadáver por especie con carne (fauna, fase 5): pesa según su tamaño (BUTCHER) y se pudre.
for (const [kind, c] of Object.entries(CREATURES)) {
  if (!c.meat) continue;
  ITEMS[`cadaver_${kind}`] = { // los peces: el pez entero (`corpse`)
    name: c.corpse?.[0] ?? `cadáver de ${c.name}`, plural: c.corpse?.[1] ?? `cadáveres de ${c.name}`, cat: 'cadaver', glyph: '%', color: c.color,
    stack: 1, cost: c.corpseCost ?? CORPSE_COST[c.size], lb: BUTCHER[c.size].lb, rotMin: CORPSE_ROT_MIN, kind, // corpseCost: el pez caro (grados, 5.2b)
  };
}

// Muerte y resurrección, fase 1: el cadáver de un jugador o de un NPC (cat 'restos': no se despieza ni lo comen los animales).
// Queda en el montón de lo que llevaba (updatePileLook lo dibuja como %) y se pudre a los CORPSE_DAYS días de juego: lo
// demás sigue en el suelo. Pesa como una persona mediana; su precio, el de un cadáver mediano (CORPSE_COST).
export const PERSON_CORPSE = 'cadaver_persona', CORPSE_DAYS = 3;
ITEMS[PERSON_CORPSE] = {
  name: 'cadáver de una persona', plural: 'cadáveres de personas', cat: 'restos', glyph: '%', color: '#dcb',
  stack: 1, cost: CORPSE_COST.mediano, lb: 150, rotMin: CORPSE_DAYS * DAY_MS / 60_000,
};

// Carnada (pesca, fase 1): un objeto por critter de BAIT. Se encuentra inspeccionando (e) o atrapando (a).
for (const [key, b] of Object.entries(BAIT)) {
  ITEMS[key] = { name: b.name, plural: b.plural, cat: 'carnada', glyph: ',', color: b.color, stack: 1, cost: '1 pc', lb: 0.05 };
  // #120: los bichos de tierra son un grupo (como los troncos): el gusano es la cabeza («bicho»), los demás cuentan como él.
  if (b.land) Object.assign(ITEMS[key], key === 'gusano' ? { group: ['bicho', 'bichos'] } : { is: 'gusano' });
}

// Ciudad, fase 6: TODO objeto tiene precio (comercio, trueque, vendedores, lo confiscado que vende el alguacil). Lo que no tiene
// coste en el Manual del Jugador sale de lo más parecido (MÁXIMA): la tabla de bienes de comercio (trigo 1 pc/lb, hierro
// 1 pp/lb, cobre 5 pp/lb, plata 5 po/lb, oro 50 po/lb, gallina 2 pc…). Las barras valen lo que sus COIN_BAR (50) monedas, para
// que acuñar y fundir no creen ni pierdan valor; los minerales, un tercio de su barra (2 minerales + carbón dan una barra);
// las gemas en bruto, menos que su anillo. Una clave nueva sin `cost` de D&D se agrega aquí.
const COSTS = {
  garrote: '1 pp', honda: '1 pp', piedras_de_honda: '1 pc (10)',
  tronco: '2 pc', tronco_roble: '5 pc', tronco_acacia: '4 pc',
  // Grados, fase 4.3 (adaptado): tejo y fresno, maderas finas (lo más parecido: varias veces el roble); madera oscura 10 po/lb
  // (Guía del DM 3.5).
  tronco_tejo: '5 pp', tronco_fresno: '3 pp', tronco_oscuro: '50 po', tabla_tejo: '2 pp', tabla_fresno: '1 pp', tabla_oscura: '20 po', tabla: '2 pc', tabla_roble: '4 pc', mango: '1 pp',
  // Vehículos, fase 2: la rueda y el arnés no están en el Manual del Jugador; los valores salen del carro (15 po) y del bocado y
  // brida (2 po) más el cuero y las hebillas.
  rueda: '2 po', arnes: '3 po',
  // Cerrajería: la llave como un trozo de cobre trabajado; la puerta de reja como la de hierro con menos hierro.
  llave: '1 pp', puerta_reja: '40 po',
  piedra: '1 pc', roca: '3 pc', bloque_piedra: '5 pc',
  // Grados, fase 4.4 (adaptado: piedra fina, lo más parecido de la tabla de bienes de comercio).
  granito: '1 pp', marmol: '5 pp', bloque_granito: '5 pp', bloque_marmol: '3 po', pedernal: '1 pc', carbon: '1 pc',
  piel: '2 pp', piel_gruesa: '5 pp', piel_depredador: '2 po', cuero_grueso: '1 po', cuero_depredador: '4 po', piel_oso: '4 po', cuero_oso: '10 po', // grados, fase 4.5 (adaptado)
  // G4c (#108): la seda de araña como la seda de los bienes de comercio del Manual del Jugador (20 po las 2 yardas²: una hebra, menos).
  seda_de_arana: '1 po',
  hueso: '1 pc', glandula_de_veneno: '120 po', glandula_de_arana: '150 po', glandula_de_arana_grande: '200 po', glandula_de_ettercap: '300 po', pluma: '1 pc', cuero_curtido: '5 pp', correa: '1 pp', fibra: '1 pc', forraje: '1 pc', lana: '1 pp', semillas: '1 pc', hierbas: '2 pc', remedio_de_hierbas: '5 pp',
  // Grados, fase 5.2b: hierbas raras y sus remedios (como los antitoxinas y elixires del Manual del Jugador, más baratos), la trampa de lazo como la nasa.
  hierba_de_sangre: '5 pp', flor_de_luna: '2 po', remedio_fuerte: '3 po', elixir_flor_de_luna: '15 po', trampa_de_lazo: '5 pp',
  // Agricultura: el trigo a 1 pc la libra (bienes de comercio del Manual del Jugador); la cebada y el arroz como el trigo, el nabo
  // como el huevo; las semillas, como el puñado genérico. La azada como la pala del Manual (2 po).
  trigo: '1 pc', cebada: '1 pc', arroz: '1 pc', nabo: '1 pc', semillas_de_trigo: '1 pc', semillas_de_cebada: '1 pc', semillas_de_nabo: '1 pc',
  semillas_de_arroz: '1 pc', semillas_de_alfalfa: '1 pc',
  // Cocina y cerveza (fase 5): harina y pan como en los bienes de comercio y la comida del Manual del Jugador; el arroz cocido
  // como una comida pobre.
  harina: '2 pc', pan: '2 pc', arroz_cocido: '3 pc', paja: '1 pc', miel: '1 pp',
  // Granja silvestre, fase 2: la alfalfa como el trigo; el guiso como una comida común del Manual del Jugador (3 pp) menos lo
  // casero: lo que valen sus ingredientes y algo más.
  alfalfa: '1 pc', guiso: '1 pp',
  // Grados, fase 5.1: lino y cáñamo como el lino de los bienes de comercio del Manual del Jugador (4 po la yarda: aquí un haz,
  // menos); el azafrán como la especia (azafrán 15 po la libra: una pizca); comidas por lo que valen sus ingredientes y algo más.
  lino: '5 pc', canamo: '8 pc', azafran: '1 po', semillas_de_lino: '2 pc', semillas_de_canamo: '3 pc', semillas_de_azafran: '5 pp',
  pastel_de_carne: '2 pp', queso: '4 pp', banquete: '3 po',
  mineral_cobre: '2 pc', mineral_hierro: '5 pc', mineral_plata: '2 pp', mineral_oro: '15 po',
  barra_cobre: '50 pc', barra_hierro: '2 pp', barra_acero: '1 po', barra_plata: '5 po', barra_oro: '50 po',
  // Adaptado (grados, fase 4.2): la Guía del DM 3.5 solo pone precio al objeto terminado (mithral 500 po/lb, adamantina
  // +3000 po el arma); la barra vale lo más parecido a una libra trabajada, el mineral menos de la mitad.
  mineral_mithral: '100 po', mineral_adamantina: '200 po', barra_mithral: '250 po', barra_adamantina: '500 po',
  granate: '25 po', esmeralda: '100 po', diamante: '300 po', puntas_hierro: '2 pc', puntas_acero: '1 pp',
  carne: '5 pc', carne_asada: '3 pp', pescado: '3 pc', pescado_asado: '2 pp', caviar: '2 po', huevo: '1 pc', huevo_asado: '1 pp',
};
for (const [key, cost] of Object.entries(COSTS)) ITEMS[key].cost = cost;

// Golpe desarmado (no es un objeto: se usa si no hay arma empuñada).
export const UNARMED = { name: 'puños', prof: 'sencilla', hands: 1, light: true, dmg: '1d3', crit: [20, 2], dmgType: 'contundente' };

// El kit inicial depende del arquetipo elegido al crear el personaje (ARCHETYPES en progression.js).

// Alcance máximo en casillas de cada objeto, para disparar (fire: 10 incrementos) y para arrojar
// (throw: 5 incrementos; lo que no es arma arrojadiza es improvisado, incremento 10 pies). Viaja en el catálogo.
const IMPROVISED_RANGE = 10;
for (const it of Object.values(ITEMS)) {
  it.fireTiles = it.ammo && it.cat === 'arma' ? (it.range / 5) * 10 : 0;
  it.throwTiles = it.entangle || it.lasso ? it.range / 5 : ((it.thrown ? it.range : IMPROVISED_RANGE) / 5) * 5; // la red: 1 incremento (3.5)
}
export const rangeIncrement = (it, mode) => (mode === 'fire' || it.thrown ? it.range : IMPROVISED_RANGE) / 5; // casillas
export const isImprovised = (it, mode) => mode === 'throw' && !it.thrown;

// ¿El objeto `base` sirve donde una receta pide `need`? El mismo objeto o uno de su grupo (`is`).
export const matches = (base, need) => base === need || ITEMS[base]?.is === need;
// Nombre de lo que pide una receta: el del grupo si `need` es la base de uno ("3 troncos"), si no itemName.
export const needName = (need, n = 1) => (ITEMS[need].group ? (n > 1 ? `${n} ${ITEMS[need].group[1]}` : ITEMS[need].group[0]) : itemName(need, n));

// Peso total (lb) de una lista de objetos [{base, qty}].
export const weightOf = (items) => items.reduce((t, i) => t + (ITEMS[i.base]?.lb ?? 0) * i.qty, 0);

// Nombre con cantidad: "flecha", "20 flechas".
export const itemName = (base, qty = 1) => (qty > 1 ? `${qty} ${ITEMS[base].plural ?? ITEMS[base].name}` : ITEMS[base].name);

export const CATEGORY_ORDER = ['moneda', 'arma', 'armadura', 'escudo', 'municion', 'herramienta', 'mueble', 'joya', 'comida', 'remedio', 'carnada', 'material', 'cadaver', 'restos'];

// Valor de una unidad del objeto `base` en piezas de cobre (ciudad, fase 2), leído de su `cost` de D&D ('2 po', '1 pp (10)' =
// por 10 unidades, '15 po + 300 po' del acero); las monedas, su `coin`. null si no tiene precio ('—', '0 po').
const PC = { pc: 1, pp: 10, po: 100 };
export function priceOf(base) {
  const it = ITEMS[base];
  if (!it) return null;
  if (it.coin) return it.coin;
  let pc = 0;
  for (const [, n, u] of String(it.cost ?? '').matchAll(/(\d+(?:[.,]\d+)?)\s*(po|pp|pc)\b/g)) pc += Number(n.replace(',', '.')) * PC[u];
  if (!pc) return null;
  return Math.max(1, Math.ceil(pc / Number(String(it.cost).match(/\((\d+)\)/)?.[1] ?? 1)));
}
// Monedas de mayor a menor valor, y una cantidad en pc repartida en las menos monedas posibles: [[base, n], …].
export const COINS = Object.keys(ITEMS).filter((k) => ITEMS[k].coin).sort((a, b) => ITEMS[b].coin - ITEMS[a].coin);
export function coinsFor(pc) {
  const out = [];
  for (const base of COINS) {
    const n = Math.floor(pc / ITEMS[base].coin);
    if (n) out.push([base, n]);
    pc -= n * ITEMS[base].coin;
  }
  return out;
}
// "2 po 3 pp 5 pc" (0 → "0 pc").
export const money = (pc) => [[Math.floor(pc / 100), 'po'], [Math.floor(pc / 10) % 10, 'pp'], [pc % 10, 'pc']]
  .filter(([n]) => n).map(([n, u]) => `${n} ${u}`).join(' ') || '0 pc';
const SLOT = { arma: 'weapon', armadura: 'armor', escudo: 'shield', luz: 'light', ropa: 'clothes' };
// Combustible de las lámparas (día y noche, fase 3): minutos de juego que da cada unidad. El carbón dura el doble que la madera.
export const FUELS = { carbon: 240, tronco: 120 };
export const slotOf = (base) => (ITEMS[base]?.wield ? 'weapon' : SLOT[ITEMS[base]?.cat]); // wield: herramienta que se empuña (caña, issue #8)
// Issue #8: lo que va en el carcaj (autodisparo, tecla p): munición o un arma arrojadiza apilable (la jabalina).
// Munición, un arma arrojadiza apilable o algo marcado `quiver` (la piedra: se arroja improvisada).
// Grados, fase 5.4 (decisión del usuario): el grado de un objeto para robarlo (su CD es la de ese grado, GRADE_DC): monedas y
// baratijas novato; herramientas (también las llaves), comida, ropa, luces y munición aprendiz; armas, armaduras y escudos
// experto; joyas y lo de material de maestro (mithral, adamantina, madera oscura, oso) maestro.
const MASTER_MATERIAL = new Set(['mithral', 'adamantina', 'madera oscura', 'oso']);
const APPRENTICE_CATS = new Set(['herramienta', 'comida', 'remedio', 'ropa', 'luz', 'municion', 'mueble']);
export function itemGrade(base) {
  const it = ITEMS[base];
  if (!it) return 'novato';
  if (it.cat === 'joya' || MASTER_MATERIAL.has(it.material)) return 'maestro';
  if (['arma', 'armadura', 'escudo'].includes(it.cat)) return 'experto';
  return APPRENTICE_CATS.has(it.cat) ? 'aprendiz' : 'novato';
}
export const quiverable = (base) => Object.hasOwn(ITEMS, base) && (ITEMS[base].cat === 'municion' || ITEMS[base].quiver || (!!ITEMS[base].thrown && !!ITEMS[base].stack));
// ¿La ficha `it` sirve de herramienta `tool`? Su `tool` o, si sirve para dos cosas (herramientas de ladrón), su `also`.
export const toolIs = (it, tool) => !!it && (it.tool === tool || it.also === tool);
// La mejor herramienta de tipo `tool` que lleva (equipada o no; la de mayor toolBonus), del catálogo, o null.
export function bestTool(items, tool) {
  let best = null;
  for (const i of items) {
    const it = ITEMS[i.base];
    if (toolIs(it, tool) && (!best || (it.toolBonus ?? 0) > (best.toolBonus ?? 0))) best = it;
  }
  return best;
}
export const hasTool = (items, tool) => !!bestTool(items, tool);

// Objetos equipados de un inventario [{id, base, equipped, qty}] → {weapon, armor, shield} (datos del catálogo o null).
export function equipped(items) {
  const eq = { weapon: null, armor: null, shield: null, light: null, clothes: null };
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
  // La rodela (buckler) se lleva con arco o ballesta (grados, fase 3): solo un arma a dos manos de cuerpo a cuerpo la quita.
  const buckler = (i) => ITEMS[i.base].buckler;
  const twoHanded = (i, sh) => slotOf(i.base) === 'weapon' && ITEMS[i.base].hands === 2 && !(sh && buckler(sh) && ITEMS[i.base].ammo);
  for (const o of items) {
    if (!o.equipped) continue;
    if (slotOf(o.base) === slot) o.equipped = false;
    if ((slot === 'shield' || slot === 'light') && twoHanded(o, slot === 'shield' && it)) o.equipped = false;
    if (slotOf(o.base) === 'shield' ? twoHanded(it, o) : slotOf(o.base) === 'light' && twoHanded(it)) o.equipped = false;
    if ((slot === 'shield' && slotOf(o.base) === 'light') || (slot === 'light' && slotOf(o.base) === 'shield')) o.equipped = false; // la luz va en la mano del escudo
  }
  it.equipped = true;
  return true;
}
