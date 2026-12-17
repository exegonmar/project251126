// Diálogos de la gente de la ciudad (vida de los NPC, fase 5). Datos puros: los usan greetSystem (systems.js, saludo una vez por
// día de juego a cada personaje que se le acerca) y el handler `talk` de game.js (Hablar: un consejo de su oficio).
// Lo que dicen va al log de quien lo ve y como globo sobre su cabeza en el mapa (evento `say`). `{nombre}` = el personaje.
// Agregar frases = sumarlas a la lista; un NPC nuevo = su fila (si no, usa `default`).

export const GREET = {
  default: ['¡Buenas, {nombre}!', 'Bienvenido, {nombre}.', '¿Qué se te ofrece, {nombre}?'],
  tabernero: ['Pasa, {nombre}, hay sitio junto al fuego.', '¡{nombre}! ¿Algo caliente para el camino?'],
  herrero: ['¡{nombre}! Cuidado con las chispas.', 'Buen acero el de hoy, {nombre}.'],
  carpintero: ['¡Buenas, {nombre}! Huele a pino recién cortado.', '{nombre}, ¿vienes por madera?'],
  curtidor: ['Perdona el olor, {nombre}: es la tina.', '¡{nombre}! ¿Traes pieles?'],
  buhonero: ['¡{nombre}! Tengo de todo un poco.', 'Mira, mira, {nombre}, sin compromiso.'],
  alguacil: ['{nombre}. Pórtate bien y no nos veremos mucho.', 'Lo confiscado se vende aquí, {nombre}.'],
  guardia: ['Circula, {nombre}.', 'Todo en orden, {nombre}.', 'Ojo con lo que haces, {nombre}.'],
  sacerdote: ['Que los dioses te guarden, {nombre}.', 'Paz, {nombre}. Si traes fiebre o veneno, puedo ayudarte.'],
  bardo: ['¡{nombre}! Siéntate, que la noche es joven.', 'Una moneda, {nombre}, y te canto lo último que se cuenta.'],
  cazador: ['Buena caza, {nombre}.', '{nombre}. El bosque anda movido hoy.'],
};

// Consejos del oficio (Hablar): cosas ciertas del juego, contadas por quien las sabe.
export const TIPS = {
  default: ['Si te atacan dentro de la ciudad, pide auxilio y la guardia vendrá.'],
  tabernero: [
    'Si me traes carne cruda, pescado o huevos, te los pago; yo los aso en el hogar.',
    'La carne cruda se pudre en media hora: ásala o véndemela pronto.',
    'Comer bien antes de descansar junto al fuego te cura mucho más rápido.',
    'Lo crudo da fiebre. Una fogata y una rama bastan para asar.',
  ],
  herrero: [
    'El mineral de hierro sale de las vetas de la montaña. Te lo compro.',
    'El horno funde el mineral con carbón; la fragua y el martillo hacen el resto.',
    'El acero es obra maestra: las herramientas de acero trabajan mejor.',
    'El carbón sale de la carbonera, con leña. Sin carbón no hay barras.',
  ],
  carpintero: [
    'Con un serrucho, un tronco da tablas. El roble es más duro que el pino.',
    'Las flechas llevan plumas: las aves te las dan al despiezarlas.',
    'Te compro troncos, fibra y plumas, si me sobran monedas.',
    'Puertas, cofres y camas: con tablas se construye casi todo.',
  ],
  curtidor: [
    'Las pieles se curten en la tina; sin curtir no sirven para coser.',
    'La fibra sale de cortar juncos con un cuchillo, a la orilla del agua.',
    'Una armadura acolchada son seis fibras y una correa.',
    'Te compro pieles y fibra.',
  ],
  buhonero: [
    'Te compro casi cualquier cosa, aunque no a buen precio.',
    'Una nasa en el río pesca sola mientras haces otra cosa.',
    'Un cuchillo de cazador sirve para despiezar y para pelear.',
  ],
  alguacil: [
    'Robar a la vista de la guardia es cárcel; matar, la muerte.',
    'Lo que se le confisca a un preso se le devuelve al salir. Lo del ejecutado, no.',
    'Las celdas se pueden forzar, pero entonces te buscan por fuga.',
  ],
  guardia: [
    'Dentro de la muralla no se construye ni se tala.',
    'Si te roban o te atacan, pide auxilio: si lo vemos, vamos.',
    'Afuera del foso vive lo que diga el monte: osos, lobos. No salgas sin arma.',
  ],
  sacerdote: [
    'La carne cruda trae la fiebre de la mugre: ásala siempre en el fuego.',
    'Quitar una enfermedad son 150 piezas de oro: es el precio de la plegaria.',
    'Si no tienes oro, busca hierbas medicinales en la hierba, el pasto y el musgo, y prepara un remedio junto al fuego.',
    'Con hambre o sed el cuerpo no se recupera de nada: come y bebe antes de descansar.',
  ],
  bardo: [
    'Por unas monedas te canto lo último que se cuenta en la ciudad.',
    'Me entero de todo: quién cayó, quién huyó de la celda, dónde abunda la caza.',
    'Sin público no canto: la taberna vacía no paga la cena.',
  ],
  cazador: [
    'Los ciervos huyen de lejos: acércate en sigilo o tira desde lejos.',
    'Despieza con un cuchillo: carne, piel y hueso; las aves dan plumas.',
    'Lee la zona antes de cazar: te dice qué animales abundan.',
    'Si cazas de más en un lugar, se queda sin animales por un tiempo.',
  ],
};

const pick = (list) => list[Math.floor(Math.random() * list.length)];
export const greetFor = (kind, name) => pick(GREET[kind] ?? GREET.default).replaceAll('{nombre}', name);
export const tipFor = (kind) => pick(TIPS[kind] ?? TIPS.default);

export const GREET_R = 3;  // saluda a quien se le acerca a esta distancia (y ve)
export const TALK_R = 1;   // Hablar: al lado
