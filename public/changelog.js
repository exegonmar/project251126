// Novedades de la portada (lobby.js): un anuncio por cada cambio que llega a main y que el jugador nota.
// La más nueva primero. Fecha del merge (AAAA-MM-DD), título corto y resumen en lenguaje natural, sin código.
// Actualizar en cada merge a main (regla de CLAUDE.md).
export const CHANGELOG = [
  {
    date: '2026-12-17',
    title: 'Empezar es más fácil',
    text: 'Los vendedores de la ciudad ya tienen herramientas listas desde el primer día, a precio de costo: martillo, cincel, pico, hachuela, azada, daga y maza en la herrería; serrucho y caña en la carpintería; cuchillo de cazador y pedernal en la plaza. Y para instalarte en cualquier lado no necesitas tablas ni bloques: con troncos levantas muros, suelos y una puerta improvisada, y con rocas, muros y suelos de piedra y un hogar rústico que arde el doble que una fogata. Picar la montaña ahora da rocas, que también se rompen a mano en piedras.',
  },
  {
    date: '2026-12-15',
    title: 'Trampas en su pestaña',
    text: 'La nasa, la red y la trampa de lazo ahora están juntas en la pestaña Trampas del menú de fabricar (C), igual que en el de construir (B), donde se tienden. La red de cáñamo, que solo se arroja, sigue en Armas.',
  },
  {
    date: '2026-12-15',
    title: 'Dotes en cada grado',
    text: 'Subir de grado ahora se nota: cada habilidad te da una dote al llegar a aprendiz, a experto y a maestro. Los guerreros pegan más y amplían el crítico, los arqueros aciertan mejor de cerca, los pícaros apuñalan a quien está peleando con otro y pueden elegir qué robar, los corredores esprintan (V), los nadadores aguantan más el aire, los jinetes protegen a su montura y cargan, y los marineros ya no vuelcan. Cada oficio tiene sus tres dotes con nombre propio: al fallar pierdes menos material, trabajas más rápido y sacas un producto más. En la hoja (@), pulsa Enter sobre una habilidad o una dote para ver qué hace y qué te falta; Disparo rápido y Lanzamiento rápido se pueden apagar con D. Ojo: disparar mientras te mueves montado, en una carreta o en un bote da −4, y trepar ahora cansa.',
  },
  {
    date: '2026-12-15',
    title: 'De novato a maestro',
    text: 'Todas las habilidades tienen ahora cuatro grados: novato, aprendiz, experto y maestro. Nada te prohíbe intentar algo difícil, pero por debajo de su grado casi nunca sale y fallar gasta el material. Los oficios tienen algo propio en cada grado: armas y armaduras de cobre, hierro, acero, mithral y adamantina; maderas de pino a madera oscura; piedra, granito y mármol; pieles gruesas, de depredador y de oso; quesos, banquetes, aguardiente, lino, cáñamo y azafrán. Cazador, Pesca y Buscar se juntaron en Supervivencia, que ahora lee las huellas en el suelo, saca más del campo y arma trampas que atrapan de verdad; las mascotas difíciles cuestan más de cuidar pero, bien atendidas, quedan domesticadas para siempre. Llegan muebles de roble y fresno, armarios, el pozo, la ropa (de abrigo, de explorador…) que va debajo de la armadura, la mochila y el carcaj, y los cofres se desmontan con todo lo de adentro para llevarlos en un carro. Robar depende de lo que tocas: unas monedas salen fácil, un arma o una joya no. Y tu título muestra tu grado.',
  },
  {
    date: '2026-12-14',
    title: 'El nivel sale de varias habilidades',
    text: 'Ya no llegas a nivel 20 subiendo una sola habilidad: tu experiencia se junta en una bolsa y cada habilidad aporta como mucho hasta su rango 20, así que el nivel máximo pide unas cuatro habilidades al máximo (con una sola llegas a nivel 10). Además, en la hoja (@) puedes elegir cómo entrenas: en automático sube todo lo que haces, y en manual (M) solo las habilidades que habilitas con T. Junto con el bloqueo (L), así armas el personaje que quieres. Y la hoja ya no corta las líneas largas.',
  },
  {
    date: '2026-12-14',
    title: 'La guardia te cuida',
    text: 'Los guardias ya no miran para otro lado cuando un monstruo anda suelto: en la ciudad y sus alrededores van por los kobolds y por cualquier animal salvaje que esté atacando a alguien, sea una persona, la gente de la ciudad o una mascota, aunque lo hayas provocado tú. Eso va antes que perseguir a un buscado. Y tus mascotas que guardan un sitio ahora también lo defienden de los monstruos y de los animales que ataquen cerca, sin gruñir primero.',
  },
  {
    date: '2026-12-14',
    title: 'El plano etéreo',
    text: 'Morir ya no se ve igual: como fantasma el mundo se tiñe de azules, cianes y verdes azulados, sin ningún tono cálido, y queda en penumbra a toda hora. En ese plano los altares brillan como un farol. Y si no sabes adónde ir, pulsa E: sientes hacia dónde queda el altar más cercano, el del templo o el de una ermita. Depende de tu Percepción: a veces solo notas un tirón difuso y hay que volver a intentarlo, y si te sale muy bien también sabes cuán lejos está.',
  },
  {
    date: '2026-12-14',
    title: 'La ciudad tiene testigos',
    text: 'La gente de la ciudad ahora está atenta: si te ven robar o forzar una cerradura, aunque no sean la víctima, gritan y llaman a la guardia. Al robar, todos los que te tienen a la vista pueden notarlo, no solo a quien le robas, y si alguien te pesca te enteras. Además, al cumplir tu condena la reja de la celda queda abierta hasta que salgas: ya no te quedas encerrado si te demoras. Por dentro ordenamos buena parte del servidor para que sea más fácil seguir sumando cosas.',
  },
  {
    date: '2026-12-12',
    title: 'Cerraduras, llaves y ganzúas',
    text: 'Llega la Cerrajería. En el torno de cerrajero se hacen cerraduras simples, medias, buenas y excelentes para tus cofres y puertas, y llaves numeradas que puedes duplicar para compartir la casa. Sin la llave queda la ganzúa: de madera o de hueso se improvisan con un cuchillo, y las de hierro y acero son mejores y duran más. Con Juego de manos fuerzas la cerradura, y la puerta o el cofre quedan destrancados hasta que el dueño los vuelva a trancar con su llave. En sigilo y de noche es más fácil que nadie lo note. Las habilidades ahora tienen grados (novato, aprendiz, experto y maestro): nada te impide intentar algo difícil, pero por debajo de tu grado casi nunca sale, y fallar gasta el material. La ciudad también cierra con llave: los cofres de los vendedores, el del alguacil, el depósito y las celdas, que ahora tienen puerta de reja. Cada uno lleva su llave encima y se la puedes robar, mejor si un compañero lo entretiene hablando o comerciando, aunque al día siguiente cambian la cerradura. Si te encierran, solo te fugas con la llave o con una ganzúa que alguien te pase. El buhonero guarda ahora su mercancía en una bolsa de cuero.',
  },
  {
    date: '2026-12-11',
    title: 'Nadar y trepar, a tu elección',
    text: 'Ya no te metes al agua ni subes a un árbol por un descuido: nadar y trepar árboles vienen desactivados. Con la tecla " los activas cuando quieras cruzar un río o subirte a un árbol, y los vuelves a apagar al terminar. Si ya estás en el agua, siempre puedes salir.',
  },
  {
    date: '2026-12-10',
    title: 'Biomas más variados',
    text: 'Los biomas ya no son parejos: dentro de cada uno aparecen rincones distintos, como sotos de robles en la pradera, oasis en el desierto, bosquecillos en la sabana y la tundra, islas de árboles en el pantano y claros en los bosques. Y en cualquier tierra se levantan cerros y peñascos de roca con vetas de mineral para picar. Así el leñador, el minero, el herrero y el carpintero tienen material cerca desde el primer día.',
  },
  {
    date: '2026-12-10',
    title: 'Descansar con comodidad',
    text: 'Ahora puedes descansar (z) en cualquier lado, pero no todos los lugares rinden igual. Estar a la luz de una fogata, sentado en una silla (mejor si es junto al fuego), acostado en un saco de dormir o en una cama, o entre las paredes de una casa suma comodidad, y cada punto te hace recuperar el aliento y curarte más rápido. La comodidad ayuda incluso sin apretar z, con solo quedarte quieto junto al fuego. Arma tu campamento con la fogata en el medio y los sacos y las sillas a su luz; dentro de una casa o una cueva cerrada descansas todavía mejor. La taberna de la ciudad se reacomodó: el hogar está ahora en el centro, con las mesas y las sillas alrededor. En el panel ves cuánta comodidad tienes y de dónde sale.',
  },
  {
    date: '2026-12-10',
    title: 'El pedernal no se gasta',
    text: 'El pedernal ahora es una herramienta para hacer fuego: basta con llevarlo encima (o tenerlo cerca) y ya no se pierde al usarlo. La fogata pide 3 troncos y 1 fibra, que hace de yesca. Las flechas de piedra se tallan con una piedra común en vez de un pedernal.',
  },
  {
    date: '2026-12-10',
    title: 'Pequeñas mejoras de juego',
    text: 'El área que marcas al mirar (x y luego Shift + dirección) ahora se ve con los colores invertidos. Al mirar (x), pulsar x otra vez te lleva caminando hasta el cursor. Las ramas caídas, las piedras sueltas y las plumas se recogen sin tirada y van directo a tu inventario. Y la red ya no se queda atrás: si arrastras a alguien enredado, la red va con él y cae a sus pies cuando se suelta. Además, las redes y los lazos se apilan en el inventario y se pueden poner en el carcaj (Q) para arrojarlos con p, como las jabalinas y las piedras. Para soltar a quien tienes enlazado, ahora basta con la tecla D. Y al mirar, la tecla / cambia la lista entre todo, seres, lo que hay en el suelo, recursos (árboles, vetas, ramas, plumas…) y vehículos. Además, mientras miras, las teclas de acción (g recoger, c trabajar, o abrir, G agarrar, e inspeccionar, T hablar…) hacen esa acción donde está el cursor, sin abrir el menú, y en el menú de Enter cada acción usa su misma tecla.',
  },
  {
    date: '2026-12-09',
    title: 'Tareas en un área',
    text: 'Ya no hace falta ir árbol por árbol. Al mirar (x), mantén Shift y muévete para marcar un rectángulo; con Enter eliges qué hacer en todo él: talar, picar, arar, sembrar, regar, cosechar, construir una fila de muros, recoger lo que hay en el suelo y más. Tu personaje va de casilla en casilla hasta terminar, y se detiene si te mueves, te atacan, te agotas o le falta algo (la herramienta, las semillas, el agua).',
  },
  {
    date: '2026-12-09',
    title: 'Granja silvestre',
    text: 'Ya no hace falta la ciudad para cultivar. En cada tierra crecen sueltos trigo, cebada, alfalfa, nabo y arroz silvestres: córtalos con el cuchillo y te dan semillas; las flores te dan hierbas medicinales. Todo se puede sembrar en cualquier lugar, aunque fuera de su tierra crece más lento y cuesta más. Sembrar y regar a tiempo ahora piden Agricultura y, si lo haces bien, la cosecha rinde más. El molino también muele cebada, arroz y alfalfa, y hay un plato nuevo: el guiso, que llena como ninguno (el tabernero también lo cocina). Ojo con los animales: se comen lo que dejes tirado, y las aves buscan las semillas desde lejos. Para alejarlos construye un espantapájaros; una fogata encendida espanta todavía más, también a los lobos. Además, ya puedes trepar cercas y tranqueras, y el hambre aprieta tanto como la sed.',
  },
  {
    date: '2026-12-09',
    title: 'Caminar más ágil',
    text: 'Moverse responde al instante: cada paso sale en cuanto aprietas la tecla, sin esa pequeña espera que lo hacía sentir pesado, y al mantenerla apretada el andar es más fluido y va a la velocidad justa de tu personaje. Además, en el panel de tu personaje ahora ves tu ping: lo que tarda tu conexión en ir y volver del servidor (en amarillo si es alto).',
  },
  {
    date: '2026-12-08',
    title: 'Remar entre todos',
    text: 'Los pasajeros que llevan un remo en las manos ahora ayudan a remar: el bote va más rápido y le gana mejor a la corriente, y cuanto más fuerte y más marinero es cada uno, más ayuda (también se cansan). Además, cuando hay oleaje todos a bordo aprenden algo de Marinero mirando cómo se maneja.',
  },
  {
    date: '2026-12-08',
    title: 'A remar',
    text: 'Ya puedes salir al agua. El carpintero arma una canoa para dos o un bote de remos para cuatro en la misma orilla; empújalos al agua con G, súbete y rema desde la proa con un remo en las manos (el carpintero de la ciudad los vende). Los demás van de pasajeros y llevan carga. Contra la corriente de un río hace falta fuerza, y en el mar manda la nueva habilidad Marinero: con oleaje o mal tiempo, un novato puede volcar y terminar nadando. Y si sales del juego a bordo, en el pescante de la carreta o montado, al volver sigues ahí.',
  },
  {
    date: '2026-12-08',
    title: 'Una ciudad junto al mar',
    text: 'Llegas en barco: los personajes nuevos desembarcan en el puerto de la ciudad, que ahora está en la costa, cerca de la desembocadura de un río. Tiene dos entradas: la puerta del mar, que baja al puerto, y el portón principal, hacia tierra adentro. En el puerto hay un malecón de piedra con faroles y bancos, la casa del puerto, puestos de pescado y un embarcadero de madera entre dos escolleras, que recorre su propio guardia. Se ve en los mundos nuevos.',
  },
  {
    date: '2026-12-08',
    title: 'Ojos y oídos atentos',
    text: 'Con X miras lejos: el mapa sigue a tu cursor para recorrer lo que ves y recuerdas. Leer la zona pasa a la E y ahora te cuenta en palabras quién anda cerca y hacia dónde; con tu Percepción puedes descubrir animales y jugadores ocultos y oír lo que no ves. Inspeccionar (e) busca escondidos en la casilla y alrededor, con ventaja. Y aunque no veas a quien se mueve en sigilo cerca tuyo, quizá lo oigas.',
  },
  {
    date: '2026-12-08',
    title: 'Piedras en el carcaj',
    text: 'Ahora puedes poner piedras en el carcaj (Q) y arrojarlas con el autodisparo (p) o con f, como las jabalinas. No pegan tan fuerte como un arma de verdad, pero cualquiera puede juntar un puñado y defenderse.',
  },
  {
    date: '2026-12-08',
    title: 'Lo básico en cualquier bioma',
    text: 'Ya no hace falta volver al bosque para sobrevivir: cada bioma tiene su fibra, su piedra y su madera. Con la daga cortas arbustos y cactus para sacar fibra, y a mano recoges piedras, ramas, huesos y la madera que el agua deja en las orillas de mares, lagos y ríos. Cada bioma tiene lo suyo: el desierto da fibra de cactus y huesos, la pradera arbustos, el pantano ramas y juncos, y el glaciar casi nada. Todo vuelve a aparecer con los días. Se ve en los mundos nuevos.',
  },
  {
    date: '2026-12-08',
    title: 'Kit de viaje para todos',
    text: 'Todo personaje nuevo empieza con un odre vacío para llenarlo de agua, un saco de dormir de cuero y una daga, sea cual sea su comienzo. El saco de dormir se tiende en el suelo y a su lado se descansa como junto a una cama: ya puedes recuperarte lejos de la ciudad sin fogata (ojo, cualquiera puede levantarlo). El curtidor cose y vende sacos de dormir y odres.',
  },
  {
    date: '2026-12-08',
    title: 'Ataque automático y carcaj',
    text: 'Pulsa a para atacar a tu objetivo (el último que atacaste o elegiste mirando) o, si no tienes, al enemigo más cercano: tu personaje lo persigue hasta que cae. Con p disparas o arrojas lo que llevas en el carcaj (Q para elegir flechas, virotes o jabalinas, que ahora se apilan). Mirando con x, a y p atacan al instante a quien señalas. Cambian algunas teclas: pedir auxilio es A, salir del juego es S y para pescar empuñas la caña y usas f.',
  },
  {
    date: '2026-12-07',
    title: 'Día y noche',
    text: 'El mundo ahora tiene reloj: un día dura dos horas, con amanecer, atardecer y noches oscuras de verdad. De noche solo ves lo que está iluminado o muy cerca, y lo mismo les pasa a los demás: es buen momento para esconderse o robar. Lleva una antorcha o una lámpara en la mano (se encienden con pedernal y gastan combustible), cuelga luces en muros y suelo, y busca los faroles de la ciudad. La nueva habilidad Percepción reemplaza a Avistar y Escuchar, y el buhonero vende antorchas.',
  },
  {
    date: '2026-12-07',
    title: 'Panel del personaje',
    text: 'A la derecha del mapa tienes siempre a la vista tu nombre, nivel, vida, dónde estás y todo lo que te pasa: lo que estás haciendo (correr, trabajar, ir a algún lado) y tu estado (hambre, cansancio, clima…). Se fue la barra de abajo y el mapa gana espacio.',
  },
  {
    date: '2026-12-04',
    title: 'Autoexplorar',
    text: 'Pulsa O y tu personaje sale solo a descubrir lo que no conoces. Se detiene si aparece un peligro, algo interesante (gente, objetos, una ermita, vetas), si empiezas a tener hambre, sed o cansancio, o tras 200 pasos. O otra vez, o moverte, lo para.',
  },
  {
    date: '2026-12-04',
    title: 'Vehículos',
    text: 'Construye una carretilla para mover carga sin reventarte la espalda, un carro que tira tu animal grande o una carreta que conduces desde el pescante. Con G también puedes arrastrar muebles, montones, cadáveres o a alguien que no puede defenderse, y atar a tu mascota donde quieras.',
  },
  {
    date: '2026-12-04',
    title: 'Supervivencia y agricultura',
    text: 'Ahora hay que comer y beber: llena tus odres en el agua dulce y no salgas sin provisiones. Llegan las enfermedades (y las hierbas, los remedios y el sacerdote para curarlas), la agricultura (arar, sembrar, regar y cosechar según la región), el clima con lluvia, nieve, calor y frío, la cocina, el pan y la cerveza, y los barriles de la taberna. Cuidado con los animales sueltos: se comen lo sembrado.',
  },
  {
    date: '2026-12-04',
    title: 'Muerte y resurrección',
    text: 'Al morir dejas un cadáver con tus cosas y te vuelves un fantasma que atraviesa todo. Busca el altar del templo de la ciudad o una de las ermitas repartidas por el mundo y reza para volver a la vida, algo débil al principio. Date prisa: a los tres días el cadáver se pudre y tus cosas quedan tiradas para cualquiera.',
  },
  {
    date: '2026-12-03',
    title: 'Los habitantes de la ciudad cobran vida',
    text: 'Vendedores y guardias tienen nombre, comen y duermen en la taberna y cobran un sueldo. Los artesanos fabrican lo que venden con materia prima que te compran a ti. Hay un cazador con su perro, el bardo canta los rumores del mundo (y acepta propinas) y puedes hablar con todos con T.',
  },
  {
    date: '2026-12-03',
    title: 'Servidor más seguro',
    text: 'Respaldos automáticos del mundo y protecciones contra quien intente adivinar contraseñas a la fuerza.',
  },
  {
    date: '2026-12-02',
    title: 'Robar ahora es Juego de manos',
    text: 'La habilidad de robar pasa a llamarse Juego de manos, como en D&D 3.5. No pierdes nada de lo entrenado y la tecla sigue siendo la misma.',
  },
  {
    date: '2026-12-02',
    title: 'Moderación de cuentas',
    text: 'Los moderadores pueden suspender cuentas por un tiempo y averiguar de quién es cada personaje, para mantener el mundo tranquilo.',
  },
  {
    date: '2026-12-02',
    title: 'Ayuda rápida',
    text: 'Pulsa ? en cualquier momento para ver las teclas y un resumen de cada tema: combate, oficios, mascotas, la ciudad y más.',
  },
  {
    date: '2026-12-02',
    title: 'La ciudad',
    text: 'Una ciudad amurallada te recibe al entrar al mundo: talleres, plaza, taberna y guardia. Llegan las monedas de cobre, plata y oro, los vendedores que compran y venden, el trueque entre jugadores y la justicia: si te ven delinquir, la guardia te persigue y te mete en la celda.',
  },
  {
    date: '2026-12-02',
    title: 'Ir y hacer',
    text: 'Mira cualquier casilla (x) y pulsa Enter: elige qué hacer ahí y tu personaje camina solo hasta el lugar y lo hace. También sirve para perseguir y atacar hasta que el enemigo cae.',
  },
  {
    date: '2026-12-02',
    title: 'Estructuras',
    text: 'Lo construido tiene resistencia según su material: se puede demoler golpe a golpe (haciendo ruido) y reparar con la mitad del material. Para defenderte, el herrero ya hace puertas reforzadas, de hierro y rejas.',
  },
  {
    date: '2026-12-01',
    title: 'Mascotas',
    text: 'Gánate la confianza de un animal dándole de comer y hazlo tuyo. Enséñale trucos (traer, rastrear, guardar), átalo, arréalo, ensíllalo y móntalo. Construye corrales y comederos, cría animales y aprovecha su leche, lana, huevos y plumas.',
  },
  {
    date: '2026-12-01',
    title: 'Nueva portada y varios personajes',
    text: 'La portada muestra quién está jugando y el ranking. Cada cuenta puede tener hasta cinco personajes, y solo se juega con uno a la vez.',
  },
  {
    date: '2026-12-01',
    title: 'Arcos y flechas',
    text: 'Fabrica arcos, ballestas, jabalinas y tu propia munición: la calidad del material cuenta. Llegan las aves, las plumas al despiezar y ramas y piedras sueltas por el mapa, que vuelven a aparecer con el tiempo.',
  },
  {
    date: '2026-12-01',
    title: 'Industria',
    text: 'Madera de distintos árboles, vetas de carbón, cobre, hierro, oro y gemas, curtido, carpintería, mampostería y herrería. Construye muros, puertas, muebles y cofres, y forja en acero las mejores piezas. Menús nuevos para construir (B) y fabricar (C) que usan los materiales que tienes cerca.',
  },
  {
    date: '2026-11-30',
    title: 'Pesca',
    text: 'Busca carnada, mira el agua y pesca con caña: verás al pez acercarse al anzuelo. También puedes tender nasas y redes, arrojar una red para enredar a un enemigo y jugar de reciario con tridente. Además, todo lo que haces con un objeto se puede hacer desde su ficha.',
  },
  {
    date: '2026-11-30',
    title: 'Fauna y caza',
    text: 'El mundo se llena de animales que comen, huyen, cazan y se reproducen según la región. Caza, despieza con cuchillo, asa la carne y cuídate de los venenosos. Nadar y Trepar también son para ti.',
  },
  {
    date: '2026-11-30',
    title: 'Oficios y supervivencia',
    text: 'Tala árboles, pica piedra, enciende fogatas y descansa junto al fuego. Lo que cargas pesa y todo cansa: trabajar, pelear y correr te agotan.',
  },
  {
    date: '2026-11-30',
    title: 'Progresión sin clases',
    text: 'No hay clases: eliges un arquetipo para empezar y mejoras las habilidades que usas. Tu título refleja lo que de verdad haces.',
  },
  {
    date: '2026-11-27',
    title: 'Combate a distancia, sigilo y robo',
    text: 'Dispara arcos y hondas o arroja lo que tengas a mano. Escóndete, muévete en silencio, roba a los descuidados y corre cuando haga falta.',
  },
  {
    date: '2026-11-27',
    title: 'Combate D&D 3.5',
    text: 'Combate en tiempo real con las reglas de D&D 3.5: asaltos, críticos, inventario y equipo. Si caes, puedes desangrarte; si mueres, sueltas todo.',
  },
  {
    date: '2026-11-26',
    title: 'Campo de visión',
    text: 'Solo ves lo que tu personaje alcanza a ver: los muros y los árboles tapan la vista.',
  },
  {
    date: '2026-11-25',
    title: 'Nace el mundo',
    text: 'Un mundo generado con continentes, ríos, montañas y biomas, listo para explorar.',
  },
];
