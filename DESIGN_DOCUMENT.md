# Project 251126

## 1. Concepto

**Project 251126** es un roguelike online multijugador inspirado principalmente en **Dwarf Fortress (DF)**, **Dungeon Crawl Stone Soup (DCSS)** e **Imperium AO**.

El juego se desarrolla en un mundo abierto generado para cada partida. A diferencia de los roguelikes tradicionales, el mundo funciona en **tiempo real** en lugar de turnos.

Los jugadores deberán explorar, combatir, construir, producir, comerciar, formar alianzas y competir entre sí para conseguir los grandes tesoros del mundo.

El objetivo final de cada partida es recuperar **tres poderes o tesoros principales**, inicialmente protegidos por diferentes jefes, y llevarlos hasta estructuras especiales construidas y protegidas por los propios jugadores.

El primer jugador o equipo que consiga asegurar los tres poderes **gana la partida**.

Una vez determinada la victoria, el mundo se destruye y comienza una nueva partida. Los ganadores quedan registrados en un **Salón de la Fama**, junto con estadísticas como:

- Nombre de los jugadores.
- Integrantes del equipo.
- Tiempo necesario para completar la partida.
- Puntuación obtenida.
- Forma en que se consiguió la victoria.

La intención es que cada partida sea una historia propia, generada por las acciones de los jugadores.

---

# 2. Fantasía del jugador

El jugador comienza como un aventurero relativamente insignificante en un mundo desconocido.

A partir de ahí puede decidir qué hacer con su personaje:

- convertirse en guerrero;
- aprender magia;
- especializarse en una profesión;
- explorar (autoexplorar con `O`, como DCSS: hecho);
- construir;
- producir objetos;
- comerciar;
- formar una comunidad;
- robar;
- conquistar territorios;
- colaborar con otros jugadores;
- competir contra ellos;
- o intentar conseguir por sí mismo los tres poderes que terminan la partida.

El mundo no existe únicamente para ser recorrido: **los jugadores son responsables de construir gran parte de la civilización que existe dentro de él**.

---

# 3. El mundo

Cada partida genera un mundo nuevo.

No existe una ciudad central permanente que controle el mundo. Los jugadores pueden crear sus propios asentamientos, establecimientos y estructuras a medida que progresan.

**Excepción (hecho, hoja de ruta de la ciudad):** existe una única **ciudad de arranque** amurallada en la costa templada, con un pequeño puerto (hecho: ciudad costera; el barquero queda pendiente), donde aparecen los personajes nuevos, con talleres públicos, taberna y una guardia; no gobierna el mundo ni produce: sus vendedores ofrecen lo básico con stock diario y compran lo de su oficio a mitad de precio con una bolsa finita que no se repone (no crean dinero).

El mundo está compuesto por diferentes **biomas y ecosistemas**, cada uno con características propias.

Se busca incorporar sistemas como:

- clima (hecho: hoja de ruta de supervivencia y agricultura —lluvia y nieve por región, frío y calor—);
- día y noche (hecho: hoja de ruta de día y noche —reloj, noche que oculta a quien no está iluminado, habilidad Percepción, sigilo y robo a oscuras, antorchas y lámparas en la mano o colocadas, faroles en la ciudad—);
- fauna;
- flora;
- cadenas tróficas;
- recursos naturales;
- agricultura (hecho: hoja de ruta de supervivencia y agricultura —arar, sembrar, regar, cosechar por bioma; hambre y sed del jugador; cocina, cervecería, miel y líquidos en odres, baldes y barriles—; y de granja silvestre —semillas silvestres, cultivos en cualquier bioma, cuidados, guiso, espantapájaros—);
- minería;
- tala;
- pesca;
- domesticación (hecha: hoja de ruta de mascotas cerrada —domesticar, lealtad, órdenes, corrales, trucos, monturas, alforjas, lazo—);
- crianza de animales (hecha: crías en corral, huevos, leche, lana; falta guardar el ganado sin dueño);
- modificación del terreno.

Los jugadores pueden modificar el mundo mediante sus acciones.

La explotación de recursos también puede afectar el ecosistema. A medida que los jugadores utilizan los recursos disponibles, determinadas zonas pueden volverse más limitadas o cambiar sus condiciones.

Esto genera una tensión entre **explotar el mundo para progresar** y **conservar los recursos necesarios para que la sociedad pueda continuar funcionando**.

---

# 4. Objetivo de la partida

En cada mundo existen **tres grandes poderes/tesoros**.

Al comenzar la partida, cada uno se encuentra protegido por un jefe o desafío específico.

Los jugadores deben:

1. Explorar el mundo.
2. Encontrar los lugares donde se encuentran los poderes.
3. Superar los desafíos que los protegen.
4. Recuperarlos.
5. Transportarlos y protegerlos.
6. Construir estructuras capaces de contenerlos.
7. Conseguir los tres poderes.

El primer jugador o equipo que consiga asegurar los tres poderes se convierte en el ganador de la partida.

Esto significa que el objetivo final es conocido, pero **el camino para alcanzarlo no está predeterminado**.

Un jugador puede progresar mediante combate, otro mediante economía y producción, otro mediante exploración o magia, y varios jugadores pueden formar una alianza para intentar conseguir la victoria.

---

# 5. Personaje

Cada jugador controla un personaje.

Inicialmente se plantea utilizar una raza humanoide básica con características inspiradas en D&D, aunque el sistema podrá ampliarse posteriormente.

El personaje posee características y habilidades que determinan su capacidad para:

- combatir;
- utilizar armas;
- lanzar magia;
- fabricar objetos;
- construir;
- recolectar recursos;
- comerciar;
- explorar;
- interactuar con NPCs;
- y realizar otras actividades.

El personaje no está limitado a una clase rígida.

En lugar de elegir una clase tradicional como "guerrero" o "mago", la especialización surge principalmente de los **skills que el jugador decide desarrollar**.

> Estado (2026-12-15): hecho. Cada habilidad sube de novato a maestro y gana una dote automática al llegar a aprendiz, experto y maestro (épica de dotes, #63).

---

# 6. Profesiones y especialización

Además de las capacidades tradicionales de un aventurero, existen **profesiones** que permiten interactuar con el mundo y producir los recursos necesarios para la sociedad.

Algunas profesiones pueden estar relacionadas con:

- carpintería;
- herrería;
- agricultura;
- minería;
- cocina;
- construcción;
- comercio;
- magia;
- y otras actividades.

La profesión de un personaje se determina principalmente por los skills que desarrolla.

Los skills tienen límites y costes de progresión, por lo que un jugador no puede dominar todas las profesiones al mismo nivel.

Esto obliga a los jugadores a **especializarse y depender unos de otros**.

Un herrero puede fabricar armas, pero necesita materiales producidos por otros jugadores.

Un agricultor puede producir alimentos, pero puede necesitar herramientas fabricadas por un herrero o un carpintero.

Un constructor puede levantar estructuras, pero necesita recursos obtenidos mediante minería, tala o agricultura.

El objetivo es crear una economía donde los jugadores tengan una razón real para interactuar.

---

# 7. Aprendizaje y descubrimiento

Las profesiones y habilidades no necesariamente están disponibles desde el comienzo.

Algunas pueden requerir que el jugador:

- encuentre un lugar determinado;
- encuentre un NPC;
- complete un evento;
- consiga un manual;
- descubra un objeto;
- o cumpla determinadas condiciones.

Por ejemplo:

- un mago podría necesitar visitar una **Torre de Magos** para aprender determinados conocimientos;
- otra profesión podría requerir visitar un bosque o una región específica;
- un NPC podría guiar inicialmente al jugador;
- determinados conocimientos podrían encontrarse en manuales o libros.

Esto convierte el aprendizaje en parte de la exploración del mundo.

---

# 8. Combate

El combate será en **tiempo real**.

El sistema buscará combinar elementos inspirados en **D&D 3.5** con la progresión mediante habilidades propia de un RPG.

Los personajes tendrán diferentes capacidades dependiendo de:

- atributos;
- skills;
- equipamiento;
- profesión;
- hechizos;
- estado del personaje;
- y experiencia.

El PvP estará siempre habilitado.

Por lo tanto, cualquier jugador puede convertirse potencialmente en una amenaza para otro.

---

# 9. Robo, seguridad y PvP

El robo será una mecánica válida del juego.

**Hecho (hoja de ruta de la ciudad):** en la ciudad de arranque y sus alrededores, una guardia épica castiga lo que ve: robo y agresión con cárcel, asesinato y asedio con la muerte (lo del ejecutado se confisca y se vende en el garito). Fuera de ella, sigue valiendo todo.

Los jugadores podrán intentar apropiarse de recursos, objetos y bienes pertenecientes a otros jugadores.

Sin embargo, existirán diferentes mecanismos para protegerlos.

Entre ellos:

### Cerrajería

Permitirá proteger elementos como:

- baúles;
- puertas;
- establecimientos;
- almacenes;
- otros contenedores.

Es la mecánica de **privacidad de objetos y lugares**: los jugadores fabrican **cerraduras y llaves** (un oficio) y las colocan en lo que quieren proteger; quien no tiene la llave puede intentar **forzarlas** con una habilidad de ganzúa que se entrena con el uso, como las demás.

*Estado*: hecho (hoja de ruta de cerrajería, 3 fases): cerraduras de 4 niveles, llaves, torno de cerrajero, ganzúas (Juego de manos) y la ciudad con llave. Pendiente: cerraduras en vehículos y alforjas.

### Trampas

Los jugadores especializados podrán fabricar y utilizar trampas para proteger:

- construcciones;
- almacenes;
- establecimientos;
- recursos;
- zonas estratégicas.

### Defensa

Las construcciones también podrán ser defendidas mediante:

- jugadores;
- estructuras;
- NPCs;
- mecanismos de seguridad;
- y otros sistemas que se desarrollen posteriormente.

Si una construcción no está correctamente protegida, otros jugadores podrán intentar robarla, destruirla o eliminar a los NPCs que trabajan allí.

---

# 10. Construcción

El mundo no comienza completamente construido.

Los jugadores son responsables de desarrollar gran parte de las estructuras necesarias para sobrevivir y progresar.

Las construcciones pueden incluir:

- viviendas;
- almacenes;
- talleres;
- establecimientos comerciales;
- defensas (hecha: hoja de ruta de estructuras cerrada —integridad, demolición por ciclos con la habilidad Demolición, ruido, reparar, puertas reforzada y de hierro, reja—; faltan facciones y armas de asedio);
- torres;
- altares;
- estructuras relacionadas con las profesiones;
- y otras edificaciones.

La capacidad de construir dependerá de la profesión y de la progresión correspondiente.

Las construcciones forman parte del gameplay y no son simplemente elementos decorativos.

Pueden ser:

- utilizadas;
- mejoradas;
- protegidas;
- robadas;
- atacadas;
- destruidas;
- y reconstruidas.

---

# 11. Economía y producción

La economía del mundo estará basada principalmente en la **producción de los jugadores**.

**Hecho (hoja de ruta de la ciudad):** monedas de cobre, plata y oro que se acuñan y se funden; trueque entre jugadores (ofertas de objetos y monedas, igualar, aceptar o regalar); los vendedores de la ciudad compran y venden con una bolsa finita.

La intención es evitar que exista una economía completamente abastecida por NPCs o generada artificialmente.

Por ejemplo:

> Si ningún jugador produce espadas, no debería existir una fuente infinita de espadas disponibles en el mundo.

Los jugadores deberán obtener materias primas y transformarlas en productos.

Entre los recursos y productos posibles se encuentran:

- minerales;
- madera;
- productos agrícolas;
- alimentos;
- restos de animales;
- materiales mágicos;
- herramientas;
- armas;
- armaduras;
- productos manufacturados;
- materiales de construcción.

Los objetos aparecerán en el mundo principalmente como consecuencia de la **interacción de los jugadores con el sistema de producción**.

Los artefactos especiales constituyen una excepción, ya que pueden existir previamente en el mundo.

---

# 12. NPCs y establecimientos

**Hecho (hoja de ruta de la vida de los NPC):** la gente de la ciudad come, duerme y cobra un sueldo; los artesanos fabrican lo que venden desde la materia prima (que compran a los jugadores) y se compran entre ellos; un cazador surte la taberna; los NPC tienen nombre, saludan y dan consejos; el bardo canta rumores del mundo. Los establecimientos de jugadores con NPC siguen pendientes.

Las profesiones también permitirán crear establecimientos capaces de atraer o alojar NPCs relacionados con una determinada actividad.

Por ejemplo, un carpintero podría crear un establecimiento y atraer un NPC especializado en productos de carpintería.

El NPC podría vender los productos fabricados por jugadores.

Para que esto funcione, el establecimiento necesita un contenedor donde almacenar:

- materiales;
- productos;
- mercancías destinadas a la venta.

El NPC utiliza esos recursos para realizar su actividad.

Los productos que puede vender estarán limitados por la capacidad del jugador que creó o atrajo al NPC. En principio, un NPC no debería poder comercializar productos de un nivel superior al que el jugador correspondiente puede producir.

Estos establecimientos se convierten así en objetivos estratégicos.

Pueden ser:

- protegidos;
- saqueados;
- robados;
- atacados;
- destruidos.

---

# 13. Exploración y movilidad

La exploración es una parte central del juego.

Los jugadores deberán desplazarse por el mundo para encontrar:

- recursos;
- enemigos;
- lugares de interés;
- profesiones;
- NPCs;
- secretos;
- artefactos;
- poderes;
- nuevos conocimientos.

La movilidad no estará limitada al desplazamiento a pie.

Los jugadores podrán desarrollar diferentes formas de transporte, incluyendo:

- monturas;
- carretas (hecho: hoja de ruta de vehículos cerrada; carretilla, carro tirado por un animal, carreta conducida, arrastrar cualquier cosa y atar donde se elija);
- barcos (hecho: hoja de ruta de embarcaciones cerrada; canoa y bote de remos con la habilidad Marinero; los barcos grandes, después);
- otros vehículos apropiados para una ambientación medieval.

---

# 14. Magia

La magia funciona mediante un sistema de aprendizaje y preparación.

Tener suficiente energía o recursos no significa automáticamente que un jugador pueda lanzar un hechizo.

Para utilizar un hechizo, el jugador deberá cumplir las condiciones necesarias, por ejemplo:

1. Descubrir o aprender el hechizo.
2. Conseguir los conocimientos/materiales necesarios.
3. Preparar el conjuro.
4. Lanzarlo.
5. Esperar el tiempo necesario antes de poder volver a prepararlo.

Por ejemplo, un hechizo poderoso como una bola de fuego podría requerir un proceso de preparación antes de poder utilizarse nuevamente.

Esto busca que la magia forme parte de la planificación del personaje y no funcione simplemente como una reserva infinita de habilidades instantáneas.

**Estado:** sin definir. Hay que diseñarla antes de los jefes y del objetivo de la partida (los tres poderes). Los monstruos se adelantaron sin conjuros (decisión del usuario, épica #70: guaridas por distancia y bioma; los lanzadores de conjuros, después de la magia).

---

# 15. Muerte

La muerte forma parte fundamental de la experiencia.

Cuando un personaje muere, se convierte en **fantasma**.

Como fantasma:

- puede observar el mundo;
- puede recorrerlo;
- es transparente;
- no puede interactuar normalmente con los jugadores ni con el mundo.

Existe además la posibilidad de que determinados eventos especiales permitan que un personaje muerto regrese como **zombie**.

El zombie tendría características diferentes y estaría principalmente motivado por el hambre y la interacción con otros jugadores.

**Hecho (sprint de muerte y resurrección, cerrado y en main):** el muerto deja su cadáver con lo que llevaba; el fantasma atraviesa todo y vuelve a la vida, desnudo y débil, junto al altar del templo de la ciudad o de una de las pocas ermitas repartidas por el mundo.

---

# 16. Items

El juego tendrá una gran cantidad de objetos.

La mayoría de los objetos aparecerán como consecuencia de la interacción de los jugadores con el mundo y los sistemas de producción.

Entre ellos:

- armas;
- armaduras;
- herramientas;
- materiales;
- materiales mágicos;
- productos agrícolas;
- productos animales;
- productos de minería;
- productos de tala;
- objetos manufacturados.

Los **artefactos** serán una excepción: existirán previamente en el mundo y formarán parte de los grandes descubrimientos de cada partida.

---

# 17. Progresión

Los jugadores obtendrán experiencia mediante sus acciones.

Por ejemplo:

- combate;
- profesiones;
- producción;
- exploración;
- otras actividades.

La progresión permitirá aumentar los skills relacionados con las actividades que realiza el jugador.

A medida que avanza la partida, los jugadores se irán especializando.

Esto generará dependencia entre jugadores:

> ningún jugador debería poder producirlo todo de manera eficiente.

La progresión también modifica el propio mundo.

A medida que los jugadores explotan los recursos, determinadas zonas pueden volverse más escasas o cambiar.

Esto genera una progresión global en la que el mundo puede pasar de ser abundante a convertirse en un entorno cada vez más limitado y peligroso.

---

# 18. Alianzas

Aunque el objetivo final es competitivo, los jugadores pueden colaborar.

Las alianzas pueden utilizarse para:

- explorar;
- combatir;
- construir;
- comerciar;
- proteger establecimientos;
- transportar recursos;
- conseguir poderes;
- defender poderes obtenidos;
- enfrentarse a otros jugadores.

Sin embargo, las alianzas no necesariamente son permanentes.

El hecho de que exista un único ganador o equipo ganador genera incentivos para cooperar y posteriormente competir.

---

# 19. Interfaz y controles

La interfaz será deliberadamente minimalista.

La pantalla estará centrada principalmente en:

- el mundo;
- información esencial del personaje;
- el chat.

La interacción con el juego se realizará principalmente mediante **comandos**.

El sistema de comandos estará inspirado directamente en los roguelikes clásicos y, particularmente, en **DCSS**.

El objetivo es que acciones complejas puedan ejecutarse mediante comandos y atajos de teclado en lugar de depender de una interfaz gráfica cargada de botones.

---

# 20. Chat

El juego contará con un sistema de chat inspirado en el sistema de comunicación de **World of Warcraft**.

Se busca disponer de diferentes canales y comandos de chat.

El sistema exacto de canales y comandos todavía está pendiente de diseño.

---

# 21. Arte

El juego utilizará **ASCII** como representación visual principal.

El mundo estará construido mediante caracteres/tile representations, manteniendo una estética cercana a los roguelikes clásicos.

La simplicidad gráfica es parte del concepto y permite concentrar el desarrollo en:

- simulación;
- interacción;
- sistemas;
- mundo;
- economía;
- exploración;
- y gameplay emergente.

---

# 22. Audio

Por el momento no se contempla música ni sonido.

Esto podrá incorporarse posteriormente.

---

# 23. Tecnología

El juego utiliza una arquitectura **cliente-servidor**.

Tecnologías actuales:

- JavaScript.
- WebSockets.
- bitECS.
- SQLite.
- Cliente ejecutándose en navegador.

La arquitectura utiliza un sistema basado en **Entity Component System (ECS)** para organizar la lógica del mundo y sus entidades.

La comunicación entre cliente y servidor se realiza mediante WebSockets.

El objetivo técnico es mantener una arquitectura simple y adecuada para un mundo persistente generado y administrado por el servidor.

---

# 24. Idioma

Por el momento, el juego estará desarrollado en español.

---

# 25. Principios de diseño

El diseño de Project 251126 se apoya en varios principios fundamentales:

### El mundo pertenece a los jugadores

El mundo no debe sentirse como un escenario estático. Las acciones de los jugadores deben modificarlo.

### El jugador produce el mundo

Gran parte de los objetos, recursos, establecimientos y servicios deben existir gracias al trabajo de los jugadores.

### Especialización e interdependencia

Los jugadores no deben poder dominar todas las actividades eficientemente. La especialización genera dependencia y cooperación.

### Libertad

El jugador debe poder decidir cómo progresar y cómo participar en el mundo.

### Riesgo

El PvP, el robo, la muerte y la destrucción hacen que las decisiones tengan consecuencias.

### El mundo tiene un final

Aunque el mundo sea abierto y los jugadores puedan hacer muchas cosas, existe un objetivo definitivo: conseguir los tres poderes.

Una vez conseguido, la partida termina.

---

# 26. Experiencia de una partida

Una partida ideal debería evolucionar aproximadamente de esta manera:

**Inicio**

Los jugadores aparecen en una zona segura con recursos básicos y conocimientos iniciales.

↓

**Exploración**

Comienzan a explorar el mundo y descubren recursos, enemigos, lugares y posibilidades.

↓

**Especialización**

Los jugadores empiezan a desarrollar sus skills y a definir sus profesiones.

↓

**Producción**

Aparecen los primeros talleres, establecimientos, recursos procesados, comercio y estructuras.

↓

**Conflicto**

Los jugadores comienzan a competir por recursos, territorios, información y objetivos.

↓

**Descubrimiento**

Se localizan los poderes y los desafíos que los protegen.

↓

**Carrera final**

Los jugadores intentan conseguir los tres poderes mientras protegen los que ya poseen y atacan a quienes están cerca de conseguirlos.

↓

**Victoria**

Un jugador o equipo consigue asegurar los tres poderes.

↓

**Final de la partida**

El mundo se destruye.

Los ganadores quedan registrados en el Salón de la Fama.

↓

**Nueva partida**

Se genera un nuevo mundo y comienza una nueva historia.