/**
 * ROLES MODEL
 * Modelo para roles personalizados del sistema
 */

const mongoose = require('mongoose');
const AutoIncrement = require('mongoose-sequence')(mongoose);

// Roles del sistema (no editables)
const ROLES_SISTEMA = ['admin', 'supervisor', 'cocinero', 'mozos', 'cajero'];

// Permisos fundamentales disponibles
const PERMISOS_FUNDAMENTALES = {
    // Backend/Dashboard - Gestión general
    'ver-mesas': { nombre: 'Ver Mesas', grupo: 'Backend/Dashboard', descripcion: 'Visualizar lista y estado de mesas' },
    'editar-mesas': { nombre: 'Editar Mesas', grupo: 'Backend/Dashboard', descripcion: 'Crear, modificar y eliminar mesas' },
    'juntar-separar-mesas': { nombre: 'Juntar y Separar Mesas', grupo: 'Backend/Dashboard', descripcion: 'Combinar varias mesas en un grupo y separarlas posteriormente' },
    'ver-platos': { nombre: 'Ver Platos', grupo: 'Backend/Dashboard', descripcion: 'Visualizar menú y lista de platos' },
    'editar-platos': { nombre: 'Editar Platos', grupo: 'Backend/Dashboard', descripcion: 'Crear, modificar y eliminar platos del menú' },
    'ver-areas': { nombre: 'Ver Áreas', grupo: 'Backend/Dashboard', descripcion: 'Visualizar áreas del restaurante' },
    'editar-areas': { nombre: 'Editar Áreas', grupo: 'Backend/Dashboard', descripcion: 'Crear, modificar y eliminar áreas' },
    'ver-clientes': { nombre: 'Ver Clientes', grupo: 'Backend/Dashboard', descripcion: 'Visualizar lista de clientes' },
    'editar-clientes': { nombre: 'Editar Clientes', grupo: 'Backend/Dashboard', descripcion: 'Crear, modificar y eliminar clientes' },
    'ver-mozos': { nombre: 'Ver Usuarios', grupo: 'Backend/Dashboard', descripcion: 'Visualizar lista de usuarios' },
    'editar-mozos': { nombre: 'Editar Usuarios', grupo: 'Backend/Dashboard', descripcion: 'Crear, modificar y eliminar usuarios' },
    'gestionar-roles': { nombre: 'Gestionar Roles', grupo: 'Backend/Dashboard', descripcion: 'Crear y asignar roles y permisos' },
    'ver-auditoria': { nombre: 'Ver Auditoría', grupo: 'Backend/Dashboard', descripcion: 'Acceder al registro de acciones del sistema' },
    'ver-reportes': { nombre: 'Ver Reportes', grupo: 'Backend/Dashboard', descripcion: 'Ver el módulo Reportes en el panel de gestión (ventas, platos, mozos, cocineros)' },
    'ver-inventario': { nombre: 'Ver Inventario', grupo: 'Backend/Dashboard', descripcion: 'Ver y anotar el inventario de platos (crudo y cocido) en el panel' },
    // Cierre de caja: división granular para control de acceso
    // - ver-cierre-caja: ver el módulo, historial, KPIs y la tabla de verificación de tickets
    // - ejecutar-cierre-caja: confirmar el cierre del período y revertirlo (con motivo de auditoría)
    // 'cierre-caja' se mantiene como alias legacy por compatibilidad (no usar en código nuevo)
    'ver-cierre-caja': { nombre: 'Ver Cierre de Caja', grupo: 'Backend/Dashboard', descripcion: 'Ver cierre de caja, historial, KPIs y verificar tickets antes del cierre' },
    'ejecutar-cierre-caja': { nombre: 'Ejecutar Cierre de Caja', grupo: 'Backend/Dashboard', descripcion: 'Confirmar el cierre de caja del período y revertirlo (exige motivo de auditoría)' },
    'cierre-caja': { nombre: 'Cierre de Caja (legacy)', grupo: 'Backend/Dashboard', descripcion: 'Alias legacy. Preferir ver-cierre-caja y ejecutar-cierre-caja' },
    'ver-notificaciones': { nombre: 'Ver Notificaciones', grupo: 'Backend/Dashboard', descripcion: 'Acceder al centro de notificaciones' },
    'publicar-noticias': { nombre: 'Publicar noticias', grupo: 'Backend/Dashboard', descripcion: 'Publicar y retirar las noticias del día en el panel' },
    'aplicar-descuentos': { nombre: 'Aplicar Descuentos', grupo: 'Backend/Dashboard', descripcion: 'Aplicar descuentos a comandas (dashboard y app mozos: monto en S/. o 100%)' },
    'crear-comandas-dashboard': { nombre: 'Crear Comandas (Dashboard)', grupo: 'Backend/Dashboard', descripcion: 'Crear comandas desde comandas.html; incluye opción Omitir pago (auto-pagado al entregar)' },
    'omitir-pago-comandas-dashboard': { nombre: 'Omitir Pago en Comandas (Dashboard)', grupo: 'Backend/Dashboard', descripcion: 'Permitir activar "Omitir pago" al crear comanda desde dashboard (auto-pagado al entregar)' },
    
    // App Mozos
    'crear-comandas': { nombre: 'Crear Comandas', grupo: 'App Mozos', descripcion: 'Crear nuevas comandas en App Mozos' },
    'editar-comandas': { nombre: 'Editar Comandas', grupo: 'App Mozos', descripcion: 'Modificar comandas existentes' },
    'eliminar-platos-comandas': { nombre: 'Eliminar Platos/Comandas', grupo: 'App Mozos', descripcion: 'Eliminar platos o comandas completas' },
    'procesar-pagos': { nombre: 'Procesar Pagos/Bouchers', grupo: 'App Mozos', descripcion: 'Generar bouchers y procesar pagos' },
    'asociar-clientes': { nombre: 'Asociar Clientes', grupo: 'App Mozos', descripcion: 'Vincular clientes a comandas' },
    // PLAN_RESERVAS_MOZOS_CAJA_KDS v1.1: reservas desde la barra de Inicio
    'crear-reservas-mozos': { nombre: 'Crear Reservas (App Mozos)', grupo: 'App Mozos', descripcion: 'Crear reservas desde el botón Reservar de la barra de Inicio' },
    'asignar-encargado-reserva': { nombre: 'Asignar Encargado de Reserva', grupo: 'App Mozos', descripcion: 'Elegir el cocinero encargado de una comanda reservada' },
    
    // App Cocina
    'ver-comandas-cocina': { nombre: 'Ver Comandas Cocina', grupo: 'App Cocina', descripcion: 'Ver comandas en App Cocina' },
    'cambiar-estados-platos': { nombre: 'Cambiar Estados Platos', grupo: 'App Cocina', descripcion: 'Marcar platos como preparando/listo/entregado' },
    'revertir-comandas': { nombre: 'Revertir Comandas', grupo: 'App Cocina', descripcion: 'Revertir platos de recoger, salió o entregado a pedido desde App Cocina' },
    'eliminar-platos-cocina': { nombre: 'Eliminar plato', grupo: 'App Cocina', descripcion: 'Quitar platos dejando al menos uno en la comanda, esté en espera, entregado o pagado. Queda en auditoría' },
    'eliminar-comandas-cocina': { nombre: 'Eliminar comanda', grupo: 'App Cocina', descripcion: 'Eliminar la comanda solo cuando no quedaría ningún plato, sea cual sea su estado' },
    'ver-vista-supervisor-cocina': { nombre: 'Vista Supervisor Cocina', grupo: 'App Cocina', descripcion: 'Acceder a la vista de supervisor en App Cocina (asignar cocineros, tomar/dejar platos)' },
    'asignacion-automatica-kds': { nombre: 'Asignación automática KDS', grupo: 'App Cocina', descripcion: 'Puede ser elegido en auto-asignación de platos (cocineros.html), igual que un cocinero' },
    'ver-boton-prioridad-kds': { nombre: 'Ver Botón de Prioridad', grupo: 'App Cocina', descripcion: 'Visualizar el botón de prioridad en los 3 tableros KDS del app de cocina' },
    'entregar-plato-entero-kds': { nombre: 'Entregar plato entero', grupo: 'App Cocina', descripcion: 'Botón "Entregar plato entero": con la marca absoluta (config cocina, default ON) confirma finalizar, salida y entrega al comensal en un paso; el mozo solo ve Entregado' },
    'utilidad-supervisor': { nombre: 'Utilidad de Supervisor', grupo: 'App Cocina', descripcion: 'Permite actuar como supervisor en App Cocina: finalizar, entregar, tomar o liberar platos/comandas tomadas por otros cocineros' },
    'ver-cocina-completo': { nombre: 'Ver Cocina Completo', grupo: 'App Cocina', descripcion: 'Acceder al monitor de cocina completo (solo lectura, todas las estaciones)' },
    'ver-cocina-personalizado': { nombre: 'Ver Cocina Personalizado', grupo: 'App Cocina', descripcion: 'Acceder a monitores de cocina filtrados por vista personalizada (TVs por estacion)' },
    'desplegar-monitores-cocina': { nombre: 'Desplegar Monitores Cocina', grupo: 'App Cocina', descripcion: 'Abrir y gestionar ventanas de monitores en multiples televisores de cocina' },
    'administrar-vistas-cocina': { nombre: 'Administrar Vistas de Cocina', grupo: 'App Cocina', descripcion: 'Crear, editar y eliminar Vistas de Cocina y asignarlas a pantallas desde el dashboard' },
    // PLAN_RESERVAS_MOZOS_CAJA_KDS v1.1: tab KDS Reservadas
    'ver-reservas-kds': { nombre: 'Ver Reservas en KDS', grupo: 'App Cocina', descripcion: 'Ver el tab de comandas reservadas programadas en el KDS' },

    // App Mozos — Panel de Gestión
    // PLAN OBLIGAR_ORDEN_ASIGNACION_KDS_SUPERVISOR: pantalla de peticiones/solicitudes (p. ej. Solicitar Orden desde cocina)
    'ver-panel-gestion-mozos': { nombre: 'Ver Panel de Gestión', grupo: 'App Mozos', descripcion: 'Acceder al Panel de Gestión en App Mozos (peticiones/solicitudes de otros usuarios, p. ej. Solicitar Orden desde cocina)' },

    // Mensajería interna + voz
    'ver-mensajes': { nombre: 'Ver Mensajes', grupo: 'Mensajería', descripcion: 'Abrir inbox y canales de mensajería' },
    'enviar-mensajes': { nombre: 'Enviar Mensajes', grupo: 'Mensajería', descripcion: 'Enviar mensajes de texto en DM y canales permitidos' },
    'enviar-mensajes-voz': { nombre: 'Enviar Mensajes de Voz', grupo: 'Mensajería', descripcion: 'Grabar y enviar notas de voz' },
    'enviar-anuncios': { nombre: 'Enviar Anuncios', grupo: 'Mensajería', descripcion: 'Enviar broadcasts/anuncios a roles o todos' },
    'gestionar-canales-mensajes': { nombre: 'Gestionar Canales de Mensajes', grupo: 'Mensajería', descripcion: 'Crear, editar y archivar canales; asignar miembros' },
    'forzar-prioridad-mensajes': { nombre: 'Forzar Prioridad de Mensajes', grupo: 'Mensajería', descripcion: 'Asignar prioridad urgente o critica a mensajes' },
    'ver-mensajes-todos': { nombre: 'Ver Todos los Mensajes', grupo: 'Mensajería', descripcion: 'Supervisión: ver hilos de todo el personal (compliance)' },

    // Caja / facturación: un permiso por grupo del menú
    'caja-inicio': { nombre: 'Caja: inicio', grupo: 'Caja', descripcion: 'Dashboard, notificaciones y alertas' },
    'caja-cobro': { nombre: 'Caja: cobro', grupo: 'Caja', descripcion: 'Punto de venta' },
    'caja-comprobantes': { nombre: 'Caja: comprobantes', grupo: 'Caja', descripcion: 'Ver y emitir comprobantes, resumen diario y contingencia' },
    'caja-guias': { nombre: 'Caja: guías', grupo: 'Caja', descripcion: 'Guías de remisión y empresas de transporte' },
    'caja-caja': { nombre: 'Caja: caja', grupo: 'Caja', descripcion: 'Caja chica y turnos' },
    'caja-cobranzas': { nombre: 'Caja: cobranzas', grupo: 'Caja', descripcion: 'Cuentas por cobrar y por pagar' },
    'caja-compras': { nombre: 'Caja: compras', grupo: 'Caja', descripcion: 'Compras y proveedores' },
    'caja-catalogo': { nombre: 'Caja: catálogo', grupo: 'Caja', descripcion: 'Clientes, productos, categorías, unidades, kardex y tienda' },
    'caja-reportes': { nombre: 'Caja: reportes', grupo: 'Caja', descripcion: 'Rankings y consolidado' },
    'caja-contabilidad': { nombre: 'Caja: contabilidad', grupo: 'Caja', descripcion: 'Libros, detallados y SIRE' },
    'caja-administracion': { nombre: 'Caja: administración', grupo: 'Caja', descripcion: 'Empresa, series, perfil, usuarios, sucursales, bancos y condiciones de pago' },
    'caja-proveedor': { nombre: 'Caja: proveedor', grupo: 'Caja', descripcion: 'Administración del proveedor del sistema' }
};

// Reglas fundamentales disponibles
// Las reglas actúan como restricciones de comportamiento acompañando a los permisos
const REGLAS_FUNDAMENTALES = {
    // App Cocina
    'solo-ultima-comanda-buscador': { nombre: 'Solo verá la última comanda del buscador de platos', grupo: 'App Cocina', descripcion: 'En el app de cocina, al buscar un plato, en lugar de mostrar todas las comandas que lo contienen, solo se mostrará la comanda más antigua con ese plato' },
    // Comandas (dashboard). Se asigna por usuario: el rol Admin lo comparten varias personas.
    'ocultar-cuadro-ventas-comandas': { nombre: 'Ocultar cuadro de ventas en Comandas', grupo: 'Comandas', descripcion: 'En Comandas, el cuadro de ventas totales, total visto, ticket promedio, tickets, tickets mesa y tickets llevar empieza oculto. Un toque en el cuadro lo revela y otro lo vuelve a ocultar.' }
};

// Cajero = mismos permisos que supervisor, más ver/ejecutar cierre de caja.
const PERMISOS_SUPERVISOR = [
    'ver-mesas', 'editar-mesas', 'juntar-separar-mesas', 'ver-platos', 'editar-platos', 'ver-areas', 'editar-areas',
    'ver-clientes', 'editar-clientes', 'ver-mozos', 'ver-auditoria',
    'ver-notificaciones', 'crear-comandas', 'editar-comandas',
    'procesar-pagos', 'asociar-clientes', 'ver-comandas-cocina', 'aplicar-descuentos',
    'crear-comandas-dashboard',
    'cambiar-estados-platos', 'revertir-comandas', 'eliminar-platos-cocina', 'eliminar-comandas-cocina',
    'ver-vista-supervisor-cocina', 'asignacion-automatica-kds', 'ver-boton-prioridad-kds', 'entregar-plato-entero-kds', 'utilidad-supervisor',
    'ver-cocina-completo', 'ver-cocina-personalizado', 'desplegar-monitores-cocina', 'administrar-vistas-cocina',
    'crear-reservas-mozos', 'asignar-encargado-reserva', 'ver-reservas-kds',
    'ver-mensajes', 'enviar-mensajes', 'enviar-mensajes-voz', 'enviar-anuncios',
    'gestionar-canales-mensajes', 'ver-mensajes-todos',
    'publicar-noticias'
];
const PERMISOS_EXCLUSIVOS_CAJA = ['ver-cierre-caja', 'ejecutar-cierre-caja'];

const PERMISOS_POR_ROL_SISTEMA = {
    admin: Object.keys(PERMISOS_FUNDAMENTALES),
    supervisor: PERMISOS_SUPERVISOR,
    cocinero: [
        'ver-platos', 'ver-comandas-cocina', 'cambiar-estados-platos', 'revertir-comandas',
        'ver-cocina-completo', 'ver-cocina-personalizado', 'asignacion-automatica-kds',
        // PLAN_RESERVAS_MOZOS_CAJA_KDS v1.1: ver tab Reservadas
        'ver-reservas-kds',
        // Mensajería: cocinero puede leer, escribir y enviar voz (prioridad normal)
        'ver-mensajes', 'enviar-mensajes', 'enviar-mensajes-voz'
    ],
    mozos: [
        'ver-mesas', 'ver-platos', 'ver-clientes', 'crear-comandas', 'editar-comandas',
        'asociar-clientes',
        // PLAN_RESERVAS_MOZOS_CAJA_KDS v1.1: reservas desde la barra de Inicio
        'crear-reservas-mozos', 'asignar-encargado-reserva',
        // Mensajería: mozo puede leer, escribir y enviar voz (prioridad normal)
        'ver-mensajes', 'enviar-mensajes', 'enviar-mensajes-voz'
    ],
    cajero: [...PERMISOS_SUPERVISOR, ...PERMISOS_EXCLUSIVOS_CAJA]
};

// Reglas por defecto para roles del sistema
const REGLAS_POR_ROL_SISTEMA = {
    admin: [],
    supervisor: [],
    cocinero: [],
    mozos: [],
    cajero: []
};

const rolesSchema = new mongoose.Schema({
    rolId: { type: Number, unique: true },
    nombre: { 
        type: String, 
        required: true, 
        unique: true,
        lowercase: true,
        trim: true
    },
    nombreDisplay: { 
        type: String, 
        required: true 
    },
    descripcion: { 
        type: String, 
        default: '' 
    },
    permisos: [{ 
        type: String, 
        enum: Object.keys(PERMISOS_FUNDAMENTALES) 
    }],
    reglas: [{
        type: String,
        enum: Object.keys(REGLAS_FUNDAMENTALES),
        default: []
    }],
    esSistema: { 
        type: Boolean, 
        default: false 
    },
    activo: { 
        type: Boolean, 
        default: true 
    },
    color: {
        type: String,
        default: 'st-libre'
    },
    creadoPor: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'mozos'
    }
}, { 
    timestamps: true 
});

rolesSchema.plugin(AutoIncrement, { inc_field: 'rolId' });

// Índices
rolesSchema.index({ esSistema: 1 });
// nombre ya tiene unique:true en el campo (índice implícito)

const roles = mongoose.model('roles', rolesSchema);

module.exports = roles;
module.exports.ROLES_SISTEMA = ROLES_SISTEMA;
module.exports.PERMISOS_FUNDAMENTALES = PERMISOS_FUNDAMENTALES;
module.exports.PERMISOS_POR_ROL_SISTEMA = PERMISOS_POR_ROL_SISTEMA;
module.exports.REGLAS_FUNDAMENTALES = REGLAS_FUNDAMENTALES;
module.exports.REGLAS_POR_ROL_SISTEMA = REGLAS_POR_ROL_SISTEMA;
