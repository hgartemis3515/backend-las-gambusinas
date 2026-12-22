# Plan: adelanto visible en comandas.html

**Estado:** plan. Sin cambios de código hasta aprobarlo.  
**Pantalla:** `public/comandas.html`  
**Caso mirado:** mesa 39, Casa Cores, 22/12/2026. La columna Total muestra `S/. 548.00 -100 → 372`.

## 1. Pedido

El texto `-100 → 372` sale cuando la reserva adelantó S/ 100. Esa forma no se entiende y en la columna se ve fea, en blanco, pegada al total dorado.

La lectura pedida es:

**Total cobrado + Adelanto = Total pagado**

El adelanto va siempre en morado en:

- Ver comanda
- Editar
- Columna Total

Los precios ya incluyen IGV 10.5%. Los montos de este plan son sumas de precios. No se suma impuesto encima.

## 2. Qué está mostrando hoy

`textoPagoParcialComanda` y `textoPagoParcialGrupo` arman siempre la misma cadena:

```9660:9663:backend-LasGambusinas/public/comandas.html
 textoPagoParcialComanda(c) {
  const r = this.resumenPagoParcialComanda(c);
  if (!r) return '';
  return '-' + this.fmtMontoPagoParcial(r.pagado) + ' → ' + this.fmtMontoPagoParcial(r.pendiente);
 },
```

`resumenPagoParcialComanda` suma dos cosas dentro de `pagado`:

- platos con `estado === 'pagado'`
- `reserva.pagoAdelantado.montoPagado`, si el adelanto está activo

Luego `pendiente = total − pagado`. Si queda saldo, pinta `-pagado → pendiente`.

Ese texto se repite en 13 sitios: columna Total de la tabla y de las comandas hijas, Ver comanda básica y avanzada, Ver grupo, y Editar.

## 3. Por qué el caso de la foto no cierra

En el pedido de la mesa 39 hay tres comandas vivas:

| Comanda | Total | Qué pasó |
| --- | --- | --- |
| Reserva Casa Cores | 472 | Adelanto 100. Después se cobró el saldo 372. Los platos quedaron en `entregado`, no en `pagado`. |
| Otra del mismo pedido | 36 | Cobrada. Estado `pagado`. |
| Otra del mismo pedido | 40 | Cobrada. Estado `pagado`. |

La fila agrupada suma 472 + 36 + 40 = **548**.

El indicador solo mira la comanda de reserva:

- platos pagados de esa comanda: 0, porque siguen en `entregado`
- adelanto: 100
- pendiente calculado: 472 − 100 = **372**

Por eso se lee `S/. 548.00 -100 → 372`.

Eso falla por tres lados:

1. El `-100` no dice que es un adelanto. Se lee como un descuento o como un pago parcial cualquiera.
2. El `372` es el saldo de la comanda de 472, no el saldo del grupo de 548. 548 − 100 no da 372.
3. El saldo 372 ya se cobró. El voucher dice `Saldo de reserva. Adelanto S/. 100.00` y total 372. La pantalla sigue restando ese saldo porque los platos no pasaron a `pagado`.

La cuenta que sí cierra, con lo ya cobrado:

- Cobrado: 372 + 36 + 40 = **448**
- Adelanto: **100**
- Pagado: **548**

448 + 100 = 548.

En la comanda de reserva sola:

- Cobrado: **372**
- Adelanto: **100**
- Pagado: **472**

## 4. Solución visual

Donde hoy aparece `-100 → 372`, y solo cuando hay adelanto, se pinta esta línea:

```text
Cobrado 448.00 + Adelanto 100.00 = Pagado 548.00
```

En la columna Total, debajo o al lado del total dorado, en una línea corta:

```text
S/. 548.00
448.00 + 100.00 = 548.00
```

El `100.00` del adelanto va en morado `#c39bd3`, el mismo morado que ya usa la reserva en esta pantalla. Cobrado y pagado quedan en el color del total, o en blanco si hace falta contraste. El adelanto no vuelve a blanco.

En Ver y en Editar la misma línea, con las palabras completas, porque ahí hay más ancho:

```text
Total cobrado  S/. 448.00
Adelanto       S/. 100.00
Total pagado   S/. 548.00
```

El bloque de reserva que ya dice `Seña S/. 100.00` se queda. El adelanto de ese bloque también pasa a morado, para que el color signifique siempre lo mismo.

Sin adelanto, esta línea no aparece. Un pago parcial de platos, sin reserva, no usa esta fórmula.

## 5. De dónde salen los números

La pantalla no puede seguir usando solo `plato.estado === 'pagado'`. En la reserva cobrada esos platos siguen en `entregado`, y por eso el 372 reaparece como si faltara.

Por comanda:

| Campo | Origen | En el caso |
| --- | --- | --- |
| Adelanto | `reserva.pagoAdelantado.montoPagado`, solo si el adelanto está activo y el ticket está `aprobado` | 100 |
| Cobrado | suma de vouchers de esa comanda | 372 en la reserva; 36 y 40 en las otras |
| Pagado | cobrado + adelanto | 472 en la reserva |
| Total de cuenta | el mismo `totalNetoComanda` de hoy | 472 |

El adelanto no se cuenta otra vez dentro de cobrado. Si un voucher ya trae el adelanto sumado, se separa.

En el grupo se suman los cobrados y los adelantos de sus comandas. El pagado del grupo tiene que poder compararse con el total agrupado.

Si el adelanto todavía no fue aprobado por caja, no entra como pagado. Se puede mostrar en morado con la nota `por cobrar`, y cobrado queda en lo que sí entró.

Si después se agregan platos, el total de cuenta sube. Cobrado y adelanto no se inventan: siguen siendo lo realmente cobrado.

## 6. Cambios

Solo presentación y el dato de cobro que esa presentación necesita. No se cambian montos de cobro, estados de plato, IGV ni el voucher.

| Archivo | Cambio |
| --- | --- |
| Listado de comandas | Adjuntar `cobrado` por comanda, desde los vouchers. El adelanto ya llega en `reserva.pagoAdelantado`. |
| `public/comandas.html` | Dejar de armar `-100 → 372` cuando hay adelanto. Pintar la línea cobrado + adelanto = pagado. |
| Los 13 sitios que hoy llaman `textoPagoParcialComanda` o `textoPagoParcialGrupo` | Usar el mismo bloque, incluido Ver, Editar y la columna Total. |
| `public/assets/css/tw-comandas.css` | El morado `#c39bd3` ya está. No hace falta un color nuevo. |

`resumenPagoParcialComanda` puede seguir existiendo para pagos parciales sin adelanto. Cuando hay adelanto aprobado, la columna usa el desglose nuevo.

## 7. Aceptación

1. En la fila del grupo de la foto ya no aparece `-100 → 372`.
2. Esa fila muestra cobrado 448.00 + adelanto 100.00 = pagado 548.00, y el adelanto está en morado.
3. Al abrir Ver y Editar de la comanda de reserva se lee cobrado 372.00 + adelanto 100.00 = pagado 472.00, con el adelanto en morado.
4. Si el saldo todavía no se cobró, cobrado no incluye ese saldo y el adelanto sigue en morado.
5. Una comanda sin adelanto no muestra esta línea.
6. El total dorado sigue siendo el total de la cuenta. No se le resta el adelanto dentro de ese número.
7. No se toca el cobro, el voucher ni el IGV.

## 8. Fuera de este plan

- App mozos, tickets de cocina e impresión.
- Corregir `ticketsPagoAdelantado.montoCobrado`, que en este caso quedó en 472 aunque la seña fue 100. La pantalla lee la seña desde la reserva.
- Cambiar el estado de los platos de `entregado` a `pagado`.
