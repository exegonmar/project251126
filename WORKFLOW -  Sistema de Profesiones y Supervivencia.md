# Sistema de Profesiones y Supervivencia

## Primeras habilidades primarias

## 1. Introducción

El sistema de profesiones permite que los personajes desarrollen habilidades productivas mediante la realización de actividades dentro del mundo. A diferencia de un sistema tradicional basado en clases, cualquier personaje puede aprender y desarrollar cualquier profesión, siempre que disponga de las herramientas necesarias y cumpla con las condiciones para realizar el trabajo.

Las profesiones funcionan como habilidades independientes (*Skills*), que aumentan de nivel a medida que el personaje las utiliza. Cuanto mayor sea el dominio de una profesión, mayor será su eficiencia al realizar las tareas correspondientes.

En esta primera etapa se implementarán tres habilidades primarias:

- **Leñador (Lumberjack):** permite talar árboles y obtener madera. Requiere un hacha.
- **Minero (Mining):** permite extraer rocas y minerales. Requiere un pico.
- **Supervivencia (Survival):** permite fabricar determinados elementos básicos de supervivencia, entre ellos el pedernal y la fogata.

Además, se incorpora un sistema de agotamiento que afecta a los personajes según el trabajo realizado, el combate y el peso transportado durante un período de tiempo.

Estos sistemas constituyen la primera base de recolección, supervivencia, fabricación y economía del juego.

## 2. Principios de diseño

El sistema debe respetar los siguientes principios:

- No existen clases de personaje que determinen qué profesiones puede aprender un jugador.
- Todas las profesiones son habilidades independientes.
- El personaje desarrolla una profesión mediante su uso y la experiencia obtenida al realizarla.
- Cada profesión tiene un nivel máximo de habilidad.
- El nivel de profesión determina principalmente la eficiencia y velocidad de trabajo.
- Las herramientas necesarias son un requisito para realizar cada actividad.
- Los recursos se obtienen directamente del mundo y aparecen como objetos recolectables en el suelo.
- Los recursos naturales pueden agotarse como consecuencia de la actividad de los jugadores.
- Las actividades físicas, el combate y el transporte de cargas generan agotamiento.
- El descanso y la recuperación forman parte de la supervivencia del personaje.
- La habilidad Supervivencia permite fabricar los elementos básicos necesarios para recuperarse en el mundo.

## 3. Profesiones y habilidades iniciales

### 3.1. Leñador (Lumberjack)

\<pre> Actividad: Talar árboles Herramienta requerida: Hacha Recurso de origen: Árbol Material obtenido: Troncos de madera \</pre>

La habilidad Leñador permite al personaje talar árboles del entorno utilizando un hacha.

Cuando el jugador inicia la acción sobre un árbol válido, comienza el proceso de tala. La duración de la acción depende del nivel de la habilidad y de los parámetros del árbol.

Al completar la tala:

1. El árbol desaparece del mundo.
2. Se generan uno o varios troncos como objetos en el suelo.
3. Los objetos pueden ser recogidos por los jugadores.
4. El personaje recibe experiencia para su habilidad Leñador.
5. El trabajo realizado contribuye al agotamiento del personaje.

El nivel de Leñador mejora progresivamente la velocidad con la que el personaje puede talar árboles.

### 3.2. Minero (Mining)

\<pre>
Actividad: Extraer depósitos minerales
Herramienta requerida: Pico
Recurso de origen: Depósito de roca o mineral
Material obtenido: Rocas y otros recursos minerales
\</pre>

La habilidad Minero permite al personaje extraer materiales de depósitos naturales utilizando un pico.

Cuando el jugador inicia la acción sobre un depósito válido, comienza el proceso de extracción. La duración depende del nivel de la habilidad y de las características del depósito.

Al completar la extracción:

1. Se reduce la cantidad de recursos disponibles en el depósito.
2. Se generan los materiales extraídos como objetos en el suelo.
3. Los objetos pueden ser recogidos por los jugadores.
4. El personaje recibe experiencia para su habilidad Minero.
5. El trabajo realizado contribuye al agotamiento del personaje.

Cuando un depósito agota todos sus recursos, desaparece del mundo.

El nivel de Minero mejora progresivamente la velocidad de extracción.

### 3.3. Supervivencia (Survival)

La habilidad Supervivencia permite al personaje fabricar y utilizar elementos básicos necesarios para sobrevivir en el mundo.

En esta primera etapa, estará vinculada principalmente a la fabricación de:

- Pedernal (Flint).
- Fogata (Campfire).

La habilidad será necesaria para acceder a estas recetas y desarrollar la capacidad de fabricación de elementos de supervivencia.

El pedernal y la fogata son elementos fundamentales para el nuevo sistema de descanso y recuperación del agotamiento.

La progresión de Supervivencia se realizará mediante la fabricación y realización de actividades asociadas a esta habilidad.

## 4. Progresión de las profesiones

Cada profesión posee su propia progresión independiente.

El personaje obtiene experiencia de habilidad al realizar correctamente las actividades asociadas a esa profesión. Al acumular suficiente experiencia, aumenta su nivel de habilidad.

Por ejemplo:

- Talar árboles aumenta Leñador.
- Extraer recursos minerales aumenta Minero.
- Fabricar elementos de supervivencia aumenta Supervivencia.

El nivel de una profesión no depende del nivel general del personaje ni de otras habilidades.

Cada profesión tendrá un nivel máximo definido por el sistema. Al alcanzar ese límite, el personaje ya no podrá seguir aumentando esa habilidad.

### Efectos de la progresión

La progresión de las profesiones se enfoca principalmente en mejorar la eficiencia del trabajo.

A mayor nivel:

- Menor tiempo necesario para completar una acción.
- Mayor velocidad de recolección.
- Mayor eficiencia en la realización de las actividades asociadas.

La cantidad de materiales obtenidos por acción podrá mantenerse constante en esta primera implementación. De esta manera, la principal recompensa por desarrollar una profesión será realizar el trabajo más rápidamente.

En el caso de Supervivencia, el nivel de habilidad determinará las capacidades de fabricación disponibles y podrá utilizarse para establecer requisitos de recetas futuras.

## 5. Herramientas y requisitos

Cada profesión requiere los elementos necesarios para realizar su actividad.

| Profesión     | Herramienta o requisito   | Actividad                  |
| ------------- | ------------------------- | -------------------------- |
| Leñador       | Hacha                     | Talar árboles              |
| Minero        | Pico                      | Extraer recursos minerales |
| Supervivencia | Materiales de fabricación | Crear pedernal y fogatas   |

Las herramientas de Leñador y Minero deben encontrarse en el inventario o en una ubicación válida para ser utilizadas.

La ausencia de la herramienta correspondiente impide iniciar la actividad.

En esta primera etapa, las herramientas funcionan como requisitos de acceso. En futuras versiones podrán incorporarse diferencias según su calidad, material, durabilidad y eficiencia.

## 6. Sistema de fabricación (Crafting)

Se incorpora un nuevo menú de fabricación que permitirá a los jugadores crear objetos mediante recetas.

El sistema de fabricación debe ser independiente de las acciones de recolección, pero estar conectado con las habilidades del personaje.

Cada receta podrá definir:

- Nombre del objeto.
- Habilidad de fabricación requerida.
- Nivel mínimo de habilidad, si corresponde.
- Materiales necesarios.
- Cantidad de cada material.
- Objeto resultante.

### 6.1. Pedernal (Flint)

El pedernal es un objeto fabricable mediante la habilidad Supervivencia.

Su función inicial es servir como componente necesario para construir una fogata.

La receta de fabricación deberá establecer los materiales necesarios para producirlo. Los materiales concretos y las cantidades de la receta quedan pendientes de definición.

### 6.2. Fogata (Campfire)

La fogata es un objeto fabricable mediante la habilidad Supervivencia.

**Receta inicial:**

| Material          |    Cantidad |
| ----------------- | ----------: |
| Troncos de madera | Por definir |
| Pedernal          | Por definir |

Al completar la fabricación, el jugador obtiene una fogata que puede colocar en el mundo.

La fogata se convierte en un elemento de supervivencia que permite al personaje descansar y recuperarse del agotamiento.

## 7. Sistema de agotamiento (Exhaustion)

El agotamiento representa el cansancio físico acumulado por el personaje como consecuencia de sus actividades.

No depende exclusivamente del tiempo transcurrido, sino también de la intensidad y duración de las acciones realizadas y del esfuerzo necesario para transportar objetos.

El agotamiento puede generarse mediante tres factores principales:

### 7.1. Trabajo y actividades físicas

Las actividades productivas generan agotamiento.

Por ejemplo:

- Talar árboles.
- Extraer minerales.
- Realizar otras actividades físicas que se incorporen en el futuro.

Cuanto más tiempo trabaje el personaje, mayor será el agotamiento acumulado.

### 7.2. Combate

El combate también genera agotamiento.

Las acciones de combate y el esfuerzo físico asociado a enfrentarse a otros personajes o criaturas contribuyen al cansancio.

El sistema deberá contemplar que un combate prolongado puede dejar al personaje agotado, incluso si no ha realizado actividades productivas.

### 7.3. Transporte de peso

El peso transportado también genera agotamiento.

El esfuerzo de cargar objetos depende de cuánto peso lleva el personaje y durante cuánto tiempo lo transporta.

Por lo tanto, el agotamiento asociado al transporte debe considerar:

- Peso total transportado.
- Capacidad máxima de carga del personaje.
- Tiempo durante el cual mantiene esa carga.
- Atributos pertinentes del personaje.

Transportar una carga ligera no debería generar el mismo agotamiento que desplazarse durante un período prolongado llevando una carga cercana al límite permitido.

## 8. Capacidad máxima de carga

Cada personaje tiene un límite de peso que puede transportar.

Este límite depende de sus atributos, principalmente de la Fuerza (STR), siguiendo como referencia el sistema de capacidad de carga de D&D 3.5e.

La capacidad de carga establece cuánto peso puede transportar el personaje y permite determinar cuándo comienza a sufrir penalizaciones o un esfuerzo adicional.

El sistema deberá distinguir entre:

- **Carga ligera:** peso que el personaje puede transportar con un esfuerzo reducido.
- **Carga media:** peso que implica un esfuerzo mayor.
- **Carga pesada:** peso cercano al límite de transporte, que genera un esfuerzo considerable.
- **Sobrecarga:** peso superior a la capacidad permitida, que impide transportar normalmente todos los objetos.

La Constitución (CON) podrá utilizarse para determinar la resistencia física del personaje frente al esfuerzo prolongado y su tolerancia al agotamiento.

La Fuerza determina principalmente cuánto puede cargar. La Constitución representa su resistencia para soportar ese esfuerzo.

El límite de carga no debe confundirse con el agotamiento: un personaje puede estar por debajo de su capacidad máxima y aun así acumular cansancio por transportar peso durante mucho tiempo.

## 9. Recuperación del agotamiento y descanso

Para recuperarse del agotamiento, el personaje necesita descansar cerca de una fogata.

La fogata funciona como un punto de descanso dentro del mundo y permite que los jugadores recuperen su energía después de trabajar, combatir o transportar cargas.

El proceso de recuperación contempla los siguientes requisitos:

1. El jugador debe encontrarse cerca de una fogata.
2. La fogata debe estar disponible y activa.
3. El personaje debe iniciar o mantener la acción de descanso.
4. Durante el descanso, el agotamiento disminuye progresivamente.

La proximidad a la fogata es una condición necesaria para la recuperación mediante este sistema.

Esto introduce una nueva decisión dentro del juego: los jugadores deben preparar sus propios puntos de descanso antes de realizar actividades prolongadas lejos de zonas seguras.

### 9.1. Fogata como objeto del mundo

La fogata es una entidad colocable dentro del mundo.

Debe contar con:

- Posición en el mapa.
- Estado de actividad.
- Radio de proximidad para permitir el descanso.
- Interacción de descanso para los personajes cercanos.

La fogata no es simplemente un objeto del inventario: una vez construida y colocada, pasa a formar parte del entorno.

Los parámetros de duración, consumo de combustible, radio de descanso y condiciones de apagado deberán definirse posteriormente.

## 10. Relación entre profesiones, supervivencia y agotamiento

Los sistemas deben funcionar de manera integrada.

Un ejemplo del ciclo de juego esperado:

1. El jugador utiliza Leñador para talar árboles.
2. Los árboles desaparecen y generan troncos en el suelo.
3. El jugador recoge los troncos y los incorpora a su inventario.
4. El trabajo y el transporte de los materiales generan agotamiento.
5. El jugador utiliza Supervivencia para fabricar pedernal.
6. Mediante el menú de fabricación, combina troncos y pedernal para crear una fogata.
7. Coloca la fogata en el mundo.
8. Se acerca y descansa para recuperar el agotamiento.
9. Una vez recuperado, puede continuar trabajando o explorar.

Este ciclo conecta directamente la recolección, la fabricación, la supervivencia y la progresión de habilidades.

## 11. Interacción con el mundo y extracción de recursos

Las profesiones interactúan directamente con los elementos del entorno.

Los árboles y depósitos minerales son entidades del mundo que contienen recursos disponibles para ser extraídos.

La extracción modifica el estado de esas entidades.

**Antes de la extracción:**

- Existe un árbol o depósito en el mundo.
- La entidad contiene una cantidad determinada de recursos.

**Durante la extracción:**

- El personaje realiza la acción correspondiente.
- Se procesa el tiempo de trabajo.
- Se reduce la cantidad de recursos disponibles.
- Se genera agotamiento según el esfuerzo realizado.

**Después de la extracción:**

- Se generan los materiales obtenidos como objetos en el suelo.
- Los objetos pueden ser recogidos por los jugadores.
- El recurso original desaparece cuando se agota completamente.

Los materiales generados no se incorporan automáticamente al inventario. Aparecen físicamente en el mundo como objetos independientes.

## 12. Agotamiento y equilibrio del sistema

El agotamiento debe funcionar como un mecanismo que regula la duración de las actividades y obliga a los jugadores a planificar sus expediciones y jornadas de trabajo.

No debe ser un castigo arbitrario ni impedir jugar constantemente. Su objetivo es introducir una consideración adicional sobre el esfuerzo, el transporte de recursos y la preparación antes de realizar actividades prolongadas.

La acumulación y recuperación del agotamiento deberá configurarse mediante parámetros independientes:

- Agotamiento generado por cada actividad.
- Agotamiento generado por el combate.
- Agotamiento generado por transportar peso.
- Modificadores según atributos.
- Velocidad de recuperación durante el descanso.
- Condiciones necesarias para descansar.

Las fórmulas y valores numéricos deberán ajustarse mediante pruebas de balance.

## 13. Arquitectura y escalabilidad

Las profesiones deben implementarse como habilidades independientes dentro del sistema general de Skills del personaje.

No deben estar asociadas a una clase, raza o arquetipo específico.

Cada profesión deberá definir sus propios parámetros:

- Nombre e identificador.
- Nivel actual.
- Experiencia acumulada.
- Nivel máximo.
- Herramientas o materiales requeridos.
- Tipos de entidades sobre las que puede actuar.
- Duración base de la actividad.
- Fórmula de eficiencia según el nivel.
- Recursos que puede generar.

El sistema de fabricación deberá funcionar mediante recetas configurables y requisitos de habilidades.

El sistema de agotamiento deberá ser transversal: cualquier actividad futura podrá generar agotamiento sin necesidad de implementar un sistema independiente para cada profesión.

La fogata deberá ser un objeto del mundo reutilizable por el sistema de descanso y por futuras mecánicas de supervivencia.

## 14. Futuras profesiones y habilidades

El diseño debe permitir incorporar nuevas habilidades siguiendo el mismo modelo.

Algunos ejemplos:

| Profesión o habilidad | Actividad           | Herramienta o requisito     |
| --------------------- | ------------------- | --------------------------- |
| Pescador              | Pescar              | Caña de pescar              |
| Cazador               | Cazar animales      | Arco u otras armas          |
| Herborista            | Recolectar plantas  | Herramientas específicas    |
| Agricultor            | Cultivar y cosechar | Herramientas agrícolas      |
| Carpintero            | Trabajar madera     | Herramientas de carpintería |
| Herrero               | Procesar metales    | Herramientas de herrería    |

Estas habilidades no forman parte del alcance inicial, pero el sistema debe permitir agregarlas sin necesidad de rediseñar su arquitectura.

## 15. Alcance de la primera implementación

La primera versión debe contemplar:

**Profesiones y recolección**

1. Implementación de la habilidad Leñador.
2. Implementación de la habilidad Minero.
3. Implementación inicial de Supervivencia.
4. Requisito de herramienta para cada profesión.
5. Progresión independiente de cada habilidad.
6. Ganancia de experiencia mediante la realización de actividades.
7. Mejora de la velocidad de trabajo según el nivel de habilidad.
8. Extracción de recursos de entidades del mundo.
9. Desaparición de árboles y depósitos cuando se agotan.
10. Generación de materiales como objetos en el suelo.

**Fabricación y supervivencia**
11\. Incorporación de un menú de fabricación.
12\. Receta de fabricación del pedernal mediante Supervivencia.
13\. Receta de fabricación de la fogata mediante troncos y pedernal.
14\. Posibilidad de colocar una fogata en el mundo.
15\. Implementación del descanso cerca de una fogata.

**Agotamiento y carga**
16\. Agotamiento generado por actividades de trabajo.
17\. Agotamiento generado por el combate.
18\. Agotamiento asociado al peso transportado y al tiempo de transporte.
19\. Capacidad máxima de carga determinada por los atributos pertinentes.
20\. Recuperación progresiva del agotamiento mediante el descanso cerca de una fogata.

Quedan fuera de esta primera implementación los sistemas avanzados de fabricación, refinamiento de materiales, calidad de herramientas, durabilidad, especializaciones y cadenas de producción.

## 16. Objetivo del sistema

El objetivo es establecer una base para que los jugadores interactúen con el mundo mediante profesiones, obtengan recursos, fabriquen objetos y administren el esfuerzo de sus personajes.

Los personajes no necesitan elegir una clase para convertirse en leñadores, mineros o especialistas en supervivencia. Simplemente desarrollan esas habilidades mediante el trabajo.

El sistema de agotamiento añade una dimensión de planificación: recolectar recursos y transportarlos tiene un coste físico, y los jugadores deben preparar sus propios medios de recuperación.

De esta manera, las profesiones dejan de ser actividades aisladas y pasan a formar parte de un ciclo de juego conectado:

**Recolectar → Transportar → Fabricar → Descansar → Continuar explorando y trabajando.**
