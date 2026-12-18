# Manual del jugador

Un mundo enorme en ASCII que se juega en el navegador, con otros jugadores, en tiempo real y con reglas inspiradas en Dungeons & Dragons 3.5. No eliges clase: tu personaje se forma con lo que haces.

---

## 1. Primeros pasos
- **Portada (lobby)**: muestra quién está jugando ahora (nivel, título, dónde anda, hace cuánto entró y si está inactivo) y el **ranking** de los 10 personajes de mayor nivel (los fantasmas llevan †); se actualiza sola. Abajo, las **Novedades**: cada cambio del juego con su fecha y un resumen.
- **Cuenta**: arriba a la derecha te registras o entras con tu usuario y contraseña. **Una cuenta tiene una sola sesión**: si entras desde otro navegador o ventana (también una privada), la sesión anterior se cierra y quien estuviera jugando con ella sale del mundo ("Sesión iniciada en otro lugar"). Tu usuario no lo ve nadie: en el juego se ve el nombre del personaje. Si un moderador te banea, al entrar verás "Cuenta suspendida hasta …" (o "para siempre") con el motivo. Si fallas la contraseña de una cuenta muchas veces seguidas (o creas muchas cuentas), el servidor te hace esperar unos minutos; los demás jugadores de tu misma conexión no se ven afectados ("Demasiados intentos"). Si olvidas la contraseña, pide al administrador del servidor que te asigne una nueva.
- **Personajes**: una cuenta puede tener **hasta 5 personajes**, cada uno con su **nombre** (único en el servidor), su hoja, su inventario y su lugar en el mundo. En la página de personajes eliges con cuál jugar (letra o `Enter`; cursor con flechas, numpad o `Ctrl+j`/`Ctrl+k`), creas uno nuevo (`n`: nombre y **cómo quieres empezar**: guerrero, arquero, pícaro, asesino, leñador, minero, cazador, pescador, reciario…; se tiran tus características, ver §3, y recibes el equipo de ese comienzo ya puesto; no es una clase: después entrenas lo que quieras) o borras uno (`D`, pide confirmar con `s`; se pierde con todo lo que lleva, y no se puede borrar mientras juega). Un personaje de una versión anterior del juego aparece "a recrear": eliges de nuevo su comienzo (pierde lo que llevaba). Solo un personaje de la cuenta juega a la vez. Lo que **construyes** es de tu cuenta: cualquiera de tus personajes lo desmonta y abre.
- **Cambiar de personaje**: en el juego, el enlace **Cambiar personaje** (arriba a la derecha) vuelve a la lista; tu personaje sale del mundo donde estaba.
- **La ciudad**: todo personaje nuevo llega en barco a la **ciudad de arranque**: aparece en la punta del embarcadero de su **puerto**. La ciudad está en la **costa**, en tierras templadas (bosque o pradera), por lo general cerca de la desembocadura de un río, y tiene **dos entradas**: la **puerta del mar**, de la que un camino baja al puerto, y el **portón principal**, que da a tierra adentro. El puerto tiene un **malecón** de piedra con faroles y bancos, la casa del puerto, puestos de pescado y un **embarcadero** de madera con barandas entre dos escolleras de roca (todavía sin barquero); lo recorre un **guardia del puerto**. El camino, el malecón y el embarcadero son de la ciudad (no se demuelen ni se construye encima); lo de al lado es terreno libre. La rodea un **foso** (se cruza por los puentes de sus dos entradas o nadando) y una muralla; adentro, calles anchas, una **plaza** central con robles, flores, bancos, una fuente, el puesto de un buhonero (junto a su fogata, que siempre arde) y el **templo** (su altar devuelve la vida a los fantasmas, y su **sacerdote** cura enfermedades por 150 po), y talleres con sus estaciones para trabajar sin construir nada: **herrería** (hornos y fraguas), **carpintería** (mesas de carpintero y bancos de sierra), **cantería y curtiembre** (bancos de cantero, tinas y carboneras), una plaza, la **casa de la guardia** junto al portón (con celdas) y la **taberna**, con mesas, sillas, camas y un **hogar** que nunca se apaga (se descansa y se cocina a su lado). **Vendedores**: en la taberna, la herrería, la carpintería, la curtiembre y la plaza hay un vendedor (un `@` de color). Míralo (`x`) y `Enter` → **comerciar** (si está lejos, vas solo): se abre su tienda, con lo que vende a la izquierda y la ficha y el precio a la derecha; `Enter` compra 1 y `+` compra 5. Venden **lo que tienen en su cofre**, al lado del puesto (el buhonero, en su **bolsa de cuero**), y **lo fabrican ellos**: cuando les falta algo (quieren tener 2 de cada cosa), van a su estación —la fragua, el horno, el banco de sierra, la tina, el hogar— y lo hacen desde la materia prima (el herrero funde el mineral y hace su carbón, el carpintero sierra los troncos, el curtidor curte las pieles); verás la estación parpadear mientras trabajan y al terminar «<Nombre> el herrero termina: …». Lo que hace otro oficio se lo compran entre ellos (el carpintero le compra los serruchos al herrero, el herrero los mangos al carpintero). Arrancan con material para una semana y **con herramientas ya hechas** (hasta 5 de cada una: martillo, cincel, pico, hachuela, azada, daga y maza en la herrería; serrucho y caña de pescar en la carpintería; cuchillo de cazador y pedernal en la plaza), para que cualquiera pueda empezar su oficio desde el primer día. **Las herramientas se venden a precio de costo** (su precio de referencia); lo demás, al doble. **Después dependen de la materia prima que les vendan los jugadores**: si nadie les vende mineral, el herrero se queda sin martillos. La taberna ya no recibe comida de la nada: la trae el **cazador** de la ciudad (un @ verde). Cuando a la taberna le falta comida, sale de la ciudad con su perro (que lleva las alforjas) y caza con arco por los alrededores (es un explorador veterano: dos flechas por asalto con un arco largo, y ve lejos): dispara de lejos, despieza la presa en el lugar y, con las alforjas llenas o lo suficiente para la taberna, vuelve y le vende la carne al tabernero, las pieles al curtidor, las plumas al carpintero y el resto (los huesos) al buhonero. Con eso cobra; come y duerme en la taberna como los demás. Si no hay nada que cazar, la taberna se queda sin comida: **también le puedes vender carne tú**. Si matan al cazador o a su perro, lo que llevaban cae al suelo y al día siguiente aparece otro. **Hablan**: la gente de la ciudad te **saluda** por tu nombre una vez por día de juego cuando pasas cerca, y si le **hablas** (`T`, o mirar → `Enter`) te da un **consejo de su oficio** (dónde se consigue el material, qué compra, cómo se trabaja). Lo que dicen se lee en el registro y aparece unos segundos como un **globo** sobre su cabeza en el mapa. No hablan mientras duermen. **El bardo** (un @ lila junto al hogar de la taberna) **canta rumores** cada tanto si hay alguien en la taberna para oírlo (♪ sobre su cabeza): lo que pasó hace poco en el mundo (quién cayó muerto y a manos de quién, quién cazó una presa grande, a quién busca o encerró la guardia, quién se escapó de la celda, quién ya es veterano), **pistas del mundo** (hacia dónde abunda la caza alrededor de la ciudad) o canciones. Si le das una **propina** (míralo → `Enter` → «dar una propina», la cantidad en monedas de cobre) te canta uno en el momento. Vive de las propinas y de su sueldo, y come en la taberna como los demás. Solo lo básico: herramientas de oficio de iniciación, armas y armaduras sencillas (daga, lanza, arco rústico, armadura acolchada o de cuero) y, en la taberna, comida asada. Cobran el **doble** del precio de referencia (D&D), así que comprarle a otro jugador suele salir más barato. **También te compran** (en su tienda, `Tab` → vender): la **materia prima** de lo que fabrican (mineral de hierro y troncos al herrero; troncos, fibra y plumas al carpintero; pieles y fibra al curtidor; carne, pescado y huevos al tabernero), lo de su oficio —el herrero lo que forja un herrero, el carpintero lo de carpintería y los arcos y flechas, el curtidor lo de cuero, el tabernero comida, el buhonero un poco de todo— y lo que ellos venden, a la **mitad** del precio de referencia. Pagan con **su propia bolsa**, que está en monedas en su cofre: arrancan con 50 po y no se les repone, solo crece con lo que les compran; si se les acaba, no compran más. Lo que les vendes va a su cofre y lo revenden. Lo equipado no se vende. Cada uno tiene **nombre** y se ve como «Nombre - oficio» (por ejemplo «Borin - herrero» o «Ilda - herrera»), igual que un jugador se ve con su título; si muere, el que lo reemplaza es otra persona, con otro nombre. **Comen y duermen**: dos veces por día de juego les da hambre y van a la taberna a comer (le pagan el plato al tabernero de su bolsa; si no queda comida o no les alcanza, esperan ahí con un `?`), y después de casi un día atendiendo se cansan y se van a dormir a una cama de la taberna (`z`). Mientras tanto su puesto está **cerrado**: búscalos en la taberna o espera a que vuelvan. Un **día de juego dura 2 horas** (es la medida de todo lo que dura días: cárcel, enfermedades, mascotas, granja, lo que vuelve a crecer), y cada semana de juego el **ayuntamiento** les paga un sueldo para la comida (algo menos de lo que pueden llegar a gastar: el resto lo ganan vendiendo). Los **guardias** también comen y duermen en la taberna, pero **por turnos** (nunca se va más de uno a la vez) y dejan el plato o la cama en cuanto hay un buscado; su comida la paga la ciudad con lo que recauda el garito. Son artesanos veteranos: aguantan bastantes golpes (unos 27 PG). Si atacas a un vendedor huye; si muere, aparece otro al día siguiente. **La guardia**: dos guardias (`@` azul) patrullan la ciudad desde la calle del portón y un tercero el puerto. Son guerreros veteranos (unos 127 PG, CA 21, espada larga +21): casi nadie puede con ellos, pero no son invencibles; si mueren, al día siguiente hay otros. **Protegen** la ciudad y sus alrededores (hasta unas 20 casillas fuera de la muralla) de las criaturas: van por todo monstruo hostil (un kobold) y por cualquier animal salvaje que esté atacando a alguien —una persona, la gente de la ciudad o una mascota—, aunque lo hayas provocado tú; eso va antes que perseguir a un buscado. Si **ven** un crimen, o lo nota **cualquiera de la ciudad** (la víctima o alguien que miraba: vendedores, el tabernero, el bardo, el cazador, el sacerdote) y grita «¡Guardia!», o la víctima eres tú y pides **auxilio** (`a`) en el minuto siguiente, el culpable pasa a **buscado** (parpadea con un `!`) y van por él a cualquier parte de la ciudad y sus alrededores (hasta unas 20 casillas fuera de la muralla; más lejos lo dejan ir, pero sigue buscado si vuelve):
- **Robo** (robarle a alguien, robarle a la gente de la ciudad lo que lleva encima, sacar de un cofre ajeno o de la bolsa del buhonero, forzar una cerradura ajena) y **agresión** (atacar a alguien, a la mascota de otro o a un vendedor o guardia): el guardia te alcanza e **intenta agarrarte** (presa contra presa, una vez por asalto: puedes zafarte). Si te agarra te pone **grilletes**: no puedes usar las manos ni pelear, te **lleva a rastras** hasta la casa de la guardia (cada paso es un tirón de fuerza) y, cada pocos asaltos, intentas soltarte (casi imposible). En la celda te **encierra** un día de juego (2 horas), te quita lo robado que lleves para devolvérselo a su dueño y te **confisca las armas, la munición y las herramientas** (las guarda en el cofre de depósito de la casa de la guardia: así no puedes romper la puerta). Al **cumplir**, un guardia viene, abre la celda y te devuelve lo confiscado; la puerta queda abierta hasta que salgas y la cierra detrás de ti. Mientras la puerta está abierta, otro preso de tu celda puede salir corriendo: es una fuga y los guardias van por él. **Fugarte**: empuja la puerta de reja de tu celda; tiras Destreza o Fuerza contra 25, una vez por asalto, y si sale te buscan por **fuga**. Con su **llave** (robada al alguacil) la abres y sales, y con una **ganzúa** la puedes forzar (cerradura excelente). Las ganzúas y las llaves te las confiscan al entrar, así que alguien te las tiene que pasar desde afuera. Salir así también es fuga. Si sales del juego, al volver sigues preso hasta cumplir. Al cumplir quedas libre en la calle del portón. Al **robar** o **forzar**, quienes te tienen a la vista tiran Avistar contra tu tirada: si alguien de la ciudad te pesca, grita y llama a la guardia; si un guardia te pesca, te buscan; si es otro jugador, lo ve.
- **Asesinato** (matar a alguien o a un vendedor) y **vandalismo** (asediar la ciudad o lo construido por otro): **pena de muerte en el acto**. Lo que llevabas no queda en el suelo: lo **confisca la guardia** y lo vende el **alguacil** en el garito de la casa de la guardia.
- No es crimen defenderte de quien te atacó hace poco ni atacar a alguien que la guardia ya busca.
Lo de la ciudad no es de nadie: no se desmonta, dentro de la muralla no se puede construir y sus árboles y su hierba no se talan ni se siegan. Se puede dañar, pero cada día de juego se repara sola.
- **Pantalla**: el mapa ocupa casi todo; a la derecha está el **chat y registro**, donde también aparece todo lo que pasa en combate, con colores según el tipo de mensaje, y más a la derecha la columna con tu **personaje** y las teclas (o el menú abierto).
- **Lo que ves**: solo ves lo que está en tu campo de visión (unos 20 m). Lo que ya viste y ahora no ves queda dibujado en gris. Montañas, árboles, rocas, juncos y muros tapan la vista. Tú eres `@`.
- **Panel del personaje** (arriba de la columna derecha, siempre a la vista): en la primera fila tu nombre, tu título y tu nivel; en la segunda tus PG con una barra (verde, amarillo o rojo según cuánto te queda); en la tercera la zona donde estás (la ciudad, una ermita o el bioma), tus coordenadas, la hora y tu **ping** (`ping 42 ms`: lo que tarda un mensaje en ir al servidor y volver; en amarillo si pasa de 200 ms); debajo, tus estados en dos filas: **Haciendo** (lo que estás haciendo o el modo activo: `[SIGILO]`, `[COMBATE]`, `[CORRIENDO]`, trabajar, ir a un lugar, montar… y, si una tecla espera que elijas dirección, como robar con `r`, esa pregunta) y **Estado** (tu cuerpo y el ambiente: hambre, sed, fatiga, enfermedad, ebriedad, carga, clima…). Por ejemplo: `[COMBATE]` si el modo combate está activo, `[EN EL SUELO]` si caíste, `[FANTASMA]` si moriste, `[FATIGADO n]`/`[EXHAUSTO n]` según tu agotamiento y `[CARGA MEDIA]`/`[CARGA PESADA]` con el peso que llevas; mientras trabajas, `[TALANDO n s]`, `[PICANDO n s]`, `[INSPECCIONANDO n s]`… con la cuenta atrás.

## 2. Controles

### Movimiento
| Tecla | Acción |
|---|---|
| `h` `j` `k` `l` | ← ↓ ↑ → |
| `y` `u` `b` `n` | diagonales ↖ ↗ ↙ ↘ |
| flechas / numpad | lo mismo |

Manteniendo apretada la tecla sigues caminando (o corriendo) en esa dirección.

### Acciones
| Tecla | Acción |
|---|---|
| `"` | **nadar / trepar**: activa o desactiva nadar y trepar árboles. **Vienen desactivados**: así no te metes al agua ni subes a un árbol sin querer (chocar con el agua o un árbol te avisa). Mientras están activados, el panel muestra `[NADAR]` o `[TREPAR]`. Los muros y cercas se trepan aparte (mirar → `Enter`). |
| `!` | activar o desactivar el **modo combate**. Con él activo, moverte contra alguien lo ataca. Sin él, moverte contra un bicho (rana, cangrejo, mariposa, mosca) **intenta atraparlo** para carnada. |
| `a` | **atacar automáticamente** (como el `Tab` de DCSS): a tu objetivo, o si no tienes, a la criatura hostil más cercana; lo persigues hasta que cae (§6) |
| `f` | disparar el arco, la ballesta o la honda que empuñas; con la **caña** empuñada, **pescar** (eliges la carnada y apuntas el anzuelo al agua, §5 Pesca) |
| `F` | arrojar un objeto (cualquiera) |
| `R` | **correr** / dejar de correr (no se puede fatigado) |
| `V` | **sprint**: con la dote Sprint (Correr 15), ×10 durante 3 asaltos, una vez por día de juego |
| `s` | activar o desactivar el **sigilo** |
| `r` | robar a quien tengas al lado (pide la dirección) |
| `A` | **pedir auxilio** a la guardia: si alguien te robó o te atacó hace poco cerca de la ciudad, la guardia va por él |
| `x` | **mirar**: a la derecha, la lista de lo que ves (animales, gente, cosas en el suelo); un cursor que mueves con las direcciones te describe cada casilla, y **`Enter` te ofrece lo que puedes hacer ahí**, aunque esté lejos: tu personaje va solo y lo hace. **Shift + dirección** marca un **área** y `Enter` encadena una tarea en todas sus casillas (talar, arar, sembrar, construir…) (§5, Mirar) |
| `X` | **mirar lejos**: lo mismo que `x`, pero el mapa se mueve con el cursor para recorrerlo; `Esc` o `X` vuelve a ti |
| `E` | **leer la zona**: en qué bioma estás, qué agua hay cerca, a quién ves y dónde, lo **oculto** que descubres y lo que **oyes** sin verlo (Percepción) y, si sabes leerla, qué animales abundan y qué carnada hay aquí. Como **fantasma**: sentir hacia dónde queda el altar más cercano |
| `p` | **autodisparo** (como DCSS): dispara o arroja lo del **carcaj** a tu objetivo, o al hostil más cercano, y lo persigue a tiro hasta que cae (§6) |
| `Q` | **carcaj**: elige qué munición, arma arrojadiza (jabalinas) o piedras usa el autodisparo |
| `e` | **inspeccionar** una casilla al lado (o la tuya con `.` o `5`): buscas carnada y lo que esté escondido ahí o al lado (Percepción +10) |
| `c` | **trabajar**: talar un árbol, picar roca y montaña, cortar juncos, arbustos o cactus, recoger lo suelto (ramas, piedras, huesos, madera a la deriva), segar pasto o hierba (forraje, con cuchillo), desmontar lo construido (martillo), o despiezar un cadáver o un pez al lado tuyo o **a tus pies** (pide la dirección; `.` o `5` = tu casilla) |
| `C` | **fabricar**: tablas, barras, herramientas, armas, munición, trampas, armaduras, comida, joyas… por pestañas (§5) |
| `B` | **construir**: fogata, estaciones, muebles, muros, suelos, puertas, trampas, por pestañas (§5) |
| `-` / `_` | **repetir** lo último que fabricaste / construiste (construir: en la misma dirección) |
| `T` | **hablar** con la gente de la ciudad que tienes al lado (pide la dirección): te da un consejo de su oficio. También desde mirar → `Enter` a cualquier distancia (vas hasta él). |
| `m` | **mascotas**: tus animales domesticados, cómo están (vida, lealtad, hambre, trucos) y sus órdenes: `S` seguirte, `Q` quedarse, `T` atarla con una correa, `A` atacar, `G` guardar, `R` rastrear, `F` traer, `L` liberar; `E` entrenar un truco; `M` montar o bajarte; `Enter` todo lo que puedes hacer con ella (silla, alforjas, ordeñar…); `H` arrear el rebaño. Lo que pide estar a su lado (montarla, la silla, las alforjas, ordeñar, atarla, entrenarla) lo haces aunque esté lejos: vas hasta ella. Al dar la orden, el menú se cierra (§5, Mascotas) |
| `z` | **descansar** donde estés (rinde más con **comodidad**: fuego, silla, saco, cama, paredes) / dejar de descansar |
| `O` | **autoexplorar**: caminas solo hacia lo que todavía no has visto hasta que algo te detiene (§5, Mirar) |
| `o` | **abrir / cerrar** (pide dirección; `.`/`5` tu casilla): una puerta, un cofre o un comedero para ver lo que tiene, la carga de una carretilla o las alforjas de tu mascota (§5, Carpintería y mampostería; Mascotas; Vehículos) |
| `G` | **agarrar / soltar** (pide dirección): un vehículo para empujarlo, o **arrastrar** tu mascota, un mueble o estación, un montón (también cadáveres) o a alguien indefenso; en el pescante de una carreta o a bordo de una canoa, **bajar** (§5, Vehículos; Embarcaciones) |
| `D` | **soltar el lazo**: suelta al animal o la persona que tienes enlazado (el lazo queda en tu mano) |
| `@` | hoja de personaje |
| `i` | inventario (cada objeto, con sus acciones) |
| `w` | empuñar un arma (o guardarla si eliges la que ya tienes en la mano) |
| `W` | ponerse o quitarse una armadura o un escudo |
| `g` | **recoger**: elige la dirección (`.` o `5` = tu casilla); también **levanta una trampa** tendida (la revisa) |
| `,` | recoger lo que hay a tus pies, sin preguntar |
| `d` | soltar objetos |
| `t` | escribir en el chat (`Enter` envía, `Esc` cancela) |
| `?` | **ayuda rápida**: un resumen de las teclas y las mecánicas para consultar jugando (`?` otra vez: las teclas). El detalle está en este manual |
| `S` | **salir del juego**: pide confirmar (`S`, `Enter` o `s`) y vuelve a la lista de personajes. Tu personaje se guarda y las mascotas que te siguen se van contigo (la enganchada a un vehículo se queda con él). Si sales montado, en el pescante o a bordo, al volver sigues ahí |
| `Esc` | cerrar la ventana abierta |

**Barra de acciones**: a la derecha del chat tienes siempre las teclas principales agrupadas (también puedes pulsarlas con el ratón). Algunos menús, como el de mascotas (`m`), se abren en el lugar de esa barra, sin tapar ni achicar el mapa. Se cierran con `Esc` o apretando cualquier tecla que el menú no use: esa tecla hace lo suyo (por ejemplo, moverte) y la barra vuelve.

### Qué te dice el mapa (animaciones)
- **Lo que estás trabajando parpadea**: el árbol o la roca que talas o picas (o la casilla que inspeccionas) se ilumina y se apaga mientras dura el trabajo. También ves parpadear lo que trabajan los demás.
- **Pescando, tu anzuelo parpadea** en el agua (blanco y azul); al caer, la casilla salpica en azul. Ves al pez acercarse; si lo sacas, destella en ámbar.
- **Encontrar carnada destella en ámbar**: la casilla inspeccionada (o el bicho atrapado) se ilumina al encontrar algo; en gris si no hay nada o se escapa.
- **Mirando** (`x`), la casilla del cursor se marca en azul.
- **Destellos**: la casilla de quien recibe un golpe destella en **rojo**; un ataque fallado, en **gris**; quien cae al suelo, en **naranja**; quien muere, en **blanco**.
- **Estados**: el símbolo de alguien **en el suelo** alterna con `↓`; **nadando**, con `~` azul; **bajo el agua** parpadea en azul oscuro; **derribado** alterna con `_`; **agarrado** parpadea en naranja; **enredado** en una red alterna con `#` celeste; **envuelto en un capullo**, con `0` blanco; un **saco de huevos** late alternando con `O` rojo; **en un árbol**, en verde; **envenenado o enfermo**, en verde claro (la casilla destella en verde al recibir veneno); el de alguien **descansando**, con `z` azul; el de alguien **exhausto**, con `~` gris; el de alguien **fatigado** parpadea en amarillo apagado. El de alguien **famélico o deshidratado** alterna con `%` naranja. **Tu `@` parpadea en rojo** cuando te queda menos de un tercio de tus PG.
- **Mascotas**: la tuya alterna su símbolo con un `♥` rosa; la de otro jugador parpadea en lila; una **atada** alterna con `=`; una que **trae algo** parpadea en amarillo claro; montado, tu `@` alterna con el símbolo de tu montura; un animal **enlazado** alterna con `&`; mientras la entrenas, su casilla parpadea como un trabajo. Mientras arreas, la barra dice `[ARREANDO]`. Al darle de comer a un animal, su casilla destella en ámbar si acepta la comida y en gris si no.
- **Vehículos**: una carretilla (`w`) que alguien empuja parpadea en amarillo claro; mientras la empujas, la barra dice `[EMPUJANDO · carretilla n lb]` y al agarrarla destella en ámbar.
- **Embarcaciones**: quien va a bordo alterna con `=` (la embarcación); la barra dice `[REMANDO · canoa]` en la proa o `[A BORDO · canoa]` de pasajero, y al subir destella en ámbar. Si vuelca, salpica.
- **El fuego titila**: una fogata encendida (`&`) cambia entre rojo, naranja y amarillo. Apagada queda **ceniza** (`,` gris).

### Menús
- Cada objeto tiene una **letra** (`a`–`z` y luego `A`–`Z`), y la conserva en todos los menús. Los objetos se ordenan por tipo (armas, armaduras, escudos) y nombre.
- Lo que llevas puesto sale en **verde** con "(equipado)".
- Para elegir: pulsa su letra, o mueve el cursor con flechas, numpad `8`/`2` o `Ctrl+j`/`Ctrl+k` y pulsa `Enter`.
- Al recoger o soltar varios objetos: la letra o `Espacio` marca, `,` marca todos, `Enter` confirma.
- En el inventario, al elegir un objeto ves su ficha y **todo lo que puedes hacer con él según lo que es** (lo que haces con un objeto desde el mapa también se puede hacer desde aquí):
  - armas: `w` empuñar o guardar; armaduras y escudos: `W` ponerte o quitarte;
  - comida y bebida: `e` **comer** o **beber** (con hambre o sed; ver §5, Hambre y sed); carne o pescado crudos: `C` **cocinar** (junto a una fogata); odre o balde vacío (o de agua a medias): `L` **llenar de agua** (pide la dirección); de un odre o balde se bebe **de a un trago** y la ficha dice cuántos le quedan;
  - cadáveres y peces: `c` **despiezar** (lo dejas a tus pies y lo despiezas ahí; hace falta un cuchillo);
  - materiales: `C` **fabricar** con ellos (solo las recetas que los usan);
  - carnada: `f` **pescar** con esa carnada; caña de pescar: `w` **empuñarla** y `f` pescar (eliges la carnada);
  - arco, ballesta u honda empuñados, o su munición: `f` **disparar**;
  - munición, jabalinas y piedras: `Q` **ponerlas en el carcaj** (las usa el autodisparo `p`);
  - hacha, pico, cuchillo o daga: `c` **trabajar** con ellos (pide la dirección);
  - cualquier objeto: `F` arrojar, `d` soltar.
  - `Enter` hace la primera acción de la lista.

### Apuntar
Al disparar (`f`) o arrojar (`F`) aparece una línea desde ti hasta el objetivo, que empieza sobre el enemigo visible más cercano (o el último al que apuntaste).
- `Tab` o `Espacio`: siguiente objetivo. Teclas de movimiento: mover el cursor libremente.
- `f`, `.` o `Enter`: lanzar. `Esc`: cancelar.
- La línea se pone roja donde ya no llegas (fuera de alcance o tapado por algo).

## 3. Tu personaje
- Todos son **humanos**. **No hay clases**: lo que eres sale de lo que entrenas. El orden es: características (la tirada) → habilidades (lo que practicas) → nivel (todo lo que practicaste).

### Cómo empiezas
Al crear el personaje eliges un punto de partida. Se tiran 6 veces 4 dados de 6 caras (descartando el más bajo) y los resultados, de mayor a menor, van a las características que ese comienzo necesita:

| Comienzo | Características, de la más alta a la más baja | Equipo | Empiezas con rango 1 en |
|---|---|---|---|
| Guerrero | Fuerza, Constitución, Destreza, Sabiduría, Inteligencia, Carisma | maza ligera, escudo ligero de madera, armadura de cuero | Cuerpo a cuerpo |
| Arquero | Destreza, Sabiduría, Constitución, Fuerza, Inteligencia, Carisma | ballesta ligera, 20 virotes, daga, armadura de cuero | Tiro con arco |
| Pícaro | Destreza, Inteligencia, Carisma, Constitución, Sabiduría, Fuerza | daga, armadura de cuero | Juego de manos y Esconderse |
| Asesino | Destreza, Fuerza, Inteligencia, Constitución, Sabiduría, Carisma | daga, armadura de cuero | Apuñalar y Esconderse |
| Leñador | Fuerza, Constitución, Destreza, Sabiduría, Inteligencia, Carisma | hacha de batalla, armadura de cuero | Leñador |
| Minero | Fuerza, Constitución, Sabiduría, Destreza, Inteligencia, Carisma | pico pesado, armadura de cuero | Minero |
| Cazador | Sabiduría, Destreza, Constitución, Fuerza, Inteligencia, Carisma | 3 jabalinas (empuñada una), cuchillo de cazador, armadura de cuero | Supervivencia |
| Pescador | Sabiduría, Destreza, Constitución, Inteligencia, Fuerza, Carisma | caña de pescar, 6 gusanos, daga, armadura acolchada | Supervivencia |
| Reciario | Destreza, Fuerza, Constitución, Sabiduría, Inteligencia, Carisma | lanza corta (empuñada), red, daga, armadura acolchada | Cuerpo a cuerpo y Lanzar |
| Carpintero | Inteligencia, Fuerza, Constitución, Destreza, Sabiduría, Carisma | serrucho, martillo, hachuela, armadura de cuero | Carpintero |
| Mampostero | Inteligencia, Fuerza, Constitución, Sabiduría, Destreza, Carisma | cincel, martillo, pico ligero, armadura de cuero | Mampostero |
| Herrero | Inteligencia, Fuerza, Constitución, Destreza, Sabiduría, Carisma | martillo, cincel, maza ligera, armadura de cuero | Herrero |
| Flechero | Inteligencia, Destreza, Sabiduría, Constitución, Fuerza, Carisma | ballesta ligera, 20 virotes, cuchillo de cazador, 10 plumas, armadura de cuero | Flechero |
| Pastor | Carisma, Sabiduría, Constitución, Destreza, Fuerza, Inteligencia | 8 manojos de forraje, cuchillo de cazador, jabalina, armadura de cuero | Trato con animales |

Todos empiezan además con **Armadura 1**, una **bolsa de 5 po** (2 monedas de oro, 20 de plata y 100 de cobre; ver §7, Monedas) y un **kit común**: un **odre vacío** (llénalo de agua en un río o lago), un **saco de dormir** de cuero (tiéndelo en el suelo para descansar en cualquier lado; ver §5, Descansar) y una **daga**, el cuchillo básico (quien ya trae daga o cuchillo de cazador no recibe otra). El cazador usa armas sencillas (jabalinas para arrojar con `F`, cuchillo de cerca): no tiene el −4 de las marciales, a diferencia de un arco sin práctica. Las **herramientas** de oficio vienen solo con su comienzo: el hacha con el leñador, el pico con el minero, el cuchillo de cazador con el cazador y la caña con el pescador (la daga que todos llevan también despieza y corta, peor que el cuchillo de cazador). El hacha de batalla y el pico pesado son armas marciales: para pelear bien con ellas hace falta practicar Cuerpo a cuerpo.

El registro te muestra la tirada. **Las características no suben con el uso**: en los niveles 4, 8, 12, 16 y 20 ganas 1 punto que repartes tú (en la hoja, `+`).

### Título
Tu título dice **quién eres según tus habilidades**, y sube a medida que te vuelves experto. El registro te avisa cuando cambia.

| Estilo | Habilidad principal (y las que ayudan) | Títulos, de novato a maestro |
|---|---|---|
| Combatiente | Cuerpo a cuerpo (Correr) | Pendenciero, Soldado, Veterano, Campeón, Señor de la guerra |
| Arquero | Tiro con arco (Esconderse, Correr, Flechero) | Tirador, Arquero, Ojo de halcón, Flecha certera, Maestro arquero |
| Hostigador | Lanzar (Correr) | Lanzapiedras, Jabalinero, Hostigador, Mano certera, Maestro lanzador |
| Pícaro | Juego de manos (Esconderse) | Ratero, Pícaro, Sombra, Maestro ladrón, Príncipe de los ladrones |
| Asesino | Apuñalar (Esconderse) | Matón a sueldo, Asesino, Daga silenciosa, Segador, La muerte misma |
| Corredor | Correr (y algo de Nadar y Trepar) | Andariego, Corredor, Mensajero veloz, Pies alados, Viento del camino |
| Cazador | Supervivencia (y algo de Tiro con arco y Lanzar) | Trampero, Cazador, Rastreador, Montero, Señor de la caza |
| Pescador | Supervivencia (y algo de Nadar y Marinero) | Pescador de caña, Pescador, Pescador de altura, Maestro pescador, Señor de las aguas |
| Nadador | Nadar (y algo de Correr) | Chapoteador, Nadador, Bracista, Hijo del río, Señor de las mareas |
| Explorador | Trepar (y algo de Nadar y Correr) | Caminante, Explorador, Batidor, Pionero, Señor de los caminos |
| Leñador | Leñador | Hachero, Leñador, Talador, Señor del bosque, Gigante de los bosques |
| Minero | Minero | Picapedrero, Minero, Cantero, Maestro minero, Corazón de la montaña |
| Superviviente | Supervivencia (y algo de Leñador) | Acampante, Superviviente, Guardián del fuego, Hijo de la intemperie, Señor de lo salvaje |
| Curtidor | Curtidor (y algo de Supervivencia) | Desollador, Curtidor, Talabartero, Maestro curtidor, Señor del cuero |
| Carpintero | Carpintero (y algo de Leñador) | Ayudante de carpintero, Carpintero, Ebanista, Maestro carpintero, Señor de la madera |
| Demoledor | Demolición (y algo de Minero y Leñador) | Picador, Demoledor, Derribador, Maestro de asedio, Azote de murallas |
| Mampostero | Mampostero (y algo de Minero) | Peón, Mampostero, Albañil, Maestro de obras, Señor de la piedra |
| Jinete | Montar (y algo de Trato con animales) | Jinete novato, Jinete, Caballista, Señor de los caballos, Centauro |
| Pastor | Trato con animales (y algo de Supervivencia) | Pastorcillo, Pastor, Domador, Señor de las bestias, Voz de la manada |
| Herrero | Herrero (y algo de Minero) | Fuellero, Herrero, Forjador, Maestro herrero, Señor del yunque |
| Flechero | Flechero (y algo de Tiro con arco) | Tallador de astiles, Flechero, Arquero artesano, Maestro flechero, Señor del arco |

- Gana el estilo en el que más rangos tienes (contando la principal el doble). El título sube con el rango de la habilidad principal: 1, 5, 10, 15 y 20. Los cuatro primeros son los **grados** (novato, aprendiz, experto, maestro) y el quinto, el rango 20: la hoja (`@`) y el aviso de título muestran el grado («Ahora te conocen como «Cerrajero» (aprendiz)»).
- Sin rangos en ninguna habilidad principal, el título sale de tu característica más alta y cambia cada 5 niveles (por ejemplo, con Fuerza: Camorrista, Combatiente, Azote del campo, Coloso, Leyenda de acero).

### Hoja de personaje (`@`)
Nivel y XP, estilo, PG, CA (desglosada), ataque y daño con tu arma, iniciativa, velocidad, percepción, salvaciones, características, habilidades (rango, bono y avance) y dotes. Las competencias de armadura y escudo no se muestran: salen solas de tus rangos de Armadura y Escudo (ver §5).
- Flechas, numpad `8`/`2` o `Ctrl+j`/`Ctrl+k`: elegir una habilidad (bajando más, el cursor recorre también las dotes, ordenadas por habilidad). **`Enter`** abre una página con el resumen de lo elegido (las flechas pasan a la anterior o la siguiente; `Enter` o `Esc` vuelven a la hoja): de una habilidad, para qué sirve, cómo se entrena, su característica, tu grado y cuándo llega el próximo, tu bono y sus dotes (las que tienes en verde, y lo que te falta para la próxima); de una dote, qué da, qué la da y si la tienes o qué te falta. **`L`**: bloquear o desbloquear su aprendizaje (ver §5). **`M`**: entrenamiento automático o manual; **`T`**: en manual, habilitar o no la elegida.
- **`M`**: entrenamiento automático o manual; **`T`**: en manual, habilitar o no la habilidad elegida (ver §5).
- **`+`**: gastar un punto de característica, si tienes.
- **`D`**: con el cursor sobre **Disparo rápido** o **Lanzamiento rápido**, la apaga o la enciende (gastan el doble de munición). Apagada la sigues teniendo, pero no la usas; la hoja dice «apagada».

## 4. Experiencia y niveles
- **Toda la experiencia viene de tus habilidades**: cada vez que una habilidad gana XP, también suma a tu **bolsa de experiencia**, y esa da el nivel. Cada habilidad aporta como mucho hasta su rango 20: lo que la sigas entrenando después la mejora a ella, pero ya no te sube de nivel. Para llegar al **nivel 20** hacen falta unas **cuatro habilidades al máximo**; con una sola llegas a nivel 10.
- **Niveles**: nivel 2 con 4000 XP, 3 con 12 000, 4 con 24 000, 5 con 40 000… hasta el **nivel 20** (760 000). Pasado el 20 tus habilidades siguen mejorando.
- **Cada nivel** da PG (1d8 + modificador de Constitución) y mejores salvaciones. En los niveles 4, 8, 12, 16 y 20, además, **1 punto de característica** para repartir.
- **Matar** da XP a la habilidad con la que diste el golpe final (Apuñalar si fue un ataque furtivo), según lo peligroso que era frente a tu nivel: el perro salvaje da 100 a un personaje de nivel 1–3, el lobo 300. Lo que es muy débil para tu nivel no da nada. Un jugador vale como una criatura de VD igual a su nivel. Si algo muere desangrado, nadie gana esa XP.

## 5. Habilidades y competencias

### Habilidades
| Habilidad | Característica | Para qué sirve | Cómo se entrena |
|---|---|---|---|
| Cuerpo a cuerpo | Fuerza | tu ataque cuerpo a cuerpo: el rango es tu ataque base | atacando cuerpo a cuerpo |
| Tiro con arco | Destreza | tu ataque con arco, ballesta u honda | disparando |
| Lanzar | Destreza | tu ataque al arrojar cosas | arrojando |
| Apuñalar | Destreza | ataque furtivo (+1d6 cada 2 rangos) y golpe mortal | atacando a alguien desprevenido o flanqueado |
| Armadura | Constitución | competencia con armadura ligera, media y pesada; menos penalizador | recibiendo ataques con armadura puesta |
| Escudo | Fuerza | competencia con escudos; menos penalizador | recibiendo ataques con escudo |
| Correr | Constitución | dotes Correr y Aguante | corriendo **en peligro**: en combate o perseguido |
| Nadar | Fuerza | cruzar lagos, ríos y el mar | nadando |
| Marinero | Sabiduría | subir a una embarcación en el agua y mantenerla derecha con oleaje (sin volcar); rema más rápido y ayuda más a remar | subiendo a bordo y remando con oleaje (el mar, o con lluvia o nieve); a bordo de pasajero, mirando (la mitad) |
| Trepar | Fuerza | subir a los árboles | trepando |
| Esconderse | Destreza | que no te vean ni te oigan en sigilo | estando oculto mientras alguien intenta descubrirte |
| Juego de manos | Destreza | quitarle cosas a otro jugador (tecla `r`, robar) | robando |
| Leñador | Fuerza | talar árboles más rápido y con menos fallos | talando |
| Minero | Fuerza | picar roca y montaña más rápido y con menos fallos | picando |
| Supervivencia | Sabiduría | vivir del campo: fabricar a mano (pedernal, fogatas, remedios, caña, trampas), encontrar carnada, plumas, semillas y hierbas al inspeccionar una casilla, despiezar cadáveres, pescar, atrapar bichos para carnada, revisar trampas, curar, recolectar miel | fabricando (`C`), inspeccionando (`e`), despiezando y recolectando (`c`), pescando (caña empuñada + `f`), atrapando bichos (moverte contra ellos), revisando trampas |
| Cocina | Sabiduría | asar, moler grano, hornear pan, cocer arroz, guiso | cocinando (`C`) |
| Cervecería | Sabiduría | preparar cerveza e hidromiel en el barril | preparando el barril (mirar → `Enter`) |
| Percepción | Sabiduría | ver y oír al que se esconde, notar al ladrón y ver más lejos a oscuras | tirando para descubrir a alguien escondido o que te roba |
| Curtidor | Inteligencia | curtir pieles y hacer cosas de cuero (correas, honda, armadura de cuero) | fabricando sus recetas (`C`) |
| Carpintero | Inteligencia | tablas, muebles, cofres, puertas, muros y suelos de madera | fabricando y construyendo (`C`), desmontando lo de madera (`c`) |
| Mampostero | Inteligencia | bloques de piedra, muros, suelos, columnas; colocar puertas | fabricando y construyendo (`C`), desmontando lo de piedra (`c`) |
| Herrero | Inteligencia | fundir barras, forjar herramientas, armas y armaduras, puntas de flecha, balas de honda, joyería | fundiendo y forjando (`C`) |
| Flechero | Inteligencia | arcos, ballesta, flechas y virotes de hueso, hierro y acero | fabricando sus recetas (`C`) |
| Trampero | Inteligencia | cavar fosos y fosos con estacas que atrapan a personas y animales; cuanto mejor la tirada, más difícil verlos | cavándolos (`B` → Trampas) |
| Montar | Destreza | subir a una montura y no caerse al recibir daño | montando y galopando en peligro |
| Trato con animales | Carisma | domesticar animales, mantener tus mascotas y que te obedezcan | dándoles de comer y dándoles órdenes |
| Demolición | Fuerza | demoler lo que construyó otro (muros, puertas, muebles): más daño por golpe y golpes más seguidos | demoliendo (`c` hacia algo que no es tuyo) |

- **El rango** sube con la XP de la habilidad: rango 2 con 1000 XP, 3 con 3000, 4 con 6000, 5 con 10 000… hasta el 20 (190 000). Subir los primeros rangos es rápido; los últimos cuestan mucho más.
- **La tirada**: d20 + rango + modificador de la característica. En Esconderse y Juego de manos, la armadura y el escudo restan su penalizador.
- **Lo fácil no enseña**: cada intento da XP según lo difícil que era (lo que necesitabas sacar en el d20, hasta 20). Si no podías fallar, no aprendes nada; si fallas, aprendes la mitad. Pegarle a algo indefenso o correr por el campo sin peligro no sirve para entrenar.
- **Percepción** hace de Avistar y Escuchar: es tu rango de Percepción + tu modificador de Sabiduría. Quien ya jugaba antes de que existiera la recibió con la mitad de su nivel como rangos (su percepción no bajó).

### Oficios: talar y picar
- Pulsa **`c`** y una dirección junto a un árbol (`T`, `A`), una roca (`O`), la montaña (`^`) o una veta (`%`, `$`, `*`). Necesitas **llevar** la herramienta (no hace falta empuñarla): un **hacha** (hachuela o hacha de batalla) para talar y un **pico** (ligero o pesado) para picar.
- El trabajo lleva un tiempo que se ve en la barra (`[TALANDO 12 s]`). **Moverte o pelear lo interrumpe.** Cuantos más rangos tengas en el oficio, más rápido: con rango 5 tardas la mitad, con rango 20 la quinta parte.
- Al terminar tiras d20 + rango + Fuerza contra la dificultad. Si sale, lo obtenido **cae a tus pies** (recógelo con `g`); si falla, puedes volver a intentarlo (no pierdes nada, solo el tiempo y el cansancio).
- Cada recurso es de un **grado** (su dificultad, como al fabricar): de novato lo fácil (pino, acacia, piedra, carbón, cobre), de aprendiz el roble, el hierro y la cumbre, de experto la plata y el oro, de maestro las gemas. Lo de un grado más alto que el tuyo casi nunca sale.

| Qué | Oficio | Dificultad | Tiempo (sin rangos) | Obtienes | Queda |
|---|---|---|---|---|---|
| Conífera (`A`, verde) | Leñador | 10 (novato) | 12 s | 3 troncos de pino (madera blanda) | musgo |
| Roble (`T`, verde oscuro) | Leñador | 17 (aprendiz) | 15 s | 3 troncos de roble (madera dura) | hierba |
| Acacia (`T`, verde amarillento) | Leñador | 10 (novato) | 12 s | 2 troncos de acacia (madera dura) | pasto seco |
| Roca | Minero | 10 (novato) | 8 s | 1 roca | la roca aguanta unas 3 extracciones |
| Montaña / cumbre nevada | Minero | 10 / 17 (novato / aprendiz) | 15 s | 1 roca | suelo de piedra: **abres un túnel** |
| Veta de carbón (`%` gris) | Minero | 10 (novato) | 18 s | 2 trozos de carbón | aguanta unas 6 extracciones |
| Veta de cobre (`%` verde) / de hierro (`%` óxido) | Minero | 10 / 17 (novato / aprendiz) | 18 s | 1 mineral | unas 5 extracciones |
| Veta de plata (`%` blanco) | Minero | 22 (experto) | 18 s | 1 mineral de plata | unas 4 extracciones |
| Veta de oro (`$` amarillo) | Minero | 22 (experto) | 18 s | 1 mineral de oro | unas 3 extracciones |
| Veta de mithral (`%` celeste) / de adamantina (`%` verde azulado) | Minero | 27 (maestro) | 18 s | 1 mineral | solo en las cumbres nevadas, muy raras; unas 3 y 2 extracciones |
| Tejo (`♠` verde, entre las coníferas de la taiga) / fresno (`T` verde claro, entre los robles del bosque) | Leñador | 22 (experto) | 15 s | 2 troncos de tejo / 3 de fresno | sus suelos |
| Madera oscura (`♣` morado, rara, en los bosques viejos) | Leñador | 27 (maestro) | 18 s | 2 troncos de madera oscura | hierba |
| Granito (`^` rosado) / mármol (`^` crema), en manchas grandes dentro de montañas y cumbres | Minero | 22 / 27 (experto / maestro) | 18 / 20 s | 2 trozos | suelo de piedra |
| Vena de gemas (`*` rosa) | Minero | 27 (maestro) | 18 s | 1 gema en bruto (granate, esmeralda o, rara vez, diamante) | unas 2 extracciones |

- **Vetas**: están **dentro de las montañas**, así que para encontrarlas hay que abrir túneles. El carbón es lo más común; el oro abunda más en las cumbres nevadas y las gemas solo están ahí.
- **Madera**: cualquier tronco sirve donde una receta pide "troncos" (fogata, caña, carbón…). El roble y la acacia son **madera dura**, más difícil de talar: más adelante algunas recetas la pedirán.

- Lo talado y lo picado **no vuelve a crecer**. Como siempre, lo fácil deja de enseñar: cuando los árboles ya no te dan XP, toca picar montaña.

### Despiezar (Supervivencia)
- Un animal muerto deja su **cadáver**. Pulsa **`c`** y la dirección del cadáver (o `.` si está a tus pies) para **despiezarlo**; si lo llevas encima (un pez que pescaste, por ejemplo), ábrelo en el inventario y pulsa `c` en su ficha: necesitas llevar un **cuchillo de cazador** (+2) o una **daga** (más lenta y −2).
- Tarda según su tamaño (diminuto 3 s, pequeño 6 s, mediano 15 s, grande 30 s, menos con más rangos) y tiras d20 + Supervivencia + Sabiduría contra 8 / 10 / 12 / 15. Si sale, a tus pies caen la **carne** de la especie, **piel** y **hueso**; si falla, la mitad de la carne y la piel se arruina.
- Los cadáveres grandes pesan mucho (un oso, 600 lb): despiézalos donde caen.

### Mirar, leer la zona e inspeccionar
- **Mirar** (`x`): a la derecha aparece la lista de lo que ves, del más cercano al más lejano, con su distancia y dirección. Mueve el cursor con las teclas de dirección, o salta de uno a otro con `Tab`/`Espacio` (el cursor se queda sobre el elegido aunque se mueva; elegirlo así lo deja de **objetivo**). **`a`** ataca y **`p`** autodispara ya mismo a quien está bajo el cursor (§6, Ataque automático): arriba de esa lista se describe la casilla del cursor (el terreno y qué se puede hacer en él, quién está y cómo —huye, avisa, hostil, herido en el suelo, nadando…— y qué hay en el suelo). **`Enter` sobre una casilla abre lo que puedes hacer ahí** según lo que haya: recoger, talar, picar o cortar juncos, despiezar, revisar una trampa, avivar una fogata, tender una nasa o la red, inspeccionar, pescar en esa agua, construir o colocar algo ahí (fogata, muro, cofre…), demoler o desmontar, reparar, abrir un cofre o una puerta, darle de comer a un animal, soltar algo ahí, robar a alguien, moverte contra un animal (atrapa un bicho; con modo combate, ataca), **atacarlo** o simplemente **ir hasta ahí**. Sobre tu mascota, además, todas sus acciones (montar, silla, alforjas, ordeñar, órdenes…). **Las teclas de acción funcionan sobre el cursor**, sin abrir el menú: `g` recoger, `c` trabajar (talar, picar, recoger lo suelto, despiezar, desmontar), `o` abrir o cerrar (cofre, puerta, carga), `G` agarrar o arrastrar, `e` inspeccionar, `f` pescar, `F` arrojar o enlazar, `T` hablar, `r` robar, `d` soltar algo ahí, `D` soltar el lazo, `m` tus mascotas (y, sobre tu mascota, sus mayúsculas de `m`); si está lejos, vas y lo haces. En el menú de `Enter`, cada acción usa **esa misma letra** (las que no tienen tecla toman las letras libres). **`/` cambia la vista de la lista**: todo, **seres** (animales y gente), **en el suelo** (montones), **recursos** (árboles, vetas, ramas, piedras y plumas sueltas, juncos…: las 30 casillas más cercanas donde se trabaja) y **vehículos**; las vistas vacías se saltean, `Tab` salta solo entre lo de la vista elegida y la última vista se recuerda. **`x` otra vez te lleva caminando hasta el cursor** (con `X`, mirar lejos, lo mismo con `X`); sobre ti, solo cierra. `Esc` sale sin moverte. Mirar no gasta tiempo.
- **Mirar lejos** (`X`): igual que mirar, pero **el mapa sigue al cursor**, para recorrer lo que ves y lo que recuerdas más allá de la pantalla. `Esc` o `X` vuelve a centrarlo en ti.
- **Ir y hacer**: no hace falta estar al lado. Si eliges algo lejano (el menú lo agrupa como "A 8 m: vas y…"), tu personaje **camina solo** rodeando lo que no se pisa (no se mete en el agua honda ni trepa árboles) y lo hace al llegar; a un animal que se mueve lo sigue. Lo que hay que elegir (qué comida, qué recoger, qué construir) se elige antes de salir. Mientras vas, el destino **parpadea en amarillo** y la barra dice `[YENDO · n m]`. Caminar cansa como siempre. **Te detienes** si te mueves con una tecla, haces otra acción, pierdes de vista lo que seguías, un animal hostil va por ti o te atacan; si no hay camino, te avisa. También sirve en una casilla que solo recuerdas, para ir hasta ella.
- **Tareas en un área**: en mirar, **Shift + dirección** (`Shift+hjklyubn`, `Shift+flechas` o `Shift+numpad`) marca un rectángulo desde donde estaba el cursor (hasta 15×15 casillas), que se ve **en colores invertidos** para que se note. Con `Enter` eliges qué hacer en todas: talar, picar, recoger lo suelto, despiezar, revisar trampas, desmontar o demoler, reparar, inspeccionar, **arar**, construir o colocar (eliges una vez qué), sembrar (eliges una vez las semillas), regar, cosechar o recoger todo lo del suelo. El menú dice en cuántas casillas se puede. Tu personaje va a la más cercana, la hace y sigue con la próxima; si falla la tirada de un oficio, lo vuelve a intentar. Las casillas que faltan se ven tenues en el mapa y la barra dice `[ÁREA · qué · n casillas]`. **Se corta** con lo mismo que ir y hacer (moverte, otra acción, que te ataquen, un animal hostil, no haber camino), al agotarte y con **cualquier aviso** (te falta la herramienta, las semillas o el agua, llevas demasiado peso, ya no hay nada ahí…). Mover el cursor sin Shift, `Tab` o `Esc` sueltan el área. Al pie de la lista de mirar se recuerdan las dos teclas: `x` (ir hasta el cursor) y Shift + dirección (elegir un área).
- **Atacar desde mirar**: enciende el modo combate si estaba apagado, va hasta el animal o la persona y **lo sigue atacando** mientras lo vea, aunque huya, hasta que cae. La barra dice `[PERSIGUIENDO · nombre]` y él parpadea. Lo dejas si te mueves con una tecla, haces otra cosa o lo pierdes de vista. A tu mascota no la ataca.
- **A distancia desde mirar**: con un arco, ballesta u honda empuñados (y munición), **atacar** dispara: se acerca hasta tenerlo a tiro y **a la vista** (si hay un árbol o una roca en medio, se corre hasta verlo) y dispara cada asalto, siguiéndolo, hasta que cae; se detiene si te quedas sin munición, lo pierdes de vista o te mueves. Si llevas un lazo, **enlazarlo** se acerca y lo lanza una vez. **Arrojar algo** te deja elegir qué (una jabalina, una red, carne para atraer a un animal…) y lo lanza una vez, también a una casilla vacía. **Robar** a otro jugador también va hasta él y lo intenta (si vas en sigilo, te acercas en sigilo).
- **Autoexplorar** (`O`): como en DCSS, tu personaje camina solo hacia lo que todavía no has visto, rodeando lo que no se pisa. El destino parpadea y la barra dice `[EXPLORANDO]`. **Se detiene** si ves un animal hostil, si te atacan, si aparece algo interesante que no habías visto (objetos en el suelo, gente, la ciudad, una ermita, algo construido, una veta), si empeora tu estado (te da hambre o sed, te cansas, enfermas o te quedan menos de la mitad de los PG), a los 200 pasos o si no queda nada por explorar a tu alcance; también si te mueves, haces otra cosa o pulsas `O` otra vez. Lo que ya veías al pulsar `O` no te detiene. Recuerda lo que exploraste mientras sigas conectado (y solo cerca: lo muy lejano lo olvida). Cansa un poco por paso, además de la carga.
- **Mascotas lejos**: en `m`, lo que pide estar a su lado (montarla, la silla, las alforjas, ordeñar o esquilar, atarla, entrenarla) ya no hace falta hacerlo a su lado: vas hasta ella y lo haces.
- **Leer la zona** (`E`, antes `X`): siempre te dice el **bioma**, el clima y el **agua cercana** (mar, lago, río, arroyo, charco), y te cuenta en palabras **qué hay a tu alrededor** (hasta 8 casillas): a quién ves y hacia dónde ("al norte (desde 6 m): el ciervo (×3)"). Además usas tu **Percepción**: por cada animal o persona **oculta** a la vista tiras Percepción **+5** contra su Esconderse (como en el sigilo, pero prestando atención) y, si ganas, **lo descubres** ("¡Descubres a la víbora, que se ocultaba al noreste, a unos 4 m!") y desde entonces lo ves; y por cada uno que **no ves** (detrás de un muro, a oscuras) tiras Percepción +5 contra 10 (más su Moverse sigilosamente si va en sigilo): si sale, lo **oyes** sin saber qué es ("Oyes algo grande al este, a unos 7 m"; "pasos de alguien" si es una persona). Cada tirada entrena Percepción. Y tiras d20 + Supervivencia + Sabiduría contra 10: si sale, sabes qué animales y bichos viven aquí y si **abundan**, **hay**, **escasean** o **casi no queda** ninguno (lo que se ha cazado se nota), y qué **carnada** se encuentra en tu casilla. Gasta un asalto y cansa un poco.
- **Inspeccionar** (`e` y una dirección, o `.`/`5` para tu casilla): pasas unos segundos (6 s sin práctica, menos con rangos de Supervivencia) revisando la casilla. Moverte o pelear lo interrumpe. Si alguien está **escondido** ahí o en una casilla de al lado, tiras Percepción contra su Esconderse con **+10** (buscas a fondo, más fácil que leyendo la zona) y, si ganas, lo descubres; entrena Percepción. Y quizá encuentras **carnada** o algún **material** (una pluma, una rama que sirve de tronco, una piedra): tiras d20 + Buscar + Inteligencia contra la dificultad de lo que haya.
- **Supervivencia de campo** (grados):
  - **Botín**: si tu tirada de Supervivencia al inspeccionar o al despiezar **supera la dificultad por 5 o más**, sacas **1 más** de lo encontrado o de carne por cada 5 (hasta +3).
  - **Huellas** (como el rastreo del modo aventura de Dwarf Fortress): leer la zona (`E`) también lee las **huellas de lo que no ves**, con la misma tirada: el registro dice qué es (la especie; de la gente, solo «una persona», nunca quién), hacia dónde queda, a qué distancia aproximada y si es peligroso. Llegas más lejos cuanto mejor es tu grado: 12 casillas de novato, 20 de aprendiz, 28 de experto, 36 de maestro. Es más fácil en **barro, nieve, arena o musgo**, más difícil en **piedra o hielo**, con bichos pequeños o lejos.
  - **Las pisadas se dibujan en el suelo**: `'` las de los bichos pequeños, `"` las de los demás, en **amarillo**, más vivo cuanto más frescas (más apagado cuanto más viejas). Se ven las últimas 6 pisadas de novato, 10 de aprendiz, 15 de experto y 20 de maestro (de la última media hora), y se borran a los 2 minutos: **síguelas** y vuelve a leer la zona para ver las nuevas. **Mirar** una (`x`) dice de quién es, hacia dónde iba y si es fresca, reciente, vieja o muy vieja. En el agua no quedan huellas, ni de los peces ni de los bichos de carnada.
  - **Leer animales**: al mirar (`x`) un animal salvaje ves su **grado de doma**; con Supervivencia 5 o más (tomando 10: 15) también su **temperamento** (asustadizo, territorial, depredador…), y con 10 o más (20) si está **hambriento**.

| Dónde | Qué puedes encontrar |
|---|---|
| hierba (bosque) | gusanos, caracoles, alguna pluma |
| pasto (pradera) | gusanos, alguna mariposa, alguna pluma |
| flores | mariposas, gusanos |
| pasto seco (sabana) | poco: algún gusano, mosca o piedra |
| musgo (taiga) | gusanos, caracoles |
| junto a un árbol, conífera o acacia | caracoles, moscas, alguna rama (tronco), alguna pluma (no bajo la acacia) |
| barro (pantano) | gusanos, caracoles, alguna rana |
| juncos | caracoles, ranas, moscas |
| orilla de agua dulce (lago, río, arroyo, charco) o el agua misma | camarones, caracoles, ranas, gusanos |
| orilla del mar o el mar | mejillones, cangrejos, camarones |
| arena, nieve, tierra de un paso | alguna piedra |
| hielo, roca | nada |

| Carnada | Dificultad para encontrarla |
|---|---|
| piedra | 6 |
| gusano | 8 |
| rama (tronco) | 10 |
| pluma | 12 |
| caracol, mejillón | 10 |
| camarón | 12 |
| rana, cangrejo | 13 |
| mosca, mariposa | 14 |

- **Atrapar**: algunos bichos andan a la vista y huyen si te acercas: **ranas** (`'` verde, junto al agua dulce y en el pantano), **cangrejos** (`x` rojo, en la costa), **mariposas** (`` ` `` rosa, en praderas y bosques) , **moscas** (`` ` `` gris, en pantanos y sabanas) y **abejas** (`` ` `` amarillo, junto a los panales de bosques y praderas). Acércate y **muévete contra él** (sin modo combate; con el modo combate lo atacas): tiras d20 + Supervivencia + Sabiduría contra su CA de toque (ranas y mariposas 16, cangrejos 14, moscas y abejas 18). Si sale, va a tu inventario como carnada; si no, se escapa. Gasta un asalto y cansa un poco.
- La **carnada** no se pudre y se apila. Sirve para pescar (ver abajo).

### Pesca
- Necesitas una **caña de pescar** (viene con el pescador, o fabrícala con `C`: 1 tronco y 2 fibras) y **carnada**. También puedes pescar sin empuñarla, con solo llevarla: mira el agua (`x`) → `Enter` → pescar ahí. Pegar con la caña en la mano es un arma improvisada (−4 al ataque, 1d6).
- **Empuña la caña** (`w`; ocupa las dos manos) y pulsa **`f`**: si llevas varias carnadas, eliges cuál; después apuntas el anzuelo a una casilla de **agua** que veas, a **6 casillas o menos** (el cursor empieza en la más cercana). Se pesca en el mar, lagos, ríos, arroyos, vados y charcos.
- Espera. La barra muestra `[PESCANDO · carnada]` y el anzuelo parpadea. Si a un pez le gusta tu carnada, **lo ves salir de su escondite y nadar hasta el anzuelo** (`[PESCANDO · ¡ALGO SE ACERCA!]`). Al llegar, **pica**: tiras d20 + Supervivencia + Sabiduría contra la dificultad del pez.
  - Si sale, el pez va a tu inventario (entero: **despiézalo** con un cuchillo, `c`, para sacar pescado).
  - Si falla, se suelta y huye. **La carnada se gasta** en los dos casos.
  - Si en un minuto no pica nada, recoges el sedal y **conservas la carnada**: prueba otra carnada u otra agua.
- **Moverte, pelear o trabajar recoge el sedal.** Pescar cansa poco.
- **Cada pez tiene sus gustos y su agua**:

Cada pez es de un **grado** y su dificultad es la del grado: novato 10, aprendiz 17, experto 22, maestro 27. El mensaje de la picada dice de qué grado era.

| Pez | Dónde vive | Carnada que le gusta | Grado (dificultad) | Tamaño |
|---|---|---|---|---|
| Perca | lagos y ríos (lagos, bosque, pradera) | gusano, mosca, camarón | novato (10) | diminuto |
| Trucha | ríos y arroyos (bosque, pradera, taiga, tundra, pasos) | gusano, mosca, mariposa, abeja | novato (10) | diminuto |
| Carpa | lagos, charcos y ríos (lagos, bosque, pradera, sabana, pantano) | gusano, caracol | novato (10) | pequeño |
| Caballa | mar | camarón, mejillón | novato (10) | diminuto |
| Salmón | ríos y arroyos fríos (taiga, tundra, glaciar, pasos) | camarón, mosca | aprendiz (17) | pequeño |
| Bagre | lagos, charcos y ríos (lagos, pradera, sabana, desierto, pantano) | gusano, rana, camarón | aprendiz (17) | pequeño |
| Anguila | lagos, charcos y ríos (lagos, bosque, pantano) | gusano, camarón | aprendiz (17) | diminuto |
| Lucio | lagos y ríos (lagos, taiga, pantano) | rana, mosca | aprendiz (17) | pequeño |
| Lubina | mar | cangrejo, camarón | aprendiz (17) | pequeño |
| Bacalao | mar | mejillón, cangrejo | aprendiz (17) | pequeño |
| **Esturión** | lagos y ríos (lagos, taiga, tundra) | gusano, caracol, camarón | experto (22) | pequeño: 3 pescados y un **tarro de caviar** (un manjar caro) |
| **Atún** | mar, escaso | camarón, cangrejo | maestro (27) | mediano: 4 pescados |

- Los peces se ven en el agua poco profunda (arroyos, vados, charcos); en la profunda (mar, lagos, ríos) se esconden y solo los descubres si tienes buen ojo. **Leer la zona** (`E`) junto al agua te dice qué peces hay y si abundan.
- **Sobrepescar se nota**: cada zona tiene sus peces. Si sacas muchos, pican menos hasta que se recuperan.
- **Fibra**: corta **juncos** (`|`) con un cuchillo (`c` hacia ellos): 2 fibras, 4 s, dificultad 8 con Supervivencia. Queda barro. Fuera del pantano, de los **arbustos** y los **cactus** (ver «Cosas sueltas en el suelo» y «Qué hay en cada bioma»).

### Trampas: nasa, red y lazo
- Fabrica una **nasa** (2 troncos + 2 fibras) o una **red** (6 fibras) con `C` (las dos de aprendiz, dificultad 17). Después, con `C` → **Tender una nasa / Tender la red** (o desde su ficha del inventario, `C`), elige una casilla de **agua al lado tuyo** (mar, lago, río, arroyo o charco; no un vado, que es el paso del río). Tiendes con d20 + Supervivencia contra 5.
- La trampa queda en el agua (`0` la nasa, `#` celeste la red) y **sigue pescando mientras no estás**. Vuelve cuando quieras y **revísala** con `c` (3 s, Supervivencia contra 8): recoges lo atrapado y la trampa, y el agua queda libre.
- **Nasa**, además: cada 5 minutos tendida puede caer un **bicho de carnada** (60 %), hasta 6: en el mar, mejillones, cangrejos y camarones; en agua dulce, camarones, caracoles y ranas. Es la forma de juntar **carnada** sin buscarla.
- **Las trampas atrapan de verdad**: un pez o un animal que puede caer en ella tiene que **pasar por la casilla**. Las trampas los atraen (se acercan a veces si andan a 6 casillas o menos). Al pisarla, la presa tira **Reflejos** contra la dificultad de la trampa: si falla, **queda presa viva** (se la ve forcejear, `#`), y cada 5 minutos intenta soltarse: zafarse (su Destreza, o su Juego de manos si lo tiene) contra la misma dificultad, o romperla (su fuerza de presa) contra esa dificultad + 5, lo que le convenga. Cabe una presa por trampa. Al revisarla con `c` te llevas su cadáver.
  - **Nasa** (dificultad 10): peces de **novato** (perca, trucha, carpa, caballa).
  - **Red tendida** (dificultad 17): peces hasta **experto** (también el salmón, el bagre, el lucio o el esturión). El atún solo se saca con caña.
- **Trampa de lazo** (aprendiz, dificultad 17): 3 fibras + 1 tronco. Se tiende **en tierra** (`B` → Trampas: hierba, pasto, pasto seco, musgo, flores, tierra o nieve) y se ve como `^`; se puede pisar (a las personas no las atrapa). Caen **conejos y aves pequeñas** (gorrión, paloma, perdiz, cuervo, gallina; a veces un halcón o un búho).
- Cualquiera puede revisar una trampa ajena… y quedarse lo que haya.

### Supervivencia: fabricar, fogata y descanso
- **`C` fabricar** y **`B` construir** abren ventanas con **pestañas** (como en Cataclysm DDA): cámbialas con ←→, Tab o 4/6 del numpad; muévete con ↑↓ y elige con la letra o `Enter`. Arriba aparece primero lo que puedes hacer ya, después lo que te falta (en rojo) y al final lo que pide más rango (gris). Las trampas que se tienden (nasa, red y trampa de lazo) tienen su pestaña **Trampas** en los dos menús: en `C` se fabrican y en `B` se tienden. A la **derecha** de la lista, el **detalle** de la receta marcada (en pantallas angostas pasa abajo): habilidad y dificultad, junto a qué hay que estar, la herramienta y cada material con **cuánto llevas y cuánto hay cerca**.
- **Se usa lo que tengas cerca**: además de lo que llevas, valen los materiales y herramientas que estén **en el suelo o en cofres a 6 casillas o menos y a la vista** (se gasta primero lo tuyo). Así un taller con un cofre al lado funciona sin cargar nada.
- **Repetir**: `-` vuelve a fabricar lo último y `_` vuelve a construir lo último en la misma dirección (sirve para levantar un muro: das un paso y pulsas `_`).
- Fabricar o construir **lleva un rato** (la barra dice `[FABRICANDO n s]`, `[CURTIENDO n s]`…; más rangos, más rápido) y, como talar, **moverte o pelear lo interrumpe** y **cansa**. Al terminar tiras d20 + la habilidad de la receta contra la dificultad.

| Receta | Materiales | Dificultad | Si sale | Si falla |
|---|---|---|---|---|
| Pedernal | 2 piedras | 10 | 1 pedernal al inventario: es una **herramienta** para hacer fuego (fogatas, antorchas, lámparas) y no se gasta | pierdes 1 piedra |
| Remedio de hierbas | 2 hierbas medicinales, junto a una fogata | 10 | 1 remedio (contra la fiebre) | pierdes 1 hierba |
| Fogata | 3 troncos + 1 fibra (la yesca), con un pedernal encima (no se gasta) | 12 | enciendes una fogata en la casilla que elijas (libre y sin objetos, o sobre ceniza) | no pierdes nada |
| Avivar | 1 tronco | 5 | la fogata (o la ceniza) vuelve a arder 30 minutos | no pierdes nada |
| Asar carne | 1 carne cruda, junto a una fogata | 5 | 1 carne asada | se quema la carne |
| Caña de pescar | 1 tronco + 2 fibras | 10 | 1 caña al inventario | pierdes 1 fibra |
| Asar pescado | 1 pescado crudo, junto a una fogata | 5 | 1 pescado asado | se quema el pescado |
| Nasa | 2 troncos + 2 fibras | 17 (aprendiz) | 1 nasa al inventario | pierdes 1 fibra |
| Red | 6 fibras | 17 (aprendiz) | 1 red al inventario | pierdes 2 fibras |
| Cuerda | 8 fibras | 10 (novato) | 1 cuerda de 50 pies (10 lb; la pide el pozo) | pierdes 2 fibras |
| Tender una nasa / la red (Supervivencia) | 1 nasa / 1 red, junto al agua | 5 | queda tendida en el agua (§5, Trampas) | no pierdes nada |
| Trampa de lazo | 3 fibras + 1 tronco | 17 (aprendiz) | 1 trampa de lazo al inventario | pierdes 1 fibra |
| Tender una trampa de lazo | 1 trampa de lazo, en tierra | 5 | queda tendida en el suelo (§5, Trampas) | no pierdes nada |
| Red de cáñamo | 6 haces de cáñamo | 22 (experto) | 1 red arrojadiza más fuerte: escapar CD 24, romperla CD 29 (la común, 20 y 25) | pierdes 3 haces |
| Red de seda | 6 hebras de seda de araña | 27 (maestro) | 1 red arrojadiza, la más fuerte: escapar CD 28, romperla CD 33 | pierdes 3 hebras |
| Lazo de fibra | 4 fibras | 10 (novato) | 1 lazo de fibra (soltarse 14, agarre +0) | pierdes 2 fibras |
| Lazo de seda | 4 hebras de seda de araña | 27 (maestro) | 1 lazo de seda (soltarse 26, agarre +6) | pierdes 2 hebras |
| Remedio fuerte | 2 hierbas de sangre + 1 hierba medicinal, junto a una fogata | 22 (experto) | 1 remedio que suma +4 a la tirada de tratar | pierdes 1 hierba de sangre |
| Elixir de flor de luna | 1 flor de luna + 1 hierba medicinal, junto a una fogata | 27 (maestro) | 1 elixir que **cura sin tirada** | pierdes la flor de luna |

- Una fogata **arde 30 minutos** y queda en ceniza; avívala con un tronco para que siga. No se puede pisar.
- **Descansar** (`z`): en **cualquier lado** te sientas o te acuestas y **se te pasa el agotamiento**; **moverte, pelear o trabajar lo interrumpe**. Cuánto rinde depende de la **comodidad** del lugar, que también ayuda **sin apretar `z`** (estando quieto) y se ve en el panel (`COMODIDAD n (fuego, silla…)`). Cada punto suma: con 1 punto te recuperas el doble, con 2 el triple…
  - **Fuego** (+1): estar **dentro de la luz** de una fogata encendida o de un hogar.
  - **Silla** (+1): estar **sentado encima**; **+1 más si la silla está junto al fuego**.
  - **Saco de dormir** (+2) o **cama** (+3): **acostado encima** con `z`.
  - **Refugio** (+1): estar **dentro de un espacio cerrado** de hasta unas 400 casillas: una casa, un cuarto o una cueva tapiada. Cierran los muros, las columnas, las puertas (aunque estén abiertas), las rejas y la roca; un hueco, una cerca o una tranquera no. En la **taberna** de la ciudad, el hogar está en el centro del salón con las sillas a su luz.
  - Así, el suelo pelado descansa poco; una fogata, el doble (unos 3 minutos de 100 a 0); una cama junto al fuego dentro de una casa (5 puntos), muchísimo. **Arma el campamento**: la fogata en el medio y las sillas o los sacos a su luz.
- **Campamento**: descansando, si tienes **hambre o sed** tu personaje **come y bebe solo** lo que lleve: primero lo asado (carne, pescado, huevos), después el pan, el arroz, la leche, el nabo y la miel y, si no hay otra cosa, lo crudo (puede contagiarte la fiebre); para la sed, un trago de agua o de leche (nunca la cerveza). **Sin hambre ni sed te curas 6 veces más rápido** (tu nivel en PG cada 10 s, fuera de combate); **con hambre o sed el descanso no cura**. La barra muestra `[CAMPAMENTO]` o `[DESCANSANDO · CON HAMBRE: NO CURAS]`.

### Hambre y sed
Tu personaje **pasa hambre y sed** mientras juegas (desconectado no corre). Las ves en la hoja (`@`) de 0 a 100 y en la barra cuando ya importan.
- **Ritmo**: hacen falta unas **2 comidas y 4 tragos por día de juego** (el hambre aparece en 1 hora de juego real y la sed en media hora).
- **Con hambre o con sed** (50, `[HAMBRE]` / `[SED]`): **no te curas solo** (ni descansando) y **todo te cansa el doble**.
- **Famélico o deshidratado** (80, `[FAMÉLICO]` / `[DESHIDRATADO]`; tu `@` alterna con `%` y los demás lo ven): cada 5 minutos tiras **Constitución** (el hambre tarda el doble que la sed en llegar ahí, pero después aprieta igual) (cada vez más difícil; la dote Aguante ayuda). Si fallas pierdes **1 punto de Constitución**, y **si llega a 0 mueres**. Lo perdido vuelve como el daño del veneno (1 punto por día de juego, más rápido descansando), pero solo sin hambre ni sed.
- **Comer**: desde el inventario (`i` → la comida → `e`). Cada comida quita lo que dice su ficha: carne asada 50, carne cruda 35, pescado asado 30, pescado crudo 20, huevo asado 20, huevo 15, leche 25 (y 50 de sed). Lo crudo puede contagiarte la fiebre: ásalo en una fogata. Sin hambre no comes («No tienes hambre»).
- **Beber**: mira el agua (`x`) → `Enter` → **beber** (si está lejos, vas solo): ríos, lagos, arroyos, vados, el foso y la **fuente** de la plaza. Te quita toda la sed. **El agua del mar no se bebe.**
- **Odres y baldes**: para viajar lejos del agua, lleva agua. Se bebe **de a un trago** (cada trago de agua quita 60 de sed; hacen falta unos 4 al día). Al **odre** le caben **2 tragos** (medio galón, como en D&D; todos empiezan con uno vacío; lo vende y lo cose el curtidor) y al **balde**, **12** (3 galones; lo hace y vende el carpintero). Cada trago pesa 2 lb. Se llenan en el agua dulce desde mirar → `Enter` → **llenar de agua tus odres y baldes** o desde su ficha (`L`, pide la dirección): los vacíos y los de agua a medias, todos los que puedas cargar. Vacío te queda el recipiente. Cada uno lleva un solo líquido (agua, leche, cerveza o hidromiel) y el inventario dice cuántos tragos le quedan.
- Mientras estás **preso** la ciudad te da de comer: no pasas hambre ni sed. Al **volver a la vida** empiezas sin hambre ni sed.

### Cocina, barril y cerveza
- **Cocina** es una habilidad propia (Sabiduría): asar, moler, hornear y cocer la entrenan. **Cervecería** (Sabiduría) es la del barril.
- **Molino de piedra**: dos piedras y una palanca. Lo construye el **Mampostero** (`B` → Fuego y estaciones → *Molino de piedra*: 2 bloques de piedra y un mango, con cincel). Junto a él, `C` → *Moler trigo* (o mirar el molino → `Enter`): 1 haz de trigo da 2 sacos de harina; también se muele **cebada** (1 haz → 2 sacos), **arroz** (1 saco → 1 saco de harina) y **alfalfa** (2 manojos → 1 saco). Toda harina sirve para el pan.
- **Pan**: junto a una fogata, `C` → *Pan*: 2 sacos de harina y **1 trago de agua** (de un odre o balde que lleves) dan 2 hogazas. El pan quita mucha hambre y **tarda días en ponerse feo**: es la comida para viajar lejos.
- **Guiso**: junto a una fogata, `C` → *Guiso* (Cocina, dificultad 12): 1 trozo de carne, 1 nabo, 1 manojo de hierbas y **2 tragos de agua** dan 2 cuencos de guiso. Es lo que más llena y además quita algo de sed, pero se pone feo en pocas horas. El tabernero también lo cocina y lo vende.
- **Arroz cocido**: junto a una fogata, 1 saco de arroz y 1 trago de agua dan 2 cuencos.
- **La cocina por grados**: lo de arriba es de **novato**. Junto a una fogata:
  - **Pastel de carne** (aprendiz, dificultad 17): 2 sacos de harina, 1 trozo de carne y 1 trago de agua dan 2 pasteles; llenan más que el pan y duran un día de juego.
  - **Queso** (experto, 22): **4 tragos de leche** (de tus odres) dan 2 quesos, que casi no se pudren. Si fallas, se te cortan 2 tragos.
  - **Banquete** (maestro, 27): 2 trozos de carne asada, 2 hogazas de pan, 1 queso y 1 pizca de **azafrán** dan **4 platos** que quitan casi toda el hambre y bastante sed. Si fallas, pierdes el queso y el azafrán.
- **Barril**: lo hace el Carpintero (mesa de carpintero) y lo colocas (`B` → *Colocar barril*). Guarda **160 tragos** (40 galones) de **un solo líquido**. Mirándolo (`x` → `Enter`, también de lejos):
  - **echar tu agua (o tu cerveza, tu hidromiel) al barril**: vacía en él tus odres y baldes de ese líquido (la leche no: se agria);
  - **llenar tus odres y baldes del barril**: los vacíos y los que tienen lo mismo a medias.
  - Cualquiera puede echar y sacar, como de un cofre. Mirar el barril dice qué tiene y cuánto (y se ve del color del líquido). Si lo desmontas, se derrama.
- **Cerveza e hidromiel**: con agua en el barril (de cualquiera: el trabajo es libre) → mirar → *preparar cerveza* (1 haz de **cebada** cada 8 tragos de agua) o *preparar hidromiel* (1 tarro de **miel** cada 8 tragos). Cada bebida es de un grado: **cerveza** de novato (10), **hidromiel** de aprendiz (17), **cerveza fuerte** de experto (22: **2** haces de cebada cada 8 tragos) y **aguardiente** de maestro (27: **3** haces de **trigo** cada 8 tragos). Tiras **Cervecería** contra su dificultad: si sale, el barril **fermenta dos días de juego** (parpadea) y queda lleno de la bebida; si falla, pierdes 1 cebada o 1 miel y el agua sigue ahí.
- **Venenos** (Cervecería): con agua en el barril → mirar → *preparar veneno*: cada 8 tragos de agua, **1 rana, 1 manojo de hierbas y 1 trozo de pescado** (el doble y el triple en los grados altos). Fermenta como la cerveza, y el grado de Cervecería da la fuerza:
  | Veneno | Grado | Fortaleza | Al recibirlo | Al minuto |
  |---|---|---|---|---|
  | veneno | novato | CD 11 | −1d3 Fuerza | −1d3 Fuerza |
  | veneno fuerte | aprendiz | CD 13 | −1d6 Constitución | −1d6 Constitución |
  | veneno muy fuerte | experto | CD 18 | −1d6 Fuerza | −2d6 Fuerza |
  | veneno mortal | maestro | CD 20 | −1d6 Constitución | −2d6 Constitución |
  - **Beberlo** (`e`, de a un trago) te envenena como un golpe: Fortaleza contra su dificultad, y otra tirada al minuto. **Untar** (`U` en la ficha del odre de veneno, o en la del arma, la munición o la comida): un trago unta **un arma** cuerpo a cuerpo o arrojadiza, **una pila de munición** o **una comida o bebida**. Se gasta en el **primer golpe que acierta** (o en el primer bocado o trago). Si al untar sacas un 1, te envenenas tú.
  - **Comida y bebida envenenadas**: quien va a comerlas tira su mejor habilidad entre **Cervecería, Percepción y Supervivencia** contra la dificultad del veneno; si lo nota, no la come y queda avisado (en su ficha dice «untado»). Si no, se envenena. Los animales que comen del suelo no lo notan: sirve de **cebo**.
  - **Antídoto** (Cervecería de aprendiz): con agua en el barril → *preparar antídoto*: cada 8 tragos de agua, **1 manojo de hierbas y 1 tarro de miel**. Fermenta como la cerveza. Un trago te da **+5 a la Fortaleza contra venenos durante una hora de juego**, también contra la segunda tirada de un veneno que ya llevas (en la barra: `ANTÍDOTO`). Tómalo antes de untar o de comer algo dudoso, o apenas te envenenen.
  - Lo que sabes envenenado (porque lo untaste o lo notaste) **no se te olvida**: sigue marcado «untado» aunque salgas del juego.
  - La **víbora** despiezada da una **glándula de veneno** (una dosis de su veneno, CD 11, −1d6 Constitución) para untar. Su mordida también envenena a los animales.
  - **Venenos de araña y de ettercap**: cada glándula es una dosis para untar, o se fermenta en el barril (con agua) junto con **bichos** (cualquier carnada de tierra: gusano, caracol, mosca, mariposa o abeja) y rinde 8 dosis. Los de araña quitan **Fuerza** (cuesta más romper una red) y el del ettercap **Destreza** (cuesta más zafarse, y baja tu defensa):
    | Veneno | Grado | Cada 8 tragos de agua | Fortaleza | Al recibirlo | Al minuto |
    |---|---|---|---|---|---|
    | veneno de araña | aprendiz | 1 glándula de araña + 2 bichos | CD 12 | −1d4 Fuerza | −1d4 Fuerza |
    | veneno de araña grande | experto | 1 glándula de araña grande + 2 bichos | CD 13 | −1d6 Fuerza | −1d6 Fuerza |
    | veneno de ettercap | maestro | 2 glándulas de ettercap + 2 bichos | CD 15 | −1d6 Destreza | −2d6 Destreza |
    - El antídoto y el sacerdote sirven también contra estos. La araña tejedora anda suelta por los bosques (ver «Las arañas monstruosas»); la grande y el ettercap viven en la **madriguera del ettercap** (bosque templado, segundo anillo; ver «La madriguera del ettercap»).
- **Miel**: hay **panales** silvestres (`¤` amarillo, con **abejas** volando alrededor) en algunos bosques y praderas. Junto a uno, `c` → **recolectar** (Supervivencia contra 12): 2 tarros de miel, y el panal queda vacío dos días de juego. La miel se come (quita poca hambre) y no se pudre.
- **Beber cerveza o hidromiel** (`e`, de a un trago): quita la sed, pero cada trago pide una tirada de **Fortaleza** (contra 10, +2 por cada trago que tomaste en la última hora; la **cerveza fuerte** suma +3 y el **aguardiente** +6: emborrachan mucho más). Si fallas quedas **ebrio** (−2 a Destreza, Sabiduría e Inteligencia, pero +2 a la Voluntad: el coraje de taberna). Si vuelves a fallar, **mareado**: además no puedes correr y tienes −2 al ataque. Se te pasa a la media hora del último fallo. Se ve: `[EBRIO]`/`[MAREADO]` en la barra y tu `@` alterna con `¿`.
- **La taberna** vende pan y arroz cocido, y compra trigo, cebada, arroz, harina, miel y odres o baldes de cerveza e hidromiel (el agua no): con lo que le vendes hornea el pan y cuece el arroz.
- **Los barriles del tabernero**: junto a su cofre hay dos barriles, uno de **cerveza** y otro de **hidromiel**. La bebida que le vendes la vacía en ellos (te paga el recipiente y cada trago; él se queda el recipiente vacío). Mirando al tabernero (`x` → `Enter`):
  - **pedir un trago en la barra**: lo bebes ahí mismo, sin recipiente;
  - **que te llene los odres y baldes**: los vacíos y los que tienen lo mismo a medias, tantos tragos como puedas pagar.
  - Se paga **por trago**: cerveza 10 pc, hidromiel 16 pc. Si el barril se vacía, no tiene qué servir: la taberna depende de los cerveceros.
  - Los barriles son **suyos**: sacar de ellos es **robo** (la guardia te arresta). Echarles bebida sí se puede (es un regalo), pero solo la de cada barril.

### Clima
El clima cambia cada **cuarto de día de juego** (media hora) y es el mismo en toda una región (unos 768 m). Depende de la tierra: en el pantano llueve seguido, en el desierto casi nunca y en la tundra, la taiga y las montañas nieva.
- **Se ve**: gotas (`'`) o copos (`*`) cayendo sobre el mapa y `[LLUEVE]`/`[NIEVA]` en la barra. Leer la zona (`E`) dice el clima.
- **Lluvia**: riega lo sembrado (no hace falta el odre). Apaga las fogatas: si estás a 2 casillas o menos, intentas protegerla (Supervivencia contra 15).
- **Nieve**: puede helar los cultivos que no están maduros (la mitad de las veces); el **nabo** aguanta la helada. Si se te hiela uno, te enteras.
- **Frío**: bajo la nieve (y siempre en el glaciar y la montaña nevada), lejos de una fogata, cada cuarto de hora tiras **Fortaleza** contra 15 (+1 por cada tirada anterior seguida). Si fallas, te cansas. Con 5 rangos de Supervivencia sumas +2: sabes resguardarte.
- **Calor**: en el desierto (salvo que llueva) la misma tirada; si fallas, tienes más sed (el doble de lo normal). Lleva agua.

### Día y noche
Un **día de juego dura 2 horas reales**: cada hora del juego son 5 minutos. La hora y si es de día o de noche están en el panel, debajo de tu posición (`21:30 noche`).
- **Noche**: de las 21 a las 5. **Amanece** de 5 a 6 y **atardece** de 20 a 21: la luz cambia de a poco.
- **De noche** el mapa se oscurece: el terreno que ves se ve tenue, con luz de luna. Alumbran el fuego (fogata y hogar a 5 casillas, la fragua a 3, el horno y la carbonera a 2); su luz titila y no atraviesa los muros.
- **A oscuras no se ve a nadie de lejos**: ves el terreno, pero a una persona, un animal o un montón solo lo ves si su casilla está **iluminada** o si está **cerca**: 2 casillas, +1 por cada 4 de Percepción (el doble al amanecer y al atardecer). Lo que no ves, a veces lo oyes. A ti te pasa lo mismo: de noche y a oscuras te ven solo de cerca, y es más fácil esconderse y robar (ver *Sigilo y robo*). Tu casilla sin luz se marca `[A OSCURAS]`.
- **Los animales ven mejor de noche**: casi todos tienen visión en la penumbra (ven el doble de lejos con poca luz); el kobold, el goblin y el huargo ven en la oscuridad (12 casillas). Y el **olfato** (lobos, perros, osos) no necesita luz.
- **La guardia** patrulla de noche con **antorcha**: la ves venir de lejos y ella ve lo que su antorcha alumbra. Las calles iluminadas te delatan; los rincones oscuros no.
- **De día** lo alto (árboles, rocas, muros, la fragua, el horno…) da **sombra**: el sol sale por el este, así que de mañana la sombra cae hacia el oeste y de tarde hacia el este; es larga temprano y al atardecer y casi no hay al mediodía.

### Agricultura
Con **Agricultura** (Sabiduría, un oficio) cultivas tu propia comida y la de tus animales. Hace falta asentarse: los cultivos tardan días, hay que regarlos y cada uno se da mejor en ciertas tierras.
- **Arar**: con una **azada** (la vende el herrero; también se forja), `B` → pestaña **Campo** → *Arar un surco* sobre hierba, pasto, flores, pasto seco, musgo, barro o ceniza. En el surco (`=` marrón) **cualquiera puede sembrar y cosechar**; a quien lo aró le llegan los avisos (helada, animales). Dentro de la ciudad no se ara.
- **Sembrar**: desde la ficha de las semillas (`S`) o mirando el surco (`x` → `Enter` → *sembrar*). Tiras Agricultura contra la dificultad del cultivo: si sale, lo sembraste bien y suma **+1 de cuidado**; si no, la semilla queda plantada igual. **Todo se puede sembrar en cualquier bioma**, pero fuera de su tierra natural crece **a la mitad** de velocidad y sembrarlo, regarlo y cosecharlo es **5 más difícil**:

| Cultivo | Tierra natural | Días | Da |
|---|---|---|---|
| Trigo | pradera, sabana, bosque | 3 | 3 haces de trigo + 2 semillas + 2 haces de paja |
| Cebada | pradera, taiga | 3 | 3 haces de cebada + 2 semillas + 2 haces de paja |
| Nabo | bosque, taiga, tundra | 2 | 3 nabos (se comen crudos) + 2 semillas; aguanta la helada |
| Arroz | pantano | 4 | 3 sacos de arroz + 2 semillas |
| Alfalfa | pradera, sabana | 2 | 3 manojos de alfalfa + 1 semilla + 2 manojos de forraje; vuelve a brotar sin resembrar |
| Hierbas medicinales | pradera, sabana, bosque, taiga, pantano | 2 | 3 hierbas (se siembra una hierba) |
| Lino (aprendiz) | pradera, bosque | 3 | 3 haces de lino (sirven como fibra) + 2 semillas |
| Cáñamo (experto) | pradera, bosque, taiga | 4 | 3 haces de cáñamo (sirven como fibra) + 2 semillas |
| Azafrán (maestro) | sabana, desierto | 5 | 2 pizcas de azafrán (especia cara: el banquete) + 1 bulbo |

- **Semillas**: el buhonero vende las de trigo, cebada y nabo. Todas salen de cortar las **plantas silvestres** de su tierra (ver *Plantas silvestres*, en §Flechero → «Qué hay en cada bioma») y también se encuentran inspeccionando (`e`) el suelo de su tierra: hierba (trigo), pasto (cebada, alfalfa), pasto seco (alfalfa), musgo (nabo), barro (arroz). Las de los cultivos de grado son más raras y difíciles de ver: **lino** en el pasto, **cáñamo** en la hierba y bulbos de **azafrán** en el pasto seco.
- **Regar**: lo sembrado **solo crece mientras tiene agua**. Regar (ficha del odre o balde de agua → `R`, o mirar → *regar*) gasta **2 tragos de agua** y moja esa casilla y sus 8 vecinas por un día de juego. Si alguno **tenía sed**, tiras Agricultura contra 5 (10 si alguno está fuera de su tierra): si sale, cada uno de los que tenían sed suma **+1 de cuidado**. Regar lo que todavía está mojado no cuenta. Si el agua dulce (río, lago, arroyo, fuente) está a 2 casillas o menos, **tiene riego**: nunca pasa sed y cuenta como **+2 de cuidado**. Conviene vivir junto al río.
- **Cuidado**: suma a la tirada de cosecha (hasta **+3**). Mirar el surco lo muestra (`cuidado +2`).
- **Sed**: un cultivo sin agua parpadea en ocre y no crece. Si pasa **dos días de juego** sin agua, se seca y se pierde (lo maduro espera a que lo cosechen).
- **Crecer**: brote (`,`) → creciendo (`"`) → maduro (el glifo del cultivo). Mirar el surco dice el cultivo, su etapa, el porcentaje y si tiene agua.
- **Cosechar**: mirar → *cosechar* cuando está maduro. Tiras Agricultura (más la azada de acero y el cuidado) contra la dificultad del cultivo (nabo y alfalfa 8, trigo y cebada 10, arroz 12, hierbas 14, lino 17, cáñamo 22, azafrán 27; +5 fuera de su tierra). Si sale, te llevas todo; si no, la mitad y una semilla. El surco queda listo para volver a sembrar.
- **Los animales se comen lo sembrado** (y lo que dejes tirado): ciervos, cabras y todo herbívoro u omnívoro sin dueño (también el ganado suelto) que tenga hambre y vea tu campo va y se lo come; también la verdura, las semillas, el grano y las hierbas que queden en el suelo. **Cerca el campo** (cercas y tranqueras: no las cruzan). Tus mascotas no lo tocan. Si te comen algo, te enteras.
- **Las aves** (gorrión, paloma, perdiz, gallina, pato) buscan **semillas y granos** —lo sembrado de trigo, cebada, arroz y alfalfa, y las semillas o el grano tirados— y los ven desde el doble de lejos. Por ahora las cercas también las frenan, pero el espantapájaros las aleja de un campo abierto.
- **Espantapájaros** (`Ω`): `B` → pestaña **Campo** → *Espantapájaros* (Agricultura, dificultad 5: 2 troncos y 3 haces de paja, o 3 manojos de forraje en vez de la paja). Cuando un animal salvaje viene a comer algo a **3 casillas o menos** de él, se enfrentan: el espantapájaros tira d20 + 5 y el animal d20 + su **Voluntad** + su **tamaño** (diminuto −4, pequeño 0, mediano +2, grande +4, enorme +6). Si pierde el animal, **huye** y por un rato no vuelve; si gana, **le pierde el miedo** a ese espantapájaros por un día de juego. Un gorrión huye casi siempre; un bisonte, casi nunca. Se desmonta con martillo.
- **El fuego espanta a todos los animales**: una **fogata encendida** (y el hogar) asusta más fuerte (d20 + 8) y no solo a los que vienen a comer: también a los que **cazan** o se acercan a algo (o a alguien) a 3 casillas o menos del fuego, como los **lobos**. El que pierde huye; si ya estaba lejos, se queda mirando desde afuera. El que gana le pierde el miedo a esa fogata por un día. Un animal acorralado o herido que se defiende pelea igual. Cuando se apaga, deja de espantar.
- **Comida para tus animales**: el trigo, la cebada y la alfalfa (grano) los comen las aves y los herbívoros; la paja (sale al cosechar trigo y cebada) y el forraje (al cosechar alfalfa), los herbívoros. Nada de eso se pudre: llena el comedero.
- **Arquetipo Granjero**: empieza con azada, semillas de trigo y de nabo, un balde de agua (12 tragos) y armadura acolchada.

### Industria: carbón y curtido
- **Carbón vegetal** (Leñador): puedes construir una **carbonera** (`O` anaranjado que titila) y, a su lado, convertir troncos en carbón. También se saca carbón de las vetas.
- **Curtir** (Curtidor): construye una **tina de curtido** (`u`) y, a su lado, curte las **pieles** del despiece. Con el cuero curtido y un **cuchillo** cortas correas y coses una honda, un odre, un saco de dormir o una armadura de cuero.
- Desde **mirar** (`x`) → `Enter` sobre una carbonera o una tina te ofrece sus recetas.

| Receta | Habilidad | Materiales | Dónde / con qué | Dificultad | Tiempo (sin rangos) | Si sale | Si falla |
|---|---|---|---|---|---|---|---|
| Carbonera | Leñador | 6 piedras + 2 troncos | en la casilla que elijas | 10 | 10 s | queda construida | pierdes todo |
| Carbón vegetal | Leñador | 3 troncos | junto a una carbonera | 10 | 20 s | 2 trozos de carbón | pierdes 1 tronco |
| Tina de curtido | Curtidor | 3 troncos + 2 piedras | en la casilla que elijas | 10 | 8 s | queda construida | no pierdes nada |
| Cuero curtido | Curtidor | 2 pieles | junto a una tina | 10 | 30 s | 1 cuero curtido | pierdes 1 piel |
| Correas | Curtidor | 1 cuero curtido | con cuchillo | 8 | 5 s | 4 correas | no pierdes nada |
| Honda | Curtidor | 1 cuero curtido + 1 correa | con cuchillo | 8 | 6 s | 1 honda | no pierdes nada |
| Odre | Curtidor | 1 cuero curtido + 1 correa | con cuchillo | 8 | 8 s | 1 odre (vacío) | no pierdes nada |
| Saco de dormir | Curtidor | 2 cueros curtidos + 1 correa | con cuchillo | 8 | 10 s | 1 saco de dormir | no pierdes nada |
| Armadura de cuero | Curtidor | 4 cueros curtidos + 2 correas | con cuchillo | 10 | 20 s | 1 armadura de cuero | pierdes 1 correa |

- Los minerales y las gemas los aprovecha la herrería.
- Una **roca** pesa como 3 piedras (15 lb): con ella se construye a lo rústico (ver *Construcción rústica*) o se **rompe a mano en 3 piedras** (`C` → *Romper una roca*, sin herramienta y sin fallar).

### Carpintería y mampostería: construir
- **Herramientas**: el **serrucho** y el **martillo** (carpintero), el **cincel** y el martillo (mampostero). Basta con llevarlos. Vienen con esos comienzos o los forja el herrero.
- **Estaciones**: el **banco de sierra** (`\`) convierte troncos en tablas; la **mesa de carpintero** (`n`) hace mangos y muebles; el **banco de cantero** (`n` gris) labra bloques de piedra. Se construyen con `C` en la casilla que elijas y se trabaja a su lado.
- **Muebles**: se fabrican como objetos (pesan) y se **colocan** con `C` → *Colocar…* (o desde su ficha del inventario) en una casilla libre. La **silla** y la **cama** se pisan; la mesa y el cofre no. **Sentado en una silla o acostado en una cama** (`z`) descansas mejor (ver *Descansar*; para cocinar sigue haciendo falta fuego).
- **Saco de dormir**: todos empiezan con uno (lo cose y vende el curtidor). Se **tiende** en una casilla libre (`B` → *Tender el saco de dormir*, o desde su ficha; sin herramienta y sin fallar, fuera de la ciudad) y **acostado encima** (`z`) descansas mejor que en el suelo (+2 de comodidad; la cama da +3): es la cama de viaje. Se pisa. **Cualquiera lo levanta** sin herramienta (mirarlo → `Enter` → *levantar*, o `c`): el saco queda a los pies de quien lo levanta, así que si dejas el tuyo tendido te lo pueden llevar.
- **Muros y suelos** se construyen directamente en la casilla de al lado (libre y sin objetos). Los muros tapan la vista.
- **Construcción rústica** (para instalarte en cualquier lado al empezar, sin herramientas ni estaciones): con **troncos o rocas tal cual**, una pieza por casilla (`B` → *Muros y suelos*, *Puertas* o *Fuego y estaciones*). Aguanta mucho menos que lo trabajado con tablas o bloques, pero cuenta igual como refugio, se le cuelgan luces, se le pone cerradura a la puerta, se desmonta (con martillo) devolviendo lo que costó y se repara.
  - **Muro de troncos** y **suelo de troncos** (Carpintero, novato): 1 tronco cada uno.
  - **Puerta improvisada** (Carpintero, novato): 2 troncos y 1 fibra; se construye en su sitio y se abre y cierra como cualquier puerta.
  - **Muro de roca** y **suelo de roca** (Mampostero, novato): 1 roca cada uno. El muro de roca se trepa como el de piedra.
  - **Hogar rústico** (Supervivencia, novato, con pedernal): 4 rocas y 2 troncos. Es una fogata de piedra: alumbra, abriga y se cocina como en una fogata, pero **arde el doble** y al apagarse **queda el hogar** (no ceniza): se vuelve a encender con 1 tronco (mirar → `Enter` → *avivar el hogar rústico*). La lluvia lo apaga como a una fogata si nadie lo cuida.
- **Puertas**: el carpintero hace la puerta y el **mampostero la coloca** (en el hueco de un muro, por ejemplo). Para **abrirla, camina contra ella**; para **cerrarla, `o`** y la dirección (tiene que estar libre). Se coloca sin cerradura; se le puede **poner una** después (ver *Cerrajería*) y entonces solo la abre quien lleva su llave. **Los animales** no abren ninguna puerta: una casa cerrada te protege de la fauna.
- **Cofres**: colócalo y ábrelo con `o` (o mirar → `Enter`). Ves lo que tiene; **Tab** cambia a tu inventario para **guardar**. Marca varias cosas con su letra y confirma con `Enter`. Caben 30 cosas (las pilas cuentan como una). Desde la ficha de un objeto, `s` lo guarda en el cofre de al lado. Se le puede **poner una cerradura** (ver *Cerrajería*): entonces solo lo abre quien lleva su llave. Lo que se pudre, se pudre también dentro.
- **Muebles finos** (por grado): la **silla de roble** (+2 de comodidad sentado), la **cama de roble** (+4 acostado) y la **mesa de roble** (aprendiz, con tablas de roble); la **cama de fresno** (+5) y el **sillón de fresno** (+3 sentado, sin acostarse; experto, con tablas de fresno y cuero curtido). La silla común da +1 y la cama +3.
- **Estante y armario** (aprendiz, tablas de pino): el **estante** guarda 30 cosas, como el cofre, pero no lleva cerradura; el **armario** guarda **60** y admite cerradura. El **cofre de madera oscura** (maestro) pesa la mitad, aguanta el doble y trae **cerradura excelente**: al colocarlo por primera vez recibes su llave.
- **Llevarte un cofre lleno**: al **desmontar** tu cofre, armario o estante (martillo, `c`) vuelve a tu mochila **con todo lo que tiene dentro y su cerradura** (sigue cerrado con llave). Pesa lo suyo más lo de adentro: uno lleno se lleva mejor en un carro, una carreta, unas alforjas o arrastrándolo. Desde su ficha, `P` lo **coloca** de nuevo con su contenido (dice cuántas cosas lleva y cuánto pesan). Lleno no se puede vender a los vendedores; adentro no se abre hasta colocarlo y lo de comer no se pudre mientras viaja. Si te lo demuelen, el contenido cae al suelo.
- **Pozo** (mampostero aprendiz: 6 bloques de piedra, un balde y una cuerda): agua dulce donde lo construyas. Se bebe, se llenan odres y baldes, y **riega** los cultivos a 2 casillas como un río.
- **Granito y mármol**: además de los muros, **suelos** (1 bloque) y **columnas** (4 bloques) de granito (experto) y de mármol (maestro). Las columnas aguantan más que la de piedra (350 y 450).
- **Lo que construyes es tuyo.** **Desmontar**: con un **martillo**, `c` hacia algo que construiste (estaciones, muebles, muros, suelos, puertas, columnas): recuperas parte del material (los muebles y las puertas, enteros). Desmontar un cofre, armario o estante te lo da con su contenido (ver arriba). Desmontar enseña mucho menos que construir (¼ de la experiencia): construir y desmontar una y otra vez no sirve para subir el oficio.
- **Demoler** lo de otro: `c` hacia ello (o mirar → `Enter`) con una herramienta de demolición. Usa la habilidad **Demolición** (Fuerza; quien la sube se gana el título de *demoledor*). Es un trabajo **por golpes**: cada 6 s (menos con rangos) tiras contra la dificultad del material; si sale, le quitas **integridad** según tu herramienta y tu Fuerza, y si falla, solo te cansas. Sigue golpeando solo hasta que **caiga**, te muevas, pelees o te **agotes** (cansa más que cualquier oficio). **El daño queda**: si te vas a descansar, al volver la estructura sigue igual de dañada. Al caer **no te deja nada**: la madera y las puertas dejan el paso libre y la piedra deja **escombros** (`;`), que se pisan y se recogen con `c` (2 piedras). Un cofre demolido tira su contenido al suelo.
- **Se oye**: cada golpe lo oye en el chat quien esté a **15 casillas** o menos, aunque no te vea («Oyes golpes al noreste…»), y quien te ve, ve cuánto le queda a la estructura. El dueño tiene tiempo de reaccionar.

| Material | Integridad | Dificultad por golpe |
|---|---|---|
| Puerta | 30 | 10 (novato) |
| Madera (muros, cercas, muebles, estaciones de madera) | 50 | 10 (novato) |
| Piedra (muros, estaciones de piedra) | 150 | 17 (aprendiz) |
| Columna | 200 | 17 (aprendiz) |
| Puerta reforzada | 60 | 17 (aprendiz) |
| Reja de hierro | 100 | 22 (experto) |
| Puerta de hierro | 180 | 22 (experto) |
| Muro de granito | 250 | 22 (experto) |
| Muro de mármol | 350 | 27 (maestro) |
| Columna de granito / de mármol | 350 / 450 | 22 / 27 |
| Cofre de madera oscura | 100 | 10 (novato) |

La dificultad es la del grado del material: un demoledor novato tira abajo madera, uno aprendiz piedra, uno experto metal y granito, y el mármol pide un maestro (o mucha paciencia). El pico y la maza son lo mejor contra la piedra fina; un arma de adamantina demuele el doble.

| Herramienta | Contra madera y puertas | Contra piedra | Contra puerta reforzada | Contra metal (reja, puerta de hierro) |
|---|---|---|---|---|
| Hacha (hachuela, hacha de batalla) | daño completo | ¼ | ¾ | casi nada (un décimo) |
| Pico (ligero, pesado) | ½ | daño completo | ½ | ¾ |
| Maza (maza ligera) | ¾ | ¾ | ¾ | daño completo |
| Martillo | ½ | ½ | ½ | ¼ |

Las espadas y demás armas no sirven para demoler: hay que ir preparado. Las de acero suman +2 a la tirada.

- **Ver el daño**: lo construido con daño cambia de color en el mapa: **dañada** (beige), **muy dañada** (naranja) y **crítica** (rojo que parpadea). Al mirar (`x`) se lee la etapa. Para ver los números, escribe **`/estado`** en el chat: muestra la integridad de todo lo construido a tu alrededor, de quién es (tuyo, de otro, de nadie); con una dirección (`/estado n`), solo esa casilla.
- **Reparar**: mira la casilla (`x`) → `Enter` → *reparar*. **Cualquiera puede reparar**, no solo el dueño (puedes contratar a un albañil). Hace falta un **martillo** y el **material principal** de lo construido (tablas para muros de madera, puertas y muebles; bloques de piedra para muros y columnas; troncos o piedras para algunas estaciones), en el inventario o cerca, como al fabricar. **Reparar nunca sale más caro que construir**: dejarlo entero desde cero cuesta **la mitad** (redondeando hacia arriba) del material principal de su receta, y nada de lo secundario (correas, pieles). Por ejemplo, un muro de madera (4 tablas) se repara entero con 2 tablas, un muro de piedra (3 bloques) con 2 bloques y una puerta con 2 tablas. Usa el oficio de lo construido (Carpintero, Mampostero…): cada 6 s una tirada fácil (dificultad 10); si sale, gasta 1 unidad y devuelve su parte de integridad (más tu rango); si falla, no gasta nada. Sigue solo hasta dejarlo entero, quedarte sin material, moverte o agotarte.

| Receta | Habilidad | Materiales | Dónde / con qué | Dificultad |
|---|---|---|---|---|
| Banco de sierra | Carpintero | 4 troncos + 2 piedras | serrucho; se construye | 10 |
| Tablas | Carpintero | 1 tronco → 3 tablas | junto al banco de sierra | 8 |
| Tablas de roble | Carpintero | 1 tronco de roble → 3 tablas de roble | junto al banco de sierra | 12 |
| Mesa de carpintero | Carpintero | 4 tablas | martillo; se construye | 10 |
| Mangos de roble | Carpintero | 1 tabla de roble → 2 mangos | mesa de carpintero, serrucho | 10 |
| Silla / Mesa | Carpintero | 3 / 5 tablas | mesa de carpintero, martillo | 10 / 12 |
| Cama | Carpintero | 4 tablas + 2 pieles | mesa de carpintero, martillo | 10 |
| Cofre | Carpintero | 5 tablas + 2 correas | mesa de carpintero, martillo | 10 |
| Puerta | Carpintero | 4 tablas + 2 correas | mesa de carpintero, martillo | 10 |
| Muro / Suelo de madera | Carpintero | 4 / 2 tablas | martillo; en la casilla de al lado | 8 / 5 |
| Banco de cantero | Mampostero | 4 piedras + 2 troncos | cincel; se construye | 10 |
| Bloque de piedra | Mampostero | 2 piedras → 1 bloque | junto al banco de cantero, cincel | 10 |
| Muro / Suelo de piedra | Mampostero | 3 / 1 bloques | martillo; en la casilla de al lado | 10 / 5 |
| Columna | Mampostero | 4 bloques | martillo | 10 |
| Silla / Mesa / Cama de roble | Carpintero | 3 / 5 / 4 tablas de roble (la cama, + 2 pieles) | mesa de carpintero, martillo | 17 (aprendiz) |
| Estante / Armario | Carpintero | 3 tablas / 8 tablas + 2 correas | mesa de carpintero, martillo | 17 (aprendiz) |
| Cama / Sillón de fresno | Carpintero | 4 / 3 tablas de fresno + 2 / 1 cuero curtido | mesa de carpintero, martillo | 22 (experto) |
| Cofre de madera oscura | Carpintero | 5 tablas de madera oscura + 2 correas | mesa de carpintero, martillo | 27 (maestro) |
| Pozo | Mampostero | 6 bloques de piedra + 1 balde + 1 cuerda | martillo; en la casilla de al lado | 17 (aprendiz) |
| Tumba (`∩`) | Mampostero | 2 bloques de piedra | martillo; en la casilla de al lado | 17 (aprendiz) |
| Suelo / Columna de granito | Mampostero | 1 / 4 bloques de granito | martillo | 22 (experto) |
| Suelo / Columna de mármol | Mampostero | 1 / 4 bloques de mármol | martillo | 27 (maestro) |
| Colocar una puerta | Mampostero | 1 puerta | martillo; en la casilla de al lado | 8 |
| Colocar un mueble | Carpintero | el mueble | en la casilla de al lado | 5 |

- Cualquier tronco sirve para las tablas comunes; las **tablas de roble** cuentan como tablas para todo, y además sirven para los mangos (que usa la herrería).

### Herrería: fundir y forjar
- El herrero necesita un **horno de fundición** (`0` rojo) y una **fragua** (`&` roja), las dos titilan. Se construyen con `C` y **bloques de piedra** del mampostero. Para forjar hace falta un **martillo**; para las joyas, un **cincel**.
- **Fundir** (junto al horno): minerales y carbón dan **barras**. Si falla, se pierde carbón.

| Barra | Materiales | Grado | Dificultad |
|---|---|---|---|
| Cobre | 2 minerales de cobre + 1 carbón | novato | 10 |
| Hierro | 2 minerales de hierro + 2 carbones | aprendiz | 17 |
| Plata | 2 minerales de plata + 1 carbón | experto | 22 |
| Oro | 2 minerales de oro + 1 carbón | experto | 22 |
| **Acero** | 1 barra de hierro + 2 carbones | experto | 22 |

- **Monedas** (ver §7): en la fragua con martillo, **1 barra se acuña en 50 monedas** de su metal (cobre novato, CD 10; plata y oro aprendiz, CD 17; si falla no pierdes la barra). En el horno, **50 monedas + 1 carbón se funden** de vuelta en una barra (CD 8). Pestañas *Monedas* y *Fundir* de `C`.
- **Fundir lo forjado** (horno + 1 carbón, CD 8, pestaña *Fundir*): toda arma, herramienta, armadura, escudo o puerta de metal hecha en la fragua, y las joyas sin gema, se funden y **devuelven las barras de su receta** (una espada larga, 3 barras de hierro; la de acero, 3 de acero). Los mangos, correas y cuero se queman. Se funde primero lo que no tienes equipado.
- **Forjar** (junto a la fragua): herramientas (martillo, cincel, serrucho, cuchillo de cazador, hachuela, picos, azada), armas sencillas (daga, maza ligera y pesada, lucero del alba, hoz, lanza, lanza corta, lanza larga, jabalina, 10 dardos por barra), marciales (espadas, estoque, cimitarra, hachas, martillos, manguales, alabarda, guja, bisarma, ranseur, guadaña, tridente, espadón) y exóticas (espada bastarda, hacha de guerra enana, cadena armada; de experto), escudos de hierro y armaduras de metal (camisote, cota de mallas, armadura de bandas). Cada cosa pide **barras** y, según qué, **mangos de roble** (del carpintero), **tablas de roble**, **correas** o **cuero curtido** (del curtidor). El menú `C` te dice qué pide cada una, su **grado** y su dificultad.
- **Pieles por grado** (Supervivencia y Curtidor): cada animal da su piel. **Piel** (novato: conejo, rata, ciervo, perro, serpiente), **piel gruesa** (aprendiz: jabalí, lobo, hiena, bisonte, caballo, camello) y **piel de depredador** (experto: oso, oso polar, león, cocodrilo y cocodrilo gigante). Al despiezar, la carne sale con la dificultad de siempre, pero **la piel solo se salva si superas su grado** (17 la gruesa, 22 la de depredador). Cada una se curte en su cuero en la tina (cuero curtido novato, **cuero grueso** aprendiz, **cuero de depredador** experto). La armadura de pieles pide piel gruesa; la silla de montar y el arnés, cuero grueso; con cuero o piel de depredador se hacen las armaduras de cuero, tachonado y pieles **de depredador** (Curtidor, experto; el tachonado lleva además una barra de hierro): obra maestra, 1 menos de penalizador y **+1 a la Des máxima** (cuero más flexible: lo ideal para quien vive de su Destreza). El **oso** y el **oso polar** dan **piel de oso**: se salva como la de depredador (22), pero **curtirla es de maestro** (27) y da **cuero de oso**, con el que se hacen las armaduras de cuero, tachonado y pieles **de oso** (Curtidor, maestro): como las de depredador y **+1 a la CA**. El resto de las pieles de maestro llegará con los monstruos.
- **Piedras por grado** (Mampostero, en el banco de cantero): piedra (novato), **granito** (experto) y **mármol** (maestro). Sus bloques sirven donde sirve cualquier bloque de piedra y levantan sus propios muros: el **muro de granito** (experto) aguanta 250 de integridad y el **de mármol** (maestro) 350, contra 150 del de piedra. Repararlos cuesta 2 de sus bloques.
- **Maderas por grado**: pino y acacia (novato), roble (aprendiz), tejo y fresno (experto), madera oscura (maestro). Se aserran en el banco de sierra con el grado de la madera. Lo de experto pide la suya: los **arcos compuestos**, tejo; la **carreta**, el **bote** y el **escudo torre**, fresno. Con **madera oscura** (maestro) se hacen escudos, arcos, bastón y gran clava que **pesan la mitad** y son obra maestra (armas +1 al ataque, escudos 2 menos de penalizador).
- **Mithral y adamantina** (maestro): sus barras se funden en el horno (2 minerales + carbón) y con ellas se forja de maestro casi todo lo de metal (armas, armaduras; escudos solo de mithral). **Mithral**: pesa la mitad, la armadura cuenta como una categoría más ligera (una cota de mallas se usa como ligera), 3 menos de penalizador y +2 a la Des máxima; armas +1 al ataque. **Adamantina**: armas +1 al ataque y el doble de eficaces para demoler; armaduras con **reducción de daño** (ligera 1, media 2, pesada 3: se resta a cada golpe que recibes; la hoja la muestra).
- **Por grados, según el metal**: lo **sencillo es de cobre** y es de **novato** (dificultad 10): las herramientas y las armas sencillas (daga, cuchillo de cazador, maza ligera, lanza, jabalina) se llaman como siempre y se forjan con **barras de cobre**; son un poco peores (**−1 al ataque y al daño**, **−1 como herramienta**) y cuestan la mitad. **De hierro** son de **aprendiz** (dificultad 17): las mismas herramientas y armas sencillas «de hierro» (la ficha normal), y todo lo marcial (espadas, hacha de batalla, tridente), los escudos y las armaduras de metal; la armadura de bandas es de **experto** (22). **De acero** todo es de **experto** (22).
- **Sin rango mínimo**: puedes intentar cualquier cosa, pero lo de un grado superior al tuyo es casi imposible y, si fallas, **pierdes el material** (el menú dice qué pierdes). Fallar algo imposible no enseña nada.
- **Acero = obra maestra**: cada pieza se puede forjar también **de acero** (barras de acero). Las **armas de acero dan +1 al ataque**, las **armaduras y escudos de acero penalizan 1 menos** y las **herramientas de acero dan +2** a su oficio.
- **Cuero tachonado**: una armadura de cuero + 1 barra de hierro (Herrero, aprendiz).
- **Defensas de metal** (el material de lo que construyes es una decisión defensiva):
  - **Puerta reforzada** (Herrero, aprendiz, en la fragua con martillo): una puerta de madera + 2 barras de hierro. Aguanta el doble que una de madera y el hacha le cuesta más.
  - **Puerta de hierro** (Herrero, aprendiz, en la fragua): 6 barras de hierro. La más dura (180): contra ella hace falta una **maza** o un **pico**; el hacha casi no le hace nada.
  - Las dos se **colocan** como la de madera (Mampostero, `B` → *Puertas*) y se abren igual: chocando contra ellas o con `o`. Los animales no las abren.
  - **Reja de hierro** (Herrero, aprendiz, `B` → *Muros y suelos*, en su sitio con martillo): 4 barras de hierro. **Deja ver** a través pero no pasar.
  - Se reparan con **barras de hierro** (de cero: 1 la puerta reforzada, 2 la reja, 3 la puerta de hierro).
- **Joyería** (fragua + cincel): brazalete de cobre; anillo y collar de oro; anillos con granate, esmeralda o diamante. Por ahora **solo valen su precio**, para comerciar.

### Cerrajería: cerraduras y llaves
- **Cerrajería** es un oficio (Inteligencia; quien lo sube se gana el título de *cerrajero*). Se trabaja en el **torno de cerrajero** (`Θ`), que se construye con `B` → *Fuego y estaciones* (4 tablas y 2 barras de hierro, con martillo).
- **Grados**: toda habilidad se lee en grados según sus rangos: **novato** (0 a 4), **aprendiz** (5 a 9), **experto** (10 a 14) y **maestro** (15 a 20). La hoja (`@`) muestra el grado de cada una. Nada pide un grado para intentarlo, pero cada cosa está pensada para el suyo: por debajo es casi imposible (o imposible) y con más rangos es cada vez más fácil. **Fallar gasta el material**, y fallar algo imposible no enseña nada.
- **Cerraduras**: en el torno, con martillo (`C` → pestaña **Cerrajería**). Hay cuatro, de peor a mejor (cuanto mejor, más difícil de hacer y de forzar):

| Cerradura | Materiales | Para el grado | Dificultad al hacerla | Dificultad al forzarla |
|---|---|---|---|---|
| simple | 1 barra de cobre | novato | 10 | 12 |
| media | 1 barra de hierro | aprendiz | 17 | 17 |
| buena | 2 barras de hierro | experto | 22 | 22 |
| excelente | 1 barra de acero y 1 de hierro | maestro | 27 | 27 |

- **Cofres y puertas** (de madera, reforzada, de hierro y la **puerta de reja**) se colocan sin cerradura. Para **ponerle una**: mirar → `Enter` → *ponerle una cerradura*, con una en la mochila (se usa la mejor). **La llave es del dueño**: en lo tuyo te la quedas; en lo de otro solo se puede si **su dueño está cerca** (a 5 casillas o menos: el cerrajero trabaja para él) y la llave le llega directo a él. Cerrados, solo los abre quien lleva la llave (chocando con la puerta, con `o` o desde mirar). Sin la llave: «Está cerrada con llave». Al caminar solo (mirar → `Enter` lejos), tu personaje no busca pasar por puertas que no puede abrir. Los materiales de un cofre cerrado tampoco sirven para fabricar si no tienes su llave.
- **La llave** dice su número en el inventario («llave nº 48213»): ese número es el de su cerradura. Si la pierdes, la puerta queda cerrada para ti (podrás desmontarla si es tuya).
- **Duplicar una llave**: desde su ficha (`i` → la llave → `D`), junto al torno, con un **cincel** y **1 barra de cobre**. Sirve para compartir la casa o el cofre con quien quieras.
- **Cambiar la cerradura**: mirar la puerta o el cofre → `Enter`. Si llevas su llave, la cambias por la mejor que lleves: **código nuevo**, te llevas la llave nueva, la cerradura vieja vuelve a tu mochila y **las llaves viejas dejan de abrir**.
- **Desmontar** lo tuyo te devuelve la cerradura (sin llave: al ponerla de nuevo sale otra). **Demoler** lo de otro la rompe. Un cofre que arrastras sigue cerrado con llave.
- **Puerta de reja**: la forja el herrero (rango 3, 4 barras de hierro, en la fragua) y la coloca el mampostero. Son barrotes: **se ve a través** abierta y cerrada.
- Las cargas de los vehículos y las alforjas no tienen cerradura.

### La ciudad con llave
- Los **cofres de los vendedores** tienen cerradura **buena**. El del **alguacil**, el **depósito** de la guardia y las **celdas** (puertas de reja) tienen cerradura **excelente**.
- La **bolsa de cuero del buhonero**, apoyada en su puesto, no tiene cerradura. Sacar de ella es robo, como de cualquier cofre ajeno.
- **Robarle a alguien de la ciudad** (`r`) es quitarle **lo que lleva encima**: cada vendedor lleva la llave de su cofre y el alguacil la de su cofre, la del depósito y la de las celdas. El buhonero no lleva nada. Con la llave robada abres su cofre. Al día siguiente la ciudad **cambia esa cerradura** y la llave deja de servir.
- **Si un vendedor está ocupado** hablando o comerciando contigo, casi no se da cuenta de nada (−15 a su percepción): uno lo entretiene y otro le roba o le fuerza el cofre.
- Si le fuerzan el cofre, el dueño lo **vuelve a trancar** cuando vuelve a su puesto y lo ve. La guardia tranca la celda al encerrar a alguien, y una vez por día la ciudad tranca todo lo forzado.

### Ganzúas: forzar una cerradura
- Sin la llave, una cerradura se puede **forzar con una ganzúa**: mirar la puerta o el cofre cerrado → `Enter` → *forzar la cerradura* (también de lejos: tu personaje camina hasta ahí), o desde la ficha de la ganzúa (`u` y la dirección). Se usa la mejor que lleves.
- Se tira **Juego de manos** (Destreza) más lo que da la ganzúa contra la dificultad de la cerradura (tabla de arriba). Cada intento dura unos segundos (menos cuanto más rango tienes), cansa y se corta si te mueves, peleas o estás agotado.
- **Si sale**, la puerta se abre o se abre la ventana del cofre, y la cerradura queda **destrancada**: no se rompe, pero **cualquiera** abre esa puerta o ese cofre hasta que alguien con su llave la vuelva a **trancar** (mirar → `Enter` → *trancar la cerradura*). Mirar muestra «destrancada (forzada)», así el dueño se da cuenta al volver. Para cambiarla por otra también hace falta su llave. **Si falla**, la ganzúa pierde un uso y, sin usos, **se rompe**. Las ganzúas nuevas del mismo tipo **se apilan**; la que ya usaste va aparte y el inventario muestra los usos que le quedan («ganzúa de hierro (12/15 usos)»).

| Ganzúa | Bono | Usos | Cómo se hace |
|---|---|---|---|
| de madera | −2 | 3 | Supervivencia, con un cuchillo, en cualquier lado (1 tronco) |
| de hueso | −2 | 5 | Supervivencia, con un cuchillo, en cualquier lado (1 hueso) |
| de hierro | +0 | 15 | Cerrajería (novato), en el torno con cincel (1 barra de hierro) |
| de acero | +2 | 30 | Cerrajería (experto), en el torno con cincel (1 barra de acero) |

- Más o menos, con el rango justo del grado de la cerradura y una ganzúa de hierro sale 3 o 4 veces de cada 10. Al terminar ese grado, la mitad de las veces, y las cerraduras de grados más bajos casi siempre.
- **Oculto en sigilo** tienes +2 a la tirada. Los jugadores y la gente de la ciudad que te tienen a la vista tiran su percepción contra tu tirada para notarte (−1 cada 2 casillas, −5 de noche a oscuras y otros −5 si estás oculto y no te habían descubierto). Quien no te nota no se entera. Si alguien te nota, quedas a la vista. En la ciudad, forzar lo que no es tuyo es **robo** si te nota un guardia.

### Flechero: arcos, flechas y virotes
- Las **plumas** salen de despiezar **aves** (halcón, búho, cuervo, águila, gorrión, paloma, perdiz, gallina, pato y, sobre todo, el **ñandú** de la pradera: fácil de cazar y da 8). También hay **plumas sueltas** en el suelo (`'` blanca) y alguna se encuentra inspeccionando. El **hueso**, de despiezar cualquier animal. La **fibra**, de cortar juncos, arbustos o cactus. También hay **huesos** tirados en la sabana, el desierto, la tundra y el glaciar.
- **Cosas sueltas en el suelo**: de vez en cuando verás **ramas caídas** (`/` marrón, en bosque, taiga y sabana), **piedras sueltas** (`o` gris, en pasos de montaña, desierto y tundra) y **plumas** (`'` blanca, en bosque y pradera). Se recogen con `c` sobre esa casilla (o la de al lado), sin herramienta ni tirada, y van **directo a tu inventario** (si no te caben, quedan a tus pies): dan un tronco, una piedra o una pluma. Son pocas, pero **vuelven a aparecer** en el mismo lugar: las ramas a los 2 días de juego, las plumas a los 3 y las piedras a los 4 (**1 día de juego = 2 horas**), salvo que hayas construido encima.
- **Lo básico en cualquier bioma**: todos llevan una daga, que sirve de cuchillo. Con ella (`c`):
  - **Arbustos** (`τ` verde, caminables): se **cortan** y dan 2 fibras (a veces 2 ramas); dan dos veces antes de agotarse y vuelven a los 3 días.
  - **Cactus** (`Y`): se cortan y dan 2 fibras (es más difícil: espinan); queda arena y el cactus vuelve a crecer a los 3 días.
  - Sin herramienta se **recogen** las **piedras sueltas** (`∙`), las **ramas caídas** (`⌠`), los **huesos** (`┼`, dan 2) y la **madera a la deriva** (`≡`, 2 troncos), que el agua deja en las orillas del mar, los lagos y los ríos. Como las ramas y las piedras, va directo a tu inventario, sin tirada. Todo vuelve a aparecer con los días.
- **Qué hay en cada bioma**:

| Bioma | Fibra | Piedra | Madera |
|---|---|---|---|
| Bosque, taiga | arbustos | piedras sueltas | árboles (hacha), ramas |
| Pradera | arbustos | piedras sueltas | robles de los sotos (hacha), ramas |
| Sabana | arbustos | piedras sueltas | acacias (hacha), ramas |
| Desierto | cactus | piedras sueltas | acacias de los oasis (hacha), ramas secas |
| Tundra | arbustos enanos | piedras sueltas, rocas (pico) | coníferas de los bosquecillos (hacha), ramas |
| Glaciar | — | piedras sueltas | — |
| Pantano | juncos | piedras (muy pocas) | robles de las islas (hacha), ramas |
| Orillas (cualquier bioma) | | | madera a la deriva |
| Cerros (cualquier tierra) | | roca y vetas (pico), piedras sueltas al pie | |

- **Rincones dentro de cada bioma**: los biomas son enormes, pero no son parejos. Dentro de cada uno hay manchas distintas: **sotos de robles** en la pradera, **bosquecillos** de acacias en la sabana y de coníferas en la tundra, **oasis** con acacias en el desierto, **islas de robles** en el pantano, manchones de tundra en el glaciar y **claros** de pasto o musgo en los bosques y taigas. Y en cualquier tierra (salvo los pasos de montaña) se levantan **cerros**: peñascos chicos y algunos cerros grandes de roca que se pican como la montaña y esconden las mismas **vetas** (carbón, cobre, hierro, plata, oro), con piedras sueltas al pie. Así siempre hay madera y mineral a mano para empezar.

- **Plantas silvestres** (para sembrar sin comprar semillas): en su tierra natural crecen sueltos **trigo silvestre** (`Φ`, bosque, pradera y sabana), **cebada silvestre** (`π`, pradera y taiga), **alfalfa silvestre** (`√`, pradera y sabana), **nabo silvestre** (`σ`, bosque, taiga y tundra) y **arroz silvestre** (`⌡`, pantano). Se cortan con cuchillo (`c`, Supervivencia; dificultad 8 a 12): dan sobre todo **semillas** y a veces el grano, dos veces antes de agotarse, y vuelven a crecer en 3 días de juego. Las **flores** (`*` de la pradera) se cortan igual (dificultad 10) y dan **hierbas medicinales**.

- Las armas y la munición tienen **calidad por material**. La munición se elige al disparar desde su ficha (`i` → la munición → `f`); con `f` en el mapa se usa la primera que llevas.

| Munición | Al ataque | La hace |
|---|---|---|
| Flechas / virotes de madera | −2 | Supervivencia (5 flechas: tronco + pluma) o Carpintero en la mesa de carpintero (10 flechas: tabla + 2 plumas; 10 virotes: tabla) |
| Flechas de piedra | −1 | Supervivencia (5: tronco + piedra + pluma) |
| Flechas / virotes de hueso | −1 | Flechero (10: tabla + 2 huesos; las flechas, + 2 plumas) |
| Flechas / virotes de hierro | 0 | Flechero, aprendiz (10: tabla + 10 puntas de hierro; las flechas, + 2 plumas) |
| Flechas de caza | 0, y **+1 al daño contra animales** (punta ancha) | Flechero, aprendiz (10: tabla + 10 puntas de hierro + 2 plumas) |
| Flechas / virotes de acero | +1 (obra maestra) | Flechero, experto (10: tabla + 10 puntas de acero; las flechas, + 2 plumas) |
| Piedras de honda | −1 y daño 1d3 | Supervivencia (10 por piedra) |
| Balas de honda | 0 | Herrero, aprendiz (10 por barra de hierro, en la fragua) |

- El **herrero** forja las **puntas de flecha** (10 por barra: de hierro, aprendiz; de acero, experto) y la **jabalina** (barra de cobre + tabla de roble, novato; también de hierro y de acero).
- **Arcos y ballesta** (Flechero, en la mesa de carpintero con cuchillo): **arco corto** (tabla de roble + cuerda de arco), **arco largo** (aprendiz: 2 tablas de roble + cuerda de arco), **ballesta ligera** (tabla de roble + 2 fibras + una barra; con martillo) y **ballesta pesada** (2 tablas de roble + 3 fibras + una barra): como lo forjado, la de **cobre** es de novato (−1 al ataque y al daño), la **de hierro** de aprendiz y la **de acero** de experto; al fallar solo pierdes fibra. También **ballesta de mano** (experto: tabla de roble + barra de hierro + fibra) y los **arcos compuestos** (experto: tejo, hueso, correa y cuerda de arco; suman tu Fuerza al daño). **Todos los arcos del Flechero piden una cuerda de arco**: se trenza con 2 haces de cáñamo (Flechero aprendiz, sin estación); al fallar un arco pierdes una tabla. El arco rústico de Supervivencia sigue siendo de fibra, y las ballestas también. El **bastón** (novato, 1 tabla de roble) y la **gran clava** (aprendiz, 2) los hace el Carpintero; las **boleadoras** (experto: 3 piedras + 3 correas), el Curtidor.
- **Arco rústico** (Supervivencia, sin estación, con cuchillo: tronco + 2 fibras): como el arco corto pero con −1 al ataque.
- Todo esto aparece en `C`: arcos y ballesta en la pestaña Armas, flechas, virotes, piedras y balas en **Munición**, las puntas en Materiales.

### Mascotas: domesticar animales
- **Qué se domestica**: los animales (perro, lobo, rata terrible, conejo, ciervo, jabalí, oso, bisonte, caballo, león, hiena, camello, víboras, aves…). No los bichos de carnada, los peces, los **cocodrilos** (no hay vínculo posible) ni los monstruos como el kobold.
- **Cómo**: dándole de comer **poco a poco**. Ponte a su lado y, desde la ficha de la comida (`i` → la comida → `a`, pide la dirección) o mirándolo (`x` → `Enter` → darle de comer), le ofreces una ración:
  - a los que comen carne (carnívoros, carroñeros, omnívoros): **carne o pescado**, crudo o asado;
  - a los que comen pasto o semillas (herbívoros y omnívoros, como el ciervo, el caballo o los pájaros): **forraje**, que sacas **segando pasto o hierba con un cuchillo** (`c`; el pasto vuelve a crecer en 2 días de juego), o **semillas**, que se encuentran inspeccionando (`e`) la hierba y el pasto.
- Cada vez se tira **d20 + Trato con animales** contra **15 + los dados de golpe** del animal (5 más si es un depredador). Si acepta, se come la ración y **gana confianza** (10 más lo que sobró en la tirada). Si no, no gastas la comida, pero un animal asustadizo huye y uno bravo **puede atacarte**. Cada intento gasta el asalto y cansa un poco.
- **Los ariscos se ganan de lejos**: un conejo o un ciervo huyen antes de que llegues. **Tírales comida** (suéltala con `d` o arrójala con `F` cerca de ellos) y quédate mirando a cierta distancia: con un poco de hambre se acercan a comerla (si te acercas, huyen). Cada vez que comen mirándote (estando a 8 casillas o menos) tiras Trato con animales, pero **más difícil que de la mano** (5 más): si sale, ganan confianza. Con más confianza **te dejan acercarte más**, y los que defienden su territorio dejan de echarte. Desde lejos solo llegas a **60**: lo que falta hasta 100, de tu mano.
- Al llegar a **100 de confianza** pasa a ser **tu mascota** (te sigue), si puedes ocuparte de ella: con Trato con animales en rango 0 tienes **1 mascota** de hasta 2 dados de golpe; ganas una más cada 5 rangos, y la suma de sus dados de golpe no puede pasar de tu rango (mínimo 2). Un oso o un bisonte piden mucha práctica.
- **Lealtad**: una mascota empieza con 100. Si **pasa hambre** (te avisa en el registro) pierde 1 punto por día de juego; si llega a 0, **vuelve a ser salvaje**. Las que te siguen no cambian mientras estás fuera del mundo, pero las que dejaste quietas o atadas **siguen teniendo hambre**: déjales un comedero lleno. Darle de comer de tu mano le quita el hambre y le sube la lealtad. Los carnívoros cazan y comen carne del suelo, y los herbívoros pastan solos, pero no siempre alcanza.
- **Grado de doma y vínculo**: cada animal es de un **grado** según lo difícil que es domesticarlo (mirarlo lo dice: *se domestica: aprendiz*). Novato (dificultad < 17: conejo, aves, rata), aprendiz (17–21: perro, cabra, caballo, ciervo), experto (22–26: lobo, jabalí, osos, felinos) y maestro (27 o más). Con hambre, una mascota pierde por día **1 punto de lealtad si es de novato, 2 de aprendiz, 3 de experto y 4 de maestro**: una fiera mal cuidada se va antes. Cada día de juego que pasa **sin hambre y con 75 de lealtad o más** suma un día de **vínculo**: primero está *amansada*, a la mitad *mansa* y con **3 / 5 / 7 / 10 días** (según su grado) queda **domesticada** (te avisa el registro). Una mascota domesticada **ya no vuelve a ser salvaje**: si pasa hambre su lealtad baja hasta 0 (y solo te obedece con tirada), pero se queda contigo (liberarla sigue siendo posible). **Las crías de tus mascotas nacen domesticadas.** El menú `m` muestra la etapa y los días de vínculo.
- **Nombre**: en el menú de mascotas (`m`) o mirándola → `Enter`, `N` le pone nombre: lo escribes en el campo del chat y `Enter` lo guarda (vacío se lo quita; `Esc` cancela). Desde entonces se ve como «Firulais - perro» y el registro la llama por su nombre.
- **Órdenes** (`m`, o mirándola → `Enter`): **seguirte**, **quedarse** donde está (deambula a su alrededor), **atacar** a quien elijas (hasta que caiga o lo pierda de vista; hay que enseñárselo) y **liberarla** (vuelve a ser salvaje). Con 75 de lealtad o más obedece siempre; si no, se tira Trato con animales contra 10. Tiene que verte para obedecerte. Dar una orden gasta el asalto.
- Si le enseñaste a **defenderte**, siguiéndote ataca a quien te ataque. No ataca a tu gente ni a tus otras mascotas, y si chocas contra ella sin modo combate **cambian de lugar**.
- **Al salir del mundo**, las que te siguen se van contigo y vuelven a tu lado al entrar; las que dejaste **quietas o atadas** se quedan donde estaban. Todas se guardan (con su vida, su lealtad y su hambre). Si muere, te enteras aunque estés lejos.
- **Corrales** (`B` → pestaña Corrales): **cerca** (2 tablas y martillo, Carpintero; o la **cerca rústica**, 2 troncos, Supervivencia), **tranquera** (3 tablas y 2 correas, Carpintero) y **comedero** (3 tablas, Carpintero). Los animales **no abren la tranquera** (es una puerta): ábrela chocando contra ella y ciérrala con `o`. Un corral cerrado los deja dentro.
- **Comedero**: se abre como un cofre (`o`) y se llena con forraje, semillas, carne o pescado. Los animales a 8 casillas o menos con hambre van a comer de él lo que sea de su dieta (también los salvajes: sirve para atraerlos).
- **Atar** (`T` en `m`, o mirándola → `Enter`): a su lado, la atas con una **correa** donde está; no se aleja más de una casilla ni te sigue, y se queda en el mundo si sales. Atada, la misma tecla (`T`, o *desatarla* en `Enter`) la **desata**: recuperas la correa y se queda donde está, libre. Cualquier otra orden a su lado también la desata (liberarla, también).
- **Arrear** (`H` en `m`, otra vez para dejar de arrear): tus mascotas a 8 casillas o menos (no las atadas) se **apartan de ti** y se quedan donde las dejes: camina detrás del rebaño para llevarlo al corral. Cada asalto tiras Trato con animales (más difícil cuantos más animales); si fallas, el rebaño no se mueve ese asalto. Cansa un poco.
- **Trucos**: seguirte, quedarse, atarla y liberarla los entiende cualquier mascota. Lo demás **hay que enseñárselo** (`E` en `m`; si está lejos, vas hasta ella): cada sesión dura un minuto (menos con más rango; moverte la corta) y al final tiras Trato con animales; si sale, avanza una sesión. En `m` ves qué sabe y cuánto le falta.

| Truco | Dificultad | Sesiones | A quién | Qué hace |
|---|---|---|---|---|
| Atacar | 20 | 2 | los que no son asustadizos | ataca a quien le marques (`A`) |
| Defenderte | 20 | 2 | los que no son asustadizos | siguiéndote, ataca a quien te ataque |
| Guardar | 20 | 2 | los que no son asustadizos | se queda en su sitio (`G`); ataca sin aviso a los monstruos y a los animales salvajes que ataquen a alguien a 3 casillas de su sitio; a cualquier otro que se acerque le gruñe y, si no se va, lo ataca (no a ti ni a tus animales); se queda en el mundo si sales |
| Traer | 15 | 1 | los que comen carne (perro, lobo, rapaces, cuervo…) | va a un montón que elijas (`F`, o mirándolo → `Enter`), toma lo que pueda cargar (primero una presa) y te lo deja a los pies: un ave pequeña lleva poco, un perro una presa mediana |
| Rastrear | 20 | 2 | los que tienen olfato (perro, lobo, rata, oso…) | huele el animal más cercano (hasta 40 m, aunque no lo veas), te dice hacia dónde está y te lleva hasta él; se detiene cerca avisando con `!` |

- **El instinto manda**: aunque no sepa trucos, toda mascota **se defiende** si la atacan (o huye, si es asustadiza), por más órdenes que le des. Si tiene **hambre** o está **cansada** y no hay peligro, deja lo que le mandaste: los carnívoros cazan, comen lo que haya en el suelo o en un comedero, los herbívoros pastan, y la cansada se echa a descansar hasta recuperarse. Si no encuentra qué comer, **viene a tu lado a pedirte** (su símbolo alterna con `?`): dale de comer y vuelve a obedecer.
- **Lazo** (un material por grado: de fibra, Supervivencia novato, 4 fibras; de cuero, Curtidor aprendiz, 1 cuero curtido + 2 correas; de cuero de depredador, Curtidor experto, 1 cuero de depredador + 2 correas; de seda, Supervivencia maestro, 4 hebras de seda de araña): se **arroja** como la red (`F`, hasta 3 casillas) y, si acierta, el animal (o una persona) queda **atado a tu mano**: no puede alejarse de ti más de 3 casillas. Si caminas más lejos, lo **arrastras**: cada paso es una tirada de fuerza enfrentada (Cuerpo a cuerpo + Fuerza contra la fuerza del animal; un oso cuesta mucho); si pierdes, no avanzas. Cada 3 asaltos (4,5 s) el enlazado intenta soltarse contra la dificultad del lazo **más tu agarre** (Cuerpo a cuerpo + Fuerza), con lo mejor entre **zafarse** (Juego de manos; un animal, su Destreza) y **romperlo** (Cuerpo a cuerpo + Fuerza; un animal, su fuerza de presa). Si te enlazan a ti, usas la que tengas más alta y entrenas esa. El **material importa**: cuanto más alto el grado, más difícil de soltar (dificultad 14 fibra, 18 cuero, 22 cuero de depredador, 26 seda, más tu agarre) y mejor agarre al arrastrar (+0, +2, +4, +6). Sirve para llevar un animal arisco al corral o tenerlo quieto mientras le das de comer. Para soltarlo: **`D`**, la ficha del lazo (`u`) o mirándolo → `Enter`. En el mapa, el enlazado alterna con `&`.
- **Montar** (habilidad Montar, Destreza): una mascota **adulta y Grande** (caballo, camello, bisonte, oso, león) con **silla de montar** (Curtidor, aprendiz) se monta a su lado con `M` en `m` (tirada fácil, dificultad 10; sin peligro cerca *tomas 10*: si tu bonificador llega, sale seguro). Montado vas a **su velocidad** (galopando con `R`, la que se cansa es ella), solo por donde ella puede ir, y tu símbolo alterna con el suyo. Si te hieren montado, tiras Montar (fácil) para no **caerte**. `M` otra vez para bajar. Si **sales del juego** montado, al volver apareces **montado** en ella (si sigue ensillada).
- **Alforjas** (Curtidor): pónselas a una mascota mediana o grande y ábrelas con `o` (o desde `m` → `Enter`): son un **inventario propio** que carga según su Fuerza y su tamaño (un caballo, cientos de libras). Si muere o la liberas, lo que llevaba queda en el suelo.
- **Ponerle o quitarle** la silla o las alforjas: `m` → `Enter` sobre la mascota, o desde la ficha del objeto (`P`, pide la dirección).
- **Crías**: cada animal es **macho o hembra** (`m` y mirar lo dicen). Una hembra adulta sin hambre, con un macho de su especie cerca (3 casillas) y un **comedero con su comida** al lado, tiene crías cada tanto (una gallina, más o menos cada día de juego; un caballo, cada 5). Si son tus mascotas tienen que estar quietas o atadas y con lealtad alta, y la cría es tuya. **También el ganado que no es tuyo** se cría en un corral con comedero (su cría nace menos arisca). Las crías son más débiles y crecen en 3 días de juego (no se montan ni dan productos hasta entonces).
- **Ganado de corral**: los animales que viven junto a un comedero no se van aunque te alejes. Ojo: si no son tus mascotas, se pierden al reiniciar el servidor; domestícalos para guardarlos.
- **Productos**, sin matar al animal (a su lado, desde `m` → `Enter`):

| Producto | De quién | Cada | Hace falta |
|---|---|---|---|
| Huevos | gallinas (cada día), patas y perdices (cada 2 días) | solos, a sus pies, si comieron | — |
| Leche | hembras de bisonte, camello y caballo, sin hambre | 1 día | un **odre** vacío (Curtidor); beberla te devuelve el odre |
| Lana | bisontes y camellos | 3 días | un cuchillo (2 vellones) |
| Plumas | aves | 1 día | — |

  Ordeñar, esquilar y desplumar tiran Trato con animales (si falla, no se deja). Los huevos se comen crudos o asados (receta junto a la fogata).
- **Dotes**: **Afinidad con los animales** (Trato con animales 4): +2 a Trato con animales y a Montar. **Empatía salvaje** (Trato con animales 8 y Carisma 13): los animales salvajes se domestican más fácil (−4 a la dificultad).

### Vehículos: la carretilla
El mundo es grande y cargar todo a cuestas cansa. La **carretilla** (`w`) lleva hasta **250 lb** y empujarla pesa mucho menos que cargarlo: cuenta como la décima parte de lo que pesa con su carga (40 lb vacía). Es la regla de D&D 3.5: se puede empujar o arrastrar 5 veces tu carga máxima, y las ruedas lo duplican.
- **Fabricarla**: Carpintero (novato), en la mesa de carpintero, con martillo: 6 tablas y 2 mangos (dificultad 10). No va al inventario: aparece en una casilla libre a tu lado.
- **Agarrarla** (`G` y la dirección, o mirar → `Enter`): mientras la agarras se mueve contigo, con el mismo paso que das. Si caminas hacia ella la empujas, si te alejas tiras de ella y si vas de costado la corres. `G` otra vez la suelta. Para darla vuelta, suéltala y agárrala del otro lado.
- **Por dónde va**: no entra al agua ni a los árboles, y mientras la agarras tú tampoco. Si algo le tapa el paso (un muro, alguien), **se acomoda detrás de ti** (va a la casilla que dejaste); solo empujándola de frente contra algo no avanzas.
- **Cargarla** (`o` hacia ella, o mirar → `Enter`): se abre como un cofre. Lo que llevas en ella se suma a tu carga dividido por 10, así que te frena y te cansa según el peso, como siempre (ver Carga y agotamiento). Si pesa más de 10 veces tu carga máxima, no se mueve: sácale algo.
- **De todos**: cualquiera puede empujar o abrir una carretilla ajena. Sacar de la carga de otro en la ciudad es **robo**: si te ve la guardia, te busca y le devuelve lo robado al dueño.
- Al morir, caer al suelo, montar o salir del juego la sueltas; queda donde estaba, con su carga.

### Vehículos: el carro
El **carro** (`W`) lleva hasta **800 lb** y lo tira un animal: un caballo, un bisonte, un camello… (una mascota adulta Grande, las mismas que se montan). El animal camina y el carro va detrás, ocupando la casilla que deja (`uW`).
- **Fabricarlo** es trabajo de tres oficios: el **herrero** hace las ruedas (Herrero, aprendiz, en la fragua: 2 tablas de roble y una barra de hierro para el aro), el **curtidor** el arnés con riendas (Curtidor, aprendiz, con cuchillo: 2 cueros curtidos, 4 correas y una barra de hierro para las hebillas) y el **carpintero** lo arma (Carpintero, aprendiz, en la mesa: 8 tablas de roble, 2 ruedas y el arnés). Como la carretilla, aparece a tu lado.
- **Engancharlo**: con tu mascota cerca del carro (a 3 casillas o menos: si te sigue, llega contigo y se arrima sola), elige *enganchar* en mirar → `Enter` (sobre el carro o sobre ella) o en `m` → `Enter`. Es una prueba de **Trato con animales** (dificultad 10; sin peligro cerca, *tomas 10*: si tu bonificador llega, sale seguro): si falla, pierdes el asalto y puedes volver a intentarlo. Sube Trato con animales. La misma acción la desengancha.
- **Moverlo**: el animal enganchado sigue tus órdenes de siempre (`seguirme`, `quedarse`…) y el carro va detrás. No entra al agua ni a los árboles, y el animal no puede pasar por encima de su carro: para dar la vuelta, rodea.
- **El animal hace la fuerza**: tú caminas sin carga. Lo que puede tirar depende de su Fuerza y su tamaño (un caballo, unas 4500 lb). Con mucha carga va más lento y **se cansa** (y le sigue dando hambre): el instinto manda, así que si se agota o tiene hambre, para a descansar o comer, con el carro detrás.
- También puedes empujar un carro a mano (`G`), como la carretilla, pero pesa 200 lb vacío.
- Si el animal se asilvestra o te vas del juego, se desengancha; el carro queda donde estaba, con su carga.

### Vehículos: la carreta
La **carreta** ocupa **dos casillas** (`WW`: el pescante adelante y la caja atrás), lleva hasta **1600 lb** y se **conduce**: el animal tira, tú vas sentado en el pescante (`u@W`) y lo guías.
- **Fabricarla**: Carpintero (experto), en la mesa, con martillo: 16 tablas de fresno, 4 ruedas y un arnés (dificultad 22). Aparece a tu lado.
- **Engancharle el animal**: como al carro (mirar → `Enter` o `m` → `Enter`, Trato con animales); se arrima solo junto al pescante (la pieza de adelante).
- **Subir al pescante**: mirar → `Enter` sobre el pescante, a su lado: prueba de **Montar** (dificultad 10; sin peligro cerca, *tomas 10*; si falla, pierdes el asalto). Arriba la barra dice `[CONDUCIENDO · carreta]`. `G` (o mirar tu casilla → `Enter`) te baja.
- **Conducir**: tus direcciones mueven al **animal** y la carreta va detrás, en fila. Vas a su paso; con `R` **galopa** (mucho más rápido, pero lo cansa y entrena tu Montar). Si choca contra algo, se detiene y te avisa. No puede pasar por encima de su carreta: para dar la vuelta, gira de a poco. Mientras conduces no se usa ir y hacer (mirar a distancia).
- **El animal hace la fuerza**: tú no cargas peso. Sin animal enganchado o con el animal agotado, la carreta no se mueve.
- **Caerte**: si te hieren en el pescante, prueba de Montar (dificultad 5) o te caes al suelo. También bajas al morir; la carreta queda donde estaba, con su carga. Si **sales del juego** en el pescante, al volver apareces **en el pescante** (si nadie lo ocupó); el animal enganchado se queda en el mundo con la carreta (pasa a la orden *quedarse*: al desengancharlo, pídele que te siga).
- No se empuja a mano: siempre la tira un animal. Cualquiera puede conducir una carreta ajena; sacar de la carga de otro en la ciudad es robo.

### Embarcaciones: la canoa y el bote de remos
La **canoa** (`==`) ocupa **dos casillas** (la proa y la popa), lleva hasta **300 lb** de carga y va **por el agua**: mar, ríos, lagos, pantanos y el foso (los vados son demasiado bajos).
- **Hacerla**: Carpintero (aprendiz), con 8 tablas y 2 correas y un martillo; **no hace falta estación**: ármala en la orilla y sale a tu lado, en tierra o directamente en el agua. Para remar necesitas un **remo** (Carpintero, novato, en la mesa de carpintero; el carpintero de la ciudad los hace y los vende).
- **Botarla**: en tierra se **empuja con `G`** como la carretilla hasta meterla en el agua (tú te quedas en la orilla); también se saca a la playa tirando de ella.
- **Subir**: mirar → `Enter` sobre una parte libre de la canoa, a su lado (también nadando). Si está en el agua es una prueba de **Marinero** (dificultad 5; sin peligro cerca, *tomas 10*). En la **proa** remas; en la **popa** vas de pasajero. Una persona por casilla.
- **Remar**: con el **remo empuñado** (`w`), tus direcciones mueven la proa y la popa la sigue, en fila. Hacia atrás no se puede: hay que girar. Con `R` remas a toda fuerza (el doble de rápido, cansa como correr). Remar cansa un poco por paso; la carga la hace más lenta. Si te agotas, no remas hasta descansar.
- **Corriente y oleaje**: contra la corriente de un **río**, cada paso es una prueba de **Fuerza** (dificultad 12): si falla, no avanzas. En el **mar** (dificultad 12), un río (10) o agua quieta (5), una prueba de **Marinero** para mantenerla derecha, y con **lluvia o nieve** es 5 más difícil: si falla no avanzas, y si falla **por 10 o más, la canoa vuelca**: todos caen al agua (a nadar) y la carga queda en la canoa, que sigue a flote. Con la habilidad baja, mejor no salir al mar con mal tiempo.
- **Bajar**: `G` (o mirar tu casilla → `Enter`): a tierra si hay a un paso; si no, al agua. También bajas al morir o teletransportarte; la canoa queda donde estaba. Si **sales del juego** a bordo, al volver apareces **en tu mismo asiento** (si la embarcación sigue ahí y nadie lo ocupó); si no, en la orilla más cercana.
- **Pasajeros**: van sentados y se mueven con la canoa; no la guían, pero si llevan un **remo empuñado** **ayudan a remar** (la barra dice `[AYUDANDO A REMAR]`): cada uno ayuda 1, más su modificador de Fuerza (si es positivo), más 1 por cada 4 rangos de Marinero. Esa ayuda se suma a la prueba de Fuerza contra la corriente y da 2 pies más de velocidad por punto (hasta 15 pies entre todos). Ayudar a remar cansa como remar. A bordo **no se nada** ni se cansa uno como nadando.
- **Todos aprenden**: cuando el de la proa tiene que hacer una prueba de Marinero por el oleaje, los demás a bordo también ganan Marinero, la mitad, mirando (en agua tranquila, nadie).
- La carga se abre con `o` (desde a bordo, tu casilla). Cualquiera puede usar una canoa ajena; no se puede empujar mientras alguien va a bordo.
- **El bote de remos** (`====`) funciona igual, pero ocupa **cuatro casillas** (la proa y tres asientos de pasajero, en fila), lleva hasta **1000 lb** y es algo más lento. Se hace con Carpintero (experto): 12 tablas de fresno, 4 correas y un martillo, también en la orilla. Rema uno (el de la proa); los demás van de pasajeros. Es largo: para girar necesita espacio.


### Arrastrar y atar
Con `G` (y la dirección, o mirar → `Enter`) también se **arrastra** lo que no tiene ruedas, si te da la fuerza: arrastrado pesa la quinta parte de lo que pesa (3.5: se arrastran hasta 5 veces tu carga máxima). La barra dice `[ARRASTRANDO · …]` y se mueve contigo igual que la carretilla (si algo lo tapa, se acomoda detrás). `G` otra vez lo suelta.
- **Tu mascota**: la llevas **del cabestro**, aunque no te obedezca: camina con sus patas, así que **su peso no cuenta** (la barra dice `[LLEVANDO · …]`). Es una prueba de Trato con animales (sin peligro cerca, *tomas 10*). No si está montada, enganchada o atada. Al soltarla se queda donde la dejaste. Si está moribunda o enredada, sí se arrastra y pesa.
- **Alguien indefenso**: una criatura o un jugador moribundo, enredado en una red o envuelto en un capullo. Arrastrar a otro jugador en la ciudad es **agresión**.
- **Un montón** del suelo, entero (troncos, piedras, un cadáver para llevarlo al campamento).
- **Muebles y estaciones**: mesa, banco de sierra o de cantero, silla, mesa de carpintero, cama, cofre, comedero, tina, horno, fragua, molino. Al agarrarlo se despega del suelo con todo lo que tiene adentro y, al soltarlo, queda armado donde lo dejaste (sigue siendo de quien lo construyó). Lo de la ciudad no se mueve, y un mueble no se puede meter en la ciudad.
- **Atar donde elijas**: mira algo firme (un árbol, una cerca, un muro, una estación) → `Enter` → *atar ahí a* tu mascota. Tienes que estar al lado y ella a 2 casillas o menos (si no viene, arrástrala); gasta una correa y no se aleja de ese punto. `T` en `m` la desata.
### Carga y agotamiento
**Carga**: lo que llevas pesa (todo, también lo que tienes puesto; mira el peso en el título del inventario `i` o en la hoja `@`). Tu Fuerza marca los límites:

| Fuerza | Ligera hasta | Media hasta | Máximo |
|---|---|---|---|
| 8 | 26 lb | 53 lb | 80 lb |
| 10 | 33 lb | 66 lb | 100 lb |
| 12 | 43 lb | 86 lb | 130 lb |
| 14 | 58 lb | 116 lb | 175 lb |
| 16 | 76 lb | 153 lb | 230 lb |
| 18 | 100 lb | 200 lb | 300 lb |

- **Media**: vas a 20 pies, tu Destreza a la CA no pasa de +3 y Esconderse y Juego de manos tienen −3. **Pesada**: 20 pies, Destreza máx. +1, −6, y corres a ×3. Si tu armadura ya es peor, cuenta la armadura (no se suman).
- **No puedes pasar del máximo**: lo que no quepa no se recoge (y lo que robes o fabriques cae a tus pies). Sigue habiendo como mucho 52 objetos distintos (lo apilable, como los troncos, cuenta como uno).
- Ojo con los troncos: pesan 10 lb cada uno.

**Agotamiento** (0 a 100, en la hoja y en la barra): te cansa **trabajar** (más cuanto más tarda el trabajo: con más rangos te cansas menos), **pelear** (cada ataque que haces, y la mitad por cada ataque que recibes, te dé o no), **correr** y **caminar con carga media o pesada**. Con más Constitución te cansas menos.
- **Fatigado** (desde 50): −2 a Fuerza y Destreza y **no puedes correr**.
- **Exhausto** (desde 90): −6 a Fuerza y Destreza, **vas a media velocidad** y **no puedes correr ni trabajar**.
- **Recuperarte**: **descansando** (`z`) se pasa rápido, y más con **comodidad** (fuego, silla, saco, cama, paredes: ver *Descansar*). Sin descansar también baja, pero muy lento (1 punto por minuto, multiplicado por la comodidad), y solo si estás quieto, fuera de combate y con carga ligera. Antes de una jornada larga lejos de todo, lleva un pedernal (no se gasta), troncos y fibra.

### Tope total: especializarse
- La suma de los rangos de todas tus habilidades no puede pasar de **80** (cuatro habilidades al máximo: lo que pide el nivel 20). Al llegar, **no aprendes nada más**: la habilidad que ibas a subir queda con la barra llena (“esperando: tope total”) y el registro te avisa. Nada se olvida y **no se puede desaprender**: elige bien en qué gastas tus 60 rangos.
- **Bloquear** (`L` en la hoja): una habilidad bloqueada **no aprende** (dice “no aprende”), aunque la uses. Sirve para guardar el tope para las que te importan. `L` otra vez la desbloquea.
- **Entrenamiento automático o manual** (`M` en la hoja): en **automático** (al empezar) sube todo lo que haces. En **manual** solo suben las habilidades que habilitas con `T` (al pasar a manual quedan habilitadas las que ya tienen rangos); las demás no ganan experiencia ni te suben de nivel aunque las uses. Bloquear vale en los dos modos: una habilidad aprende solo si no está bloqueada y, en manual, además está habilitada.
- El tope define a tu personaje: un guerrero que llena sus 80 rangos con combate ya no aprende sigilo.

### Dotes
Capacidades especiales que tienes mientras cumplas sus requisitos (si pierdes rangos por debajo, la pierdes; el registro te avisa). En la hoja (`@`), elige una dote o una habilidad con el cursor y pulsa `Enter` para ver qué da y qué te falta.

| Dote | Requisitos | Qué da |
|---|---|---|
| Correr | Correr 3 | corres a ×5 (×4 con armadura pesada) |
| Aguante | Correr 6 | +4 a las tiradas de Constitución para seguir corriendo |
| Disparo preciso | Tiro con arco 4 | disparas a quien pelea cuerpo a cuerpo con otro sin el −4 |
| Disparo rápido | Tiro con arco 10, Destreza 13 | dos disparos seguidos por asalto (arco, ballesta u honda), los dos a −2; se apaga con `D` en la hoja |
| Afinidad con los animales | Trato con animales 4 | +2 a Trato con animales y a Montar |
| Empatía salvaje | Trato con animales 8, Carisma 13 | −4 a la dificultad de domesticar animales salvajes |
| Golpe mortal | Apuñalar 10, Esconderse 6, Destreza 15 | ver §6, Apuñalar |

**Dotes por grado**: cada habilidad da una dote al llegar a aprendiz (rango 5), experto (10) y maestro (15). El rango 20 no da dote: solo el bono de la tirada y el título más alto. Las de combate y defensa:

| Habilidad | Aprendiz (5) | Experto (10) | Maestro (15) |
|---|---|---|---|
| Cuerpo a cuerpo | **Soltura con las armas**: +1 al ataque cuerpo a cuerpo | **Especialización en armas**: +2 al daño cuerpo a cuerpo | **Crítico mejorado**: amenaza de crítico doble cuerpo a cuerpo (20 → 19–20, 19–20 → 17–20, 18–20 → 15–20) |
| Tiro con arco | **Disparo a bocajarro**: +1 al ataque y al daño a distancia a 6 casillas o menos (también arrojando) | **Disparo rápido** (con Destreza 13; Disparo preciso sigue en 4) | **Crítico mejorado a distancia**: amenaza doble con arco, ballesta u honda |
| Lanzar | **Brazo fuerte**: arrojas un incremento más lejos (la jabalina, de 30 a 36 casillas; no la red ni el lazo) | **Lanzamiento rápido**: dos arrojadizas iguales seguidas por asalto al mismo blanco, las dos a −2 | **Crítico mejorado arrojadizo**: amenaza doble con lo que arrojas |
| Apuñalar | **Golpe a traición**: tu ataque furtivo vale también contra quien pelea con otro, aunque te vea | **Golpe mortal** (con Esconderse 6 y Destreza 15) | **Golpe incapacitante**: tu ataque furtivo además le quita 2 de Fuerza (a una criatura, 2 de daño más) |
| Armadura | **Competencia: armadura media** | **Competencia: armadura pesada** | **Segunda piel**: −1 al penalizador y +1 a la Destreza máxima de cualquier armadura |
| Escudo | **Competencia: escudo pesado** | **Competencia: escudo torre** | **Escudo mejorado**: +1 a la CA de tu escudo |

Las de movimiento, sigilo y percepción:

| Habilidad | Aprendiz (5) | Experto (10) | Maestro (15) |
|---|---|---|---|
| Correr | **Pies ligeros**: +10 pies a tu velocidad | **Incansable**: correr te cansa la mitad | **Sprint**: una vez por día de juego, `V` te hace correr a ×10 durante 3 asaltos |
| Nadar | **Nadador**: +2 a Nadar | **Pulmones**: bajo el agua aguantas la respiración el doble | **Nadar con armadura**: la armadura ya no resta el doble a Nadar |
| Trepar | **Escalador**: +2 a Trepar | **Agarre firme**: solo te caes si fallas por 10 o más (sin la dote, por 5) | **Trepador incansable**: trepar no te cansa |
| Montar | **Combate montado**: una vez por asalto, cuando golpean a tu montura tiras Montar contra el ataque; si lo igualas, no la toca | **Disparo montado**: disparas o arrojas sin el −4 de hacerlo en movimiento (montado, conduciendo una carreta o a bordo) | **Carga**: +2 al daño cuerpo a cuerpo montado si te moviste en el asalto |
| Esconderse | **Sigiloso**: +2 a Esconderse | **Paso sigiloso**: en sigilo vas a velocidad completa | **Esconderse a plena vista**: te ocultas aunque te estén mirando |
| Juego de manos | **Manos rápidas**: +2 a robar y a forzar cerraduras | **Sin rastro**: la víctima y los testigos tienen −5 para notar tu robo o tu ganzúa | **Elegir qué robar**: al robar se abre la lista de lo que no lleva puesto y eliges (con la dificultad de su grado) |
| Percepción | **Alerta**: +2 a Percepción | **Oído fino**: oyes moverse a los ocultos a 12 casillas (sin la dote, a 8) | **Ojo de lince**: ves sin tirada a quien se oculta a tu lado |

Las de animales y embarcaciones:

| Habilidad | Aprendiz (5) | Experto (10) | Maestro (15) |
|---|---|---|---|
| Trato con animales | **Amansar**: cada sesión de entrenamiento que sale cuenta por dos | **Lealtad**: con hambre, tus mascotas pierden la lealtad a la mitad | **Señor de las bestias**: una mascota más de las que te da tu rango |
| Marinero | **Remero**: remar te cansa la mitad | **Buen rumbo**: la embarcación que remas va un 25 % más rápido | **Lobo de mar**: nunca vuelcas por el oleaje, ni con mal tiempo (como mucho no avanzas) |

(Afinidad con los animales y Empatía salvaje siguen como estaban.)

Los **oficios** tienen las tres con la misma idea y un nombre propio cada uno:
- **Aprendiz (5)**: al fallar una receta pierdes solo la **mitad** del material (redondeando hacia abajo; en el barril, no pierdes el ingrediente). Minero y Demolición, que no gastan material al fallar: **+2** a la tirada.
- **Experto (10)**: trabajas un **25 % más rápido** (y por eso te cansas menos); el barril fermenta un 25 % más rápido.
- **Maestro (15)**: **+1 producto**: las recetas dan uno más (un 10 % más si dan muchos, como las flechas; las monedas y las llaves no), y talar, picar, recolectar, despiezar o cosechar dan uno más (desmontar lo construido, no). Demolición: +1 al daño de cada golpe; Cervecería: +2 a la tirada.

| Oficio | Aprendiz (5) | Experto (10) | Maestro (15) |
|---|---|---|---|
| Leñador | Hachazo certero | Talador veloz | Ojo para la madera |
| Minero | Golpe seguro | Pico incansable | Ojo para la veta |
| Supervivencia | Manos curtidas | Hombre de campo | Cosecha del monte |
| Curtidor | Cuchillo fino | Curtido rápido | Cuero generoso |
| Carpintero | Medir dos veces | Cepillo ligero | Buen aprovechamiento |
| Mampostero | Cincel firme | Mano de obra | Cantera generosa |
| Herrero | Mano firme | Martillo rápido | Forja generosa |
| Flechero | Pulso de flechero | Emplumado rápido | Haz generoso |
| Demolición | Ariete | Derribo rápido | Golpe demoledor |
| Agricultura | Buen sembrador | Labrador incansable | Cosecha abundante |
| Cocina | Buena sazón | Fogón rápido | Olla generosa |
| Cervecería | Malta cuidada | Fermento vivo | Maestro cervecero |
| Cerrajería | Lima fina | Torno rápido | Cerrajero generoso |
| Trampero | Mano de trampero | Cavador rápido | Trampa invisible (+2 a la tirada: fosos más difíciles de ver) |

### Competencias
Saber llevar una armadura o un escudo.

Ya no son competencias aparte: son dos **habilidades**, **Armadura** y **Escudo**, que suben **recibiendo ataques** con ese equipo puesto (más cuanto más le cuesta al enemigo fallar; un enemigo que nunca te acierta no te enseña nada). Sus rangos te hacen competente:

| Competencia | Hace falta |
|---|---|
| Armadura ligera | nada (novato) |
| Armadura media | Armadura 5 (aprendiz) |
| Armadura pesada | Armadura 10 (experto) |
| Escudo ligero (también la rodela) | nada (novato) |
| Escudo pesado | Escudo 5 (aprendiz) |
| Escudo torre | Escudo 10 (experto) |

Así cada uno sube Armadura y Escudo hasta donde le conviene: un arquero o un ladrón con armadura ligera no necesita más, y el penalizador de la armadura resta además a Sigilo, Robar, Trepar y Nadar.

- **Sin competencia**, el penalizador de la armadura o el escudo se resta a tu ataque. El registro avisa al ganarla.
- **Entrenamiento**: cada 4 rangos, la armadura te estorba menos: su penalizador baja 1 (hasta 0) y su Destreza máxima sube 1. Con Escudo, baja 1 el penalizador del escudo. La hoja (`@`) lo muestra.
- Las **armas** van por grados: cualquiera sabe usar las **sencillas** (todos los comienzos empiezan con armas sencillas; las hachas y picos de los oficios son herramientas). Las **marciales** (espadas, hachas, arcos) dan −4 al ataque hasta que llegas a **aprendiz** (rango 5) en su habilidad, y las **exóticas** (espada bastarda, hacha de guerra enana, cadena armada, boleadoras, ballesta de mano) hasta **experto** (rango 10). La habilidad es Cuerpo a cuerpo para las de mano, Tiro con arco para arcos y ballestas, y Lanzar para lo que se arroja. La ficha del arma lo dice.

## 6. Combate
- **Tiempo real**: un **asalto** dura 1,5 segundos. Cada uno ataca como mucho una vez por asalto.
- **Atacar**: activa el modo combate con `!` y muévete contra el objetivo. Sin el modo combate, chocar con alguien no hace nada (te lo recuerda el registro). Cuidado: hay PvP, también puedes atacar a otros jugadores y ellos a ti.
- **La tirada**: d20 + tu ataque (rango de Cuerpo a cuerpo + Fuerza) contra la **CA** del objetivo. Si iguala o supera, impactas. Un 20 natural siempre impacta y un 1 natural siempre falla. El registro muestra la tirada completa: `14+3 = 17 contra CA 15`.
- **Críticos**: cada arma amenaza crítico con ciertos resultados (la espada larga con 19–20). Si amenazas, se tira otra vez para confirmar; si se confirma, el daño se multiplica (×2, ×3 según el arma).
- **Daño**: el dado del arma + tu modificador de Fuerza (×1,5 con armas a dos manos).
- **CA**: 10 + armadura + escudo + Destreza (la armadura limita cuánta Destreza cuenta).
- **Velocidad**: un humano camina 30 pies (unas 4 casillas por segundo); con armadura media o pesada, 20 pies.
- **Iniciativa**: si dos ataques ocurren a la vez, va primero quien tiene más Destreza (tirada de d20 + Destreza).
- **Equiparse** en combate gasta tu ataque de ese asalto.

### Ataque automático (`a`)
- **`a`** ataca a tu **objetivo** con lo que empuñas: si es un arco, una ballesta o una honda y llevas su munición, disparas; si no, cuerpo a cuerpo (enciende el modo combate). Te acercas solo y lo **persigues hasta que cae**, lo pierdes de vista o haces otra cosa (moverte lo corta).
- **Tu objetivo** es el último al que atacaste (chocando en modo combate, con mirar → atacar o con `a`), al que disparaste con `f`, o el que elegiste en mirar (`x`) con `Tab`. En mirar, `a` (o `p`) sobre alguien lo ataca enseguida, sin `Enter`. Su casilla **parpadea en rojo**. Se olvida cuando muere o lo pierdes de vista.
- **Sin objetivo**, `a` elige la criatura **hostil** (las que se ven en rojo) más cercana. A un animal tranquilo, a un vecino o a otro jugador solo lo ataca si antes lo elegiste. Nunca ataca a tu mascota.

### Correr
- **`R`** activa o desactiva la carrera. Corres a **×4** tu velocidad (×3 con armadura o carga pesada; fatigado no puedes correr): un humano pasa de unas 4 a unas 16 casillas por segundo. El panel del personaje muestra `[CORRIENDO · aliento N/M]`.
- **Mientras corres** no puedes atacar, disparar, arrojar ni robar, y estás **desprevenido**: quien te ataque no cuenta tu Destreza en tu CA (y un pícaro te puede meter su ataque furtivo). Correr y el sigilo no se pueden usar a la vez.
- **Aliento**: puedes correr tantos asaltos como tu **Constitución**. Después, cada asalto tiras Constitución contra 10 + los asaltos de más. Si fallas, te quedas **sin aliento**: dejas de correr y no puedes volver a hacerlo durante 15 s (`[SIN ALIENTO]`). Sin correr, recuperas el aliento poco a poco (un asalto por asalto).
- Correr **en peligro** (en combate o perseguido por una criatura) entrena la habilidad Correr; correr por el campo sin peligro no. Con Correr 3 ganas la dote **Correr** (×5; ×4 con armadura pesada) y con Correr 6 la dote **Aguante** (+4 a las tiradas de Constitución).
- **Sprint** (`V`, dote de Correr 15): corres a ×10 durante 3 asaltos, una vez por día de juego (2 h). Tu personaje alterna con `»` en el mapa y el panel dice `SPRINT ×10`.
- **Las criaturas también corren** si tú corres y estás lejos: escapar depende de quién tenga más aliento (y de esconderte cuando las pierdas de vista).

### Combate a distancia
- **Disparar** (`f`): empuña un arco, una ballesta o una honda y lleva su munición (flechas, virotes, balas o piedras de honda). Cada disparo gasta una. Para elegir cuál, dispara desde la ficha de esa munición (`i` → munición → `f`); si no, se usa la primera que llevas. La munición cambia el ataque según su material (ver §5, Flechero).
- **Arrojar** (`F`): puedes arrojar **cualquier objeto**. Daga, lanza y jabalina están hechas para eso; cualquier otra cosa es un arma improvisada (−4 al ataque, 1d4 de daño, poco alcance). Si arrojas tu arma, te quedas sin ella hasta recogerla. Las **jabalinas se apilan** como la munición: si empuñas una pila, al arrojar una sigues empuñando las demás.
- **Carcaj** (`Q`): elige qué munición, arma arrojadiza, **piedras**, **redes** o **lazos** usa el **autodisparo** (`p`). Las redes y los lazos se apilan en el inventario como las jabalinas; arrojados desde el carcaj, la persecución termina en cuanto atrapas al blanco (enredado o enlazado). Las piedras se arrojan como arma improvisada (−4 al ataque, 1d4, poco alcance), pero sirven para cazar o defenderte cuando no tienes otra cosa. Se llena solo con lo primero de eso que recoges (si está vacío o ya no llevas lo que tenía) y el panel lo muestra (`[CARCAJ · 18 flechas]`). **El carcaj manda**: `f` dispara o arroja lo del carcaj, y si llevas jabalinas o piedras en él, `a` las arroja aunque empuñes un arco (con munición en el carcaj, el arco dispara esa).
- **Autodisparo** (`p`, como DCSS): igual que el ataque automático (`a`, mismo objetivo), pero con lo del carcaj: munición (hace falta empuñar su arco, ballesta u honda), jabalinas o piedras (aunque empuñes una espada). Te pones a tiro donde lo veas y sigues disparando o arrojando hasta que cae, lo pierdes de vista o se te acaba lo del carcaj.
- **La tirada**: d20 + rango de **Tiro con arco** (al disparar) o de **Lanzar** (al arrojar) + **Destreza**, −2 por cada incremento de distancia que superes (el incremento depende del arma; cada casilla son 5 pies), −4 con un arma marcial sin rangos en esa habilidad, y −4 si el objetivo está peleando cuerpo a cuerpo con otro (salvo con la dote Disparo preciso), y −4 si disparas o arrojas mientras te mueves montado, conduciendo una carreta o a bordo (salvo con la dote Disparo montado).
- **Alcance**: 10 incrementos disparando, 5 arrojando, y nunca más allá de lo que ves.
- **Daño**: el del arma (las piedras de honda, 1d3). Las arrojadizas y la honda suman tu Fuerza; los arcos solo la restan si es negativa; la ballesta no la usa.
- **Por dónde va**: el proyectil sigue la línea recta y golpea al **primero** que se cruce. Muros, columnas, árboles y otras cosas opacas lo frenan.
- **Después**: lo que lanzas cae al suelo donde llegó y puedes recogerlo. La munición que impacta se rompe la mitad de las veces. Al recoger munición se junta con la que ya llevas.
- Disparar o arrojar comparte el asalto con el cuerpo a cuerpo: un ataque cada 1,5 s (con la dote Disparo rápido, dos disparos seguidos en ese asalto).
- **Dotes de disparo** (salen solas, el registro te avisa; las tiene también el cazador de la ciudad): **Disparo preciso** (Tiro con arco 4): sin el −4 por disparar a quien pelea cuerpo a cuerpo con otro. **Disparo rápido** (Tiro con arco 10 y Destreza 13): cada disparo sale doble, dos seguidos al mismo blanco, los dos a −2; el segundo solo si el primero le dio a alguien que sigue en pie y te queda munición. Disparo preciso vale también al arrojar; Disparo rápido solo al disparar (para arrojar dos por asalto está Lanzamiento rápido, Lanzar 10).
- Con un arco o una ballesta en las manos, si chocas contra alguien en modo combate peleas a puñetazos.

### Trueque con otros jugadores
Míralo (`x`) y `Enter` → **comerciar (trueque)** (si está lejos, vas hasta él). Se abre a los dos la misma ventana: a la izquierda tu inventario y a la derecha **tu oferta** y **la suya**, cada una con lo que vale (el precio de referencia; las monedas, su valor) y si ya aceptó.
- Elige un objeto (letra o flechas) y `Espacio` ofrece 1 más, `+` 10 más, `-` 1 menos, `*` todo, `0` lo saca de la oferta. Las monedas se ofrecen igual. Lo equipado no se puede ofrecer.
- `=` **iguala**: agrega de tus monedas lo que le falta a tu oferta para valer lo mismo que la suya.
- `Enter` **acepta** (otra vez, retira la aceptación). Cualquier cambio de cualquiera de los dos borra las dos aceptaciones. Cuando aceptan los dos, el intercambio se hace de una vez (si a alguno no le cabe o no puede cargarlo, avisa y no se hace). Aceptar sin pedir nada es **regalar**.
- `Esc` cancela el trueque para los dos; también se cancela si se alejan, si alguno cae o sale del juego.

### Sigilo y robo
- **Sigilo** (`s`): vas a media velocidad e intentas ocultarte. El panel del personaje muestra `[SIGILO]`, `[OCULTO]` cuando nadie te ve o `[OCULTO · te ven N]` si alguien te tiene localizado.
- **Quien ya te estaba mirando te sigue viendo**: para esconderte de alguien tienes que salir de su vista (detrás de una columna, de árboles, de juncos) y volver a entrar sin que te descubra.
- Cada asalto, quien te tiene a la vista y no te ha descubierto tira su percepción (**Avistar**) contra tu **Esconderse** (−1 por cada 2 casillas de distancia; −10 para ti si no tienes nada opaco al lado donde cubrirte). Si te moviste, también tira **Escuchar** contra tu Esconderse. Si gana alguna, te descubre (te avisa el registro). Si es un jugador, entrena **Percepción**.
- **Quien no te ve también puede oírte**: si te mueves en sigilo a 8 casillas o menos de un jugador que no te tiene a la vista (detrás de un muro, a oscuras), tira Percepción (−1 cada 2 casillas) contra tu **Moverse sigilosamente**; si gana, lee "Oyes pasos sigilosos al este, a unos 5 m": sabe hacia dónde, pero no quién eres ni te ve. Como mucho una tirada cada 10 segundos. A ti no te avisa. Quedarte quieto no hace ruido.
- Además, cualquiera puede **buscarte a propósito**, con ventaja sobre la detección automática: leyendo la zona (`E`) tira Percepción **+5** (y también te puede oír), e inspeccionando tu casilla o una de al lado (`e`) tira con **+10**. Atención de fondo < leer la zona < inspeccionar.
- **De noche**, si estás **a oscuras** (`[A OSCURAS]` en el panel: ninguna luz te alumbra), no necesitas nada opaco al lado para esconderte y quien te busca tiene **−5** a Avistar (−2 al amanecer o al atardecer). Quien ve en la oscuridad (el kobold) no sufre esto.
- Quien no te ha descubierto **no te ve**: no apareces en su pantalla, las criaturas no te persiguen y no lee lo que haces.
- **Atacar sin ser visto**: el objetivo está desprevenido: +2 a tu ataque y no suma su Destreza a la CA. Atacar o recibir un ataque te deja a la vista; si sigues en sigilo, al asalto siguiente vuelves a intentar ocultarte.
- **Robar** (`r` + dirección): solo a otro jugador que tengas al lado. Tu mano toca **un objeto al azar** de los que no lleva puestos (con la dote Elegir qué robar, Juego de manos 15, se abre la lista y eliges; la primera fila roba al azar) y tiras **Juego de manos** (+2 si estás oculto en sigilo) contra la **dificultad de su grado**: monedas y baratijas (materiales, carnada) **novato, 10**; herramientas (también las llaves), comida, ropa, luces y munición **aprendiz, 17**; armas, armaduras y escudos **experto, 22**; joyas y lo de mithral, adamantina, madera oscura u oso **maestro, 27**. Si sale, te lo llevas; si fallas sin que te noten, el registro te dice qué tocaste y su dificultad. La víctima tira su percepción contra tu tirada (−5 si estás a oscuras de noche, −2 al amanecer o al atardecer y otros −5 si estás oculto y no te había descubierto): **si la iguala, te retiene la mano**: no te llevas nada y quedas a la vista. Si no se da cuenta, ni se entera. Robar gasta tu acción del asalto. La víctima entrena Percepción.

### Apuñalar: pícaro y asesino
- **Ataque furtivo**: si impactas a alguien **desprevenido** (no te descubrió) o **flanqueado** (tienes a otro enemigo suyo justo del lado opuesto: una criatura que lo persigue o un jugador en modo combate), le haces +1d6 de daño por cada 2 rangos de **Apuñalar** (redondeando hacia arriba). A distancia solo vale a 6 casillas o menos, y no hay flanqueo. El log lo muestra: "(ataque furtivo +2d6: 7)".
  - Esos ataques entrenan Apuñalar aunque todavía no tengas ningún dado.
- **Golpe mortal** (dote: Apuñalar 10, Esconderse 6 y Destreza 15; el registro te avisa).
  - Cómo se usa: en sigilo y sin que te descubra, **observa** a tu objetivo durante 3 asaltos (4,5 s) y atácalo cuerpo a cuerpo.
  - Si impactas, tira Fortaleza contra 10 + tus dados de furtivo + tu modificador de Inteligencia. Si falla, una criatura muere en el acto y un jugador cae moribundo.
  - Si te descubre o lo pierdes de vista, el estudio vuelve a empezar.

### Nadar y trepar
- **Primero actívalos con `"`**: nadar y trepar árboles vienen desactivados para que un descuido no te ahogue ni te tire de un árbol. Desactivados, no entras al agua ni subes a un árbol (te avisa); si ya estás en el agua o en un árbol, puedes seguir moviéndote ahí y salir. Tu elección se guarda con el personaje.
- **El agua se puede cruzar nadando**: camina hacia un lago, un charco, un río o el mar. Cada paso tira Nadar + Fuerza contra una dificultad: **10** en lagos y charcos, **15** en ríos y **20** en el mar. La lava no.
  - Si sale, avanzas, pero a un cuarto de tu velocidad. Si falla, no avanzas.
  - Si **fallas por 5 o más estando en el agua, te hundes**: aguantas la respiración el doble de tu Constitución en asaltos. Después, cada asalto tiras Constitución y, si fallas, **te ahogas** (pierdes PG). Para salir, muévete: un paso con éxito te devuelve a la superficie.
  - La armadura pesa el doble al nadar, y cargar más que una carga ligera también resta. **Nadar cansa mucho.**
  - Nadando no puedes atacar, trabajar ni usar objetos.
- **Trepar muros de piedra** (cualquiera: la muralla de la ciudad o los que construyen los jugadores): mirar (`x`) → `Enter` → *trepar el muro*. Es **muy difícil** (Trepar + Fuerza contra **28**) y si fallas por 5 o más te caes (1d6). Arriba andas por encima del muro sin tirar más, y bajas a cualquier casilla libre. Chocar contra una pared no te hace trepar. Las aves, que trepan, pasan por encima de los muros.
- **Trepar cercas y tranqueras**: mirar (`x`) → `Enter` → *trepar la cerca* (o *la tranquera*). Es **fácil** (Trepar contra **10**); quedas arriba y das un paso para bajar del otro lado (por encima de la cerca no se camina). Si fallas por 5 o más, te caes (1d6). Los animales no las trepan: los corrales siguen sirviendo.
- **Trepar cansa** (un poco por cada intento: árbol, muro o cerca), salvo con la dote Trepador incansable (Trepar 15).
- **Trepar**: camina hacia un árbol y tiras Trepar + Fuerza contra 15. Arriba ves desde ahí, y los animales que no trepan no pueden alcanzarte (la víbora y la rata sí). Si fallas por 5 o más, te caes (1d6). Para bajar, camina a una casilla libre.

### Venenos y enfermedades
- **Veneno** (víbora): al morderte tiras Fortaleza contra 11. Si fallas, pierdes 1d6 de **Constitución**; al minuto tiras otra vez.
- **Fiebre de la mugre** (mordedura de rata terrible, o comer carne, pescado o huevos **crudos**): si fallas Fortaleza contra 12, te contagias (la barra dice `[ENFERMO]`). Unos días de juego después empieza: cada día tiras Fortaleza; si fallas, pierdes 1d3 de Destreza y 1d3 de Constitución. Dos salvaciones seguidas te curan.
- **Curarse**: la fiebre se pasa sola con dos salvaciones seguidas (un día de juego dura 2 horas: son varias horas de juego). Para no esperar:
  - **El sacerdote del templo** (un `@` amarillo pálido junto al altar): míralo (`x`) → `Enter` → *pedirle que te quite la enfermedad*. Cuesta **150 po** (el precio de la plegaria). Lo que ya perdiste de Destreza y Constitución no te lo devuelve: eso vuelve descansando. Si estás **envenenado**, *pedirle que neutralice el veneno*: **280 po** (el precio de D&D); ya no tienes que resistir la segunda tirada, pero lo perdido tampoco vuelve.
  - **Remedio de hierbas** (gratis, con Supervivencia): busca **hierbas medicinales** cortando **flores** con cuchillo (`c`) o inspeccionando (`e`) hierba, pasto, flores o musgo. Con 2 hierbas, junto a una fogata, prepara un **remedio** (`C`). Aplícalo desde su ficha (`i` → el remedio → `u`, y `.` para ti o la dirección de otro jugador) o mirando a un compañero enfermo → `Enter`. Quien lo aplica tira **Supervivencia** contra 12: si sale, cuenta como **una salvación superada** (dos seguidas curan: dos remedios bien aplicados te curan ya). Salga o no, el remedio se gasta.
  - **Remedios mejores** (grados): el **remedio fuerte** (experto: 2 **hierbas de sangre**, que se encuentran inspeccionando musgo o barro, + 1 hierba medicinal) suma **+4** a la tirada; el **elixir de flor de luna** (maestro: 1 **flor de luna**, que solo se encuentra **de noche** inspeccionando flores, + 1 hierba medicinal) **cura sin tirada**. Mirar a alguien → `Enter` usa el mejor que lleves.
- **Asa lo que comes**: es la forma más barata de no enfermarte.
- Lo perdido es **temporal**: recuperas 1 punto de cada característica por día de juego, **5 veces más rápido descansando** (`z`), y solo **sin hambre ni sed**. Bajar la Constitución también baja tus PG máximos. **Si tu Constitución llega a 0, mueres.**

### Caer y morir
- **0 PG**: incapacitado. **Por debajo de 0**: moribundo, caes al suelo, no puedes moverte ni atacar y pierdes 1 PG por asalto. Cada asalto tienes un 10 % de dejar de desangrarte. Si te vuelven a golpear, vuelves a desangrarte.
- **−10 PG**: mueres y te conviertes en **fantasma**. Donde caíste queda tu **cadáver** (`%`) con todo lo que llevabas: cualquiera puede registrarlo (mirar `x` → `Enter` → *registrar el cadáver*). A los **3 días de juego** el cadáver se pudre y desaparece, pero lo que tenía sigue en el suelo. Los vendedores, los guardias y la demás gente de la ciudad también dejan su cadáver.
- **Fantasma**: eres incorpóreo. **Atraviesas todo**: muros, puertas, agua y a los demás, sin nadar ni cansarte. No puedes atacar, hablar ni tocar objetos. Mirar → `Enter` solo te ofrece ir hasta un lugar y volver a la vida.
- **El plano etéreo**: como fantasma ves el mundo en una gama **fría** —azules cobalto, cianes y verdes azulados, sin tonos cálidos (el fuego no calienta la vista)— y en una penumbra constante, de día y de noche. Los **altares** brillan como un farol (los muros cortan su luz: se ven al entrar o por la puerta).
- **Sentir el altar** (`E`): un fantasma no lee la zona; en cambio **siente hacia dónde queda el altar más cercano** (del templo o de una ermita). Tira Percepción contra una dificultad que sube con la distancia (+1 cada 250 m): si sale, te dice el rumbo («al noreste») y un destello cian marca ese lado en el mapa; si sale holgado (por 5 o más), también cuán lejos está (muy cerca, no muy lejos, lejos, muy lejos). Si falla, solo un tirón difuso: vuelve a intentarlo. Con poca Percepción hacen falta más intentos; cada uno gasta el asalto, cansa un poco y entrena Percepción.
- **Volver a la vida**: ve a un **altar** (`É`): el del **templo** de la ciudad, en la mitad este de la plaza, o el de una **ermita**, pequeñas capillas de piedra repartidas por el mundo (unas pocas, a varios kilómetros unas de otras; como fantasma atraviesas todo, así que puedes ir en línea recta). Míralo (`x`) → `Enter` → *volver a la vida*; si estás lejos, vas solo. Vuelves **desnudo** (lo tuyo sigue en tu cadáver) y **débil**: −2 a Fuerza, Destreza y Constitución (se recupera 1 punto por día de juego, 5 veces más rápido descansando junto a una fogata), la mitad de tus PG y **fatigado**.
- **Curación**: fuera de combate (10 s sin atacar ni ser atacado) recuperas tantos PG como tu nivel cada minuto, más seguido con **comodidad** (×2 junto al fuego…); **descansando** (`z`), además 3 veces más seguido (junto a una fogata, cada 10 segundos).

## 7. Objetos
- Tres ranuras: **arma**, **armadura** y **escudo**. Un arma a dos manos no se puede usar con escudo.
- En el suelo: `)` es un arma, `[` una armadura o un escudo, `(` munición, `=` un tronco, `*` una piedra y `%` un cadáver (el de una persona tapa lo que llevaba: regístralo). Varios objetos en la misma casilla forman un **montón** (se dibuja en blanco). Al pisarlo, el registro te dice qué hay.
- Sin arma peleas con los puños (1d3).

### Armas
| Arma | Tipo | Manos | Daño | Crítico |
|---|---|---|---|---|
| Garrote | sencilla | 1 | 1d6 | 20/×2 |
| Daga | sencilla | 1 | 1d4 | 19–20/×2 |
| Maza ligera | sencilla | 1 | 1d6 | 20/×2 |
| Lanza | sencilla | 2 | 1d8 | 20/×3 |
| Espada corta | marcial | 1 | 1d6 | 19–20/×2 |
| Espada larga | marcial | 1 | 1d8 | 19–20/×2 |
| Hacha de batalla | marcial | 1 | 1d8 | 20/×3 |
| Espadón | marcial | 2 | 2d6 | 19–20/×2 |
| Hachuela | marcial | 1 | 1d6 | 20/×3 |
| Pico ligero | marcial | 1 | 1d4 | 20/×4 |
| Pico pesado | marcial | 1 | 1d6 | 20/×4 |
| Tridente | marcial | 1 | 1d8 | 20/×2 |
| Maza pesada | sencilla | 1 | 1d8 | 20/×2 |
| Lucero del alba | sencilla | 1 | 1d8 | 20/×2 |
| Hoz | sencilla | 1 | 1d6 | 20/×2 |
| Bastón | sencilla | 2 | 1d6 | 20/×2 |
| Estoque | marcial | 1 | 1d6 | 18–20/×2 |
| Cimitarra | marcial | 1 | 1d6 | 18–20/×2 |
| Martillo de guerra | marcial | 1 | 1d8 | 20/×3 |
| Mangual ligero | marcial | 1 | 1d8 | 20/×2 |
| Mangual pesado | marcial | 2 | 1d10 | 19–20/×2 |
| Gran hacha | marcial | 2 | 1d12 | 20/×3 |
| Alabarda | marcial | 2 | 1d10 | 20/×3 |
| Gran clava | marcial | 2 | 1d10 | 20/×2 |
| Espada bastarda | exótica | 1 | 1d10 | 19–20/×2 |
| Hacha de guerra enana | exótica | 1 | 1d10 | 20/×3 |
| Cadena armada | exótica | 2 | 2d4 | 20/×2 (alcance: a 1 y a 2 casillas) |
| Lanza larga | sencilla | 2 | 1d8 | 20/×3 (alcance) |
| Guja | marcial | 2 | 1d10 | 20/×3 (alcance) |
| Bisarma | marcial | 2 | 2d4 | 20/×3 (alcance) |
| Ranseur | marcial | 2 | 2d4 | 20/×3 (alcance) |
| Guadaña | marcial | 2 | 2d4 | 20/×4 |

**Armas de alcance** (lanza larga, guja, bisarma, ranseur): pegan a **2 casillas**, por encima de un compañero o de lo que no tape la vista, pero **no al que tienes al lado** (está demasiado cerca: apártate un paso o cambia de arma). Atacar con `a` o mirar → `Enter` ya se coloca solo a 2 casillas. La **cadena armada** pega a 1 y a 2. La **alabarda** es de asta pero se usa de cerca, como un hacha grande (sin alcance, como en D&D 3.5). Las **criaturas Grandes y altas** (el ogro, el zombi ogro, el cocodrilo gigante) también pegan a 2 casillas: para pelear con ellas tienes que meterte bajo su alcance.

**Armas que barren**: algunas pegan a más de uno, con una tirada de ataque aparte por cada enemigo. **En fila** (lanza larga, guja, ranseur, alabarda): también al que está justo detrás de tu blanco, en la misma línea. **En arco** (gran hacha, espadón, guadaña): también a los enemigos de las tres casillas a tu lado que miran hacia tu blanco. Nunca barren a tus mascotas ni a otros jugadores. El **ogro** y el **zombi ogro** barren en arco con su gran clava: si peleas junto a un compañero o a tu mascota, os puede pegar a los dos.

Las armas sencillas de metal (daga, maza ligera y pesada, lucero del alba, hoz, lanza, lanza corta, lanza larga, jabalina, dardos) y las herramientas son **de cobre** (−1 al ataque y al daño); las mismas **de hierro** no tienen ese −1 y las **de acero** dan +1 (ver §5, Herrería). El bastón y la gran clava son de madera (Carpintero).

Las hachas (hachuela, hacha de batalla), los picos y los cuchillos (cuchillo de cazador; la daga también, peor) también son **herramientas** para los oficios: basta con llevarlas.

**La red** (del reciario): arrójala (`F`, con Lanzar) a alguien a 2 casillas o menos. Es un ataque **de toque** (no cuenta la armadura ni el escudo del blanco) y **no hace daño**: si impacta, el blanco queda **enredado**. No puede moverse, tiene −2 al ataque y −2 a la CA. Cada vez que intenta moverse (una vez por asalto) prueba soltarse con lo que le convenga: **zafarse con Juego de manos** contra 20 (un animal usa su Destreza) o **romperla** con Cuerpo a cuerpo + Fuerza contra 25 (un animal, su fuerza de presa). Entrenas la que usaste. Juego de manos sufre el penalizador de la armadura. Las redes se apilan en el inventario y van al carcaj (`Q`). La red **va con el enredado** (si lo arrastras, viene con él) y cae a sus pies cuando se suelta o muere: recógela para volver a usarla. Con el tridente lo rematas. También sirve para tenderla en el agua (§5, Trampas). Si te enredan a ti, la barra muestra `[ENREDADO]`: muévete para intentar soltarte.

### Armas a distancia y arrojadizas
| Arma | Tipo | Manos | Daño | Crítico | Incremento | Munición |
|---|---|---|---|---|---|---|
| Daga | sencilla | 1 | 1d4 | 19–20/×2 | 10 pies | se arroja |
| Lanza | sencilla | 2 | 1d8 | 20/×3 | 20 pies | se arroja |
| Jabalina | sencilla | 1 | 1d6 | 20/×2 | 30 pies | se arroja |
| Tridente | marcial | 1 | 1d8 | 20/×2 | 10 pies | se arroja |
| Red | marcial | 1 | — (enreda) | — | 10 pies (como mucho 2 casillas) | se arroja |
| Honda | sencilla | 1 | 1d4 | 20/×2 | 50 pies | balas o piedras de honda |
| Ballesta ligera | sencilla | 2 | 1d8 | 19–20/×2 | 80 pies | virotes |
| Arco rústico | marcial | 2 | 1d6 (−1 al ataque) | 20/×3 | 60 pies | flechas |
| Arco corto | marcial | 2 | 1d6 | 20/×3 | 60 pies | flechas |
| Arco largo | marcial | 2 | 1d8 | 20/×3 | 100 pies | flechas |
| Lanza corta | sencilla | 1 | 1d6 | 20/×2 | 20 pies | se arroja |
| Dardos | sencilla | 1 | 1d4 | 20/×2 | 20 pies | se arrojan (se apilan, van al carcaj) |
| Ballesta pesada | sencilla | 2 | 1d10 | 19–20/×2 | 120 pies | virotes |

Las ballestas ligera y pesada de cobre (las de los kits y las de novato) tienen −1 al ataque y al daño; las de hierro, la ficha de la tabla; las de acero, +1 al ataque.
| Hacha arrojadiza | marcial | 1 | 1d6 | 20/×2 | 10 pies | se arroja |
| Martillo ligero | marcial | 1 | 1d4 | 20/×2 | 20 pies | se arroja |
| Arco corto compuesto | marcial | 2 | 1d6 + Fuerza | 20/×3 | 70 pies | flechas |
| Arco largo compuesto | marcial | 2 | 1d8 + Fuerza | 20/×3 | 110 pies | flechas |
| Boleadoras | exótica | 1 | 1d4 | 20/×2 | 10 pies | se arrojan (se apilan) |
| Ballesta de mano | exótica | 1 | 1d4 | 19–20/×2 | 30 pies | virotes |

La munición viene en pilas (`20 flechas de hierro`) y por material: madera, piedra, hueso, hierro y acero (ver §5, Flechero). Las de distinto material no se juntan.

### Armaduras y escudos
| Pieza | Tipo | CA | Des máx. | Penalizador | Velocidad |
|---|---|---|---|---|---|
| Armadura acolchada | ligera | +1 | 8 | 0 | 30 |
| Acolchada de lino | ligera | +1 | 9 | 0 | 30 (obra maestra, pesa la mitad) |
| Armadura de cuero | ligera | +2 | 6 | 0 | 30 |
| Cuero tachonado | ligera | +3 | 5 | −1 | 30 |
| Camisote de mallas | ligera | +4 | 4 | −2 | 30 |
| Cota de mallas | media | +5 | 2 | −5 | 20 |
| Armadura de pieles | media | +3 | 4 | −3 | 20 |
| Cota de escamas | media | +4 | 3 | −4 | 20 |
| Coraza | media | +5 | 3 | −4 | 20 |
| Armadura de bandas | pesada | +6 | 1 | −6 | 20 |
| Armadura laminada | pesada | +6 | 0 | −7 | 20 |
| Media armadura | pesada | +7 | 0 | −7 | 20 |
| Armadura completa | pesada | +8 | 1 | −6 | 20 |
| Rodela | escudo ligero | +1 | — | −1 | — (se lleva con arco o ballesta) |
| Escudo ligero de madera o de hierro | escudo ligero | +1 | — | −1 | — |
| Escudo pesado de madera o de hierro | escudo pesado | +2 | — | −2 | — |
| Escudo torre | escudo torre | +4 | 2 | −10 | — (−2 al ataque siempre) |

**Qué te cuesta llevarla**: el **penalizador** de la armadura y del escudo (o el de la carga, si es peor) resta a **Trepar, Esconderse y Juego de manos** (robar), y el doble a **Nadar**; sin la competencia (rangos de Armadura o Escudo) resta también al **ataque, incluido el del arco**. La **Des máxima** limita cuánto suma tu Destreza a la CA. El **fallo arcano** contará cuando llegue la magia. Por eso cuero y arco rinde más que armadura pesada y arco, y quien roba o se esconde prefiere ir ligero.

**Ropa** (ranura propia, se pone con `W` **debajo de la armadura**; no tiene penalizador ni fallo arcano). La cose el Curtidor con cuchillo:

| Ropa | Grado | Pide | Efecto |
|---|---|---|---|
| Harapos | novato (5) | 3 fibras | ninguno |
| Ropa de campesino | aprendiz | 4 haces de lino + 1 correa | ninguno |
| Ropa de abrigo | aprendiz | 3 pieles + 1 correa | **+5 a Fortaleza contra el frío** |
| Ropa de explorador | experto | 2 cueros + 3 haces de lino | **+2 a Supervivencia** |

**Equipo de cuero** (Curtidor, con cuchillo): **mochila de cuero** (aprendiz: 2 cueros + 2 correas): llevándola, lo que cargas **pesa 10 lb menos**; **carcaj de cuero** (aprendiz: 2 cueros + 1 correa): llevándolo, **la munición pesa la mitad**; **silla de montar de depredador** (experto: 3 cueros de depredador + 2 correas): **+2 a Montar** al subir y al mantenerte en la silla (se pone como la común, `P` desde su ficha o `m` → `Enter`).

**Fabricarlas**: el Curtidor hace la acolchada y la de cuero (novato), la de pieles (aprendiz: 3 pieles + 2 correas) y la **acolchada de lino** (aprendiz: 6 haces de lino + 1 correa); el Carpintero, los escudos de madera (ligero novato, pesado aprendiz) y el torre (experto, de fresno); el Herrero, lo de metal: tachonado, camisote, rodela, escudos de hierro, escamas y mallas de aprendiz; coraza, bandas, laminada y media armadura de experto; la **armadura completa de maestro** (12 barras de hierro, 4 correas, 2 cueros curtidos). Todo lo de metal tiene su versión de acero (1 menos de penalizador).

### Monedas
Hay monedas de **cobre** (pc), **plata** (pp) y **oro** (po): **1 po = 10 pp = 100 pc**. 50 monedas pesan 1 lb. El inventario dice arriba cuánto llevas en la bolsa (`bolsa 4 po 5 pp`), y la ficha de cada objeto, su **coste** en monedas.
- Las monedas **no salen de la nada**: se **acuñan** de barras en la fragua (50 por barra) y se **funden** de vuelta en el horno (ver Herrería). Quien acuña gasta mineral, carbón y su tiempo de herrero; quien quiere barras puede fundir monedas o armas viejas.
- Todo personaje empieza con una bolsa de 5 po.
- **Todo tiene un valor** (en su ficha, *coste*): lo de D&D y, lo que no está ahí (materiales, minerales, gemas en bruto, comida, cadáveres, carnada), un precio parecido de los bienes de comercio. Una barra vale lo mismo que las 50 monedas que salen de ella; un mineral, un tercio de su barra. Es lo que cuenta en el trueque y lo que usan los vendedores.

### Luces: antorcha y lámparas
De noche (ver *Día y noche*) se ve poco: una luz alumbra a tu alrededor (y te delata), en la mano o colocada en un muro o en el suelo.
| Luz | Alumbra | Dura | Cómo se consigue |
|---|---|---|---|
| Antorcha | 4 casillas | 4 horas de juego (20 min reales); se consume | Supervivencia (C), 1 tronco → 2 antorchas |
| Lámpara de cobre | 5 casillas | hasta 8 horas; se recarga | Herrería en la fragua, 1 barra de cobre |
| Lámpara de hierro | 7 casillas | hasta 8 horas; se recarga | Herrería en la fragua (rango 3), 1 barra de hierro |
- **Se empuña en la mano del escudo** (`W`, o `w` desde su ficha): o llevas luz o llevas escudo (ni con un arma a dos manos).
- **Se enciende con un pedernal** (`e` desde su ficha; el pedernal no se gasta) y se **apaga** cuando quieras (`e` otra vez, o guardándola). Solo gasta combustible encendida, también de día.
- **Combustible**: el inventario dice lo que le queda. Una lámpara se **carga** desde su ficha (`L`): un carbón le da 4 horas y un tronco 2 (el carbón dura el doble). Una antorcha no se recarga: al acabarse se consume.
- El panel dice `[ANTORCHA · 3 h 20 min]` encendida, `APAGADA` o `VACÍA`.
- **Colocarla**: desde su ficha (`P`, pide la dirección) o con mirar → `Enter` sobre un muro de piedra, de madera o una columna (se **cuelga** del muro, de al lado) o sobre el suelo (al lado o donde pisas). Si estaba encendida, sigue ardiendo. Se ve encima del muro o del suelo: del color de la llama si está encendida, gris si no; mirar dice cuánto le queda.
- Sobre una luz colocada, mirar → `Enter` ofrece **encender** (con pedernal) o **apagar**, **cargar** (las lámparas) y **descolgar** (vuelve a tu inventario, apagada, con lo que le quedaba). Cualquiera puede hacerlo, aunque no sea suya; si alguien se lleva la tuya, te llega un aviso, y también cuando se apaga sola por falta de combustible.
- **El buhonero** de la plaza vende **antorchas y pedernales** (los hace él con troncos y piedras que le vendas).
- Si derriban el muro, la luz cae al suelo. En la ciudad no se pueden colocar: sus calles ya tienen **faroles** (`†`) y la muralla y las puertas **faroles de muro** (`¤`), que arden siempre sin combustible.

### Materiales
| Material | Peso | Se obtiene |
|---|---|---|
| Tronco de pino | 10 lb | talando coníferas; también ramas caídas del suelo, madera a la deriva y arbustos |
| Tronco de roble / de acacia | 12 / 10 lb | talando robles / acacias (madera dura) |
| Carbón | 1 lb | vetas de carbón o la carbonera |
| Mineral de cobre / hierro / plata / oro | 5 lb | vetas de las montañas |
| Granate, esmeralda, diamante (en bruto) | 0,1 lb | vena de gemas (cumbres) |
| Cuero curtido | 2 lb | curtiendo pieles junto a una tina |
| Correa | 0,5 lb | cortando cuero curtido |
| Tabla de pino / de roble | 4 / 5 lb | aserrando troncos junto a un banco de sierra |
| Mango de roble | 1 lb | tallando tablas de roble en la mesa de carpintero |
| Bloque de piedra | 15 lb | labrando piedras junto a un banco de cantero |
| Barra de cobre / hierro / acero / oro | 2 lb | fundiendo junto a un horno de fundición |

**Muebles** (se colocan con `B`): silla 8 lb, mesa 30 lb, cama 40 lb, cofre 25 lb, puerta 30 lb, saco de dormir 5 lb. **Herramientas de oficio**: serrucho y martillo (2 lb), cincel (1 lb).
| Piedra | 5 lb | picando roca o montaña; también piedras sueltas del suelo (en casi todos los biomas) |
| Pedernal | 1 lb | fabricándolo con 2 piedras (`C`) |
| Piel | 3 lb | despiezando (si el despiece sale bien) |
| Hueso | 1 lb | despiezando; también huesos tirados en sabana, desierto, tundra y glaciar |
| Pluma | 0,01 lb | despiezando aves, recogiéndola del suelo o inspeccionando |
| Punta de flecha de hierro / acero | 0,05 lb | forjándolas en la fragua (10 por barra) |
| Fibra | 0,5 lb | cortando juncos, arbustos o cactus con cuchillo |

**Carnada** (no se pudre, se apila; 0,05 lb): gusano, caracol, rana, mosca, mariposa, abeja, camarón, mejillón y cangrejo. Se encuentra inspeccionando (`e`) o atrapando bichos (moviéndote contra ellos).

**Comida** (se pudre, también encima): **carne cruda** (1 lb, despiezando; se pudre a los 30 min), **carne asada** (1 lb, asando carne en la fogata; dura 3 h), **pescado crudo** (0,5 lb, despiezando un pez; 20 min) y **pescado asado** (0,5 lb; dura 2 h). Los **cadáveres** y los **peces enteros** se pudren a los 20 min. Cada una quita hambre (ver §5, Hambre y sed); en el campamento se come primero lo asado y, si no hay, lo crudo (puede contagiar la fiebre). **Bebida** (se bebe de a un trago; ver §5, Hambre y sed): el **odre** (2 tragos, 5 lb lleno) y el **balde** (12 tragos, 26 lb lleno) de agua (se llenan en agua dulce o de un barril; cada trago quita 60 de sed), de **leche** (de ordeñar con un odre; quita hambre y sed, se agria a las 2 h y te queda el odre), de **cerveza** y de **hidromiel** (del barril; piden Fortaleza). La **miel** (de los panales) no se pudre.

**Herramientas** que no son armas: **caña de pescar** (4 lb; el anzuelo llega a 6 casillas). Se lleva en el inventario, no hace falta empuñarla.

Se juntan en una pila al recogerlos (`3 troncos`). Sirven para fabricar (`C`, §5).

## 8. Criaturas
**Dónde viven**: en el mundo, los animales viven en las zonas cercanas a algún jugador o a la ciudad (unos 100 m a la redonda), según el bioma y lo que quede en la ecología de cada zona; aparecen en cualquier parte, también a la vista. Lejos de todos se van (tus mascotas no: §5, Mascotas). No hay zona segura: fuera de la muralla vive lo que diga el bioma, también los peligrosos.

| Bioma | Fauna |
|---|---|
| Bosque templado | ciervos, conejos, jabalíes, lobos, osos pardos, víboras, ratas, búhos, cuervos, halcones, gorriones, palomas, perdices, gallinas, patos (junto al agua) |
| Taiga | ciervos, conejos, lobos, osos pardos, búhos, cuervos, gorriones, patos (junto al agua) |
| Tundra | conejos, lobos, osos polares, ciervos, cuervos, perdices |
| Glaciar | osos polares |
| Pradera | conejos, caballos salvajes, bisontes, ciervos, perros salvajes, víboras, halcones, águilas, ñandúes, gorriones, palomas, perdices, gallinas, patos (junto al agua) |
| Sabana | caballos salvajes, bisontes, leones, hienas, víboras, águilas, halcones, gorriones, palomas |
| Desierto | camellos, víboras, hienas, ratas, halcones |
| Pantano | cocodrilos (y, raro, el cocodrilo gigante), víboras, ratas, jabalíes, patos |
| Paso de montaña | lobos, osos pardos, conejos, águilas, palomas, perdices |

**Bichos** (aparte: no le quitan sitio a los animales, tienen su propio número por zona):

| Bioma | Bichos |
|---|---|
| Bosque templado | mariposas, moscas, abejas (junto a los panales), ranas (cerca del agua dulce), cangrejos (en la costa) |
| Taiga | moscas, ranas (cerca del agua dulce), cangrejos (en la costa) |
| Tundra | moscas, cangrejos (en la costa) |
| Pradera | mariposas, moscas, abejas (junto a los panales), ranas (cerca del agua dulce), cangrejos (en la costa) |
| Sabana | moscas, mariposas, cangrejos (en la costa) |
| Desierto | moscas, cangrejos (en la costa) |
| Pantano | ranas, moscas, cangrejos (en la costa) |

**Peces** (también aparte, cada uno en su agua; ver §5, Pesca):

| Agua | Peces |
|---|---|
| Mar | caballas, lubinas, bacalaos |
| Lagos | carpas, percas, lucios, bagres, anguilas |
| Ríos y arroyos del bosque | truchas, percas, carpas, anguilas |
| … de la taiga | salmones, truchas, lucios |
| … de la tundra y el glaciar | salmones, truchas |
| … de la pradera | carpas, truchas, percas, bagres |
| … de la sabana y el desierto | bagres, carpas |
| Charcos y ríos del pantano | bagres, anguilas, carpas, lucios |
| … de los pasos de montaña | truchas, salmones |

**Los animales no atacan porque sí**: cada uno tiene su carácter y solo pelea por hambre, por defender su territorio, para defenderse o cuando ve una presa fácil.

| Criatura | Letra | PG aprox. | CA | Ataque | Velocidad | VD | Come | Carácter |
|---|---|---|---|---|---|---|---|---|
| Conejo | `c` | 2 | 15 | mordisco +5, 1d2−4 | 40 | 1/8 | pasto | asustadizo: huye si te acercas |
| Ciervo | `C` | 11 | 14 | cornamenta +1, 1d4 | 50 | 1/3 | pasto | asustadizo, en manada |
| Jabalí | `b` | 25 | 16 | colmillos +4, 1d8+3 | 40 | 2 | de todo | defensivo: te ignora, pero si lo atacas pelea hasta morir |
| Oso pardo | `B` | 51 | 15 | garra +11, 1d8+8 | 40 | 4 | de todo | territorial: gruñe si te acercas a su sitio y ataca si no te vas |
| Perro salvaje | `d` (marrón) | 6 | 15 | mordisco +2, 1d4+1 | 40 | 1/3 | carne | depredador en manada |
| Lobo | `d` (gris) | 13 | 14 | mordisco +3, 1d6+1 | 50 | 1 | carne | depredador en manada |
| Rata terrible | `r` | 5 | 15 | mordisco +4, 1d4 | 40 | 1/3 | carroña | carroñera: huye, pero va por lo que está en el suelo |
| Víbora | `S` | 9 | 16 | mordisco +4, 1d4−1 | 20 | 1 | carne | defensiva: muerde si la atacas; caza conejos y ratas (veneno: próximamente) |
| Oso polar | `B` (blanco) | 68 | 15 | garra +13, 1d8+8 | 40 | 4 | carne | depredador solitario: va por personas heridas |
| Bisonte | `q` | 37 | 13 | cornada +8, 1d8+9 | 40 | 2 | pasto | defensivo, en manada |
| Caballo salvaje | `u` (castaño) | 19 | 13 | coz −2, 1d4+1 | 60 | 1 | pasto | asustadizo, en manada |
| León | `f` | 32 | 15 | garra +7, 1d4+5 | 40 | 3 | carne | depredador en manada |
| Hiena | `d` (amarillo) | 13 | 14 | mordisco +3, 1d6+3 | 50 | 1 | carroña y caza | depredadora en manada, también carroñera |
| Camello | `u` (arena) | 19 | 13 | mordisco +0, 1d4 | 50 | 1 | pasto | defensivo |
| Cocodrilo | `:` | 22 | 15 | mordisco +6, 1d8+6 o coletazo +6, 1d12+6 | 20 | 2 | carne | depredador: va por personas heridas; acecha sumergido y arrastra bajo el agua |
| Cocodrilo gigante | `:` | 59 | 16 | mordisco +11, 2d8+12 o coletazo +11, 1d12+12 | 20 | 4 | carne | igual, Enorme; el del chamán lagarto |
| Kobold | `k` | 4 | 15 | lanza +1, 1d6−1 | 30 | 1/4 | — | monstruo hostil: ataca a las personas que ve |
| Rana | `'` (verde) | 1 | 16 | — | 20, nada | 1/10 | bichos | bicho: huye; atrápala para carnada |
| Cangrejo | `x` (rojo) | 1 | 18 | pinza (inofensiva) | 15, nada | 1/10 | bichos | bicho: huye; atrápalo para carnada |
| Mariposa | `` ` `` (rosa) | 1 | 16 | — | 30, vuela | 1/10 | néctar | bicho: huye; atrápala para carnada |
| Mosca | `` ` `` (gris) | 1 | 18 | — | 40, vuela | 1/10 | carroña | bicho: huye; atrápala para carnada |
| Halcón | `v` (pardo) | 4 | 17 | garras +5, 1d4−2 | 60 (vuelo) | 1/3 | carne | asustadizo; caza conejos, ratas, gorriones, palomas y perdices; da 3 plumas |
| Búho | `v` (gris) | 4 | 17 | garras +5, 1d4−3 | 40 (vuelo) | 1/4 | carne | asustadizo; caza ratas, gorriones y palomas; da 3 plumas |
| Cuervo | `v` (negro) | 1 | 14 | garras +4, 1d2−5 | 40 (vuelo) | 1/6 | carroña | asustadizo; da 2 plumas |
| Águila | `v` (marrón) | 5 | 14 | garras +3, 1d4 | 80 (vuelo) | 1/2 | carne | asustadiza; caza conejos, ratas, perdices, patos, gallinas y palomas; da 6 plumas |
| Gorrión | `v` (pardo claro) | 1 | 16 | pico +5, 1d2−5 | 40 (vuelo) | 1/10 | semillas, pasto | asustadizo, en bandada; da 1 pluma |
| Paloma | `v` (gris azulado) | 2 | 15 | pico +4, 1d2−4 | 50 (vuelo) | 1/8 | semillas, pasto | asustadiza, en bandada; da 2 plumas |
| Perdiz | `v` (canela) | 2 | 15 | pico +4, 1d2−4 | 40, corre | 1/8 | semillas, pasto | asustadiza, en bandada; no nada; da 2 plumas |
| Gallina | `v` (naranja) | 2 | 14 | pico +3, 1d2−3 | 30, corre | 1/8 | de todo | asustadiza, en bandada; no nada; da 3 plumas |
| Pato | `v` (verde) | 3 | 13 | pico +2, 1d3−2 | 20, nada 40 | 1/6 | semillas, pasto | asustadizo, en bandada, junto al agua dulce; da 4 plumas |
| Ñandú | `v` (crema) | 5 | 12 | picotazo +0, 1d3 | 50 | 1/4 | de todo | asustadizo, en bandada; no vuela; fácil de cazar; da 8 plumas |
| Peces | `<` (color según especie) | 2–4 | 14–15 | — | nada 30 | 1/8 | bichos | huyen y se esconden en el agua profunda; se pescan (§5, Pesca) |

**Cómo se comportan:**
- **Hambre**: los animales se van poniendo hambrientos con el tiempo. Los herbívoros pastan en la hierba; los carnívoros, con hambre, **cazan** a sus presas (los lobos a ciervos, conejos, jabalíes y ratas; el oso también caza).
- **Las personas no son su presa normal**: un lobo o un perro con hambre solo va por ti si estás **herido** (menos de la mitad de tus PG), **en el suelo**, o si su **manada** es de 3 o más.
- **Territorio**: el oso avisa con un gruñido cuando entras en su zona. Si te alejas en unos segundos, no pasa nada; si te quedas, ataca. Más allá de su zona deja de perseguirte.
- **Defensa**: si atacas a un animal, se defiende o huye según su carácter. Con pocos PG casi todos huyen (el jabalí no). En manada aguantan más.
- **Comida**: un animal muerto deja su **cadáver** (`%`), que los carnívoros y los carroñeros se comen entero. Tú puedes **despiezarlo** (ver §5, Despiezar). Los cadáveres se pudren a los 20 minutos.
- **Cansancio**: los animales también se cansan al correr y pelear; cansados no corren y dejan de perseguir.
- Si te pierden de vista, dejan de perseguirte: las columnas, los juncos y los árboles sirven para escapar.

**La caza tiene consecuencias**: cada zona del mundo (unos 64 × 64 m) tiene una cantidad de cada animal. Lo que matas —tú o otro animal— se descuenta: si cazas todos los ciervos de un sitio, dejan de aparecer allí. Con el tiempo se recuperan (en un par de horas vuelven a la mitad) y también llegan desde las zonas vecinas. Los depredadores dependen de sus presas: donde no quedan ciervos ni conejos, los lobos van desapareciendo; donde matas a los lobos, los ciervos crecen más rápido.

**Habilidades especiales de los animales**:
- **Olfato** (casi todos): te encuentran a 6 casillas o menos aunque estés oculto o detrás de algo.
- **Derribo** (lobo, hiena): su mordisco puede tirarte al suelo un asalto: no te mueves ni atacas, y te pegan más fácil.
- **Agarrón** (osos, cocodrilo, león): te sujetan y te hacen daño cada asalto. Muévete para intentar soltarte.
- **Arrastrar bajo el agua** (cocodrilos): si te agarra junto al agua, te mete en ella y te **hunde**: cuenta tu aire (Con × 2 asaltos) y después te ahogas. Al soltarte sales a flote. Cada ataque es **mordisco o coletazo** (a la suerte): el coletazo pega más fuerte pero no agarra; mientras te sujeta solo aprieta (no ataca aparte). Un animal hundido se ahoga enseguida. Los cocodrilos **acechan sumergidos** en la orilla (no se ven hasta tenerlos encima) y, con hambre, **atacan a cualquiera que esté en el agua o en la orilla**, aunque esté sano (lejos del agua solo van por los heridos); comen peces y **no se domestican**. Son **anfibios**: aparecen junto al agua dulce, si están en tierra sin nada que hacer vuelven al agua a acechar y no se alejan más de 3 casillas de ella (salen a cazar y vuelven).
- **Nadar más rápido que caminar**: las criaturas que nadan bien van más rápido en el agua que en tierra (el cocodrilo, 30 pies nadando y 20 caminando; el pato, 40 y 20).
- **Ataque completo** (osos, león): garra y mordisco en el mismo asalto si no se movieron. El león, además, **se abalanza**: si llega corriendo, ataca con todo.
- **Estampida** (bisonte): si uno huye, huye la manada, y arrollan a quien se ponga delante.
- **Emboscada** (cocodrilo, víbora, león): se acercan ocultos cuando tienen hambre. El cocodrilo y la víbora esperan escondidos.
- **Veneno** (víbora) y **fiebre** (rata): ver "Venenos y enfermedades".
- **Nadan**: cocodrilo, víbora y osos. **Trepan**: rata y víbora.
- **Aves**: todavía **no vuelan**. Mientras tanto corren a su velocidad de vuelo y son **nadadoras y trepadoras excepcionales**: cruzan el agua y se suben a los árboles sin esfuerzo, como si volaran por encima. Cuando haya vuelo, volarán de verdad.

**Leer el mapa**: un animal **hostil** (que va por algo) parpadea en **rojo**; uno que **avisa** alterna con `!` amarillo; uno que **huye** parpadea en amarillo claro.

### Guaridas de monstruos
Lejos de la ciudad hay **guaridas**: lugares donde vive una banda de monstruos, cada uno con su puesto. Cuanto más lejos de la ciudad, más peligrosas: el **primer anillo** es para personajes de nivel 0 a 5 y el **segundo anillo**, más lejos, para los de nivel 5 a 10 (las demás tandas llegarán más adelante). Lo que hay en cada guarida depende del bioma.

- **Campamento kobold** (bosque, pradera, taiga y sabana): un campamento con la entrada al sur, en un claro de **forma propia** (no hay dos iguales; la empalizada sigue el borde del claro), y no todos igual de defendidos: los que están **más cerca de la ciudad están más fortificados** —empalizada, una entrada en **pasillo** donde esperan los centinelas, o un **doble cerco** alrededor del jefe y su cofre— y los más alejados suelen ser un **claro abierto**, sin empalizada), sacos de dormir tendidos (`=`), un fogón (`&`) en el medio y el **cofre del jefe**. Viven ahí dos **centinelas** en la entrada, cuatro guerreros con lanza, dos **honderos** que te tiran piedras de lejos y el **jefe kobold**, más duro que los demás.
- **Campamento goblin** (bosque, pradera y taiga): el mismo campamento, pero lo ocupan **goblins** (`g` verde): centinelas, guerreros con lucero del alba, **arqueros** con arco corto y el **jefe goblin**. En la entrada lo cuidan **dos lobos** o **un huargo** (`W`, un lobo enorme y malvado, más duro que todo el campamento junto: muerde fuerte y te derriba), según el campamento. Los goblins ven en la oscuridad pero **viven de día**: duermen de noche (los lobos y el huargo también), comen a las 8 y a las 19 y, como los kobolds, juntan lo que quedó tirado y lo llevan al cofre.
- **La alarma**: si un kobold despierto te ve (a ti o a tu mascota), o lo golpeas, **da la alarma** y van todos por ti; se oyen los gritos desde lejos. No te siguen mucho más allá del campamento: si te alejas, vuelven a sus puestos.
- **Colarse** (como en la ciudad, tienen sus rutinas: aprovéchalas):
  - Los kobolds ven en la oscuridad y viven **de noche**: **de día duermen** (`z`) en sus puestos, salvo los centinelas.
  - **Relevo**: cada 6 horas de juego (a las 0, 6, 12 y 18) los centinelas dejan la entrada un rato y van al fogón (`…`).
  - **Comida**: a las 21 y a las 4 los despiertos comen alrededor del fogón (`%`). Mientras comen, o en el relevo, solo notan a quien se les acerca mucho (unas 3 casillas).
  - **El centinela se duerme**: en sus horas de descanso puede quedarse dormido en el puesto (`z`) hasta que lo despierte la alarma, un golpe o el relevo.
  - Un dormido no te ve, pero un golpe lo despierta y da la alarma.
- **Mina kobold** (G2: en el borde de las montañas y de los cerros, con la boca hacia la tierra): una **cueva** de galerías excavadas en la roca, distinta en cada lugar. Adentro es **noche cerrada a toda hora**: lleva una antorcha o una lámpara encendida (el fogón alumbra su sala). Los kobolds ven en la oscuridad: te ven antes que tú a ellos. Viven ahí centinelas en la boca, guerreros, un hondero, el jefe con su cofre en lo más hondo y los **mineros**.
- **Mineros**: despiertos y tranquilos, van a las vetas de la cueva y las pican (`%`); el mineral queda en el suelo y los demás lo llevan al cofre. Sus **golpes de pico se oyen** desde lejos (te dicen hacia dónde están). Las vetas de la mina **vuelven a crecer cada día de juego** mientras la cueva esté poblada (solo las de la mina: las vetas del resto del mundo no rebrotan). Tú también puedes picarlas si te dejan.
- **Aldeas kobold y goblin** (aldea kobold en bosque, pradera, taiga y sabana; aldea goblin en bosque, pradera y taiga): como las aldeas del segundo anillo (ver abajo), pero **de madera**: casas de troncos con piso de tierra y **sin lámparas**. Las hay abiertas, con cerco de troncos, con muro de madera o con muro y la casa del jefe cercada. Viven ahí los mismos que en su campamento (los goblins, con sus lobos o su huargo en la entrada) y, como en el campamento, los kobolds viven de noche y los goblins de día.
- **Campamentos madereros kobold y goblin** (bosque y taiga): como los del segundo anillo (ver abajo), con **leñadores kobold o goblin** armados con hachuela. Los árboles del campamento vuelven a crecer cada día de juego.
- **Segundo anillo (nivel 5 a 10)**: bandas más duras, con mejor equipo y mejor botín (hierro, algo de acero, armaduras de mallas, lámparas). Sus fosos son más difíciles de ver.
  - **Aldeas**: cada una con su forma (no hay dos iguales): casas de piedra redondeadas, de distintos tamaños (la del jefe, la más grande y al fondo), con puertas hacia la plaza, sacos y camas, fogones en la plaza y **lámparas colgadas** en los muros de las casas, que encienden de noche (si te llevas una, a la noche siguiente cuelgan otra). Las hay **abiertas** (casas sueltas), con **empalizada**, con **muralla de piedra** o con muralla y la **casa del jefe cercada** por dentro (en el paso de ese cerco hay un foso oculto). Los que viven en aldeas **abren las puertas**: cerrarlas no los detiene.
  - **Aldea gnoll** (pradera y sabana): gnolls (`G`) con hacha de batalla, **arqueros** con arco largo y el jefe gnoll; en la entrada, **hienas**. Viven de noche.
  - **Aldea orca** (taiga, paso y tundra): orcos (`o`) con gran hacha, **jabalineros**, el jefe orco, un **ogro** (`O`, enorme: pega muy fuerte) y **lobos** en la entrada. Viven de noche.
  - **Aldea osga** (bosque): **osgos** (`b`), goblinoides grandes y muy sigilosos, con lucero del alba de hierro, y su jefe. Viven de día.
  - **Mina orca** (en el borde de montañas y cerros): como la mina kobold, pero con orcos mineros, el ogro y lobos en la boca.
  - **Campamentos madereros** (orco en taiga y bosque, osgo en bosque): un claro talado metido en el bosque, con algún árbol suelto entre los sacos, carbonera y fogón (los más fortificados, con una empalizada que encierra el claro y los árboles de alrededor). Entre los árboles hay **maderas mejores** que las del bioma (fresno y madera oscura en el bosque, tejo en la taiga); los **leñadores** talan los árboles del campamento (se oyen los **hachazos**) y dejan los troncos en el suelo, que los demás llevan al cofre. Esos árboles **vuelven a crecer cada día de juego** mientras el campamento esté poblado.
  - **Cripta** (desierto, pantano y pradera): muertos vivientes. Puede ser un **mausoleo** (una gran sala excavada con columnas), una **cripta de nichos** (un pasillo que serpentea con salas de tumbas a los lados) o un **cementerio** tras una reja de hierro, con el **panteón** al fondo. No hay dos iguales: la forma de cada una es la de su lugar. Adentro es **noche cerrada** (lleva luz: ellos ven en la oscuridad). Al fondo, un **altar profanado** (`É` apagado): no devuelve la vida a los fantasmas. Viven ahí:
    - **Esqueletos** (`z`) con cimitarra y escudo, y **esqueletos arqueros**; **zombis** (`Z`), lentos y duros, y un **zombi de ogro** (`O`); manda un **necrófago** (`G`), el único con mente: lleva la llave del cofre y junta lo que queda de los muertos.
    - **No duermen, no comen, no beben y no huyen** (ni al caer el necrófago): no hay relevo ni comida en la que colarse, ni comida o alcohol que los distraiga. Tampoco se cansan, ni los afectan el veneno o la enfermedad, ni los **golpes críticos** ni el **ataque furtivo**. A cambio, **no se alejan de la cripta**: si te alejas unas pocas casillas, vuelven.
    - **Se levantan de nuevo**: los esqueletos y zombis que mates salen otra vez de sus **tumbas** (`∩`) **a medianoche**, mientras viva el necrófago (se oye la tierra removida). Muerto él, ya no se levantan: mata a los demás y la cripta queda vacía. Las tumbas también se construyen (Mampostería).
    - **Cómo pelean**: al **esqueleto** las armas que no son **contundentes** (espadas, dagas, lanzas, flechas) le hacen 5 menos de daño cada golpe: llévate una maza o un martillo. Al **zombi** (y al de ogro), las que no son **cortantes** (mazas, lanzas, flechas): mejor una espada o un hacha. Las armas que son de dos tipos (alabarda, lucero del alba) cuentan como las dos.
    - Los **zombis son lentos**: en el asalto en que se mueven no atacan, y en el que atacan no se mueven. Si retrocedes un paso cada vez, no te alcanzan a pegar.
    - El **necrófago paraliza**: cada golpe suyo que te acierta pide una tirada de Fortaleza; si fallas, quedas **paralizado** de 2 a 5 asaltos (`=` sobre ti y «PARALIZADO» en tu panel): no te mueves ni actúas y te pegan con la guardia baja. Los no muertos no se paralizan.
    - El necrófago **come cadáveres**: si no te ve, va a cualquier cadáver tirado cerca de la cripta (de animal o de una persona) y se lo come (`%`); comiendo, solo nota a quien esté muy cerca.
    - Su cofre guarda el **ajuar de los muertos**: anillos y collares de oro, brazaletes, una espada larga, un escudo de hierro y huesos.
  - **Aldea de hombres lagarto** (pantano): chozas sobre pilotes en una **laguna** de charco turbio, unidas por **pasarelas** de madera (`=`). Puede ser una **laguna** con la choza del chamán al norte, una **isla** con la choza del chamán en un islote, o una fila de chozas en la **orilla**; la laguna, las chozas y sus pasarelas cambian de una aldea a otra. Viven ahí los **hombres lagarto** (`L`), sus **cazadores** y el **chamán**, con un **cocodrilo** de la casa en el agua que da la alarma y el **cocodrilo gigante** del chamán.
    - **Se esconden en el agua**: un hombre lagarto en el agua se sumerge y **no se ve** hasta que lo tienes muy cerca o te pega (y el primer golpe te agarra con la guardia baja). Mira el agua con `E` o `e` antes de cruzar.
    - **Te tiran al agua**: si estás en una pasarela o en la orilla con agua detrás, cada golpe suyo que te acierta intenta **empujarte al agua** (Fuerza contra Fuerza). En el agua nadas (y no puedes atacar) mientras ellos pelean cómodos. Pelea con tierra a la espalda.
    - Los **cazadores** te tiran **jabalinas envenenadas** desde lejos y el **chamán** pega con el arma envenenada (veneno fuerte en el segundo anillo): lleva **antídoto**.
    - Tienen un **barril de veneno** (llena tus odres) y el cofre del chamán guarda jabalinas, ranas, hierbas y glándulas de veneno.
  - **Pasarela de madera** (Carpintería, novato: 2 tablas y martillo): mirar un **charco turbio** → `Enter` → *pasarela de madera*. Solo se construye sobre charco turbio; se camina sin nadar, y al desmontarla vuelve el agua.
  - **Madriguera del ettercap** (bosque templado): un claro del bosque tomado por la tela, sin muros: arañas vigías en las copas, arañas, sacos de huevos y el ettercap. Ver «La madriguera del ettercap».
- **Cada especie pelea a su manera**:
  - **Orcos: furia.** La primera vez que un orco recibe un golpe en el día, **entra en furia** (`!` rojo alterna con su letra): pega más fuerte y más seguido y aguanta más, pero es más fácil de golpear. Dura pocos asaltos; al terminar pierde lo que ganó de vida y queda **agotado**. Aguantar la primera embestida y contraatacar cuando se calma es la táctica.
  - **Ogro: embestida.** Cada golpe que te acierta intenta **empujarte** una casilla hacia atrás (dos si es mucho más fuerte que tú): te puede tirar a un **foso** o al agua. No empuja a quien va montado, a bordo, atado o agarrado. Pelea con la espalda contra un muro.
  - **Gnolls e hienas: jauría.** **Rodean**: si uno ya te tiene de frente, el otro busca tu espalda para **flanquearte** (+2 a pegarte). Van **primero por el caído** (derribado o moribundo): las hienas te derriban y los gnolls rematan. No dejes que te rodeen.
  - **Arqueros, honderos y jabalineros** (de todas las bandas): **no se dejan trabar**; si los tienes al lado, se apartan un paso y siguen tirando. Acorralados, pelean.
  - **Osgos: pícaros.** Con la alarma **no cargan de frente**: se esconden y se acercan en sigilo para golpear por sorpresa con **ataque furtivo** (+2d6), también si te tienen flanqueado. Y **roban al que duerme**: si descansas (`z`) cerca de su aldea o su campamento mientras ellos están despiertos (de día), uno se acerca en sigilo y te quita **lo más valioso que no lleves puesto**; si lo notas (dormido tienes −10 a darte cuenta), te despiertas. Lo robado va **al cofre del jefe**. Los centinelas no dejan su puesto para robar, y a quien duerme no le dan la alarma: le roban.
- **Las mañas son de la especie, no de la guarida**: un osgo roba al que duerme, un gnoll remata al caído, un kobold se emborracha con la cerveza tirada y un necrófago come cadáveres también lejos de su guarida (sueltos o traídos con `/spawn`).
- **Flanquear vale para todos**: si un enemigo de alguien está del otro lado, el que ataca cuerpo a cuerpo tiene **+2**. Tú también puedes flanquear con un amigo o con tu mascota.
- **El cofre según la banda**: además del botín del anillo, cada banda guarda lo suyo: los **kobolds**, mineral de cobre y piedras de honda; los **goblins**, pieles, flechas y carne; los **gnolls**, pieles, cuero curtido, flechas, arcos largos y carne asada; los **orcos**, mineral y barras de hierro, carbón, a veces acero y una gran hacha; los **osgos**, lo robado: ganzúas, desarmadores, cuerda, lámparas, odres, remedios y alguna joya.
- **Si cae el jefe**, cada kobold tira su Voluntad: los que fallan pierden el valor y huyen.
- **El botín** (no hay monedas): lo que lleva cada uno (lanzas, armaduras de cuero, la honda y sus piedras, el escudo del jefe) cae donde muere. El **jefe lleva la llave del cofre**, que tiene mineral, pieles, munición, antorchas y algo de equipo; también se puede forzar con ganzúas o romper.
- **Comen de su despensa**: la comida del fogón sale del **cofre del jefe** (pan, queso, carne, lo que cazan). Si no queda, **pasan hambre** y uno sale **a cazar** por los alrededores (unas 40 casillas): los kobolds y los goblins traen la presa al cofre; el lobo o el huargo se la comen ahí. Robarles la despensa los deja con hambre y con uno menos en el campamento.
- **Distraerlos**:
  - **Comida**: con hambre, van por la comida que ven tirada cerca (carne y lo que coma cada uno) y se la comen, aunque sean el centinela o el lobo de la entrada. Tírala (`t`) sin que te vean: si te ven, dan la alarma.
  - **Objetos**: lo que dejas tirado, los que no tienen hambre lo llevan al cofre (comida incluida).
  - **Alcohol**: los kobolds y los goblins **no se resisten**: si ven un odre o un balde de cerveza, hidromiel o aguardiente tirado, van y beben. Cada trago es una tirada de Fortaleza: **ebrios** solo notan a quien está muy cerca; **mareados** se echan a dormir la borrachera (solo los despierta un golpe). Las bestias no beben.
- **Si te matan, se quedan con tus cosas**: cuando no ven a nadie (tu fantasma no cuenta) y no están durmiendo, los kobolds van a lo que hay tirado cerca del campamento —lo tuyo, flechas, el equipo de sus muertos; no tu cadáver ni la comida que se pudre—, levantan lo que pueden cargar y lo llevan **al cofre del jefe**, viaje a viaje (el que carga se ve tintado). Si el cofre se llena, lo que no entra queda amontonado a su lado. Vuelve rápido con un amigo: si matan al que carga, suelta todo ahí mismo. Para recuperarlo del cofre hace falta la llave del jefe, ganzúas o romperlo.
- **Vacía**: cuando cae el último, la guarida queda vacía. A los **7 días de juego** vuelve a poblarse, quizás con otra banda, y el cofre se vuelve a llenar. Si te vas a mitad de camino, los que mataste no vuelven (los vivos sí te esperan).
- La guarida no es de nadie: puedes construir, desmontar o demoler adentro (la empalizada, el fogón) y levantar sus sacos de dormir. Al repoblarse se rearma y vuelven los sacos.
- **Fosos ocultos**: frente a la entrada de cada guarida hay 3 o 4 fosos tapados (algunos con estacas) entre 2 y 6 casillas afuera. En los campamentos más fortificados alguno está **adentro**, en el paso obligado: el pasillo de la entrada o el paso del cerco del jefe. Sus habitantes saben dónde están y no caen. Mientras la guarida esté poblada, **se rearman cada día de juego** (los que cayeron o desarmaste).

### Fosos y trampero
- Un **foso** está tapado: **no lo ves** hasta descubrirlo. Si lo pisas sin saberlo, tiras **Reflejos** (dificultad 20): si sale, saltas a tiempo; si no, **caes**: 1d6 de daño (el **foso con estacas**, además 1d4+2) y **quedas dentro** (`v` alterna con tu `@`; la barra dice «EN UN FOSO»). Cada vez que te mueves (una vez por asalto) intentas **trepar** para salir (Trepar contra 15); puedes seguir peleando desde adentro. Las criaturas también caen y también tienen que trepar. Una vez disparado, el foso queda **abierto**: lo ve todo el mundo (`^` ocre) y ya no atrapa.
- **Verlo**: al acercarte (a 2 casillas o menos) tiras automáticamente la mejor de **Supervivencia** o **Percepción** contra su dificultad (20 o más), una vez por minuto por foso; **buscando** con `e` tienes +10 (la casilla y las de al lado) y **leyendo la zona** con `E` +5 (todo lo que ves a tu alrededor). Lo que descubres queda marcado `^` rojo en el mapa y mirar dice «foso oculto»; al salir del juego y volver, solo recuerdas los tuyos.
- **Desarmarlo**: hace falta un **desarmador** (alambres y cuñas). Mirar el foso → `Enter` → *desarmar el foso* (también de lejos: tu personaje camina hasta ahí). Se tira **Juego de manos** más lo que da el desarmador contra la dificultad del foso; cada intento dura unos segundos, cansa y **gasta un uso**. Si sale, el foso desaparece. **Si fallas por 5 o más, el borde cede y caes dentro.**

| Desarmador | Bono | Usos | Cómo se hace |
|---|---|---|---|
| de madera | −2 | 3 | Supervivencia (novato), con cuchillo (1 tronco), `C` → Cerrajería |
| de hueso | −2 | 5 | Supervivencia (novato), con cuchillo (1 hueso) |
| de hierro | +0 | 15 | Cerrajería (novato), en el torno con cincel (1 barra de hierro) |
| de acero | +2 | 30 | Cerrajería (experto), en el torno con cincel (1 barra de acero) |

- **Estuche de ladrón**: una ganzúa y un desarmador **del mismo material** se arman en un estuche que sirve **para las dos cosas** (forzar cerraduras y desarmar fosos), con **el doble de usos** y **+1** sobre sus partes. Al fallar se pierde el desarmador (la ganzúa queda).

| Estuche de ladrón | Bono | Usos | Cómo se hace (`C` → Cerrajería) |
|---|---|---|---|
| de madera | −1 | 6 | Supervivencia (dificultad 12), con cuchillo: ganzúa + desarmador de madera |
| de hueso | −1 | 10 | Supervivencia (dificultad 12), con cuchillo: ganzúa + desarmador de hueso |
| de hierro | +1 | 30 | Cerrajería (dificultad 15), en el torno con cincel: ganzúa + desarmador de hierro |
| de acero | +3 | 60 | Cerrajería (dificultad 25), en el torno con cincel: ganzúa + desarmador de acero |

- **Cavar fosos** (oficio **Trampero**, Inteligencia): con una **azada**, `B` → pestaña **Trampas**, o mirar una casilla de tierra → `Enter` → *cavar un foso*. Se cava en hierba, pasto, musgo, flores, tierra, nieve, arena, barro o suelo de cueva, en una casilla vecina libre. El **foso** (novato, dificultad 10) no pide material y tarda unos 20 s; el **foso con estacas** (aprendiz, dificultad 17) pide 2 troncos (al fallar pierdes 1) y tarda unos 30 s. **Cuanto mejor la tirada, más difícil de ver**: +1 a su dificultad por cada 5 que pases, hasta +5.
- **Tus fosos** los ves siempre (`^` rojo) y **no caes en ellos**; tus mascotas tampoco. Atrapan a cualquier otro: personas y animales. Para quitar uno tuyo, mirar → `Enter` → *tapar tu foso* (sin tirada; el de estacas te devuelve un tronco).
- **Junto a la ciudad** (la zona que vigila la guardia), cavar un foso es **agresión**: si un guardia te ve, te busca. Dentro de la muralla no se puede.

### Telarañas
- Hay telarañas **a la vista** (`╬` gris, tendidas entre los árboles) y otras **escondidas** en el paso, como un foso.
- **A la vista**: meterte en una pide **Reflejos** (dificultad 20). Si sale, pasas entre los hilos; si no, **te enredas** sin moverte (la barra dice «ENREDADO»). Tienes **+2** si llevas 5 rangos de **Trampero** y otro **+2** con 5 rangos de **Juego de manos**.
- **Soltarte**: cada vez que te mueves (una vez por asalto) tiras la vía que tengas más alta: **zafarte** con Juego de manos (dificultad 13: la telaraña queda) o **romperla** con Cuerpo a cuerpo + Fuerza (dificultad 17: la telaraña se rompe y queda el suelo).
- **Ocultas**: se descubren como un foso (la mejor de Supervivencia o Percepción contra 20; `e` +10, `E` +5), con **+2 más con luz** (tu antorcha o una lámpara cerca) **o al amanecer**, cuando el rocío las delata. Las que conoces se ven `╬` rojo. Si pisas una sin saberlo, tiras Reflejos (con las mismas sinergias): si sale, la apartas; si no, quedas enredado. En los dos casos **queda a la vista**. Las de una guarida **tiemblan** cuando alguien se enreda: sus dueños saben dónde estás.
- Una oculta que conoces se **desarma** como un foso (desarmador y Juego de manos); fallar no te hace caer. Desarmar no devuelve nada (por ahora).
- **Cortarla** (mirar → `Enter` → *cortar*, con un **cuchillo**): **Supervivencia** contra 17. Da **seda de araña**: 1 hebra y 1 más por cada 5 que pases (hasta 3). **Si fallas, la rompes** y no queda seda.
- Las arañas y lo que **teje** (rasgo *tejedor*) cruzan las telarañas sin enredarse.

### Trampas del trampero que enredan
- **Trampa de red** (Trampero aprendiz, dificultad 17; gasta 1 red común, al fallar no pierdes nada): `B` → **Trampas** → *Tender una trampa de red*, en una casilla vecina de tierra. Queda **oculta** como un foso (`#` rojo para ti). Quien la pisa sin saberlo tira **Reflejos** contra 20: si falla, la red **lo envuelve** (como una arrojada: zafarse 20, romperla 25) y al soltarse le cae a los pies; si sale, la red queda en el suelo. Atrapa a personas y animales.
- **Trampa de telaraña** (Trampero experto, dificultad 22; gasta 3 hebras de seda de araña, al fallar pierdes 1): una telaraña oculta tuya, con las reglas de las telarañas (arriba). Disparada, queda una telaraña a la vista. Las arañas la cruzan.
- Las tuyas no te atrapan; para levantarlas, mirar → `Enter` → *quitar tu trampa de red* (te devuelve la red) o *quitar tu telaraña*. Los demás las descubren y desarman como un foso. Cerca de la ciudad, tenderlas es **agresión**, como cavar un foso.

### El ettercap
> «Tres leñadores entraron a la arboleda de los robles viejos y solo volvió el hacha.»
- Una criatura con cara de araña y manos de hombre (`E` lila), **cobarde y astuta**. No pelea limpio: **te arroja red desde lejos** (hasta 10 casillas), **no se acerca mientras puedas moverte** y baja a morderte cuando estás atrapado.
- **Su red**: como una arrojada, pero pegajosa y floja: zafarte con Juego de manos contra **13** o romperla con Cuerpo a cuerpo + Fuerza contra **17**. Al soltarte te queda a los pies (**red de ettercap**, se recoge y se puede arrojar, aunque es la más fácil de escapar). Si falla, cae donde terminó el tiro. Solo enreda a lo que es de tamaño **Mediano o menor**: a un caballo no.
- **Arroja 8 redes por día**. Cuando se le acaban lo avisa el registro.
- **Te muerde cuando no puedes escapar**: enredado, en un foso, paralizado, en el suelo, agarrado o con un lazo. Si quedas **indefenso del todo**, te envuelve en un capullo para comerte después (ver «La captura»). Ataca con un **mordisco** y **dos garras**; solo el mordisco está envenenado (Fortaleza contra 15 o pierdes **Destreza**). Cada mordida te cuesta más zafarte.
- **Sin redes**: si te acercas a 3 casillas o menos, **trepa a las copas** y se va por los árboles, escondido. Para seguirlo hay que trepar (tecla `"`). Si estás más lejos, se queda mirando sin acercarse.
- **Cómo ganarle**: soltarte rápido, pegarle de lejos, gastarle las redes o llevar antídoto antes de entrar. Cruza las telarañas sin enredarse.
- **Al despiezarlo**: su **glándula** (veneno de Destreza) y **2 hebras de seda de araña**. Vive en su **madriguera** del bosque templado (ver «La madriguera del ettercap»).

### Las arañas monstruosas
> «En la arboleda no cantan los pájaros. Mirá para arriba.»
- **No te ven: sienten tus pasos.** Las arañas notan a quien se movió hace un momento a **12 casillas** o menos (**6** si vas en sigilo), aunque sea de noche o vayas oculto. **Quedarte quieto** te esconde de ese sentido (la vista sigue igual). No sienten a quien va en bote, nada o va montado (sí al caballo).
- **No piensan**: no huyen al caer su jefe, no se distraen con comida ni las espanta el fuego. No se domestican.
- **No se atacan entre ellas**: las arañas y el ettercap no se tiran redes encima (la red pasa de largo junto a las suyas). Lo mismo vale para cualquier criatura con los de su especie o de su guarida.
- **La araña tejedora** (`s` gris, Mediana): vive **en los árboles** del bosque templado, la taiga y el pantano (rara, solitaria).
  - Sube al árbol más cercano, **se esconde** entre las ramas y **teje hasta 2 telarañas ocultas** a su alrededor. Si la ves tejer, sabes dónde quedaron.
  - **Desde arriba te arroja red** (hasta 10 casillas, 8 por día; **red de araña**: zafarte contra **12**, romperla contra **16**) y **cae sobre quien pasa al lado** de su árbol: el primer mordisco te toma desprevenido. Al enredado lo baja a morder.
  - Si estás lejos y libre, **te espera arriba**: no te persigue. Si la atacas, baja a pelear; herida (a la mitad), vuelve a subir y se esconde.
  - Sobre su telaraña cuesta mucho más verla. Para descubrirla antes: **mirar arriba** con `e` o `E`.
  - Mordisco envenenado: Fortaleza contra **12** o pierdes **Fuerza** (cuesta más romper la red).
  - Al despiezarla: **glándula de araña** y **1 hebra de seda**.
- **La araña cazadora grande** (`s` marrón, Grande): no teje ni se esconde. **Corre más que tú**, **salta** 2 o 3 casillas para caer a tu lado y **se abalanza** (todos sus ataques). Te sigue fuera del bosque y trepa a los árboles. Mordisco: Fortaleza contra **13** o pierdes **Fuerza**. Al despiezarla, **glándula de araña grande** (sin seda). Vive en la madriguera del ettercap. **Cruza las telarañas** sin enredarse, como las demás arañas.

### La captura: el capullo
> «No lo iban a matar todavía: lo guardaban para después.»
- **El ettercap y la araña tejedora no te matan: te capturan.** Si quedas **indefenso** (paralizado, en el suelo moribundo, con la Fuerza o la Destreza en 0 por el veneno, o enredado después de fallar **dos veces** al soltarte), dejan de morder y empiezan a **envolverte en seda**: tardan **3 asaltos** (la araña alterna con `§`). Si alguien la golpea o te sueltas antes, no termina.
- **Envuelto** (tu símbolo alterna con `0` y la barra dice `[ENVUELTO]`): no puedes hacer nada salvo **hablar** e **intentar salir**. El capullo **te estabiliza** si te estabas desangrando. La araña te **arrastra a su casa** (en la madriguera del ettercap, a la **despensa**; si pesas demasiado para ella, te deja donde caíste).
- **Salir**: muévete; una vez por asalto, **zafarte** con Juego de manos o **romperlo** con Cuerpo a cuerpo + Fuerza (lo que te convenga), contra la red de quien te envolvió **+5**: capullo de araña **17 / 21**, de ettercap **18 / 22**.
- **La hora de comer**: te guarda para después. Las arañas y el ettercap comen de noche, a las **21 h** y a las **4 h**: al envolverte te dice a qué hora, y te avisa **una hora de juego antes**. Si a esa hora sigues envuelto, **te come** (mueres; tu cuerpo y tus cosas quedan en el capullo).
- Si quien te envolvió muere, sigues envuelto pero **sin plazo**, hasta que salgas o te corten… o hasta que otra araña te encuentre.
- **Salir del juego no te salva**: al volver sigues envuelto (y si hay una araña o un ettercap cerca, es suyo).
- Envuelven **todo lo que cazan**: personas, mascotas y animales. Ninguna araña ni el ettercap muerde a alguien envuelto; las demás criaturas, sí.
- **Rescatar** (mirar → `Enter` sobre el enredado o el envuelto, a cualquier distancia: caminas hasta él): **cortar la red** o **cortar el capullo** de otro con un **cuchillo** o un **arma cortante** (espada, hacha, hoz…). Tarda un asalto, **sin tirada**, y cansa un poco. Lo cortado **se rompe** (la red no se recupera; la telaraña desaparece). Vale para cualquiera: un compañero, tu mascota, un animal ajeno. A ti mismo no te puedes cortar. También puedes **arrastrar** a alguien envuelto (`G`).

### La madriguera del ettercap
> «En la arboleda de los robles viejos no hay muros ni puertas: hay seda.»
- **Dónde**: en el **bosque templado** del **segundo anillo**. No es un edificio sino un **claro del bosque tomado por la tela**, con forma irregular (cada una distinta): robles apretados en el borde, telarañas tendidas entre los troncos y **capullos de seda** (`0` blanco) colgando por todas partes. Se entra por un **paso al sur** entre dos árboles.
- **Quién vive ahí**: dos **arañas vigías** en las copas de los árboles de la entrada (te sienten llegar), **arañas** adentro (tejedoras o una cazadora grande), los **sacos de huevos** y, en lo más hondo, el **ettercap**.
- **La entrada está tejida**: en el paso y frente a él hay **telarañas ocultas** (se descubren como un foso; con luz, mejor). Enredarte en una de la madriguera **da la alarma** a todas.
- **Los capullos** no se abren como un cofre: hay que **cortarlos** (mirar → `Enter` → *abrir*, o `c`, también en un área) con un **cuchillo** o un **arma cortante** empuñada. Sin tirada; tarda un poco y da **1 hebra de seda**. Lo que guardaba **cae a tus pies**.
  - **Antes de abrirlo**, `e` sobre el capullo (Percepción contra **15**) te deja **adivinar formas a través de la seda**: «algo largo y rígido» (un arma), «un brillo» (una joya), «una forma humana» (restos), «un bulto peludo» (un animal)… Si fallas, solo ves un bulto.
  - Los **capullos de víctimas** guardan a alguien que cayó ahí antes que tú —un leñador, un cazador, un viajero, un guardia, un buhonero— con lo que llevaba (sin monedas) y sus huesos.
  - En **algún capullo duerme una araña**: al abrirlo, **sale y se te echa encima**. Si con `e` adivinas «algo se mueve adentro», ya sabes.
  - La **despensa** son capullos con **presas** (un conejo, un ciervo) para comer.
  - El **gran capullo** junto al ettercap guarda **lo mejor** de sus víctimas: joyas, alguna buena arma, a veces una red de seda. El ettercap **junta** lo que queda tirado en su madriguera (también lo tuyo, si caes) y lo lleva ahí.
- **Los sacos de huevos** (`o` crema, que **late** en rojo): no se mueven ni atacan, pero **golpear uno hace temblar toda la tela** y la madriguera entera va por ti. Se rompen a golpes o disparos (10 PG) y dejan **seda**.
- **La tela se rehace**: mientras viva el **ettercap**, cada día de juego vuelven las telarañas que cortaste o rompiste y las ocultas de la entrada. Muerto él, ya nadie teje.
- **Los huevos eclosionan**: mientras quede **algún saco**, las arañas que mates **vuelven a nacer** junto a un saco a los **3 días y medio** de juego (se oye un crujido húmedo entre la tela). El ettercap no nace de los huevos. Rompe todos los sacos si quieres limpiar la madriguera para siempre (hasta que se repueble).
- **La despensa**: si te envuelven en un capullo, te llevan **junto a los capullos de la despensa** y te comen ahí a su hora. Lo que dejes lo junta el ettercap en su gran capullo.
- Como toda guarida, vacía **se repuebla a los 7 días** con todo: capullos, víctimas y sacos.

## 9. Comandos y arena de pruebas
Los **jugadores** tienen `/ayuda` y `/estado` (integridad de lo construido a tu alrededor). Los **moderadores** y **administradores** tienen además comandos que se escriben en el chat. Casi todos se pueden usar sobre otro jugador conectado agregando `@nombre` (por ejemplo `/heal @Ana` o `/tp 100 200 @Ana`); sin `@`, actúan sobre ti. Un moderador no puede usarlos sobre otro moderador ni sobre un administrador.

La **arena de pruebas** es un servidor aparte para probar: un círculo de piedra con columnas, un estanque, juncos, árboles, rocas, un macizo de montaña para picar, hierba (con dos panales en sus esquinas), barro, un **río** que la cruza por el norte con **dos vados** para pasarlo a pie (o se cruza nadando), **mar** con playa al sur, un charco de **lava** junto a la montaña (no se pisa) y un pasillo estrecho. Al este, un pasillo lleva al puente de una copia de la **ciudad de arranque** (`/ciudad` te lleva directo). Al sureste del centro del círculo hay una **ermita** con su altar. Al sur, por un pasillo de piedra pegado al borde oeste, un claro con un **campamento kobold** y, al este del claro, un macizo de roca con la **mina kobold** (la boca da al claro; `/guaridas` dice dónde). Por un pasillo al sur de la mina se llega a otro claro, al sureste, con una **aldea orca** amurallada, un **campamento maderero orco** y, debajo del maderero, una **cripta** de no muertos y, debajo de la aldea, una **aldea de hombres lagarto** sobre su laguna (segundo anillo). Al sur de ese claro, por otro pasillo, un **bosque de robles** con la **madriguera del ettercap**. Al este del claro del segundo anillo hay otro claro con una **aldea kobold** de madera y un **campamento maderero goblin** (primer anillo). Los bichos y los peces no aparecen solos en la arena: tráelos con `/spawn rana` (o `cangrejo`, `mariposa`, `mosca`) y `/spawn trucha` (o `perca`, `carpa`, `caballa`…: aparecen en el agua más cercana donde vive su especie: el estanque es lago, el río del norte y sus vados son río, el sur es mar). En la arena solo pican los peces que haya cerca del anzuelo. Se reinicia cada vez que se levanta (hay que registrarse de nuevo) y allí **todos son administradores**.

| Comando | Rol | Efecto |
|---|---|---|
| `/ayuda` | jugador | comandos que puedes usar |
| `/estado [dirección]` | jugador | integridad de lo construido a tu alrededor (o en esa dirección): puntos, etapa y de quién es |
| `/lista` | mod | criaturas, objetos y biomas |
| `/pos [@j]` | mod | coordenadas, bioma y chunk |
| `/quien` | mod | jugadores conectados con su posición y rol |
| `/tp <x> <y> [@j]` | mod | a esas coordenadas (o la casilla libre más cercana) |
| `/tp @j` | mod | te lleva junto a ese jugador |
| `/traer @j` | mod | lo trae a tu lado |
| `/bioma <nombre> [@j]` | mod | a la zona más cercana de ese bioma (`bosque taiga tundra glaciar pradera sabana desierto pantano paso`; en la arena no hay biomas) |
| `/inicio [@j]` | mod | al punto de aparición del mundo |
| `/expulsar @j [motivo]` | mod | lo desconecta (puede volver a entrar) |
| `/silenciar @j <min>` | mod | no puede chatear esos minutos (0 = quitar) |
| `/banear <personaje\|usuario> <días\|para_siempre\|0> [motivo]` | mod | la cuenta no puede entrar esos días (mod: 1–30; para siempre o más de 30 días solo admin; 0 = quitar). Si está jugando, sale del mundo con el motivo; sirve aunque no esté conectada. Un ban para siempre o de más de 30 días solo lo cambia o quita un admin |
| `/cuenta <personaje\|usuario>` | mod | de quién es: usuario, rol, ban, personajes y con cuál está jugando |
| `/heal [@j]` | mod | PG al máximo |
| `/revivir [@j]` | mod | de fantasma a vivo (sin el castigo del altar) |
| `/morir [@j]` | mod | muere en el acto: deja su cadáver y queda como fantasma |
| `/pudrir [radio]` | mod | pudre ya lo perecedero de los montones cercanos (los cadáveres incluidos; 5 casillas por defecto) |
| `/fatiga <0-100> [@j]` | mod | fija el agotamiento (50 fatigado, 90 exhausto) |
| `/give <objeto> [n] [@j]` | mod | objetos al inventario (máx. 10; no mira el peso) |
| `/cadaver <especie> [n]` | mod | deja cadáveres (1–5) junto a ti, para despiezarlos con `c` |
| `/xp <n> [@j]` | mod | experiencia general sin habilidad (sube de nivel) |
| `/set <car> <valor> [@j]` | mod | cambia una característica (`fue des con int sab car`) |
| `/sprint [@j]` | mod | recarga el sprint (dote Sprint): se puede volver a usar sin esperar el día de juego |
| `/hab <habilidad> <rango> [@j]` | mod | fija el rango de una habilidad (`cuerpo_a_cuerpo tiro_con_arco lanzar apunalar correr esconderse robar lenador minero supervivencia nadar trepar armadura escudo`, 0 a 20); al subir respeta el tope total (no baja otras) y avisa si no llegó al rango pedido; bajar libera tope (solo para probar). Las competencias de armadura salen de `armadura` (1, 4, 8) y `escudo` (1) |
| `/ecologia [@j]` | mod | cuántos animales de cada especie quedan en la zona y cuántos caben |
| `/ecologia avanzar <horas> [@j]` | admin | adelanta el tiempo de esa zona (1–72 h) para ver cómo se recupera |
| `/maniqui [grado] [n]` | mod | **maniquí de práctica** junto a ti (máx. 10): no se mueve, no ataca ni huye y siempre está hostil (el ataque automático lo elige); grados `principiante`, `novato`, `experto`, `maestro`, `gran_maestro`, para los niveles 1, 5, 10, 15 y 20 (más vida y más CA). No deja cadáver |
| `/ocultar [radio]` | admin | pone **en sigilo** y oculta a las criaturas a ese radio (8 por defecto; no a las mascotas): nadie las ve al principio, y desde el asalto siguiente los que las tienen a la vista tiran para descubrirlas, como con cualquiera en sigilo (también se las puede oír, leer la zona `E` o inspeccionar `e`). Siguen en sigilo hasta que mueren o usas `/revelar`; atacarlas las revela un momento. Para probar la Percepción |
| `/revelar [radio]` | admin | lo contrario de `/ocultar`: las criaturas a ese radio (8 por defecto) salen del sigilo y quedan a la vista (las que se ocultan solas, como la víbora al acechar, pueden volver a hacerlo) |
| `/spawn <criatura> [n] [distancia]` | admin | criaturas junto a ti (máx. 20); con distancia, a esas casillas en una dirección al azar |
| `/vehiculo [tipo]` | admin | crea un vehículo tuyo a tu lado (`carretilla`, `carro`, `carreta`, `canoa` o `bote`; las embarcaciones pueden salir en el agua) sin fabricarlo |
| `/enredar [criatura]` | admin | enreda en una red a la criatura más cercana: queda indefensa para arrastrarla (`G`) |
| `/colocar <tile> [n\|s\|e\|o\|ne\|no\|se\|so]` | admin | pone un tile en la casilla vecina (por defecto al este): `fogata` (encendida), `nasa` y `red_tendida` (tendidas sobre el agua que haya), `arbol`, `roca`, `muro_de_piedra`, `columna`, `suelo_de_piedra`… o su letra; sin argumentos, la lista. Queda guardado en el mundo; lo construido (muebles, puertas, muros…) queda a tu nombre, como si lo hubieras fabricado (para que sea de otro: `/ajeno`) |
| `/integridad <0-100> [dirección]` | admin | fija la integridad (en %) de lo construido en la casilla de al lado (por defecto al este); con 0 queda en 1 y el próximo golpe lo tira |
| `/cerradura <0-4> [dirección]` | admin | pone una cerradura (1 simple, 2 media, 3 buena, 4 excelente; 0 la quita) en el cofre o la puerta de al lado (por defecto al este) y te da su llave |
| `/llave [dirección]` | admin | te da una llave de la cerradura de al lado (por defecto al este) |
| `/give ganzua_madera` (o `_hueso`, `_hierro`, `_acero`) | mod | te da una ganzúa nueva; con `/hab robar <rango>` y `/hab cerrajeria <rango>` pruebas cada grado |
| `/ajeno [dirección]` | admin | hace que lo construido en la casilla de al lado sea de otro, para probar la demolición solo |
| `/pg <n> [@j]` | admin | fija tus PG (1 a tu máximo): los depredadores que cazan personas, como el cocodrilo, van por quien tiene menos de la mitad |
| `/hambre <0-100> [@j]` | admin | fija tu hambre (50 con hambre, desde 80 famélico: la primera tirada de Constitución ya, después cada 5 min) |
| `/enfermedad <contagiar\|avanzar\|curar> [@j]` | admin | fiebre de la mugre: contagiártela, adelantar su próxima salvación diaria (dos seguidas te curan) o curarla |
| `/combustible <0-480> [@jugador]` | admin | fija los minutos de combustible de la antorcha o lámpara que empuñas |
| `/perf` | admin | rendimiento del servidor: cuánto tarda cada tick, la base de datos, cuánto se envía y el ping de cada jugador |
| `/lag [ms] [@jugador]` | admin | todo te llega con esa demora (hasta 2000 ms) para probar el juego con ping alto; sin número o 0, la quita |
| `/hora [0-23]` | admin | pone el reloj de todo el mundo a esa hora; sin número, te dice la hora |
| `/clima <despejado\|lluvia\|nieve\|auto> [min]` | admin | fija el clima en todo el mundo por esos minutos (30 si no dices); `auto` lo devuelve a la normalidad |
| `/fermentar [@j]` | admin | los barriles que fermentan a 10 casillas o menos tienen su cerveza o hidromiel en unos segundos |
| `/crecer [días] [cuidado] [@j]` | admin | lo sembrado a 10 casillas o menos crece esos días de juego (1 si no dices; 0 = solo regarlo) y queda regado un día; con *cuidado* (0-3) fija su cuidado |
| `/sed <0-100> [@j]` | admin | fija tu sed (50 con sed, desde 80 deshidratado: la primera tirada de Constitución ya, después cada 5 min) |
| `/hambre <criatura\|todas\|guarida> <0-100>` | admin | fija el hambre de las criaturas (desde 50 los depredadores cazan; `guarida`: los de la guarida más cercana, desde 50 uno sale a cazar si no hay comida en su cofre) |
| `/capullo [@j]` | admin | te envuelve ya en un capullo; su dueño es la araña o el ettercap más cercano (a 10 casillas o menos): te come a su hora de comida; sin ninguno cerca, no hay plazo |
| `/redes [n]` | admin | deja n redes para hoy (8 si no dices nada) a las criaturas que arrojan red (el ettercap, la araña tejedora); con 0 se quedan sin redes (el ettercap huye a las copas) |
| `/fatiga_npc <criatura\|todas> <0-100>` | admin | fija el agotamiento de las criaturas (50 fatigado: los vendedores van a dormir a la taberna) |
| `/sueldo` | admin | paga ya el sueldo semanal del ayuntamiento a los vendedores y al garito (por los guardias) |
| `/renombrar_npc <criatura>` | admin | le sortea otro nombre (y sexo) a los NPC de ese tipo, como si hubiera aparecido otro |
| `/confianza <0-100> [criatura]` | admin | fija la confianza del animal más cercano a ≤ 8 casillas (o la lealtad, si es mascota de alguien); 100 a uno salvaje lo hace tuyo (sin mirar el límite), 0 a una mascota la asilvestra |
| `/domar [criatura]` | admin | domestica al animal más cercano (igual que `/confianza 100`) |
| `/vinculo <días> [criatura]` | admin | fija los días de vínculo de tu mascota más cercana (≤ 8 casillas): con 3 / 5 / 7 / 10 según su grado queda domesticada y ya no se asilvestra |
| `/trampas [min] [@j]` | admin | las trampas tendidas a 10 casillas o menos (nasa, red, lazo) llevan esos minutos más tendidas (60 por defecto) y su presa intenta soltarse ya: revísalas con `c` |
| `/sexo <m\|h> [criatura]` | admin | fija el sexo del animal más cercano (para probar la crianza) |
| `/diasmascota <días> [criatura]` | admin | pasa esos días de juego (1 a 30) a tu mascota más cercana: con hambre pierde lealtad, sin hambre gana vínculo |
| `/truco <truco\|todos> [no] [criatura]` | admin | enseña al instante a tu mascota más cercana un truco (atacar, defender, guardar, traer, rastrear) o todos los que puede aprender; con `no` lo olvida |
| `/ciudad [@j]` | admin | a la ciudad de arranque (dentro del portón) |
| `/ermita [@j] [n]` | admin | a la puerta de la ermita n (sin número, la más cercana) |
| `/guaridas` | mod | las 8 **guaridas de monstruos** más cercanas: número, tipo, tanda, distancia, coordenadas y si siguen con vida o están vacías (con `/tp x y` vas) |
| `/guarida [tipo]` | admin | vuelve a poblar entera ya la guarida más cercana (con ese tipo si se da y usa la misma estructura: `kobold_campamento`, `goblin_campamento`, `kobold_mina`, `orco_mina`, `gnoll_aldea`, `orco_aldea`, `osgo_aldea`, `orco_maderero`, `osgo_maderero`, `kobold_aldea`, `goblin_aldea`, `kobold_maderero`, `goblin_maderero`) |
| `/vaciar` | admin | mata a todos los habitantes de la guarida más cercana (prueba el botín, la llave del jefe y la guarida vacía) |
| `/foso [dir] [estacas\|telarana]` | admin | un foso oculto de nadie a 2 casillas en esa dirección (`n`, `s`, `e`, `o`, `ne`…; este si no se dice); con `estacas`, con estacas; con `telarana`, una telaraña oculta. Para probar caer o enredarse, salir, verlo y desarmarlo (la telaraña a la vista: `/colocar` telaraña) |
| `/fosos` | mod | muestra los fosos ocultos a 20 casillas o menos (los descubres) |
| `/rearmar` | admin | los fosos de la guarida más cercana se rearman ya (solos lo hacen una vez por día de juego) |
| `/despensa [n]` | admin | vacía la comida del cofre de la guarida más cercana, o le pone n panes (guaridas, G3b2) |
| `/comida` | admin | la guarida más cercana saca ya su comida de la despensa (sin comida, siguen con hambre; comen en el fogón a su hora) |
| `/fort <0-3>` | admin | solo en la arena: el campamento, la aldea, el campamento maderero o la cripta más cercana pasa a esa variante y se repuebla (la forma del lugar no cambia, solo el cerco; campamento: 0 abierto, 1 empalizada, 2 pasillo en la entrada, 3 doble cerco; aldea: 0 abierta, 1 empalizada, 2 muralla de piedra, 3 muralla y casa del jefe cercada; maderero: 0–1 abierto, 2–3 empalizada; cripta: 0 mausoleo, 1 nichos, 2 cementerio; aldea lagarto: 0 laguna, 1 isla, 2 orilla) |
| `/paralizar [asaltos] [criatura]` | admin | te paraliza (o a @jugador; con `criatura`, a la criatura más cercana) unos asaltos, 3 por defecto, para probar la parálisis del necrófago |
| `/levantar` | admin | los esqueletos y zombis caídos de la cripta más cercana se levantan ya (como a medianoche), solo si vive el necrófago |
| `/tejer` | admin | la madriguera del ettercap más cercana se vuelve a tejer ya (como cada día), solo si vive el ettercap |
| `/eclosion` | admin | los sacos de huevos de la madriguera más cercana eclosionan en un momento: las arañas que mataste nacen junto a un saco (si no rompiste todos) |
| `/lamparas` | admin | se encienden ya las lámparas de la aldea más cercana (solas lo hacen de noche) |
| `/vetas` | admin | las vetas de la mina o los árboles del campamento maderero más cercano vuelven a crecer ya (solos lo hacen una vez por día de juego) |
| `/repoblar` | admin | la guarida vacía más cercana se repuebla ya, sin esperar los 7 días |
| `/dormitar` | admin | los centinelas de la guarida más cercana se quedan dormidos en su puesto |
| `/reparar_ciudad` | admin | repara ya la ciudad y las ermitas (lo que hacen solas cada día de juego) |
| `/auxilio` | jugador | pide auxilio a la guardia (como la tecla `A`) |
| `/carcel [días] [@j]` | admin | a la cárcel por esos días de juego (1 = 2 h por defecto; `0,01` = poco más de un minuto) |
| `/liberar [@j]` | admin | lo saca de la cárcel, le quita los grilletes y deja de ser buscado |
| `/delito <robo\|agresion\|asesinato\|vandalismo> [@j]` | admin | la guardia lo busca por ese crimen |
| `/guardia` | admin | un guardia junto a ti (no reaparece si muere) |
| `/reponer` | admin | hace aparecer a los vendedores, al cazador y a su perro que falten (lo que pasa solo cada día de juego) |
| `/cantar` | admin | el bardo canta ya, aunque no haya pasado su rato |
| `/rumor <texto>` | admin | agrega un hecho a lo que cuenta el bardo (lo canta la mitad de las veces durante un día de juego) |
| `/saludos` | admin | la gente de la ciudad olvida a quién saludó hoy: te vuelve a saludar al acercarte |
| `/decir <criatura> <texto>` | admin | la criatura más cercana de ese tipo dice el texto (globo y registro) |
| `/cazar` | admin | manda al cazador a cazar ya, aunque a la taberna no le falte comida (hasta llenar las alforjas) |
| `/alforjas` | admin | lo que lleva el cazador en las alforjas de su perro, su bolsa y qué piensa hacer |
| `/stock <vendedor>` | admin | lista lo que hay en el cofre de un vendedor (lo que vende, su materia prima y su bolsa) |
| `/materiales <vendedor>` | admin | le vuelve a poner en el cofre su material inicial (lo de una semana) para ver la producción |
| `/apagar` | admin | apaga ya las fogatas y los hogares rústicos a 5 casillas (la fogata queda en ceniza, el hogar apagado) |
| `/surtir [vendedor]` | admin | le vuelve a poner al vendedor (o a todos) sus herramientas iniciales, ya hechas, hasta llenar el cofre |
| `/monedas <pc> [@j]` | admin | da monedas por ese valor en piezas de cobre (1 po = 100 pc), en las menos monedas posibles |
| `/reset [radio]` | admin | borra criaturas y objetos del suelo a ese radio (30 m por defecto; en la arena, toda) |
| `/rol <personaje\|usuario> <jugador\|mod\|admin>` | admin | cambia el rol de una cuenta, por el nombre de uno de sus personajes o por su usuario (conectada o no) |

Si te expulsan, el juego te muestra el motivo; puedes volver a entrar.

## 10. Glosario
- **PG** (puntos de golpe): tu vida.
- **CA** (clase de armadura): lo difícil que es impactarte.
- **Ataque base**: lo que sumas al d20 por tu entrenamiento: el rango de Cuerpo a cuerpo, Tiro con arco o Lanzar según cómo ataques.
- **Salvaciones** (Fortaleza, Reflejos, Voluntad): resistencia a venenos, explosiones, magia… (todavía no se usan).
- **VD** (valor de desafío): lo peligrosa que es una criatura; decide cuánta XP da.
- **Modificador**: lo que aporta una característica: (valor − 10) / 2, redondeado hacia abajo. Con 14, +2; con 8, −1.
- **Competencia**: saber llevar un tipo de armadura o escudo.
- **Rango**: lo que sabes de una habilidad; se suma a su tirada. Sube con la XP de la habilidad.
- **Tope total**: la suma de todos tus rangos (80 como mucho).
- **Desprevenido**: no te ve venir: no suma su Destreza a la CA.
- **Flanquear**: atacar a alguien que tiene a otro enemigo suyo justo del lado opuesto.
- **Dote**: una capacidad especial que tienes mientras cumplas sus requisitos (Correr, Aguante, Golpe mortal).
- **Asalto**: 1,5 s, el tiempo de un ataque.
- **Aliento**: cuánto puedes seguir corriendo; depende de tu Constitución.
