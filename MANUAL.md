# Manual del jugador

Un mundo enorme en ASCII que se juega en el navegador, con otros jugadores, en tiempo real y con reglas inspiradas en Dungeons & Dragons 3.5. No eliges clase: tu personaje se forma con lo que haces.

---

## 1. Primeros pasos
- **Cuenta**: al entrar por primera vez te registras con un usuario y una contraseña. Una cuenta solo puede estar conectada en un lugar a la vez.
- **Personaje**: al crear la cuenta se tiran tus características (ver §3) y recibes un equipo inicial ya puesto: maza ligera, armadura de cuero y escudo ligero de madera.
- **Pantalla**: el mapa ocupa casi todo; a la derecha está el **chat y registro**, donde también aparece todo lo que pasa en combate, con colores según el tipo de mensaje.
- **Lo que ves**: solo ves lo que está en tu campo de visión (unos 20 m). Lo que ya viste y ahora no ves queda dibujado en gris. Montañas, árboles, rocas, juncos y muros tapan la vista. Tú eres `@`.
- **Barra de estado**: tu nombre, PG (verde, amarillo o rojo según cuánto te queda), nivel, y avisos: `[COMBATE]` si el modo combate está activo, `[EN EL SUELO]` si caíste y `[FANTASMA]` si moriste.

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
| `!` | activar o desactivar el **modo combate**. Con él activo, moverte contra alguien lo ataca. |
| `f` | disparar el arco, la ballesta o la honda que empuñas |
| `F` | arrojar un objeto (cualquiera) |
| `R` | **correr** / dejar de correr |
| `s` | activar o desactivar el **sigilo** |
| `r` | robar a quien tengas al lado (pide la dirección) |
| `@` | hoja de personaje |
| `i` | inventario |
| `w` | empuñar un arma (o guardarla si eliges la que ya tienes en la mano) |
| `W` | ponerse o quitarse una armadura o un escudo |
| `g` o `,` | recoger lo que hay en el suelo |
| `d` | soltar objetos |
| `t` | escribir en el chat (`Enter` envía, `Esc` cancela) |
| `Esc` | cerrar la ventana abierta |

### Menús
- Cada objeto tiene una **letra** (`a`–`z` y luego `A`–`Z`), y la conserva en todos los menús. Los objetos se ordenan por tipo (armas, armaduras, escudos) y nombre.
- Lo que llevas puesto sale en **verde** con "(equipado)".
- Para elegir: pulsa su letra, o mueve el cursor con flechas, numpad `8`/`2` o `Ctrl+j`/`Ctrl+k` y pulsa `Enter`.
- Al recoger o soltar varios objetos: la letra o `Espacio` marca, `,` marca todos, `Enter` confirma.
- En el inventario, al elegir un objeto ves su ficha y puedes equiparlo (`Enter`, `w` o `W`), arrojarlo (`F`) o soltarlo (`d`).

### Apuntar
Al disparar (`f`) o arrojar (`F`) aparece una línea desde ti hasta el objetivo, que empieza sobre el enemigo visible más cercano (o el último al que apuntaste).
- `Tab` o `Espacio`: siguiente objetivo. Teclas de movimiento: mover el cursor libremente.
- `f`, `.` o `Enter`: lanzar. `Esc`: cancelar.
- La línea se pone roja donde ya no llegas (fuera de alcance o tapado por algo).

## 3. Tu personaje
- Todos son **humanos**. Las seis características (Fuerza, Destreza, Constitución, Inteligencia, Sabiduría y Carisma) se tiran al nacer: 4 dados de 6 caras, descartando el más bajo, en orden. No todos nacemos iguales.
- **No hay clases.** Todos suben de nivel igual; lo que te distingue es lo que entrenas: tus características, las competencias con armas y armaduras, tus habilidades y tus talentos. Así puedes llegar a ser un guerrero, un arquero, un pícaro o un asesino sin elegirlo nunca.
- **Título y estilo**: tu título dice **quién eres según lo que más haces**, y sube a medida que te vuelves experto en eso. El registro te avisa cuando cambia, y la hoja muestra tu estilo y cuánto te falta para el siguiente título.

| Estilo | Qué lo hace crecer | Títulos, de novato a maestro |
|---|---|---|
| Combatiente | cada golpe cuerpo a cuerpo | Pendenciero, Soldado, Veterano, Campeón, Señor de la guerra |
| Arquero | cada impacto a distancia (disparando o arrojando) | Tirador, Arquero, Ojo de halcón, Flecha certera, Maestro arquero |
| Pícaro | ataques furtivos (cuentan doble) y robos logrados (×5) | Ratero, Pícaro, Sombra, Maestro ladrón, Príncipe de los ladrones |
| Asesino | golpes mortales logrados (×25) | Matón a sueldo, Asesino, Daga silenciosa, Segador, La muerte misma |
| Corredor | cada asalto corriendo | Andariego, Corredor, Mensajero veloz, Pies alados, Viento del camino |

  - Gana el estilo en el que más hiciste. Los títulos piden 20, 150, 500, 1500 y 4000 puntos de ese estilo: lo que cuenta es tu maestría en él, no tu nivel.
  - Mientras no tengas estilo (al empezar), el título sale de tu característica más alta y cambia cada 5 niveles (por ejemplo, con Fuerza: Camorrista, Combatiente, Azote del campo, Coloso, Leyenda de acero).
- **Hoja de personaje (`@`)**: nivel y XP, PG, CA (desglosada), ataque y daño con tu arma, iniciativa, velocidad, salvaciones, características con su avance de práctica, dotes libres, competencias, habilidades (con tus puntos libres) y talentos.

## 4. Experiencia y niveles
- Ganas **XP al matar**: criaturas u otros jugadores. Se la lleva entera quien da el golpe final; si algo muere desangrado, nadie la gana.
- Cuánta XP da depende de lo peligroso que es (su VD) frente a tu nivel: el perro salvaje da 100 XP a un personaje de nivel 1–3, el lobo 300. Lo que es muy débil para tu nivel deja de dar XP. Un jugador vale como una criatura de VD igual a su nivel.
- **Niveles**: nivel 2 con 1000 XP, 3 con 3000, 4 con 6000, 5 con 10 000… hasta el **nivel 20**.
- **Cada nivel** da: PG (1d8 + modificador de Constitución), mejor ataque base y salvaciones, puntos de habilidad y, cada 3 niveles, una dote. **Cada 4 niveles**, +1 a la característica que más hayas usado y lugar para subir una característica más por práctica.

## 5. Práctica y competencias

### Características
Se entrenan con el uso en combate:

| Qué pasa | Qué entrena |
|---|---|
| Impactas a alguien | Fuerza |
| Te atacan y fallan (esquivas) | Destreza |
| Te impactan | Constitución |

Cuando la barra se llena (10 × el valor actual: con Fuerza 14 hacen falta 140) la característica sube 1. Por práctica no se pasa de 20, y en total solo puedes subir así **1 característica al empezar y 1 más cada 4 niveles** (ver Límites). Inteligencia, Sabiduría y Carisma todavía no se entrenan.

### Límites: el nivel manda
Entrenar te **habilita** a mejorar, pero para quedarte con la mejora tienes que pagarla con lo que te da el nivel, como en D&D 3.5. Así nadie puede ser todo a la vez: hay que elegir en qué te conviertes.

| Mejora | Cuesta | Cuánto tienes |
|---|---|---|
| Competencia nueva, Correr, Aguante, Golpe mortal | 1 **dote** | 2 al empezar y 1 más cada 3 niveles |
| Rango de habilidad | 1 **punto de habilidad** | según tu Inteligencia, cada nivel (ver Habilidades) |
| Subir una característica por práctica | lugar en el **tope por nivel** | 1 al empezar y 1 más cada 4 niveles |
| Tramo de ataque furtivo | nada | como mucho la mitad de tu nivel |

Si llenas una barra y no tienes con qué pagar, la barra **espera llena** (la hoja dice "sin dotes", "sin puntos" o "tope por nivel") y la mejora llega con el siguiente uso cuando ya puedas pagarla, por ejemplo al subir de nivel. Piensa bien en qué gastas tus dotes: todavía no se puede cambiar lo aprendido.

### Competencias
Saber usar un tipo de arma o armadura. Aprender una nueva cuesta **una dote**.

| Competencia | Usos para aprenderla | Requiere |
|---|---|---|
| Armas sencillas | (se empieza con ella) | — |
| Armas marciales | 100 | Armas sencillas |
| Armadura ligera | (se empieza con ella) | — |
| Armadura media | 150 | Armadura ligera |
| Armadura pesada | 200 | Armadura media |
| Escudos | 100 | — |

- **Sin competencia** se pelea peor: −4 al ataque con un arma que no sabes usar, y el penalizador de la armadura o el escudo se resta a tu ataque.
- **Se aprende usándola**: cada ataque que haces con el arma cuenta para su competencia; cada ataque que recibes con la armadura o el escudo puesto cuenta para la suya. La hoja muestra el porcentaje; al completarla, el registro te avisa y el penalizador desaparece.
- Las que tienen un requisito no avanzan hasta tenerlo (la hoja dice "requiere la anterior").

### Habilidades
| Habilidad | Característica | Para qué sirve |
|---|---|---|
| Esconderse | Destreza | que no te vean estando en sigilo |
| Moverse sigilosamente | Destreza | que no te oigan cuando te mueves en sigilo |
| Avistar | Sabiduría | descubrir a quien se esconde; darte cuenta de que te roban |
| Escuchar | Sabiduría | oír a quien se mueve en sigilo |
| Juego de manos | Destreza | robar |

- **La tirada**: d20 + rangos + modificador de la característica. La armadura y el escudo restan su penalizador a las de Destreza (también si sabes usarlos).
- **Cómo suben**: cada vez que la usas se llena un poco su barra. Cuando se llena, gasta **1 punto de habilidad** (ganas puntos al subir de nivel; un humano empieza con bastantes) y sube 1 rango. Como mucho puedes tener **nivel + 3** rangos. Si no te quedan puntos o llegaste al tope, la barra espera llena hasta que puedas.

## 6. Combate
- **Tiempo real**: un **asalto** dura 1,5 segundos. Cada uno ataca como mucho una vez por asalto.
- **Atacar**: activa el modo combate con `!` y muévete contra el objetivo. Sin el modo combate, chocar con alguien no hace nada (te lo recuerda el registro). Cuidado: hay PvP, también puedes atacar a otros jugadores y ellos a ti.
- **La tirada**: d20 + tu ataque contra la **CA** del objetivo. Si iguala o supera, impactas. Un 20 natural siempre impacta y un 1 natural siempre falla. El registro muestra la tirada completa: `14+3 = 17 contra CA 15`.
- **Críticos**: cada arma amenaza crítico con ciertos resultados (la espada larga con 19–20). Si amenazas, se tira otra vez para confirmar; si se confirma, el daño se multiplica (×2, ×3 según el arma).
- **Daño**: el dado del arma + tu modificador de Fuerza (×1,5 con armas a dos manos).
- **CA**: 10 + armadura + escudo + Destreza (la armadura limita cuánta Destreza cuenta).
- **Velocidad**: un humano camina 30 pies (unas 4 casillas por segundo); con armadura media o pesada, 20 pies.
- **Iniciativa**: si dos ataques ocurren a la vez, va primero quien tiene más Destreza (tirada de d20 + Destreza).
- **Equiparse** en combate gasta tu ataque de ese asalto.

### Correr
- **`R`** activa o desactiva la carrera. Corres a **×4** tu velocidad (×3 con armadura pesada): un humano pasa de unas 4 a unas 16 casillas por segundo. La barra de estado muestra `[CORRIENDO · aliento N/M]`.
- **Mientras corres** no puedes atacar, disparar, arrojar ni robar, y estás **desprevenido**: quien te ataque no cuenta tu Destreza en tu CA (y un pícaro te puede meter su ataque furtivo). Correr y el sigilo no se pueden usar a la vez.
- **Aliento**: puedes correr tantos asaltos como tu **Constitución**. Después, cada asalto tiras Constitución contra 10 + los asaltos de más. Si fallas, te quedas **sin aliento**: dejas de correr y no puedes volver a hacerlo durante 15 s (`[SIN ALIENTO]`). Sin correr, recuperas el aliento poco a poco (un asalto por asalto).
- Correr entrena tu **Constitución** y te puede enseñar dos talentos:
  - **Correr** (cuesta una dote): después de unos 100 asaltos corriendo, corres a ×5 (×4 con armadura pesada).
  - **Aguante** (cuesta una dote): después de unas 30 tiradas de Constitución por correr, tienes +4 en ellas.
- **Las criaturas también corren** si tú corres y estás lejos: escapar depende de quién tenga más aliento (y de esconderte cuando las pierdas de vista).

### Combate a distancia
- **Disparar** (`f`): empuña un arco, una ballesta o una honda y lleva su munición (flechas, virotes o balas). Cada disparo gasta una.
- **Arrojar** (`F`): puedes arrojar **cualquier objeto**. Daga, lanza y jabalina están hechas para eso; cualquier otra cosa es un arma improvisada (−4 al ataque, 1d4 de daño, poco alcance). Si arrojas tu arma, te quedas sin ella hasta recogerla.
- **La tirada**: d20 + ataque base + **Destreza**, −2 por cada incremento de distancia que superes (el incremento depende del arma; cada casilla son 5 pies), −4 si no tienes la competencia, y −4 si el objetivo está peleando cuerpo a cuerpo con otro.
- **Alcance**: 10 incrementos disparando, 5 arrojando, y nunca más allá de lo que ves.
- **Daño**: el del arma. Las arrojadizas y la honda suman tu Fuerza; los arcos solo la restan si es negativa; la ballesta no la usa.
- **Por dónde va**: el proyectil sigue la línea recta y golpea al **primero** que se cruce. Muros, columnas, árboles y otras cosas opacas lo frenan.
- **Después**: lo que lanzas cae al suelo donde llegó y puedes recogerlo. La munición que impacta se rompe la mitad de las veces. Al recoger munición se junta con la que ya llevas.
- Disparar o arrojar comparte el asalto con el cuerpo a cuerpo: un ataque cada 1,5 s. Impactar a distancia entrena la **Destreza**.
- Con un arco o una ballesta en las manos, si chocas contra alguien en modo combate peleas a puñetazos.

### Sigilo y robo
- **Sigilo** (`s`): vas a media velocidad e intentas ocultarte. La barra de estado muestra `[SIGILO]`, `[OCULTO]` cuando nadie te ve o `[OCULTO · te ven N]` si alguien te tiene localizado.
- **Quien ya te estaba mirando te sigue viendo**: para esconderte de alguien tienes que salir de su vista (detrás de una columna, de árboles, de juncos) y volver a entrar sin que te descubra.
- Cada asalto, quien te tiene a la vista y no te ha descubierto tira **Avistar** contra tu **Esconderse** (−1 por cada 2 casillas de distancia; −10 para ti si no tienes nada opaco al lado donde cubrirte). Si te moviste, también tira **Escuchar** contra tu **Moverse sigilosamente**. Si gana alguna, te descubre (te avisa el registro).
- Quien no te ha descubierto **no te ve**: no apareces en su pantalla, las criaturas no te persiguen y no lee lo que haces.
- **Atacar sin ser visto**: el objetivo está desprevenido: +2 a tu ataque y no suma su Destreza a la CA. Atacar o recibir un ataque te deja a la vista; si sigues en sigilo, al asalto siguiente vuelves a intentar ocultarte.
- **Robar** (`r` + dirección): solo a otro jugador que tengas al lado. Tiras **Juego de manos**: con 20 o más te llevas un objeto al azar de los que no lleva puestos. La víctima tira **Avistar** contra tu tirada: si la iguala, se da cuenta y quedas a la vista. Si no se da cuenta, ni se entera. Robar gasta tu acción del asalto.

### Talentos: pícaro y asesino
- **Ataque furtivo**: si impactas a alguien **desprevenido** (no te descubrió) o **flanqueado** (tienes a otro enemigo suyo justo del lado opuesto: una criatura que lo persigue o un jugador en modo combate), le haces +1d6 de daño por cada tramo de ataque furtivo. A distancia solo vale a 6 casillas o menos, y no hay flanqueo. El log lo muestra: "(ataque furtivo +2d6: 7)".
  - Se aprende haciéndolo: cada impacto así cuenta, aunque todavía no tengas ningún tramo. El primer tramo pide 20 impactos, el segundo 40, el tercero 60…
  - Como mucho puedes tener la mitad de tu nivel (redondeando hacia arriba) en tramos.
- **Golpe mortal**: lo aprendes cuando tienes ataque furtivo +3d6, Esconderse 8 y Moverse sigilosamente 8, gastando **una dote** (si no tienes, la hoja dice "falta una dote" y lo aprendes al conseguirla; el registro te avisa).
  - Cómo se usa: en sigilo y sin que te descubra, **observa** a tu objetivo durante 3 asaltos (4,5 s) y atácalo cuerpo a cuerpo.
  - Si impactas, tira Fortaleza contra 10 + tus tramos de furtivo + tu modificador de Inteligencia. Si falla, una criatura muere en el acto y un jugador cae moribundo.
  - Si te descubre o lo pierdes de vista, el estudio vuelve a empezar.

### Caer y morir
- **0 PG**: incapacitado. **Por debajo de 0**: moribundo, caes al suelo, no puedes moverte ni atacar y pierdes 1 PG por asalto. Cada asalto tienes un 10 % de dejar de desangrarte. Si te vuelven a golpear, vuelves a desangrarte.
- **−10 PG**: mueres y te conviertes en **fantasma**. Tus objetos quedan todos en el suelo donde caíste. Los fantasmas atraviesan a los demás, no atacan ni tocan objetos. Todavía no hay forma de revivir fuera de la arena.
- **Curación**: fuera de combate (10 s sin atacar ni ser atacado) recuperas tantos PG como tu nivel cada minuto.

## 7. Objetos
- Tres ranuras: **arma**, **armadura** y **escudo**. Un arma a dos manos no se puede usar con escudo.
- En el suelo: `)` es un arma, `[` una armadura o un escudo y `(` munición. Varios objetos en la misma casilla forman un **montón** (se dibuja en blanco). Al pisarlo, el registro te dice qué hay.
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

### Armas a distancia y arrojadizas
| Arma | Tipo | Manos | Daño | Crítico | Incremento | Munición |
|---|---|---|---|---|---|---|
| Daga | sencilla | 1 | 1d4 | 19–20/×2 | 10 pies | se arroja |
| Lanza | sencilla | 2 | 1d8 | 20/×3 | 20 pies | se arroja |
| Jabalina | sencilla | 1 | 1d6 | 20/×2 | 30 pies | se arroja |
| Honda | sencilla | 1 | 1d4 | 20/×2 | 50 pies | balas de honda |
| Ballesta ligera | sencilla | 2 | 1d8 | 19–20/×2 | 80 pies | virotes |
| Arco corto | marcial | 2 | 1d6 | 20/×3 | 60 pies | flechas |
| Arco largo | marcial | 2 | 1d8 | 20/×3 | 100 pies | flechas |

La munición viene en pilas (`20 flechas`).

### Armaduras y escudos
| Pieza | Tipo | CA | Des máx. | Penalizador | Velocidad |
|---|---|---|---|---|---|
| Armadura acolchada | ligera | +1 | 8 | 0 | 30 |
| Armadura de cuero | ligera | +2 | 6 | 0 | 30 |
| Cuero tachonado | ligera | +3 | 5 | −1 | 30 |
| Camisote de mallas | ligera | +4 | 4 | −2 | 30 |
| Cota de mallas | media | +5 | 2 | −5 | 20 |
| Armadura de bandas | pesada | +6 | 1 | −6 | 20 |
| Escudo ligero de madera | escudo | +1 | — | −1 | — |
| Escudo pesado de madera | escudo | +2 | — | −2 | — |

## 8. Criaturas
Por ahora solo aparecen en la arena. Todas son agresivas: atacan a quien ven.

| Criatura | Letra | PG aprox. | CA | Ataque | Velocidad | VD |
|---|---|---|---|---|---|---|
| Perro salvaje | `d` (marrón) | 6 | 15 | mordisco +2, 1d4+1 | 40 | 1/3 |
| Lobo | `d` (gris) | 13 | 14 | mordisco +3, 1d6+1 | 50 | 1 |
| Rata terrible | `r` | 5 | 15 | mordisco +4, 1d4 | 40 | 1/3 |
| Kobold | `k` | 4 | 15 | lanza +1, 1d6−1 | 30 | 1/4 |

Si pierden de vista a su presa, dejan de perseguirla y deambulan: las columnas, los juncos y los árboles sirven para escapar.

## 9. Arena de pruebas
Un servidor aparte para probar el combate: un círculo de piedra con columnas, un estanque, juncos, árboles y un pasillo estrecho. Se reinicia cada vez que se levanta (hay que registrarse de nuevo). Allí se pueden usar comandos escribiendo en el chat:

| Comando | Efecto |
|---|---|
| `/ayuda` | lista los comandos |
| `/lista` | criaturas y objetos disponibles |
| `/spawn <criatura> [n] [distancia]` | hace aparecer criaturas cerca (máx. 20); con distancia, a esas casillas en una dirección al azar |
| `/dotes <n>` | fija tus dotes libres |
| `/talento <talento> <tramo>` | fija un talento: `ataque_furtivo` 0 a 10, `correr` o `aguante` 0 o 1 |
| `/give <objeto> [n]` | te da objetos (máx. 10; la munición en pilas de 20) |
| `/heal` | PG al máximo |
| `/revivir` | vuelves de fantasma a la vida |
| `/xp <n>` | suma experiencia |
| `/set <car> <valor>` | cambia una característica (`fue des con int sab car`) |
| `/hab <habilidad> <rangos>` | fija los rangos de una habilidad (`esconderse moverse_sigilosamente avistar escuchar juego_de_manos`) |
| `/comp <competencia>` | da o quita una competencia (`sencilla marcial ligera media pesada escudo`) |
| `/reset` | borra criaturas y objetos del suelo |

## 10. Glosario
- **PG** (puntos de golpe): tu vida.
- **CA** (clase de armadura): lo difícil que es impactarte.
- **Ataque base**: lo que sumas al d20 por tu nivel (¾ del nivel, redondeado hacia abajo).
- **Salvaciones** (Fortaleza, Reflejos, Voluntad): resistencia a venenos, explosiones, magia… (todavía no se usan).
- **VD** (valor de desafío): lo peligrosa que es una criatura; decide cuánta XP da.
- **Modificador**: lo que aporta una característica: (valor − 10) / 2, redondeado hacia abajo. Con 14, +2; con 8, −1.
- **Competencia**: saber usar un tipo de arma, armadura o escudo.
- **Rango**: lo que sabes de una habilidad; se suma a su tirada.
- **Desprevenido**: no te ve venir: no suma su Destreza a la CA.
- **Flanquear**: atacar a alguien que tiene a otro enemigo suyo justo del lado opuesto.
- **Talento**: una capacidad especial que se gana entrenando (ataque furtivo, golpe mortal).
- **Dote**: lo que pagas para quedarte con una competencia o un talento que entrenaste (2 al empezar, 1 más cada 3 niveles).
- **Asalto**: 1,5 s, el tiempo de un ataque.
- **Aliento**: cuánto puedes seguir corriendo; depende de tu Constitución.
