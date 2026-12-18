---
title: Lotes de proveedor y stock visible tras reserva - Plan
type: feat
date: 2026-12-17
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Lotes de proveedor y stock visible tras reserva - Plan

Este plan vive en `backend-LasGambusinas`. Cocina (`appcocina`) y mozos (`Las-Gambusinas`) consumen el número que ya devuelve la API. No se modifican si siguen pintando ese número.

## Goal Capsule

- **Objective:** El operador registra un ingreso o una descarga de muchos insumos de la Tabla 2 como un solo lote, puede registrar otro lote del mismo proveedor después, y puede deshacer ese lote. Cocina y mozos muestran el stock de la Tabla 1 menos la cantidad reservada en Bloqueo, y la hoja de inventario sigue mostrando el Queda del libro.
- **Means:** Filas de ingreso o salida de la Tabla 2 que comparten un id de lote, y la reserva restada en la proyección que cocina y mozos ya vuelven a pedir (KTD1, KTD4).
- **Authority:** El requisito gana en comportamiento. La decisión técnica gana en el mecanismo, dentro de lo que el requisito permite.
- **Execution:** Código. Las pruebas del número visible y del guardado del lote se escriben antes de la implementación de esa unidad.
- **Stop:** Parar si hay que cambiar la fórmula de Queda del libro, si un lote de la Tabla 2 emite `inventario:stock-actualizado`, o si cocina o mozos calculan el número en el cliente en lugar de pintar el campo de la API.
- **Ships:** Quien implemente. U1 y U2 pueden publicarse aunque el modal de lotes todavía no exista.

---

## Product Contract

### Summary

La Tabla 2 gana lotes de proveedor: el operador elige el proveedor, carga cantidades y guarda un ingreso o una descarga de una vez. Un segundo guardado del mismo proveedor suma otro lote. Cada lote se revierte entero.

En un frente distinto, la reserva numérica de Bloqueo se resta del número que cocina y mozos ya reciben en tiempo real. Quince de Pecho a la Leña con diez reservados en la parte que esas pantallas muestran se ven como cinco. La hoja sigue en quince.

### Problem Frame

Hoy un ingreso de la Tabla 2 es una fila por insumo. No hay un proveedor ni un guardado que ate varias filas para poder deshacerlas juntas. En la semilla, Alacena es parte del nombre de dos salsas, no un proveedor.

El modal de Bloqueo dice que el mozo ve el stock menos lo reservado. La reserva solo baja el tope de transformación de la hoja. Cocina y mozos siguen mostrando el Queda del libro, y guardar el bloqueo no avisa por el canal de stock.

### Key Decisions

- **Un segundo guardado suma.** Otro ingreso del mismo proveedor es un lote nuevo y aumenta el Queda. Governs R2.
- **La descarga grupal es una salida de la Tabla 2.** No vende platos y no usa la Descarga especial. Si una línea pasa el Queda de hoy, el lote entero no se escribe. La celda suelta sigue como está. Governs R3.
- **Revertir deshace el lote completo, también en un día operativo posterior.** Se rechaza cuando un conteo ya cerró alguno de sus insumos. Governs R4, R5.
- **Cocina y mozos ven la parte menos su reserva.** La hoja sigue en el Queda del libro. El interruptor de bloqueo total no es una cantidad. Governs R9, R10.
- **Una copia vieja de Bloqueo no pisa la vigente.** Governs R11.
- **El modal de lote copia la disposición del modal de Bloqueo.** Lista a la izquierda, resumen a la derecha. Governs R12.

### Requirements

**Lotes de proveedor**

- R1. Elegir un proveedor abre los insumos de la Tabla 2 asignados a ese proveedor. Un insumo puede estar en más de un proveedor.
- R2. Cada guardado con cantidades mayores a cero crea un lote de ingreso nuevo que suma al Queda, y el formulario queda en blanco.
- R3. Una descarga grupal es un lote de salidas de la Tabla 2. Si una línea supera el Queda de hoy de ese insumo, no se escribe nada. La descarga de una sola celda no adopta ese tope.
- R4. Revertir un lote borra todas sus líneas o no borra ninguna. Se rechaza si algún insumo del lote tiene un conteo en el día operativo del lote o después.
- R5. Un lote no se guarda si uno de sus insumos ya tiene un conteo en el día de hoy.
- R6. Anular una fila suelta no borra una fila que pertenece a un lote. Las filas antiguas sin lote siguen anulándose solo dentro del día operativo actual.
- R7. Un lote de la Tabla 2 no mueve la Tabla 1, la Descarga especial ni las recetas. El kardex de la Tabla 2 suma esos ingresos y resta esas salidas.
- R8. Quitar un insumo de la Tabla 2 lo saca de las listas de proveedor y conserva los movimientos. Un lote que nombra un insumo ausente no se escribe.

**Stock visible**

- R9. Cocina y mozos muestran cada parte menos la reserva de esa misma parte, con piso cero. La hoja de inventario sigue mostrando el Queda del libro. Diez reservados en el cocido de Pecho a la Leña, cuando esa parte tiene quince, se ven como cinco en las pantallas que muestran el cocido. Una reserva solo de crudo deja esa parte cocida igual.
- R10. Cumplida la hora de fin del bloqueo, cocina y mozos vuelven al número completo sin otro movimiento de stock. El interruptor de bloqueo total no cambia ese número.
- R11. Un Bloqueo guardado desde una copia vieja se rechaza y el modal recarga el documento vigente. La copia vigente se guarda, y cocina y mozos reciben el aviso de stock que ya usan.

**Pantalla**

- R12. El modal de ingreso y descarga usa la disposición del modal de Bloqueo: lista de productos a la izquierda y resumen del lote a la derecha, con un solo guardado.

### Actors

- A1. Operador de inventario. Crea proveedores, guarda lotes, revierte lotes y aplica Bloqueo.
- A2. Cocina. Lee el número de stock que devuelve su consulta.
- A3. Mozos. Lee el número de stock que devuelve su consulta.

### Key Flows

- F1. Ingreso de un lote
  - **Trigger:** A1 abre el modal de lote y elige un proveedor.
  - **Actors:** A1
  - **Steps:** Ve la lista de R1, escribe cantidades, guarda un ingreso. El Queda suma y el formulario queda en blanco. Un segundo guardado crea otro lote.
  - **Covered by:** R1, R2, R5, R7, R12
- F2. Revertir un lote
  - **Trigger:** A1 elige un lote de la lista de ese proveedor y pide revertir.
  - **Actors:** A1
  - **Steps:** Si ningún insumo tiene un conteo que lo impida, desaparecen todas las líneas y el Queda vuelve. Si el conteo lo impide, el lote sigue igual.
  - **Covered by:** R4, R6
- F3. Reserva visible
  - **Trigger:** A1 escribe una reserva por parte en Bloqueo y aplica.
  - **Actors:** A1, A2, A3
  - **Steps:** La hoja mantiene su Queda. Cocina y mozos muestran la parte menos esa reserva. Al cumplirse la hora de fin, vuelven al número completo.
  - **Covered by:** R9, R10, R11

### Acceptance Examples

- AE1. Dos ingresos del mismo proveedor, 10 y luego 4 del mismo insumo, dejan el Queda 14 arriba de como estaba y dos lotes distintos. Revertir el segundo deja el aumento en 10.
  - **Covers:** R2, R4
- AE2. Pecho a la Leña tiene 15 en cocido. Reservar 10 en cocido hace que cocina y mozos muestren 5 en esa parte, y la hoja sigue en 15. Reservar 10 solo en crudo no cambia la parte cocida que esas pantallas muestran.
  - **Covers:** R9
- AE3. Una descarga grupal de 30 cuando el Queda de hoy es 12 no escribe ninguna línea.
  - **Covers:** R3
- AE4. Un lote cuyo insumo ya tiene conteo hoy no se escribe. Un lote ya guardado no se revierte si después aparece un conteo de uno de sus insumos.
  - **Covers:** R4, R5
- AE5. Una reserva con hora de fin ya cumplida deja de restar en cocina y mozos sin que nadie registre otro movimiento.
  - **Covers:** R10

### Scope Boundaries

- La Tabla 1, sus transformaciones y la Descarga especial siguen con su comportamiento actual.
- Río Lindo queda fuera.
- Costos, facturas, órdenes de compra y el adaptador fiscal quedan fuera.
- Los insumos de la Tabla 2 no entran al panel de cocina ni al de mozos.
- El mozo puede seguir comandando un plato cuando el número visible llegó a cero. El interruptor de bloqueo del plato sigue siendo lo que lo saca de la carta.

#### Deferred to Follow-Up Work

- Impedir la comanda cuando el número visible es cero.
- Avisar a la otra pantalla de inventario cuando alguien guarda un lote de la Tabla 2. Hoy la otra pantalla tampoco se entera de un movimiento suelto.
- Un candado que impida dos descargas simultáneas del mismo insumo. Dos celdas sueltas ya pueden pasar el mismo Queda.
- Copiar este comportamiento a Río Lindo.

### Sources

- `src/utils/inventarioTabla2.js` suma ingreso y salida. Un conteo reemplaza la apertura del día siguiente.
- `src/repository/inventarioTabla2.repository.js` inserta una fila por llamada y anula una fila solo dentro del día operativo actual.
- `src/database/models/inventarioTabla2Movimiento.model.js` no tiene lote ni proveedor.
- `src/utils/inventarioTabla2Semilla.js` nombra Mayonesa Alacena y Ketchup Alacena como insumos.
- `src/repository/inventario.repository.js` reemplaza el documento de bloqueo de una vez y no avisa stock. El lote de Tabla 1 solo se conserva en un egreso cuyo motivo empieza por venta manual.
- `public/inventario.html` guarda el mapa de id de fila (`pollo_lena` hacia `pollo-lena`, `pollo_fresco` hacia `pollo-origen`) y el texto del modal que promete el stock menos lo reservado.
- `src/utils/inventarioStockOperativo.js` arma el número de mozos con la parte cocida cuando existe.
- `src/utils/inventarioStockAviso.js` emite `inventario:stock-actualizado` y `src/repository/inventarioStock.repository.js` cachea la proyección hasta que cambia la revisión.
- `src/utils/inventarioCascadaVenta.js` marca `pollo-lena` y `pierna-lena` con parte cocida.
- Cliente cocina: `src/components/inventario/useStockOperativo.js` y `StockInventarioFranja.jsx` pintan `texto`.
- Cliente mozos: `hooks/useStockBuscador.js` prefiere `textoMozo`.

No hubo búsqueda externa. Los patrones locales de movimientos, lote de venta manual y aviso de stock alcanzan para construir esto.

---

## Planning Contract

### Key Technical Decisions

- KTD1. **El lote son filas nuevas de ingreso o de salida que comparten un id.** Cada fila vive en `inventario_t2_movimientos` con la clase que ya suma el kardex. Guardar el lote como el documento único de Bloqueo borraría el ingreso anterior al guardar el siguiente. Un conteo tampoco sirve: el conteo reemplaza la apertura del día siguiente. El id de la Tabla 1 no se reutiliza, porque el servidor lo descarta salvo en la venta manual. Governs R2, R7.
- KTD2. **El catálogo de proveedores es un mapa propio.** Cada proveedor guarda claves de la Tabla 2. Al escribir el lote, cada fila copia el nombre del proveedor en ese momento. Borrar el proveedor no borra lotes ya guardados. Governs R1, R8.
- KTD3. **El lote se valida entero y se inserta con una sola fecha.** Si la escritura falla, se borran las filas de ese id. Las condiciones de R3, R4 y R5 se comprueban antes de insertar y, si fallan, no queda ninguna fila. Una fila repetida del mismo insumo, un lote vacío, un insumo ausente o una mezcla de ingreso y salida tampoco dejan filas. Governs R2, R3, R4, R5, R6.
- KTD4. **La resta ocurre en la proyección, por parte, antes de armar el número de mozos y el de cocina.** La clave sale del mapa de id de fila que ya usa la hoja. El mapa estático de la hoja gana. Solo si el id no está ahí, los guiones bajos pasan a guiones. Así `pollo_fresco` sigue en `pollo-origen`, y un insumo agregado después, cuyo id no está en ese mapa, también resta. Si dos líneas caen en la misma clave y la misma parte, cuenta la mayor, no la suma. El libro no se toca y la cocina no resta una segunda vez. Una reserva que no es un número finito cuenta como cero. Governs R9.
- KTD5. **Guardar Bloqueo avisa stock, y el reloj del día avisa una vez cuando se cumple la hora de fin.** Cocina y mozos siguen escuchando `inventario:stock-actualizado` y vuelven a pedir el stock. Un lote de la Tabla 2 no emite ese evento. Quien guardó el lote recarga el kardex de la Tabla 2, igual que un movimiento suelto. Governs R7, R9, R10.
- KTD6. **El documento de Bloqueo lleva una revisión numérica.** El modal envía la revisión que cargó. Si no coincide, la respuesta trae el documento vigente y no avisa stock. La primera escritura sobre un documento que todavía no tiene revisión sí se acepta. Governs R11.

### High-Level Technical Design

El operador guarda un lote. El servidor valida, inserta todas las filas con el mismo id y la misma fecha, o no inserta ninguna. La hoja recarga su kardex.

```mermaid
sequenceDiagram
  participant Operador
  participant Modal
  participant Lotes
  participant Kardex
  Operador->>Modal: Proveedor y cantidades
  Modal->>Lotes: Un ingreso o una salida
  Lotes->>Lotes: Catalogo, conteo de hoy y tope de descarga
  alt Aceptado
    Lotes->>Kardex: Todas las filas con un id
    Lotes-->>Modal: Lote nuevo
    Modal->>Kardex: Recarga la hoja y limpia cantidades
  else Rechazado
    Lotes-->>Modal: Nada escrito
    Modal->>Operador: Conserva las cantidades y muestra el motivo
  end
```

La reserva viaja por el id de la fila hasta la parte que cada pantalla ya muestra. El Queda del libro llega a la hoja sin esa resta.

```mermaid
flowchart LR
  Reserva[Reserva por parte] --> Mapa[Mapa de id de fila]
  Mapa --> Proyeccion[Proyeccion por parte]
  Libro[Queda del libro] --> Proyeccion
  Libro --> Hoja[Hoja de inventario]
  Proyeccion --> Cocina[Numero de cocina]
  Proyeccion --> Mozos[Numero de mozos]
```

### Sequencing

U1 y U2 son el frente de stock visible y no dependen de los lotes. U3 precede a U4. U5 depende de U3 y U4, y toca `public/inventario.html` después de U2.

### Risks

- El mapa de ids vive hoy solo en la hoja. Si el servidor inventa otro mapa, `pollo_fresco` restaría un producto que no es `pollo-origen`. U1 deja el mapa en un módulo del servidor y cubre ese par en una prueba.
- En un Mongo sin replica set, insertar varias filas no es atómico. KTD3 compensa borrando el id del lote si la escritura falla.
- Dos descargas grupales leídas al mismo tiempo pueden pasar el mismo Queda. Es el mismo hueco que dos celdas sueltas. Queda diferido.
- La proyección de stock se cachea por revisión. Sin el aviso de KTD5, cocina y mozos seguirían viendo el número anterior después de aplicar o de cumplirse la hora.
- Un conteo posterior al lote sigue cambiando la apertura del día siguiente y bloquea la reversión. R5 solo impide guardar cuando el conteo ya existe.

### Alternatives

- Un documento de lote aparte del kardex obligaría a sumar esa colección dentro del cálculo que ya recorre las filas de movimientos. Las filas con id compartido entran en la suma que ya existe.
- Restar la reserva dentro del libro haría que la hoja también bajara. R9 pide que la hoja siga en el Queda del libro.

---

## Implementation Units

### U1. Restar la reserva en la proyeccion

- **Goal:** Cocina y mozos reciben cada parte menos su reserva, y el Queda del libro no cambia.
- **Requirements:** R9
- **Dependencies:** Ninguna
- **Files:**
  - `src/utils/inventarioStockOperativo.js`
  - `src/repository/inventarioStock.repository.js`
  - `src/utils/inventarioClaveFila.js`
  - `tests/inventario-stock-operativo.test.js`
- **Approach:**
  1. Pasar el bloqueo vigente a la proyección que ya arma los números de cocina y mozos.
  2. Resolver el id con el mapa estático de la hoja y, solo si falta, cambiar guiones bajos por guiones. Restar por parte antes de elegir la parte que ve cada pantalla.
  3. Dejar `src/utils/inventarioLibro.js` sin cambios.
- **Execution note:** Escribir primero la prueba de Pecho a la Leña que falla con el comportamiento actual.
- **Patterns to follow:** `proyectarStock` y `saldoParaMozos` en `src/utils/inventarioStockOperativo.js`. El objeto `claveDeFila` de `public/inventario.html`.
- **Test scenarios:**
  - Queda cocido 15 y reserva cocida 10 enviada con el id de fila de Pecho a la Leña producen texto cocido 5 y el número de mozos 5. El queda de la fila de entrada sigue en 15.
  - La misma fila con reserva cruda 10 mantiene el número de mozos en el cocido.
  - Reserva cocida 20 sobre queda 15 produce texto 0.
  - El id de pollo fresco resuelve a la clave de origen, y una reserva sobre esa clave no cae en una clave armada solo cambiando el guion.
  - Un id ausente del mapa estático, `milanesa_junior`, resuelve a `milanesa-junior` y resta. Un id que ya trae guiones se usa tal cual.
  - Dos líneas que resuelven a Pecho a la Leña, con reservas cocidas 4 y 10, dejan la parte en 10 de reserva.
  - Un bloqueo con la hora de fin ya cumplida no resta.
  - Una reserva que no es un número finito no resta. Una reserva antigua sin partes cuenta como cruda y no cambia el cocido.
- **Verification:** Las pruebas de esta unidad pasan, y las pruebas del libro que calculan Queda sin bloqueo siguen pasando sin modificar su expectativa.

### U2. Avisar la reserva y rechazar la copia vieja

- **Goal:** Aplicar Bloqueo y cumplir su hora mueven el número de cocina y mozos. Una copia vieja no borra la reserva vigente.
- **Requirements:** R10, R11
- **Dependencies:** U1
- **Files:**
  - `src/repository/inventario.repository.js`
  - `src/utils/inventarioStockAviso.js`
  - `public/inventario.html`
  - `docs/GUIA_INVENTARIO.md`
  - `tests/inventario-bloqueo-visible.test.js`
- **Approach:**
  1. Al guardar un Bloqueo vigente, subir la revisión de stock que ya dispara el aviso.
  2. Extraer la decisión de “la hora de fin acaba de cumplirse” para probarla con un reloj falso. El ciclo de 30 segundos la consulta una vez por tick y avisa solo al cruzar esa hora.
  3. Guardar la revisión del documento. Si la copia del modal no coincide, devolver el documento vigente y no avisar stock. El modal dice que no se aplicó, carga el documento vigente y no muestra éxito.
  4. En la guía, conservar que la reserva resta el tope de transformación de la hoja, y agregar que cocina y mozos ven la parte menos la reserva.
- **Execution note:** Cubrir primero el rechazo de la revisión y el aviso al guardar.
- **Patterns to follow:** `guardarBloqueo` y `marcarStock`. El ciclo `vigilarDia`.
- **Test scenarios:**
  - Guardar un bloqueo con la revisión vigente aumenta la revisión de stock.
  - Guardar con una revisión distinta no aumenta la revisión de stock y devuelve las líneas que ya estaban guardadas. El modal muestra que no se aplicó.
  - Un documento sin revisión acepta el primer guardado y queda con revisión.
  - Con la hora de fin en el pasado y sin aviso previo por esa hora, la decisión pide un aviso. Una segunda consulta con la misma hora no pide otro.
  - Una hora de fin guardada solo como hora y minuto no cuenta como cumplida.
- **Verification:** Esas pruebas pasan. La guía describe el número que ven cocina y mozos.

### U3. Catalogo de proveedores

- **Goal:** El operador puede crear un proveedor y asignarle insumos de la Tabla 2.
- **Requirements:** R1, R8
- **Dependencies:** Ninguna
- **Files:**
  - `src/repository/inventarioTabla2.repository.js`
  - `src/controllers/inventarioTabla2Controller.js`
  - `tests/inventario-tabla2.test.js`
- **Approach:**
  1. Guardar los proveedores en el mapa de inventario, con el mismo estilo que la lista de insumos de la Tabla 2.
  2. Rechazar una clave que no esté en esa lista al asignarla.
  3. Al quitar un insumo, sacarlo también de cada proveedor y dejar sus movimientos.
- **Patterns to follow:** `agregarProductoT2` y `quitarProductoT2`.
- **Test scenarios:**
  - Crear un proveedor con dos insumos devuelve esos dos.
  - El mismo insumo puede quedar en dos proveedores.
  - Un proveedor sin insumos se guarda, y pedir sus productos devuelve una lista vacía.
  - Asignar una clave que no está en la Tabla 2 no modifica el proveedor.
  - Quitar un insumo lo borra de los proveedores y un movimiento ya guardado de ese insumo sigue en la colección.
- **Verification:** Las pruebas nuevas pasan junto con las de kardex que ya cubren un insumo ausente.

### U4. Guardar y revertir el lote

- **Goal:** Un guardado escribe un lote completo de ingreso o de salida, y revertir lo borra entero.
- **Requirements:** R2, R3, R4, R5, R6, R7
- **Dependencies:** U3
- **Files:**
  - `src/database/models/inventarioTabla2Movimiento.model.js`
  - `src/repository/inventarioTabla2.repository.js`
  - `src/controllers/inventarioTabla2Controller.js`
  - `tests/inventario-tabla2.test.js`
- **Approach:**
  1. Agregar el id de lote y el nombre copiado del proveedor a la fila. Las filas viejas quedan sin id.
  2. Validar el cuerpo completo y luego insertar. Ante un fallo, borrar las filas de ese id.
  3. Revertir borra por id de lote. Anular por id de fila rechaza la fila que tiene lote.
  4. Una lectura agrupa las filas de un proveedor por id de lote, con fecha y totales.
- **Execution note:** Escribir primero las pruebas de los dos lotes que suman, del rechazo por conteo y de la reversión que no deja filas a medias.
- **Patterns to follow:** `crearMovimientoT2` para los límites de cantidad. `eliminarVentaManual` como borrado de un grupo. `armarKardexT2` para leer el Queda.
- **Test scenarios:**
  - Un lote con cantidades 5 y 2 de dos insumos suma esas cifras en el kardex del día y las dos filas comparten id y fecha.
  - Un segundo lote del mismo proveedor, con cantidad 4 del primer insumo, deja ese insumo 9 arriba y no reemplaza el primer lote.
  - Un lote de salida de 3 baja el Queda en 3. Revertirlo lo devuelve.
  - Una salida de 30 con Queda 12 no deja filas de ese id.
  - Un insumo que ya tiene conteo hoy rechaza el lote y no deja filas.
  - Revertir un lote después de un conteo de uno de sus insumos no borra ninguna fila.
  - El cuerpo sin cantidades, con el mismo insumo dos veces, con un insumo ausente o con ingreso y salida mezclados no deja filas.
  - Anular por id una fila del lote responde rechazo y la fila sigue. Anular una fila de hoy sin lote la borra. Anular una fila de ayer sin lote sigue rechazada.
  - Si la escritura señala fallo, una lectura posterior no encuentra filas de ese id.
  - Dos lotes del mismo proveedor se listan por separado, con su fecha, aunque uno sea de un día operativo anterior.
- **Verification:** El kardex de un rango que ya sumaba ingreso, corrección, venta y descarga manual sigue dando el mismo resultado cuando las filas no tienen lote.

### U5. Modal de ingreso y descarga

- **Goal:** A1 elige el proveedor, carga el lote y lo revierte desde un modal con la disposición de Bloqueo.
- **Requirements:** R1, R2, R3, R4, R12
- **Dependencies:** U2, U3, U4
- **Files:**
  - `public/inventario.html`
  - `public/assets/css/tw-inventario.css`
- **Approach:**
  1. Un botón Lote en la cabecera de la Tabla 2 abre el modal, y solo se ve con esa tabla activa. El marcado del modal va junto al de Bloqueo y reutiliza sus clases.
  2. Si no hay proveedores, el primer paso crea uno y marca sus insumos. Con la lista vacía el guardado sigue inactivo.
  3. Al elegir un proveedor, las cantidades empiezan en blanco y la lista de revertir trae los lotes ya guardados, con fecha y totales.
  4. Al guardar con éxito, recargar el kardex de la Tabla 2, vaciar las cantidades y sumar ese lote a la lista. No rellenar el formulario con el lote anterior.
  5. Mostrar el Queda de hoy junto a cada insumo. Si el servidor rechaza el lote, dejar las cantidades escritas y mostrar el motivo.
- **Patterns to follow:** El bloque `bloqueo.abierto` de `public/inventario.html`. La recarga que ya sigue a un movimiento suelto de la Tabla 2.
- **Test scenarios:**
  - Elegir un proveedor muestra solo sus insumos. Guardar 3 y 5 crea un lote, el formulario queda en blanco y un segundo guardado de 2 crea otro lote.
  - Pasar a descarga y pedir 100 de un insumo con Queda 1 muestra el rechazo y el Queda no cambia.
  - Revertir el lote lo quita de la lista y el Queda vuelve al valor anterior.
  - Al abrir un proveedor que ya tiene un lote de un día anterior, ese lote aparece en la lista y se puede revertir si ningún conteo lo impide.
  - Cerrar el modal sin guardar no crea filas.
  - Un proveedor sin insumos deja el guardado inactivo.
- **Verification:** Esos recorridos se hacen en la pantalla de inventario. Las pruebas de U4 cubren el contrato que el modal llama. No hace falta un arnés nuevo de navegador para dar por cerrada la unidad del servidor.

---

## Verification Contract

El script `test` del repositorio ejecuta Jest. Cada unidad queda probada por su archivo:

| Unidad | Prueba |
| --- | --- |
| U1 | `tests/inventario-stock-operativo.test.js` |
| U2 | `tests/inventario-bloqueo-visible.test.js` |
| U3, U4 | `tests/inventario-tabla2.test.js` |
| U5 | Recorrido en `public/inventario.html` más el contrato de U4 |
| Regresión | `tests/inventario-hoja.test.js` sigue cubriendo el lote de venta manual de la Tabla 1 |

Confirmar en el cliente, sin cambiarlo, que la franja de cocina pinta `texto` y que el buscador de mozos pinta `textoMozo`. Si alguno recalcula el Queda por su cuenta, parar: hace falta otra unidad de cliente.

---

## Definition of Done

- AE1 a AE5 se cumplen con las pruebas de U1, U2 y U4, y el recorrido de U5.
- La hoja de inventario muestra el Queda del libro después de aplicar una reserva.
- Un segundo lote del mismo proveedor sigue existiendo después de guardar el primero.
- No queda código de un intento abandonado, ni un mapa de ids paralelo al de U1.
- La Descarga especial y las transformaciones de la Tabla 1 no cambian de comportamiento.
