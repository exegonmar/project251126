// Ayuda rápida (tecla ?), como la de DCSS: un resumen para consultar sin salir del juego; el detalle está en MANUAL.md.
// Dos columnas: | temas | contenido del elegido |. `?` otra vez (o `a`) muestra las teclas, que salen de la barra de acciones
// (BAR de client.js) para no desactualizarse. Letras o ↑↓ / numpad / Ctrl+j/k eligen el tema; Esc cierra.
import { esc, menuDir } from './keys.js';

const li = (rows) => rows.map((r) => `<div>${r}</div>`).join('');
const k = (s) => `<span class="bar-key">${esc(s)}</span>`;

// bar = [[grupo, [[tecla, nombre], …]], …] (la barra de acciones).
const TOPICS = (bar) => [
  ['Teclas', () => li([
    `<b>Moverse</b>: ${k('h j k l y u b n')} · flechas · numpad (mantener = seguir andando). Chocar con alguien con ${k('!')} activo lo ataca; chocar con una puerta la abre.`,
    `${k('"')} <b>nadar / trepar</b>: vienen desactivados para que no te metas al agua ni subas a un árbol sin querer; actívalos ahí cuando quieras nadar o trepar (los muros y cercas se trepan aparte, pidiéndolo).`,
    `${k(',')} recoger lo de tus pies sin preguntar · ${k('?')} esta ayuda`,
    ...bar.map(([group, keys]) => `<b>${esc(group)}</b>: ${keys.map(([key, name]) => `${k(key)} ${esc(name)}`).join(' · ')}`),
    'En los menús: letra o Enter elige; ↑↓, numpad o Ctrl+j/k mueven el cursor; Esc cierra.',
  ])],
  ['Mirar y hacer a distancia', () => li([
    `${k('x')} mirar: lista de lo que ves a la derecha y un cursor que describe la casilla. ${k('Tab')} salta al siguiente; ${k('a')} lo ataca y ${k('p')} le dispara ya mismo; ${k('x')} otra vez te lleva hasta el cursor; ${k('/')} cambia la vista (todo, seres, en el suelo, recursos, vehículos).`,
    `En mirar, <b>la tecla de una acción la hace en el cursor</b> (${k('g')} recoger, ${k('c')} trabajar, ${k('o')} abrir, ${k('G')} agarrar, ${k('e')} inspeccionar, ${k('T')} hablar…), y en el menú de ${k('Enter')} cada acción lleva su tecla.`,
    `${k('X')} <b>mirar lejos</b>: lo mismo, pero el mapa sigue al cursor para recorrerlo. ${k('E')} <b>leer la zona</b>: te cuenta qué hay alrededor (lo que ves, lo oculto que descubres con Percepción, lo que oyes fuera de la vista) y, con Supervivencia, qué fauna y carnada hay.`,
    `${k('Enter')} sobre una casilla: <b>todo lo que puedes hacer ahí</b> (recoger, talar, construir, abrir, comerciar, atacar, trepar, ir hasta ahí…). Si está lejos, tu personaje camina solo y lo hace al llegar.`,
    'Moverte con una tecla o hacer otra cosa cancela el viaje. El destino parpadea en amarillo.',
    `<b>Shift + dirección</b> en mirar elige un <b>área</b>; ${k('Enter')} encadena una tarea en cada casilla (talar, arar, sembrar, regar, cosechar, construir, recoger…). Se corta como el viaje o al primer aviso.`,
    `${k('O')} <b>autoexplorar</b>: caminas solo hacia lo que no has visto hasta que aparece un peligro, algo interesante (objetos, gente, la ciudad, una ermita, lo construido, una veta), empeora tu estado (hambre, sed, cansancio, enfermedad, poca vida) o das 200 pasos. ${k('O')} de nuevo o moverte lo detiene. Cansa un poco.`,
  ])],
  ['Tu personaje', () => li([
    `${k('@')} hoja: características, habilidades, dotes. No hay clases: <b>las habilidades suben usándolas</b> y tu título sale de lo que más haces. Con el cursor sobre una habilidad o una dote, <b>Enter</b> explica qué hace y qué te falta.`,
    'Hay un tope total de rangos: al llegar no aprendes nada más (no se olvida ni se desaprende). En la hoja, L bloquea el aprendizaje de una habilidad para guardar el tope para otras.',
    'Fabricar: cada receta tiene un grado (novato, aprendiz, experto, maestro) y su dificultad; lo de un grado superior al tuyo es casi imposible y fallar pierde el material. Lo sencillo es de cobre (novato), el hierro de aprendiz y el acero de experto.',
    'Entrenamiento (M en la hoja): automático sube todo lo que haces; manual, solo las habilidades que habilitas con T.',
    'En los niveles 4, 8, 12, 16 y 20 ganas un punto de característica (+ en la hoja).',
  ])],
  ['Combate', () => li([
    'Ropa (W): va debajo de la armadura y no tiene penalizador; la de abrigo protege del frío (+5) y la de explorador suma +2 a Supervivencia. La armadura resta su penalizador a Trepar, Esconderse, Juego de manos y Nadar (doble).',
    'Armaduras y escudos por grado: los ligeros los usa cualquiera; la armadura media y el escudo pesado restan su penalizador al ataque hasta el rango 5 de Armadura o Escudo, y la pesada y el escudo torre hasta el 10.',
    'Armas por grado: las sencillas las usa cualquiera; las marciales dan −4 al ataque hasta el rango 5 de su habilidad y las exóticas hasta el 10. Las sencillas de metal son de cobre (−1); de hierro y de acero son mejores.',
    `${k('!')} modo combate: chocar ataca. Mirar → Enter → <b>atacar</b> lo persigue hasta que cae (con arco empuñado, dispara).`,
    `${k('a')} <b>ataque automático</b>: a tu objetivo (el último que atacaste o elegiste con mirar + Tab; parpadea en rojo) o, si no hay, al hostil más cercano. Lo persigue hasta que cae.`,
    `${k('p')} <b>autodisparo</b>: igual, con lo del carcaj (munición con su arma empuñada, jabalinas o piedras). ${k('Q')} elige qué va en el carcaj; se llena solo con lo primero que recoges.`,
    `${k('f')} disparar · ${k('F')} arrojar · ${k('s')} sigilo (atacar oculto: ataque furtivo) · ${k('r')} robar · ${k('R')} correr (cansa y gasta el aliento) · ${k('V')} sprint (dote de Correr 15, una vez por día).`,
    'A 0 PG caes al suelo y te desangras; a −10 mueres y quedas como <b>fantasma</b>: tu <b>cadáver</b> queda con todo lo que llevabas (cualquiera puede registrarlo; se pudre a los 3 días de juego y lo demás sigue en el suelo).',
    `Fantasma: atraviesas todo y no tocas nada. Ve a un <b>altar</b> (É), en el templo de la ciudad o en una ermita: mirar ${k('x')} → Enter → <b>volver a la vida</b> (desnudo, con −2 a Fue, Des y Con por unos días, la mitad de los PG y fatigado). Ves el mundo en tonos fríos y los altares brillan; ${k('E')} te hace <b>sentir hacia dónde</b> queda el más cercano (Percepción: si falla, vuelve a intentarlo).`,
  ])],
  ['Oficios y fabricar', () => li([
    `${k('c')} trabajar la casilla de al lado: talar (hacha), picar (pico), segar o despiezar (cuchillo), desmontar lo tuyo (martillo).`,
    `${k('C')} fabricar y ${k('B')} construir, por pestañas; usan lo que llevas y lo de los montones y cofres a la vista. ${k('-')}/${k('_')} repiten lo último.`,
    `Desmontar tu cofre, armario o estante (martillo, ${k('c')}) te lo da <b>con todo lo de adentro y su cerradura</b>; pesa lo suyo más el contenido (llévalo en un carro). Desde su ficha, ${k('P')} lo vuelve a colocar lleno. El pozo da agua dulce y riega.`,
    'Las estaciones (fragua, horno, mesa de carpintero, tina…) hacen falta al lado. Trabajar lleva un rato y moverte lo corta.',
    `${k('e')} inspeccionar una casilla (carnada; lo oculto ahí y alrededor, más fácil que con ${k('E')}) · ${k('E')} leer la zona · pescar: empuña la caña (${k('w')}) y ${k('f')}, o mirar el agua → Enter.`,
  ])],
  ['Cerraduras y llaves', () => li([
    `Los cofres y las puertas se colocan sin cerradura. Mirar → ${k('Enter')}: <b>ponerle una cerradura</b> (la mejor que lleves); la <b>llave</b> es del dueño: en lo de otro, solo con el dueño cerca (el cerrajero trabaja para él). Cerrados, solo los abre quien lleva su llave (${k('o')} o chocando).`,
    'Cerrajería: el <b>torno de cerrajero</b> (B → Fuego y estaciones) hace cerraduras simple, media, buena y excelente (C → pestaña Cerrajería) y <b>duplica llaves</b> (ficha de la llave → D) para compartirlas. Sin llave, una <b>ganzúa</b> la fuerza (mirar → Enter, o su ficha → u): Juego de manos contra la dificultad de la cerradura; cada fallo gasta un uso. En la ciudad, forzar lo ajeno es robo.',
    'La ciudad con llave: los cofres de los vendedores (cerradura buena), el del alguacil, el depósito y las celdas (excelente). Robarle (r) a alguien de la ciudad es quitarle lo que lleva encima: sus llaves. Ocupado hablando o comerciando, casi no se da cuenta.',
    'Grados de una habilidad: novato 0–4, aprendiz 5–9, experto 10–14, maestro 15–20. Nada pide un grado, pero por debajo del suyo es casi imposible; fallar gasta el material.',
    `Con la llave, mirar → ${k('Enter')}: <b>cambiar la cerradura</b> (código nuevo: las llaves viejas ya no abren). Al desmontarlo la cerradura vuelve.`,
  ])],
  ['Vehículos', () => li([
    `Carretilla (Carpintero novato, en la mesa de carpintero): sale a tu lado. ${k('G')} la agarra y ${k('G')} otra vez la suelta; mientras la agarras se mueve contigo (adelante la empujas, atrás tiras de ella, de costado la corres).`,
    `${k('o')} abre su carga (hasta 250 lb). Empujarla pesa la décima parte de lo que lleva: <b>cansa mucho menos que cargarlo</b>. No entra al agua ni a los árboles; si algo la tapa, se acomoda detrás de ti (de frente contra un muro, no avanzas).`,
    'Cualquiera puede usar una carretilla ajena; sacar de la carga de otro en la ciudad es robo.',
    `Carro (rueda del herrero, arnés del curtidor, Carpintero aprendiz): lleva 800 lb y lo tira tu mascota Grande. Engánchala desde mirar → ${k('Enter')} o ${k('m')} → ${k('Enter')} (Trato con animales). El animal se cansa por ti; el carro va detrás.`,
    `${k('G')} también <b>arrastra</b> (pesa la quinta parte): tu mascota (del cabestro: no pesa), un montón o cadáver, un mueble o estación, o alguien indefenso (moribundo o enredado). Mirar algo firme → ${k('Enter')}: <b>atar ahí</b> a tu mascota.`,
    `Carreta (Carpintero experto, dos casillas, 1600 lb): engánchale el animal junto al pescante y súbete (Enter, Montar). Tus direcciones guían al animal; ${k('R')} galopa; ${k('G')} te baja.`,
  ])],
  ['Embarcaciones', () => li([
    `Canoa (Carpintero aprendiz, se arma donde estés, mejor en la orilla): dos casillas, 300 lb de carga. En tierra se empuja con ${k('G')} hasta el agua (o de vuelta a la playa).`,
    `Mirar → ${k('Enter')}: <b>subir a bordo</b>. En la proa remas (hace falta un <b>remo empuñado</b>, ${k('w')}; lo hace el carpintero); atrás vas de pasajero. ${k('G')} te baja (a tierra si hay; si no, al agua).`,
    `Remar: tus direcciones mueven la proa y el resto la sigue; ${k('R')} rema a toda fuerza. Contra la corriente de un río, <b>Fuerza</b>; con oleaje (el mar, y peor si llueve), <b>Marinero</b>: fallar mucho <b>vuelca</b> la canoa (todos al agua; la carga queda en ella).`,
    `${k('o')} abre su carga, también desde a bordo (tu casilla).`,
    'Bote de remos (Carpintero experto, fresno): cuatro casillas, cuatro a bordo, 1000 lb. Rema el de la proa; para girar necesita espacio.',
    'Pasajeros con remo empuñado <b>ayudan a remar</b> (según su Fuerza y su Marinero): más rápido y más fuerza contra la corriente. Todos a bordo aprenden Marinero con el oleaje.',
  ])],
  ['Objetos y monedas', () => li([
    `${k('i')} inventario: cada objeto tiene su ficha con <b>todas sus acciones</b> (equipar, comer, arrojar, soltar, guardar…).`,
    `${k('g')} recoger · ${k('d')} soltar · ${k('w')} empuñar · ${k('W')} ponerse · ${k('o')} abrir un cofre o una puerta.`,
    'Monedas: 1 po = 10 pp = 100 pc. Se acuñan de barras en la fragua y se funden en el horno. Todo objeto tiene un valor (coste en su ficha).',
    'Cuidado con la carga: más peso, más lento y más cansancio.',
  ])],
  ['Comer, beber, descansar y cansarse', () => li([
    '<b>Hambre y sed</b> (0–100, en la hoja @): suben solas (unas 2 comidas y 4 tragos por día de juego). Con hambre o sed (50) no te curas y te cansas el doble; famélico o deshidratado (80) pierdes Constitución, y con 0 mueres.',
    'Come desde el inventario (i → la comida → e). Bebe en un río, un lago, un arroyo o una fuente (x → Enter → beber, también lejos: vas solo) y llena ahí tus odres (2 tragos) y baldes (12) para viajar: se bebe de a un trago. El mar no se bebe.',
    '<b>Lo básico en cada bioma</b> (c): fibra de arbustos τ, cactus o juncos (con la daga); piedras sueltas ∙, ramas ⌠ y huesos ┼ se recogen a mano, y la madera a la deriva ≡ aparece en las orillas. El glaciar casi no da nada.',
    `${k('z')} descansar, en cualquier lado: sin hambre ni sed te curas mucho más rápido (comes y bebes solo lo que lleves).`,
    '<b>Comodidad</b> (panel): suma estar a la luz del fuego (+1), sentado en una silla (+1, +1 más junto al fuego), acostado con z en un saco (+2) o una cama (+3) y dentro de una casa o una cueva cerrada (+1; la taberna tiene el hogar en el centro, con sillas alrededor). Cada punto acelera recuperarte y curarte, también quieto sin z: arma el campamento alrededor de la fogata.',
    'Toda acción cansa. Fatigado (50) pierdes Fue y Des; exhausto (90) vas a media velocidad y no trabajas. Descansar o quedarte quieto lo baja.',
    'La carne y el pescado se pudren. Lo crudo puede enfermarte (fiebre): ásalo en una fogata (C).',
    '<b>Cocina</b> (habilidad): asa, muele trigo en un molino de piedra (B, Mampostero) y hornea pan con harina y un trago de agua junto al fuego: dura mucho.',
    '<b>Barril y Cervecería</b>: el barril guarda 160 tragos de un líquido (mirar → Enter: echar, llenar). Con agua, cualquiera prepara cerveza (cebada, novato), hidromiel (miel de los panales silvestres, c; aprendiz), cerveza fuerte (el doble de cebada, experto) o aguardiente (trigo, maestro) y fermenta 2 días. Cada trago pide Fortaleza: ebrio (−2 Des, Sab, Int; +2 Voluntad) y mareado (no corres, −2 al ataque). El tabernero vacía en sus dos barriles (cerveza, hidromiel) lo que le vendes y lo sirve por trago: en la barra o llenándote el odre (mirarlo → Enter); sacar de sus barriles es robo.',
    '<b>Clima</b>: cambia cada cuarto de día de juego (media hora) por región ([LLUEVE], [NIEVA]; X lo dice). La lluvia riega lo sembrado y apaga las fogatas que nadie cuida; la nieve hiela cultivos. Con frío lejos del fuego te cansas y en el desierto tienes más sed, salvo que aguantes (Fortaleza; Supervivencia 5 ayuda).',
    '<b>Día y noche</b>: un día de juego dura 2 horas (una hora, 5 minutos); la hora está en el panel. De noche (21 a 5) el mapa se oscurece y solo alumbran las fogatas, los hogares y las fraguas; de día lo alto da sombra (al oeste de mañana, al este de tarde). A oscuras solo ves a alguien si lo alumbra una luz o está cerca (más con Percepción); a ti igual: [A OSCURAS] es más fácil esconderse y robar. La guardia patrulla de noche con antorcha.',
    '<b>Luces</b>: antorcha (Supervivencia, 1 tronco; 4 casillas, 4 h) y lámparas de cobre o hierro (fragua; 5 y 7 casillas). Se empuñan en la mano del escudo (W) y se encienden con un pedernal desde su ficha (e; apagar igual): encendidas gastan combustible. Las lámparas se cargan desde su ficha (L) con carbón (4 h) o madera (2 h). Se colocan en un muro o en el suelo (ficha P, o mirar → Enter), y ahí se encienden, apagan, cargan y descuelgan con mirar → Enter. La ciudad tiene faroles.',
    '<b>Agricultura</b>: ara un surco con una azada (B → Campo), siembra (S en la ficha de las semillas o mirar → Enter), riega con 2 tragos de agua de un odre o balde (o siembra a 2 casillas del agua dulce) y cosecha maduro. Sembrar y regar con sed piden Agricultura: si salen, suman cuidado (+1 a la cosecha). Todo crece en cualquier bioma, pero fuera del suyo crece a la mitad y cuesta más; sin agua no crece y se seca. Las semillas salen de las plantas silvestres de cada tierra (c con cuchillo) y las hierbas, de las flores. Las aves buscan semillas de lejos: el espantapájaros (B → Campo) y la fogata encendida las espantan (su tirada contra la Voluntad y el tamaño del animal).',
    '<b>Enfermo</b>: el sacerdote del templo te cura por 150 po (mirar → Enter). Gratis: hierbas medicinales (inspeccionando hierba, pasto, flores o musgo) → remedio junto al fuego (C) → aplícalo (i → u); con Supervivencia, cuenta como una salvación superada.',
  ])],
  ['Mascotas', () => li([
    'Se domestican dándoles de comer poco a poco (mirar → Enter → darle de comer). La comida tirada cerca los atrae.',
    'Leer la zona (E) también lee huellas de lo que no ves (más lejos y más largas con más Supervivencia): sus pisadas se dibujan en el suelo en amarillo, más vivo cuanto más frescas; mirarlas (x) dice de quién son y hacia dónde iban.',
    'Cada animal tiene un grado de doma: los difíciles pierden lealtad más rápido con hambre. Bien cuidada unos días (3 a 10 según el grado), una mascota queda domesticada y ya no vuelve a ser salvaje.',
    `${k('m')} tus mascotas: órdenes (seguir, quedarse, atacar, atar…), trucos que se entrenan, montar con silla y alforjas; N les pone nombre.`,
    'Con hambre o cansadas dejan las órdenes: dales de comer. Un comedero en el corral las alimenta solas.',
  ])],
  ['Guaridas de monstruos', () => li([
    'Lejos de la ciudad viven <b>bandas de monstruos</b> en guaridas (cuanto más lejos, más peligrosas). Por ahora: el <b>campamento kobold</b> (sacos de dormir =, fogón &amp;, cofre del jefe; cerca de la ciudad, con empalizada, pasillo o doble cerco; lejos, abierto), el <b>campamento goblin</b> (goblins g, arqueros y, en la entrada, dos lobos o un huargo W; despiertos de día) y la <b>mina kobold</b>, una cueva en el borde de la roca.',
    'Dentro de una <b>cueva</b> es noche cerrada a toda hora: lleva luz. Los <b>mineros</b> pican las vetas (%) y se oyen sus golpes de pico; las vetas de la mina vuelven a crecer cada día.',
    'Si alguien despierto te ve o lo golpeas, <b>da la alarma</b> y van todos por ti. Los kobolds <b>duermen de día</b> (z); cada 6 horas los centinelas dejan la entrada por el <b>relevo</b> (…); a las 21 y a las 4 <b>comen</b> junto al fogón (%) y casi no miran; un centinela puede <b>dormirse</b> en su puesto.',
    'Si cae el <b>jefe</b>, muchos huyen. Cada uno suelta lo que lleva; el jefe, la <b>llave del cofre</b>. Vacía, se repuebla a los 7 días de juego.',
    'Comen de su <b>despensa</b> (el cofre del jefe); sin comida pasan hambre y <b>uno sale a cazar</b>. <b>Distráelos</b> sin que te vean: con hambre van por la <b>carne</b> tirada (también el centinela o el lobo), y kobolds y goblins no se resisten al <b>alcohol</b>: ebrios casi no miran y mareados se duermen.',
    'Si te matan, cuando ya no ven a nadie <b>juntan lo que quedó tirado</b> (lo tuyo incluido) y lo llevan a su cofre, viaje a viaje: si matas al que carga, lo suelta.',
    'Frente a la entrada hay <b>fosos ocultos</b> (se rearman cada día). Al acercarte tiras para verlos (Supervivencia o Percepción; mejor buscando con e o E): los que conoces se ven como ^ rojo. Si caes, te haces daño y quedas dentro: muévete para trepar.',
    'Un foso se <b>desarma</b> con un desarmador (mirar → Enter, Juego de manos; cada intento gasta un uso). Ganzúa + desarmador del mismo material = <b>estuche de ladrón</b> (C → Cerrajería): sirve para las dos cosas, doble de usos y +1. Tú también puedes cavarlos con una azada: oficio <b>Trampero</b> (B → Trampas).',
    'El <b>ettercap</b> y la <b>araña tejedora</b> no matan al indefenso: lo <b>envuelven en un capullo</b> (0) y se lo comen a su hora de comida (21 y 4 h; avisan una hora antes). Muévete para salir (Juego de manos o Cuerpo a cuerpo + Fue). Un compañero con <b>cuchillo o arma cortante</b> te corta el capullo o la red (mirar → Enter, un asalto).',
    'La <b>madriguera del ettercap</b> (bosque templado): los <b>capullos de seda</b> (0) se abren cortándolos con un cuchillo o un arma cortante (mirar → Enter, o c); <b>e</b> sobre uno adivina qué guarda. Golpear un <b>saco de huevos</b> (o que late) alerta a toda la madriguera; mientras quede uno, las arañas muertas vuelven a nacer, y mientras viva el ettercap la tela se rehace cada día.',
  ])],
  ['La ciudad', () => li([
    'Apareces en la ciudad de arranque: talleres con estaciones para trabajar gratis, taberna con hogar y camas, y la casa de la guardia.',
    '<b>Vendedores</b> (@ de colores): mirar → Enter → comerciar. Venden lo de su cofre al doble del precio y te compran lo de su oficio a la mitad (Tab).',
    'Los vendedores comen y duermen en la taberna (%, z; ? = esperan comida): si su puesto está vacío, búscalos ahí o espera. Los guardias también, por turnos.',
    'El cazador (@ verde) y su perro traen la carne de la taberna: si no caza, véndele carne al tabernero.',
    'El bardo (@ lila, junto al hogar de la taberna) canta rumores (♪): lo que pasó, dónde abunda la caza. Con una propina (mirar → Enter) te canta uno.',
    `La gente de la ciudad te saluda (una vez por día) y, si le hablas (${k('T')} o mirar → Enter), te da un consejo de su oficio.`,
    '<b>Trueque</b> con otro jugador: mirar → Enter → comerciar. Espacio ofrece, = iguala con monedas, Enter acepta.',
    `<b>Guardia</b>: robo y agresión a la vista = cárcel; asesinato y asedio = muerte en el acto. Si te roban o te atacan, ${k('A')} pide auxilio.`,
    'Dentro de la muralla no se construye ni se tala. Los muros de piedra se trepan (muy difícil) desde mirar.',
  ])],
  ['Lo que ves en el mapa', () => li([
    'Lo que viste y ya no ves queda en gris. Tú eres @.',
    'Parpadeos: la casilla que trabajas, el destino al que vas, un animal <span style="color:#f22">hostil</span> (rojo), uno que avisa (!), uno que huye, un buscado por la guardia (!), un preso (#), tu mascota (♥).',
    'Lo construido dañado cambia de color según el daño; lo crítico parpadea.',
  ])],
  ['Comandos de chat', () => li([
    `${k('t')} chat. Los que empiezan con / son comandos: <b>/ayuda</b> los lista.`,
    'Para todos: /ayuda, /estado (integridad de lo construido alrededor), /auxilio.',
    'En la arena de pruebas todos son administradores: /ayuda muestra también los de prueba (/give, /spawn, /ciudad, /monedas…).',
  ])],
];

export function helpView(bar) {
  const topics = TOPICS(bar);
  let cur = 0;
  const letter = (i) => String.fromCharCode(97 + i);
  return {
    barKey: '?',
    onKey(e) {
      if (e.key === 'Escape') return 'close';
      if (e.key === '?') { cur = 0; return; } // ?? = las teclas, como en DCSS
      const dir = menuDir(e);
      if (dir) { cur = (cur + dir[1] + topics.length) % topics.length; return; }
      const i = e.key.length === 1 ? topics.findIndex((t, n) => letter(n) === e.key) : -1;
      if (i >= 0) cur = i;
    },
    render() {
      const list = topics.map(([name], i) => `<div class="${i === cur ? 'cur' : ''}">${letter(i)} - ${esc(name)}</div>`).join('');
      return '<div class="menu-title">Ayuda rápida (el detalle está en el manual)</div>'
        + `<div class="split"><div class="split-list">${list}</div><div class="split-info">${topics[cur][1]()}</div></div>`
        + '<div class="menu-help">letra / ↑↓ / numpad: tema · ? : teclas · Esc: cerrar</div>';
    },
  };
}
