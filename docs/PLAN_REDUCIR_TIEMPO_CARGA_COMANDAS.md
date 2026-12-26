# Plan: bajar el tiempo de carga cuando hay 20 o más comandas

**Fecha:** 25 diciembre 2026  
**Estado:** plan solamente. Nada de este documento está implementado, salvo la fase 0 que ya quedó activa.  
**Pedido:** con 5 u 8 comandas la carga va bien; con 20 o más se satura. Bajar el tiempo de carga sin cambiar la lógica ni las funciones.  
**Pedido adicional (20:12):** en Ver Comandas, seleccionar el plato y pulsar **Entregar plato** / **Entregar plato entero** debe tardar menos de 5 segundos aunque haya 20 o 30 comandas activas.  
**Pantallas:** app de cocina (`puerto 3001`), Ver Comandas, monitores Ver Cocina, `public/comandas.html`.

---

## 0. Qué no se toca

- Estados de plato: `pedido` / `en_espera` → `recoger` → `salio` → `entregado` → `pagado`.
- Filtros de cocina: comandas activas del día y atrasadas aún no entregadas ni pagadas; reservas programadas siguen fuera de la cola hasta activarse.
- Entrega, `entregarPlatoEnteroAbsoluto`, `entregaAutomaticaMinutos`, permisos y orden de cola.
- Precios con IGV incluido: `preciosIncluyenIGV = true`, `igvPorcentaje = 10.5`. El total es la suma de precios. `IGV = total * 10.5 / 110.5`.
- Textos, botones, columnas y acciones de cada pantalla.
- Caché con tiempo de vida de la lista de cocina. Una lista vieja puede devolver un plato listo a `pedido`.

Cada fase de este plan cambia **cuántas veces** se pide o se rearma el mismo dato. El dato que ve el usuario sigue siendo el mismo.

---

## 1. Medición del 25 diciembre 2026

Servidor local `http://127.0.0.1:3000`. Backend `node index.js`. Unos 48 sockets en `/cocina`.

| Pieza | Volumen | Tiempo |
|---|---|---|
| `GET /api/comanda/cocina/:fecha` con 1–8 comandas, hoy temprano | 2007 lecturas | promedio 69–107 ms |
| El mismo GET con 20–29 comandas | 432 lecturas | promedio 230 ms, p95 707 ms, máximo 1517 ms |
| El mismo GET con 30–69 comandas | 375 lecturas | promedio 193 ms, máximo 643 ms |
| Ráfaga 14:18:45 | 8 lecturas juntas, 22 comandas | máximo 782 ms |
| Ráfaga 15:29 | varias lecturas juntas, 20 comandas | 1,3–1,5 s |
| 12 lecturas juntas **antes** del arreglo, 3 comandas | — | promedio 71 ms, máximo 85 ms |
| 12 lecturas juntas **después** del arreglo, 3 comandas | — | promedio 19 ms, máximo 27 ms |
| Ráfagas después del arreglo, 16:38–16:48 | 7–8 lecturas, 6–7 comandas | 22–35 ms |
| Ahora, 16:53 | 7 comandas de cocina, 112 KB | 33 ms |
| `GET /api/comanda` de hoy para `comandas.html` | 146 comandas, 1,54 MB | 173 ms |
| De esos 1,54 MB, sin `platos` ni `historialPlatos` | — | 262 KB |
| `GET /api/comanda/:id` de una comanda abierta | 4,6 KB | 115 ms |

Conclusión: leer 20 comandas una sola vez sigue siendo rápido. El tiempo se dispara cuando muchas pantallas piden o rearman la misma lista a la vez. Node atiende esas lecturas en un solo hilo. El cliente de cocina corta a los 5 segundos y reintenta.

La fase 0 ya junta las lecturas simultáneas de la lista de cocina. Con 6–7 comandas las ráfagas bajaron a menos de 40 ms. Falta comprobar el mismo efecto en el próximo pico de 20 o más.

---

## 2. Por qué 20 comandas saturan y 8 no

Con más comandas abiertas hay más platos. Cada cambio de plato dispara esta cadena:

1. El backend guarda el estado.
2. `emitPlatoActualizado` vuelve a leer la comanda con populate completo de mozo, mesa, área, cliente y platos, y manda `plato-actualizado` a cocina.
3. En varios flujos, justo después, `emitComandaActualizada` **vuelve a hacer el mismo populate** y manda `comanda-actualizada` con la comanda entera, `historialPlatos` incluido.
4. Cada monitor Ver Cocina parchea el plato y, si quedó en `recoger` / `salio` / `entregado`, a los 500 ms pide otra vez `GET /api/comanda/cocina/:fecha`.
5. `comandas.html` parchea la fila y, 250 ms después, pide `GET /api/comanda/:id`. Ese GET tardó 115 ms por una comanda de un plato, más que la lista de cocina de 7 comandas.
6. Si el socket llega incompleto, la tabla KDS cae a `obtenerComandas()` y descarga el día otra vez.

Con 5 u 8 comandas hay pocos eventos y pocas lecturas juntas. Con 20 o más, cada plato listo multiplica populates, sockets grandes y GET. La fase 0 evita que esas lecturas de lista se pisen entre sí. Las fases siguientes bajan cuántas de esas lecturas y populates hacen falta.

---

## 3. Fase 0 — ya activa, solo vigilar

**Qué quedó hecho**

- Archivo: `src/utils/cocinaListaEnCurso.js`
- Uso: solo `GET /api/comanda/cocina/:fecha`
- Varias pantallas que piden la misma fecha y el mismo `incluirEntregadas` mientras la lectura sigue en curso esperan **una** consulta y reciben el mismo JSON.
- Al terminar, la siguiente lectura vuelve a consultar. No hay caché.

**Qué vigilar en el próximo pico de 20+**

- En `logs/combined-2026-12-25.log` (o el del día), mensaje `[FASE A1] Endpoint cocina optimizado`.
- Meta: una ráfaga de 8 o más lecturas en el mismo segundo, con 20 o más comandas, debe quedar cerca del tiempo de **una** lectura sola, no de la suma.
- La lista debe seguir mostrando las mismas comandas, estados y platos.

Si esa meta se cumple, igual conviene seguir con las fases 1 a 3: bajan trabajo del servidor aunque la ráfaga ya no se apile.

---

## 4. Fase 1 — dejar de volver a pedir el día cuando el socket ya trajo el cambio

Impacto alto. No cambia qué comandas se ven ni en qué estado.

### 4.1 Monitores Ver Cocina

Archivo: `appcocina/src/hooks/useCocinaMonitorData.js`

Hoy, en `recoger` / `salio` / `entregado`, el monitor parchea y llama `programarRefrescoSilencioso()`, que a los 500 ms hace el GET de toda la lista. Hay varios monitores. Cada plato listo dispara un GET por monitor.

Cambio previsto:

- Si el evento trae `comandaId`, `platoId` y `nuevoEstado`, quedarse con el parche.
- Seguir usando `fusionarComandaSinRegresarListo` cuando sí haya un refresco, para que un GET no devuelva a `pedido` un plato ya listo.
- Pedir la lista completa solo si falta la comanda, falta el plato, o el evento viene sin ids.

La regla de negocio no cambia: el plato listo sigue saliendo o quedando según el mismo estado.

### 4.2 Tabla KDS

Archivos:

- `appcocina/src/components/Principal/comandastyle.jsx`
- `appcocina/src/components/Principal/ComandastylePerso.jsx`
- `appcocina/src/hooks/useSocketCocina.js`

Hoy hay recargas completas en estos casos:

- comanda o plato no encontrado tras `plato-actualizado` (fallback a los 100 ms);
- plato eliminado;
- `plato-cancelado-urgente` siempre llama `obtenerComandas()`;
- `comanda-actualizada` sin objeto `comanda` pide la lista en silencio;
- al terminar `avanzarEstado`, marcar sin stock o finalizar comandas seleccionadas, se llama `obtenerComandas()`.

Cambio previsto:

- Si el socket ya trae la comanda completa, aplicar ese objeto con la misma fusión que ya existe.
- El fallback de lista completa queda para el evento incompleto, igual que hoy, pero una sola vez por ráfaga, no una por pantalla gracias a la fase 0.
- Tras una acción local, pintar con la respuesta del PUT cuando esa respuesta ya trae la comanda. Si la respuesta no alcanza, recién ahí recargar.

No se cambia qué botón existe ni qué estado deja cada acción.

### 4.3 `comandas.html`

Archivo: `public/comandas.html`

Hoy `plato-actualizado`, `comanda-actualizada`, `nueva-comanda` y los eventos de cocinero llaman `scheduleComandaSync(id)`, y a los 250 ms hacen `GET /api/comanda/:id`. El parche del socket y el GET se pisan.

Cambio previsto:

- Si el socket ya trae `comanda` con `_id` y `platos`, usar `handleComandaActualizada` y no pedir el detalle.
- Pedir `GET /api/comanda/:id` solo cuando el evento trae el id y no trae la comanda.
- El refresco de lista completa (`scheduleRefreshListaComandas`) queda para reconexión del socket, como ahora.

Totales, agrupación, filtros y adelanto visible siguen saliendo de los mismos campos.

**Cómo se sabe que la fase 1 quedó**

- Con 20 comandas abiertas, marcar un plato listo no debe generar un GET de cocina por cada monitor.
- En `comandas.html`, el mismo evento no debe generar un `GET /api/comanda/:id` si el socket ya mandó la comanda.
- Un plato en `recoger` no vuelve a `pedido` en el monitor.

---

## 5. Fase 2 — un solo populate por cambio de plato

Impacto alto en el servidor. Los clientes siguen recibiendo los mismos eventos.

Archivos:

- `src/socket/events.js` (`emitPlatoActualizado`, `emitComandaActualizada`)
- `src/controllers/comandaController.js` (por ejemplo `PUT .../salir-cocina`, que hoy llama los dos emit seguidos)
- `src/repository/comanda.repository.js` (`cambiarEstadoPlato` ya emite el granular)

Hoy cada emit hace su propio `findById` + populate **sin** `select` corto: mozo entero, mesa con área, cliente entero, plato entero. `emitComandaActualizada` además recorre `historialPlatos` y, si falta el nombre, consulta el plato otra vez.

Cambio previsto:

1. Armar la comanda una sola vez, con la misma proyección corta que ya usa la cocina (`PROYECCION_COCINA` y populate mínimo de mozo, mesa y nombre de plato).
2. Reutilizar ese objeto en `plato-actualizado` y en `comanda-actualizada` del mismo cambio.
3. Seguir emitiendo los dos nombres de evento, porque hay pantallas que escuchan uno u otro. Cambia el trabajo interno, no el contrato: cada evento sigue llevando `comandaId`, y `comanda` cuando hoy la lleva.
4. El populate completo se reserva para `GET /api/comanda/:id`, que es el detalle.

`emitPlatoActualizado` hoy hace `cocinaNamespace.emit` (todas las cocinas) cuando el estado es listo. Eso se mantiene, porque Ver Cocina Completo depende de ese alcance. Lo que baja es el tamaño y el populate, no el destinatario.

**Cómo se sabe que la fase 2 quedó**

- Un `PUT` de estado de plato hace un populate, no dos.
- Cocina, monitores, mozos y `comandas.html` siguen enterándose del mismo cambio.
- El tiempo del PUT deja de crecer al ritmo de dos lecturas pesadas por plato.

---

## 6. Fase 3 — aligerar lo que viaja al abrir la pantalla

Impacto medio en la primera carga y en cada recarga de lista. Los números y estados visibles no cambian.

### 6.1 Lista de `comandas.html`

Archivos:

- `src/repository/comanda.repository.js` (`listarComanda`)
- `public/comandas.html` (`loadComandas`, `normalizarComanda`)

Hoy el listado del día pesa 1,54 MB. Los platos son la mayor parte. El detalle (`GET /api/comanda/:id`) ya trae el documento completo.

Cambio previsto:

- El listado sigue devolviendo las mismas comandas del rango de fechas, con los campos que pinta la fila: número, mesa, mozo, cliente, estado, totales, cobrado, adelanto, reserva, prueba, platos con nombre, cantidad, estado y marcas que ya usa la tabla.
- `historialPlatos` completo y populates que solo usa el modal de detalle se piden al abrir esa comanda, no en las 146 filas.
- Antes de quitar un campo, buscar en `comandas.html` quién lo lee. Si la fila o un badge lo usa, se queda.

Los totales siguen calculándose igual. IGV no se recalcula en este recorte.

### 6.2 Lista de cocina

Archivo: `src/repository/comanda.repository.js` (`PROYECCION_COCINA`)

Hoy la proyección de cocina incluye `historialPlatos`. En la medición de las 16:53 eso eran 587 bytes. Puede crecer durante el servicio.

Cambio previsto: confirmar en la app de cocina qué badge lee el historial. Si solo lo usa un modal, sacarlo de la lista del día y pedirlo al abrir ese modal. Si la tarjeta lo pinta, se deja.

### 6.3 Logs síncronos de cada lectura

Archivo: `src/repository/comanda.repository.js` (`listarComandaPorFechaEntregado`)

Cada GET de cocina escribe en consola el rango, el conteo y un ejemplo de comanda. Con 48 sockets y ráfagas, esa escritura se suma al hilo de Node.

Cambio previsto: dejar el log de Winston que ya informa `cantidadComandas` y `tiempoRespuestaMs`. Quitar el `console.log` de cada lectura. No cambia ninguna respuesta.

**Cómo se sabe que la fase 3 quedó**

- `comandas.html` abre el día con las mismas filas, totales y filtros.
- Abrir una comanda sigue mostrando historial, letras y detalle.
- El JSON de la lista baja de tamaño; el de detalle puede quedar igual.

---

## 7. Fase 4 — cortar lecturas que todavía traen de más

Impacto alto **cuando alguien abre esas rutas**. No es la carga normal de la cocina, pero satura el mismo proceso de Node y entonces la cocina también espera.

### 7.1 `GET /api/comanda` sin fechas

Archivos: `src/controllers/comandaController.js`, `src/repository/comanda.repository.js`

`comandas.html` manda `desde` y `hasta` en el filtro por defecto (`hoy`). Si faltan las dos fechas, el backend devuelve el historial. Una medición anterior de ese camino, sin fechas, tardó 15–21 s y unos 15 MB.

Cambio previsto: si no hay `desde` y `hasta`, usar el día operativo de Lima. El filtro **Todas** de la pantalla, si se necesita, manda un rango explícito. No se borra ninguna comanda.

### 7.2 Cosmos Search

Archivo: `public/assets/js/cosmos-search.js`

Al abrir Ctrl+K pide:

- `/api/comanda?limit=30`
- `/api/boucher?limit=50`

Esos `limit` no se leen. El listado de comandas ignora el límite. El de bouchers ya se midió antes: el historial completo, decenas de MB.

Cambio previsto:

- Honrar `limit` en esos GET **solo** cuando el cliente lo manda, o dar a la búsqueda su propio endpoint acotado.
- `bouchers.html` y cualquier pantalla que hoy pide la lista completa se revisan antes, para no dejarlas vacías.

No llamar `GET /api/boucher` sin límite en el servidor en vivo para medir. Esa llamada ya saturó el proceso.

### 7.3 Coalescing de `GET /api/comanda/:id`

Si después de la fase 1 `comandas.html` todavía dispara varios GET del mismo id en el mismo instante, aplicar el mismo patrón de la fase 0: lecturas simultáneas del mismo id comparten una consulta y no se guarda el resultado.

---

## 8. Fase 5 — trabajo del navegador con 20 o más tarjetas

Impacto medio en la PC de cocina. El servidor puede estar bien y la pantalla igual se siente pesada.

Archivos:

- `appcocina/src/components/Principal/comandastyle.jsx`
- el componente de tarjeta dentro del mismo archivo

Hoy hay un intervalo de 1 s para el reloj general y **otro intervalo de 1 s por cada tarjeta** para color y minutos. Con 8 comandas casi no se nota. Con 20 o más, cada segundo se actualizan 20 tarjetas.

Cambio previsto:

- Un solo reloj de 1 s en la pantalla.
- Cada tarjeta lee ese reloj y calcula sus minutos igual que ahora.
- Los colores por tiempo siguen las mismas reglas.

En `comandas.html`, la tabla pinta todas las filas del día (hoy 146). Si después de aligerar el JSON la primera pintura sigue lenta, mostrar las filas por bloques al hacer scroll, con los mismos datos y el mismo orden. Eso queda para el final, porque toca el dibujo de la tabla y hay que probar filtros, grupos y totales.

---

## 9. Orden recomendado

| Orden | Fase | Por qué va en ese lugar | ¿Cambia alguna función? |
|---|---|---|---|
| 0 | Coalescing de la lista de cocina | Ya activo | No |
| 14A | Responder Entregar cuando el plato ya está guardado | El botón deja de esperar populate y sockets | No |
| 1 / 14B | Dejar de repetir GET cuando el socket ya actualizó | El siguiente Entregar no espera una ráfaga de listas | No |
| 2 | Un populate por cambio de plato | Cada plato listo deja de leer dos veces el documento pesado | No |
| 14C | Entregar del pass en el lote que ya existe | Varios platos dejan de disparar varios PUT a la vez | No |
| 3 | Listas más livianas y menos `console.log` | Baja bytes y trabajo de cada carga | No, si el detalle sigue completo |
| 4 | Fechas por defecto, `limit` y Ctrl+K | Evita que otra pantalla congele el mismo Node | No |
| 5 / 14D | Un reloj para todas las tarjetas | Seleccionar el plato sigue rápido con 20+ comandas | No |

No hace falta pasar a cluster de Node ni a Redis para este plan. Redis hoy no está disponible en este arranque. Cluster queda fuera mientras las fases 1 a 4 no se hayan medido en un pico real.

---

## 10. Cómo medir cada fase

Hacerlo en el servidor, sin abrir `GET /api/boucher` completo.

1. Anotar hora, cantidad de comandas de `GET /api/comanda/cocina/:fecha` y si hay 20 o más.
2. Tomar 20 lecturas seguidas de ese GET y anotar promedio y máximo de `X-Response-Time`.
3. Lanzar 12 lecturas juntas y anotar tiempo de pared, promedio y máximo.
4. En el log, buscar segundos con 8 o más `Endpoint cocina optimizado`.
5. En `comandas.html`, medir `loadComandas` del día: tiempo y tamaño.
6. Marcar un plato listo y contar cuántos GET de cocina y cuántos `GET /api/comanda/:id` salen en los 2 segundos siguientes.

Metas, con la misma lógica de hoy:

- Una lectura de cocina con 20–30 comandas: seguir bajo 400 ms.
- Una ráfaga de 8 o más lecturas: el máximo cerca de una lectura sola, no varios cientos de ms por encima.
- Marcar un plato listo: las pantallas se actualizan con el socket; la lista del día no se vuelve a descargar en cada monitor.
- En Ver Comandas, seleccionar y Entregar con 20–30 comandas: el botón sale de Procesando en menos de 5 segundos.
- `comandas.html` del día: la tabla usable, con los mismos totales.

---

## 11. Riesgos

| Riesgo | Cómo se cubre |
|---|---|
| Un monitor deja de refrescar y se pierde un plato | El fallback de lista completa sigue cuando falta la comanda o el plato; la fase 0 junta esos fallback |
| Un GET tardío devuelve un plato listo a `pedido` | Se mantiene `fusionarComandaSinRegresarListo`; no hay caché con tiempo de vida |
| Quitar un campo del listado apaga un badge | Buscar el campo en la pantalla antes de sacarlo; el detalle no se recorta |
| Dejar de emitir `comanda-actualizada` rompe una pantalla que no escucha `plato-actualizado` | Se siguen emitiendo los dos eventos |
| Honrar `limit` deja corta una pantalla que esperaba todo el historial | Revisar consumidores; el panel de comandas sigue pidiendo el rango de fechas |
| Medir `/boucher` o `/comanda` sin fechas en hora de servicio | No usar esas rutas para probar; saturan Node |

---

## 12. Archivos previstos

| Fase | Archivos |
|---|---|
| 0 | `src/utils/cocinaListaEnCurso.js`, `src/controllers/comandaController.js`, `tests/cocina-lista-en-curso.test.js` |
| 1 | `appcocina/src/hooks/useCocinaMonitorData.js`, `appcocina/src/hooks/useSocketCocina.js`, `appcocina/src/components/Principal/comandastyle.jsx`, `appcocina/src/components/Principal/ComandastylePerso.jsx`, `public/comandas.html` |
| 2 | `src/socket/events.js`, `src/controllers/comandaController.js`, `src/repository/comanda.repository.js` |
| 3 | `src/repository/comanda.repository.js`, `public/comandas.html`, app de cocina si el historial sale de la lista |
| 4 | `src/controllers/comandaController.js`, `src/controllers/boucherController.js`, `src/repository/boucher.repository.js`, `public/assets/js/cosmos-search.js` |
| 5 | `appcocina/src/components/Principal/comandastyle.jsx`, `public/comandas.html` solo si la tabla del día sigue lenta |
| 14 | `src/repository/comanda.repository.js`, `src/controllers/comandaController.js`, `appcocina/src/components/Principal/comandastyle.jsx`, `appcocina/src/utils/entregarPlatoEnteroKds.js`, `appcocina/src/hooks/useCocinaMonitorData.js` |

---

## 13. Fuera de este plan

- Reescribir el backend, cambiar Mongo o pasar el panel a otro framework.
- Cambiar reglas de cocina, caja, reservas o IGV.
- Reiniciar Windows.
- Implementar cualquiera de las fases 1 a 5, ni la sección 14, hasta que se pida expresamente.

---

## 14. Ver Comandas: seleccionar el plato y Entregar en menos de 5 segundos

Esta sección responde al atasco concreto de la tabla **Ver Comandas**. No cambia qué hace el botón, ni la cadena `recoger` → `salio` → `entregado`, ni `entregarPlatoEnteroAbsoluto`.

### 14.1 Qué hace hoy el clic

En Ver Comandas hay dos botones, según el estado del plato:

| Acción del cocinero | Qué pulsa | Qué espera la pantalla |
|---|---|---|
| Toca un plato en `recoger` y confirma salida | **Entregar plato** | Un `PUT /api/comanda/:id/plato/:platoId/estado` por cada plato marcado, todos a la vez |
| Toca un plato tomado y entrega entero | **Entregar plato entero** | Un `PUT /api/comanda/platos/estado-lote` y, si el atajo absoluto está apagado, después un `PUT` de salida por plato |

Seleccionar el plato, en sí, es local: pinta el check. Con 20 o 30 tarjetas puede sentirse lento porque cada toque vuelve a dibujar la tabla y cada tarjeta tiene su propio reloj de 1 segundo (fase 5). El atasco de **más de 5 segundos** aparece al pulsar Entregar: el botón queda en **Procesando...** hasta que el servidor termina.

### 14.2 Por qué con 20 o 30 comandas pasa de 5 segundos

El `PUT` de entrega no espera solo a guardar el plato. Antes de devolver la respuesta, `cambiarEstadoPlato` hace esto **en cada paso** de la cadena:

1. Lee la comanda.
2. Guarda el nuevo estado del plato.
3. Recalcula el estado de la comanda y, si cambió, puede emitir `comanda-actualizada` (populate completo).
4. Recalcula la mesa.
5. Vuelve a leer la comanda con populate completo de mozo, mesa, área, cliente y platos.

Con **Entregar plato entero** absoluto y el plato todavía en pedido, un solo plato recorre `recoger`, `salio` y `entregado`: **tres** vueltas de esa lista, tres populate completos, y la pantalla no se libera hasta la última.

Si hay varios platos en el lote, `estado-lote` los procesa **uno detrás de otro**. Al final, **antes** de responder, espera otro `emitComandaActualizada` por cada comanda tocada.

Después, los monitores Ver Cocina piden otra vez la lista completa. El 25 diciembre, con 18–20 comandas, esas lecturas coincidieron con la entrega:

| Hora | Comandas en cocina | Lecturas de lista en el mismo segundo | Tiempo de esas lecturas |
|---|---|---|---|
| 15:29:55 | 20 | 8 | 1,2–1,5 s |
| 15:45:37–15:45:45 | 18 | varias | 1,0–2,1 s |

Node atiende una cosa detrás de otra. Mientras esas listas y esos populate ocupan el hilo, el `PUT` de Entregar espera. El cliente de la lista corta a los 5 segundos; el `PUT` de entrega no tiene ese corte, así que el botón puede quedarse en Procesando más de 5 segundos.

La fase 0 ya junta las lecturas simultáneas de la lista. Eso baja la cola, pero **no acorta el trabajo interno de cada Entregar**. Por eso hace falta la sección 14, además de las fases 1 y 2.

A las 20:13 había 0 comandas activas: no se puede volver a medir un pico de 20 ahora. No se pulsó Entregar sobre un plato real del local.

### 14.3 Solución propuesta

Objetivo: desde el clic en Entregar hasta que el botón deja de decir Procesando, **menos de 5 segundos** con 20–30 comandas. Meta de trabajo: el `PUT` responde en menos de 1 segundo en la red local; el tope de 5 segundos cubre un pico.

Orden de implementación, cuando se pida:

**A. Responder en cuanto el plato ya está guardado**

Archivos:

- `src/repository/comanda.repository.js` (`cambiarEstadoPlato`)
- `src/controllers/comandaController.js` (`PUT .../estado` y `PUT .../platos/estado-lote`)

Cambios:

1. Guardar el estado, recalcular comanda y mesa, igual que hoy.
2. Devolver la comanda **sin** el populate completo. Ese populate no cambia el estado; solo arma el aviso.
3. El populate y los sockets (`plato-actualizado`, `comanda-actualizada`, batch) salen **después** de `res.json`, como ya hace en parte el `PUT .../estado`. `estado-lote` hoy espera el emit **antes** de responder: pasar ese aviso a después de la respuesta.
4. En la cadena absoluta, reutilizar la comanda ya leída. No hacer tres populate completos para un plato.

La cocina sigue enterándose por el mismo socket. El botón se libera cuando Mongo ya tiene el estado nuevo.

**B. Un aviso por clic, no una ráfaga de lecturas**

Es la fase 1 y la fase 2 de este plan, aplicadas al clic de Entregar:

- Ver Comandas pinta el plato con la respuesta del `PUT` o con el socket. No llama `obtenerComandas()` al terminar, salvo que falte la comanda o el plato.
- Cada monitor Ver Cocina se queda con el parche. No pide la lista del día a los 500 ms.
- `comandas.html` no pide `GET /api/comanda/:id` si el socket ya trajo la comanda.
- Un solo populate corto por clic, reutilizado en los dos eventos.

Así el siguiente Entregar no encuentra a Node ocupado releyendo 20–30 comandas.

**C. Varios platos en un solo lote, también al entregar del pass**

Archivos:

- `appcocina/src/components/Principal/comandastyle.jsx` (`handleEntregarPlatosGlobal`)
- `appcocina/src/utils/entregarPlatoEnteroKds.js`
- `src/controllers/comandaController.js` (`estado-lote`, que ya acepta varias líneas)

Hoy **Entregar plato** lanza un `PUT` por plato, todos a la vez. Con 20–30 comandas eso multiplica populate y sockets.

Cambio: el mismo lote que ya usa **Entregar plato entero** (`PUT .../platos/estado-lote`), con `nuevoEstado: 'salio'` y las mismas validaciones. Un viaje, un aviso por comanda. El estado final de cada plato sigue siendo el de hoy (`salio`, o `entregado` si el delay de entrega automática es 0).

**D. Que seleccionar el plato siga instantáneo con 30 tarjetas**

Fase 5: un solo reloj de 1 segundo para toda la tabla. El toque solo cambia el check de esa línea.

### 14.4 Qué no cambia

- El plato sigue pasando por los mismos estados.
- Siguen existiendo **Entregar plato** y **Entregar plato entero**.
- Siguen el permiso `entregar-plato-entero-kds`, el orden de cola y la autorización.
- Mozos, monitores y `comandas.html` siguen recibiendo el cambio.
- No hay caché con tiempo de vida de la lista de cocina.

### 14.5 Cómo se comprueba

En un momento con 20 o más comandas en Ver Comandas, sin inventar pedidos:

1. Anotar la hora y cuántas comandas hay.
2. Seleccionar un plato: el check debe verse al toque.
3. Pulsar Entregar: cronometrar hasta que el botón deja de decir Procesando.
4. El plato debe quedar en el mismo estado que hoy.
5. Monitores y `comandas.html` deben mostrar ese mismo estado.
6. En el log, el `PUT` de entrega no debe coincidir con una ráfaga de `GET /api/comanda/cocina/:fecha` por encima de 1 segundo.

Meta: paso 3 **menor a 5 segundos**. Si un solo plato ya pasa de 5 segundos después de A y B, no seguir con C hasta ver en el log qué retuvo el `PUT`.
