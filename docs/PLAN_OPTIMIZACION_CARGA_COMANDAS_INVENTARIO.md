# Plan: carga rápida de `comandas.html` e `inventario.html`

**Fecha:** 22 diciembre 2026  
**Estado:** aprobado e implementado en modo conservador (22 diciembre 2026). Solo cambia el momento de carga y el CSS/JS de arranque. No se pagina `/api/boucher`, no se quita `historialPlatos`, no se aplaza `cargarPlatos()` de Inventario y no se tocan fórmulas de IGV, Queda ni correlativos.  
**Pantallas:** `public/comandas.html`, `public/inventario.html`  
**Objetivo:** que ambas pantallas queden usables en menos de 2 segundos en la red local, con la tabla o la hoja ya pintada.

---

## 1. Pedido

Las dos pantallas tardan unos 8–10 segundos en cargar. Antes de tocar código hay que identificar qué las frena y dejar un plan de aceleración.

Rust queda como opción posible. La recomendación de este plan es otra: el tiempo se va en una precarga de búsqueda y en trabajo del navegador. Reescribir el backend en Rust deja esa precarga igual de cara.

---

## 2. Qué se midió hoy

Servidor local `http://127.0.0.1:3000`, Mongo `lasgambusinas`.

| Pieza | Tamaño / volumen | Tiempo medido |
|---|---|---|
| `comandas.html` en disco | 550 KB, 11 565 líneas | descarga local ~4–80 ms |
| `inventario.html` en disco | 1,88 MB, 30 364 líneas | descarga local ~5–50 ms; gzip ~351 KB |
| HTML + Alpine, sin sesión | — | `comandas.html` redirige ~1,0 s; `inventario.html` ~0,6 s |
| `GET /api/comanda` del día, panel admin | 11 comandas, ~10 KB | 15–50 ms |
| `GET /api/comanda` de todo el historial | 1 451 comandas, ~820 KB | ~0,8 s |
| `GET /api/reportes/ventas` del día | — | ~47 ms |
| `kardexCarta` del día, primera vez | 252 filas | ~2,0 s |
| `kardexCarta` del día, caché caliente | 252 filas | ~102 ms |
| `GET /api/platos?limit=50` | ignora el límite: 180 platos, ~294 KB | ~60–67 ms |
| `GET /api/boucher?limit=50` | ignora el límite: 1 394 tickets, **31,5 MB** de JSON | **4,8–6,0 s** |
| `listarBouchers()` en el repositorio | 1 394 tickets, 7 `populate`, sin `lean()` | ~3,1 s; el resto es serializar 31,5 MB |

La base tiene 1 451 comandas, 1 398 bouchers, 180 platos, 3 742 movimientos de inventario y 355 clientes.

Conclusión de la medición: el HTML llega rápido. El listado de comandas del día también. El pico de 8–10 s coincide con `GET /api/boucher`, que Cosmos Search dispara al abrir cualquiera de las dos pantallas.

---

## 3. Causa raíz

### 3.1 Causa principal, compartida por las dos pantallas

`comandas.html` e `inventario.html` cargan `/assets/js/cosmos-search.js`.

Al `DOMContentLoaded`, Cosmos Search hace esto:

```71:75:backend-LasGambusinas/public/assets/js/cosmos-search.js
  init() {
    this.createModal();
    this.bindEvents();
    this.loadData();
  }
```

`loadData()` pide en paralelo:

- `/api/platos?limit=50`
- `/api/mesas`
- `/api/clientes?limit=50`
- `/api/comanda?limit=30`
- `/api/boucher?limit=50`

Esos `limit` no se leen en el backend. `GET /api/boucher` llama `listarBouchers()`:

```48:60:backend-LasGambusinas/src/repository/boucher.repository.js
const listarBouchers = async () => {
    try {
        const bouchers = await boucherModel.find({ eliminadaPorComanda: { $ne: true } })
            .populate('mesa')
            .populate('mozo')
            .populate('cliente')
            .populate('comandas')
            .populate('platos.plato')
            .populate('platos.cocineroId')
            .populate('pedido', 'pedidoId estado numMesa fechaApertura fechaPago')
            .sort({ fechaPago: -1 });
        return bouchers;
    }
```

Eso trae el historial completo de tickets, con comandas anidadas, y arma 31,5 MB de JSON. Node es de un solo hilo: mientras arma esa respuesta, las demás APIs de la misma pantalla esperan. En el log del servidor, `listarComanda` de 1 documento pasó de ~50 ms a 1 549 ms cuando coincidió con esa carga.

La paleta Ctrl+K puede seguir existiendo. El fallo es pedir el archivo entero de tickets **antes** de que el operador abra la búsqueda, y pedirlo en cada visita a Comandas o Inventario.

El mismo `cosmos-search.js` está en el resto del panel (`index.html`, `mozos.html`, `reportes.html`, etc.). Acelerar esa precarga acelera también esas pantallas.

### 3.2 `comandas.html`: espera en fila y CSS en el navegador

`body` usa `x-data="comandasApp()"` y `x-cloak`. Alpine mantiene el cuerpo oculto hasta terminar el arranque.

`init()` espera una llamada detrás de otra:

1. `GET /api/admin/auth/me`
2. `GET /api/configuracion/moneda`
3. `GET /api/configuracion`
4. `GET /api/cierre-caja/turnos-dia`
5. `GET /api/comanda?incluirPagadas=true&incluirEliminadas=true&desde&hasta`
6. `GET /api/reportes/ventas?...`
7. `GET /api/configuracion/comanda-plantilla` (`obtenerConfiguracionSinCache`, y a veces voucher + configuración otra vez)

Hoy esas APIs del día son rápidas **si el servidor está libre**. Con `/boucher` ocupando 5 s, la fila se estira.

Además el `<head>` carga `https://cdn.tailwindcss.com` **sin** `defer`. Ese runtime pesa ~407 KB, depende de internet y genera el CSS recorriendo las 11 565 líneas. Inventario ya usa CSS compilado (`tw-inventario.css`). Comandas todavía no.

Otros costos menores de Comandas:

- Alpine, fuentes, Animate.css y AOS vienen de CDN (~0,2–0,7 s cada uno).
- `Cache-Control: no-store` en el HTML: cada visita vuelve a bajar el archivo.
- El listado pide `historialPlatos` completo y 8 `populate`. Hoy, con 11 comandas, pesa poco. Con el filtro **Todas** son 1 451 documentos y ~0,8 s.
- Varios scripts del panel (chat, blendy, thinking-orbs, sidebar, topbar) se cargan al inicio aunque la tabla todavía no se ve.

### 3.3 `inventario.html`: archivo enorme + kardex en frío + platos antes de pintarlos

La hoja ya aplaza Transformar, Gráfico, Stock y Relación con `tabMontada` + `x-if`. Eso está bien.

Lo que sigue en el arranque:

1. Parsear 1,88 MB / 30 364 líneas, con ~19 000 líneas de JS inline (`inventarioApp`).
2. Alpine recorre ~171 `x-data`, 198 `x-for` y ~2 273 enlaces. El `body` lleva `x-cloak`.
3. `init()` espera `Promise.all` de vista, mapas, relaciones **y** `cargarPlatos()` (`GET /api/platos` completo), productos y turnos.
4. Después espera `cargarKardex()`, que pide kardex + movimientos y luego movimientos de turno.
5. En paralelo, Cosmos Search dispara el `/boucher` de 31,5 MB.

`kardexCarta` en frío tardó ~2,0 s. En caliente, ~102 ms, porque `movimientosAntesDeHoy` ya cachea el libro anterior. La primera visita del día paga el frío. `GET /inventario/kardex?carta=1` además arma el reporte del día.

`cargarPlatos()` solo hace falta en la pestaña Relación. Hoy bloquea la hoja de Tabla.

### 3.4 Lo que hoy no explica los 8–10 s

- Índices de comandas de la Fase A1: el listado del día responde en decenas de milisegundos.
- Descarga del HTML en localhost: milisegundos.
- Cantidad actual de comandas del día: 11.
- Reescribir el kardex en otro lenguaje: el frío son ~2 s, no 8–10 s. El pico compartido es `/boucher`.

---

## 4. Rust u otra vía

**Recomendación:** acelerar primero JavaScript/Node, las consultas y el momento en que se pide cada dato.

Motivo: el servidor ya tiene los números del día en menos de 100 ms, salvo el kardex en frío (~2 s) y el listado completo de tickets (~5 s). Esos 5 s salen de leer, popular y serializar 1 394 documentos. Un servicio en Rust que haga el mismo `populate` y el mismo JSON de 31,5 MB seguiría tardando. El arreglo es dejar de mandar ese JSON al abrir la pantalla.

Rust o un worker nativo queda para **después**, y solo si al terminar las fases 1–3 el perfil sigue mostrando CPU alta en `armarLibro` / `kardexCarta`. En ese caso el recorte sería un cálculo de libro, no el HTML ni Alpine.

Orden recomendado:

1. Dejar de precargar tickets al abrir la página.
2. Recortar y paginar `GET /api/boucher`.
3. Quitar Tailwind CDN de Comandas y paralelizar su `init()`.
4. Sacar del arranque de Inventario lo que la hoja de Tabla no usa.
5. Recién entonces, si hace falta, partir los HTML gigantes o mover el libro a un cálculo más rápido.

---

## 5. Meta de velocidad

Medir con sesión iniciada, Chrome DevTools → Network, caché desactivada, periodo **Hoy**.

| Hito | Hoy (estimado con las mediciones) | Meta |
|---|---|---|
| Primera pintura de Comandas | cuerpo oculto hasta terminar `init()`, con `/boucher` en vuelo | < 1,0 s |
| Tabla de comandas usable | 8–10 s reportados | < 2,0 s |
| Hoja de inventario usable | 8–10 s reportados | < 2,5 s en frío; < 1,5 s en caliente |
| `GET /api/boucher` al abrir la página | 4,8–6,0 s / 31,5 MB | no se llama hasta abrir Ctrl+K |
| `GET /api/boucher` al buscar | historial completo | < 200 ms, página de 30–50 tickets |

Criterio de listo: tres recargas seguidas de cada pantalla, en la PC del panel, con Network abierto, sin `GET /api/boucher` hasta abrir la búsqueda, y con la tabla o la hoja visible dentro de la meta.

---

## 6. Fases

Cada fase se puede revertir sola. No empezar la siguiente si la anterior no baja el tiempo.

### Fase 0 — Confirmar en la PC del panel

Sin cambios de producto.

1. Entrar al panel, abrir DevTools → Network, desmarcar caché.
2. Recargar `comandas.html`. Anotar tiempo total, `DOMContentLoaded`, y la cascada: `/api/boucher`, `/api/comanda`, `/api/reportes/ventas`, Tailwind CDN, Alpine CDN.
3. Recargar `inventario.html`. Anotar `/api/boucher`, `/api/inventario/kardex`, `/api/platos`, `/api/inventario/movimientos`.
4. Repetir con periodo **Todas** en Comandas, para ver el costo de 1 451 documentos.

Verificación: la cascada muestra `/api/boucher` de varios MB y varios segundos en ambas pantallas.

### Fase 1 — Cosmos Search deja de cargar el historial al abrir

Archivos:

- `public/assets/js/cosmos-search.js`
- `src/controllers/boucherController.js`
- `src/repository/boucher.repository.js`
- `src/controllers/comandaController.js` (solo si se respeta `limit` en el listado usado por la búsqueda)
- `src/controllers/platoController.js` / `src/repository/plato.repository.js` (proyección liviana para búsqueda)

Cambios:

1. `init()` crea el modal y los atajos. `loadData()` se llama al abrir la paleta, una sola vez, o al primer tecleo.
2. `GET /api/boucher` acepta `limit`, `skip` y `q`. Tope por defecto: 40. `lean()` + proyección: número, mesa, mozo, total, fecha, estado. Sin `populate('comandas')` en el listado de búsqueda.
3. El mismo respeto de `limit` en los listados que Cosmos Search ya llama con `limit=50` / `limit=30`.
4. `GET /api/platos` para búsqueda: `lean()` y campos `nombre`, `precio`, `categoria`, `id`. El listado completo de Platos del panel puede seguir en su propia pantalla.

Verificación:

- Abrir Comandas e Inventario: Network **no** muestra `/api/boucher`.
- Ctrl+K: aparece una página corta de tickets, no 1 394.
- Buscar un número de ticket conocido sigue encontrándolo.
- `bouchers.html` sigue listando el historial; si esa pantalla usa el mismo `listarBouchers()`, se le da su propio listado paginado para no romper Caja.

Riesgo: `bouchers.html` u otra vista depende del array completo. Antes de cambiar el default de `GET /api/boucher`, revisar quién lo consume. Si Caja necesita el listado largo, el default paginado aplica solo cuando viene `limit` o `vista=busqueda`, y Cosmos Search pasa a usar ese modo. El camino más seguro: Cosmos Search deja de llamar `/boucher` al inicio **aunque** el endpoint siga igual; el recorte del endpoint va en el mismo paso si Caja ya pagina, o en un paso siguiente si Caja todavía pide todo.

### Fase 2 — Arranque de Comandas

Archivos:

- `public/comandas.html`
- `tailwind.comandas.config.js` (nuevo, igual criterio que inventario)
- `public/assets/css/tw-comandas.css` (nuevo, compilado)
- `package.json` (script `build:comandas-css`)
- `public/assets/js/shared.js` solo si el sidebar puede esperar a idle

Cambios:

1. Sustituir `cdn.tailwindcss.com` por `/assets/css/tw-comandas.css`.
2. Servir Alpine desde `/assets/vendor` o copiar el min.js al propio origen, igual que el CSS.
3. En `init()`, pasar a `Promise.all` lo independiente: `auth/me`, moneda, configuración, turnos. Luego `loadComandas()`. KPIs (`loadVentasTotales`) y plantilla se cargan después de pintar la tabla, o al abrir la pestaña Plantilla.
4. Quitar `x-cloak` del `body` cuando el shell ya puede verse; dejar el spinner de la tabla (`loading`).
5. En el listado del día, dejar de mandar `historialPlatos` si la fila no lo pinta. El detalle lo pide `GET /api/comanda/:id`.
6. Diferir chat, blendy y thinking-orbs hasta idle o hasta abrir Crear comanda / Crear reserva.

Verificación:

- La tabla del día aparece sin esperar plantilla ni KPI.
- El aspecto visual coincide con el CSS actual (mismas clases Tailwind).
- Crear comanda, ver detalle, imprimir y filtros del día siguen iguales.
- IGV: los totales siguen la regla de precios con 10,5 % incluido. No se toca esa cuenta en esta fase.

### Fase 3 — Arranque de Inventario

Archivos:

- `public/inventario.html`
- `src/repository/inventario.repository.js` solo si el frío de kardex sigue > 800 ms después de la fase 1
- `src/controllers/inventarioController.js` si el GET de kardex deja de escribir el reporte en la misma petición

Cambios:

1. En `init()`, la hoja de Tabla espera kardex + vista + mapas. `cargarPlatos()` y relaciones pasan a la pestaña Relación (`tabMontada.platos` ya existe).
2. Precargar kardex como ahora (`precargarKardex`), sin encadenar `cargarPlatos` delante.
3. Extraer `inventarioApp` a `/assets/js/inventarioApp.js` para que el HTML baje de ~1,9 MB. El navegador cachea el JS; hoy `inventario.html` va con `no-cache`.
4. Si el frío de `kardexCarta` sigue cerca de 2 s: no persistir el reporte del día dentro del GET de la hoja; dejar esa escritura en segundo plano, que el código ya hace en parte con `Reporte.findOneAndUpdate`.
5. Alpine local, igual que en Comandas.

Verificación:

- Primera visita del día: hoja con números, sin esperar Relación de platos.
- Segunda visita: kardex en caliente.
- Transformar, Stock, Gráfico y Relación siguen montándose al abrir cada pestaña.
- Queda, saldo e ingreso siguen saliendo del libro del servidor. No se recalcula la fórmula en el cliente.

### Fase 4 — Recortes de archivo, solo si la meta no se alcanza

1. Sacar de `comandas.html` los modales de reserva/comanda a plantillas `x-if` que se montan al abrir.
2. Partir `inventario.html` por pestaña ya diferida: el HTML de Transformar (~2 000 líneas) no hace falta parsearlo en el primer paint. Hoy el `x-if` evita inicializar Alpine; el parser igual lee el texto.
3. `GET /api/comanda` con periodo **Todas**: paginar o exigir rango de fechas.
4. Revisar `kardexCarta` con `explain` de Mongo si el frío sigue alto.

Fuera de esta fase: reescritura del panel a React/Vue, cambio de Mongo, servicio en Rust.

---

## 7. Archivos previstos

| Fase | Archivos |
|---|---|
| 1 | `public/assets/js/cosmos-search.js`, `src/repository/boucher.repository.js`, `src/controllers/boucherController.js`, y los listados de comandas/platos si se honra `limit` |
| 2 | `public/comandas.html`, `tailwind.comandas.config.js`, `tailwind.comandas.css`, `public/assets/css/tw-comandas.css`, `package.json`, `src/repository/comanda.repository.js` (proyección del listado) |
| 3 | `public/inventario.html`, `public/assets/js/inventarioApp.js`, `src/controllers/inventarioController.js` |
| 4 | mismos HTML, más paginación de `GET /api/comanda` |

`bouchers.html` entra en la fase 1 solo si consume `GET /api/boucher` sin paginar.

---

## 8. Fuera de alcance

- App de mozos, app de cocina y launcher.
- Cambiar fórmulas de Queda, IGV o correlativos.
- Rehacer el panel como SPA.
- Reescribir el backend en Rust en esta primera entrega.
- Optimizar todas las pantallas del dashboard, salvo el efecto compartido de Cosmos Search.

---

## 9. Riesgos

| Riesgo | Cómo se cubre |
|---|---|
| Caja o tickets dependen de `GET /api/boucher` completo | Revisar consumidores antes de paginar el default; Cosmos Search puede dejar de llamarlo aunque el endpoint siga igual un día |
| Tailwind compilado omite una clase dinámica de Comandas | El config debe leer `comandas.html` y las clases que arma el JS |
| Quitar `historialPlatos` del listado rompe un badge de la fila | Pintar la fila con y sin historial; el detalle sigue pidiendo el documento completo |
| Extraer `inventarioApp.js` rompe funciones globales que el HTML llama por nombre | El script nuevo se carga antes de Alpine, igual que hoy el bloque inline |
| El kardex en frío sigue en 2 s | Queda visible en la fase 0 y 3; no se tapa con la mejora de `/boucher` |

---

## 10. Orden de ejecución cuando se apruebe

1. Fase 0 en la PC del panel, con capturas de Network.
2. Fase 1. Medir otra vez las dos pantallas.
3. Si Comandas sigue > 2 s: fase 2.
4. Si Inventario sigue > 2,5 s: fase 3.
5. Fase 4 solo con el residual medido.

No mezclar en el mismo cambio el recorte de `/boucher` y la extracción de 19 000 líneas de Inventario. Así se ve qué bajó el tiempo.

---

## 11. Nota de cobertura

El grafo cubre `inventario.html`, `inventario.repository.js` y `shared.js`. `comandas.html`, `comanda.repository.js` y `comandaController.js` tenían metadatos cambiados: el análisis de esos archivos sale de leer el fuente. Las cifras de tiempo salen del servidor en marcha y de Mongo local, el 22 diciembre 2026.
