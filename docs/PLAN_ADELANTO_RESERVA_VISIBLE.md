# Plan: adelanto de reserva visible en mozos y en tickets

Estado: **plan**. Sin cambios de código hasta aprobarlo.

Caso de referencia: el mozo reserva, elige **adelanto parcial**, total de cuenta **S/ 472**, adelanta **S/ 100**. Queda **S/ 372**.

La herramienta codebase-mcp no está disponible en esta sesión. El análisis sale del código del monorepo: wizard de reserva, API, ComandaDetalle, Pagos y la tabla de tickets.

## 1. Pedido

| Dónde | Qué tiene que verse |
| --- | --- |
| App mozos, `ComandaDetalleScreen` | Arriba ya sale el adelanto. El cuadro de totales de abajo también: **472 − 100 Adelanto = 372** |
| App mozos, `PagosScreen` | El mismo desglose. Al cobrar el saldo, el botón dice **Cobrar** |
| Tabla `http://192.168.50.156:3001/?vista=tickets` | En la tarjeta: **472 − 100 = 372** |
| Botón verde de esa tarjeta | Mientras caja no cobró la seña: **Cobrar adelanto -S/. 100** |
| Modal de cobro | Monto **100**. Acción **Cobrar** |
| Visual | Tiene que notarse que es un adelanto, no el cobro de toda la cuenta |

## 2. Flujo real de la reserva

1. El mozo abre **Reservar** (`ReservaWizardScreen`). Elige mesa, cliente, hora y platos.
2. En el paso Adelanto elige uno de tres modos:
   - **Sin adelanto** → `montoPagado = 0`
   - **Parcial** → escribe el monto, en este caso 100. El wizard ya muestra Total 472, Adelanto −100, Saldo a cobrar 372
   - **Completo** → `montoPagado = total`
3. Si hay adelanto, elige método: efectivo, digital o tarjeta.
4. `POST /api/reservas/desde-mozos` crea:
   - reserva en `pendiente_aprobar`
   - comanda con `origenCreacion: 'reserva'`
   - ticket `origen: 'reserva'` con `montoCobrado = 100`, y `total`/`subtotal` = suma de platos (472)
   - `reserva.pagoAdelantado`: `montoPagado: 100`, `montoPendiente: 372`, `estadoTicket: 'pendiente_aprobacion'`
5. Todos los platos de esa comanda quedan con `pagoAdelantado.estadoTicket = 'pendiente_aprobacion'`. Eso retiene cocina. No significa que cada plato ya esté pagado.
6. La pantalla de éxito del wizard muestra el adelanto y el saldo, y el cronómetro de 1 hora. Caja tiene que cobrar en la tabla de tickets.
7. En tickets nace la tarjeta rosa de reserva. Hoy muestra **S/. 472.00**, PEN, Pago: Pendiente.
8. Caja pulsa Cobrar. `PUT /pago-adelantado/:id/aprobar` confirma la reserva (`confirmarReservaTrasAprobacionPPA`). El ticket pasa a aprobado. Los platos pasan a `estadoTicket: 'aprobado'`.
9. El día del servicio el mozo abre ComandaDetalle. La franja morada de arriba muestra Adelanto y Saldo si la reserva cargó. El cuadro de Subtotal / IGV / TOTAL sigue en el total de platos.
10. Al pagar, ComandaDetalle manda `abonoReserva` a PagosScreen. Pagos puede pintar el abono, pero el monto por defecto y el cobro siguen tomando la cuenta completa. El backend solo descuenta el abono si el ticket de la reserva está **aprobado**.

El ticket de reserva cobra la seña. El 372 es lo que queda de la cuenta para el día del servicio.

## 3. Qué ya está guardado y qué no se pinta

| Dato | Dónde vive | Quién lo usa hoy |
| --- | --- | --- |
| `montoPagado` 100 | `reserva.pagoAdelantado` | Franja de ComandaDetalle, panel `comandas.html`, wizard |
| `montoPendiente` 372 | `reserva.pagoAdelantado` | Wizard y panel. ComandaDetalle recalcula el saldo con los platos vivos |
| `montoCobrado` 100 | ticket PPA | `resolverMontoCajaPPA`. Ninguna pantalla de tickets lo lee |
| `origen: 'reserva'` | ticket PPA | Fondo rosa de la tarjeta. El badge de la vista básica dice **Adelanto**, porque `tipoBadge(ticket.tipo)` no mira el origen |
| Total de platos 472 | ticket, tras `aplicarTotalesPedidoPPA` | Tarjeta, tabla, sidebar y modal de cobro |

`GET /api/reservas/:id` devuelve `pagoAdelantado`. El listado de tickets devuelve el documento completo, así que `montoCobrado` y `origen` ya llegan a cocina. `aplicarTotalNetoTicket` reescribe `total` al valor de los platos y deja `montoCobrado` intacto.

El test `totalesTicketPPA` fija el criterio actual: una seña sigue mostrando el total de platos. Por eso la tarjeta de 472 coincide con el test y no con el pedido.

## 4. Por qué el cuadro de abajo no muestra el adelanto

`ComandaDetalleScreen` calcula `abonoReservaMonto` y `saldoReserva`, y los pinta solo en la franja de reserva:

```3224:3236:gambusinas/Pages/ComandaDetalleScreen.js
            {(abonoReservaMonto > 0 || saldoReserva > 0) && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                {abonoReservaMonto > 0 && (
            <Text style={{ fontSize: 11, color: themeColors.colors?.text?.secondary || '#6B7280' }}>
                    Adelanto: ...
```

El cuadro de totales usa `calcularTotales()`, que suma precios y no resta el adelanto. El TOTAL impreso sigue en 472:

```3349:3355:gambusinas/Pages/ComandaDetalleScreen.js
                <View style={[styles.totalRow, styles.totalRowFinal, ...]}>
                  <Text ...>TOTAL:</Text>
                  <Text ...>
                    {totales.simboloMoneda} {totales.total}
                  </Text>
```

El 472 del pedido es el **total de la cuenta**. El adelanto se resta de ese total. Subtotal e IGV siguen siendo el desglose de los platos.

## 5. Por qué la tabla muestra 472

La tarjeta básica (`TicketsPpaPage`, vista que coincide con la foto: fondo rosa, `S/.`, PEN, Pago: Pendiente, ojo) pinta `totalesVistaTicket(ticket).neto`. Para una reserva ese neto es la suma de platos.

La vista avanzada (`TicketsAprobacionTable`) y `PpaSidebar` usan el mismo neto. El modal `CobroFacturacionModal` cobra ese neto, así que caja puede ver y cobrar 472 cuando la seña es 100.

El botón verde de la tarjeta dice **Cobrar**. El de confirmar del modal dice **Cobrar ticket y emitir comprobante** o el texto de facturación. El pedido pide que, al cobrar el adelanto, la acción se lea **Cobrar**, y que antes el botón de la tarjeta diga **Cobrar adelanto -S/. 100**.

## 6. Bloqueo del saldo el día del servicio

Al crear la reserva, el flag PPA se copia a todos los platos. Ese flag hoy significa “plato ya cobrado por pago adelantado”:

- `platoCobradoViaPPA` en mozos
- `listarPlatosEnPantallaPago` marca `yaPagado`
- `validarPlatosSeleccionadosParaPago` rechaza volver a cobrar el plato
- `cobroAdelantadoVigente` oculta Pagar cuando todos los platos tienen el flag
- `pendienteCobroDeComandaPopulada` en modo `ppa` deja el pendiente en 0 si el plato tiene ticket PPA activo

Con adelanto parcial, mostrar 372 y no poder cobrarlo deja el flujo cortado. El flag de la reserva sirve para retener cocina y para saber que existe el ticket de seña. El saldo se cobra después, cuando el adelanto ya fue aprobado y los platos están para pagar.

PPA clásico de para llevar, que no es reserva, sigue marcando esos platos como pagados.

## 7. Solución de montos

Un solo desglose, calculado en backend y repetido en mozos y cocina. No se inventan estados.

```js
desgloseAdelantoReserva({ totalCuenta, adelanto, estadoTicket, origen })
// { esReserva, totalCuenta, adelanto, pendiente, montoCaja, cobrado }
```

En el ejemplo, con ticket de reserva pendiente:

| Campo | Valor | Significado |
| --- | --- | --- |
| `totalCuenta` | 472 | Total de platos, menos descuento si hay |
| `adelanto` | 100 | Seña. Sale de `montoCobrado` o de `reserva.pagoAdelantado.montoPagado` |
| `pendiente` | 372 | `max(0, totalCuenta − adelanto)` |
| `montoCaja` | 100 | Lo que caja cobra en este ticket |
| `cobrado` | false mientras `pendiente_aprobacion` | Cambia el texto: por cobrar / cobrado |

Reglas:

- Sin adelanto: no hay resta. La tarjeta puede seguir en el total de platos, o “Sin adelanto” si el total es 0.
- Adelanto completo (472): pendiente 0. Botón `Cobrar adelanto -S/. 472`.
- Ticket rechazado o reserva anulada: no se resta. La cuenta vuelve al total.
- Mientras el ticket está pendiente, el desglose se muestra y el 100 figura como adelanto por cobrar. El saldo de la comanda no se da por cobrado.
- Si después se agrega un plato, el pendiente se recalcula con el total vivo. El adelanto sigue en 100.
- `totalesVistaTicket` y los KPI siguen usando el total de la cuenta. El desglose es de presentación y de monto de caja. Restar el adelanto dentro del neto descuadra ventas.
- El test actual se actualiza: el total de cuenta se mantiene; la vista nueva expone adelanto y pendiente.

PagosScreen resta el abono solo con ticket **aprobado**, igual que `boucherPagoService`. Antes de ese cobro, ComandaDetalle muestra el desglose y no abre un segundo cobro de los 100.

## 8. Solución visual

El wizard ya enseña el adelanto en tres líneas. Las otras pantallas repiten ese mismo bloque, para que se lea igual en la tablet y en caja.

Colores:

- Total de cuenta: el color actual del monto
- Adelanto: violeta `#7C3AED`, con signo menos
- Pendiente: ámbar o el verde del total, en negrita
- Badge: **ADELANTO PARCIAL**, **ADELANTO COMPLETO** o **SIN ADELANTO**
- Estado de la seña: **Por cobrar** mientras el ticket está pendiente; **Cobrado** cuando caja ya aprobó

### 8.1 ComandaDetalle — cuadro de totales

La franja de arriba se queda. Debajo de TOTAL se agrega el bloque, con texto de 14 px o más:

```
Subtotal              S/. 400.00
IGV (18%)             S/.  72.00
Total cuenta          S/. 472.00
Adelanto parcial    − S/. 100.00     Por cobrar
Pendiente             S/. 372.00
```

Si los precios ya incluyen IGV, el total de cuenta es 472 y el adelanto se resta de ese total. El número grande del cuadro pasa a ser el pendiente, 372, y el 472 queda como total de cuenta.

Sin adelanto, el cuadro no cambia.

En la tablet el bloque cabe en el cuadro blanco actual. No hace falta otra pantalla.

### 8.2 PagosScreen

El mismo bloque, y el monto a cobrar es el pendiente:

```
Total cuenta          S/. 472.00
Adelanto cobrado    − S/. 100.00
Saldo a cobrar        S/. 372.00
```

Hoy, con cobro por cantidad (activo por defecto), el monto se rellena con la cuenta completa. Ese monto pasa a 372. El botón verde dice **Cobrar** en cobro directo de caja. El modal de cliente pide 372.

### 8.3 Tabla de tickets — tarjeta de la foto

La tarjeta rosa se mantiene. Encima del monto actual entra el badge y el desglose vertical:

```
[RESERVA]  [ADELANTO PARCIAL]
Total cuenta          S/. 472.00
Adelanto            − S/. 100.00
Pendiente             S/. 372.00
PEN · Adelanto por cobrar
```

La línea grande deja de ser solo `S/. 472.00`. El pendiente 372 es el número que se lee primero, y el 472 y el 100 quedan arriba para ver la resta.

Botón verde, ticket de reserva pendiente con adelanto mayor que 0:

```
Cobrar adelanto -S/. 100
```

Si el texto no cabe en la tarjeta angosta, el botón usa dos líneas: `Cobrar adelanto` y `-S/. 100`.

Al abrir el cobro, el modal muestra el mismo desglose, pide 100, y el botón de confirmar dice **Cobrar**. El vuelto se calcula sobre 100.

Después de aprobado:

```
Total cuenta          S/. 472.00
Adelanto cobrado    − S/. 100.00
Pendiente             S/. 372.00
```

Esa tarjeta ya no ofrece cobrar otra vez la seña.

Reserva sin adelanto: badge **SIN ADELANTO**, sin resta, botón **Cobrar**, monto de caja 0.

La misma pieza visual va en la vista avanzada y en `PpaSidebar`. En la tabla, la columna de total muestra `472 − 100 = 372` y el check verde lleva el título `Cobrar adelanto -S/. 100`.

### 8.4 Impresión

El ticket impreso de caja repite Total, Adelanto y Pendiente. El mozo, si imprime ese ticket de reserva, usa el mismo desglose.

## 9. Cambios por sistema

### Backend

| Archivo | Cambio |
| --- | --- |
| `src/utils/totalesTicketPPA.js` | Agregar `desgloseAdelantoReserva`. `resolverTotalesPedidoPPA` sigue devolviendo el total de cuenta |
| Listado PPA | El payload ya trae `montoCobrado` y `origen`. Adjuntar el desglose para que cocina no lo recalcule distinto |
| `comanda.repository.js` | En comanda de reserva, si el adelanto aprobado no cubre el total, el flag de seña no bloquea el cobro del saldo |
| `saldoPendienteComanda.js` | En reserva, el pendiente es total − adelanto aprobado − cobros posteriores |
| `boucherPagoService.js` | Sigue descontando el abono solo con ticket aprobado |
| `tests/totalesTicketPPA.test.js` | Casos 472/100/372, sin adelanto, completo, rechazado |

KDS: el flag del plato puede seguir reteniendo la entrada a cocina.

Panel `comandas.html`: ya dice `Seña S/. 100 · pendiente S/. 372`. Revisar que no contradiga el desglose nuevo.

### App Mozos

| Archivo | Cambio |
| --- | --- |
| `Pages/ComandaDetalleScreen.js` | Bloque visual en el cuadro de totales. El botón Pagar no cobra otra vez la seña pendiente |
| `Pages/navbar/screens/PagosScreen.js` | Monto, modal y botón usan el saldo aprobado. Bloque visual del adelanto |
| `helpers/pagoAdelantadoHelpers.js` | En reserva, el flag de seña no cuenta como plato pagado, salvo adelanto aprobado que cubra el total |
| `utils/pagoParcialHelpers.js` | Los platos de reserva con seña parcial siguen cobrables el día del servicio |
| Navegación a Pagos | `abonoReserva` solo con adelanto aprobado |

Si la reserva no carga, el cuadro no inventa el adelanto.

### App Cocina

| Archivo | Cambio |
| --- | --- |
| `TicketsPpaPage.jsx` | Badge, desglose 472 − 100 = 372, botón `Cobrar adelanto -S/. 100` |
| `TicketsAprobacionTable.jsx` | Misma resta en la columna de total |
| `PpaSidebar.jsx` | Mismo desglose |
| `CobroFacturacionModal.jsx` | Cobra `montoCaja`. Confirmar dice Cobrar |
| `ticketAprobacionUi.js` | Badge de reserva con modo de adelanto |
| `comandaPrintWeb.js` | Total, adelanto y pendiente en el ticket impreso |

## 10. Orden

1. Helper de desglose y tests.
2. Backend: cobro del saldo y pendiente de la comanda de reserva.
3. Tabla de tickets: tarjeta, tabla, sidebar, modal y botón.
4. ComandaDetalle: cuadro de totales.
5. PagosScreen: saldo y botón Cobrar.
6. Impresión.
7. Prueba en la tabla de tickets y en la tablet.

## 11. Aceptación

1. Reserva con total 472 y adelanto parcial 100. El wizard ya muestra 472 − 100 = 372.
2. ComandaDetalle: la franja de arriba y el cuadro de totales muestran el adelanto. El pendiente del cuadro es 372. Se ve el badge de adelanto parcial y si está por cobrar o cobrado.
3. Tickets: la tarjeta rosa muestra Total 472, Adelanto −100, Pendiente 372.
4. El botón verde dice `Cobrar adelanto -S/. 100`. El modal pide 100. Al confirmar, la acción es Cobrar.
5. Tras el cobro, el ticket queda aprobado, el adelanto figura cobrado y no se vuelve a cobrar la seña.
6. El día del servicio, PagosScreen cobra 372 y el botón dice Cobrar. El backend acepta el cobro.
7. Sin adelanto: no aparece la resta.
8. Adelanto de 472: pendiente 0.
9. Adelanto rechazado o reserva no cobrada: no se resta.
10. Plato agregado después: el pendiente sube y el adelanto sigue en 100.
11. PPA de para llevar, fuera de reserva, sigue igual.

## 12. Fuera de este plan

- No cambiar estados de plato ni de comanda.
- No devolver el adelanto si hay no-show.
- No mover la retención de cocina de la reserva.
- No implementar hasta aprobar este plan.

## 13. Archivos

- `backend-gambusinas/src/utils/totalesTicketPPA.js`
- `backend-gambusinas/tests/totalesTicketPPA.test.js`
- `backend-gambusinas/src/repository/comanda.repository.js`
- `backend-gambusinas/src/utils/saldoPendienteComanda.js`
- `gambusinas/Pages/ComandaDetalleScreen.js`
- `gambusinas/Pages/navbar/screens/PagosScreen.js`
- `gambusinas/helpers/pagoAdelantadoHelpers.js`
- `gambusinas/utils/pagoParcialHelpers.js`
- `appcocina/src/components/pages/TicketsPpaPage.jsx`
- `appcocina/src/components/common/TicketsAprobacionTable.jsx`
- `appcocina/src/components/common/CobroFacturacionModal.jsx`
- `appcocina/src/components/Principal/PpaSidebar.jsx`
- `appcocina/src/utils/ticketAprobacionUi.js`
- `appcocina/src/utils/comandaPrint/comandaPrintWeb.js`
