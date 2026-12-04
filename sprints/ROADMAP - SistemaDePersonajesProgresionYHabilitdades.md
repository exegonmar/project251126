# Game Design Document
## Sistema de Personajes, Progresión y Habilidades
### Versión 0.1

---

# 1. Concepto general

El juego es un RPG online de mundo persistente en el que los jugadores pueden **combatir, construir, fabricar, comerciar y especializarse**, utilizando una economía impulsada principalmente por los propios jugadores.

El sistema de reglas utiliza **D&D 3.5e como referencia mecánica principal**.

Se busca conservar el lenguaje y las reglas fundamentales de D&D 3.5e para:

- Atributos.
- Modificadores de atributos.
- Puntos de vida.
- Armor Class.
- Tiradas de ataque.
- Daño.
- Salvaciones.
- Habilidades.
- Dotes.
- Armas.
- Armaduras.
- Objetos.
- Criaturas.
- Condiciones.
- Dados.
- Mecánicas de combate.
- Estadísticas y construcción de monstruos.

La principal modificación consiste en **eliminar la dependencia de clases de personaje**.

El jugador no elige ser Fighter, Rogue, Wizard, etc.

En cambio, desarrolla su personaje mediante **experiencia obtenida a través del entrenamiento y utilización de habilidades**.

---

# 2. Principio fundamental

El sistema se basa en tres conceptos independientes:

```text
ATRIBUTOS
    ↓
HABILIDADES
    ↓
NIVEL
```

Los atributos representan las capacidades innatas del personaje.

Las habilidades representan aquello que el personaje ha aprendido.

El nivel representa el grado general de desarrollo del personaje y tiene un máximo de **nivel 20**.

Por lo tanto:

> El nivel no determina qué clase es el jugador.

El conjunto de habilidades desarrolladas determina qué clase de personaje termina siendo en la práctica.

---

# 3. Ausencia de clases

No existen clases obligatorias.

Un jugador no selecciona:

```text
Fighter
Rogue
Wizard
Ranger
Barbarian
etc.
```

Al comenzar, todos los jugadores utilizan el mismo sistema fundamental de progresión.

La especialización surge de las habilidades entrenadas.

Por ejemplo:

```text
Jugador A

Cuerpo a cuerpo: 15
Apuñalar: 12
Correr: 8
```

terminará funcionando como un combatiente cuerpo a cuerpo especializado.

Otro jugador:

```text
Jugador B

Tiro con arco: 15
Esconderse: 12
Correr: 10
```

terminará funcionando como un arquero/acechador.

Otro:

```text
Jugador C

Robar: 15
Esconderse: 14
Correr: 10
```

tendrá un perfil de ladrón.

Ninguno de ellos eligió una clase.

---

# 4. Compatibilidad con D&D 3.5e

El objetivo no es crear un sistema de combate inspirado vagamente en 3.5e.

El objetivo es que el sistema pueda utilizar directamente las reglas y conceptos de 3.5e siempre que sea posible.

Por lo tanto, el personaje continúa teniendo:

```text
STR
DEX
CON
INT
WIS
CHA
```

y sus respectivos modificadores.

También conserva conceptos como:

```text
HP
AC
Attack Bonus
Damage
Fortitude
Reflex
Will
Skills
Feats
Equipment
Weapon Properties
Armor
Saving Throws
Conditions
```

La modificación principal está en **cómo se obtiene la progresión del personaje**.

---

# 5. Atributos

Los seis atributos clásicos se mantienen:

| Atributo | Función principal |
|---|---|
| STR | Fuerza física, ataques y daño cuerpo a cuerpo |
| DEX | Precisión, defensa, iniciativa y acciones físicas |
| CON | Resistencia y puntos de vida |
| INT | Conocimiento y habilidades intelectuales |
| WIS | Percepción, voluntad y determinadas habilidades |
| CHA | Interacción social y habilidades basadas en presencia |

Los modificadores continúan utilizando la fórmula de 3.5e:

```text
Modifier = floor((Attribute - 10) / 2)
```

Ejemplo:

```text
STR 16 → +3
DEX 12 → +1
CON 14 → +2
```

---

# 6. Habilidades

Las habilidades son el principal mecanismo de progresión.

Actualmente el juego dispone de:

### Movimiento

- Correr.

### Sigilo

- Esconderse.

### Criminalidad

- Robar.

### Combate

- Cuerpo a cuerpo.
- Lanzar.
- Tiro con arco.
- Apuñalar.

Estas habilidades deben considerarse parte del mismo sistema general aunque tengan funciones diferentes.

En el futuro podrán incorporarse nuevas categorías:

```text
Oficios
    Minería
    Herrería
    Carpintería
    Construcción
    Agricultura
    Alquimia
    etc.

Magia
    Arcana
    Divina
    Evocación
    Conjuración
    etc.

Supervivencia
    Caza
    Rastreo
    Pesca
    etc.
```

El sistema debe estar diseñado desde el principio para permitir agregar estas habilidades sin modificar la arquitectura fundamental del personaje.

---

# 7. Entrenamiento de habilidades

El jugador obtiene experiencia principalmente mediante **el uso y entrenamiento de habilidades**.

La idea fundamental es:

> El personaje mejora aquello que practica.

Por ejemplo:

```text
Jugador utiliza Cuerpo a cuerpo
        ↓
obtiene experiencia de Cuerpo a cuerpo
        ↓
aumenta su dominio de Cuerpo a cuerpo
```

Lo mismo ocurre con:

```text
Correr
Esconderse
Robar
Lanzar
Tiro con arco
Apuñalar
```

Esto permite que la progresión sea consecuencia de las actividades que realiza el jugador dentro del mundo.

---

# 8. Separación entre experiencia de habilidad y nivel

Es importante diferenciar:

### Experiencia de habilidad

Determina cuánto ha entrenado una habilidad concreta.

### Nivel de personaje

Determina el desarrollo general del personaje.

Por ejemplo:

```text
Jugador nivel 8

Cuerpo a cuerpo 10
Tiro con arco 2
Correr 7
Esconderse 4
Robar 0
```

Otro jugador puede ser:

```text
Jugador nivel 8

Cuerpo a cuerpo 2
Tiro con arco 11
Correr 6
Esconderse 8
Robar 4
```

Ambos tienen el mismo nivel, pero representan personajes completamente diferentes.

---

# 9. El nivel 1–20

El nivel máximo del personaje es:

**20**

El nivel se utiliza como una medida general de progreso y permite mantener una referencia compatible con la estructura tradicional de D&D 3.5e.

Sin embargo, el nivel **no determina una clase**.

La progresión general sería:

```text
Nivel 1
 ↓
Nivel 2
 ↓
Nivel 3
 ↓
...
 ↓
Nivel 20
```

Cada nivel representa un aumento de la capacidad general del personaje.

---

# 10. ¿Cómo se relaciona una habilidad con el nivel?

La habilidad no debe convertirse simplemente en:

```text
Skill 10 = +10 al ataque
```

porque eso produciría una segunda escala de poder demasiado grande y terminaría rompiendo la matemática de 3.5e.

La habilidad debe influir en el resultado de las acciones, pero dentro de los límites establecidos por el sistema.

Conceptualmente:

```text
Resultado de acción =
Atributo
+ entrenamiento
+ equipo
+ modificadores situacionales
```

El sistema debe conservar la lógica de las tiradas de 3.5e:

```text
d20 + modificadores
```

---

# 11. Habilidades de combate

Las habilidades de combate determinan el entrenamiento específico del personaje.

## Cuerpo a cuerpo

Representa el entrenamiento general en combate físico.

Puede influir en:

- Ataques cuerpo a cuerpo.
- Capacidad de utilizar armas cuerpo a cuerpo.
- Técnicas relacionadas.
- Desempeño con armas desconocidas.

Está principalmente relacionado con STR o DEX dependiendo del arma y de las reglas correspondientes.

---

## Tiro con arco

Representa entrenamiento utilizando armas de proyectiles.

Puede afectar:

- Ataque con arco.
- Precisión.
- Uso de determinados tipos de arcos.
- Técnicas avanzadas relacionadas con el arco.

DEX continúa siendo un atributo fundamental.

---

## Lanzar

Representa el entrenamiento utilizando objetos o armas arrojadizas.

Puede afectar:

- Precisión.
- Distancia efectiva.
- Uso de diferentes armas arrojadizas.
- Técnicas relacionadas.

DEX tiene un papel importante.

---

## Apuñalar

Representa entrenamiento especializado en ataques de precisión y combate basado en oportunidades.

Puede interactuar con:

- Sigilo.
- Posicionamiento.
- Ataques por sorpresa.
- Ataques desde determinadas posiciones.
- Armas apropiadas para apuñalar.

No debería funcionar simplemente como una segunda fuente de daño.

Su principal valor está en permitir un **estilo de combate diferente**.

---

# 12. Habilidades no relacionadas directamente con combate

## Correr

Representa entrenamiento físico y movilidad.

Puede influir en:

- Velocidad.
- Resistencia.
- Capacidad de desplazamiento.
- Persecuciones.
- Escape.
- Determinadas acciones físicas.

Debe evitarse que simplemente aumente indefinidamente la velocidad del personaje.

Puede existir una combinación entre:

```text
DEX
CON
Correr
Carga
Equipo
Terreno
```

para determinar el rendimiento de movimiento.

---

## Esconderse

Representa la capacidad de evitar ser detectado.

Puede interactuar con:

```text
DEX
Esconderse
Percepción del enemigo
Iluminación
Terreno
Distancia
Movimiento
```

Esto permite que un personaje especializado en Esconderse tenga una identidad propia sin necesidad de ser un "Rogue".

---

## Robar

Representa interacción física con objetos pertenecientes a otras entidades.

Puede depender de:

```text
DEX
Robar
Estado de alerta del objetivo
Posición
Distancia
Equipo
Circunstancias
```

La habilidad no debe garantizar automáticamente el éxito.

La acción debe resolverse mediante el sistema de tiradas y las condiciones del mundo.

---

# 13. Habilidades como especialización

Las habilidades deben tener un segundo objetivo además de otorgar poder:

> **Crear especialización.**

Un jugador que intenta desarrollar todas las habilidades debería ser menos eficiente que un jugador especializado.

Esto permite que aparezca naturalmente una economía entre jugadores.

Ejemplo:

```text
Jugador A

Tiro con arco: 15
Correr: 10
Esconderse: 8
```

Puede especializarse en cazar y combatir a distancia.

Mientras tanto:

```text
Jugador B

Cuerpo a cuerpo: 15
Correr: 8
```

es un combatiente.

Y posteriormente:

```text
Jugador C

Minería: 18
Herrería: 15
```

podrá convertirse en proveedor de armas y materiales.

---

# 14. Especialización sin clases

El sistema produce "clases emergentes".

Por ejemplo:

```text
Cuerpo a cuerpo + Armadura + Escudo
        ↓
Tanque / guerrero
```

```text
Tiro con arco + Esconderse + Correr
        ↓
Arquero / cazador
```

```text
Apuñalar + Esconderse + Correr
        ↓
Asesino / explorador
```

```text
Minería + Herrería
        ↓
Herrero
```

```text
Alquimia + Herbolaria
        ↓
Alquimista
```

El jugador nunca selecciona estas clases.

El mundo simplemente reconoce el resultado de sus decisiones.

---

# 15. Dotes

Las dotes de D&D 3.5e pueden mantenerse como parte del sistema, pero no necesariamente deben estar asociadas a una clase.

Pueden convertirse en una capa de especialización adicional.

Por ejemplo:

```text
Nivel / requisitos
       ↓
Dote
       ↓
Modifica una capacidad
```

Una dote podría requerir:

```text
Cuerpo a cuerpo 8
STR 15
```

en lugar de:

```text
Fighter level 4
```

Esto permite conservar la filosofía de las dotes de 3.5e sin necesitar clases.

---

# 16. Requisitos

Los requisitos de habilidades permiten controlar qué puede aprender un personaje.

Ejemplo conceptual:

```text
Técnica avanzada de espada

Requisitos:
Cuerpo a cuerpo 8
STR 14
Nivel 5
```

Otra técnica:

```text
Ataque furtivo avanzado

Requisitos:
Apuñalar 8
Esconderse 6
DEX 15
```

Esto crea árboles de especialización sin necesidad de clases.

---

# 17. Nivel vs habilidad

El sistema debe evitar que el nivel sea irrelevante.

El nivel representa el **desarrollo global**.

Las habilidades representan la **especialización**.

Por lo tanto:

```text
NIVEL
=
¿Qué tan desarrollado está el personaje en general?

HABILIDAD
=
¿En qué decidió desarrollarse?
```

Esto permite que un jugador nivel 15 tenga una habilidad muy alta y muchas otras relativamente bajas.

---

# 18. Combate

El combate mantiene como principio la resolución de D&D 3.5e.

Siempre que sea posible, el juego utiliza:

```text
d20
+
modificador
vs
defensa / dificultad
```

El objetivo es evitar crear un sistema de combate completamente nuevo.

Por ejemplo, un ataque debería continuar utilizando conceptos equivalentes a:

```text
Attack Roll
vs
Armor Class
```

y el daño:

```text
Weapon Damage
+
Damage Modifiers
```

La habilidad de combate modifica la competencia del personaje dentro de este sistema.

---

# 19. Criaturas

Las criaturas continúan utilizando estadísticas compatibles con D&D 3.5e.

Esto permite utilizar criaturas existentes como referencia de diseño.

Una criatura puede continuar definiéndose mediante:

```text
STR
DEX
CON
INT
WIS
CHA

HP
AC

Attack
Damage

Saves

Skills

Special Abilities

Movement

Size

Type
```

El sistema de jugadores no obliga a convertir todas las criaturas en personajes sin clase.

Esto permite mantener una separación práctica:

```text
CRIATURAS
Statblocks basados en 3.5e

JUGADORES
Statblocks 3.5e + progresión por habilidades
```

Ambos utilizan las mismas reglas de resolución de acciones.

---

# 20. Ítems

Los objetos utilizan las reglas y conceptos de D&D 3.5e.

Esto incluye:

- Armas.
- Armaduras.
- Escudos.
- Objetos mágicos.
- Consumibles.
- Herramientas.
- Materiales.
- Objetos fabricables.

El equipo debe complementar la especialización del jugador.

Ejemplo:

```text
Jugador especializado en Cuerpo a cuerpo
+
Espada
+
Armadura
+
Escudo
```

vs.

```text
Jugador especializado en Tiro con arco
+
Arco
+
Equipo ligero
```

---

# 21. Economía

La especialización de habilidades tiene una función económica además de mecánica.

Los jugadores no deberían ser capaces de maximizar fácilmente todas las habilidades.

Esto genera especialización productiva.

Por ejemplo:

```text
MINERO
    ↓
produce materiales

HERRERO
    ↓
convierte materiales en armas

COMBATIENTE
    ↓
utiliza las armas

COMERCIANTE
    ↓
mueve los recursos entre jugadores
```

La progresión del personaje se convierte así en parte de la economía del mundo.

---

# 22. Entrenamiento

El sistema debe recompensar el uso real de una habilidad.

No debería ser óptimo entrenar una habilidad simplemente repitiendo una acción trivial miles de veces.

La experiencia obtenida debe considerar factores como:

```text
Dificultad
Riesgo
Resultado
Nivel de la habilidad
Contexto
```

Una acción demasiado fácil para el personaje debería producir poca o ninguna experiencia.

Esto evita exploits de entrenamiento.

---

# 23. Progresión basada en práctica

Ejemplo conceptual:

```text
Jugador utiliza Tiro con arco
        ↓
realiza una acción significativa
        ↓
obtiene XP de Tiro con arco
        ↓
alcanza determinado umbral
        ↓
aumenta su dominio
```

El jugador aprende mediante la actividad que realiza.

No existe una pantalla en la que simplemente seleccione:

> "Quiero poner 5 puntos en Tiro con arco."

La progresión nace del comportamiento del jugador.

---

# 24. Nivel del personaje

El nivel general puede calcularse a partir del desarrollo acumulado del personaje.

Conceptualmente:

```text
Experiencia total de desarrollo
        ↓
Nivel 1–20
```

La experiencia puede provenir de las diferentes actividades del jugador.

Por ejemplo:

```text
Combate
  → experiencia de combate

Exploración
  → experiencia de exploración

Entrenamiento
  → experiencia de habilidad

Crafting
  → experiencia de oficio
```

El sistema puede posteriormente definir exactamente cómo se convierte ese progreso en nivel.

---

# 25. Problema importante: evitar el "grind"

El sistema debe diferenciar:

```text
usar una habilidad
```

de:

```text
entrenar artificialmente una habilidad.
```

Por ejemplo, un jugador no debería poder:

```text
Correr
10 metros
↓
parar
↓
correr
10 metros
↓
repetir infinitamente
```

y convertirse rápidamente en un maestro.

La experiencia debe estar relacionada con **actividad significativa**.

---

# 26. Cap de nivel 20

El nivel máximo del personaje es:

**20**

Al alcanzar nivel 20:

- El personaje deja de aumentar su nivel general.
- Puede continuar desarrollando habilidades, si el diseño lo permite.
- Las habilidades pueden alcanzar sus propios límites.
- El progreso posterior puede utilizarse para especialización horizontal.

Esto permite diferenciar:

```text
PROGRESIÓN VERTICAL
Nivel 1 → 20

PROGRESIÓN HORIZONTAL
Nuevas habilidades
Nuevos oficios
Nuevas técnicas
Nuevas capacidades
Nuevas recetas
Nuevos estilos
```

El nivel 20 no tiene por qué significar que el personaje terminó de evolucionar.

---

# 27. Progresión horizontal después de nivel 20

Una vez alcanzado el nivel máximo, el jugador puede continuar desarrollando su identidad mediante:

- Nuevos oficios.
- Nuevas habilidades.
- Nuevas técnicas.
- Nuevas recetas.
- Nuevas especializaciones.
- Construcción.
- Economía.
- Equipamiento.
- Conocimiento del mundo.

Esto permite que el mundo continúe teniendo objetivos para jugadores veteranos sin elevar indefinidamente las estadísticas de combate.

---

# 28. Magia futura

El sistema de magia debe integrarse como otra familia de habilidades.

No se debería crear un sistema completamente independiente.

Por ejemplo, en el futuro podrían existir:

```text
Magia
 ├── Arcana
 ├── Divina
 ├── Evocación
 ├── Conjuración
 ├── Ilusión
 ├── Necromancia
 └── etc.
```

El jugador podría desarrollar magia sin tener que convertirse en "Wizard".

Un personaje podría ser:

```text
Cuerpo a cuerpo 10
Apuñalar 6
Magia 5
```

y convertirse en un combatiente con capacidades mágicas.

Otro podría ser:

```text
Magia 15
Cuerpo a cuerpo 2
```

y convertirse en un especialista mágico.

Esto permite implementar posteriormente conceptos similares a las clases de 3.5e sin tener que introducir las clases como requisito.

---

# 29. Oficios futuros

Los oficios utilizarán exactamente el mismo principio.

Ejemplo:

```text
Minería
   ↓
experiencia
   ↓
aumento de habilidad
   ↓
nuevas capacidades

Herrería
   ↓
experiencia
   ↓
aumento de habilidad
   ↓
nuevas recetas

Construcción
   ↓
experiencia
   ↓
nuevos edificios
```

De esta manera, un oficio es simplemente otra forma de progresión.

---

# 30. Filosofía final del sistema

El sistema puede resumirse de la siguiente manera:

```text
D&D 3.5e
    │
    ├── atributos
    ├── combate
    ├── criaturas
    ├── objetos
    ├── armas
    ├── armaduras
    ├── habilidades
    ├── dotes
    └── dados
          │
          ▼
     SISTEMA BASE
          │
          ▼
   PROGRESIÓN PROPIA
          │
          ├── entrenamiento
          ├── habilidades
          ├── especialización
          ├── oficios
          └── magia
          │
          ▼
     PERSONAJE SIN CLASE
          │
          ▼
   ESPECIALIZACIÓN EMERGENTE
```

El objetivo no es crear una versión de D&D en la que simplemente se hayan eliminado las clases.

El objetivo es crear un sistema en el que:

> **Las reglas de D&D 3.5e definan cómo funciona el mundo, mientras que el entrenamiento del jugador define quién es el personaje.**

---

# 31. Ejemplo de personaje final

Un personaje podría terminar siendo:

```text
Nombre: Player A
Nivel: 12

STR 16
DEX 14
CON 15
INT 10
WIS 12
CHA 9

Cuerpo a cuerpo: 12
Apuñalar: 9
Correr: 8
Esconderse: 5
Tiro con arco: 1
Lanzar: 0

Equipo:
Espada larga
Armadura media
Escudo

Dotes:
[determinadas por sus requisitos]

Estilo:
Combatiente cuerpo a cuerpo especializado
```

Pero el juego nunca necesitó decir:

```text
Clase: Fighter
```

Otro personaje del mismo nivel podría ser:

```text
Nivel: 12

STR 10
DEX 17
CON 12
INT 13
WIS 14
CHA 8

Cuerpo a cuerpo: 4
Apuñalar: 12
Correr: 10
Esconderse: 13
Tiro con arco: 7
Lanzar: 2

Equipo:
Arma ligera
Armadura ligera

Estilo:
Explorador / asesino
```

Ambos son personajes de nivel 12.

Ambos utilizan las mismas reglas de combate.

Pero son personajes completamente diferentes.

---

# 32. Principio de diseño central

La regla que debe guiar las futuras incorporaciones al sistema es:

> **No agregar una clase para resolver una nueva especialización. Agregar una habilidad, capacidad, dote, oficio o mecánica que permita al jugador construirla.**

Así, si posteriormente se quiere agregar:

```text
Alquimista
```

no se crea la clase Alchemist.

Se crean:

```text
Herbalismo
Alquimia
Crafting de pociones
```

Si se quiere agregar:

```text
Mago de fuego
```

no se crea la clase Fire Wizard.

Se crean:

```text
Magia
Evocación
Fuego
```

Si se quiere agregar:

```text
Guerrero defensivo
```

no se crea una clase Tank.

Se utilizan:

```text
Cuerpo a cuerpo
Escudo
Armadura
Dotes defensivas
Equipo
```

De esta forma, el sistema puede crecer indefinidamente sin que cada nueva profesión, estilo de combate o escuela de magia obligue a modificar la estructura fundamental del personaje.


# 33. Entity System

El juego utiliza un **Entity System unificado** para representar todas las entidades capaces de interactuar con el mundo.

El objetivo es evitar crear un sistema completamente diferente para:

- Jugadores.
- Criaturas.
- NPCs.
- Objetos interactivos.
- Posibles entidades futuras.

La entidad posee un conjunto común de características y componentes, mientras que cada tipo de entidad agrega los componentes necesarios para su función.

El principio fundamental es:

> **Una criatura y un jugador deben utilizar las mismas reglas fundamentales cuando participan de una acción. Lo que cambia es cómo obtienen y desarrollan sus capacidades.**

---

# 34. Estructura conceptual del Entity System

```text
                         ENTITY
                           │
             ┌─────────────┴─────────────┐
             │                           │
       COMMON COMPONENTS            ENTITY TYPE
             │                           │
      ┌──────┼──────┐             ┌──────┴──────┐
      │      │      │             │             │
   Stats   Combat  Skills       PLAYER       CREATURE
      │      │      │             │             │
      │      │      │             │             │
      └──────┴──────┘             │             │
             │                    │             │
             ▼                    ▼             ▼
        ENTITY STATE         Training       Monster
                              Progression    Stats
                                  │             │
                                  │             │
                                  └──────┬──────┘
                                         │
                                         ▼
                                   WORLD SYSTEM
```

La entidad es el elemento fundamental.

No existe una jerarquía donde:

```text
Player
 └── Fighter
      └── Warrior
```

ni:

```text
Player
 └── Rogue
```

Las capacidades del personaje son una **composición de componentes y habilidades**.

---

# 35. Eliminar el concepto de clase

El sistema no utiliza el concepto tradicional de clase como elemento estructural del personaje.

No existe:

```text
Player
 ├── Fighter
 ├── Rogue
 ├── Wizard
 ├── Ranger
 └── etc.
```

En su lugar:

```text
                         PLAYER
                            │
                 ┌──────────┼──────────┐
                 │          │          │
              ATTRIBUTES  SKILLS     EQUIPMENT
                 │          │          │
                 │          │          │
                 │     ┌────┼────┐     │
                 │     │    │    │     │
                 │   Combat Utility Craft
                 │     │    │    │     │
                 └─────┴────┴────┴─────┘
                            │
                            ▼
                       CAPABILITIES
```

El jugador construye su personaje mediante la combinación de sus componentes.

La "clase" del personaje es, en la práctica, el resultado emergente de sus elecciones.

---

# 36. Composición en lugar de herencia

El diseño utiliza principalmente el concepto:

> **Composition over Class Inheritance**

En lugar de decir:

```text
Player → Fighter
```

se dice:

```text
Player
 ├── Stats
 ├── Combat
 ├── Skills
 ├── Equipment
 ├── Movement
 ├── Inventory
 └── Progression
```

Y cada componente aporta una capacidad.

Por ejemplo:

```text
Player
 ├── STR 16
 ├── DEX 14
 ├── CON 15
 ├── Melee 12
 ├── Sneak 5
 ├── Run 8
 ├── Sword
 ├── Shield
 └── Heavy Armor
```

El resultado funcional es un guerrero, pero el sistema **no necesita conocer una clase llamada Fighter**.

---

# 37. Componentes comunes

Todas las entidades que puedan participar del sistema de combate pueden compartir determinados componentes.

### Stats

```text
STR
DEX
CON
INT
WIS
CHA
```

### Combat

```text
HP
AC
Attack
Damage
Fortitude
Reflex
Will
Initiative
etc.
```

### Skills

```text
Melee
Archery
Throwing
Stabbing
Running
Hiding
Stealing
etc.
```

### Equipment

```text
Weapon
Armor
Shield
Accessories
etc.
```

### Position

```text
World Position
Direction
Movement State
etc.
```

Esto permite que las reglas de combate funcionen independientemente de si la entidad es un jugador o una criatura.

---

# 38. Player Entity

Un jugador posee los componentes comunes y además componentes relacionados con la progresión.

```text
PLAYER
 │
 ├── Stats
 ├── Combat
 ├── Skills
 ├── Equipment
 ├── Inventory
 ├── Progression
 ├── Experience
 └── Knowledge
```

El componente `Progression` contiene la información necesaria para desarrollar el personaje.

Por ejemplo:

```text
Level: 8

Skill XP:
    Melee: 12400
    Archery: 350
    Running: 6800
    Hiding: 2100
    Stealing: 0
    Throwing: 500
    Stabbing: 4200
```

---

# 39. Creature Entity

Una criatura utiliza muchos de los mismos componentes.

```text
CREATURE
 │
 ├── Stats
 ├── Combat
 ├── Skills
 ├── Abilities
 ├── Equipment
 └── AI
```

La diferencia fundamental es que una criatura normalmente no necesita el sistema completo de progresión del jugador.

Por ejemplo:

```text
Goblin
 │
 ├── STR
 ├── DEX
 ├── CON
 ├── HP
 ├── AC
 ├── Attack
 ├── Skills
 ├── Abilities
 └── AI
```

Sus estadísticas pueden ser definidas directamente utilizando el formato de criaturas de D&D 3.5e.

---

# 40. El mismo sistema de combate para jugadores y criaturas

Una de las ventajas principales de este diseño es que el sistema de combate no necesita saber si está enfrentando a un jugador o a una criatura.

Por ejemplo:

```text
Attacker
    │
    ▼
Attack Component
    │
    ▼
Attack Roll
    │
    ▼
Target
    │
    ▼
AC Component
    │
    ▼
Hit / Miss
    │
    ▼
Damage Component
    │
    ▼
HP
```

El atacante puede ser:

```text
Player
```

o:

```text
Goblin
```

o:

```text
Ogre
```

o cualquier futura criatura.

El sistema de resolución es el mismo.

---

# 41. Jugadores y criaturas como diferentes fuentes de datos

El Entity System separa:

### Cómo funciona una capacidad

de:

### Cómo se obtiene esa capacidad.

Por ejemplo, dos entidades pueden tener un ataque cuerpo a cuerpo.

```text
Player
    ↓
Melee Skill
    ↓
Attack

Ogre
    ↓
Monster Attack
    ↓
Attack
```

Ambos terminan produciendo:

```text
Attack Roll
```

contra:

```text
Armor Class
```

La diferencia está en cómo fue definido el atacante.

Esto permite utilizar directamente estadísticas de monstruos de D&D 3.5e sin tener que convertirlos al sistema de progresión de jugadores.

---

# 42. Entity System y D&D 3.5e

El Entity System funciona como una capa que adapta las reglas de D&D 3.5e al mundo del juego.

```text
                 D&D 3.5e RULES
                       │
                       ▼
                COMBAT SYSTEM
                       │
                       ▼
                  ENTITY SYSTEM
                       │
            ┌──────────┴──────────┐
            │                     │
         PLAYER                CREATURE
            │                     │
            ▼                     ▼
      Skill Training         Monster Statblock
            │                     │
            ▼                     ▼
       Player Build          Creature Build
```

D&D 3.5e define el **lenguaje mecánico**.

El Entity System define **cómo se organizan las entidades del juego**.

La progresión por entrenamiento define **cómo se desarrolla un jugador**.

---

# 43. El jugador como "statblock vivo"

Conceptualmente, el jugador puede considerarse un **statblock dinámico**.

Una criatura puede tener:

```text
Ogre

STR 19
DEX 8
CON 15

HP 30
AC 16

Attack +8
Damage 2d8+4
```

Mientras que el jugador posee:

```text
Player

STR 16
DEX 14
CON 15

HP ...
AC ...

Melee 12
Running 8
Stabbing 4

Equipment:
Longsword
Shield
Armor
```

El statblock del jugador no está definido una sola vez.

Se modifica a medida que:

- entrena,
- cambia de equipo,
- obtiene dotes,
- aprende nuevas habilidades,
- aumenta atributos,
- desarrolla nuevas capacidades.

---

# 44. Diagrama general del sistema de personajes

```text
                         PLAYER ENTITY
                              │
                              ▼
                     ┌─────────────────┐
                     │     LEVEL       │
                     │      1–20       │
                     └────────┬────────┘
                              │
                              ▼
                     ┌─────────────────┐
                     │    ATTRIBUTES    │
                     │ STR DEX CON      │
                     │ INT WIS CHA      │
                     └────────┬────────┘
                              │
                              ▼
                     ┌─────────────────┐
                     │     SKILLS       │
                     ├─────────────────┤
                     │ Melee            │
                     │ Archery          │
                     │ Throwing         │
                     │ Stabbing         │
                     │ Running          │
                     │ Hiding           │
                     │ Stealing         │
                     │ + future skills  │
                     └────────┬────────┘
                              │
                              ▼
                     ┌─────────────────┐
                     │     FEATS        │
                     │   ABILITIES      │
                     └────────┬────────┘
                              │
                              ▼
                     ┌─────────────────┐
                     │    EQUIPMENT     │
                     │ Weapon / Armor   │
                     │ Shield / Items   │
                     └────────┬────────┘
                              │
                              ▼
                     ┌─────────────────┐
                     │    STATBLOCK     │
                     │  3.5e-compatible │
                     └────────┬────────┘
                              │
                              ▼
                     ┌─────────────────┐
                     │  COMBAT SYSTEM   │
                     │      d20         │
                     └─────────────────┘
```

---

# 45. Diagrama de progresión sin clases

La progresión completa puede representarse de esta manera:

```text
                         EXPERIENCE
                              │
                              ▼
                     ┌────────────────┐
                     │   TRAINING      │
                     │   / ACTIVITY    │
                     └───────┬────────┘
                             │
                             ▼
                        SKILL XP
                             │
                             ▼
                         SKILL LEVEL
                             │
                             ▼
                       CAPABILITIES
                             │
                             ▼
                         CHARACTER
                             │
                  ┌──────────┼──────────┐
                  │          │          │
                  ▼          ▼          ▼
               Combat      Craft      Magic
                  │          │          │
                  └──────────┼──────────┘
                             │
                             ▼
                    EMERGENT BUILD
                             │
                             ▼
                    "CLASS" RESULT
                 (not an actual class)
```

La última línea es conceptual.

El juego no almacena:

```text
class = fighter
```

sino algo parecido a:

```text
melee = 15
armor = 12
shield = 10
running = 6
```

y de esa combinación emerge un personaje que un jugador podría describir como "fighter".

---

# 46. Ejemplo de composición

Un personaje puede comenzar:

```text
Nivel 1

STR 14
DEX 12
CON 13
INT 10
WIS 10
CHA 10

Melee 1
Running 1
Hiding 0
Archery 0
Throwing 0
Stabbing 0
```

Después de jugar principalmente combatiendo con espada:

```text
Nivel 8

STR 16
DEX 12
CON 15

Melee 9
Running 5
Hiding 1
Archery 0
Throwing 0
Stabbing 2
```

El personaje ahora funciona como combatiente cuerpo a cuerpo.

Pero el sistema nunca tuvo que cambiar su clase.

---

# 47. Cambio de especialización

El mismo personaje puede posteriormente comenzar a entrenar otra disciplina.

Por ejemplo:

```text
Melee 9
Stabbing 2
Hiding 1
```

puede evolucionar hacia:

```text
Melee 9
Stabbing 8
Hiding 7
Running 6
```

El personaje comienza a comportarse como un asesino o explorador.

No hubo:

```text
Class Change
```

ni:

```text
Multiclass
```

Simplemente cambió el conjunto de capacidades del personaje.

---

# 48. Ventaja para futuras expansiones

El sistema permite agregar nuevas capacidades sin modificar el núcleo.

Por ejemplo:

```text
         CURRENT
             │
      ┌──────┼──────┐
      │      │      │
    Melee  Archery  Running
    Stab   Throw    Hiding
                   Stealing
```

Posteriormente:

```text
         FUTURE
             │
      ┌──────┼────────────┐
      │      │            │
   Combat  Crafting      Magic
              │            │
          Mining         Fire
          Smithing       Ice
          Building       Necromancy
          Alchemy        etc.
```

Todas estas habilidades utilizan el mismo mecanismo fundamental:

```text
Activity
   ↓
Experience
   ↓
Skill Development
   ↓
Capabilities
```

---

# 49. Principio arquitectónico

El diseño completo puede resumirse en una regla:

> **Las entidades no son clases. Las entidades son conjuntos de capacidades.**

Un jugador no es:

```text
Fighter
```

Es:

```text
Entity
+
Stats
+
Skills
+
Abilities
+
Equipment
+
Progression
```

Una criatura no es:

```text
MonsterClass
```

Es:

```text
Entity
+
Stats
+
Abilities
+
AI
+
Equipment
```

El combate no necesita conocer la diferencia.

---

# 50. Resultado esperado

Este diseño permite mantener simultáneamente tres objetivos:

### Compatibilidad con D&D 3.5e

Las reglas fundamentales de combate, criaturas, atributos, objetos y habilidades mantienen el lenguaje de 3.5e.

### Libertad del jugador

El jugador no está obligado a seleccionar una clase.

### Sistema extensible

Nuevas habilidades, oficios, estilos de combate y magia pueden incorporarse como nuevos componentes/capacidades sin rediseñar el sistema de personajes.

La arquitectura final queda conceptualmente así:

```text
                         WORLD
                           │
                           ▼
                        ENTITY
                           │
          ┌────────────────┼────────────────┐
          │                │                │
       PLAYER           CREATURE          NPC
          │                │                │
          ▼                ▼                ▼
      Progression       Statblock          AI
          │
          ▼
       Training
          │
          ▼
       Skills
          │
          ▼
      Capabilities
          │
          ▼
    Emergent Character
          │
          ▼
    3.5e-Compatible
      Statblock
          │
          ▼
     COMBAT SYSTEM
```

El concepto de **clase desaparece del núcleo del juego**. Puede existir solamente como una descripción informal de la build de un jugador.

### Progresión de Atributos

Los atributos del personaje son definidos por el jugador y no aumentan automáticamente mediante el uso o entrenamiento de habilidades. Al alcanzar los niveles 4, 8, 12, 16 y 20, el jugador obtiene **1 punto de atributo adicional**, que debe distribuir manualmente entre sus seis atributos: Fuerza (STR), Destreza (DEX), Constitución (CON), Inteligencia (INT), Sabiduría (WIS) y Carisma (CHA). De esta forma, la progresión de atributos es limitada y controlada por el jugador, permitiendo especializar el personaje según su estilo de juego sin que el entrenamiento repetitivo de una actividad pueda utilizarse para aumentar indefinidamente sus capacidades base.