    function inventarioApp() {
      let arrastreFila = null;
      let campoTecladoTransformar = null;
      let fmtYmdLima = null;
      let fmtHoraLima = null;
      const ymdLima = (instante) => {
        if (!fmtYmdLima) fmtYmdLima = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' });
        return fmtYmdLima.format(instante);
      };
      const horaLima = (instante) => {
        if (!fmtHoraLima) {
          fmtHoraLima = new Intl.DateTimeFormat('en-GB', {
            timeZone: 'America/Lima', hour: '2-digit', hourCycle: 'h23'
          });
        }
        return Number(fmtHoraLima.format(instante));
      };
      return {
        activeTab: 'tabla',
        tabMontada: { transformar: false, grafico: false, stock: false, platos: false },
        relCuerpoListo: false,
        cartaRelacionVisibles: 30,
        vistaConfiguradorPlatos: 'estudio',
        familiaFiltroRelacion: 'todas',
        categoriaCartaFiltroRelacion: 'todas',
        productosYPlatosModalAbierto: false,
        productoModalDestino: '',
        busquedaModalProdPlatos: '',
        familiaModalProdPlatos: 'todas',
        filtroEstadoModalProdPlatos: 'todos',
        estadoVisualRelacion: 1,
        productoRelacionId: 'pechuga',
        busquedaProductoRelacion: '',
        busquedaProductoEscrita: '',
        busquedaCartaRelacion: '',
        busquedaCartaEscrita: '',
        mapaSemanticoSeleccionadoId: 'pollo-fresco',
        forzarSinMapaRelacion: false,
        panelCrearProductoInline: false,
        tablaActiva: 1,
        nombresTablas: { '1': 'Tabla 1', '2': 'Tabla 2' },
        nombresTablasForm: { '1': 'Tabla 1', '2': 'Tabla 2' },
        destinoNuevoProducto: 1,
        t2: {
          cargado: false, cargando: false, error: '', productos: [], filas: [],
          busqueda: '', familia: 'todas', periodo: 'hoy', desde: '', hasta: '',
          rangoCargado: null, edicion: null, detalle: null, guardando: false, guardandoProducto: false,
          productoEditando: null, sembrando: false, recargar: false, nuevaFamilia: 'otros',
          nuevaPresentacion: '', nuevaUnidad: 'und', nuevoMinimo: 0,
          solicitudKardex: 0, recetas: [], recetasCargadas: false, recetaCargando: false, recetaGuardando: false,
          recetaError: '', recetaPlato: '', recetaFiltroClave: '', recetaModal: null, recetaLineas: [], recetaBusqueda: '',
          recetaInsumoNuevo: '', recetaSiguienteLinea: 0
        },
        // Ingreso / Descargue grupal de la Tabla 2 (un lote = varias líneas en un solo guardado).
        ig: {
          abierto: false, cerrando: false, modo: 'ingreso', vista: 'cargar', proveedorId: '', busqueda: '', familia: 'todas',
          cantidades: {}, motivo: '', guardando: false, error: '', ok: '', clavesError: [], tiembla: [], pulso: false,
          animarLista: false, queda: {}, proveedores: [], proveedoresCargados: false, lotes: [], lotesCargando: false,
          solicitudLotes: 0, revirtiendo: '', sonido: true,
          prov: { id: '', nombre: '', claves: {}, busqueda: '', guardando: false }
        },
        panelVincularManualInline: false,
        ultimaRelacionModificadaId: null,
        ultimoProductoModificadoId: null,
        _relAnimTimer: null,
        _vistaRelCache: null,
        _normCache: new Map(),
        showCrearProductoModal: false,
        crearProductoError: '',
        nuevoProductoForm: {
          nombre: '',
          clave: '',
          claveEditada: false,
          unidad: 'unid',
          grupo: 'carnes',
          materiaPrima: false,
          tieneCocido: true,
          reservaClave: '',
          modoTransformacion: 'ninguno',
          mapaExistenteId: 'pollo-fresco',
          rolEnMapaExistente: 'corte',
          factorExistente: 1,
          mapaNuevoNombre: '',
          mapaNuevoTipo: 'despiece',
          cortes: [{ nombre: '', clave: '', factor: 2 }],
          platos: []
        },
        showVincularPlatoModal: false,
        vincularModalForm: {
          rubro: '',
          filtro: '',
          plato: '',
          cantidad: 1,
          complemento: ''
        },
        sidebarOpen: false,
        paginaScrolleada: false,
        puedeScrollPagina: false,
        pageTitle: 'Inventario',
        mostrarSaldoYConteo: false,
        mostrarDiferencia: false,
        mostrarEstado: false,
        mostrarCorreccion: false,
        mostrarMasMenosIngreso: false,
        mostrarTransformacion: false,
        mostrarPatoFresco: false,
        mostrarPolloFresco: false,
        filasOcultasTabla: {},
        filtroEnStock: '',
        // false: el ingreso del filete de pollo no muestra los otros productos y platos del grupo.
        mostrarOtrosFileteIngreso: false,
        mostrarEncabezadoMapa: false,
        mostrarIngresosTransformar: true,
        // false: el ícono Ingreso de los cuadros grupales de platos de pecho, pierna y octavo queda oculto.
        mostrarIngresosPlatosGrupo: false,
        // Transformar de arroz blanco y verde: true se llena en kg, false en porciones (como antes).
        arrozEnKg: true,
        // Marcado: transformar 10 pollos o patos deja esos 10 en 0.
        frescoTransformadoEnCero: true,
        compactView: false,
        soundEnabled: true,
        busqueda: '',
        busquedaEscrita: '',
        ordenHoja: 'personalizado',
        ordenPersonal: [],
        perfilesOrden: [],
        nombrePerfilOrden: '',
        tamLetras: 13,
        tamNumeros: 17,
        tamImpresion: 100,
        modalImpresion: false,
        tamLetrasTransformar: 20,
        tamNumerosTransformar: 20,
        tamLetrasT2: 13,
        tamNumerosT2: 17,
        t2FamiliaColors: {},
        t2FamiliasExtra: [],
        t2FamiliasNombres: {},
        t2Admin: {
          abierto: false,
          pestana: 'insumos',
          busqueda: '',
          familiaFiltro: 'todas',
          formNuevo: { nombre: '', familia: 'otros', unidad: 'und', presentacion: '', stockMinimo: 0 },
          nuevaFamiliaNombre: '',
          editandoFamiliaId: null,
          editandoFamiliaNombre: ''
        },
        entradaPolloFresco: 0,
        entradaTirasPanceta: 0,
        entradaPiezasPanceta: 0,
        mensajeOrdenHoja: '',
        grupoPachamancas: { id: 'pachamancas', nombre: 'Pachamancas', open: true, staggerKey: 1, nota: 'Pollo, pecho, carne, carnero, cerdo y humita' },
        configMenuOpen: false,
        showConversionesModal: false,
        showTransformacionModal: false,
        transformacionInfo: null,
        salidaTransformarId: '',
        salidaTransformarEntrada: false,
        salidaTransformarReporte: null,
        showSaldoRealModal: false,
        saldoRealInfo: null,
        cargandoDatosTabla: true,
        filaResaltadaId: '',
        filaReveladaTabla: '',
        tabConfig: 'colores',
        stockMozos: { mostrar: false, vinculos: [], busquedaPlato: '', busquedaProd: '', familia: 'todas', platoId: '', clave: '', abreviatura: '', estilo: 'inline', conAbreviatura: false, cero: 'rojo', guardando: false, error: '' },
        stockCocina: { filas: [], busqueda: '', familia: 'todas', familias: [], error: '' },
        stockPersonal: {
          superficies: [
            { id: 'comandas', nombre: 'Ver comandas' },
            { id: 'monitor', nombre: 'Monitor de cocina' },
            { id: 'mozos', nombre: 'Mozos' }
          ],
          config: null, usuarios: [], cargando: false, guardando: false, estado: '', error: ''
        },
        stockMozosItems: [],
        stockMozosFamilias: [],
        filtroColoresTexto: '',
        filtroCategoria: 'todos',
        familiaTransformar: 'todos',
        familiasTabla: [
          { id: 'todos', etiqueta: 'Todos' },
          { id: 'pollo', etiqueta: '🍗 Pollo' },
          { id: 'pato', etiqueta: '🦆 Pato' },
          { id: 'panceta', etiqueta: '🥓 Panceta' },
          { id: 'carnes', etiqueta: '🥩 Carnes' },
          { id: 'pescados', etiqueta: '🐟 Pescados' },
          { id: 'carnero', etiqueta: '🍖 Carnero' },
          { id: 'arroz', etiqueta: '🍚 Arroces' },
          { id: 'bebidas', etiqueta: '🥤 Bebidas' },
          { id: 'pachamanca', etiqueta: '🍲 Pachamanca' },
        ],
        paletaRapidaColor: '#14141f',
        showNuevoPlatoModal: false,
        nuevoPlatoForm: {
          nombre: '',
          categoria: 'POLLO - CARNES',
          complemento: '',
          rubro: 'Filete',
          cantidad: 1
        },
        showEditarRelacionModal: false,
        editarRelacionForm: {
          id: null,
          rubro: '',
          plato: '',
          complemento: '',
          cantidad: 1,
          unidadNota: ''
        },
        showCountModal: false,
        toastMessage: '',
        comprobacionCarnero: null,
        transformWarning: '',
        editorMapasAbierto: false,
        editorModo: 'lista',
        mapaEsNuevo: false,
        mapas: [],
        mapasCargados: false,
        mapaDraft: null,
        editorError: '',
        relacionError: '',
        configError: '',
        guardandoConfig: false,
        nuevoAderezoNombre: '',
        updatedRows: {},
        uiAudioClip: null,

        // Grupos de Inventario Tabla con staggerKey para animar el staggered fade-in al desplegar
        tableGroups: [
          { id: 'pollo', nombre: 'Pollo fresco', open: true, staggerKey: 1, nota: '' },
          { id: 'pato', nombre: 'Pato fresco', open: true, staggerKey: 1, nota: '1 fresco = 2 pechugas y 2 piernas' },
          { id: 'panceta', nombre: 'Panceta', open: true, staggerKey: 1, nota: 'Panceta entera y trozos anotados a mano' },
          { id: 'carnes', nombre: 'Grupo Carnes', open: true, staggerKey: 1, nota: '', sinDatos: true },
          { id: 'pescados', nombre: 'Pescados', open: true, staggerKey: 1, nota: 'Mariscos, trucha y pieza de pescado. Cada uno entra directo' },
          { id: 'carnero', nombre: 'Carnero', open: true, staggerKey: 1, nota: 'Seco de carnero solo pasa de crudo a cocido' },
          { id: 'arroz', nombre: 'Arroz crudo', open: true, staggerKey: 1, nota: '1 crudo nace 8 blanco, 6 verde + pato, o beata según su factor' },
          { id: 'gaseosas', nombre: 'Gaseosas', open: true, staggerKey: 1, nota: '', sinDatos: true },
          { id: 'licores', nombre: 'Licores', open: true, staggerKey: 1, nota: '', sinDatos: true },
          { id: 'bebidas', nombre: 'Bebidas', open: true, staggerKey: 1, nota: 'Aguas de la carta', sinDatos: true }
        ],

        arbolPollo: {
          id: 'pollo_fresco',
          nombre: 'Pollo fresco',
          open: true,
          children: [
            {
              id: 'pechuga',
              nombre: 'Pecho de Pollo',
              open: true,
              children: [
                { id: 'pollo_lena', nombre: 'Pecho Leña', plato: true },
                { id: 'mix_lena_pecho', nombre: 'Mix leña pecho', plato: true },
                { id: 'sandwich', nombre: 'Sandwich', plato: true },
                { id: 'pecho_pachamanca', nombre: 'Pecho pachamanca', plato: true }
              ]
            },
            {
              id: 'filete',
              nombre: 'Filete de pollo',
              open: true,
              children: [
                { id: 'milanesa', nombre: 'Milanesa de pollo', plato: true },
                { id: 'filete_junior', nombre: 'Filete junior', plato: true },
                { id: 'chi_pollo_bbq', nombre: 'Chi. pollo a la BBQ', plato: true },
                { id: 'chi_pollo_acevichada', nombre: 'Chi. pollo acevichada', plato: true },
                { id: 'chicharron_pollo', nombre: 'Chicharrón de pollo', plato: true },
                { id: 'salt_pollo', nombre: 'Lomo saltado de pollo', plato: true },
                { id: 'chaufa_pollo', nombre: 'Chaufa de pollo', plato: true }
              ]
            },
            {
              id: 'pierna',
              nombre: 'Pierna de Pollo',
              open: true,
              children: [
                { id: 'pollo_pachamanca', nombre: 'Pollo pachamanca pierna', plato: true },
                { id: 'pierna_lena', nombre: 'Pierna a la leña', plato: true },
                { id: 'pollada', nombre: 'Pollada', alias: 'pollada-pierna', plato: true },
                { id: 'cuarto_lena_pierna', nombre: '1/4 pollo a la leña', plato: true },
                { id: 'mix_lena_pierna', nombre: 'Mix leña pierna', plato: true }
              ]
            },
            {
              id: 'octavo_pollo',
              nombre: 'Octavo de pollo',
              open: true,
              children: [
                { id: 'arroz_con_pollo', nombre: 'Arroz con pollo', plato: true },
                { id: 'pollo_olla', nombre: 'Pollo a la olla', plato: true },
                { id: 'caldo_pollo', nombre: 'Caldo de pollo', plato: true }
              ]
            },
            { id: 'pollo_baby', nombre: 'Pollo Baby', open: true }
          ]
        },

        arbolesGrupo: {
          pato: {
            id: 'pato_fresco',
            nombre: 'Pato fresco',
            open: true,
            children: [
              { id: 'pechuga_pato', nombre: 'Pecho de Pato' },
              { id: 'pierna_pato', nombre: 'Pierna de pato' }
            ]
          },
          panceta: {
            id: 'panceta',
            nombre: 'Panceta',
            open: true,
            children: [
              { id: 'tira_panceta', nombre: 'Tira de panceta' },
              { id: 'trozo_panceta', nombre: 'Pieza de panceta', children: [
                { id: 'chancho_lena', nombre: 'Chancho a la leña', plato: true },
                { id: 'chancho_lena_bbq', nombre: 'Chancho a la leña BBQ', plato: true }
              ] }
            ]
          },
          carnero: {
            id: 'seco_carnero',
            nombre: 'Seco de carnero',
            open: true,
            children: []
          },
          arroz: {
            id: 'arroz',
            nombre: 'Arroz crudo',
            open: true,
            children: [
              { id: 'arroz_blanco', nombre: 'Arroz blanco' },
              { id: 'arroz_verde', nombre: 'Arroz verde + Pato' },
              { id: 'arroz_beata', nombre: 'Arroz Beata' },
              { id: 'arroz_rio_lindo', nombre: 'Arroz Rio lindo' }
            ]
          }
        },

        bosquesGrupo: {
          pescados: [
            { id: 'mariscos', nombre: 'Mariscos', open: true },
            { id: 'trucha_entera', nombre: 'Trucha entera', open: true },
            { id: 'filete_trucha', nombre: 'Filete de trucha', open: true },
            { id: 'pieza_pescado', nombre: 'Pieza de pescado', open: true }
          ]
        },

        historialLocal: [],
        descuadreAbierto: false,
        descuadreGuardando: '',
        descuadresOmitidos: {},
        ventaEspecialAbierta: false,
        ventaEspecial: {
          tab: 'platos',
          busqueda: '',
          familia: 'todas',
          motivo: '',
          guardando: false,
          cantidadesProducto: {},
          cantidadesPlato: {},
          modoTipoProducto: {},
          corteProducto: {},
          cortePlato: {},
          modoIngredientePlato: {},
          saboresPlato: {}
        },
        eventos: [
          { id: 'evento_pollo', clave: 'evento-pollo', origenId: 'pollo_fresco', origenClave: 'pollo-origen', nombre: 'Pollo Evento', origen: 'Pollo fresco', disponible: 0, apartar: '', usar: '' },
          { id: 'evento_carne', clave: 'evento-carne', origenId: 'carne_bistec', origenClave: 'bisteck', nombre: 'Carne Evento', origen: 'Carne Bistec', disponible: 0, apartar: '', usar: '' },
          { id: 'evento_arroz', clave: 'evento-arroz', origenId: 'arroz', origenClave: 'arroz', nombre: 'Arroz Evento', origen: 'Arroz crudo', disponible: 0, apartar: '', usar: '' },
          { id: 'evento_papa', clave: 'evento-papa', origenId: 'papas', origenClave: 'papas', nombre: 'Papa Evento', origen: 'Papas', disponible: 0, apartar: '', usar: '' }
        ],
        transPescado: [
          { origen: 'Pescado Tollo', destino: 'Chicharrón de pescado', ingresada: 0, obtenida: 0 },
          { origen: 'Pescado Perico o ojo de uva', destino: 'Ceviche', ingresada: 0, obtenida: 0 }
        ],

        // Configuración activa
        config: {
          factorPiernasPorFresco: 2,
          factorPechugasPorFresco: 2,
          factorFiletesPorPechuga: 1,
          factorFiletesPorPierna: '', // Vacío por defecto
          factorCarneroPachamanca: 1,
          factorArrozBlanco: 8,
          factorArrozVerde: 6,
          factorArrozBeata: 1,
          factorArrozRioLindo: 1,
          aderezos: [
            { id: 'pollada', nombre: 'Pollada', aceptaPierna: true, aceptaPechuga: false },
            { id: 'pollo_pachamanca', nombre: 'Pollo pachamanca pierna', aceptaPierna: true, aceptaPechuga: false },
            { id: 'pollo_lena', nombre: 'Pecho Leña', aceptaPierna: false, aceptaPechuga: true },
            { id: 'mix_lena_pecho', nombre: 'Mix leña pecho', aceptaPierna: false, aceptaPechuga: true },
            { id: 'milanesa', nombre: 'Milanesa de pollo', aceptaPierna: false, aceptaPechuga: false },
            { id: 'filete_junior', nombre: 'Filete junior', aceptaPierna: false, aceptaPechuga: false },
            { id: 'chi_pollo_bbq', nombre: 'Chi. pollo a la BBQ', aceptaPierna: false, aceptaPechuga: false },
            { id: 'chi_pollo_acevichada', nombre: 'Chi. pollo acevichada', aceptaPierna: false, aceptaPechuga: false },
            { id: 'chicharron_pollo', nombre: 'Chicharrón de pollo', aceptaPierna: false, aceptaPechuga: false },
            { id: 'salt_pollo', nombre: 'Lomo saltado de pollo', aceptaPierna: false, aceptaPechuga: false },
            { id: 'chaufa_pollo', nombre: 'Chaufa de pollo', aceptaPierna: false, aceptaPechuga: false },
            { id: 'pierna_lena', nombre: 'Pierna a la leña', aceptaPierna: true, aceptaPechuga: false },
            { id: 'sandwich', nombre: 'Sandwich', aceptaPierna: false, aceptaPechuga: true },
            { id: 'pecho_pachamanca', nombre: 'Pecho pachamanca', aceptaPierna: false, aceptaPechuga: true }
          ],
          relaciones: [
            { id: 1, rubro: 'Filete de pollo', plato: 'Filete de pollo + papas fritas + arroz + ensalada', complemento: 'POLLO - CARNES (A31)', cantidad: 1, unidadNota: 'filete' },
            { id: 20, rubro: 'Caldo de pollo', plato: 'Caldo de pollo', complemento: 'Sale de Octavo de pollo. Solo crudo', cantidad: 1, unidadNota: 'octavo' },
            { id: 21, rubro: 'Arroz con pollo', plato: 'Arroz con pollo', complemento: 'Sale de Octavo de pollo', cantidad: 1, unidadNota: 'octavo' },
            { id: 22, rubro: 'Pollo a la olla', plato: 'Pollo a la olla', complemento: 'Sale de Octavo de pollo', cantidad: 1, unidadNota: 'octavo' },
            { id: 23, rubro: 'Octavo de pollo', plato: 'Arroz con pollo', complemento: '1 octavo. 2 octavos restan 1 pecho o 1 pierna', cantidad: 1, unidadNota: 'octavo' },
            { id: 24, rubro: 'Octavo de pollo', plato: 'Pollo a la olla', complemento: '1 octavo. 2 octavos restan 1 pecho o 1 pierna', cantidad: 1, unidadNota: 'octavo' },
            { id: 25, rubro: 'Octavo de pollo', plato: 'Caldo de pollo', complemento: '1 octavo. Solo crudo. 2 octavos restan 1 pecho o 1 pierna', cantidad: 1, unidadNota: 'octavo' },
            { id: 2, rubro: 'Filete de pollo', plato: 'Filete junior + papas fritas', complemento: 'PORCIONES - ADICIONALES (U342)', cantidad: 0.5, unidadNota: 'filete' },
            { id: 3, rubro: 'Pecho de Pollo', plato: 'Chicharrón de pollo a la BBQ + arroz + papas fritas', complemento: 'POLLO - CARNES', cantidad: 1, unidadNota: 'pechuga' },
            { id: 4, rubro: 'Pecho a la Leña', plato: '1/4 pollo a la leña', complemento: 'Parte pecho', cantidad: 1, unidadNota: 'pecho' },
            { id: 11, rubro: 'Pecho a la Leña', plato: 'Mix a la leña', complemento: 'Parte pecho', cantidad: 1, unidadNota: 'pecho' },
            { id: 12, rubro: 'Pierna a la leña', plato: '1/4 pollo a la leña', complemento: 'Parte pierna. Solo cocido', cantidad: 1, unidadNota: 'pierna' },
            { id: 13, rubro: 'Pierna a la leña', plato: 'Mix a la leña', complemento: 'Parte pierna. Solo cocido', cantidad: 1, unidadNota: 'pierna' },
            { id: 5, rubro: 'Pollo pachamanca pierna', plato: 'Pachamanca 1 sabor', complemento: 'Sabor: Pollo', cantidad: 1, unidadNota: 'pieza de Pollo pachamanca pierna' },
            { id: 6, rubro: 'Papas', plato: 'Filete de pollo + papas fritas + arroz + ensalada', complemento: 'Guarnición: papa fritas', cantidad: 1, unidadNota: 'papa fritas' },
            { id: 8, rubro: 'Papas', plato: '1/4 pollo + papas fritas + ensalada', complemento: 'Guarnición: papa fritas', cantidad: 1, unidadNota: 'papa fritas' },
            { id: 9, rubro: 'Tamal de chancho', plato: 'Tamal Chancho + zarza criolla', complemento: 'Producto de inventario', cantidad: 1, unidadNota: 'tamal' },
            { id: 91, rubro: 'Tamal de pollo', plato: 'Tamal Pollo + Zarza criolla', complemento: 'Producto de inventario', cantidad: 1, unidadNota: 'tamal' },
            { id: 14, rubro: 'Humita', plato: 'Humita', complemento: 'Producto de inventario', cantidad: 1, unidadNota: 'humita' },
            { id: 19, rubro: 'Carne Bistec', plato: 'Bistec', complemento: 'Producto de inventario', cantidad: 1, unidadNota: 'bistec' },
            { id: 15, rubro: 'Humita', plato: 'Pachamanca 1 sabor', complemento: '1 humita, da igual la pieza', cantidad: 1, unidadNota: 'humita' },
            { id: 16, rubro: 'Humita', plato: 'Pachamanca 2 sabores', complemento: '2 humitas, da igual la pieza', cantidad: 2, unidadNota: 'humita' },
            { id: 17, rubro: 'Humita', plato: 'Pachamanca 3 sabores', complemento: '3 humitas, da igual la pieza', cantidad: 3, unidadNota: 'humita' },
            { id: 18, rubro: 'Humita', plato: 'Pachamanca 4 sabores', complemento: '4 humitas, da igual la pieza', cantidad: 4, unidadNota: 'humita' },
            { id: 10, rubro: 'Gaseosas', plato: 'Gaseosa', complemento: 'Producto de inventario', cantidad: 1, unidadNota: 'gaseosa' }
          ]
        },

        draftConfig: {
          factorPiernasPorFresco: 2,
          factorPechugasPorFresco: 2,
          factorFiletesPorPechuga: 1,
          factorFiletesPorPierna: '',
          factorCarneroPachamanca: 1,
          factorArrozBlanco: 8,
          factorArrozVerde: 6,
          factorArrozBeata: 1,
          factorArrozRioLindo: 1,
          aderezos: [],
          relaciones: []
        },

        // Estado del cuadro Transformar
        tecladoTransformar: { etiqueta: '', etiquetaMonto: 'Cantidad', cantidad: '', decimales: false, error: '', formula: null, motivo: '' },
        deudaLupa: null,
        motivoIngresoPendiente: '',
        despiece: {
          frescos: 10,
          ingresoCorte: { pechuga: 0, pierna: 0 },
          piernasAFilete: 0,
          pechugasAFilete: 6,
          platosFilete: { filete_junior: 0, milanesa: 0 },
          octavos: { pechugas: 0, piernas: 0 },
          platosOctavo: { arroz_con_pollo: 0, pollo_olla: 0, caldo_pollo: 0 },
          aderezos: {
            pollo_pachamanca: { piernas: 4, pechugas: 0 },
            pollo_lena: { piernas: 0, pechugas: 0 },
            mix_lena_pecho: { piernas: 0, pechugas: 0 },
            pollada: { piernas: 2, pechugas: 0 },
            menu: { piernas: 0, pechugas: 1 },
            sandwich: { piernas: 0, pechugas: 0 }
          },
          pancetasSalen: 1,
          tirasUsadas: 0,
          trozosPanceta: 12,
          pescadosUsados: 0,
          piezasPescado: 0,
          potasUsadas: 0,
          piezasPota: 0,
          carneroSalen: 3,
          arrozCrudo: 0,
          arrozBlanco: 0,
          arrozVerde: 0,
          arrozPato: 0,
          arrozChaufa: 0,
          arrozMariscos: 0,
          dinamico: {}
        },

        rows: [],

        platosCarta: [
          { clave: 'A1', codigo: 'A1', nombre: 'Pachamanca a la Olla', categoria: 'PACHAMANCA', complemento: '' },
          { clave: 'A2', codigo: 'A2', nombre: 'Pachamanca 3 sabores', categoria: 'PACHAMANCA', complemento: 'Sabores (máx. 3): Pollo, Chancho, Res · Guarniciones (máx. 1): Tamal' },
          { clave: 'A3', codigo: 'A3', nombre: 'Pachamanca 2 sabores', categoria: 'PACHAMANCA', complemento: 'Sabores (máx. 2): Pollo, Chancho, Res · Guarniciones (máx. 1): Tamal' },
          { clave: 'A4', codigo: 'A4', nombre: 'Pachamanca 1 sabor', categoria: 'PACHAMANCA', complemento: 'Sabores (máx. 1): Pollo, Chancho, Res' },
          { clave: 'A5', codigo: 'A5', nombre: 'Pachamanca de Cordero', categoria: 'PACHAMANCA', complemento: '' },
          { clave: 'A20', codigo: 'A20', nombre: '1 Pollo + papas fritas + ensalada + gaseosa 1.5 L', categoria: 'POLLO A LA LEÑA', complemento: 'Guarnición (máx. 1): Papa Fritas, Arroz chaufa · Presas (máx. 4): Pierna, Pecho · Bebida (máx. 1): Inca Kola, Coca-Cola' },
          { clave: 'A21', codigo: 'A21', nombre: '1 Pollo + papas fritas + ensalada', categoria: 'POLLO A LA LEÑA', complemento: 'Guarnición (máx. 1): Papa Fritas, Arroz chaufa · Presas (máx. 4): Pierna, Pecho' },
          { clave: 'A22', codigo: 'A22', nombre: '1/2 Pollo + papas fritas + ensalada', categoria: 'POLLO A LA LEÑA', complemento: 'Guarnición (máx. 1): Papa Fritas, Arroz chaufa · Presas (máx. 2): Pierna, Pecho' },
          { clave: 'A23', codigo: 'A23', nombre: '1/4 pollo + papas fritas + ensalada', categoria: 'POLLO A LA LEÑA', complemento: 'Guarnición (máx. 1): Papa Fritas, Arroz chaufa · Presa (máx. 1): Pierna, Pecho' },
          { clave: 'A24', codigo: 'A24', nombre: 'Mostrito (1/4 pollo + papas + arroz chaufa)', categoria: 'POLLO A LA LEÑA', complemento: 'Presa (máx. 1): Pierna, Pecho' },
          { clave: 'A25', codigo: 'A25', nombre: '1/2 Pollo + papas + arroz chaufa + ensalada + 1 L chicha', categoria: 'POLLO A LA LEÑA', complemento: 'Guarnición (máx. 2): Papa Fritas, Arroz chaufa · Presas (máx. 2): Pierna, Pecho' },
          { clave: 'A26', codigo: 'A26', nombre: 'Pollo Familiar (1 pollo + papas + arroz chaufa + 1/4 pollo + gaseosa 1.5 L)', categoria: 'POLLO A LA LEÑA', complemento: 'Guarnición (máx. 2): Papa Fritas, Arroz chaufa · Presas (máx. 5): Pierna, Pecho · Bebida (máx. 1): Inca Kola, Coca-Cola' },
          { clave: 'A31', codigo: 'A31', nombre: 'Filete de pollo + papas fritas + arroz + ensalada', categoria: 'POLLO - CARNES', complemento: 'Guarniciones (máx. 2): Papa Fritas, Arroz' },
          { clave: 'A32', codigo: 'A32', nombre: 'Milanesa con arroz + papas fritas + ensalada', categoria: 'POLLO - CARNES', complemento: 'Guarniciones (máx. 2): Arroz, Papa Fritas' },
          { clave: 'A33', codigo: 'A33', nombre: 'Fuente de Chicharron de pollo', categoria: 'POLLO - CARNES', complemento: '' },
          { clave: 'A34', codigo: 'A34', nombre: 'Chicharron de pollo chico', categoria: 'POLLO - CARNES', complemento: 'Guarnición (máx. 2): Papa Fritas, Yuca, Plátano frito' },
          { clave: 'A35', codigo: 'A35', nombre: 'Chicharrón de pollo a la BBQ + arroz + papas fritas', categoria: 'POLLO - CARNES', complemento: 'Guarniciones (máx. 2): Arroz, Papa Fritas' },
          { clave: 'A36', codigo: 'A36', nombre: 'Chicharron de pollo acevichada + arroz + papa frita', categoria: 'POLLO - CARNES', complemento: 'Guarniciones (máx. 2): Arroz, Papa Fritas' },
          { clave: 'A37', codigo: 'A37', nombre: 'Pollada + papas doradas + arroz + ensalada', categoria: 'POLLO - CARNES', complemento: 'Guarnición (máx. 2): Papa Fritas, Arroz · Presa (máx. 1): Pierna, Pecho' },
          { clave: 'A38', codigo: 'A38', nombre: '1/2 Panceta de chancho a la leña + papas doradas + choclo + ensalada', categoria: 'POLLO - CARNES', complemento: 'Guarnición (máx. 1): Papa Fritas, Arroz chaufa' },
          { clave: 'A39', codigo: 'A39', nombre: 'Panceta de chancho a la leña + papas doradas + plátano + ensalada', categoria: 'POLLO - CARNES', complemento: 'Guarnición (máx. 1): Papa Fritas, Arroz chaufa' },
          { clave: 'A40', codigo: 'A40', nombre: 'Costillar de chancho a la leña a la BBQ + papas fritas + arroz + ensalada', categoria: 'POLLO - CARNES', complemento: 'Guarniciones (máx. 2): Papa Fritas, Arroz' },
          { clave: 'A41', codigo: 'A41', nombre: 'Bisteck a lo pobre', categoria: 'POLLO - CARNES', complemento: 'Guarniciones (máx. 3): Papa Fritas, Plátano frito, Huevo frito · Término de carne (máx. 1): Bien cocido, Tres cuartos, Jugoso' },
          { clave: 'A42', codigo: 'A42', nombre: 'Chuleta a lo pobre', categoria: 'POLLO - CARNES', complemento: 'Guarniciones (máx. 3): Papa Fritas, Plátano frito, Huevo frito' },
          { clave: 'A43', codigo: 'A43', nombre: 'Chuleta a la parrilla + papas fritas + arroz + ensalada', categoria: 'POLLO - CARNES', complemento: 'Guarniciones (máx. 2): Papa Fritas, Arroz' },
          { clave: 'A44', codigo: 'A44', nombre: 'Bisteck a la parrilla + papas fritas + arroz + ensalada', categoria: 'POLLO - CARNES', complemento: 'Guarniciones (máx. 2): Papa Fritas, Arroz · Término de carne (máx. 1): Bien cocido, Tres cuartos, Jugoso' },
          { clave: 'A45', codigo: 'A45', nombre: 'Parrilla familiar', categoria: 'POLLO - CARNES', complemento: '' },
          { clave: 'A46', codigo: 'A46', nombre: '1 kilo de chancho a la leña + papas doradas + ensalada', categoria: 'POLLO - CARNES', complemento: '' },
          { clave: 'A47', codigo: 'A47', nombre: 'Seco de cordero con frejoles y arroz', categoria: 'CRIOLLOS', complemento: '' },
          { clave: 'A48', codigo: 'A48', nombre: 'Arroz con pato a la chiclayana', categoria: 'CRIOLLOS', complemento: 'Presa (máx. 1): Pierna, Pecho' },
          { clave: 'A49', codigo: 'A49', nombre: 'Lomo saltado de res', categoria: 'CRIOLLOS', complemento: 'Guarniciones (máx. 2): Papa Fritas, Arroz' },
          { clave: 'A50', codigo: 'A50', nombre: 'Lomo saltado de pollo', categoria: 'CRIOLLOS', complemento: 'Guarniciones (máx. 2): Papa Fritas, Arroz' },
          { clave: 'A51', codigo: 'A51', nombre: 'Lomo saltado a lo pobre', categoria: 'CRIOLLOS', complemento: 'Guarniciones (máx. 3): Papa Fritas, Plátano frito, Huevo frito' },
          { clave: 'A52', codigo: 'A52', nombre: 'Fetuccini a la huancaina con lomo saltado', categoria: 'CRIOLLOS', complemento: '' },
          { clave: 'A53', codigo: 'A53', nombre: 'Tallarin saltado de carne', categoria: 'CRIOLLOS', complemento: '' },
          { clave: 'A54', codigo: 'A54', nombre: 'Tallarin saltado de pollo', categoria: 'CRIOLLOS', complemento: '' },
          { clave: 'A55', codigo: 'A55', nombre: 'Tacu tacu con lomo fino al jugo', categoria: 'CRIOLLOS', complemento: 'Término de carne (máx. 1): Bien cocido, Tres cuartos, Jugoso' },
          { clave: 'A64', codigo: 'A64', nombre: 'Arroz chaufa de pollo', categoria: 'CHAUFAS', complemento: '' },
          { clave: 'A65', codigo: 'A65', nombre: 'Arroz chaufa de carne', categoria: 'CHAUFAS', complemento: '' },
          { clave: 'A66', codigo: 'A66', nombre: 'Arroz chaufa de chancho a la leña', categoria: 'CHAUFAS', complemento: '' },
          { clave: 'A67', codigo: 'A67', nombre: 'Arroz chaufa salvaje', categoria: 'CHAUFAS', complemento: '' },
          { clave: 'A68', codigo: 'A68', nombre: 'Arroz chaufa 3 sabores', categoria: 'CHAUFAS', complemento: '' },
          { clave: 'A69', codigo: 'A69', nombre: 'Aeropuerto de pollo', categoria: 'CHAUFAS', complemento: '' },
          { clave: 'A70', codigo: 'A70', nombre: 'Aeropuerto de carne', categoria: 'CHAUFAS', complemento: '' },
          { clave: 'A71', codigo: 'A71', nombre: 'Chaufa con chicharron de pollo', categoria: 'CHAUFAS', complemento: '' },
          { clave: 'A72', codigo: 'A72', nombre: 'Chaufa con chancho a la leña', categoria: 'CHAUFAS', complemento: '' },
          { clave: 'A73', codigo: 'A73', nombre: 'Ceviche de pescado', categoria: 'PESCADOS Y MARISCOS', complemento: 'Picante (máx. 1): Normal, Bajo picante, Picante, Sin ají' },
          { clave: 'A74', codigo: 'A74', nombre: 'Ceviche mixto', categoria: 'PESCADOS Y MARISCOS', complemento: 'Picante (máx. 1): Normal, Bajo picante, Picante, Sin ají' },
          { clave: 'A75', codigo: 'A75', nombre: 'Ceviche de chicharrón de pota', categoria: 'PESCADOS Y MARISCOS', complemento: 'Picante (máx. 1): Normal, Bajo picante, Picante, Sin ají' },
          { clave: 'A76', codigo: 'A76', nombre: 'Leche de tigre', categoria: 'PESCADOS Y MARISCOS', complemento: 'Picante (máx. 1): Normal, Bajo picante, Sin ají' },
          { clave: 'A77', codigo: 'A77', nombre: 'Jalea Mixta personal', categoria: 'PESCADOS Y MARISCOS', complemento: '' },
          { clave: 'A78', codigo: 'A78', nombre: 'Jalea Mixta familiar', categoria: 'PESCADOS Y MARISCOS', complemento: '' },
          { clave: 'A79', codigo: 'A79', nombre: 'Arroz con mariscos', categoria: 'PESCADOS Y MARISCOS', complemento: '' },
          { clave: 'A80', codigo: 'A80', nombre: 'Chicharron de pescado', categoria: 'PESCADOS Y MARISCOS', complemento: '' },
          { clave: 'A81', codigo: 'A81', nombre: 'Chicharron de pota', categoria: 'PESCADOS Y MARISCOS', complemento: '' },
          { clave: 'A82', codigo: 'A82', nombre: 'Sudado de pescado', categoria: 'PESCADOS Y MARISCOS', complemento: '' },
          { clave: 'A83', codigo: 'A83', nombre: 'Parihuela', categoria: 'PESCADOS Y MARISCOS', complemento: '' },
          { clave: 'A84', codigo: 'A84', nombre: 'Duo marino', categoria: 'PESCADOS Y MARISCOS', complemento: '' },
          { clave: 'A85', codigo: 'A85', nombre: 'Trio marino', categoria: 'PESCADOS Y MARISCOS', complemento: '' },
          { clave: 'A86', codigo: 'A86', nombre: 'Ronda marina', categoria: 'PESCADOS Y MARISCOS', complemento: '' },
          { clave: 'A87', codigo: 'A87', nombre: 'Ceviche de trucha', categoria: 'TRUCHA', complemento: 'Picante (máx. 1): Normal, Bajo picante, Picante, Sin ají' },
          { clave: 'A88', codigo: 'A88', nombre: 'Trucha frita + papas doradas + arroz + ensalada', categoria: 'TRUCHA', complemento: 'Guarniciones (máx. 2): Papa Fritas, Arroz' },
          { clave: 'A89', codigo: 'A89', nombre: 'Chicharron de trucha + papas doradas + ensalada', categoria: 'TRUCHA', complemento: '' },
          { clave: 'A90', codigo: 'A90', nombre: 'Sudado de trucha', categoria: 'TRUCHA', complemento: '' },
          { clave: 'A91', codigo: 'A91', nombre: 'Trucha a la parrilla', categoria: 'TRUCHA', complemento: '' },
          { clave: 'A118', codigo: 'A118', nombre: 'Pan con Chicharrón', categoria: 'SÁNDWICHES', complemento: '' },
          { clave: 'A119', codigo: 'A119', nombre: 'Pan con Pollo', categoria: 'SÁNDWICHES', complemento: '' },
          { clave: 'A132', codigo: 'A132', nombre: 'Salchipapa clasica', categoria: 'PORCIONES - ADICIONALES', complemento: '' },
          { clave: 'A133', codigo: 'A133', nombre: 'Porcion de arroz', categoria: 'PORCIONES - ADICIONALES', complemento: '' },
          { clave: 'A134', codigo: 'A134', nombre: 'Porcion de papa frita', categoria: 'PORCIONES - ADICIONALES', complemento: '' },
          { clave: 'A135', codigo: 'A135', nombre: 'Porcion de ensalada', categoria: 'PORCIONES - ADICIONALES', complemento: '' },
          { clave: 'A136', codigo: 'A136', nombre: 'Porcion de cancha', categoria: 'PORCIONES - ADICIONALES', complemento: '' },
          { clave: 'A137', codigo: 'A137', nombre: 'Tamal', categoria: 'PORCIONES - ADICIONALES', complemento: '' },
          { clave: 'A138', codigo: 'A138', nombre: 'Humita', categoria: 'PORCIONES - ADICIONALES', complemento: '' },
          { clave: 'A146', codigo: 'A146', nombre: 'Gaseosa personal', categoria: 'BEBIDAS CON GAS', complemento: 'Sabor (máx. 1): Inca Kola, Coca-Cola, Sprite, Fanta · Temperatura (máx. 1): Helada, Sin helar' },
          { clave: 'A147', codigo: 'A147', nombre: 'Gaseosa 1 litro', categoria: 'BEBIDAS CON GAS', complemento: 'Sabor (máx. 1): Inca Kola, Coca-Cola · Temperatura (máx. 1): Helada, Sin helar' },
          { clave: 'A148', codigo: 'A148', nombre: 'Gaseosa 1.5 L', categoria: 'BEBIDAS CON GAS', complemento: 'Sabor (máx. 1): Inca Kola, Coca-Cola · Temperatura (máx. 1): Helada, Sin helar' },
          { clave: 'A149', codigo: 'A149', nombre: 'Gaseosa 3 L', categoria: 'BEBIDAS CON GAS', complemento: 'Sabor (máx. 1): Inca Kola, Coca-Cola · Temperatura (máx. 1): Helada, Sin helar' },
          { clave: 'A150', codigo: 'A150', nombre: 'Gaseosa Gordita', categoria: 'BEBIDAS CON GAS', complemento: 'Temperatura (máx. 1): Helada, Sin helar' },
          { clave: 'A151', codigo: 'A151', nombre: 'Gaseosa Jumbo', categoria: 'BEBIDAS CON GAS', complemento: 'Temperatura (máx. 1): Helada, Sin helar' },
          { clave: 'A152', codigo: 'A152', nombre: 'Agua mineral con gas', categoria: 'BEBIDAS CON GAS', complemento: 'Temperatura (máx. 1): Helada, Sin helar' },
          { clave: 'A153', codigo: 'A153', nombre: 'Agua mineral sin gas', categoria: 'BEBIDAS CON GAS', complemento: 'Temperatura (máx. 1): Helada, Sin helar' },
          { clave: 'U342', codigo: 'U342', nombre: 'Filete junior + papas fritas', categoria: 'PORCIONES - ADICIONALES', complemento: '' },
          { clave: 'T643', codigo: 'T643', nombre: 'Milanesa junior + papas fritas', categoria: 'PORCIONES - ADICIONALES', complemento: '' }
        ],

        nuevaRelacion: {
          plato: 'Filete de pollo + papas fritas + arroz + ensalada',
          complemento: '',
          rubro: 'Filete',
          cantidad: 1
        },

        relGroupOpen: {
          'Filete': true,
          'Pollo leña': true,
          'Pollo pachamanca pierna': true
        },

        countForm: {
          rowId: 'pollo_fresco',
          tipo: 'crudo',
          valor: 0
        },
        rowBgColors: {},
        auditoriaCargando: false,
        showAuditoriaModal: false,
        auditoriaRow: null,
        auditoriaMovs: [],
        auditoriaResumen: null,
        auditoriaFiltroMiembro: 'todos',
        auditoriaVerFamilia: false,
        auditoriaFiltroPeriodo: 'hoy',
        auditoriaFiltroTipo: 'todos',
        auditoriaFiltroClase: 'todos',
        auditoriaFechaDesde: '',
        auditoriaFechaHasta: '',
        nuevoAjusteForm: { abierto: false, tipo: 'crudo', cantidad: -1, motivo: '' },
        editarStock: { abierto: false, id: '', nombre: '', tieneCocido: false, soloCocido: false, octavo: false, cortes: false, grupo: false, lineas: [], crudo: 0, cocido: 0, pecho: 0, pierna: 0, pechoAntes: 0, piernaAntes: 0, realAntes: 0, separados: true, motivo: '', error: '', guardando: false },

        claveDeFila: {
          pollo_fresco: 'pollo-origen',
          pierna: 'pierna-pollo',
          pechuga: 'pechuga-pollo',
          filete: 'filete',
          octavo_pollo: 'octavo-pollo',
          arroz_con_pollo: 'arroz-pollo',
          pollo_olla: 'pollo-olla',
          caldo_pollo: 'caldo-pollo',
          filete_pollo: 'filete',
          filete_junior: 'filete',
          pollo_pachamanca: 'pachamanca-pollo',
          pollo_lena: 'pollo-lena',
          pollo_baby: 'pollo-baby',
          mix_lena_pecho: 'pollo-lena',
          sandwich: 'sandwiches',
          pierna_lena: 'pierna-lena',
          pollada: 'pollada',
          menu: 'menu',
          menu_pecho: 'menu-pecho',
          menu_pierna: 'menu-pierna',
          chi_pollo_bbq: 'chi-pollo-bbq',
          chi_pollo_acevichada: 'chi-pollo-acevichada',
          chicharron_pollo: 'chicharron-pollo',
          salt_pollo: 'salt-pollo',
          chaufa_pollo: 'chaufa-pollo',
          milanesa: 'milanesa',
          panceta: 'panceta',
          trozo_panceta: 'trozo-panceta',
          tira_panceta: 'tira-panceta',
          pieza_pescado: 'pieza-pescado',
          mariscos: 'mariscos',
          pieza_pota: 'pieza-pota',
          chicharron_chancho: 'chicharron-chancho',
          cuy: 'cuy',
          chancho_lena: 'chancho-lena',
          chancho_lena_bbq: 'chancho-lena-bbq',
          carne_bistec: 'bisteck',
          lomo_fino: 'lomo-fino',
          carne_pachamanca: 'pachamanca-res',
          cerdo_pachamanca: 'pachamanca-chancho',
          carne_guiso: 'carne-guiso',
          trucha_entera: 'trucha',
          filete_trucha: 'filete-trucha',
          carnero: 'carnero',
          yuca: 'yuca',
          frugos_15: 'frugos-1-5l',
          pizza_30: 'pizza-30x30',
          pizza_20: 'pizza-20x20',
          carnero_pachamanca: 'pachamanca-cordero',
          seco_carnero: 'seco-cordero',
          pecho_pachamanca: 'pachamanca-pollo-pecho',
          arroz: 'arroz',
          arroz_blanco: 'arroz-blanco',
          arroz_verde: 'arroz-verde',
          arroz_beata: 'arroz-beata',
          arroz_rio_lindo: 'arroz-rio-lindo',
          papas: 'papas',
          tamal_chancho: 'tamal-chancho',
          tamal_pollo: 'tamal-pollo',
          humita: 'humita',
          delicias: 'delicias',
          helados: 'helados',
          hotdog: 'hotdog',
          gaseosas: 'gaseosas',
          pato_fresco: 'pato',
          pechuga_pato: 'pechuga-pato',
          pierna_pato: 'pierna-pato'
        },

        leerTablaActiva() {
          try {
            this.tablaActiva = localStorage.getItem('inventario-tabla-activa') === '2' ? 2 : 1;
          } catch (e) {
            this.tablaActiva = 1;
          }
        },

        cambiarTabla(numero) {
          const tabla = Number(numero) === 2 ? 2 : 1;
          this.tablaActiva = tabla;
          try {
            localStorage.setItem('inventario-tabla-activa', String(tabla));
          } catch (e) {}
          if (tabla === 2 && !this.t2.cargado) this.cargarTabla2();
          // El selector existe en las dos vistas; el botón pulsado queda oculto y el foco caería al <body>.
          this.$nextTick(() => {
            const btn = [...document.querySelectorAll('[data-tabla-btn="' + tabla + '"]')].find((b) => b.offsetParent !== null);
            if (btn && document.activeElement !== btn) btn.focus();
          });
        },

        async cargarNombresTablas() {
          try {
            const data = await this.api('/inventario/tablas');
            this.nombresTablas = { '1': data.nombres && data.nombres['1'] || 'Tabla 1', '2': data.nombres && data.nombres['2'] || 'Tabla 2' };
            this.nombresTablasForm = { ...this.nombresTablas };
          } catch (e) {
            this.configError = e.message || 'No se pudieron cargar los nombres de las tablas.';
          }
        },

        async guardarNombresTablas() {
          this.configError = '';
          try {
            const data = await this.api('/inventario/tablas', {
              method: 'PUT',
              body: JSON.stringify({ nombres: this.nombresTablasForm })
            });
            this.nombresTablas = { ...data.nombres };
            this.nombresTablasForm = { ...data.nombres };
            this.toastMessage = 'Nombres guardados.';
          } catch (e) {
            this.configError = e.message || 'No se pudieron guardar los nombres de las tablas.';
          }
        },

        fechaAyerTabla2() {
          return this.diaOffset(this.fechaHoy(), -1);
        },

        rangoTabla2() {
          const hoy = this.fechaHoy();
          if (this.t2.periodo === 'ayer') return { desde: this.fechaAyerTabla2(), hasta: this.fechaAyerTabla2() };
          if (this.t2.periodo === 'rango') return { desde: this.t2.desde || hoy, hasta: this.t2.hasta || this.t2.desde || hoy };
          return { desde: hoy, hasta: hoy };
        },

        queryTabla2(clave) {
          const rango = this.rangoTabla2();
          const params = new URLSearchParams({ desde: rango.desde, hasta: rango.hasta });
          if (clave) params.set('clave', clave);
          return params.toString();
        },

        columnasCierreTabla2() {
          return 2 + Number(this.mostrarDiferencia) + Number(this.mostrarEstado);
        },

        columnasTabla2() {
          return 5 + Number(this.mostrarCorreccion) + this.columnasCierreTabla2();
        },

        ventaTotalTabla2(fila) {
          return this.redondear3((fila.venta || 0) + fila.salida);
        },

        ingresoPositivoTabla2(fila) {
          return this.redondear3(fila.ingreso + Math.max(0, fila.correccion));
        },

        egresoTabla2(fila) {
          return this.redondear3(this.ventaTotalTabla2(fila) - Math.min(0, fila.correccion));
        },

        estadoTabla2(fila) {
          if (fila.queda <= 0) return 'Crítico';
          return fila.queda <= fila.stockMinimo ? 'Bajo' : 'Normal';
        },

        rangoVigenteTabla2() {
          const rango = this.rangoTabla2();
          const cargado = this.t2.rangoCargado;
          return this.t2.cargado && !this.t2.cargando && !this.t2.error &&
            cargado?.desde === rango.desde && cargado.hasta === rango.hasta;
        },

        puedeEditarMovimientoTabla2(clase) {
          if (this.t2.guardando || !this.rangoVigenteTabla2()) return false;
          return clase === 'conteo' ? this.rangoTabla2().hasta <= this.fechaHoy() : this.t2.periodo === 'hoy';
        },

        exportarTabla2CSV() {
          const filas = this.filasTabla2Visibles();
          if (!this.rangoVigenteTabla2() || !filas.length) return;
          const columnas = [
            ['Insumo', (fila) => [fila.nombre, fila.presentacion, fila.unidad].filter(Boolean).join(' · ')],
            ['Saldo ant.', (fila) => fila.saldoAnterior],
            ['Ingreso', (fila) => fila.ingreso]
          ];
          if (this.mostrarCorreccion) columnas.push(['Corrección', (fila) => fila.correccion]);
          columnas.push(
            ['Ingreso total', (fila) => fila.ingresoTotal],
            ['Descargas', (fila) => this.ventaTotalTabla2(fila)],
            ['Saldo', (fila) => fila.queda],
            ['Saldo real', (fila) => fila.saldoReal]
          );
          if (this.mostrarDiferencia) columnas.push(['Diferencia', (fila) => fila.diferencia]);
          if (this.mostrarEstado) columnas.push(['Estado', (fila) => this.estadoTabla2(fila)]);
          const escapar = (valor) => {
            let texto = String(valor ?? '');
            if (typeof valor === 'string' && /^[\s]*[=+@-]/.test(texto)) texto = "'" + texto;
            return '"' + texto.replace(/"/g, '""') + '"';
          };
          const csv = [
            columnas.map(([titulo]) => escapar(titulo)).join(','),
            ...filas.map((fila) => columnas.map(([, valor]) => escapar(valor(fila))).join(','))
          ].join('\r\n');
          const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' }));
          const enlace = document.createElement('a');
          const { desde, hasta } = this.rangoTabla2();
          enlace.href = url;
          enlace.download = 'inventario-tabla2-' + desde + (desde === hasta ? '' : '_' + hasta) + '.csv';
          enlace.click();
          setTimeout(() => URL.revokeObjectURL(url), 0);
        },

        // ===== Ingreso / Descargue grupal (Tabla 2) =====
        // Igual que api(), pero el error conserva status y claves: el 409 marca las líneas que no pasan.
        async apiIg(path, opts) {
          const res = await fetch('/api' + path, {
            ...opts,
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + this.token() }
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            throw Object.assign(new Error(data.error || 'No se pudo completar'), {
              status: res.status, claves: Array.isArray(data.claves) ? data.claves : []
            });
          }
          return data;
        },

        abrirIngresoGrupal() {
          let sonido = true;
          try { sonido = localStorage.getItem('inventario-ig-sonido') !== '0'; } catch (e) { /* sin almacenamiento: queda encendido */ }
          Object.assign(this.ig, {
            modo: 'ingreso',
            abierto: true, cerrando: false, vista: 'cargar', busqueda: '', familia: 'todas', cantidades: {}, motivo: '',
            error: '', ok: '', clavesError: [], tiembla: [], animarLista: true, sonido
          });
          clearTimeout(this._igAnimTimer);
          this._igAnimTimer = setTimeout(() => { this.ig.animarLista = false; }, 700);
          this.$nextTick(() => document.getElementById('ig-buscar')?.focus());
          this.cargarQuedaHoyIg().catch(() => {});
          this.cargarProveedoresIg();
          this.cargarLotesIg();
        },

        hayEscritoIg() {
          return Object.keys(this.ig.cantidades).length > 0 || !!this.ig.motivo.trim() || (!this.ig.prov.id && !!this.ig.prov.nombre.trim());
        },

        pedirCerrarIg() {
          if (!this.ig.abierto || this.ig.cerrando || this.ig.guardando) return;
          if (this.hayEscritoIg() && !window.confirm('Hay cantidades o motivo escritos. ¿Cerrar sin guardar?')) return;
          this.ig.cerrando = true;
          setTimeout(() => {
            Object.assign(this.ig, { abierto: false, cerrando: false, cantidades: {}, motivo: '', error: '', ok: '', clavesError: [] });
            this.ig.prov = { id: '', nombre: '', claves: {}, busqueda: '', guardando: false };
            document.getElementById('btn-ingreso-grupal')?.focus();
          }, 150);
        },

        // Foco atrapado: Tab y Shift+Tab dan la vuelta dentro del modal.
        atraparFocoIg(e) {
          const caja = document.querySelector('.ig-modal');
          if (!caja) return;
          const focos = [...caja.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
            .filter((el) => el.tabIndex !== -1 && el.getClientRects().length);
          if (!focos.length) return;
          const i = focos.indexOf(document.activeElement);
          if (i === -1 || (e.shiftKey && i === 0) || (!e.shiftKey && i === focos.length - 1)) {
            e.preventDefault();
            focos[e.shiftKey ? focos.length - 1 : 0].focus();
          }
        },

        cambiarModoIg(modo) {
          this.ig.modo = modo;
          this.ig.clavesError = [];
          this.ig.error = '';
        },

        alternarSonidoIg() {
          this.ig.sonido = !this.ig.sonido;
          try { localStorage.setItem('inventario-ig-sonido', this.ig.sonido ? '1' : '0'); } catch (e) { /* sin almacenamiento */ }
        },

        // Tonos cortos con Web Audio: sin archivos. Si el navegador bloquea el audio, no pasa nada.
        sonarIg(tipo) {
          if (!this.ig.sonido) return;
          try {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (!Ctx) return;
            // Fuera del estado de Alpine: un AudioContext envuelto en Proxy falla al llamarlo.
            const ctx = window.__igAudioCtx || (window.__igAudioCtx = new Ctx());
            if (ctx.state === 'suspended') ctx.resume();
            const notas = { ingreso: [[660, 'sine'], [880, 'sine']], salida: [[392, 'sine'], [294, 'sine']], error: [[165, 'triangle']] }[tipo] || [];
            const t0 = ctx.currentTime + 0.01;
            notas.forEach(([frecuencia, forma], i) => {
              const inicio = t0 + i * 0.09;
              const fin = inicio + (tipo === 'error' ? 0.26 : 0.18);
              const osc = ctx.createOscillator();
              const vol = ctx.createGain();
              osc.type = forma;
              osc.frequency.setValueAtTime(frecuencia, inicio);
              vol.gain.setValueAtTime(0.0001, inicio);
              vol.gain.exponentialRampToValueAtTime(0.06, inicio + 0.015);
              vol.gain.exponentialRampToValueAtTime(0.001, fin);
              osc.connect(vol).connect(ctx.destination);
              osc.onended = () => { osc.disconnect(); vol.disconnect(); };
              osc.start(inicio);
              osc.stop(fin + 0.02);
            });
          } catch (e) { /* audio bloqueado: falla en silencio */ }
        },

        // Queda de hoy: reutiliza el kardex cargado cuando llega a hoy y no se requiere actualizarlo.
        async cargarQuedaHoyIg(forzar = false) {
          const hoy = this.fechaHoy();
          const filas = !forzar && this.t2.rangoCargado?.hasta === hoy ? this.t2.filas
            : ((await this.apiIg('/inventario/t2/kardex?' + new URLSearchParams({ desde: hoy, hasta: hoy }))).filas || []);
          this.ig.queda = Object.fromEntries((filas || []).map((f) => [f.clave, Number(f.queda)]));
        },

        quedaIg(clave) {
          const q = this.ig.queda[clave];
          return Number.isFinite(q) ? q : null;
        },

        cantidadIg(clave) {
          const n = Number(String(this.ig.cantidades[clave] ?? '').trim().replace(',', '.'));
          return Number.isFinite(n) && n > 0 && n <= 1000000 ? this.redondear3(n) : 0;
        },

        fijarCantidadIg(clave, valor) {
          const texto = String(valor ?? '').trim();
          if (texto === '') delete this.ig.cantidades[clave];
          else this.ig.cantidades[clave] = texto;
          if (this.ig.clavesError.includes(clave)) {
            this.ig.clavesError = this.ig.clavesError.filter((c) => c !== clave);
            if (!this.ig.clavesError.length) this.ig.error = '';
          }
          this.ig.ok = '';
        },

        pasoIg(clave, delta) {
          const n = this.redondear3(Math.max(0, this.cantidadIg(clave) + delta));
          this.fijarCantidadIg(clave, n ? String(n) : '');
        },

        siguienteCampoIg(el) {
          const campos = [...document.querySelectorAll('.ig-modal input.ig-cant')];
          const siguiente = campos[campos.indexOf(el) + 1];
          (siguiente || document.getElementById('ig-motivo'))?.focus();
        },

        excedeIg(clave) {
          if (this.ig.clavesError.includes(clave)) return true;
          const q = this.quedaIg(clave);
          return this.ig.modo === 'salida' && q !== null && this.cantidadIg(clave) > q;
        },

        avisoLineaIg(clave) {
          const texto = String(this.ig.cantidades[clave] ?? '').trim();
          if (texto && !this.cantidadIg(clave)) return 'Cantidad no válida';
          if (this.ig.clavesError.includes(clave)) return 'Rechazada al guardar';
          return this.excedeIg(clave) ? 'Pasa el Queda' : '';
        },

        proveedorIg() {
          return this.ig.proveedores.find((p) => p.id === this.ig.proveedorId) || null;
        },

        baseListaIg() {
          const prov = this.proveedorIg();
          const claves = prov ? new Set(prov.claves) : null;
          return (this.t2.productos || []).filter((p) => !claves || claves.has(p.clave));
        },

        familiasIg() {
          const ids = [...new Set(this.baseListaIg().map((p) => p.familia || 'otros'))];
          return ids.map((id) => ({ id, nombre: this.nombreFamiliaTabla2(id) }))
            .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
        },

        listaIg() {
          const texto = this.norm(this.ig.busqueda.trim());
          return this.baseListaIg().filter((p) =>
            (this.ig.familia === 'todas' || (p.familia || 'otros') === this.ig.familia) &&
            (!texto || this.norm([p.nombre, p.presentacion].join(' ')).includes(texto)));
        },

        lineasIg() {
          const porClave = new Map((this.t2.productos || []).map((p) => [p.clave, p]));
          return Object.keys(this.ig.cantidades).map((clave) => {
            const p = porClave.get(clave) || { nombre: clave, unidad: '' };
            return { clave, nombre: p.nombre, unidad: p.unidad || '', cantidad: this.cantidadIg(clave), excede: this.excedeIg(clave) };
          }).filter((l) => l.cantidad > 0);
        },

        totalUnidadesIg() {
          return this.redondear3(this.lineasIg().reduce((suma, l) => suma + l.cantidad, 0));
        },

        motivosIg() {
          return this.ig.modo === 'salida' ? ['Venta', 'Merma', 'Consumo interno', 'Ajuste'] : ['Compra a proveedor', 'Devolución', 'Ajuste'];
        },

        // Texto de por qué Guardar está inactivo; vacío si se puede guardar.
        motivoInactivoIg() {
          if (this.ig.guardando) return 'Guardando…';
          const lineas = this.lineasIg();
          if (Object.keys(this.ig.cantidades).some((c) => this.avisoLineaIg(c) === 'Cantidad no válida')) return 'Corrige las cantidades no válidas.';
          if (!lineas.length) return 'Escribe al menos una cantidad.';
          if (lineas.length > 150) return 'Un lote admite hasta 150 productos.';
          if (lineas.some((l) => l.excede)) return 'Hay líneas en rojo: baja la cantidad o quítalas.';
          if (!this.ig.motivo.trim()) return 'Escribe el motivo.';
          return '';
        },

        reanimarIg(campo, valor, ms) {
          this.ig[campo] = Array.isArray(valor) ? [] : false;
          this.$nextTick(() => {
            this.ig[campo] = valor;
            clearTimeout(this['_igTimer_' + campo]);
            this['_igTimer_' + campo] = setTimeout(() => { this.ig[campo] = Array.isArray(valor) ? [] : false; }, ms);
          });
        },

        async guardarLoteIg() {
          if (this.motivoInactivoIg()) return;
          const lineas = this.lineasIg();
          const modo = this.ig.modo;
          const prov = this.proveedorIg();
          const cuerpo = { clase: modo, motivo: this.ig.motivo.trim(), lineas: lineas.map((l) => ({ clave: l.clave, cantidad: l.cantidad })) };
          if (prov) cuerpo.proveedorId = prov.id;
          const totalUnidades = this.totalUnidadesIg();
          this.ig.guardando = true;
          this.ig.error = '';
          this.ig.ok = '';
          try {
            const lote = await this.apiIg('/inventario/t2/lotes', { method: 'POST', body: JSON.stringify(cuerpo) });
            this.ig.lotes = [{
              ...lote, clase: lote.clase || modo, proveedorId: prov ? prov.id : null, proveedor: prov ? prov.nombre : '', motivo: cuerpo.motivo,
              lineas: lineas.map(({ clave, nombre, cantidad }) => ({ clave, nombre, cantidad })),
              totalProductos: lote.totalProductos ?? lineas.length, totalUnidades: lote.totalUnidades ?? totalUnidades
            }, ...this.ig.lotes.filter((l) => l.loteId !== lote.loteId)];
            const productosLote = lote.totalProductos ?? lineas.length;
            const unidadesLote = lote.totalUnidades ?? totalUnidades;
            this.ig.ok = (modo === 'salida' ? 'Descargue' : 'Ingreso') + ' guardado: ' + productosLote + (productosLote === 1 ? ' producto, ' : ' productos, ') +
              this.formatNum(unidadesLote) + (unidadesLote === 1 ? ' unidad.' : ' unidades.');
            this.toastMessage = this.ig.ok;
            Object.assign(this.ig, { cantidades: {}, motivo: '', clavesError: [] });
            this.sonarIg(modo);
            this.reanimarIg('pulso', true, 650);
            try {
              await this.refrescarKardexTabla2();
              await this.cargarQuedaHoyIg();
            } catch (e) {
              this.toastMessage = 'Lote guardado. Actualiza la tabla para ver los cambios.';
            }
          } catch (e) {
            this.ig.error = e.message || 'No se pudo guardar el lote.';
            if (e.status === 409 && e.claves && e.claves.length) {
              this.ig.clavesError = e.claves.slice();
              this.reanimarIg('tiembla', e.claves.slice(), 400);
              if (e.message === 'La cantidad supera el Queda de hoy') await this.cargarQuedaHoyIg(true).catch(() => {});
            }
            this.sonarIg('error');
          } finally {
            this.ig.guardando = false;
          }
        },

        async cargarProveedoresIg() {
          try {
            const data = await this.apiIg('/inventario/t2/proveedores');
            this.ig.proveedores = (Array.isArray(data) ? data : []).map((p) => ({ ...p, claves: Array.isArray(p.claves) ? p.claves : [] }));
            if (this.ig.proveedorId && !this.proveedorIg()) this.ig.proveedorId = '';
          } catch (e) {
            this.ig.error = e.message || 'No se pudieron cargar los proveedores.';
          } finally {
            this.ig.proveedoresCargados = true;
          }
        },

        async cargarLotesIg() {
          const solicitud = ++this.ig.solicitudLotes;
          this.ig.lotesCargando = true;
          try {
            const params = new URLSearchParams({ limite: '20' });
            if (this.ig.proveedorId) params.set('proveedor', this.ig.proveedorId);
            const data = await this.apiIg('/inventario/t2/lotes?' + params);
            if (solicitud === this.ig.solicitudLotes) this.ig.lotes = Array.isArray(data) ? data : [];
          } catch (e) {
            if (solicitud === this.ig.solicitudLotes) this.ig.error = e.message || 'No se pudieron cargar los lotes.';
          } finally {
            if (solicitud === this.ig.solicitudLotes) this.ig.lotesCargando = false;
          }
        },

        // Al cambiar de proveedor las cantidades empiezan en blanco; si había escritas, se pregunta.
        cambiarProveedorIg(select) {
          const id = select.value;
          if (id === this.ig.proveedorId) return;
          if (this.lineasIg().length && !window.confirm('Cambiar de proveedor vacía las cantidades escritas. ¿Seguir?')) {
            select.value = this.ig.proveedorId;
            return;
          }
          Object.assign(this.ig, { proveedorId: id, familia: 'todas', cantidades: {}, clavesError: [], error: '', ok: '' });
          this.cargarLotesIg();
        },

        usarProveedorIg(id) {
          Object.assign(this.ig, { proveedorId: id, familia: 'todas', vista: 'cargar', cantidades: {}, clavesError: [], error: '' });
          this.cargarLotesIg();
        },

        fechaLoteIg(fecha) {
          const d = new Date(fecha);
          return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('es-PE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
        },

        detalleLoteIg(lote) {
          const lineas = Array.isArray(lote.lineas) ? lote.lineas : [];
          const texto = lineas.slice(0, 4).map((l) => (l.nombre || l.clave) + ' ' + this.formatNum(l.cantidad)).join(' · ');
          return lineas.length > 4 ? texto + ' · y ' + (lineas.length - 4) + ' más' : texto;
        },

        async revertirLoteIg(lote) {
          if (this.ig.revirtiendo) return;
          const nombre = lote.clase === 'salida' ? 'descargue' : 'ingreso';
          if (!window.confirm('¿Revertir este ' + nombre + ' de ' + lote.totalProductos + ' productos (' + this.formatNum(lote.totalUnidades) +
            ' unidades)? Se borra el lote entero.')) return;
          this.ig.revirtiendo = lote.loteId;
          this.ig.error = '';
          this.ig.ok = '';
          try {
            await this.apiIg('/inventario/t2/lotes/' + encodeURIComponent(lote.loteId), { method: 'DELETE' });
            this.ig.lotes = this.ig.lotes.filter((l) => l.loteId !== lote.loteId);
            this.ig.ok = 'Lote revertido.';
            this.toastMessage = 'Lote revertido.';
            try {
              await this.refrescarKardexTabla2();
              await this.cargarQuedaHoyIg();
            } catch (e) {
              this.toastMessage = 'Lote revertido. Actualiza la tabla para ver los cambios.';
            }
          } catch (e) {
            this.ig.error = e.message || 'No se pudo revertir el lote.';
            this.sonarIg('error');
          } finally {
            this.ig.revirtiendo = '';
          }
        },

        nuevoProveedorIg() {
          this.ig.vista = 'proveedores';
          this.ig.prov = { id: '', nombre: '', claves: {}, busqueda: '', guardando: false };
          this.$nextTick(() => document.getElementById('ig-prov-nombre')?.focus());
        },

        editarProveedorIg(p) {
          this.ig.prov = { id: p.id, nombre: p.nombre, claves: Object.fromEntries((p.claves || []).map((c) => [c, true])), busqueda: '', guardando: false };
        },

        productosProvIg() {
          const texto = this.norm(this.ig.prov.busqueda.trim());
          return (this.t2.productos || []).filter((p) => !texto || this.norm([p.nombre, p.presentacion].join(' ')).includes(texto));
        },

        marcarProductoProvIg(clave, marcado) {
          if (marcado) this.ig.prov.claves[clave] = true;
          else delete this.ig.prov.claves[clave];
        },

        async guardarProveedorIg() {
          const prov = this.ig.prov;
          const nombre = prov.nombre.trim();
          if (!nombre || prov.guardando) return;
          prov.guardando = true;
          this.ig.error = '';
          this.ig.ok = '';
          try {
            const guardado = await this.apiIg('/inventario/t2/proveedores' + (prov.id ? '/' + encodeURIComponent(prov.id) : ''), {
              method: prov.id ? 'PUT' : 'POST',
              body: JSON.stringify({ nombre, claves: Object.keys(prov.claves) })
            });
            await this.cargarProveedoresIg();
            this.editarProveedorIg(this.ig.proveedores.find((p) => p.id === guardado.id) || { ...guardado, claves: guardado.claves || [] });
            this.ig.ok = 'Proveedor «' + guardado.nombre + '» guardado.';
          } catch (e) {
            this.ig.error = e.message || 'No se pudo guardar el proveedor.';
            prov.guardando = false;
          }
        },

        async refrescarKardexTabla2() {
          const solicitud = ++this.t2.solicitudKardex;
          const rango = this.rangoTabla2();
          const query = this.queryTabla2();
          const data = await this.api('/inventario/t2/kardex?' + query);
          const vigente = this.rangoTabla2();
          if (solicitud !== this.t2.solicitudKardex || rango.desde !== vigente.desde || rango.hasta !== vigente.hasta) return;
          this.t2.filas = data.filas || [];
          this.t2.rangoCargado = rango;
        },

        async cargarTabla2() {
          const solicitud = ++this.t2.solicitudKardex;
          if (this.t2.cargando) {
            this.t2.recargar = true;
            return;
          }
          const rango = this.rangoTabla2();
          if (!/^\d{4}-\d{2}-\d{2}$/.test(rango.desde) || !/^\d{4}-\d{2}-\d{2}$/.test(rango.hasta) || rango.hasta < rango.desde) {
            this.t2.error = 'Rango de fechas inválido';
            this.t2.cargado = false;
            return;
          }
          this.t2.cargando = true;
          this.t2.error = '';
          const rangoSolicitud = { desde: rango.desde, hasta: rango.hasta };
          try {
            const query = this.queryTabla2();
            const [productos, kardex] = await Promise.all([
              this.api('/inventario/t2/productos'),
              this.api('/inventario/t2/kardex?' + query)
            ]);
            const vigente = this.rangoTabla2();
            if (rangoSolicitud.desde !== vigente.desde || rangoSolicitud.hasta !== vigente.hasta) return;
            this.t2.productos = productos.productos || [];
            // Un refresco más nuevo ya pintó sus filas: no pisarlas, pero sí terminar la primera carga.
            if (solicitud === this.t2.solicitudKardex) {
              this.t2.filas = kardex.filas || [];
              this.t2.rangoCargado = rangoSolicitud;
            }
            this.t2.cargado = true;
          } catch (e) {
            if (solicitud === this.t2.solicitudKardex || !this.t2.cargado) {
              this.t2.error = e.message || 'No se pudo cargar ' + this.nombresTablas['2'] + '.';
              this.t2.cargado = false;
            }
          } finally {
            this.t2.cargando = false;
            if (this.t2.recargar) {
              this.t2.recargar = false;
              this.cargarTabla2();
            }
          }
        },

        filasTabla2Visibles() {
          const texto = this.norm(this.t2.busqueda.trim());
          return (this.t2.filas || []).filter((fila) => {
            if (this.t2.familia !== 'todas' && fila.familia !== this.t2.familia) return false;
            if (!texto) return true;
            return this.norm([fila.nombre, fila.presentacion, fila.familia, fila.clave].join(' ')).includes(texto);
          });
        },

        familiasBaseTabla2() {
          return [
            ['aceites', 'Aceites'], ['salsas', 'Salsas'], ['harinas', 'Harinas'],
            ['vinagres', 'Vinagres, vino y sillao'], ['fideos', 'Fideos'], ['limpieza', 'Limpieza'],
            ['bolsas', 'Bolsas'], ['papel', 'Servilletas y papel'], ['taperes', 'Táperes'],
            ['descartables', 'Descartables'], ['otros', 'Otros']
          ];
        },

        slugFamiliaTabla2(nombre) {
          const texto = String(nombre || '').trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
          const tokens = texto.match(/[a-z0-9]+/g) || [];
          const partes = [];
          let longitud = 0;
          for (const token of tokens) {
            if (partes.length === 8) break;
            const nueva = longitud + token.length + (partes.length ? 1 : 0);
            if (nueva > 40) break;
            partes.push(token);
            longitud = nueva;
          }
          return partes.join('-');
        },

        catalogoFamiliasTabla2() {
          const map = new Map();
          for (const [id, nombre] of this.familiasBaseTabla2()) {
            map.set(id, this.t2FamiliasNombres[id] || nombre);
          }
          for (const extra of this.t2FamiliasExtra || []) {
            if (!extra || !extra.id) continue;
            map.set(extra.id, this.t2FamiliasNombres[extra.id] || extra.nombre || extra.id);
          }
          for (const producto of this.t2.productos || []) {
            const id = producto && producto.familia;
            if (id && !map.has(id)) map.set(id, this.t2FamiliasNombres[id] || id);
          }
          return [...map.entries()].map(([id, nombre]) => ({ id, nombre }));
        },

        nombreFamiliaTabla2(id) {
          const fam = this.catalogoFamiliasTabla2().find((item) => item.id === id);
          return fam ? fam.nombre : (id || 'Otros');
        },

        cantidadInsumosFamiliaTabla2(id) {
          return (this.t2.productos || []).filter((item) => item.familia === id).length;
        },

        esFamiliaExtraTabla2(id) {
          return (this.t2FamiliasExtra || []).some((item) => item.id === id);
        },

        colorFamiliaTabla2(id) {
          return (this.t2FamiliaColors && this.t2FamiliaColors[id]) || '';
        },

        familiasTabla2() {
          const visibles = this.filasTabla2Visibles();
          return this.catalogoFamiliasTabla2().map(({ id, nombre }) => ({
            id,
            nombre,
            cantidad: (this.t2.filas || []).filter((fila) => fila.familia === id).length,
            filas: visibles.filter((fila) => fila.familia === id)
          }));
        },

        filasPlanasTabla2() {
          const filas = [];
          for (const familia of this.familiasTabla2()) {
            if (!familia.filas.length) continue;
            filas.push({
              tipo: 'familia',
              key: 't2-grupo-' + familia.id,
              id: familia.id,
              nombre: familia.nombre,
              cantidad: familia.filas.length
            });
            for (const insumo of familia.filas) {
              filas.push({ tipo: 'insumo', key: 't2-insumo-' + insumo.clave, clave: insumo.clave, insumo });
            }
          }
          return filas;
        },

        abrirAdminTabla2() {
          this.t2Admin.abierto = true;
          this.t2Admin.pestana = 'insumos';
          this.t2Admin.busqueda = '';
          this.t2Admin.familiaFiltro = 'todas';
          this.t2Admin.formNuevo = { nombre: '', familia: this.t2.nuevaFamilia || 'otros', unidad: 'und', presentacion: '', stockMinimo: 0 };
          this.$nextTick(() => document.getElementById('t2-admin-titulo')?.focus());
        },

        cerrarAdminTabla2() {
          this.t2Admin.abierto = false;
          this.t2Admin.editandoFamiliaId = null;
          this.t2Admin.editandoFamiliaNombre = '';
          this.t2Admin.nuevaFamiliaNombre = '';
        },

        insumosAdminTabla2() {
          const texto = this.norm(this.t2Admin.busqueda || '');
          return (this.t2.productos || []).filter((insumo) => {
            if (this.t2Admin.familiaFiltro !== 'todas' && insumo.familia !== this.t2Admin.familiaFiltro) return false;
            if (!texto) return true;
            return this.norm([insumo.nombre, insumo.presentacion, insumo.familia, insumo.clave].join(' ')).includes(texto);
          }).sort((a, b) => String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es'));
        },

        async guardarNuevoInsumoAdminTabla2() {
          if (this.t2.guardandoProducto) return;
          const form = this.t2Admin.formNuevo || {};
          const nombre = String(form.nombre || '').trim();
          if (!nombre) {
            this.toastMessage = 'El nombre es obligatorio.';
            return;
          }
          this.t2.guardandoProducto = true;
          try {
            const data = await this.api('/inventario/t2/productos', {
              method: 'POST',
              body: JSON.stringify({
                nombre,
                familia: form.familia || 'otros',
                presentacion: form.presentacion || '',
                unidad: form.unidad || 'und',
                stockMinimo: Number(form.stockMinimo || 0)
              })
            });
            this.t2.productos = data.productos || this.t2.productos;
            this.t2Admin.formNuevo = { nombre: '', familia: form.familia || 'otros', unidad: 'und', presentacion: '', stockMinimo: 0 };
            await this.refrescarKardexTabla2();
            this.toastMessage = 'Insumo «' + nombre + '» agregado.';
          } catch (e) {
            this.toastMessage = e.message || 'No se pudo agregar el insumo.';
          } finally {
            this.t2.guardandoProducto = false;
          }
        },

        crearFamiliaTabla2() {
          const nombre = String(this.t2Admin.nuevaFamiliaNombre || '').trim();
          const id = this.slugFamiliaTabla2(nombre);
          if (!nombre || !id) {
            this.toastMessage = 'Escribe un nombre de grupo válido.';
            return;
          }
          if (this.catalogoFamiliasTabla2().some((item) => item.id === id)) {
            this.toastMessage = 'Ese grupo ya existe.';
            return;
          }
          this.t2FamiliasExtra = (this.t2FamiliasExtra || []).concat([{ id, nombre }]);
          this.t2FamiliasNombres = Object.assign({}, this.t2FamiliasNombres, { [id]: nombre });
          this.t2Admin.nuevaFamiliaNombre = '';
          this.t2Admin.formNuevo.familia = id;
          this.guardarConfigTabla2Local();
          this.toastMessage = 'Grupo «' + nombre + '» creado.';
        },

        iniciarEdicionFamiliaTabla2(fam) {
          this.t2Admin.editandoFamiliaId = fam.id;
          this.t2Admin.editandoFamiliaNombre = fam.nombre;
        },

        guardarNombreFamiliaTabla2() {
          const id = this.t2Admin.editandoFamiliaId;
          const nombre = String(this.t2Admin.editandoFamiliaNombre || '').trim().slice(0, 40);
          if (!id || !nombre) {
            this.toastMessage = 'El nombre del grupo no puede quedar vacío.';
            return;
          }
          this.t2FamiliasNombres = Object.assign({}, this.t2FamiliasNombres, { [id]: nombre });
          if (this.esFamiliaExtraTabla2(id)) {
            this.t2FamiliasExtra = (this.t2FamiliasExtra || []).map((item) => item.id === id ? { id, nombre } : item);
          }
          this.t2Admin.editandoFamiliaId = null;
          this.t2Admin.editandoFamiliaNombre = '';
          this.guardarConfigTabla2Local();
          this.toastMessage = 'Grupo renombrado.';
        },

        async eliminarFamiliaTabla2(id) {
          if (!this.esFamiliaExtraTabla2(id)) return;
          const cuantos = this.cantidadInsumosFamiliaTabla2(id);
          if (cuantos > 0) {
            if (!window.confirm('El grupo tiene ' + cuantos + ' insumos. ¿Moverlos a «Otros» y eliminar el grupo?')) return;
            const afectados = (this.t2.productos || []).filter((item) => item.familia === id);
            this.t2.guardandoProducto = true;
            try {
              for (const producto of afectados) {
                const data = await this.api('/inventario/t2/productos/' + encodeURIComponent(producto.clave), {
                  method: 'PUT',
                  body: JSON.stringify({
                    nombre: producto.nombre,
                    familia: 'otros',
                    unidad: producto.unidad,
                    presentacion: producto.presentacion,
                    stockMinimo: Number(producto.stockMinimo || 0)
                  })
                });
                this.t2.productos = data.productos || this.t2.productos;
              }
              await this.refrescarKardexTabla2();
            } catch (e) {
              this.toastMessage = e.message || 'No se pudieron mover los insumos.';
              this.t2.guardandoProducto = false;
              return;
            } finally {
              this.t2.guardandoProducto = false;
            }
          } else if (!window.confirm('¿Eliminar el grupo «' + this.nombreFamiliaTabla2(id) + '»?')) {
            return;
          }
          this.t2FamiliasExtra = (this.t2FamiliasExtra || []).filter((item) => item.id !== id);
          const nombres = Object.assign({}, this.t2FamiliasNombres);
          delete nombres[id];
          this.t2FamiliasNombres = nombres;
          const colores = Object.assign({}, this.t2FamiliaColors);
          delete colores[id];
          this.t2FamiliaColors = colores;
          if (this.t2Admin.formNuevo.familia === id) this.t2Admin.formNuevo.familia = 'otros';
          if (this.t2.nuevaFamilia === id) this.t2.nuevaFamilia = 'otros';
          this.guardarConfigTabla2Local();
          this.toastMessage = 'Grupo eliminado.';
        },

        setColorFamiliaTabla2(id, color) {
          if (!id) return;
          this.t2FamiliaColors = Object.assign({}, this.t2FamiliaColors, { [id]: color });
          this.guardarConfigTabla2Local();
        },

        revertirColorFamiliaTabla2(id) {
          const next = Object.assign({}, this.t2FamiliaColors);
          delete next[id];
          this.t2FamiliaColors = next;
          this.guardarConfigTabla2Local();
        },

        resetearColoresFamiliasTabla2() {
          this.t2FamiliaColors = {};
          this.guardarConfigTabla2Local();
          this.toastMessage = 'Colores de Tabla 2 restablecidos.';
        },

        guardarConfigTabla2Local() {
          try {
            localStorage.setItem('inventario-tabla2-tam-letras', String(this.tamLetrasT2));
            localStorage.setItem('inventario-tabla2-tam-numeros', String(this.tamNumerosT2));
            localStorage.setItem('inventario-tabla2-familia-colors', JSON.stringify(this.t2FamiliaColors || {}));
            localStorage.setItem('inventario-tabla2-familias-extra', JSON.stringify(this.t2FamiliasExtra || []));
            localStorage.setItem('inventario-tabla2-familias-nombres', JSON.stringify(this.t2FamiliasNombres || {}));
          } catch (e) {}
        },

        cargarConfigTabla2Local() {
          try {
            this.aplicarTamGuardado({
              tamLetrasT2: localStorage.getItem('inventario-tabla2-tam-letras'),
              tamNumerosT2: localStorage.getItem('inventario-tabla2-tam-numeros')
            });
            const colores = localStorage.getItem('inventario-tabla2-familia-colors');
            if (colores) this.t2FamiliaColors = JSON.parse(colores) || {};
            const extras = localStorage.getItem('inventario-tabla2-familias-extra');
            if (extras) {
              const lista = JSON.parse(extras);
              this.t2FamiliasExtra = Array.isArray(lista) ? lista.filter((item) => item && item.id && item.nombre).slice(0, 40) : [];
            }
            const nombres = localStorage.getItem('inventario-tabla2-familias-nombres');
            if (nombres) this.t2FamiliasNombres = JSON.parse(nombres) || {};
          } catch (e) {}
        },

        opcionesTamTabla2() {
          return [
            { id: 'letrasT2', nombre: 'Letras de Tabla 2' },
            { id: 'numerosT2', nombre: 'Números de Tabla 2' }
          ];
        },

        estiloTamTabla2() {
          return '--tam-letras:' + this.tamLetrasT2 + 'px;--tam-numeros:' + this.tamNumerosT2 + 'px';
        },

        verRangoTabla2() {
          this.t2.detalle = null;
          this.t2.edicion = null;
          this.cargarTabla2();
        },

        seleccionarPeriodoTabla2(periodo) {
          this.t2.periodo = periodo;
          if (periodo === 'rango') {
            const hoy = this.fechaHoy();
            this.t2.desde = this.t2.desde || hoy;
            this.t2.hasta = this.t2.hasta || hoy;
          }
          this.verRangoTabla2();
        },

        async sembrarTabla2() {
          if (this.t2.sembrando) return;
          this.t2.sembrando = true;
          this.t2.error = '';
          try {
            const data = await this.api('/inventario/t2/semilla', { method: 'POST', body: JSON.stringify({}) });
            this.t2.productos = data.productos || [];
            await this.refrescarKardexTabla2();
            this.toastMessage = 'Se cargaron ' + (data.agregados || 0) + ' insumos en ' + this.nombresTablas['2'] + '.';
          } catch (e) {
            this.t2.error = e.message || 'No se pudo cargar la lista de insumos.';
          } finally {
            this.t2.sembrando = false;
          }
        },

        nombreMovimientoTabla2(clase) {
          return { ingreso: 'Ingreso', salida: 'Descarga manual', conteo: 'Saldo real', correccion: 'Corrección' }[clase] || '';
        },

        iniciarEdicionMovimientoTabla2(fila, clase) {
          if (!this.puedeEditarMovimientoTabla2(clase)) return;
          const { clave, nombre, unidad } = fila;
          const dia = clase === 'conteo' && this.t2.periodo !== 'hoy' ? this.rangoTabla2().hasta : undefined;
          this.t2.edicion = { clave, nombre, unidad: unidad || 'und', clase, dia, cantidad: '', motivo: '' };
          this.$nextTick(() => {
            if (this.t2.edicion?.clave !== clave) return;
            document.querySelector('[data-t2-cantidad="' + clave + '"]')?.focus();
          });
        },

        async fijarCifraTabla2(fila, clase, input) {
          const texto = input.value.trim();
          const objetivo = Number(texto);
          input.value = fila[clase];
          this.ajustarCajaDigitos(input);
          if (!this.puedeEditarMovimientoTabla2(clase) || !texto || !Number.isFinite(objetivo)) return;

          const cantidad = this.redondear3(objetivo - fila[clase]);
          if (!cantidad) return;
          if (clase === 'ingreso' && cantidad < 0) {
            this.toastMessage = 'Para restar un ingreso, anúlalo en la lupa de Ingreso.';
            return;
          }
          await this.registrarMovimientoTabla2({ clave: fila.clave, clase, cantidad });
        },

        async guardarMovTabla2() {
          const edicion = this.t2.edicion;
          if (!edicion || !this.puedeEditarMovimientoTabla2(edicion.clase)) return;
          if (String(edicion.cantidad ?? '').trim() === '') {
            this.toastMessage = 'Escribe la cantidad.';
            return;
          }
          const { clave, clase, dia, motivo } = edicion;
          const cantidad = Number(edicion.cantidad);
          if (!Number.isFinite(cantidad) || (clase === 'conteo' ? cantidad < 0 : clase === 'correccion' ? cantidad === 0 : cantidad <= 0)) {
            this.toastMessage = clase === 'correccion' ? 'La corrección no puede ser cero.'
              : clase === 'conteo' ? 'El saldo real no puede ser negativo.' : 'Escribe una cantidad mayor a cero.';
            return;
          }
          if (await this.registrarMovimientoTabla2({ clave, clase, cantidad, dia, motivo })) {
            if (this.t2.edicion === edicion) this.t2.edicion = null;
          }
        },

        async registrarMovimientoTabla2(movimiento) {
          if (Math.abs(movimiento.cantidad) > 1000000) {
            this.toastMessage = 'La cantidad es demasiado grande.';
            return false;
          }
          this.t2.guardando = true;
          try {
            await this.api('/inventario/t2/movimientos', { method: 'POST', body: JSON.stringify(movimiento) });
            const guardado = ['salida', 'correccion'].includes(movimiento.clase) ? 'guardada' : 'guardado';
            this.toastMessage = `${this.nombreMovimientoTabla2(movimiento.clase)} ${guardado}.`;
            await this.refrescarTrasMovimientoTabla2(movimiento.clave);
            return true;
          } catch (e) {
            this.toastMessage = e.message || 'No se pudo guardar el movimiento.';
            return false;
          } finally {
            this.t2.guardando = false;
          }
        },

        async refrescarTrasMovimientoTabla2(clave) {
          try {
            await this.refrescarKardexTabla2();
            const detalle = this.t2.detalle;
            const fila = this.t2.filas.find((item) => item.clave === clave);
            if (detalle?.fila.clave === clave && fila && this.rangoVigenteTabla2()) {
              await this.abrirDetalleTabla2(fila, detalle.tipo, detalle.origen, false);
            }
          } catch (e) {
            this.t2.error = e.message || 'No se pudo actualizar el kardex.';
            this.toastMessage = 'Movimiento registrado. Actualiza la tabla para ver los cambios.';
          }
        },

        abrirMovTabla2(fila, tipo = 'movimientos') {
          return this.abrirDetalleTabla2(fila, tipo);
        },

        async abrirDetalleTabla2(fila, tipo, origen = document.activeElement, enfocar = true) {
          if (!this.rangoVigenteTabla2()) return;
          const titulo = { movimientos: 'Kárdex', ingreso: 'Ingresos', ingresoTotal: 'Ingreso total', ventas: 'Descargas', saldo: 'Procedimiento de saldo' }[tipo];
          const rango = this.rangoTabla2();
          const remoto = tipo === 'ventas' || tipo === 'movimientos' || tipo === 'ingreso';
          this.t2.detalle = { fila, tipo, titulo, rango, origen, cargando: remoto, error: '', ventas: [], movimientos: [], total: 0, truncado: false };
          const detalle = this.t2.detalle;
          if (enfocar) this.$nextTick(() => document.getElementById('t2-detalle-titulo')?.focus());
          if (!remoto) return;
          try {
            const ruta = tipo === 'ventas' ? '/inventario/t2/ventas?' : '/inventario/t2/movimientos?';
            const data = await this.api(ruta + this.queryTabla2(fila.clave));
            if (this.t2.detalle !== detalle || !this.rangoVigenteTabla2()) return;
            if (tipo === 'ventas') {
              detalle.ventas = data.detalle || [];
              detalle.movimientos = data.manuales || [];
              detalle.total = data.total;
              detalle.truncado = data.truncado;
            } else {
              detalle.movimientos = (data.movimientos || []).filter((mov) => tipo !== 'ingreso' || mov.clase === 'ingreso');
            }
          } catch (e) {
            detalle.error = e.message || 'No se pudo cargar el detalle.';
          } finally {
            detalle.cargando = false;
          }
        },

        cerrarDetalleTabla2() {
          const origen = this.t2.detalle?.origen;
          this.t2.detalle = null;
          origen?.focus();
        },

        fechaDetalleTabla2(fecha) {
          if (!fecha) return '';
          const valor = new Date(fecha);
          return Number.isNaN(valor.getTime()) ? fecha : valor.toLocaleString('es-PE', { timeZone: 'America/Lima' });
        },

        procedimientoTabla2(detalle) {
          if (!detalle) return '';
          const { fila, tipo } = detalle;
          const { saldoAnterior, ingreso, ingresoTotal, correccion, salida, queda } = fila;
          const venta = fila.venta || 0;
          const base = saldoAnterior + ' (saldo ant.) + ' + ingreso + ' (ingreso)';
          if (tipo === 'ingresoTotal') {
            return (saldoAnterior + ingreso < 0 ? 'Máx(0, ' + base + ')' : base) + ' = ' + ingresoTotal + ' (ingreso total)';
          }
          const ajuste = this.redondear3(queda - (saldoAnterior + ingreso + correccion - venta - salida));
          const signo = (cantidad, etiqueta) => (cantidad < 0 ? ' − ' : ' + ') + Math.abs(cantidad) + ' (' + etiqueta + ')';
          return base + signo(correccion, 'corrección') + ' − ' + venta + ' (venta) − ' + salida + ' (DM)' +
            (ajuste ? signo(ajuste, 'ajuste por cierres del rango') : '') + ' = ' + queda + ' (saldo)';
        },

        cierreDetalleTabla2(detalle) {
          if (!detalle || detalle.fila.saldoReal == null) return '';
          const { fila, rango } = detalle;
          return rango.desde === rango.hasta
            ? 'Abre el día siguiente con ' + fila.saldoReal + '.'
            : 'El último saldo real fue ' + fila.saldoReal + ' y abre el día siguiente al conteo.';
        },

        async anularMovTabla2(movimiento) {
          const detalle = this.t2.detalle;
          if (!detalle || this.t2.guardando || !this.rangoVigenteTabla2() ||
              !detalle.movimientos.some((mov) => mov._id === movimiento._id) ||
              this.ymdOperativo(new Date(movimiento.fecha)) !== this.fechaHoy()) return;
          if (!window.confirm('¿Anular este movimiento? Se quita de la Tabla 2.')) return;
          this.t2.guardando = true;
          try {
            await this.api('/inventario/t2/movimientos/' + encodeURIComponent(movimiento._id), { method: 'DELETE' });
            this.toastMessage = 'Movimiento anulado.';
            await this.refrescarTrasMovimientoTabla2(detalle.fila.clave);
          } catch (e) {
            this.toastMessage = e.message || 'No se pudo anular el movimiento.';
          } finally {
            this.t2.guardando = false;
          }
        },

        editarInsumoTabla2(fila) {
          this.t2.productoEditando = { ...fila };
        },

        corregirDesdeLapizTabla2() {
          if (!this.puedeEditarMovimientoTabla2('correccion')) return;
          const fila = this.t2.filas.find((item) => item.clave === this.t2.productoEditando?.clave);
          if (!fila) return;
          this.t2.productoEditando = null;
          this.iniciarEdicionMovimientoTabla2(fila, 'correccion');
        },

        async guardarEdicionInsumoTabla2() {
          const producto = this.t2.productoEditando;
          if (!producto || this.t2.guardandoProducto) return;
          this.t2.guardandoProducto = true;
          try {
            const data = await this.api('/inventario/t2/productos/' + encodeURIComponent(producto.clave), {
              method: 'PUT',
              body: JSON.stringify({
                nombre: producto.nombre, familia: producto.familia, unidad: producto.unidad,
                presentacion: producto.presentacion, stockMinimo: Number(producto.stockMinimo)
              })
            });
            this.t2.productos = data.productos || this.t2.productos;
            if (this.t2.productoEditando === producto) this.t2.productoEditando = null;
            await this.refrescarKardexTabla2();
            this.toastMessage = 'Insumo actualizado.';
          } catch (e) {
            this.toastMessage = e.message || 'No se pudo guardar el insumo.';
          } finally {
            this.t2.guardandoProducto = false;
          }
        },

        async quitarInsumoTabla2(fila) {
          if (!fila || this.t2.guardandoProducto) return;
          if (!window.confirm('¿Quitar «' + fila.nombre + '» de ' + this.nombresTablas['2'] + '? Sus movimientos se guardan, pero deja de verse.')) return;
          this.t2.guardandoProducto = true;
          try {
            const data = await this.api('/inventario/t2/productos/' + encodeURIComponent(fila.clave), { method: 'DELETE' });
            this.t2.productos = data.productos || this.t2.productos;
            if (this.t2.detalle?.fila.clave === fila.clave) this.t2.detalle = null;
            if (this.t2.edicion?.clave === fila.clave) this.t2.edicion = null;
            if (this.t2.productoEditando?.clave === fila.clave) this.t2.productoEditando = null;
            if (this.t2.recetaModal?.clave === fila.clave) this.t2.recetaModal = null;
            await this.refrescarKardexTabla2();
            this.toastMessage = 'Insumo quitado de ' + this.nombresTablas['2'] + '.';
          } catch (e) {
            this.toastMessage = e.message || 'No se pudo quitar el insumo.';
          } finally {
            this.t2.guardandoProducto = false;
          }
        },

        seleccionarDestinoNuevoProducto(numero) {
          this.destinoNuevoProducto = Number(numero) === 2 ? 2 : 1;
          if (this.destinoNuevoProducto === 2 && !this.t2.nuevaUnidad) this.t2.nuevaUnidad = 'und';
        },

        async guardarInsumoTabla2() {
          if (this.t2.guardandoProducto) return;
          this.crearProductoError = '';
          const nombre = String(this.nuevoProductoForm.nombre || '').trim();
          if (!nombre) {
            this.crearProductoError = 'El nombre es obligatorio.';
            return;
          }
          const claveEscrita = String(this.nuevoProductoForm.clave || '').trim();
          const payload = {
            nombre,
            familia: this.t2.nuevaFamilia || 'otros',
            presentacion: this.t2.nuevaPresentacion || '',
            unidad: this.t2.nuevaUnidad || 'und',
            stockMinimo: Number(this.t2.nuevoMinimo || 0)
          };
          if (this.nuevoProductoForm.claveEditada && claveEscrita) payload.clave = claveEscrita;
          this.t2.guardandoProducto = true;
          try {
            const data = await this.api('/inventario/t2/productos', { method: 'POST', body: JSON.stringify(payload) });
            this.t2.productos = data.productos || this.t2.productos;
            this.crearProductoError = '';
            this.panelCrearProductoInline = false;
            this.nuevoProductoForm.nombre = '';
            this.nuevoProductoForm.clave = '';
            this.nuevoProductoForm.claveEditada = false;
            this.t2.nuevaPresentacion = '';
            this.t2.nuevaUnidad = 'und';
            this.t2.nuevoMinimo = 0;
            await this.refrescarKardexTabla2();
            const familia = this.familiasTabla2().find((item) => item.id === payload.familia);
            this.toastMessage = 'Insumo «' + nombre + '» quedó en ' + this.nombresTablas['2'] + ', familia ' + (familia ? familia.nombre : 'Otros') + '.';
          } catch (e) {
            this.crearProductoError = e.message || 'No se pudo guardar el insumo.';
          } finally {
            this.t2.guardandoProducto = false;
          }
        },

        abrirCrearInsumoTabla2() {
          this.seleccionarDestinoNuevoProducto(2);
          this.panelCrearProductoInline = true;
          this.irA('platos');
        },

        async cargarRecetasTabla2(actualizar = false) {
          if (this.t2.recetaCargando || this.t2.recetaGuardando) return false;
          if (this.t2.recetasCargadas && !actualizar) return true;
          const productosAntes = this.t2.productos;
          this.t2.recetaCargando = true;
          this.t2.recetaError = '';
          try {
            const [recetas, productos] = await Promise.all([
              this.api('/inventario/t2/recetas'),
              this.api('/inventario/t2/productos')
            ]);
            this.t2.recetas = recetas.recetas || [];
            if (this.t2.productos === productosAntes && !this.t2.guardandoProducto) this.t2.productos = productos.productos || [];
            this.t2.recetasCargadas = true;
            return true;
          } catch (e) {
            this.t2.recetaError = e.message || 'No se pudieron cargar las recetas.';
            return false;
          } finally {
            this.t2.recetaCargando = false;
          }
        },

        platosRecetaTabla2() {
          const filtro = this.t2.recetaFiltroClave;
          const platos = new Map();
          for (const linea of this.t2.recetas) {
            if (!filtro || linea.clave === filtro) platos.set(linea.platoId, linea.plato);
          }
          for (const plato of this.platosCarta) {
            const id = /^plato-([0-9a-f]{24})$/i.exec(plato.clave)?.[1]?.toLowerCase();
            if (id && (!filtro || platos.has(id))) platos.set(id, plato.nombre);
          }
          return [...platos].map(([id, nombre]) => ({ id, nombre })).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
        },

        insumoRecetaTabla2(clave) {
          return this.t2.productos.find((insumo) => insumo.clave === clave);
        },

        insumosRecetaTabla2() {
          const texto = this.norm(this.t2.recetaBusqueda.trim());
          return this.t2.productos.filter((insumo) =>
            this.norm([insumo.nombre, insumo.presentacion, insumo.clave].join(' ')).includes(texto));
        },

        async editarRecetaPlatoTabla2(platoId) {
          this.seleccionarRecetaPlatoTabla2('');
          if (platoId && await this.cargarRecetasTabla2(true)) {
            this.seleccionarRecetaPlatoTabla2(this.platosRecetaTabla2().some((item) => item.id === platoId) ? platoId : '');
          }
        },

        seleccionarRecetaPlatoTabla2(platoId) {
          this.t2.recetaPlato = platoId;
          this.t2.recetaBusqueda = '';
          this.t2.recetaInsumoNuevo = '';
          this.t2.recetaError = '';
          this.t2.recetaLineas = this.t2.recetas
            .filter((linea) => linea.platoId === platoId)
            .map((linea) => ({ ...linea, id: ++this.t2.recetaSiguienteLinea }));
        },

        agregarLineaRecetaTabla2() {
          const clave = this.t2.recetaInsumoNuevo;
          if (this.t2.recetaLineas.length >= 50 || !this.insumoRecetaTabla2(clave)) return;
          this.t2.recetaLineas.push({ id: ++this.t2.recetaSiguienteLinea, clave, cantidad: '', servicio: 'todos' });
          this.t2.recetaInsumoNuevo = '';
        },

        abrirRecetasDeInsumoTabla2(fila) {
          if (this.t2.recetaGuardando || !fila) return;
          this.t2.recetaModal = { clave: fila.clave, nombre: fila.nombre, unidad: fila.unidad || '' };
          this.t2.recetaError = '';
          this.cargarRecetasTabla2();
          this.$nextTick(() => document.getElementById('t2-receta-modal-titulo')?.focus());
        },

        lineasRecetaDeInsumoTabla2(clave) {
          return this.t2.recetas
            .filter((linea) => linea.clave === clave)
            .sort((a, b) => String(a.plato || '').localeCompare(String(b.plato || ''), 'es')
              || String(a.servicio || '').localeCompare(String(b.servicio || '')));
        },

        filaEdicionTabla2() {
          const clave = this.t2.edicion && this.t2.edicion.clave;
          return this.t2.filas.find((fila) => fila.clave === clave) || null;
        },

        async guardarRecetaPlatoTabla2() {
          if (!this.t2.recetasCargadas || this.t2.recetaGuardando) return;
          const plato = this.platosRecetaTabla2().find((item) => item.id === this.t2.recetaPlato);
          if (!plato) return;
          this.t2.recetaError = '';
          const lineas = this.t2.recetaLineas.map(({ clave, cantidad, servicio }) => ({ clave, cantidad: Number(cantidad), servicio }));
          if (lineas.some(({ cantidad }) => !Number.isFinite(cantidad) || cantidad <= 0 || cantidad > 1000)) {
            this.t2.recetaError = 'Escribe una cantidad mayor a cero y de hasta 1000 por plato.';
            return;
          }
          if (new Set(lineas.map(({ clave, servicio }) => clave + '|' + servicio)).size !== lineas.length) {
            this.t2.recetaError = 'Cada insumo puede aparecer una vez por tipo de servicio.';
            return;
          }
          this.t2.recetaGuardando = true;
          try {
            const data = await this.api('/inventario/t2/recetas', {
              method: 'PUT',
              body: JSON.stringify({ platoId: plato.id, plato: plato.nombre, lineas })
            });
            this.t2.recetas = data.recetas || [];
            this.seleccionarRecetaPlatoTabla2(this.platosRecetaTabla2().some((item) => item.id === plato.id) ? plato.id : '');
            this.toastMessage = lineas.length ? 'Receta guardada.' : 'Receta eliminada.';
            if (this.t2.cargado || this.t2.cargando) {
              try {
                await this.refrescarKardexTabla2();
                this.t2.detalle = null;
              } catch (e) {
                this.t2.error = e.message || 'No se pudo actualizar el kardex.';
                this.t2.cargado = false;
              }
            }
          } catch (e) {
            this.t2.recetaError = e.message || 'No se pudo guardar la receta.';
          } finally {
            this.t2.recetaGuardando = false;
          }
        },

        async init() {
          if (!this.token()) { window.location.href = '/login.html'; return; }
          if (typeof sharedTienePermiso === 'function' && !sharedTienePermiso('ver-inventario')) {
            window.location.href = '/index.html';
            return;
          }
          this._onCerrarVerComanda = (ev) => {
            if (ev.origin !== window.location.origin) return;
            if (ev.data && ev.data.type === 'cerrar-ver-comanda') this.cerrarVerComanda();
          };
          window.addEventListener('message', this._onCerrarVerComanda);
          this._ajustarCajaStock = (ev) => {
            const el = ev.target;
            if (!el || !el.matches || !el.matches('.caja-stock-step input[type="number"]')) return;
            this.ajustarCajaDigitos(el);
          };
          document.addEventListener('input', this._ajustarCajaStock);
          document.addEventListener('focusin', this._ajustarCajaStock);
          this.vigilarEscriturasInventario();
          this.initSoundClip();
          this.$watch('toastMessage', (msg) => {
            clearTimeout(this._toastTimer);
            if (!msg) return;
            this._toastTimer = setTimeout(() => {
              if (this.toastMessage === msg) this.toastMessage = '';
            }, 7000);
          });
          this.$watch('cargandoDatosTabla', () => this.$nextTick(() => this.vigilarScrollPagina()));
          this.$watch('activeTab', () => this.$nextTick(() => this.medirScrollPagina()));
          this.cargarBloqueoLocal();
          this.restaurarEjemploDespiece(true);
          this.vaciarNumeros();
          this.activarSkeletonTabla();
          this.leerConfigLocal();
          this.cargarColoresLocal();
          this.cargarConfigTabla2Local();
          this.cargarVistaTablaLocal();
          this.cargarOrdenPersonal();
          this.leerTablaActiva();
          this.cargarNombresTablas();
          if (this.tablaActiva === 2) this.cargarTabla2();
          await Promise.all([
            this.cargarVistaServidor(),
            this.cargarMapas(),
            this.cargarRelacionesGuardadas().then(() => this.cargarPlatos()),
            this.refrescarTurnos(false).then(() => this.precargarKardex()),
            this.cargarProductosServidor()
          ]);
          try {
            await this.enviarLotesPendientes(false);
          } catch (e) {
            this.toastMessage = (e && e.message) || 'Quedó un pase de inventario sin terminar. Recarga la hoja.';
          }
          await this.cargarKardex();
          this.cargarBloqueo();
          this.marcarAportePintado();
          this.marcarPadresPintados();
          this.despieceAplicado = this.fotoTransformacion();
          this._turnosTimer = setInterval(() => this.refrescarTurnos(true), 45000);
          this.initSocket();
          this.vigilarScrollPagina();
          if (window.ReloadUpdate && typeof window.ReloadUpdate.restoreSnapshot === 'function') {
            // Reaplicar tras cargas async (activeTab transformar, modales, borradores).
            setTimeout(() => window.ReloadUpdate.restoreSnapshot({ force: true }), 0);
          }
        },

        // La flecha mueve la ventana de la página. No lee ni mueve la tabla.
        medirScrollPagina() {
          if (typeof document === 'undefined') return;
          const doc = document.scrollingElement || document.documentElement;
          const enPagina = this.activeTab === 'tabla' && !this.vistaDesfasada();
          const pos = window.scrollY || doc.scrollTop || 0;
          this.puedeScrollPagina = enPagina && (doc.scrollHeight - doc.clientHeight > 48);
          this.paginaScrolleada = pos > 48;
        },

        alternarScrollPagina() {
          if (typeof document === 'undefined') return;
          const doc = document.scrollingElement || document.documentElement;
          const suave = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
          const arriba = (window.scrollY || doc.scrollTop || 0) > 48;
          window.scrollTo({ top: arriba ? 0 : doc.scrollHeight, behavior: suave });
        },

        vigilarScrollPagina() {
          this.medirScrollPagina();
          if (typeof document === 'undefined' || typeof ResizeObserver === 'undefined' || this._obsScrollPagina) return;
          const doc = document.scrollingElement || document.documentElement;
          this._obsScrollPagina = new ResizeObserver(() => this.medirScrollPagina());
          this._obsScrollPagina.observe(doc);
          if (document.body) this._obsScrollPagina.observe(document.body);
        },

        token() {
          return localStorage.getItem('adminToken') || sessionStorage.getItem('adminToken') || '';
        },

        async api(path, opts) {
          const pedido = { ...(opts || {}) };
          const keepalive = !!pedido.keepalive;
          delete pedido.keepalive;
          const res = await fetch('/api' + path, {
            ...pedido,
            keepalive,
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + this.token(), ...(opts && opts.headers) }
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.error || 'No se pudo completar');
          return data;
        },

        // Día operativo (04:00 a 04:00). De 00:00 a 03:59 sigue siendo el día que empezó a las 04:00.
        fechaHoy() {
          return this.ymdOperativo();
        },

        norm(s) {
          if (!s) return '';
          const str = String(s);
          if (!this._normCache) this._normCache = new Map();
          const hit = this._normCache.get(str);
          if (hit !== undefined) return hit;
          const res = str.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
          if (this._normCache.size > 2500) this._normCache.clear();
          this._normCache.set(str, res);
          return res;
        },

        vaciarNumeros() {
          this.rows.forEach((r) => {
            r.saldoAnterior = 0;
            r.ingreso = 0;
            r.correccion = 0;
            r.venta = 0;
            r.transformacion = 0;
            r.inventario = null;
            r.saldoAnteriorCocido = 0;
            r.ingresoCocido = 0;
            r.correccionCocido = 0;
            r.ventaCocido = 0;
            r.transformacionCocido = 0;
            r.inventarioCocido = null;
            r.crudo = 0;
            r.cocido = 0;
            r.detalle = '';
          });
          this.despiece.frescos = 0;
          if (this.despiece.ingresoCorte) {
            this.despiece.ingresoCorte.pechuga = 0;
            this.despiece.ingresoCorte.pierna = 0;
          }
          this.despiece.piernasAFilete = 0;
          this.despiece.pechugasAFilete = 0;
          this.despiece.platosFilete = { filete_junior: 0, milanesa: 0 };
          this.despiece.octavos = { pechugas: 0, piernas: 0 };
          this.despiece.platosOctavo = { arroz_con_pollo: 0, pollo_olla: 0, caldo_pollo: 0 };
          this.despiece.pancetasSalen = 0;
          this.despiece.tirasUsadas = 0;
          this.despiece.trozosPanceta = 0;
          this.despiece.pescadosUsados = 0;
          this.despiece.piezasPescado = 0;
          this.despiece.potasUsadas = 0;
          this.despiece.piezasPota = 0;
          this.despiece.carneroSalen = 0;
          this.despiece.arrozCrudo = 0;
          this.camposArroz().forEach((k) => { this.despiece[k] = 0; });
          Object.keys(this.despiece.aderezos).forEach((k) => {
            this.despiece.aderezos[k] = { piernas: 0, pechugas: 0 };
          });
        },

        leerConfigLocal() {
          try {
            const raw = localStorage.getItem('inventario-conversiones');
            if (raw) {
              const guardado = JSON.parse(raw);
              if (guardado && guardado.factorPiernasPorFresco) this.config = guardado;
            }
          } catch (e) {}
          this.completarFactoresArroz();
        },

        factoresArrozBase() {
          return {
            factorArrozBlanco: 8,
            factorArrozVerde: 6,
            factorArrozBeata: 1,
            factorArrozRioLindo: 1
          };
        },

        completarFactoresArroz() {
          const base = this.factoresArrozBase();
          if (!(Number(this.config.factorArrozVerde) > 0)) {
            Object.keys(base).forEach((k) => { this.config[k] = base[k]; });
          } else {
            Object.keys(base).forEach((k) => {
              if (!(Number(this.config[k]) > 0)) this.config[k] = base[k];
            });
          }
          delete this.config.factorArrozPollo;
          delete this.config.factorArrozPato;
          delete this.config.factorArrozChaufa;
          delete this.config.factorArrozMariscos;
        },

        camposArroz() {
          return ['arrozBlanco', 'arrozVerde', 'arrozBeata', 'arrozRioLindo'];
        },

        destinosArroz() {
          return [
            { campo: 'arrozBlanco', id: 'arroz_blanco', clave: 'arroz-blanco', nombre: 'Arroz blanco', factorKey: 'factorArrozBlanco' },
            { campo: 'arrozVerde', id: 'arroz_verde', clave: 'arroz-verde', nombre: 'Arroz verde + Pato', factorKey: 'factorArrozVerde' },
            { campo: 'arrozBeata', id: 'arroz_beata', clave: 'arroz-beata', nombre: 'Arroz Beata', factorKey: 'factorArrozBeata' },
            { campo: 'arrozRioLindo', id: 'arroz_rio_lindo', clave: 'arroz-rio-lindo', nombre: 'Arroz Rio lindo', factorKey: 'factorArrozRioLindo' }
          ];
        },


        arrozUsado() {
          return this.redondear3(this.destinosArroz().reduce((a, d) => a + this.arrozHacia(d), 0));
        },

        guardarConfigLocal() {
          const relaciones = this.config.relaciones;
          const copia = JSON.parse(JSON.stringify(this.config));
          delete copia.relaciones;
          localStorage.setItem('inventario-conversiones', JSON.stringify(copia));
          this.config.relaciones = relaciones;
        },

        relacionesLib() {
          return window.InventarioRelaciones || null;
        },

        esRubroRetirado(rubro) {
          return rubro === 'chaufa-chancho' || !!this.relacionesLib()?.esRubroRetirado?.(rubro);
        },

        async cargarRelacionesGuardadas() {
          this._relacionesManuales = [];
          this._relacionesQuitadas = [];
          let remoto = null;
          let servidorOk = false;
          try {
            const data = await this.api('/inventario/relaciones');
            servidorOk = true;
            if (data && (Array.isArray(data.manuales) || Array.isArray(data.quitadas))) remoto = data;
          } catch (e) {
            remoto = null;
          }
          const lib = this.relacionesLib();
          const tieneRemoto = remoto && ((remoto.manuales || []).length || (remoto.quitadas || []).length);
          let cuerpo = tieneRemoto ? remoto : this.leerRelacionesLocal();
          if (!lib) return;
          const limpio = lib.sanearGuardado(cuerpo || {});
          this._relacionesManuales = limpio.manuales;
          this._relacionesQuitadas = limpio.quitadas;
          if (servidorOk && !tieneRemoto && (limpio.manuales.length || limpio.quitadas.length)) {
            this.persistirRelaciones();
          }
        },

        leerRelacionesLocal() {
          try {
            const propia = localStorage.getItem('inventario-relaciones');
            if (propia) return JSON.parse(propia);
            const raw = localStorage.getItem('inventario-conversiones');
            if (!raw) return { manuales: [], quitadas: [] };
            const guardado = JSON.parse(raw);
            const lista = guardado && Array.isArray(guardado.relaciones) ? guardado.relaciones : [];
            return { manuales: lista.map((r) => Object.assign({}, r, { manual: true })), quitadas: [] };
          } catch (e) {
            return { manuales: [], quitadas: [] };
          }
        },

        relacionQuitada(plato, rubro) {
          const lib = this.relacionesLib();
          if (!lib) return false;
          const k = lib.claveRelacion(plato, rubro);
          return (this._relacionesQuitadas || []).some((q) => lib.claveRelacion(q.plato, q.rubro) === k);
        },

        quitarTumbaRelacion(plato, rubro) {
          const lib = this.relacionesLib();
          if (!lib) return;
          const k = lib.claveRelacion(plato, rubro);
          this._relacionesQuitadas = (this._relacionesQuitadas || []).filter((q) => lib.claveRelacion(q.plato, q.rubro) !== k);
        },

        marcarRelacionManual(rel, anterior) {
          if (!rel) return;
          if (anterior && (this.norm(anterior.plato) !== this.norm(rel.plato) || this.norm(anterior.rubro) !== this.norm(rel.rubro))) {
            this._relacionesQuitadas = (this._relacionesQuitadas || []).concat([{ plato: anterior.plato, rubro: anterior.rubro }]);
          }
          rel.manual = true;
          this.quitarTumbaRelacion(rel.plato, rel.rubro);
          this._relacionesManuales = (this.config.relaciones || []).filter((r) => r && r.manual);
          this.persistirRelaciones();
        },

        persistirRelaciones() {
          const lib = this.relacionesLib();
          const cuerpo = lib
            ? lib.sanearGuardado({
                manuales: this._relacionesManuales || [],
                quitadas: this._relacionesQuitadas || []
              })
            : { manuales: [], quitadas: [] };
          this._relacionesManuales = cuerpo.manuales;
          this._relacionesQuitadas = cuerpo.quitadas;
          try {
            localStorage.setItem('inventario-relaciones', JSON.stringify(cuerpo));
          } catch (e) {}
          const ticket = (this._relSaveTicket || 0) + 1;
          this._relSaveTicket = ticket;
          this.api('/inventario/relaciones', {
            method: 'PUT',
            body: JSON.stringify(cuerpo)
          }).catch((e) => {
            if (this._relSaveTicket !== ticket) return;
            this.toastMessage = 'El vínculo quedó en este navegador. No se pudo guardar en el servidor: ' + (e.message || '');
          });
        },

        saboresHumita(n) {
          const m = String(n || '').match(/pachamanca\s+(\d+)\s+sabor/);
          const k = m ? Number(m[1]) : 0;
          return k >= 1 ? k : 0;
        },

        rubroDeGuarnicion(nombre) {
          const n = this.norm(nombre);
          if (!n || n.includes('ensalada') || n.includes('zarza') || n.includes('frijol') || n.includes('frejol')) return null;
          if (n.includes('yuca')) return { rubro: 'Yuca', nota: 'yuca' };
          if (n.includes('papa')) return { rubro: 'Papas', nota: 'papa' };
          if (n.includes('tamal') && n.includes('pollo')) return { rubro: 'Tamal de pollo', nota: 'tamal' };
          if (n.includes('tamal') && (n.includes('chancho') || n.includes('cerdo'))) return { rubro: 'Tamal de chancho', nota: 'tamal' };
          if (n.includes('arroz') && n.includes('verde')) return { rubro: 'Arroz verde + Pato', nota: 'arroz verde' };
          if (n.includes('arroz') && (n.includes('pato'))) return { rubro: 'Arroz verde + Pato', nota: 'arroz pato' };
          if (n.includes('arroz') && n.includes('beata')) return { rubro: 'Arroz Beata', nota: 'arroz beata' };
          if (n.includes('marisco') || n.includes('chaufa')) return null;
          if (n === 'arroz' || n.startsWith('arroz ')) return { rubro: 'Arroz blanco', nota: 'arroz' };
          return null;
        },

        consumeYuca(n) {
          if (n.includes('duo') && n.includes('marino')) return false;
          if (n.includes('ceviche') && n.includes('pota')) return false;
          if (n.includes('chicharron') && n.includes('pota')) return true;
          if (n.includes('chicharron') && n.includes('pescado')) return true;
          if (n.includes('jalea') && n.includes('pescado')) return true;
          if (n.includes('fuente') && n.includes('pollo') && !n.includes('chancho')) return true;
          if (n.includes('chicharron') && n.includes('pollo')) return true;
          if (n.includes('chicharron') && n.includes('trucha')) return true;
          if (n.includes('duo') && n.includes('truch')) return true;
          return false;
        },

        consumeInca300(n) {
          if (n.includes('pollada')) return true;
          if (n.includes('milanesa') && n.includes('junior')) return true;
          if (n.includes('filete') && n.includes('junior')) return true;
          if (n.includes('arroz con pollo')) return true;
          if (n.includes('seco') && n.includes('res')) return true;
          if (n.includes('pollo') && n.includes('olla')) return true;
          return false;
        },

        consumeCarnero(n) {
          return n.includes('seco') && (n.includes('carnero') || n.includes('cordero'));
        },

        nombrePizza(n) {
          if (!n.includes('pizza')) return '';
          if (/30\s*x\s*30/.test(n)) return 'Pizza grande 30x30';
          if (/20\s*x\s*20/.test(n)) return 'Pizza 20x20';
          if (n.includes('grande')) return 'Pizza grande 30x30';
          return '';
        },

        idPlatoStock(p) {
          const raw = p && (p.id != null ? p.id : p._id);
          const texto = raw && typeof raw === 'object'
            ? String(raw.$oid || (typeof raw.toString === 'function' ? raw.toString() : ''))
            : String(raw || '');
          return /^[a-f0-9]{24}$/i.test(texto) ? texto : '';
        },
        stockMozosPlatos() {
          if (!this.stockMozos) return [];
          const q = this.norm(this.stockMozos.busquedaPlato || '');
          const vistos = new Set();
          const out = [];
          (this.platosCarta || []).forEach((p) => {
            if (out.length >= 40) return;
            const platoId = this.idPlatoStock(p);
            if (!platoId || vistos.has(platoId)) return;
            if (q && !this.norm(p.nombre).includes(q)) return;
            vistos.add(platoId);
            out.push({ platoId, nombre: p.nombre || platoId });
          });
          return out;
        },
        stockMozosProductos() {
          if (!this.stockMozos) return [];
          const q = this.norm(this.stockMozos.busquedaProd || '');
          const fam = this.stockMozos.familia;
          const vistos = new Set();
          const out = [];
          (this.stockMozosItems || []).forEach((it) => {
            if (out.length >= 80 || !it || !it.clave || vistos.has(it.clave) || it.disponible === false) return;
            if (fam && fam !== 'todas' && it.familiaId !== fam) return;
            if (q && !this.norm(it.nombre).includes(q) && !this.norm(it.familia).includes(q)) return;
            vistos.add(it.clave);
            out.push(it);
          });
          return out;
        },
        stockMozosDelPlato() {
          const id = String(this.stockMozos && this.stockMozos.platoId || '');
          if (!id) return [];
          return (this.stockMozos.vinculos || []).filter((x) => String(x.platoId) === id);
        },
        stockMozosNombreProducto(clave) {
          const it = (this.stockMozosItems || []).find((x) => x.clave === clave);
          return it ? it.nombre : clave;
        },
        stockMozosEtiqueta(platoId) {
          const lista = (this.stockMozos.vinculos || []).filter((x) => String(x.platoId) === String(platoId));
          if (!lista.length) return 'Sin vínculo';
          return lista.map((v) => {
            const nombre = this.stockMozosNombreProducto(v.clave);
            return v.abreviatura ? (v.abreviatura + ' · ' + nombre) : nombre;
          }).join('   ');
        },
        stockPersonalUsuarios(superficie) {
          const usuarios = new Map(this.stockPersonal.usuarios.map((usuario) => [usuario.id, usuario]));
          this.stockPersonal.config[superficie].usuarios.forEach((id) => {
            if (!usuarios.has(id)) usuarios.set(id, { id, nombre: id });
          });
          return Array.from(usuarios.values());
        },
        async cargarConfigStockPersonal() {
          const panel = this.stockPersonal;
          if (panel.cargando || panel.guardando) return;
          panel.config = null;
          panel.cargando = true;
          panel.estado = 'Cargando…';
          panel.error = '';
          try {
            const [config, stock, usuarios] = await Promise.all([
              this.api('/inventario/stock-visible'),
              this.api('/inventario/stock'),
              this.api('/mozos')
            ]);
            const porId = new Map();
            (Array.isArray(usuarios) ? usuarios : []).forEach((usuario) => {
              const id = String(usuario?._id || '').toLowerCase();
              if (!/^[a-f0-9]{24}$/.test(id)) return;
              const nombre = [usuario.nombres, usuario.apellidos].filter(Boolean).join(' ').trim();
              porId.set(id, { id, nombre: nombre || usuario.name || id });
            });
            panel.usuarios = Array.from(porId.values()).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
            this.stockMozosItems = stock.items || [];
            this.stockMozosFamilias = stock.familias || [];
            panel.config = config;
          } catch (error) {
            panel.error = error.message || 'No se pudo leer la configuración';
          } finally {
            panel.cargando = false;
            panel.estado = '';
          }
        },
        async guardarConfigStockPersonal(superficie) {
          const panel = this.stockPersonal;
          if (!panel.config || panel.guardando) return;
          const campo = superficie || 'catalogo';
          const cuerpo = superficie
            ? { superficie, ...panel.config[superficie] }
            : { catalogo: panel.config.catalogo };
          panel.guardando = true;
          panel.estado = 'Guardando…';
          panel.error = '';
          try {
            const data = await this.api('/inventario/stock-visible', {
              method: 'PUT',
              body: JSON.stringify(cuerpo)
            });
            panel.config[campo] = data[campo];
            panel.estado = 'Guardado';
          } catch (error) {
            panel.estado = '';
            panel.error = error.message || 'No se pudo guardar';
          } finally {
            panel.guardando = false;
          }
        },
        stockCocinaLista() {
          const q = String(this.stockCocina.busqueda || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
          const fam = this.stockCocina.familia || 'todas';
          return (this.stockCocina.filas || []).filter((fila) => {
            if (fam !== 'todas' && String(fila.familiaId || '') !== fam) return false;
            if (!q) return true;
            const nombre = String(fila.nombre || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
            const corto = String(fila.abreviatura || '').toLowerCase();
            return nombre.includes(q) || corto.includes(q) || String(fila.familia || '').toLowerCase().includes(q);
          });
        },
        async cargarConfigStockCocina() {
          try {
            const data = await this.api('/inventario/stock-cocina');
            this.stockCocina.filas = Array.isArray(data.filas) ? data.filas : [];
            this.stockCocina.familias = Array.isArray(data.familias) ? data.familias : [];
            this.stockCocina.error = '';
          } catch (error) {
            this.stockCocina.error = error.message || 'No se pudo leer la configuración de cocina';
          }
        },
        async guardarFilaStockCocina(fila, patch) {
          if (!fila || !fila.clave) return;
          try {
            const data = await this.api('/inventario/stock-cocina', {
              method: 'PUT',
              body: JSON.stringify({
                clave: fila.clave,
                abreviatura: patch && patch.abreviatura != null ? patch.abreviatura : fila.abreviatura,
                tipo: patch && patch.tipo ? patch.tipo : fila.tipo
              })
            });
            this.stockCocina.filas = Array.isArray(data.filas) ? data.filas : this.stockCocina.filas;
            this.stockCocina.error = '';
          } catch (error) {
            this.stockCocina.error = error.message || 'No se pudo guardar';
          }
        },
        async cargarConfigStockMozos() {
          try {
            const [cfg, stock] = await Promise.all([
              this.api('/inventario/stock-mozos'),
              this.api('/inventario/stock')
            ]);
            this.stockMozos.mostrar = cfg.mostrar === true;
            this.stockMozos.vinculos = Array.isArray(cfg.vinculos) ? cfg.vinculos : [];
            this.stockMozos.estilo = cfg.estilo === 'modal' ? 'modal' : 'inline';
            this.stockMozos.conAbreviatura = cfg.conAbreviatura === true;
            this.stockMozos.cero = cfg.cero === 'parpadeo' ? 'parpadeo' : 'rojo';
            this.stockMozos.error = '';
            this.stockMozosItems = stock.items || [];
            this.stockMozosFamilias = stock.familias || [];
          } catch (error) {
            this.stockMozos.error = error.message || 'No se pudo leer la configuración';
          }
        },
        aplicarEstiloMozos(data) {
          if (!data) return;
          if (data.estilo === 'modal' || data.estilo === 'inline') this.stockMozos.estilo = data.estilo;
          if (typeof data.conAbreviatura === 'boolean') this.stockMozos.conAbreviatura = data.conAbreviatura;
          if (data.cero === 'rojo' || data.cero === 'parpadeo') this.stockMozos.cero = data.cero;
        },
        async guardarEstiloMozos(patch) {
          try {
            const data = await this.api('/inventario/stock-mozos', { method: 'PUT', body: JSON.stringify(patch || {}) });
            this.aplicarEstiloMozos(data);
            this.stockMozos.error = '';
          } catch (error) {
            this.stockMozos.error = error.message || 'No se pudo guardar el estilo';
          }
        },
        async guardarMostrarStockMozos(mostrar) {
          this.stockMozos.mostrar = mostrar === true;
          try {
            const data = await this.api('/inventario/stock-mozos', { method: 'PUT', body: JSON.stringify({ mostrar: mostrar === true }) });
            this.stockMozos.mostrar = data.mostrar === true;
            this.stockMozos.vinculos = data.vinculos || this.stockMozos.vinculos;
            this.stockMozos.error = '';
          } catch (error) {
            this.stockMozos.error = error.message || 'No se pudo guardar';
          }
        },
        async guardarVinculoStockMozos() {
          if (!this.stockMozos.platoId || !this.stockMozos.clave) {
            this.stockMozos.error = 'Elige un plato y un producto';
            return;
          }
          this.stockMozos.guardando = true;
          try {
            const data = await this.api('/inventario/stock-mozos', {
              method: 'PUT',
              body: JSON.stringify({ poner: { platoId: String(this.stockMozos.platoId), clave: this.stockMozos.clave, abreviatura: this.stockMozos.abreviatura } })
            });
            this.stockMozos.vinculos = data.vinculos || [];
            this.stockMozos.mostrar = data.mostrar === true;
            this.stockMozos.abreviatura = '';
            this.stockMozos.error = '';
          } catch (error) {
            this.stockMozos.error = error.message || 'No se pudo guardar el vínculo';
          }
          this.stockMozos.guardando = false;
        },
        async quitarVinculoStockMozos(clave) {
          if (!this.stockMozos.platoId || !clave) {
            this.stockMozos.error = 'Elige el producto del plato';
            return;
          }
          try {
            const data = await this.api('/inventario/stock-mozos', {
              method: 'PUT',
              body: JSON.stringify({ quitar: { platoId: String(this.stockMozos.platoId), clave: clave } })
            });
            this.stockMozos.vinculos = data.vinculos || [];
            if (this.stockMozos.clave === clave) this.stockMozos.clave = '';
            this.stockMozos.error = '';
          } catch (error) {
            this.stockMozos.error = error.message || 'No se pudo quitar el vínculo';
          }
        },

        async cargarPlatos() {
          try {
            const data = await this.api('/platos');
            const lista = (Array.isArray(data) ? data : (data.platos || [])).filter((p) => p && p.isActive !== false);
            const vistos = new Set();
            this.platosCarta = lista.map((p, i) => {
              const comps = (p.complementos || []).map((g) => {
                const ops = (g.opciones || []).map((o) => o.nombre).filter(Boolean).join(', ');
                return ops ? ((g.grupo || 'Complemento') + ': ' + ops) : '';
              }).filter(Boolean);
              const rawId = p._id && p._id.$oid ? p._id.$oid : (p._id || p.id || i);
              let clave = 'plato-' + String(rawId);
              if (vistos.has(clave)) clave = clave + '-' + i;
              vistos.add(clave);
              const ficha = this.fichaComplementosDePlato(p);
              return {
                clave,
                nombre: p.nombre || ('Plato ' + (i + 1)),
                nombreCocina: p.nombreCocina || '',
                categoria: p.categoria || '',
                categorias: Array.isArray(p.categorias) ? p.categorias.join(' ') : '',
                grupoSos: p.grupoSos || '',
                complemento: comps.join(' · '),
                tipos: Array.isArray(p.tipos) ? p.tipos.slice() : (p.tipo ? [p.tipo] : []),
                guarniciones: ficha.guarniciones,
                variaciones: ficha.variaciones,
                saboresPorUnidad: ((p.complementos || []).map((g) => Number(g && g.saboresPorUnidad)).find((n) => n >= 1)) || null,
                id: rawId
              };
            });
            const relaciones = [];
            const push = (plato, rubro, cantidad, nota, complemento) => {
              relaciones.push({
                id: relaciones.length + 1,
                rubro,
                plato: plato.nombre,
                complemento: complemento || plato.categoria || '',
                cantidad,
                unidadNota: nota
              });
            };
            this.platosCarta.forEach((p) => {
              const n = this.norm(p.nombre);
              const c = this.norm(p.complemento);
              const texto = (n + ' ' + c).trim();
              if (n.includes('baby') && n.includes('pollo') && n.includes('lena')) push(p, 'Pollo Baby', 0.5, 'medio pollo');
              else if (n.includes('filete de pollo')) push(p, 'Filete de pollo', 1, 'filete');
              else if (n.includes('filete junior')) push(p, 'Filete de pollo', 0.5, 'filete');
              else if (((n.includes('mix') || n.includes('mixto')) && n.includes('lena')) || (n.includes('1/4 pollo') && n.includes('lena'))) {
                push(p, 'Pecho a la Leña', 1, 'pecho', 'Parte pecho');
                push(p, 'Pierna a la leña', 1, 'pierna', 'Parte pierna. Solo cocido');
                if ((n.includes('mix') || n.includes('mixto')) && n.includes('lena')) push(p, 'Pieza de panceta', 3, 'pieza', 'Panceta del mix');
              }
              else if (n.includes('pachamanca') && (n.includes('pollo') || c.includes('pollo'))) push(p, 'Pollo pachamanca pierna', 1, 'pieza', 'Sabor: Pollo');
              else if (n.includes('chicharron de pollo a la bbq') || n.includes('chicharron de pollo bbq')) push(p, 'Chi. pollo a la BBQ', 1, 'pieza');
              else if (n.includes('acevichada') && n.includes('pollo')) push(p, 'Chi. pollo acevichada', 1, 'pieza');
              else if (n.includes('chicharron de pollo chico') || n.includes('chicharron pollo chico')) push(p, 'Chicharrón de pollo', 1, 'pieza');
              else if (n.includes('fuente') && n.includes('chicharron') && n.includes('pollo')) push(p, 'Chicharrón de pollo', 2, 'filete');
              else if (n.includes('chaufa') && n.includes('pollo')) push(p, 'Chaufa de pollo', 1, 'pechuga');
              else if (n.includes('saltado') && n.includes('pollo')) push(p, 'Salt de pollo', 1, 'pechuga');
              else if (n.includes('milanesa') && n.includes('junior')) push(p, 'Milanesa', 1, 'milanesa');
              else if (n.includes('milanesa')) push(p, 'Milanesa', 1, 'milanesa');
              else if (this.esPanConPollo(p.nombre)) push(p, 'Sandwich', 1, 'pza');
              else if (n.includes('pollada')) push(p, 'Pollada', 1, 'pollada');
              else if (n.includes('arroz beata') || (n.includes('beata') && n.includes('arroz'))) push(p, 'Arroz Beata', 1, 'beata');
              else if (n.includes('arroz verde') || n.includes('arroz con pato') || n.includes('arroz de pato')) push(p, 'Arroz verde + Pato', 1, 'verde + pato');
              else if (n.includes('arroz con pollo')) push(p, 'Arroz con pollo', 1, 'octavo', 'Sale de Octavo de pollo');
              else if (n.includes('pollo a la olla') || (n.includes('pollo') && /\bolla\b/.test(n))) push(p, 'Pollo a la olla', 1, 'octavo', 'Sale de Octavo de pollo');
              else if (n.includes('caldo') && n.includes('pollo')) push(p, 'Caldo de pollo', 1, 'octavo', 'Sale de Octavo de pollo. Solo crudo');
              else if (/\btamal\b/.test(n) && n.includes('pollo')) push(p, 'Tamal de pollo', 1, 'tamal');
              else if (/\btamal\b/.test(n) && (n.includes('chancho') || n.includes('cerdo'))) push(p, 'Tamal de chancho', 1, 'tamal');
              else if (n === 'delicia' || n.includes('delicias')) push(p, 'Delicias', 1, 'delicia');
              else if (/\bhelados?\b/.test(n)) push(p, 'Helados', 1, 'helado');
              else if (n.includes('salchipapa') || n.includes('hotdog') || n.includes('hot dog')) push(p, 'Hotdog', 1, 'hotdog');
              else if (/papa frita|papas fritas/.test(n)) push(p, 'Papas', 1, 'papa fritas');
              const guarnicion = (extra) => (p.complemento ? p.complemento + ' · ' : '') + extra;
              const ya = (rubro) => relaciones.some((r) => r.plato === p.nombre && r.rubro === rubro);
              const esChaufa = n.includes('chaufa');
              const opcionesGuarni = p.guarniciones || [];
              const porGuarni = {};
              opcionesGuarni.forEach((g) => {
                const dest = this.rubroDeGuarnicion(g);
                if (!dest) return;
                if (!porGuarni[dest.rubro]) porGuarni[dest.rubro] = { nota: dest.nota, opciones: [] };
                porGuarni[dest.rubro].opciones.push(g);
              });
              Object.keys(porGuarni).forEach((rubro) => {
                if (ya(rubro)) return;
                const info = porGuarni[rubro];
                push(p, rubro, 1, info.nota, 'Solo si el mozo elige ' + info.opciones.join(' o '));
              });
              const tieneGuarni = opcionesGuarni.length > 0;
              if (!tieneGuarni && /papa frita|papas fritas/.test(texto) && !ya('Papas')) {
                push(p, 'Papas', 1, 'papa fritas', guarnicion('Guarnición: papa fritas'));
              }
              if (!tieneGuarni && /\barroz\b/.test(texto) && !esChaufa && !n.includes('marisco') && !n.includes('beata') && !n.includes('arroz verde') && !n.includes('arroz con pollo') && !n.includes('arroz con pato') && !n.includes('arroz de pato') && !ya('Arroz blanco') && !ya('Arroz verde + Pato') && !ya('Arroz Beata')) {
                push(p, 'Arroz blanco', 1, 'arroz blanco', guarnicion('Guarnición: arroz blanco'));
              }
              if (/\btamal\b/.test(n) && n.includes('pollo') && !ya('Tamal de pollo')) {
                push(p, 'Tamal de pollo', 1, 'tamal', guarnicion('Guarnición: tamal de pollo'));
              }
              if (/\btamal\b/.test(n) && (n.includes('chancho') || n.includes('cerdo')) && !ya('Tamal de chancho')) {
                push(p, 'Tamal de chancho', 1, 'tamal', guarnicion('Guarnición: tamal de chancho'));
              }
              if ((n === 'humita' || n.startsWith('humita ')) && !ya('Humita')) {
                push(p, 'Humita', 1, 'humita');
              }
              if ((n === 'bistec' || n === 'bisteck' || n.startsWith('bistec ') || n.startsWith('bisteck ')) && !ya('Carne Bistec')) {
                push(p, 'Carne Bistec', 1, 'bistec');
              }
              if (n.startsWith('pachamanca') && !n.includes('sin sabor') && !ya('Humita')) {
                const cant = this.saboresHumita(n) || 1;
                push(p, 'Humita', cant, 'humita', cant + (cant === 1 ? ' humita, da igual la pieza' : ' humitas, da igual la pieza'));
              }
              const esPlatoMenu = (n.includes('caldo') && n.includes('pollo'))
                || n.includes('arroz con pollo')
                || n.includes('pollo a la olla')
                || (n.includes('pollo') && /\bolla\b/.test(n));
              if (esPlatoMenu) {
                const rubroGrupo = n.includes('arroz con pollo')
                  ? 'Arroz con pollo'
                  : ((n.includes('pollo a la olla') || (n.includes('pollo') && /\bolla\b/.test(n))) ? 'Pollo a la olla' : 'Caldo de pollo');
                if (!ya(rubroGrupo)) push(p, rubroGrupo, 1, 'octavo', 'Sale de Octavo de pollo');
                if (!ya('Octavo de pollo')) push(p, 'Octavo de pollo', 1, 'octavo', '1 octavo. 2 octavos restan 1 pecho o 1 pierna');
              }
              if ((n.includes('arroz con pato') || n.includes('arroz de pato'))) {
                if (!ya('Pecho de Pato')) push(p, 'Pecho de Pato', 1, 'pecho', 'Parte pecho');
                if (!ya('Pierna de pato')) push(p, 'Pierna de pato', 1, 'pierna', 'Parte pierna');
              }
              if (n.startsWith('pachamanca') && !n.includes('sin sabor')) {
                if (!ya('Pollo pachamanca pierna')) push(p, 'Pollo pachamanca pierna', 1, 'pieza', 'Sabor: Pollo');
                if (!ya('Cerdo pachamanca')) push(p, 'Cerdo pachamanca', 1, 'pieza', 'Sabor: Chancho');
                if (!ya('Carne Pachamanca')) push(p, 'Carne Pachamanca', 1, 'pieza', 'Sabor: Res');
                if (!ya('Carnero pachamanca')) push(p, 'Carnero pachamanca', 1, 'pieza', 'Sabor: Carnero');
              }
              const tipoBebidaPlato = this.tipoBebida(p);
              if (tipoBebidaPlato && !ya(p.nombre)) push(p, p.nombre, 1, tipoBebidaPlato);
              if (!opcionesGuarni.some((g) => this.norm(g).includes('yuca')) && this.consumeYuca(n) && !ya('Yuca')) push(p, 'Yuca', 1, 'yuca');
              if (this.consumeInca300(n) && !ya('Inca Kola 300ml')) {
                push(p, 'Inca Kola 300ml', 1, 'inca kola 300ml', 'Solo si el mozo elige Inka cola 300ml');
              }
              if (this.consumeCarnero(n) && !ya('Seco de carnero') && !ya('Seco de cordero')) push(p, 'Seco de carnero', 1, 'porción');
              if (n.includes('frugos') && !ya('Frugos 1.5L')) push(p, 'Frugos 1.5L', 1, 'frugos');
              const pizza = this.nombrePizza(n);
              if (pizza && !ya(pizza)) push(p, pizza, 1, 'pizza');
              if (n.includes('chaufa') && n.includes('chancho')) {
                if (!ya('Pieza de panceta') && !ya('Trozo de panceta')) push(p, 'Pieza de panceta', 1, 'pieza');
              } else if ((n.includes('chancho') && n.includes('lena') && n.includes('bbq')) || (n.includes('chancho') && n.includes('bbq') && n.includes('lena'))) {
                if (!ya('Pieza de panceta') && !ya('Trozo de panceta')) push(p, 'Pieza de panceta', 6, 'pieza');
              } else if (n.includes('chancho') && n.includes('lena')) {
                if (!ya('Pieza de panceta') && !ya('Trozo de panceta')) push(p, 'Pieza de panceta', 4, 'pieza');
              }
              if (n.includes('desayuno criollo')) {
                if (!ya('Chicharrón de chancho crudo')) push(p, 'Chicharrón de chancho crudo', 0.5, 'porción');
              } else if (n.includes('fuente') && n.includes('chicharron') && n.includes('chancho')) {
                if (!ya('Chicharrón de chancho crudo')) push(p, 'Chicharrón de chancho crudo', 2, 'porción');
              } else if ((n.includes('1/2') || n.includes('medio')) && n.includes('chicharron') && n.includes('chancho')) {
                if (!ya('Chicharrón de chancho crudo')) push(p, 'Chicharrón de chancho crudo', 0.5, 'porción');
              } else if (n.includes('chicharron') && n.includes('chancho')) {
                if (!ya('Chicharrón de chancho crudo')) push(p, 'Chicharrón de chancho crudo', 1, 'porción');
              }
              if (n.includes('duo') && n.includes('marino')) {
                if (!ya('Pieza de pescado')) push(p, 'Pieza de pescado', 2, 'pieza');
              } else if (!n.includes('trucha') && (n.includes('pescado frito') || (n.includes('jalea') && n.includes('pescado')) || (n.includes('chicharron') && n.includes('pescado')) || (n.includes('ceviche') && n.includes('pescado')) || n === 'ceviche')) {
                if (!ya('Pieza de pescado')) push(p, 'Pieza de pescado', 1, 'pieza');
              }
              if ((n.includes('ceviche') || n.includes('chicharron')) && n.includes('pota')) {
                if (!ya('Pieza de pota')) push(p, 'Pieza de pota', 1, 'pieza');
              }
              if ((n.includes('1/2') || n.includes('medio')) && n.includes('cuy')) {
                if (!ya('Cuy')) push(p, 'Cuy', 0.5, 'medio cuy');
              } else if (n.includes('cuy') && !n.includes('yuca')) {
                if (!ya('Cuy')) push(p, 'Cuy', 1, 'cuy');
              }
            });
            if (!relaciones.some((r) => this.norm(r.plato).includes('filete junior') && (r.rubro === 'Filete' || r.rubro === 'Filete de pollo'))) {
              relaciones.push({ id: relaciones.length + 1, rubro: 'Filete', plato: 'Filete junior', complemento: 'U342 · Descuenta 0.5 de Filete Pollo Crudo', cantidad: 0.5, unidadNota: 'filete' });
            }
            const lib = this.relacionesLib();
            this.config.relaciones = lib
              ? lib.fusionarRelaciones(relaciones, { manuales: this._relacionesManuales || [], quitadas: this._relacionesQuitadas || [] })
              : relaciones;
            this.normalizarRelacionesArroz();
            this.asegurarRelacionesDeTabla();
            if (this.platosCarta[0]) this.nuevaRelacion.plato = this.platosCarta[0].nombre;
            this.sincronizarBebidas();
          } catch (e) {
            const lib = this.relacionesLib();
            if (lib) {
              this.config.relaciones = lib.fusionarRelaciones(this.config.relaciones || [], {
                manuales: this._relacionesManuales || [],
                quitadas: this._relacionesQuitadas || []
              });
            }
            this.normalizarRelacionesArroz();
            this.asegurarRelacionesDeTabla();
            this.toastMessage = 'No se pudieron cargar los platos: ' + e.message;
          }
        },

        periodo: 'hoy',
        // La tabla y Transformar no comparten período. Cada uno carga su propio rango.
        periodoTransformar: 'hoy',
        customDesdeTransformar: '',
        customHastaTransformar: '',
        _kardexVista: '',
        _cacheKardex: { tabla: null, transformar: null },
        showTurnoDiaNoche: false,
        turnosCajas: [],
        turnosSegmentos: [],
        primerCierreHoyAt: null,
        cierresHoyCount: 0,
        turnosLimaYMD: '',
        _turnosAutoNocheHecho: false,
        periodos: [
          { id: 'hoy', label: 'Hoy' },
          { id: 'ayer', label: 'Ayer' },
          { id: '7dias', label: '7 días' },
          { id: '30dias', label: '30 días' },
          { id: 'mes', label: 'Este mes' },
          { id: 'anio', label: '1 año' }
        ],
        customDesde: '',
        customHasta: '',
        reporteDiaAbierto: false,
        reporteDiaFecha: '',
        reporteDiaTabla: 1,
        reporteDiaCargando: false,
        reporteDiaError: '',
        reporteDiaSolicitud: 0,
        reporteDiaVista: { filas: [], productos: [], ventas: [], movimientos: [] },
        reporteDiaSector: 'todos',
        reporteDiaEditando: false,
        reporteDetalles: (() => {
          let guardado;
          try { guardado = JSON.parse(localStorage.getItem('inventario-reporte-detalles')); } catch (e) {}
          return { ingreso: guardado?.ingreso !== false, venta: guardado?.venta === true };
        })(),
        reporteOcultos: (() => { try { const v = JSON.parse(localStorage.getItem('inventario-reporte-ocultos') || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } })(),
        origenIngreso: null,
        motivoSaldoReal: null,
        recorridoIngreso: [],
        paseRevirtiendo: '',
        ventaAbierta: false,
        modalComandaVer: false,
        comandaVerUrl: '',
        ventaCerrando: false,
        ventaFiltroUso: 'todos',
        ventaBusqueda: '',
        ventaContador: 0,
        usosVenta: [
          { id: 'cocido', nombre: 'Cocido', color: '#d4af37' },
          { id: 'crudo', nombre: 'Crudo', color: '#34d399' },
          { id: 'reserva', nombre: 'Reserva', color: '#60a5fa' },
          { id: 'manual', nombre: 'Manual', color: '#ff4d4d' }
        ],
        ventaFiltro: null,
        ventaDesdeReporte: false,
        ventaEliminando: false,
        ingresoLupa: null,
        desgloseGrupo: null,
        ingresoGrupo: null,
        modalGrupoCerrando: false,
        ventaManualAbierta: false,
        ventaManualFila: null,
        ventaManualSector: null,
        ventaManualCantidad: 1,
        ventaManualMotivo: '',
        ventaManualGuardando: false,
        ventaManualModo: 'unidad',
        ventaManualPlatoKey: '',
        ventaManualPlatos: 1,
        ventaManualCorte: '',
        ventaManualTipoTira: '',
        saldoRealCuadro: null,
        saldoRealCuadroGuardando: false,
        saldoRealCuadro: null,
        saldoRealCuadroGuardando: false,
        descargaSector: { destino: null, motivo: '', pechugas: 0, piernas: 0 },
        sectoresAbierto: false,
        sectoresCargando: false,
        sectoresMovs: [],
        sectoresSector: 'todos',
        sectoresProducto: '',
        sectoresProductoFijo: '',
        sectoresPeriodo: 'hoy',
        sectoresCustomDesde: '',
        sectoresCustomHasta: '',
        bloqueo: {
          abierto: false, tab: 'productos', busqueda: '', motivo: '', hasta: '', desde: '', duracionTexto: '', vencido: false, lineas: {},
          // modo: 'sin' (sin límite) · 'preset' · 'custom' (N horas/días/semanas) · 'fecha' (fecha exacta) · 'mantener' (el fin ya guardado)
          duracion: { modo: 'sin', preset: '', cantidad: 2, unidad: 'h', fecha: '' }
        },
        bloqueoAhora: Date.now(),
        ingresoAbierto: {},
        ventasPeriodo: [],
        graficoSerie: [],
        graficoProducto: '',
        graficoCargando: false,
        graficoRecortado: false,
        periodoGrafico: 'hoy',
        customDesdeGrafico: '',
        customHastaGrafico: '',
        graficoFilas: [],
        graficoMovimientos: [],
        graficoVentas: [],
        graficoError: '',
        _graficoSolicitud: 0,
        cocidoOpciones: [],
        draftCocido: [],
        movimientosPeriodo: [],
        _movimientosRangoKardex: '',
        movimientosTurno: [],
        // En Noche el tramo empieza al cierre. Aquí va el día operativo completo,
        // para que pecho y pierna del octavo no se pierdan con el saldo anterior.
        movimientosOctavoDia: null,
        ventaInfo: null,

        diaOffset(base, dias) {
          const dt = new Date(base + 'T12:00:00-05:00');
          dt.setDate(dt.getDate() + dias);
          return ymdLima(dt);
        },

        periodosVisibles() {
          const cajas = (this.turnosCajas || []).map((s) => ({ id: s.id, label: s.label }));
          if (!this.showTurnoDiaNoche) return cajas.concat(this.periodos);
          return [{ id: 'dia', label: 'Día' }].concat(cajas).concat([{ id: 'noche', label: 'Noche' }]).concat(this.periodos);
        },

        periodosTabla() {
          const quitar = { '7dias': 1, '30dias': 1, mes: 1, anio: 1 };
          return this.periodosVisibles().filter((p) => !quitar[p.id]);
        },

        fechaDiaTabla() {
          const id = this.periodo || 'hoy';
          if (id === 'hoy') return this.fechaHoy();
          if (id === 'ayer') return this.diaOffset(this.fechaHoy(), -1);
          if (window.TurnosDiaNoche && window.TurnosDiaNoche.esSegmento(id)) return this.ymdOperativo();
          if (id === 'custom' && this.customDesde && this.customDesde === this.customHasta) return this.customDesde;
          return '';
        },

        fechaDiaTransformar() {
          const id = this.periodoTransformar || 'hoy';
          if (id === 'hoy') return this.fechaHoy();
          if (id === 'ayer') return this.diaOffset(this.fechaHoy(), -1);
          if (window.TurnosDiaNoche && window.TurnosDiaNoche.esSegmento(id)) return this.ymdOperativo();
          if (id === 'custom' && this.customDesdeTransformar && this.customDesdeTransformar === this.customHastaTransformar) {
            return this.customDesdeTransformar;
          }
          return '';
        },

        rangoDe(periodo, desdeCustom, hastaCustom) {
          const hoy = this.fechaHoy();
          const id = periodo || 'hoy';
          if (window.TurnosDiaNoche && window.TurnosDiaNoche.esSegmento(id)) {
            const dia = this.ymdOperativo();
            return { desde: dia, hasta: dia, ...(id === 'dia' || id === 'noche' ? { turno: id } : {}) };
          }
          if (id === 'ayer') {
            const ayer = this.diaOffset(hoy, -1);
            return { desde: ayer, hasta: ayer };
          }
          if (id === '7dias') return { desde: this.diaOffset(hoy, -6), hasta: hoy };
          if (id === '30dias') return { desde: this.diaOffset(hoy, -29), hasta: hoy };
          if (id === 'mes') return { desde: hoy.slice(0, 7) + '-01', hasta: hoy };
          if (id === 'anio') return { desde: this.diaOffset(hoy, -364), hasta: hoy };
          if (id === 'custom') return { desde: desdeCustom || hoy, hasta: hastaCustom || hoy };
          return { desde: hoy, hasta: hoy };
        },

        rangoPeriodo() {
          const hoy = this.fechaHoy();
          if (!this.customDesde) this.customDesde = hoy;
          if (!this.customHasta) this.customHasta = hoy;
          return this.rangoDe(this.periodo, this.customDesde, this.customHasta);
        },

        rangoPeriodoTransformar() {
          const hoy = this.fechaHoy();
          if (!this.customDesdeTransformar) this.customDesdeTransformar = hoy;
          if (!this.customHastaTransformar) this.customHastaTransformar = hoy;
          return this.rangoDe(this.periodoTransformar || 'hoy', this.customDesdeTransformar, this.customHastaTransformar);
        },

        vistaKardex() {
          return this.activeTab === 'transformar' ? 'transformar' : 'tabla';
        },

        periodoVista() {
          return this.vistaKardex() === 'transformar' ? (this.periodoTransformar || 'hoy') : this.periodo;
        },

        rangoVista() {
          return this.vistaKardex() === 'transformar' ? this.rangoPeriodoTransformar() : this.rangoPeriodo();
        },

        vistaDesfasada() {
          if (this.activeTab === 'transformar') return this._kardexVista !== 'transformar';
          if (this.activeTab === 'tabla') return this._kardexVista === 'transformar';
          return false;
        },

        setPeriodo(id) {
          this.periodo = id;
          this.activarSkeletonTabla();
          const r = this.rangoPeriodo();
          if (r.desde && String(r.desde).indexOf('T') === -1) {
            this.customDesde = r.desde;
            this.customHasta = r.hasta;
          }
          this.cargarKardex();
        },

        usarRangoManual() {
          this.periodo = 'custom';
          this.cargarKardex();
        },

        usarDiaTabla(valor) {
          if (!valor) return;
          this.customDesde = valor;
          this.customHasta = valor;
          this.periodo = 'custom';
          this.activarSkeletonTabla();
          this.cargarKardex();
        },

        setPeriodoTransformar(id) {
          this.periodoTransformar = id;
          if (this.activeTab === 'transformar') this.activarSkeletonTabla();
          const r = this.rangoPeriodoTransformar();
          if (r.desde && String(r.desde).indexOf('T') === -1) {
            this.customDesdeTransformar = r.desde;
            this.customHastaTransformar = r.hasta;
          }
          if (this.activeTab === 'transformar') this.cargarKardex();
        },

        usarRangoManualTransformar() {
          this.periodoTransformar = 'custom';
          if (this.activeTab === 'transformar') this.cargarKardex();
        },

        usarDiaTransformar(valor) {
          if (!valor) return;
          this.customDesdeTransformar = valor;
          this.customHastaTransformar = valor;
          this.periodoTransformar = 'custom';
          if (this.activeTab === 'transformar') {
            this.activarSkeletonTabla();
            this.cargarKardex();
          }
        },

        async refrescarTurnos(recargar) {
          if (!window.TurnosDiaNoche) return;
          let data = null;
          try { data = await this.api('/cierre-caja/turnos-dia'); } catch (e) { data = null; }
          const prev = this.periodo;
          const prevT = this.periodoTransformar;
          const cortePrevio = this.primerCierreHoyAt;
          const lima = this.turnosLimaYMD;
          const visto = this._periodoActivoVisto;
          const auto = this._turnosAutoNocheHecho;
          const opts = (get, set) => ({
            getPeriod: get,
            setPeriod: set,
            hoyValues: ['hoy'],
            diaValue: 'dia',
            nocheValue: 'noche',
            autoNoche: true
          });
          window.TurnosDiaNoche.applyPayload(this, data, opts(() => this.periodo, (v) => { this.periodo = v; }));
          const limaFin = this.turnosLimaYMD;
          const vistoFin = this._periodoActivoVisto;
          const autoFin = this._turnosAutoNocheHecho;
          this.turnosLimaYMD = lima;
          this._periodoActivoVisto = visto;
          this._turnosAutoNocheHecho = auto;
          window.TurnosDiaNoche.applyPayload(this, data, opts(() => this.periodoTransformar, (v) => { this.periodoTransformar = v; }));
          this.turnosLimaYMD = limaFin;
          this._periodoActivoVisto = vistoFin;
          this._turnosAutoNocheHecho = autoFin;
          if (recargar && (this.periodo !== prev || this.periodoTransformar !== prevT || cortePrevio !== this.primerCierreHoyAt)) {
            await this.cargarKardex();
          }
        },

        irA(tab) {
          if (tab && tab !== 'tabla') this.tabMontada[tab] = true;
          const entra = tab === 'transformar' && this.activeTab !== 'transformar';
          const sale = this.activeTab === 'transformar' && tab !== 'transformar';
          if (entra || sale) {
            const destino = entra ? 'transformar' : 'tabla';
            const cache = this._cacheKardex && this._cacheKardex[destino];
            const q = this.queryRango(destino === 'transformar' ? this.rangoPeriodoTransformar() : this.rangoPeriodo());
            if (cache && cache.q === q) {
              this.pintarCacheKardex(cache);
              this._kardexVista = destino;
            }
          }
          this.activeTab = tab;
          if (tab !== 'tabla') this.filaReveladaTabla = '';
          const carga = entra || sale ? this.cargarKardex() : null;
          if (tab === 'grafico') this.asegurarChart();
          if (tab === 'platos' && !this.relCuerpoListo) {
            this.$nextTick(() => { this.relCuerpoListo = true; });
          }
          return carga;
        },

        asegurarChart() {
          if (typeof Chart !== 'undefined') return Promise.resolve();
          if (this._chartScript) return this._chartScript;
          this._chartScript = new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.7/dist/chart.umd.min.js';
            s.onload = () => resolve();
            s.onerror = () => reject(new Error('chart'));
            document.head.appendChild(s);
          });
          return this._chartScript;
        },

        abrirGrafico() {
          this.irA('grafico');
          this.asegurarChart().then(() => this.cargarDatosGrafico()).catch(() => {
            this.toastMessage = 'No se pudo cargar el gráfico.';
          });
        },

        programarBusqueda() {
          clearTimeout(this._buscaTimer);
          this._buscaTimer = setTimeout(() => { this.busqueda = this.busquedaEscrita; }, 150);
        },

        limpiarBusqueda() {
          clearTimeout(this._buscaTimer);
          this.busquedaEscrita = '';
          this.busqueda = '';
        },

        programarCampoRelacion(escrito, filtro) {
          const timer = '_tRel' + filtro;
          clearTimeout(this[timer]);
          this[timer] = setTimeout(() => { this[filtro] = this[escrito]; }, 150);
        },

        limpiarBusquedaProductoRelacion() {
          clearTimeout(this._tRelbusquedaProductoRelacion);
          this.busquedaProductoEscrita = '';
          this.busquedaProductoRelacion = '';
        },

        limpiarBusquedaCartaRelacion() {
          clearTimeout(this._tRelbusquedaCartaRelacion);
          this.busquedaCartaEscrita = '';
          this.busquedaCartaRelacion = '';
          this.cartaRelacionVisibles = 30;
        },

        invalidarCachesRelacion() {
          this._revRelacion = (this._revRelacion || 0) + 1;
          this._cacheProdTabla = null;
          this._cacheProdActual = null;
          this._cacheRelFila = null;
          this._indiceRelRubro = null;
          this._cacheFamilias = null;
          this._cacheCatsCarta = null;
          this._cacheMapasCat = null;
          this._cacheMapaVista = null;
          this._nombresVinculados = null;
          this._cacheCartaFiltrada = null;
          this._vistaRelCache = null;
          this._cacheVistaPlato = null;
        },

        diaDeEventoInventario(payload) {
          const c = payload && payload.comanda;
          const crudo = payload && (payload.fecha || payload.fechaPago || payload.fechaCreacion || (c && (c.createdAt || c.fecha)) || payload.timestamp);
          if (!crudo) return this.ymdOperativo();
          const s = String(crudo);
          if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
          const d = new Date(crudo);
          if (Number.isNaN(d.getTime())) return this.ymdOperativo();
          return this.ymdOperativo(d);
        },

        periodoIncluyeDia(ymd) {
          const r = this.rangoVista();
          if (String(r.desde).indexOf('T') !== -1 || String(r.hasta).indexOf('T') !== -1) {
            const ahora = Date.now();
            const desde = new Date(r.desde).getTime();
            const hasta = new Date(r.hasta).getTime();
            if (!Number.isFinite(desde) || !Number.isFinite(hasta)) return ymd === this.ymdOperativo();
            return ymd === this.ymdOperativo() && ahora >= desde && ahora <= hasta;
          }
          return String(r.desde) <= ymd && ymd <= String(r.hasta);
        },

        rangoPeriodoGrafico() {
          const TD = window.TurnosDiaNoche;
          if (TD && TD.esSegmento(this.periodoGrafico)) {
            const turno = TD.rangoDe(this.periodoGrafico, this);
            if (turno) return turno;
          }
          return this.rangoDe(this.periodoGrafico, this.customDesdeGrafico, this.customHastaGrafico);
        },

        setPeriodoGrafico(id) {
          this.periodoGrafico = id;
          return this.cargarDatosGrafico();
        },

        usarRangoManualGrafico() {
          this.periodoGrafico = 'custom';
          return this.cargarDatosGrafico();
        },

        async cargarDatosGrafico() {
          const solicitud = ++this._graficoSolicitud;
          const rango = this.rangoPeriodoGrafico();
          const q = this.queryRango(rango);
          this.customDesdeGrafico = String(rango.desde).includes('T') ? this.ymdOperativo(rango.desde) : rango.desde;
          this.customHastaGrafico = String(rango.hasta).includes('T') ? this.ymdOperativo(rango.hasta) : rango.hasta;
          this.graficoCargando = true;
          this.graficoError = '';
          this.graficoFilas = [];
          this.graficoMovimientos = [];
          this.graficoVentas = [];
          this.graficoSerie = [];
          this.$nextTick(() => this.pintarGrafico());
          try {
            if (rango.desde > rango.hasta) throw new Error('La fecha Desde debe ser anterior o igual a Hasta.');
            const [k, movs] = await Promise.all([
              this.api('/inventario/kardex?carta=1&' + q),
              this.api('/inventario/movimientos?' + q)
            ]);
            if (solicitud !== this._graficoSolicitud) return;
            // Proyección independiente: reutiliza las cuentas del kardex sin escribir en la tabla.
            // El scope combinado de Alpine no expone descriptores enumerables:
            // Object.assign({}, this) pierde sus métodos al entrar desde @click.
            const datos = {};
            Reflect.ownKeys(this).forEach((key) => { datos[key] = this[key]; });
            Object.assign(datos, {
              rows: (this.rows || []).map((row) => Object.assign({}, row)),
              claveDeFila: Object.assign({}, this.claveDeFila),
              _indiceFilas: null
            });
            datos.aplicarOpcionesCocido(k.cocidoOpciones || []);
            datos.asegurarFilasVendidas(k.ventas || []);
            const rk = datos.resumenKardex(k.filas || [], movs.movimientos || [], k.ventas || []);
            const cero = datos.resumenKardex([{ rubro: 'vacia', tipoProducto: 'crudo' }], [], []);
            datos.rows.forEach((row) => {
              const valores = datos.valoresKardexFila(rk, datos.claveDeFila[row.id], row)
                || datos.valoresKardexFila(cero, 'vacia', row);
              Object.assign(row, valores);
            });
            this.graficoFilas = datos.rows;
            this.graficoMovimientos = movs.movimientos || [];
            this.graficoVentas = k.ventas || [];
            this.cargarSerieGrafico();
          } catch (e) {
            if (solicitud !== this._graficoSolicitud) return;
            this.graficoError = 'No se pudieron cargar los datos del gráfico: ' + e.message;
          } finally {
            if (solicitud === this._graficoSolicitud) this.graficoCargando = false;
          }
        },

        ventanaGrafico() {
          const r = this.rangoPeriodoGrafico();
          if (String(r.desde).indexOf('T') !== -1) return { dias: [this.fechaHoy()], recortado: false };
          const dias = [];
          let cursor = r.desde;
          let n = 0;
          while (cursor <= r.hasta && n < 400) {
            dias.push(cursor);
            cursor = this.diaOffset(cursor, 1);
            n += 1;
          }
          if (dias.length > 14) return { dias: dias.slice(-14), recortado: true };
          return { dias: dias.length ? dias : [r.desde], recortado: false };
        },

        etiquetaDia(ymd) {
          const partes = String(ymd || '').split('-');
          if (partes.length < 3) return ymd;
          return partes[2] + '/' + partes[1];
        },

        productosGrafico() {
          return (this.graficoFilas || [])
            .filter((r) => r && r.nombre)
            .slice()
            .sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), 'es'));
        },

        nombreGraficoProducto() {
          const row = (this.graficoFilas || []).find((r) => r.id === this.graficoProducto);
          return row ? row.nombre : 'este producto';
        },

        claveGrafico() {
          if (!this.graficoProducto) return '';
          return this.claveDeFila[this.graficoProducto] || this.graficoProducto;
        },

        rowsGrafico() {
          if (!this.graficoProducto) return this.graficoFilas || [];
          return (this.graficoFilas || []).filter((row) => row.id === this.graficoProducto);
        },

        sumarBase(base) {
          return this.rowsGrafico().reduce((a, row) => a + this.tiposDe(row).reduce((s, t) => {
            const n = this.valorTipo(row, base, t);
            return s + (base === 'saldoAnterior' ? Math.max(0, n) : n);
          }, 0), 0);
        },

        sumarSaldo() {
          return this.rowsGrafico().reduce((a, row) => a + this.saldoGrafico(row), 0);
        },

        saldoGrafico(row) {
          const saldo = (fila) => this.tiposDe(fila).reduce((a, t) => a + this.calcSaldoTipo(fila, t), 0);
          return saldo(row) + this.platosOcultosDe(row.id).reduce((a, n) => {
            const hijo = (this.graficoFilas || []).find((f) => f.id === n.id);
            return a + (hijo ? saldo(hijo) : 0);
          }, 0);
        },

        filasGrafico() {
          const lista = this.rowsGrafico().map((row) => ({
            id: row.id,
            nombre: row.nombre,
            ingreso: this.tiposDe(row).reduce((s, t) => s + this.valorTipo(row, 'ingreso', t), 0),
            ventas: this.tiposDe(row).reduce((s, t) => s + this.valorTipo(row, 'venta', t) - this.valorTipo(row, 'cubierta', t), 0),
            saldo: this.saldoGrafico(row)
          })).filter((f) => this.graficoProducto || f.ingreso || f.ventas || f.saldo);
          lista.sort((a, b) => (b.ventas - a.ventas) || (b.ingreso - a.ingreso) || String(a.nombre).localeCompare(String(b.nombre), 'es'));
          return lista;
        },

        pctVentaGrafico(f) {
          const total = this.filasGrafico().reduce((s, x) => s + x.ventas, 0);
          if (!total) return '0%';
          return (Math.round((f.ventas / total) * 1000) / 10) + '%';
        },

        serieGraficoLocal() {
          const ventana = this.ventanaGrafico();
          const rango = this.rangoPeriodoGrafico();
          const ingreso = {};
          const ingresoRaw = {};
          const egreso = {};
          const reg = {};
          const ventaComanda = {};
          const clave = this.claveGrafico();
          (this.graficoMovimientos || []).forEach((m) => {
            if (!m || !m.fecha) return;
            if (clave && m.rubro !== clave) return;
            const dia = this.ymdOperativo(new Date(m.fecha));
            const n = Number(m.cantidad) || 0;
            if (String(m.motivo || '').indexOf('Saldo anterior') === 0) return;
            if (m.clase === 'ingreso' && this.esIngresoDescargaSector(m.motivo)) {
              reg[dia] = (reg[dia] || 0) + n;
            } else if (m.clase === 'ingreso') {
              ingresoRaw[dia] = (ingresoRaw[dia] || 0) + n;
              const pasa = String(m.motivo || '').indexOf('Pasa a ') === 0 && n < 0;
              if (!pasa) ingreso[dia] = (ingreso[dia] || 0) + n;
            } else if (m.clase === 'egreso') {
              egreso[dia] = (egreso[dia] || 0) + Math.abs(n);
            } else if (m.clase !== 'inventario') {
              reg[dia] = (reg[dia] || 0) + n;
            }
          });
          (this.graficoVentas || []).forEach((v) => {
            if (!v || !v.fecha || v.sinSaldo) return;
            if (clave && (v.rubro || v.plato) !== clave) return;
            const n = Number(v.cantidad) || 0;
            if (n <= 0) return;
            const dia = this.ymdOperativo(new Date(v.fecha));
            ventaComanda[dia] = (ventaComanda[dia] || 0) + n;
          });
          const cubre = ventana.dias[0] === rango.desde;
          let saldo = cubre ? this.sumarBase('saldoAnterior') : null;
          return ventana.dias.map((dia) => {
            const punto = {
              dia: dia,
              ingreso: ingreso[dia] || 0,
              ventas: (egreso[dia] || 0) + (ventaComanda[dia] || 0),
              saldo: null
            };
            if (saldo !== null) {
              saldo += (ingresoRaw[dia] || 0) + (reg[dia] || 0) - (egreso[dia] || 0) - (ventaComanda[dia] || 0);
              punto.saldo = saldo;
            }
            return punto;
          });
        },

        cargarSerieGrafico() {
          const ventana = this.ventanaGrafico();
          const rango = this.rangoPeriodoGrafico();
          const desdeDia = String(rango.desde).includes('T') ? this.ymdOperativo(rango.desde) : rango.desde;
          const hastaDia = String(rango.hasta).includes('T') ? this.ymdOperativo(rango.hasta) : rango.hasta;
          this.graficoRecortado = ventana.recortado;
          if (ventana.dias.length === 1 && ventana.dias[0] === desdeDia && desdeDia === hastaDia) {
            this.graficoSerie = [{
              dia: ventana.dias[0],
              ingreso: this.sumarBase('ingreso'),
              ventas: this.sumarBase('venta'),
              saldo: this.sumarSaldo()
            }];
          } else {
            this.graficoSerie = this.serieGraficoLocal();
          }
          this.$nextTick(() => this.pintarGrafico());
        },

        soltarGrafico(ref, id) {
          const canvas = document.getElementById(id);
          if (canvas && window.Chart && Chart.getChart(canvas)) {
            try { Chart.getChart(canvas).destroy(); } catch (e) {}
          }
        },

        opcionesGrafico(extra) {
          const tick = { color: '#a0a0b8', font: { size: 11 } };
          const base = {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { position: 'bottom', labels: { color: '#a0a0b8', boxWidth: 12, padding: 10 } }
            },
            scales: {
              x: { ticks: Object.assign({ maxRotation: 0, autoSkip: true }, tick), grid: { color: 'rgba(255,255,255,0.06)' } },
              y: { beginAtZero: true, ticks: tick, grid: { color: 'rgba(255,255,255,0.06)' } }
            }
          };
          if (!extra) return base;
          return Object.assign({}, base, extra, {
            plugins: Object.assign({}, base.plugins, extra.plugins || {}),
            scales: Object.assign({}, base.scales, extra.scales || {})
          });
        },

        coloresGrafico() {
          return ['#d4af37', '#e07a3d', '#3d8b7a', '#6c5ce7', '#e84393', '#00b894', '#fdcb6e', '#74b9ff', '#ff7675', '#a3cb38'];
        },

        ponerGrafico(ref, canvasId, config, totalAnillo) {
          const canvas = document.getElementById(canvasId);
          if (!canvas || typeof Chart === 'undefined') return;
          // Chart mantiene las instancias fuera del estado reactivo de Alpine.
          // También recibe datos planos: un array reactivo se vuelve a envolver al actualizarlo.
          const data = JSON.parse(JSON.stringify(config.data));
          const prev = Chart.getChart(canvas);
          if (prev && prev.canvas === canvas) {
            prev.data = data;
            if (totalAnillo != null) prev.$totalAnillo = totalAnillo;
            prev.update();
            return;
          }
          if (prev) { try { prev.destroy(); } catch (e) {} }
          const chart = new Chart(canvas, Object.assign({}, config, { data: data }));
          if (totalAnillo != null) {
            chart.$totalAnillo = totalAnillo;
            chart.update();
          }
        },

        pintarGrafico() {
          if (this.activeTab !== 'grafico' || typeof Chart === 'undefined') return;
          const serie = this.graficoSerie || [];
          const colores = this.coloresGrafico();
          const labelsDia = serie.length ? serie.map((p) => this.etiquetaDia(p.dia)) : ['Sin datos'];
          const tick = { color: '#a0a0b8', font: { size: 11 } };
          this.ponerGrafico('_chartApiladas', 'chartInventarioApiladas', {
              type: 'bar',
              data: {
                labels: labelsDia,
                datasets: [
                  { label: 'Ingreso', data: serie.map((p) => p.ingreso), backgroundColor: '#d4af37', stack: 'dia', borderRadius: 2 },
                  { label: 'Ventas', data: serie.map((p) => p.ventas), backgroundColor: '#e07a3d', stack: 'dia', borderRadius: 2 }
                ]
              },
              options: this.opcionesGrafico({
                scales: {
                  x: { stacked: true, ticks: Object.assign({ maxRotation: 0, autoSkip: true }, tick), grid: { color: 'rgba(255,255,255,0.06)' } },
                  y: { stacked: true, beginAtZero: true, ticks: tick, grid: { color: 'rgba(255,255,255,0.06)' } }
                }
              })
          });
          const haySaldo = serie.some((p) => p.saldo !== null && p.saldo !== undefined);
          this.ponerGrafico('_chartArea', 'chartInventarioArea', {
              type: 'line',
              data: {
                labels: labelsDia,
                datasets: [{
                  label: haySaldo ? 'Saldo' : 'Ventas',
                  data: serie.map((p) => haySaldo ? p.saldo : p.ventas),
                  borderColor: '#c45c86',
                  backgroundColor: 'rgba(196,92,134,0.35)',
                  tension: 0.4,
                  fill: true,
                  pointRadius: 3,
                  pointBackgroundColor: '#c45c86',
                  spanGaps: false
                }]
              },
              options: this.opcionesGrafico({ plugins: { legend: { display: false } } })
          });
          const filas = this.filasGrafico().filter((f) => f.ventas > 0);
          const topAnillo = filas.slice(0, 8);
          const resto = filas.slice(8).reduce((s, f) => s + f.ventas, 0);
          const etiquetasPie = topAnillo.map((f) => String(f.nombre).substring(0, 22));
          const valoresPie = topAnillo.map((f) => f.ventas);
          if (resto > 0) {
            etiquetasPie.push('Otros');
            valoresPie.push(resto);
          }
          const totalAnillo = valoresPie.reduce((s, n) => s + n, 0);
          this.ponerGrafico('_chartAnillo', 'chartInventarioAnillo', {
              type: 'doughnut',
              data: {
                labels: etiquetasPie.length ? etiquetasPie : ['Sin ventas'],
                datasets: [{ data: valoresPie.length ? valoresPie : [1], backgroundColor: colores, borderWidth: 0 }]
              },
              options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '62%',
                plugins: {
                  legend: { position: 'bottom', labels: { color: '#a0a0b8', boxWidth: 12, padding: 8, font: { size: 11 } } }
                }
              },
              plugins: [{
                id: 'centroAnillo',
                afterDraw(chart) {
                  const area = chart.chartArea;
                  if (!area) return;
                  const ctx = chart.ctx;
                  ctx.save();
                  ctx.fillStyle = '#ffffff';
                  ctx.font = '700 22px Inter, sans-serif';
                  ctx.textAlign = 'center';
                  ctx.textBaseline = 'middle';
                  ctx.fillText(String(chart.$totalAnillo || 0), (area.left + area.right) / 2, (area.top + area.bottom) / 2);
                  ctx.restore();
                }
              }]
          }, totalAnillo);
          const top10 = filas.slice(0, 10);
          const ranking = top10.length ? top10 : [{ nombre: 'Sin ventas', ventas: 0 }];
          this.ponerGrafico('_chartEmbudo', 'chartInventarioEmbudo', {
              type: 'bar',
              data: {
                labels: ranking.map((f) => String(f.nombre).substring(0, 22)),
                datasets: [{
                  label: 'Ventas',
                  data: ranking.map((f) => f.ventas),
                  backgroundColor: 'rgba(212,175,55,0.85)',
                  borderRadius: 4
                }]
              },
              options: this.opcionesGrafico({
                indexAxis: 'y',
                plugins: { legend: { display: false } },
                scales: {
                  x: { beginAtZero: true, ticks: tick, grid: { color: 'rgba(255,255,255,0.06)' } },
                  y: { ticks: tick, grid: { display: false } }
                }
              })
          });
          this.ponerGrafico('_chartIngresoDia', 'chartInventarioIngresoDia', {
              type: 'bar',
              data: {
                labels: labelsDia,
                datasets: [{ label: 'Ingreso', data: serie.map((p) => p.ingreso), backgroundColor: '#d4af37', borderRadius: 4 }]
              },
              options: this.opcionesGrafico({ plugins: { legend: { display: false } } })
          });
          this.ponerGrafico('_chartVentasDia', 'chartInventarioVentasDia', {
              type: 'bar',
              data: {
                labels: labelsDia,
                datasets: [{ label: 'Ventas', data: serie.map((p) => p.ventas), backgroundColor: '#e07a3d', borderRadius: 4 }]
              },
              options: this.opcionesGrafico({ plugins: { legend: { display: false } } })
          });
          const hechos = this.filasGrafico()
            .filter((f) => f.ingreso || f.ventas)
            .slice()
            .sort((a, b) => (b.ingreso + b.ventas) - (a.ingreso + a.ventas))
            .slice(0, 10);
          const listaHechos = hechos.length ? hechos : [{ nombre: 'Sin movimiento', ingreso: 0, ventas: 0 }];
          this.ponerGrafico('_chartRealizado', 'chartInventarioRealizado', {
              type: 'bar',
              data: {
                labels: listaHechos.map((f) => String(f.nombre).substring(0, 22)),
                datasets: [
                  { label: 'Ingreso', data: listaHechos.map((f) => f.ingreso), backgroundColor: '#d4af37', borderRadius: 4 },
                  { label: 'Ventas', data: listaHechos.map((f) => f.ventas), backgroundColor: '#e07a3d', borderRadius: 4 }
                ]
              },
              options: this.opcionesGrafico({
                indexAxis: 'y',
                scales: {
                  x: { beginAtZero: true, ticks: tick, grid: { color: 'rgba(255,255,255,0.06)' } },
                  y: { ticks: tick, grid: { display: false } }
                }
              })
          });
        },

        // Documento de impresión con las opciones de la tabla y el stock de cada grupo.
        imprimirHoja() {
          this.irA('tabla');
          this.modalImpresion = true;
        },

        confirmarImpresion(orientacion) {
          this.modalImpresion = false;
          this.$nextTick(() => {
            let html = '';
            try { html = this.documentoImpresionHoja(orientacion); } catch (e) { html = ''; }
            if (!html) { window.print(); return; }
            const viejo = document.getElementById('marco-impresion-hoja');
            if (viejo) viejo.remove();
            const marco = document.createElement('iframe');
            marco.id = 'marco-impresion-hoja';
            marco.setAttribute('aria-hidden', 'true');
            const apaisada = orientacion !== 'vertical';
            // Un marco de 0 px no tiene hoja A4. Chrome manda el trabajo sin ese tamaño y la impresora ignora la doble cara.
            marco.style.cssText = 'position:fixed;left:-10000px;top:0;border:0;width:' + (apaisada ? '297mm' : '210mm') + ';height:' + (apaisada ? '210mm' : '297mm') + ';';
            let limpiarTimer = 0;
            const limpiar = () => {
              clearTimeout(limpiarTimer);
              if (marco.parentNode) marco.remove();
            };
            marco.onload = () => {
              const w = marco.contentWindow;
              if (!w) return;
              w.addEventListener('afterprint', limpiar);
              w.focus();
              w.print();
              limpiarTimer = setTimeout(limpiar, 180000);
            };
            marco.srcdoc = html;
            document.body.appendChild(marco);
          });
        },

        documentoImpresionHoja(orientacion) {
          const vertical = orientacion === 'vertical';
          const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
          const num = (n) => {
            const v = Number(n) || 0;
            return v === 0 ? '<span class="cero">–</span>' : esc(this.formatNum(v));
          };
          const lineas = (items) => '<div class="ap">' + items.map((it) => (
            '<div class="ln' + (it.total ? ' tot' : '') + '">' + (it.etiq ? '<span class="et ' + (it.cls || '') + '">' + esc(it.etiq) + '</span>' : '') + '<span class="v">' + it.v + '</span></div>'
          )).join('') + '</div>';
          const porTipo = (row, leer, conTotal) => {
            const etiquetar = row.tieneCocido || (row.soloCocido && !conTotal);
            if (conTotal && !row.tieneCocido) return lineas([{ v: leer(undefined) }]);
            const items = this.tiposDe(row).map((t) => ({
              etiq: etiquetar ? this.etiquetaTipo(t, row) : '',
              cls: t === 'cocido' ? 'co' : 'cr',
              v: leer(t)
            }));
            if (conTotal) items.push({ etiq: 'Total', total: true, v: leer(undefined) });
            return lineas(items);
          };
          const ingresoTotal = (row, tipo) => {
            const total = num(this.cifraIngresoTabla(row, 'ingresoTotal', tipo));
            if (tipo || !this.mostrarMasMenosIngreso) return total;
            const suma = this.sumaIngresoTotalGrupo(row);
            const resta = this.restaIngresoTotalGrupo(row);
            return total
              + (suma > 0 ? ' <span class="pos">↑+' + esc(this.formatNum(suma)) + '</span>' : '')
              + (resta > 0 ? ' <span class="neg">↓−' + esc(this.formatNum(resta)) + '</span>' : '');
          };
          const correccion = (row) => {
            const valor = this.tiposDe(row).reduce((a, t) => a + this.valorTipo(row, 'correccion', t), 0);
            return valor ? esc((valor > 0 ? '+' : '−') + this.formatNum(Math.abs(valor))) : num(0);
          };
          const transformacion = (row) => {
            const valor = this.cifraGrupo(row, 'transformacion');
            return valor > 0 ? '−' + num(valor) : num(0);
          };
          const queda = (row, tipo) => {
            const alarma = this.emergenciaCelda(row, tipo) ? ' class="alarma"' : '';
            return '<span' + alarma + '>' + esc(this.textoQuedaCelda(row, tipo)) + '</span>';
          };
          const conteo = (row, tipo) => {
            const valor = this.conteoTipo(row, tipo);
            return valor === null ? num(0) : esc(this.formatNum(valor));
          };
          const diferencia = (row, tipo) => {
            const valor = this.calcDiferenciaTipo(row, tipo);
            if (valor === null) return num(0);
            const clase = valor < 0 ? 'neg' : (valor > 0 ? 'pos' : '');
            return '<span class="' + clase + '">' + (valor > 0 ? '+' : '') + esc(this.formatNum(valor)) + '</span>';
          };
          const producto = (row, it, emerg) => {
            const profundidad = it.enGrupo ? Math.min(3, Number(it.depth) || 0) : 0;
            return '<span class="nom d' + profundidad + '">' + esc(it.nombre || row.nombre) + '</span>'
              + (this.productoBloqueado(row.id) ? ' <span class="chip rojo">Bloqueado</span>' : '')
              + (emerg ? ' <span class="chip rojo">Emergencia</span>' : '')
              + (row.unidad ? ' <span class="und">' + esc(row.unidad) + '</span>' : '');
          };
          const cifraSola = (fila, columna, tipo) => {
            const tipos = this.tiposDe(fila).filter((t) => !tipo || t === tipo);
            if (columna === 'ingreso') {
              return this.redondear3(tipos.reduce((a, t) => a + (Number(this.ingresoAnotadoTipo(fila, t)) || 0), 0));
            }
            if (columna === 'transformacion') {
              return this.redondear3(tipos.reduce((a, t) => a + (Number(this.valorTipo(fila, 'transformacion', t)) || 0), 0));
            }
            if (columna === 'correccion') {
              return this.redondear3(tipos.reduce((a, t) => a + (Number(this.valorTipo(fila, 'correccion', t)) || 0), 0));
            }
            return this.redondear3(tipos.reduce((a, t) => a + (Number(this.leerColumnaGrupo(columna, fila, t)) || 0), 0));
          };
          const lineaPropia = (fila, leer) => {
            const tipos = this.tiposDe(fila);
            const etiquetar = !!(fila.tieneCocido || fila.soloCocido);
            const items = (etiquetar ? tipos : [undefined]).map((t) => ({ t, v: leer(t) })).filter((it) => hayCifra(it.v));
            if (!items.length) return num(0);
            if (!etiquetar) return num(items[0].v);
            return lineas(items.map((it) => ({
              etiq: this.etiquetaTipo(it.t, fila),
              cls: it.t === 'cocido' ? 'co' : 'cr',
              v: num(it.v)
            })));
          };
          const bandas = [
            { titulo: '1 · Apertura', columnas: [
              { titulo: 'Producto', clave: 'producto', clase: 'c-prod', ancho: 22, celda: producto },
              { titulo: 'Saldo anterior', clave: 'saldoAnterior', ancho: 7, celda: (row) => porTipo(row, (t) => num(this.cifraGrupo(row, 'saldoAnterior', t)), true) }
            ] },
            { titulo: '2 · Entró hoy', columnas: [
              { titulo: 'Ingreso', clave: 'ingreso', clase: 'n ing', ancho: 7.5, celda: (row) => porTipo(row, (t) => num(this.cifraIngresoTabla(row, 'ingreso', row.tieneCocido ? t : undefined)), false) },
              this.mostrarCorreccion && { titulo: 'Corrección', clave: 'correccion', ancho: 5.5, celda: correccion },
              { titulo: 'Ingreso total', clave: 'ingresoTotal', ancho: 7.5, celda: (row) => porTipo(row, (t) => ingresoTotal(row, t), !row.tieneCocido) }
            ] },
            { titulo: '3 · Salió hoy', columnas: [
              { titulo: 'Venta comandas', clave: 'venta', clase: 'n ven', ancho: 6, celda: (row) => num(this.ventaComandasCocido(row)) },
              this.mostrarTransformacion && { titulo: 'Transformación', clave: 'transformacion', clase: 'n tra', ancho: 7, celda: transformacion }
            ] },
            { titulo: '4 · Saldo', columnas: [
              this.mostrarSaldoYConteo && { titulo: 'Saldo', clave: 'saldo', ancho: 7, celda: (row) => porTipo(row, (t) => num(this.cifraCelda(row, 'saldo', t)), false) },
              this.mostrarSaldoYConteo && { titulo: 'Conteo', clave: 'conteo', ancho: 6.5, celda: (row) => porTipo(row, (t) => conteo(row, t), false) },
              { titulo: 'Saldo', clave: 'queda', clase: 'n q', ancho: 8.5, celda: (row) => porTipo(row, (t) => queda(row, t), true) },
              { titulo: 'Saldo real', clave: 'saldoReal', ancho: 6.5, celda: (row) => porTipo(row, (t) => this.saldoRealTipo(row, t) === null ? '-' : esc(this.formatNum(this.saldoRealTipo(row, t))), false) },
              this.mostrarDiferencia && { titulo: 'Diferencia', clave: 'diferencia', ancho: 7, celda: (row) => porTipo(row, (t) => diferencia(row, t), false) },
              this.mostrarEstado && { titulo: 'Estado', clave: 'estado', clase: 'c-est', ancho: 9, celda: (row) => esc(this.estadoFila(row) || '') }
            ] }
          ];
          bandas.forEach((banda, bi) => {
            banda.columnas = banda.columnas.filter(Boolean);
            banda.columnas.forEach((col, ci) => { col.corte = ci === 0 && bi > 0 ? ' corte-g' + (bi + 1) : ''; });
          });
          const columnas = bandas.flatMap((banda) => banda.columnas);
          const hayCifra = (n) => Math.abs(Number(n) || 0) > 0.0004;
          const filaSinStock = (row) => {
            if (!row || this.emergenciaFila(row)) return false;
            if (hayCifra(this.cifraGrupo(row, 'saldoAnterior')) || hayCifra(this.cifraIngresoTabla(row, 'ingreso'))
              || hayCifra(this.cifraIngresoTabla(row, 'ingresoTotal')) || hayCifra(this.ventaComandasCocido(row))
              || hayCifra(this.cifraGrupo(row, 'transformacion')) || hayCifra(this.cifraGrupo(row, 'queda'))
              || hayCifra(this.cifraCelda(row, 'saldo'))) return false;
            return !this.tiposDe(row).some((t) => hayCifra(this.cifraGrupo(row, 'saldoAnterior', t))
              || hayCifra(this.cifraIngresoTabla(row, 'ingreso', t))
              || hayCifra(this.cifraIngresoTabla(row, 'ingresoTotal', t))
              || hayCifra(this.valorTipo(row, 'correccion', t))
              || hayCifra(this.cifraCelda(row, 'saldo', t))
              || hayCifra(this.cifraGrupo(row, 'queda', t))
              || (this.saldoRealTipo(row, t) !== null && hayCifra(this.saldoRealTipo(row, t)))
              || (this.calcDiferenciaTipo(row, t) !== null && hayCifra(this.calcDiferenciaTipo(row, t)))
              || (this.conteoTipo(row, t) !== null && hayCifra(this.conteoTipo(row, t)))
              || this.faltanteCelda(row, t) < -0.0004);
          };

          let nFilas = 0;
          let nEmergencia = 0;
          let cuerpo = '';
          const bloquesImpresos = [];
          this.bloquesHoja().forEach((bloque) => {
            const anterior = bloquesImpresos.at(-1);
            if (bloque.suelto && anterior?.suelto) anterior.filas.push(...bloque.filas);
            else bloquesImpresos.push({ ...bloque, filas: bloque.filas.slice() });
          });
          bloquesImpresos.forEach((bloque) => {
            const items = (bloque.filas || []).filter((it) => it && it.row && this.filaTablaVisible(it.row));
            if (!items.length) return;
            if (!bloque.suelto && bloque.group) {
              cuerpo += '<tr class="grupo"><td colspan="' + columnas.length + '">' + esc(bloque.group.nombre) + ' <span class="cuenta">' + items.length + '</span></td></tr>';
            } else if (bloque.suelto) {
              cuerpo += '<tr class="grupo"><td colspan="' + columnas.length + '">Otros productos <span class="cuenta">' + items.length + '</span></td></tr>';
            }
            items.forEach((it, i) => {
              const row = it.row;
              nFilas++;
              const emerg = !!this.emergenciaFila(row);
              if (emerg) nEmergencia++;
              const tieneCifraPropia = (fila) => ['saldoAnterior', 'ingreso', 'ingresoTotal', 'queda', 'saldo', 'transformacion', 'correccion']
                .some((campo) => hayCifra(cifraSola(fila, campo)))
                || hayCifra(this.ventaColumna(fila))
                || this.tiposDe(fila).some((t) => this.saldoRealTipo(fila, t) !== null && hayCifra(this.saldoRealTipo(fila, t)));
              const celdaMiembro = (col, fila) => {
                if (col.clave === 'venta') return num(this.ventaColumna(fila));
                if (col.clave === 'correccion' || col.clave === 'transformacion') {
                  const valor = cifraSola(fila, col.clave);
                  if (!hayCifra(valor)) return num(0);
                  return col.clave === 'transformacion' ? '−' + num(valor) : esc((valor > 0 ? '+' : '−') + this.formatNum(Math.abs(valor)));
                }
                if (col.clave === 'conteo') return lineaPropia(fila, (t) => this.conteoTipo(fila, t));
                if (col.clave === 'saldoReal') return lineaPropia(fila, (t) => this.saldoRealTipo(fila, t));
                if (col.clave === 'diferencia') return lineaPropia(fila, (t) => this.calcDiferenciaTipo(fila, t));
                if (col.clave === 'estado') return esc(this.estadoFila(fila) || '');
                if (col.clave === 'producto') return '';
                return lineaPropia(fila, (t) => cifraSola(fila, col.clave, t));
              };
              // Ocultar la fila en Tabla no la saca del total del grupo. La impresión la lista igual.
              const hijosConStock = this.miembrosGrupo(row).filter((hijo) => hijo && tieneCifraPropia(hijo))
                .slice()
                .sort((a, b) => String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es', { sensitivity: 'base' }))
                .map((hijo) => ({ fila: hijo, nombre: hijo.nombre }));
              const miembros = hijosConStock.length
                ? (tieneCifraPropia(row) ? [{ fila: row, nombre: (it.nombre || row.nombre) + ' (propia)' }] : []).concat(hijosConStock)
                : [];
              const vacia = !miembros.length && filaSinStock(row);
              if (vacia) {
                const marca = columnas.findIndex((col) => String(col.clase || '').split(' ').includes('q'));
                const hueco = marca >= 0 ? marca : 1;
                cuerpo += '<tr class="fila vacia' + (it.enGrupo ? ' engrupo' : '') + (i % 2 ? ' par' : '') + '">'
                  + columnas.map(({ clase = 'n', corte = '' }, idx) => {
                    if (idx === 0) return '<td class="c-prod' + corte + '">' + producto(row, it, false) + '</td>';
                    if (idx === hueco) return '<td class="' + clase + corte + '"><span class="sin">Sin stock</span></td>';
                    return '<td class="' + clase + corte + '"></td>';
                  }).join('')
                  + '</tr>';
              } else {
              cuerpo += '<tr class="fila' + (it.enGrupo ? ' engrupo' : '') + (i % 2 ? ' par' : '') + (emerg ? ' emerg' : '') + (miembros.length ? ' con-detalle' : '') + '">'
                + columnas.map(({ clase = 'n', celda, corte = '' }) => '<td class="' + clase + corte + '">' + celda(row, it, emerg) + '</td>').join('')
                + '</tr>';
              miembros.forEach((miembro) => {
                cuerpo += '<tr class="fila miembro">'
                  + columnas.map((col) => {
                    const clase = col.clase || 'n';
                    const corte = col.corte || '';
                    if (col.clave === 'producto') {
                      return '<td class="c-prod' + corte + '"><span class="nom d1">' + esc(miembro.nombre) + '</span></td>';
                    }
                    return '<td class="' + clase + corte + '">' + celdaMiembro(col, miembro.fila) + '</td>';
                  }).join('')
                  + '</tr>';
              });
              }
            });
          });
          if (!nFilas) return '';

          const ahora = new Date();
          const fechaImp = ahora.toLocaleDateString('es-PE', { timeZone: 'America/Lima', weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
          const horaImp = ahora.toLocaleTimeString('es-PE', { timeZone: 'America/Lima', hour: '2-digit', minute: '2-digit' });
          let periodo = '';
          try { periodo = this.etiquetaPeriodoSeleccionado(); } catch (e) { periodo = ''; }
          const dia = this.ymdOperativo();
          const grupos = '<tr class="sup">' + bandas.map((banda, i) => '<th colspan="' + banda.columnas.length
            + '" class="g' + (i + 1) + '">' + banda.titulo + '</th>').join('') + '</tr>';
          const titulos = '<tr class="sub">' + columnas.map(({ titulo }) => '<th>' + titulo + '</th>').join('') + '</tr>';
          if (vertical) {
            const productoCol = columnas.find((c) => String(c.clase || '').indexOf('c-prod') === 0);
            if (productoCol) productoCol.ancho = 34;
          }
          const escalaImp = ([100, 120, 140, 160].includes(Number(this.tamImpresion)) ? Number(this.tamImpresion) : 100) / 100;
          const pxi = (n) => (Math.round(n * escalaImp * 10) / 10) + 'px';
          const css = `
            @page { size: ${vertical ? 'A4 portrait' : 'A4 landscape'}; margin: ${vertical ? '8mm 6mm 10mm' : '7mm 6mm 9mm'}; }
            @page :left { margin-left: ${vertical ? '12mm' : '10mm'}; margin-right: 6mm; }
            @page :right { margin-left: 6mm; margin-right: ${vertical ? '12mm' : '10mm'}; }
            * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            html, body { margin: 0; padding: 0; background: #fff; color: #14141f; font-family: "Segoe UI", Arial, Helvetica, sans-serif; font-size: ${pxi(9.5)}; }
            .cab { display: flex; justify-content: space-between; align-items: flex-end; gap: 12px; border-bottom: 2.5px solid #b8932a; padding-bottom: 5px; margin-bottom: 6px; }
            .cab h1 { margin: 0; font-size: ${pxi(16)}; letter-spacing: .2px; color: #14141f; line-height: 1.15; }
            .cab h1 small { display: block; font-size: ${pxi(8.5)}; font-weight: 700; color: #7a6320; letter-spacing: 1.4px; text-transform: uppercase; margin-bottom: 2px; }
            .cab .meta { text-align: right; font-size: ${pxi(9)}; color: #444; line-height: 1.45; }
            .cab .meta b { color: #14141f; }
            .resumen { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 6px; }
            .resumen div { border: 1px solid #d6cfb8; background: #fbf8ee; border-radius: 4px; padding: 3px 9px; font-size: ${pxi(9)}; color: #555; }
            .resumen b { font-size: ${pxi(13)}; color: #14141f; margin-right: 3px; font-variant-numeric: tabular-nums; }
            .resumen .al b { color: #b3261e; }
            table { width: 100%; border-collapse: collapse; table-layout: fixed; }
            thead { display: table-header-group; }
            tr { break-inside: avoid; page-break-inside: avoid; }
            tr.grupo { break-after: avoid; page-break-after: avoid; }
            th, td { border: .6px solid #c9c9d3; padding: 1px 3px; vertical-align: middle; }
            tr.sup th { font-size: ${pxi(8.5)}; letter-spacing: .5px; text-transform: uppercase; color: #fff; padding: 4px 5px; text-align: left; font-weight: 800; }
            th.g1 { background: #7a6320; } th.g2 { background: #1f7a55; } th.g3 { background: #b4631b; } th.g4 { background: #24598f; }
            tr.sub th { background: #ececf3; font-size: ${pxi(8)}; font-weight: 700; text-align: center; color: #14141f; padding: 3px 3px; line-height: 1.15; white-space: normal; }
            tr.sub th:first-child { text-align: left; }
            tr.grupo td { background: #14141f; color: #f1d98a; font-weight: 800; font-size: ${pxi(10.5)}; letter-spacing: .4px; text-transform: uppercase; padding: 4px 6px; border-color: #14141f; }
            tr.grupo .cuenta { background: #b8932a; color: #14141f; border-radius: 8px; padding: 0 6px; font-size: ${pxi(8.5)}; margin-left: 5px; letter-spacing: 0; font-variant-numeric: tabular-nums; }
            tr.fila.par td { background: #f6f6fa; }
            tr.fila.vacia td { padding: 0 3px; line-height: 1.15; }
            tr.fila.emerg td { background: #fdecea; }
            .sin { font-weight: 700; color: #666; white-space: nowrap; font-size: ${pxi(10)}; }
            td.n { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
            td.c-prod { font-size: ${pxi(10.5)}; font-weight: 700; text-align: left; overflow-wrap: break-word; word-break: normal; }
            td.c-prod .nom.d1 { padding-left: 8px; } td.c-prod .nom.d2 { padding-left: 16px; } td.c-prod .nom.d3 { padding-left: 24px; }
            tr.engrupo td.c-prod { border-left: 2.5px solid #b8932a; }
            td.corte-g2 { border-left: 2.5px solid #1f7a55; }
            td.corte-g3 { border-left: 2.5px solid #b4631b; }
            td.corte-g4 { border-left: 2.5px solid #24598f; }
            tr.con-detalle { break-after: avoid; page-break-after: avoid; }
            tr.miembro td { background: #f3f6fb; }
            tr.miembro td.c-prod { font-weight: 600; }
            tr.miembro + tr.miembro td { border-top-color: #e4e8f0; }
            .detalle-stock td { padding: 4px 7px 6px; background: #eef4fa; border-left: 2.5px solid #24598f; white-space: normal; }
            .stock-titulo { color: #24598f; font-size: ${pxi(8)}; font-weight: 800; letter-spacing: .3px; text-transform: uppercase; margin-bottom: 3px; }
            .detalle-stock ul { display: flex; flex-wrap: wrap; justify-content: flex-start; gap: 4px; margin: 0; padding: 0; list-style: none; }
            .detalle-stock li { flex: 0 1 auto; max-width: 100%; display: inline-flex; align-items: baseline; gap: 6px; background: #fff; border: .6px solid #c8d6e5; border-radius: 3px; padding: 2px 6px; }
            .detalle-stock li strong { font-size: ${pxi(9.5)}; font-weight: 700; }
            .detalle-stock .cifs { display: inline-flex; gap: 6px; white-space: nowrap; }
            .stock-cifra { color: #24598f; font-weight: 800; white-space: nowrap; font-variant-numeric: tabular-nums; font-size: ${pxi(11)}; }
            .hoja-vertical .cab { flex-wrap: wrap; }
            .hoja-vertical .cab .meta { text-align: left; }
            .hoja-vertical td.n, .hoja-vertical .ln { white-space: normal; }
            .hoja-vertical .ln { flex-wrap: wrap; }
            .hoja-vertical .detalle-stock li { flex: 1 1 100%; justify-content: space-between; }
            .hoja-vertical .sin { white-space: nowrap; }
            .und { color: #777; font-weight: 600; font-size: ${pxi(8)}; }
            .chip { display: inline-block; border-radius: 3px; padding: 0 3px; font-size: ${pxi(7.5)}; font-weight: 800; vertical-align: 1px; }
            .chip.rojo { background: #fdecea; color: #b3261e; border: .6px solid #b3261e; }
            td.c-est { font-size: ${pxi(8.5)}; font-weight: 600; color: #333; white-space: normal; }
            .ln { display: flex; justify-content: flex-end; align-items: baseline; gap: 3px; line-height: 1.15; white-space: nowrap; }
            .ln .et { font-size: ${pxi(7.5)}; font-weight: 800; text-transform: uppercase; letter-spacing: .2px; margin-right: auto; }
            .ln .v { font-size: ${pxi(11)}; font-weight: 700; font-variant-numeric: tabular-nums; }
            .ln .et.cr { color: #1f7a55; } .ln .et.co { color: #9a6a00; }
            .ln.tot { border-top: .6px dashed #999; margin-top: 1px; padding-top: 1px; }
            .ln.tot .et { color: #555; }
            .ln.tot .v { font-weight: 800; }
            td.ing { background: rgba(31,122,85,.07); }
            td.ven { color: #a8261e; font-size: ${pxi(11.5)}; font-weight: 800; }
            td.tra { color: #b4631b; font-weight: 800; font-size: ${pxi(11)}; }
            td.q { background: rgba(36,89,143,.08); }
            .cero { color: #b5b5c0; font-weight: 500; }
            .alarma, .neg { color: #b3261e; font-weight: 800; } .pos { color: #24598f; font-weight: 800; }
            .pie { margin-top: 6px; font-size: ${pxi(8)}; color: #666; display: flex; justify-content: space-between; gap: 8px; border-top: 1px solid #ccc; padding-top: 3px; }
          `;
          const anchoTotal = columnas.reduce((suma, columna) => suma + columna.ancho, 0);
          const cols = '<colgroup>' + columnas.map(({ ancho }) => '<col style="width:' + (ancho * 100 / anchoTotal).toFixed(3) + '%">').join('') + '</colgroup>';
          return '<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Hoja de producción · ' + esc(dia) + '</title><style>' + css + '</style></head><body class="' + (vertical ? 'hoja-vertical' : 'hoja-horizontal') + '">'
            + '<div class="cab"><h1><small>Las Gambusinas · Inventario</small>Hoja de producción</h1>'
            + '<div class="meta"><div>Día operativo: <b>' + esc(dia) + '</b>' + (periodo ? ' · Periodo: <b>' + esc(periodo) + '</b>' : '') + '</div>'
            + '<div>Impreso: ' + esc(fechaImp) + ', ' + esc(horaImp) + '</div></div></div>'
            + '<div class="resumen"><div><b>' + nFilas + '</b>productos</div><div class="al"><b>' + nEmergencia + '</b>en emergencia</div>'
            + '<div>Día operativo de 04:00 a 04:00</div></div>'
            + '<table>' + cols + '<thead>' + grupos + titulos + '</thead><tbody>' + cuerpo + '</tbody></table>'
            + '<div class="pie"><span>Las Gambusinas · Hoja de producción</span><span>Orden: 1 Apertura · 2 Entró hoy · 3 Salió hoy · 4 Saldo · Cr = crudo · Co = cocido · – = sin movimiento</span></div>'
            + '</body></html>';
        },

        ymdOperativo(fecha) {
          const instante = fecha ? new Date(fecha) : new Date();
          const ymd = ymdLima(instante);
          const hora = horaLima(instante);
          return hora < 4 ? this.diaOffset(ymd, -1) : ymd;
        },

        sumarDias(ymd, n) {
          return this.diaOffset(ymd, n);
        },

        fechaReporteDia() {
          const p = this.periodoVista();
          const desde = this.vistaKardex() === 'transformar' ? this.customDesdeTransformar : this.customDesde;
          const hasta = this.vistaKardex() === 'transformar' ? this.customHastaTransformar : this.customHasta;
          if (p === 'ayer') return this.sumarDias(this.ymdOperativo(), -1);
          if (p === 'custom' && desde && desde === hasta) return desde;
          return this.ymdOperativo();
        },

        tituloReporteDia() {
          return 'Reporte del día · ' + (this.nombresTablas[String(this.reporteDiaTabla)] || ('Tabla ' + this.reporteDiaTabla));
        },

        textoReporteDia() {
          if (this.reporteDiaTabla === 2) {
            return 'Ingresos, ventas de comandas y descargas de ' + this.nombresTablas['2'] + ' del día operativo, de 04:00 a 04:00, con sus motivos.';
          }
          return 'Ingresos, transformaciones y ventas del día operativo, de 04:00 a 04:00.';
        },

        tablaReporteDiaActual() {
          return this.tablaActiva === 2 || this.activeTab === 'platos' ? 2 : 1;
        },

        marcaReporteDia() {
          const hoy = this.ymdOperativo();
          if (this.reporteDiaFecha === hoy) return 'Hoy';
          if (this.reporteDiaFecha === this.sumarDias(hoy, -1)) return 'Ayer';
          if (this.reporteDiaFecha === this.sumarDias(hoy, 1)) return 'Mañana';
          return '';
        },

        ingresosFinalesReporte(movimientos, nombreDe, esOctavo) {
          const series = new Map();
          const pasesEntrada = new Map();
          const pasesSalida = new Map();
          const sumarPase = (mapa, id, n) => mapa.set(id, this.redondear3((mapa.get(id) || 0) + n));
          const ordenados = movimientos.slice().sort((a, b) => new Date(a.fecha) - new Date(b.fecha));
          ordenados.forEach((m, orden) => {
            const clave = m.rubro;
            const motivo = String(m.motivo || '');
            let cantidad = Number(m.cantidad) || 0;
            if (!clave || m.clase !== 'ingreso' || !cantidad || this.esMotivoApertura(motivo) || this.esIngresoDescargaSector(motivo)) return;
            const [concepto, ...marcas] = motivo.split(/\s*·\s*/);
            const tipo = m.tipoProducto === 'cocido' ? 'cocido' : 'crudo';
            // Un pase crudo ↔ cocido no es mercadería nueva. Si se deshace, tampoco.
            const pasaDe = /^Pasa de (crudo|cocido)\b/.exec(concepto);
            const pasaA = /^Pasa a (crudo|cocido)\b/.exec(concepto);
            if (pasaDe || pasaA) {
              const origenTipo = (pasaDe || pasaA)[1];
              const haciaCocido = pasaDe ? origenTipo === 'crudo' : origenTipo === 'cocido';
              const cortePase = esOctavo(clave) ? (this.motivoEsCorte(motivo, 'pierna') ? 'Pierna'
                : (this.motivoEsCorte(motivo, 'pecho') ? 'Pecho' : '')) : '';
              const idPase = [clave, cortePase, haciaCocido ? 'cocido' : 'crudo'].join('\n');
              const n = Math.abs(cantidad);
              if (pasaDe && cantidad > 0) sumarPase(pasesEntrada, idPase, n);
              else if (pasaA) sumarPase(pasesSalida, idPase, n);
              return;
            }
            const sale = this.esSalidaIngreso(motivo, nombreDe(clave), m.nombre);
            const destinoAntiguo = !sale && concepto.startsWith('Pasa a ');
            const corte = esOctavo(clave) ? (this.motivoEsCorte(motivo, 'pierna') ? 'Pierna'
              : (this.motivoEsCorte(motivo, 'pecho') ? 'Pecho' : '')) : '';
            const nota = this.notaMotivoIngreso(motivo);
            let detalle = this.textoOrigenIngreso(concepto);
            if (/^(?:Sale|Viene) de /.test(concepto)) detalle = 'Desde ' + concepto.replace(/^(?:Sale|Viene) de /, '');
            else if (/^Pasa de (?:crudo|cocido)\b/.test(concepto)) detalle = 'Desde ' + concepto.split(' ')[2];
            else if (destinoAntiguo) detalle = esOctavo(clave) ? 'Desde Octavo de pollo' : 'Por transformación';
            else if (/^Ingreso(?: (?:directo|independiente|crudo|cocido))?$/.test(concepto)
              || concepto.startsWith('Ingreso independiente ')) detalle = 'Ingreso directo';
            detalle = [detalle].concat(marcas.filter((marca) => /^Sector /i.test(marca))).join(' · ');

            const cubeta = clave + '|' + tipo;
            const id = JSON.stringify([cubeta, motivo, sale]);
            if (!series.has(id)) series.set(id, { eventos: [], pendiente: 0, sobrantes: [] });
            const serie = series.get(id);
            const manual = this.claseOrigenIngreso(motivo) === 'ingreso';
            const evento = { clave, cubeta, tipo, corte, detalle, nota, sale, manual, orden, fecha: new Date(m.fecha).getTime(), piezasPanceta: concepto === 'Pasa a trozos' };
            if (sale) cantidad = -cantidad;
            // Un ajuste o una devolución cancela la última anotación del mismo movimiento.
            if (cantidad < 0) {
              let resta = -cantidad;
              while (resta > 0 && serie.eventos.length) {
                const ultimo = serie.eventos[serie.eventos.length - 1];
                const toma = Math.min(resta, ultimo.cantidad);
                ultimo.cantidad = this.redondear3(ultimo.cantidad - toma);
                resta = this.redondear3(resta - toma);
                if (!ultimo.cantidad) serie.eventos.pop();
              }
              serie.pendiente = this.redondear3(serie.pendiente + resta);
              if (manual && resta > 0) serie.sobrantes.push({ ...evento, sale: true, cantidad: resta });
              return;
            }
            const compensado = Math.min(cantidad, serie.pendiente);
            serie.pendiente = this.redondear3(serie.pendiente - compensado);
            cantidad = this.redondear3(cantidad - compensado);
            if (cantidad > 0) serie.eventos.push({ ...evento, cantidad });
          });
          const acumulados = new Map();
          const salidasSinIngreso = [];
          const eventos = Array.from(series.values()).flatMap((s) => {
            // Una reducción manual también puede corregir un ingreso guardado con otro motivo.
            let pendiente = s.pendiente;
            return s.eventos.concat(s.sobrantes.reverse().flatMap((evento) => {
              const cantidad = Math.min(pendiente, evento.cantidad);
              pendiente = this.redondear3(pendiente - cantidad);
              return cantidad > 0 ? [{ ...evento, cantidad }] : [];
            }));
          }).sort((a, b) => (a.fecha - b.fecha) || (Number(a.sale) - Number(b.sale)) || (a.orden - b.orden));
          eventos.forEach((evento) => {
            if (!acumulados.has(evento.cubeta)) acumulados.set(evento.cubeta, []);
            const ingresos = acumulados.get(evento.cubeta);
            if (!evento.sale) {
              ingresos.push(evento);
              return;
            }
            // El destino ya trae su propia cantidad, incluso si el rendimiento usa otra unidad.
            let salida = evento.cantidad;
            const porCorte = evento.corte
              ? ingresos.filter((l) => l.corte === evento.corte).concat(ingresos.filter((l) => !l.corte))
              : ingresos;
            const disponibles = evento.manual ? porCorte.filter((l) => l.manual) : porCorte;
            for (const linea of disponibles) {
              const toma = Math.min(salida, linea.cantidad);
              linea.cantidad = this.redondear3(linea.cantidad - toma);
              salida = this.redondear3(salida - toma);
              if (!salida) break;
            }
            // La transformación salió antes de que el ingreso quedara anotado. El destino ya la cuenta.
            if (salida > 0 && !evento.manual) salidasSinIngreso.push({
              clave: evento.clave, corte: evento.corte, cubeta: evento.cubeta, cantidad: salida,
              piezasPanceta: !!evento.piezasPanceta
            });
          });
          // Lo que entró y luego se transformó cuenta una sola vez, en el producto final.
          salidasSinIngreso.forEach((pendiente) => {
            const manuales = [];
            acumulados.forEach((lista) => lista.forEach((l) => {
              if (l.clave === pendiente.clave && l.manual && l.cantidad > 0) manuales.push(l);
            }));
            const preferidas = pendiente.corte
              ? manuales.filter((l) => l.corte === pendiente.corte).concat(manuales.filter((l) => !l.corte))
              : manuales;
            let resta = pendiente.cantidad;
            for (const linea of preferidas) {
              if (resta <= 0) break;
              const toma = Math.min(resta, linea.cantidad);
              linea.cantidad = this.redondear3(linea.cantidad - toma);
              resta = this.redondear3(resta - toma);
            }
            pendiente.cantidad = resta;
          });
          // El neto del día solo cambia el tipo de un ingreso que sí entró hoy.
          const netoPase = new Map();
          new Set([...pasesEntrada.keys(), ...pasesSalida.keys()]).forEach((idPase) => {
            const [claveP, corteP, dir] = idPase.split('\n');
            const qty = Math.max(pasesEntrada.get(idPase) || 0, pasesSalida.get(idPase) || 0);
            const base = claveP + '\n' + corteP;
            const signo = dir === 'cocido' ? qty : -qty;
            netoPase.set(base, this.redondear3((netoPase.get(base) || 0) + signo));
          });
          const moverTipoReporte = (claveP, corteP, desde, hacia, cantidad, detalle) => {
            const origen = acumulados.get(claveP + '|' + desde) || [];
            const preferidas = corteP
              ? origen.filter((l) => l.corte === corteP).concat(origen.filter((l) => !l.corte))
              : origen;
            let resta = cantidad;
            for (const linea of preferidas) {
              if (resta <= 0) break;
              const toma = Math.min(resta, linea.cantidad);
              linea.cantidad = this.redondear3(linea.cantidad - toma);
              resta = this.redondear3(resta - toma);
            }
            const movido = this.redondear3(cantidad - resta);
            if (movido <= 0) return;
            const cubeta = claveP + '|' + hacia;
            if (!acumulados.has(cubeta)) acumulados.set(cubeta, []);
            acumulados.get(cubeta).push({
              clave: claveP, cubeta, tipo: hacia, corte: corteP, detalle, sale: false, manual: false,
              orden: 0, fecha: 0, cantidad: movido
            });
          };
          netoPase.forEach((neto, base) => {
            const [claveP, corteP] = base.split('\n');
            if (neto > 0) moverTipoReporte(claveP, corteP, 'crudo', 'cocido', neto, 'Desde crudo');
            else if (neto < 0) moverTipoReporte(claveP, corteP, 'cocido', 'crudo', -neto, 'Desde cocido');
          });
          // Un pase crudo → cocido se anota después. La tira que luego pasó a piezas
          // tiene que salir de ese cocido: si no, el reporte cuenta las tiras y las piezas.
          salidasSinIngreso.forEach((pendiente) => {
            let resta = pendiente.cantidad;
            if (!pendiente.piezasPanceta || !(resta > 0) || !pendiente.cubeta) return;
            const propia = acumulados.get(pendiente.cubeta) || [];
            const otras = [];
            acumulados.forEach((lista, cubeta) => {
              if (cubeta !== pendiente.cubeta && cubeta.startsWith(pendiente.clave + '|')) otras.push(...lista);
            });
            for (const linea of propia.concat(otras)) {
              if (!(resta > 0) || !(linea.cantidad > 0)) continue;
              const toma = Math.min(resta, linea.cantidad);
              linea.cantidad = this.redondear3(linea.cantidad - toma);
              resta = this.redondear3(resta - toma);
            }
          });
          return Array.from(acumulados.values()).flat().filter((l) => l.cantidad > 0);
        },

        partesVentaReporte(v) {
          const partes = [];
          let restante = Number(v.cantidad) || 0;
          for (const detalle of Array.isArray(v.detalle) ? v.detalle : []) {
            if (!detalle || !detalle.nombre || restante <= 0) continue;
            const cantidad = Math.min(restante, Number(detalle.cantidad) || 0);
            if (cantidad <= 0) continue;
            partes.push(Object.assign({}, detalle, { cantidad }));
            restante = this.redondear3(restante - cantidad);
          }
          if (restante > 0) partes.push({ nombre: v.nombre || v.origen || v.rubro || v.plato, cantidad: restante, hora: v.fecha });
          return partes;
        },

        saboresPachamancaReporte() {
          return ['pachamanca-pollo', 'pachamanca-pollo-pecho', 'pachamanca-chancho', 'pachamanca-res', 'pachamanca-cordero'];
        },

        vistaReporteHoja(k, movs) {
          const movimientos = (movs || []).filter(Boolean);
          const ventas = ((k && k.ventas) || []).filter((v) => v && !this.esRubroRetirado(v.rubro || v.plato));
          const catalogo = (k && k.carta && k.carta.kardex) || [];
          const nombres = new Map();
          const nombrar = (clave, nombre) => { if (clave && nombre && !nombres.has(clave)) nombres.set(clave, nombre); };
          this.rows.forEach((row) => nombrar(this.claveDeFila[row.id], row.nombre));
          catalogo.forEach((item) => nombrar(item.clave, item.nombre));
          ((k && k.filas) || []).forEach((f) => nombrar(f.rubro || f.plato, f.nombre));
          movimientos.forEach((m) => nombrar(m.rubro, m.nombre));
          ventas.forEach((v) => nombrar(v.origen || v.rubro || v.plato, v.nombre));
          const nombreDe = (clave) => nombres.get(clave) || clave;
          const saboresPacha = new Set(this.saboresPachamancaReporte());

          const familias = new Map();
          const asignar = (padre, hijos) => {
            if (!padre) return;
            hijos.forEach((clave) => {
              if (!clave || familias.has(clave) || saboresPacha.has(clave)) return;
              familias.set(clave, padre);
            });
          };
          this.rows.forEach((row) => asignar(this.claveDeFila[row.id], this.miembrosGrupo(row).map((h) => this.claveDeFila[h.id])));
          asignar('filete', ['filete-pollo', 'filete-junior']);
          // No agrupar los 4 sabores bajo "Pachamanca": cada sabor lleva su propia fila y modal de venta.
          catalogo.forEach((item) => {
            if (!item || item.clave === 'pachamanca') return;
            asignar(item.clave, item.suma || []);
          });
          const saldosPorClave = new Map();
          ((k && k.filas) || []).forEach((f) => {
            const clave = f && (f.rubro || f.plato);
            if (!clave) return;
            const queda = f.queda != null ? Number(f.queda) : Number(f.saldoFinal);
            if (!Number.isFinite(queda)) return;
            saldosPorClave.set(clave, this.redondear3((saldosPorClave.get(clave) || 0) + queda));
          });
          this.rows.forEach((row) => {
            const clave = this.claveDeFila[row.id];
            if (!clave || saldosPorClave.has(clave)) return;
            saldosPorClave.set(clave, this.redondear3(this.calcSaldoReal(row)));
          });
          const esOctavo = (clave) => clave === 'octavo-pollo' || familias.get(clave) === 'octavo-pollo';
          const grupos = new Map();
          const productos = new Map();
          const agregar = (seccion, clave, cantidad, datos) => {
            if (!clave || !cantidad) return;
            const grupo = familias.get(clave) || clave;
            const nombre = nombreDe(clave);
            if (!grupos.has(grupo)) grupos.set(grupo, { clave: grupo, nombre: nombreDe(grupo), ingreso: new Map(), venta: new Map(), saldo: saldosPorClave.get(grupo) });
            if (!productos.has(clave)) productos.set(clave, { clave, nombre, ingreso: 0, venta: 0, saldo: saldosPorClave.get(clave) });
            const producto = productos.get(clave);
            producto[seccion] = this.redondear3(producto[seccion] + cantidad);
            const lineas = grupos.get(grupo)[seccion];
            const id = JSON.stringify([clave, datos.tipo, datos.corte, datos.detalle, datos.nota || '', this.norm(datos.plato)]);
            if (!lineas.has(id)) lineas.set(id, Object.assign({ id, clave, nombre, cantidad: 0, transformacion: seccion === 'ingreso' && this.esIngresoTransformadoReporte(datos.detalle) }, datos));
            const linea = lineas.get(id);
            linea.cantidad = this.redondear3(linea.cantidad + cantidad);
          };
          const tipoDe = (tipo, clave) => this.esVentaStockGeneral(clave) ? 'Stock general' : this.etiquetaTipo(tipo, this.filaPorClave(clave));
          this.ingresosFinalesReporte(movimientos, nombreDe, esOctavo).forEach((l) => {
            agregar('ingreso', l.clave, l.cantidad, {
              tipo: tipoDe(l.tipo, l.clave), corte: l.corte || (esOctavo(l.clave) ? 'Corte sin indicar' : ''),
              detalle: l.detalle, nota: l.nota || ''
            });
          });
          ventas.forEach((v) => {
            const stock = v.rubro || v.plato;
            const clave = v.origen || stock;
            // Las coberturas del kardex son un reflejo de la misma venta; sus partes ya tienen stock real.
            if (!clave || v.sinSaldo) return;
            this.partesVentaReporte(v).forEach((p) => {
              agregar('venta', clave, p.cantidad, {
                plato: p.nombre, tipo: tipoDe(v.tipoProducto, stock),
                detalle: 'Comandas · Stock de ' + nombreDe(stock)
              });
            });
          });
          movimientos.forEach((m) => {
            const motivo = String(m.motivo || '');
            if (m.clase !== 'egreso' || !motivo.startsWith('Venta')) return;
            const manual = motivo.startsWith('Venta manual');
            const nota = manual ? this.motivoEscritoVenta(motivo) : '';
            agregar('venta', m.rubro, Number(m.cantidad) || 0, {
              tipo: tipoDe(m.tipoProducto, m.rubro), corte: this.corteDeVentaManual(m),
              detalle: manual ? ['Descarga manual', nota].filter(Boolean).join(' · ') : motivo
            });
          });
          const nombreOrden = (a, b) => a.nombre.localeCompare(b.nombre, 'es');
          const ordenar = (lineas) => Array.from(lineas.values()).filter((l) => l.cantidad).sort(nombreOrden);
          const filas = Array.from(grupos.values()).sort(nombreOrden).map((f) => ({
            clave: f.clave,
            nombre: f.nombre,
            ingreso: ordenar(f.ingreso),
            venta: ordenar(f.venta),
            saldo: saldosPorClave.has(f.clave) ? saldosPorClave.get(f.clave) : f.saldo
          }));
          const claveTira = this.claveDeFila.tira_panceta;
          const tirasAPiezas = this.redondear3(movimientos.reduce((a, m) => {
            if (!m || m.clase !== 'ingreso' || m.rubro !== claveTira) return a;
            if (String(m.motivo || '').split(/\s*·\s*/)[0] !== 'Pasa a trozos') return a;
            return a - (Number(m.cantidad) || 0);
          }, 0));
          if (tirasAPiezas > 0) {
            filas.forEach((f) => f.ingreso.forEach((l) => {
              if (l.detalle === 'Desde Tira de panceta') l.detalle = this.textoRelacionTiraPieza(tirasAPiezas, l.cantidad);
            }));
          }
          const saldosReales = [];
          movimientos.forEach((m) => {
            if (!m || m.clase !== 'inventario' || !String(m.motivo || '').startsWith('Saldo real')) return;
            const paso = this.parsePasoSaldoReal(m.motivo) || {};
            const hasta = paso.hasta == null ? (Number(m.cantidad) || 0) : paso.hasta;
            saldosReales.push({
              clave: m.rubro,
              nombre: m.nombre || nombreDe(m.rubro),
              tipo: tipoDe(m.tipoProducto, m.rubro),
              desde: paso.desde,
              hasta,
              nota: paso.nota || ''
            });
          });
          return { filas, productos: Array.from(productos.values()).sort(nombreOrden), ventas, movimientos, saldosReales, saldosPorClave: Object.fromEntries(saldosPorClave) };
        },

        async abrirReporteDia(fecha) {
          this.reporteDiaFecha = fecha || this.ymdOperativo();
          this.reporteDiaTabla = this.tablaReporteDiaActual();
          this.reporteDiaSector = 'todos';
          this.reporteDiaAbierto = true;
          this.cargarOcultosReporteDia();
          await this.cargarReporteDia();
        },

        async cambiarTablaReporteDia(tabla) {
          const siguiente = Number(tabla) === 2 ? 2 : 1;
          if (this.reporteDiaTabla === siguiente) return;
          this.reporteDiaTabla = siguiente;
          this.reporteDiaEditando = false;
          this.cargarOcultosReporteDia();
          await this.cargarReporteDia();
        },

        async irReporteDia(cual) {
          const hoy = this.ymdOperativo();
          if (cual === 'ayer') this.reporteDiaFecha = this.sumarDias(hoy, -1);
          else if (cual === 'manana') this.reporteDiaFecha = this.sumarDias(hoy, 1);
          else this.reporteDiaFecha = hoy;
          await this.cargarReporteDia();
        },

        horaReporteTabla2(fecha) {
          if (!fecha) return '';
          const valor = new Date(fecha);
          return Number.isNaN(valor.getTime()) ? '' : valor.toLocaleTimeString('es-PE', { timeZone: 'America/Lima', hour: '2-digit', minute: '2-digit' });
        },

        vistaReporteTabla2(reporte) {
          const filasKardex = (reporte && reporte.filas) || [];
          const movimientos = (reporte && reporte.movimientos) || [];
          const ventas = (reporte && reporte.ventas) || [];
          const ventaPorClave = new Map(ventas.map((pack) => [pack.clave, pack]));
          const productos = [];
          const filas = [];
          const saldosPorClave = {};
          filasKardex.forEach((fila) => {
            const ingresos = movimientos.filter((mov) => mov.clave === fila.clave && mov.clase === 'ingreso').map((mov) => ({
              id: String(mov._id),
              clave: fila.clave,
              nombre: fila.nombre,
              cantidad: Number(mov.cantidad) || 0,
              tipo: this.horaReporteTabla2(mov.fecha),
              detalle: mov.proveedor || '',
              nota: mov.motivo || ''
            }));
            const pack = ventaPorClave.get(fila.clave) || { detalle: [], manuales: [] };
            const lineasVenta = [
              ...(pack.detalle || []).map((linea, i) => ({
                id: (linea.comandaId || 'venta') + '-' + fila.clave + '-' + i,
                clave: fila.clave,
                nombre: fila.nombre,
                plato: linea.plato || 'Venta de comanda',
                cantidad: Number(linea.cantidad) || 0,
                tipo: linea.comanda || '',
                detalle: [linea.llevar ? 'Para llevar' : 'Salón', linea.platos ? (linea.platos + ' plato' + (linea.platos === 1 ? '' : 's')) : '', this.horaReporteTabla2(linea.hora)].filter(Boolean).join(' · '),
                nota: ''
              })),
              ...(pack.manuales || []).map((mov) => ({
                id: String(mov._id),
                clave: fila.clave,
                nombre: fila.nombre,
                plato: 'Descarga manual',
                cantidad: Number(mov.cantidad) || 0,
                tipo: this.horaReporteTabla2(mov.fecha),
                detalle: '',
                nota: mov.motivo || ''
              }))
            ];
            const ingreso = this.redondear3(Number(fila.ingreso) || ingresos.reduce((a, l) => a + l.cantidad, 0));
            const venta = this.redondear3((Number(fila.venta) || 0) + (Number(fila.salida) || 0));
            saldosPorClave[fila.clave] = fila.queda;
            productos.push({ clave: fila.clave, nombre: fila.nombre, ingreso, venta });
            filas.push({ clave: fila.clave, nombre: fila.nombre, ingreso: ingresos, venta: lineasVenta, saldo: fila.queda });
          });
          const saldosReales = movimientos.filter((mov) => mov.clase === 'conteo').map((mov) => ({
            nombre: mov.nombre,
            tipo: this.horaReporteTabla2(mov.fecha),
            nota: mov.motivo || '',
            desde: null,
            hasta: Number(mov.cantidad) || 0
          }));
          const correcciones = movimientos.filter((mov) => mov.clase === 'correccion').map((mov) => ({
            nombre: mov.nombre,
            tipo: this.horaReporteTabla2(mov.fecha),
            nota: mov.motivo || '',
            cantidad: Number(mov.cantidad) || 0
          }));
          return { filas, productos, ventas, movimientos, saldosReales, correcciones, saldosPorClave };
        },

        async cargarReporteDia(opts) {
          const silencioso = !!(opts && opts.silencioso);
          const solicitud = ++this.reporteDiaSolicitud;
          if (!silencioso) this.reporteDiaCargando = true;
          this.reporteDiaError = '';
          try {
            const f = this.reporteDiaFecha;
            if (this.reporteDiaTabla === 2) {
              const data = await this.api('/inventario/t2/reporte?desde=' + encodeURIComponent(f) + '&hasta=' + encodeURIComponent(f));
              if (solicitud === this.reporteDiaSolicitud) this.reporteDiaVista = this.vistaReporteTabla2(data);
            } else {
              const dia = 'desde=' + encodeURIComponent(f) + '&hasta=' + encodeURIComponent(f) + '&ciclo=04';
              const [k, m] = await Promise.all([
                this.api('/inventario/kardex?carta=1&' + dia),
                this.api('/inventario/movimientos?' + dia)
              ]);
              if (solicitud === this.reporteDiaSolicitud) this.reporteDiaVista = this.vistaReporteHoja(k, (m && m.movimientos) || []);
            }
          } catch (e) {
            if (solicitud === this.reporteDiaSolicitud) this.reporteDiaError = e.message || 'No se pudo cargar el reporte';
          } finally {
            if (solicitud === this.reporteDiaSolicitud && !silencioso) this.reporteDiaCargando = false;
          }
        },

        refrescarReporteDiaSiAbierto() {
          if (!this.reporteDiaAbierto) return;
          if (this.reporteDiaFecha !== this.ymdOperativo()) return;
          this.cargarReporteDia({ silencioso: true });
        },

        setReporteDetalle(seccion, visible) {
          this.reporteDetalles[seccion] = visible;
          try { localStorage.setItem('inventario-reporte-detalles', JSON.stringify(this.reporteDetalles)); } catch (e) {}
        },

        claveOcultosReporteDia() {
          return this.reporteDiaTabla === 2 ? 'inventario-reporte-ocultos-t2' : 'inventario-reporte-ocultos';
        },

        cargarOcultosReporteDia() {
          try {
            const v = JSON.parse(localStorage.getItem(this.claveOcultosReporteDia()) || '[]');
            this.reporteOcultos = Array.isArray(v) ? v : [];
          } catch (e) {
            this.reporteOcultos = [];
          }
        },

        reporteFilaOculta(f) {
          return this.reporteOcultos.includes(f.clave);
        },

        alternarReporteOculta(f) {
          if (this.reporteFilaOculta(f)) this.reporteOcultos = this.reporteOcultos.filter((x) => x !== f.clave);
          else this.reporteOcultos = this.reporteOcultos.concat([f.clave]);
          try { localStorage.setItem(this.claveOcultosReporteDia(), JSON.stringify(this.reporteOcultos)); } catch (e) {}
        },

        mostrarTodoReporte() {
          this.reporteOcultos = [];
          try { localStorage.setItem(this.claveOcultosReporteDia(), '[]'); } catch (e) {}
        },

        filasReporteEditar() {
          return this.reporteDiaVista.productos.filter((f) => f.ingreso > 0 || f.venta);
        },

        filasReporteVisibles(seccion) {
          return this.reporteDiaVista.filas.map((f) => {
            const lineas = f[seccion].filter((l) => !this.reporteFilaOculta(l));
            const total = this.redondear3(lineas.reduce((a, l) => a + l.cantidad, 0));
            return { clave: f.clave, nombre: f.nombre, lineas, [seccion]: total };
          }).filter((f) => f.lineas.length);
        },

        esIngresoTransformadoReporte(detalle) {
          const d = String(detalle || '');
          if (!d || d === 'Ingreso directo') return false;
          return d.startsWith('Desde ') || d === 'Por transformación' || /tiras → .+ piezas/.test(d);
        },

        filaTransformadaReporte(fila) {
          return !!(fila && fila.lineas.length && fila.lineas.every((l) => l.transformacion));
        },

        movimientoCuentaEnLineaReporte(m, linea) {
          if (!linea) return true;
          const concepto = String(m.motivo || '').split(/\s*·\s*/)[0];
          const detalle = String(linea.detalle || '');
          const tipo = m.tipoProducto === 'cocido' ? 'cocido' : 'crudo';
          if (linea.tipo && this.norm(linea.tipo) !== this.norm(this.etiquetaTipo(tipo, this.filaPorClave(m.rubro))) && this.norm(linea.tipo) !== this.norm(tipo)) return false;
          if (detalle.startsWith('Desde ')) {
            const origen = detalle.slice('Desde '.length).split(' · ')[0];
            if (origen === 'crudo' || origen === 'cocido') return concepto === 'Pasa de ' + origen || concepto.startsWith('Pasa de ' + origen);
            return concepto === 'Sale de ' + origen || concepto === 'Viene de ' + origen;
          }
          if (/tiras → .+ piezas/.test(detalle)) return concepto === 'Sale de Tira de panceta' || concepto === 'Pasa a trozos';
          if (detalle === 'Por transformación') return concepto.startsWith('Pasa a ');
          return false;
        },

        abrirTransformacionReporte(fila, linea) {
          const lineas = linea ? [linea] : ((fila && fila.lineas) || []).filter((l) => l.transformacion);
          if (!lineas.length) return;
          const clave = lineas[0].clave || (fila && fila.clave);
          const id = this.idDeClaveExacto(clave) || clave;
          const movimientos = (this.reporteDiaVista && this.reporteDiaVista.movimientos) || [];
          const grupos = lineas.map((l) => ({
            clave: l.id || l.detalle,
            destino: l.detalle || l.nombre,
            origen: [l.tipo, l.corte].filter(Boolean).join(' · '),
            total: l.cantidad,
            movimientos: movimientos.filter((m) => m && m.rubro === l.clave && m.clase === 'ingreso' && this.movimientoCuentaEnLineaReporte(m, l))
              .map((m) => ({ cantidad: Number(m.cantidad) || 0, fecha: new Date(m.fecha).getTime() }))
          }));
          this.salidaTransformarReporte = {
            id,
            nombre: (linea && linea.nombre && linea.clave !== (fila && fila.clave) ? linea.nombre : (fila && fila.nombre)) || this.nombreFila(id),
            unidad: '',
            total: this.redondear3(grupos.reduce((a, g) => a + g.total, 0)),
            reporte: true,
            grupos
          };
          this.salidaTransformarEntrada = false;
          this.salidaTransformarId = id;
          const dialogo = this.$refs.dialogoSalidaTransformar;
          if (dialogo && !dialogo.open) this.$nextTick(() => { if (!dialogo.open) dialogo.showModal(); });
        },

        filasReporteIngreso() {
          return this.filasReporteVisibles('ingreso');
        },

        filasReporteSaldoReal() {
          return (this.reporteDiaVista && this.reporteDiaVista.saldosReales) || [];
        },

        filasReporteCorreccion() {
          return (this.reporteDiaVista && this.reporteDiaVista.correcciones) || [];
        },

        filasReporteVenta() {
          const saldos = (this.reporteDiaVista && this.reporteDiaVista.saldosPorClave) || {};
          return this.filasReporteVisibles('venta').map((f) => {
            const claves = Array.from(new Set(f.lineas.map((l) => l.clave)));
            let saldo = f.saldo;
            if (saldo == null && saldos[f.clave] != null) saldo = saldos[f.clave];
            if (saldo == null) {
              saldo = this.redondear3(claves.reduce((a, c) => a + (Number(saldos[c]) || 0), 0));
            }
            return { ...f, reporte: true, claves, saldo };
          });
        },

        totalReporteIngreso() {
          return this.redondear3(this.filasReporteIngreso().reduce((a, f) => a + (Number(f.ingreso) || 0), 0));
        },

        totalReporteVenta() {
          return this.redondear3(this.filasReporteVenta().reduce((a, f) => a + (Number(f.venta) || 0), 0));
        },

        lineasSectoresReporte() {
          const filas = [];
          (this.reporteDiaVista.movimientos || []).forEach((m) => {
            if (!m || m.clase !== 'egreso') return;
            const nombreSector = this.sectorDeMotivo(m.motivo);
            if (!nombreSector) return;
            const motivo = this.norm(m.motivo);
            const corte = /(?:^|·)\s*pierna\s*$/.test(motivo) ? 'Pierna' : (/(?:^|·)\s*pecho\s*$/.test(motivo) ? 'Pecho' : '');
            const fecha = new Date(m.fecha).getTime();
            filas.push({
              hora: this.horaVenta(m.fecha),
              fecha: Number.isFinite(fecha) ? fecha : 0,
              sector: nombreSector,
              producto: m.nombre || m.rubro,
              tipo: m.tipoProducto || 'crudo',
              corte: corte,
              cantidad: Number(m.cantidad) || 0
            });
          });
          filas.sort((a, b) => b.fecha - a.fecha);
          return filas;
        },

        filasReporteSectores() {
          const sector = this.reporteDiaSector || 'todos';
          const todas = this.lineasSectoresReporte();
          if (sector === 'todos') return todas;
          return todas.filter((f) => f.sector === sector);
        },

        totalSectorReporte(nombre) {
          const n = this.lineasSectoresReporte().reduce((a, f) => a + (f.sector === nombre ? f.cantidad : 0), 0);
          return this.redondear3(n);
        },

        totalReporteSectores() {
          const n = this.filasReporteSectores().reduce((a, f) => a + f.cantidad, 0);
          return this.redondear3(n);
        },

        textoOrigenIngreso(motivo) {
          const m = this.motivoSinNota(motivo);
          if (/^(?:Sale|Viene) de /.test(m)) return 'Se transformó desde ' + m.replace(/^(?:Sale|Viene) de /, '');
          if (m === 'Pasa a trozos') return 'Pasó a piezas de panceta';
          if (m.indexOf('Devuelve a ') === 0) return 'Devolvió a ' + m.slice('Devuelve a '.length);
          if (this.esPaseEntreTipos(m)) return m.indexOf('Pasa de ') === 0 ? ('Llegó por pase: ' + m) : ('Salió por pase: ' + m);
          if (m.indexOf('Ingreso de emergencia') === 0) return 'Ingreso de emergencia';
          if (m.indexOf('Ingreso directo') === 0) return 'Ingreso anotado en la hoja';
          if (m.indexOf('Ingreso independiente ') === 0) return 'Ingreso de stock (' + m.slice('Ingreso independiente '.length) + ')';
          if (m.indexOf('Ingreso ') === 0) return 'Ingreso anotado (' + m.slice('Ingreso '.length) + ')';
          return m || 'Ingreso';
        },

        claseOrigenIngreso(motivo) {
          const m = String(motivo || '');
          return /^(?:Sale de |Viene de |Pasa a |Devuelve a |Cocido desde crudo )/.test(m) || this.esPaseEntreTipos(m)
            ? 'transformacion' : 'ingreso';
        },

        // Lo escrito en Beata, Personal, Evento o Rio Lindo sale de stock. No es un ingreso.
        esIngresoDescargaSector(motivo) {
          return /·\s*Sector\s+(?:Beata|Personal|Evento|Eventos|Rio Lindo)\b/i.test(this.motivoSinNota(motivo));
        },

        motivoSinNota(motivo) {
          const m = String(motivo || '');
          const marca = ' · Motivo: ';
          const corte = m.indexOf(marca);
          return corte === -1 ? m : m.slice(0, corte);
        },

        notaMotivoIngreso(motivo) {
          const m = String(motivo || '');
          const marca = ' · Motivo: ';
          const corte = m.indexOf(marca);
          return corte === -1 ? '' : m.slice(corte + marca.length).trim();
        },

        limpiarNotaIngreso(nota) {
          return String(nota || '').replace(/[·\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
        },

        motivoConNota(base, nota) {
          const limpio = this.limpiarNotaIngreso(nota);
          const texto = String(base || '');
          if (!limpio) return texto;
          const marca = ' · Motivo: ';
          const cupo = 200 - texto.length - marca.length;
          if (cupo < 1) return texto;
          return texto + marca + limpio.slice(0, cupo);
        },

        motivoIngresoDirecto(guardado, base) {
          const m = String(guardado || '');
          return m === base || m.startsWith(String(base || '') + ' · Motivo:');
        },

        esSalidaIngreso(motivo, nombreFila, nombreMovimiento) {
          const concepto = String(motivo || '').split(' · ')[0];
          if (/^(?:Devuelve a |Cocido desde crudo )/.test(concepto)) return true;
          if (!concepto.startsWith('Pasa a ')) return false;
          if (this.esPaseEntreTipos(concepto)) return true;
          // Algunos pases antiguos usaban «Pasa a [producto]» en la fila de destino.
          const destino = this.norm(concepto.slice('Pasa a '.length));
          return destino !== this.norm(nombreFila) && destino !== this.norm(nombreMovimiento);
        },

        ingresoAnotadoTipo(row, tipo) {
          const lista = this.movimientosPeriodo;
          if (!this._ingresosAnotados || this._ingresosAnotados.lista !== lista) {
            const totales = new Map();
            for (const m of lista || []) {
              if (!m || m.clase !== 'ingreso' || m.paseId || this.esMotivoApertura(m.motivo) || this.esIngresoDescargaSector(m.motivo) || this.claseOrigenIngreso(m.motivo) !== 'ingreso') continue;
              const clave = m.rubro + '|' + (m.tipoProducto || 'crudo');
              totales.set(clave, (totales.get(clave) || 0) + (Number(m.cantidad) || 0));
            }
            this._ingresosAnotados = { lista, totales };
          }
          const clave = this.claveDeFila[row.id];
          const leer = (t) => this._ingresosAnotados.totales.get(clave + '|' + t) || 0;
          return this.redondear3(row.tieneCocido && !row.soloCocido ? leer(tipo) : leer('crudo') + leer('cocido'));
        },

        ingresoVisibleTipo(row, tipo) {
          return row.tieneCocido && row.id !== 'tira_panceta' ? this.valorTipo(row, 'ingreso', tipo) : this.ingresoAnotadoTipo(row, tipo);
        },

        fijarIngresoTabla(row, tipo, el) {
          if (row && row.id === 'seco_carnero' && tipo === 'cocido') {
            el.value = String(this.ingresoVisibleTipo(row, tipo));
            this.toastMessage = 'El cocido de Seco de carnero solo sube al transformar crudo.';
            return false;
          }
          const actual = this.ingresoVisibleTipo(row, tipo);
          const valor = this.redondear3(Number(el.value));
          const ctx = this.contextoIngresoDirecto(row.id, tipo);
          const cambio = this.redondear3(valor - actual);
          if (row.tieneCocido && cambio < -Math.max(0, this.ingresoAnotadoTipo(row, tipo))) {
            el.value = String(actual);
            return this.avisoTransformar('Solo puedes reducir la cantidad anotada como ingreso directo. Para deshacer un pase, abre la lupa de Ingreso.');
          }
          const ok = Number.isFinite(Number(el.value)) && valor >= 0 && ctx
            && this.aplicarVariacionIngreso({ ...ctx, motivo: 'Ingreso ' + ctx.tipo }, cambio, 0);
          el.value = String(ok ? valor : actual);
          this.ajustarCajaDigitos(el);
          if (ok && row.id === 'pollo_fresco') this.convertirFrescosEntrantes(cambio);
          if (ok && row.id === 'pato_fresco') this.convertirPatosEntrantes(cambio);
          if (ok && row.id === 'seco_carnero') this.avisarQuedaSecoCarnero();
          return ok;
        },

        // Resumen por plato y corte para la lupa de los tres cortes de pollo.
        coccionesIngresoDe(row) {
          const platos = new Map(this.miembrosGrupo(row).map((plato) => [this.claveDeFila[plato.id], plato]));
          const cocciones = new Map();
          for (const m of this.movimientosPeriodo || []) {
            if (!m || m.clase !== 'ingreso' || m.paseRevertido || m.reviertePase || !(Number(m.cantidad) > 0)) continue;
            const plato = platos.get(m.rubro);
            if (!plato || plato.soloCocido) continue;
            const motivo = String(m.motivo || '');
            const tipo = m.tipoProducto;
            const desde = /^Pasa de (crudo|cocido) /.exec(motivo)?.[1];
            // Contar la entrada del pase: la API también entrega una salida por la misma cantidad.
            const esEntrada = m.paseId ? tipo === m.paseDestino : !!desde && tipo !== desde;
            if (!esEntrada || (tipo !== 'crudo' && tipo !== 'cocido')) continue;
            const corte = this.esPlatoOctavo(plato) ? / · (pecho|pierna)$/i.exec(this.motivoSinNota(motivo))?.[1].toLowerCase() || '' : '';
            const clave = m.rubro + '|' + corte;
            let linea = cocciones.get(clave);
            if (!linea) {
              linea = { clase: 'transformacion', coccion: true, cantidad: 0, fecha: 0,
                texto: plato.nombre + (corte ? ' (' + corte + ')' : '') + ' pasó de crudo a cocido' };
              cocciones.set(clave, linea);
            }
            linea.cantidad += (tipo === 'cocido' ? 1 : -1) * Number(m.cantidad);
            linea.fecha = Math.max(linea.fecha, new Date(m.fecha).getTime() || 0);
          }
          return Array.from(cocciones.values()).map((linea) => ({ ...linea, cantidad: this.redondear3(linea.cantidad) }))
            .filter((linea) => linea.cantidad > 0);
        },

        // Las parejas guardadas sin ID solo se enlazan cuando hay una coincidencia de producto, cantidad y hora.
        recorridoTransformacionesIngreso(row, grupos, cocciones, sectores) {
          const claveDe = (fila) => this.claveDeFila[fila.id];
          const raiz = claveDe(row);
          const octavo = this.filaReal('octavo_pollo');
          const claveOctavo = octavo && claveDe(octavo);
          const destinos = this.miembrosGrupo(row).map((fila) => ({ origen: row, fila, factor: 1 }));
          if (row.id === 'pechuga') {
            const filete = this.filaReal('filete');
            if (filete) destinos.push({ origen: row, fila: filete, factor: Number(this.config.factorFiletesPorPechuga) || 1 });
            if (octavo) {
              destinos.push({ origen: row, fila: octavo, factor: this.factorOctavosPorPieza() });
              for (const fila of this.miembrosGrupo(octavo)) destinos.push({ origen: octavo, fila, factor: 1 });
            }
          }
          const corteDe = (clave, motivo) => {
            if (clave === claveOctavo) return this.motivoEsCorte(motivo, 'pecho') ? 'pecho'
              : (this.motivoEsCorte(motivo, 'pierna') ? 'pierna' : '');
            return / · (pecho|pierna)$/i.exec(this.motivoSinNota(motivo))?.[1].toLowerCase() || '';
          };
          const conceptoDe = (motivo) => this.norm(motivo.split(' · ')[0]);
          const filas = new Map([[raiz, row], ...destinos.map(({ fila }) => [claveDe(fila), fila])]);
          const lotes = new Map();
          const entradas = new Map();
          const acciones = [];
          const r3 = (valor) => this.redondear3(valor);
          const pasoDe = (mov, datos) => ({ orden: mov.orden, fecha: mov.fecha, cantidad: mov.cantidad, ...datos });
          const guardarNeto = (clave, mov) => {
            if (!lotes.has(clave)) lotes.set(clave, []);
            const lista = lotes.get(clave);
            if (mov.cantidad > 0) {
              lista.push(mov);
              return;
            }
            let resta = -mov.cantidad;
            while (resta > 0 && lista.length) {
              const ultimo = lista[lista.length - 1];
              const toma = Math.min(resta, ultimo.cantidad);
              ultimo.cantidad = r3(ultimo.cantidad - toma);
              resta = r3(resta - toma);
              if (!ultimo.cantidad) lista.pop();
            }
          };
          const movimientos = (this.movimientosPeriodo || []).flatMap((m, orden) => {
            if (!m || !filas.has(m.rubro) || m.clase !== 'ingreso' || m.paseRevertido || m.reviertePase) return [];
            const motivo = String(m.motivo || '');
            const fecha = new Date(m.fecha).getTime();
            const cantidad = Number(m.cantidad) || 0;
            if (!fecha || !cantidad || this.esMotivoApertura(motivo) || this.esIngresoDescargaSector(motivo)) return [];
            return [{ ...m, orden, fecha, cantidad, motivo, tipoProducto: m.tipoProducto || 'crudo' }];
          }).sort((a, b) => a.fecha - b.fecha || a.orden - b.orden);
          for (const m of movimientos) {
            const motivo = m.motivo;
            const texto = this.textoOrigenIngreso(motivo);
            const corte = corteDe(m.rubro, motivo);
            const fila = filas.get(m.rubro);
            const octavoSoloCocido = fila.soloCocido && this.esPlatoOctavo(fila);
            const fuenteTipo = /^Pasa de (crudo|cocido) /.exec(motivo)?.[1];
            const entradaPase = m.paseId ? m.tipoProducto === m.paseDestino : fuenteTipo && fuenteTipo !== m.tipoProducto;
            if (entradaPase && m.rubro !== raiz && m.cantidad > 0) {
              if (octavoSoloCocido) continue;
              const id = m.rubro + '|' + corte;
              guardarNeto('coccion|' + id, pasoDe(m, { accion: 'coccion', id, rubro: m.rubro, corte,
                cantidad: m.tipoProducto === 'cocido' ? m.cantidad : -m.cantidad }));
              continue;
            }
            if (m.paseId || this.esPaseEntreTipos(motivo)) continue;
            if (m.rubro === raiz && /^(?:Sale|Viene) de /.test(motivo)) {
              const grupo = ['transformacion', raiz, m.tipoProducto, motivo, ''].join('|');
              guardarNeto('raiz|' + grupo, pasoDe(m, { accion: 'entrada', rubro: raiz, corte, texto, grupo,
                tipo: octavoSoloCocido ? 'cocido' : undefined }));
            } else if (this.claseOrigenIngreso(motivo) === 'ingreso') {
              const tipo = octavoSoloCocido ? 'cocido' : m.tipoProducto;
              guardarNeto(['directo', m.rubro, tipo, motivo].join('|'), pasoDe(m, { accion: 'directo', rubro: m.rubro, corte, tipo }));
            }

            let esTransferencia = false;
            for (const { origen, fila: destino, factor } of destinos) {
              const de = claveDe(origen);
              const a = claveDe(destino);
              const concepto = conceptoDe(motivo);
              const sale = m.rubro === de && concepto === this.norm(this.motivoHacia(destino.id));
              const llega = m.rubro === a && (concepto === this.norm(this.motivoDesde(origen.id))
                || concepto === this.norm(this.motivoHacia(destino.id)));
              const llegaPlatoOctavo = llega && this.esPlatoOctavo(destino);
              if ((!sale && !llega) || (m.tipoProducto !== 'crudo' && !(llega && (destino.id === 'sandwich' || llegaPlatoOctavo)))) continue;
              esTransferencia = true;
              const id = de + '>' + a;
              const grupo = sale && de === raiz ? ['transformacion', raiz, m.tipoProducto, motivo, ''].join('|') : '';
              guardarNeto([sale ? 'sale' : 'llega', id, corte].join('|'), pasoDe(m, { accion: sale ? 'sale' : 'llega', id, rubro: m.rubro, de, a, factor, corte, texto, grupo,
                tipo: llegaPlatoOctavo ? (destino.soloCocido ? 'cocido' : m.tipoProducto) : undefined,
                cantidad: sale ? -m.cantidad : m.cantidad }));
            }
            if (!esTransferencia && this.esSalidaIngreso(motivo, filas.get(m.rubro).nombre, m.nombre)) {
              guardarNeto(['salida', m.rubro, m.tipoProducto, motivo].join('|'), pasoDe(m, { accion: 'salida', rubro: m.rubro, corte,
                tipo: octavoSoloCocido ? 'cocido' : m.tipoProducto, cantidad: -m.cantidad }));
            }
          }
          const pendientes = Array.from(lotes.values()).flat();
          const parejas = new Set();
          const pareja = (sale, llega) => (!sale.corte || !llega.corte || sale.corte === llega.corte)
            && r3(sale.cantidad * sale.factor) === r3(llega.cantidad) && llega.fecha >= sale.fecha && llega.fecha - sale.fecha <= 30000;
          for (const { origen, fila } of destinos) {
            const id = claveDe(origen) + '>' + claveDe(fila);
            const llegadas = pendientes.filter((ev) => ev.id === id && ev.accion === 'llega');
            const salidas = pendientes.filter((ev) => ev.id === id && ev.accion === 'sale');
            for (const sale of salidas) {
              const candidatas = llegadas.filter((llega) => pareja(sale, llega));
              const llega = candidatas.length === 1 ? candidatas[0] : null;
              if (!llega || salidas.filter((s) => pareja(s, llega)).length !== 1) continue;
              parejas.add(sale);
              parejas.add(llega);
              acciones.push({ ...sale, accion: 'pase', tipoDestino: llega.tipo, corte: llega.corte || sale.corte, fecha: llega.fecha });
            }
          }
          for (const ev of pendientes) {
            if (parejas.has(ev)) continue;
            const accion = ev.accion === 'llega' ? 'directo' : (ev.accion === 'sale' ? 'salida' : ev.accion);
            acciones.push({ ...ev, accion });
          }
          // Solo se atribuye al origen una separación inequívoca. Los ingresos directos del sector quedan visibles.
          for (const linea of sectores) {
            if (!linea.salida || linea.cantidad >= 0 || sectores.some((otra) => otra.sector === linea.sector
              && otra.corte === linea.corte && otra.clase === 'ingreso')) continue;
            const separaciones = (this.movimientosPeriodo || []).filter((m) => m && m.rubro === raiz && m.clase === 'regulacion'
              && Number(m.cantidad) < 0 && String(m.motivo || '').startsWith('Separado · ')
              && this.sectorDeMotivo(m.motivo) === this.sectorDeMotivo(linea.sector) && corteDe(raiz, m.motivo) === linea.corte);
            const separacion = separaciones.length === 1 ? separaciones[0] : null;
            if (separacion && Number(separacion.cantidad) === linea.cantidad) {
              acciones.push({ accion: 'sector', rubro: raiz, corte: linea.corte, linea, cantidad: -linea.cantidad,
                texto: linea.texto, fecha: new Date(separacion.fecha).getTime(), orden: Infinity });
            }
          }
          acciones.sort((a, b) => a.fecha - b.fecha || a.orden - b.orden);

          const cubeta = (rubro, corte, tipo = 'crudo') => [rubro, corte, tipo].join('|');
          const guardar = (clave, lote) => {
            if (!entradas.has(clave)) entradas.set(clave, []);
            entradas.get(clave).push(lote);
          };
          const tomar = (clave, cantidad) => {
            const encontrados = [];
            for (const lote of entradas.get(clave) || []) {
              if (cantidad <= 0) break;
              if (!lote.cantidad) continue;
              const toma = Math.min(cantidad, lote.cantidad);
              const proporcion = toma / lote.cantidad;
              const pasos = lote.pasos.map((paso) => ({ ...paso, cantidad: r3(paso.cantidad * proporcion),
                cantidadVista: paso.cantidadVista == null ? null : r3(paso.cantidadVista * proporcion) }));
              encontrados.push({ cantidad: toma, pasos });
              lote.cantidad = r3(lote.cantidad - toma);
              lote.pasos.forEach((paso, i) => {
                paso.cantidad = r3(paso.cantidad - pasos[i].cantidad);
                if (paso.cantidadVista != null) paso.cantidadVista = r3(paso.cantidadVista - pasos[i].cantidadVista);
              });
              cantidad = r3(cantidad - toma);
            }
            if (cantidad > 0) encontrados.push({ cantidad, pasos: [] });
            return encontrados;
          };
          for (const ev of acciones) {
            const entrada = cubeta(ev.rubro, ev.corte, ev.tipo);
            if (ev.accion === 'entrada' || ev.accion === 'directo') {
              const pasos = ev.accion === 'entrada' ? [{ ...ev, entrada: true }] : [];
              guardar(entrada, { cantidad: ev.cantidad, pasos });
            } else if (ev.accion === 'salida') {
              tomar(entrada, ev.cantidad);
            } else if (ev.accion === 'pase') {
              const corteOrigen = ev.de === claveOctavo ? ev.corte : '';
              for (const { cantidad, pasos } of tomar(cubeta(ev.de, corteOrigen), ev.cantidad)) {
                const convertido = r3(cantidad * ev.factor);
                const unidad = ev.factor === 1 ? '' : (ev.a === claveOctavo ? 'octavos' : 'filetes');
                guardar(cubeta(ev.a, ev.corte, ev.tipoDestino), { cantidad: convertido, pasos: pasos.concat({ ...ev, cantidad, cantidadVista: convertido, unidad }) });
              }
            } else if (ev.accion === 'coccion') {
              const fila = filas.get(ev.rubro);
              const texto = fila.nombre + (ev.corte ? ' (' + ev.corte + ')' : '') + ' pasó de crudo a cocido';
              for (const { cantidad, pasos } of tomar(entrada, ev.cantidad)) {
                guardar(cubeta(ev.rubro, ev.corte, 'cocido'), { cantidad, pasos: pasos.concat({ ...ev, texto, cantidad }) });
              }
            } else if (ev.accion === 'sector') {
              for (const { cantidad, pasos } of tomar(entrada, ev.cantidad)) {
                const texto = this.textoTransformacionSectorOctavo(cantidad, ev.corte, ev.linea.sector);
                guardar(cubeta(ev.rubro, ev.corte, 'sector'), { cantidad, pasos: pasos.concat({ ...ev, cantidad, texto }) });
              }
            }
          }

          const finales = [];
          for (const { cantidad, pasos } of Array.from(entradas.values()).flat()) {
            if (!cantidad || pasos.length < 2 || !pasos.some((p) => p.grupo && grupos.has(p.grupo))) continue;
            for (const paso of pasos) {
              const original = grupos.get(paso.grupo);
              if (original) {
                original.cantidad = original.salida ? Math.min(0, r3(original.cantidad + paso.cantidad))
                  : Math.max(0, r3(original.cantidad - paso.cantidad));
              }
              const coccion = paso.accion === 'coccion' && cocciones.find((l) => l.texto === paso.texto);
              if (coccion) coccion.cantidad = Math.max(0, r3(coccion.cantidad - paso.cantidad));
              if (paso.accion === 'sector') {
                const linea = paso.linea;
                linea.cantidad = Math.min(0, r3(linea.cantidad + paso.cantidad));
                if (linea.cantidad) linea.texto = this.textoTransformacionSectorOctavo(-linea.cantidad, linea.corte, linea.sector);
              }
            }
            const fin = pasos[pasos.length - 1];
            finales.push({ clase: 'transformacion', coccion: fin.accion === 'coccion', cantidad, texto: fin.texto, fecha: fin.fecha,
              recorrido: pasos.map((p) => ({ texto: p.texto, cantidad: p.cantidadVista ?? p.cantidad, hora: this.horaVenta(p.fecha),
                entrada: !!p.entrada, unidad: p.unidad || '' })) });
          }
          return finales;
        },

        // Un pase de ida y su vuelta se anulan. Queda solo el neto, en la lupa y en el reporte.
        compactarPasesTipo(grupos) {
          const cubetas = new Map();
          for (const g of grupos.values()) {
            if (!g.paseLado) continue;
            const clave = g.rubro + '|' + (g.paseCorte || '');
            if (!cubetas.has(clave)) cubetas.set(clave, []);
            cubetas.get(clave).push(g);
          }
          const haciaCocido = (g) => (g.paseLado === 'de' && g.paseOrigen === 'crudo')
            || (g.paseLado === 'a' && g.paseOrigen === 'cocido');
          const recortar = (lineas, total) => {
            let resta = total;
            for (const linea of lineas) {
              if (resta <= 0) break;
              const tiene = Math.abs(linea.cantidad);
              const toma = Math.min(resta, tiene);
              const signo = linea.cantidad < 0 ? -1 : 1;
              linea.cantidad = this.redondear3(signo * (tiene - toma));
              if (linea.paseId && linea.paseCantidad && Math.abs(linea.cantidad) + 0.0001 < linea.paseCantidad) linea.paseId = '';
              resta = this.redondear3(resta - toma);
            }
          };
          for (const lineas of cubetas.values()) {
            const entradas = lineas.filter((g) => g.paseLado === 'de' && g.cantidad);
            for (const salida of lineas) {
              if (salida.paseLado !== 'a' || !salida.cantidad) continue;
              if (entradas.some((e) => haciaCocido(e) === haciaCocido(salida))) salida.cantidad = 0;
            }
            const vivas = lineas.filter((g) => g.cantidad);
            const aCocido = vivas.filter(haciaCocido);
            const aCrudo = vivas.filter((g) => !haciaCocido(g));
            const suma = (ls) => this.redondear3(ls.reduce((a, g) => a + Math.abs(g.cantidad), 0));
            const cancel = Math.min(suma(aCocido), suma(aCrudo));
            if (cancel > 0) {
              recortar(aCocido, cancel);
              recortar(aCrudo, cancel);
            }
          }
        },

        // El editor agrupa movimientos; la lupa del corte muestra los movimientos propios y la cocción de sus platos.
        origenIngresoDe(row, tipo, soloFila = false) {
          const soloTipo = tipo && row.tieneCocido && !row.soloCocido ? (tipo === 'cocido' ? 'cocido' : 'crudo') : '';
          const filaDe = {};
          const filas = soloFila ? [row] : this.filasDelGrupo(row);
          const destinosVisibles = new Set();
          filas.forEach((f) => {
            const clave = this.claveDeFila[f.id];
            if (!clave) return;
            filaDe[clave] = f;
            if (!soloTipo || this.tiposDe(f).includes(soloTipo)) {
              destinosVisibles.add(this.norm(f.nombre));
              if (f.id === 'tira_panceta') destinosVisibles.add('tiras');
              if (f.id === 'trozo_panceta') destinosVisibles.add('trozos');
            }
          });
          const grupos = new Map();
          (this.movimientosPeriodo || []).forEach((m) => {
            const fila = m && filaDe[m.rubro];
            if (!fila || m.clase !== 'ingreso' || m.paseRevertido || m.reviertePase || this.esIngresoDescargaSector(m.motivo)) return;
            const tp = m.tipoProducto === 'cocido' ? 'cocido' : 'crudo';
            const tiposFila = this.tiposDe(fila);
            const cubeta = tiposFila.indexOf(tp) !== -1 ? tp : tiposFila[0];
            if (soloTipo && cubeta !== soloTipo) return;
            const motivo = String(m.motivo || '');
            if (this.esMotivoApertura(motivo)) return;
            if (fila.soloCocido && (fila.id === 'sandwich' || this.semillaCocido[m.rubro]?.soloCocido)
              && (m.paseId || m.paseTipo || this.esPaseEntreTipos(motivo))) return;
            const salida = m.paseId ? tp !== m.paseDestino : this.esSalidaIngreso(motivo, fila.nombre, m.nombre);
            if (salida) {
              const concepto = motivo.split(' · ')[0];
              const destino = this.norm(concepto.replace(/^(?:Pasa|Devuelve) a /, ''));
              const cambiaTipo = m.paseId || this.esPaseEntreTipos(concepto) || concepto.startsWith('Cocido desde crudo ');
              if (destinosVisibles.has(destino) || (!soloTipo && cambiaTipo)) return;
            }
            const n = Number(m.cantidad) || 0;
            if (!n) return;
            // Los movimientos antiguos pueden llegar sin el identificador del pase emparejado.
            const tipoHistorico = /^[a-f\d]{24}$/i.test(String(m._id || ''))
              ? (/^Pasa (a|de) (crudo|cocido)\b/.exec(motivo)) : null;
            const paseHistorico = tipoHistorico && (tipoHistorico[1] === 'a' ? n < 0 : n > 0) && tipoHistorico[2] !== tp;
            const paseId = m.paseId || (paseHistorico ? String(m._id) : '');
            const clase = m.paseId ? 'transformacion' : this.claseOrigenIngreso(motivo);
            const key = clase + '|' + m.rubro + '|' + tp + '|' + motivo + '|' + paseId;
            const t = new Date(m.fecha).getTime();
            const pasaTipo = /^Pasa (a|de) (crudo|cocido)\b/.exec(motivo.split(' · ')[0]);
            let g = grupos.get(key);
            if (!g) {
              const texto = this.textoOrigenIngreso(motivo);
              g = { clase, salida, entrada: !salida && /^(?:Sale|Viene) de /.test(motivo),
                texto: fila.id === row.id ? texto : (fila.nombre + ': ' + texto),
                nota: this.notaMotivoIngreso(motivo), cantidad: 0, veces: 0, fecha: 0,
                rubro: m.rubro, paseId, paseDestino: m.paseDestino || (paseHistorico ? (salida ? tipoHistorico[2] : tp) : ''),
                paseCantidad: m.paseCantidad || (paseHistorico ? Math.abs(n) : 0),
                paseLado: pasaTipo ? pasaTipo[1] : '', paseOrigen: pasaTipo ? pasaTipo[2] : '',
                paseCorte: (/ · (pecho|pierna)$/i.exec(this.motivoSinNota(motivo))?.[1] || '').toLowerCase() };
              grupos.set(key, g);
            }
            g.cantidad = this.redondear3(g.cantidad + n);
            g.veces += 1;
            if (Number.isFinite(t) && t >= g.fecha) g.fecha = t;
          });
          this.compactarPasesTipo(grupos);
          const sectores = this.esFilaOctavo(row) && soloTipo !== 'cocido' ? this.lineasIngresoSectoresOctavo() : [];
          const cocciones = soloFila && (this.esFilaOctavo(row) || row.id === 'pechuga' || row.id === 'pierna') ? this.coccionesIngresoDe(row) : [];
          const suma = (clase) => this.redondear3(Array.from(grupos.values()).reduce((a, l) => a + (l.clase === clase && !l.salida ? l.cantidad : 0), 0));
          const ingresos = suma('ingreso');
          const transformado = suma('transformacion');
          const recorridos = soloFila && (row.id === 'pechuga' || this.esFilaOctavo(row))
            ? this.recorridoTransformacionesIngreso(row, grupos, cocciones, sectores) : [];
          const lineas = Array.from(grupos.values()).concat(sectores, cocciones, recorridos).filter((g) => g.cantidad).sort((a, b) => b.fecha - a.fecha).map(({ fecha, ...g }) => ({
            ...g, hora: fecha ? this.horaVenta(fecha) : ''
          }));
          const tirasPieza = this.tirasUsadasHoy();
          const piezasTira = this.piezasVisiblesTransformacion();
          if (row.id === 'tira_panceta' && (tirasPieza > 0 || piezasTira > 0)) {
            lineas.forEach((l) => {
              if (l.salida && l.clase === 'transformacion' && l.texto === 'Pasó a piezas de panceta') {
                l.texto = this.textoRelacionTiraPieza(Math.abs(l.cantidad), piezasTira);
              }
            });
          }
          if (row.id === 'trozo_panceta' && tirasPieza > 0) {
            lineas.forEach((l) => {
              if (!l.salida && l.clase === 'transformacion' && l.texto === 'Se transformó desde Tira de panceta') {
                l.texto = this.textoRelacionTiraPieza(tirasPieza, l.cantidad);
              }
            });
          }
          return {
            nombre: row.nombre,
            etiqueta: tipo ? this.etiquetaTipo(tipo === 'cocido' ? 'cocido' : 'crudo', row) : 'Total',
            unidad: row.unidad || 'unid',
            total: this.redondear3(ingresos + transformado),
            transformado,
            anotado: ingresos,
            lineas: lineas
          };
        },

        abrirOrigenIngreso(row, tipo) {
          if (!row) return;
          this.origenIngreso = { ...this.origenIngresoDe(row, tipo, true), id: row.id, tipo };
        },

        cantidadOrigenIngreso(linea) {
          const cantidad = this.formatNum(Math.abs(linea.cantidad));
          if (linea.clase === 'transformacion') return (linea.entrada ? '+' : '') + cantidad;
          return (linea.cantidad < 0 ? '−' : '+') + cantidad;
        },

        abrirRecorridoIngreso(linea) {
          const dialogo = this.$refs.dialogoRecorridoIngreso;
          if (!linea.recorrido?.length || dialogo.open) return;
          this.recorridoIngreso = linea.recorrido;
          this.$nextTick(() => { if (!dialogo.open) dialogo.showModal(); });
        },

        async revertirPaseIngreso(linea) {
          if (!linea.paseId || this.paseRevirtiendo) return;
          const fila = this.filaPorClave(linea.rubro);
          if (fila && this.productoBloqueado(fila.id)) {
            this.toastMessage = fila.nombre + ' está bloqueado.';
            return;
          }
          const reservado = fila ? this.reservaDe(fila.id, linea.paseDestino) : 0;
          if (reservado && this.calcSaldoTipo(fila, linea.paseDestino) - reservado + 0.0001 < linea.paseCantidad) {
            this.toastMessage = 'No hay stock libre suficiente para revertir la transformación.';
            return;
          }
          if (!window.confirm('¿Revertir esta transformación de ' + this.formatNum(linea.paseCantidad) + '?')) return;
          const modal = this.origenIngreso;
          this.paseRevirtiendo = linea.paseId;
          try {
            await (this._colaTransformar || Promise.resolve());
            await this.api('/inventario/pases/revertir', { method: 'POST', body: JSON.stringify({ id: linea.paseId }) });
            this.toastMessage = 'Se revirtió la transformación.';
          } catch (e) {
            this.toastMessage = e.message || 'No se pudo revertir la transformación.';
          } finally {
            this._cacheKardex = { tabla: null, transformar: null };
            await this.cargarKardex();
            if (modal && this.origenIngreso === modal) this.abrirOrigenIngreso(this.filaReal(modal.id), modal.tipo);
            this.paseRevirtiendo = '';
          }
        },

        esPanConPollo(nombre) {
          const n = this.norm(nombre);
          return n.includes('pan con pollo') || n === 'pan pollo' || (n.includes('sandwich') && n.includes('pollo'));
        },

        lineaEsDePecho(rubro, nombre) {
          const n = this.norm(nombre);
          if (rubro === 'sandwiches') return this.esPanConPollo(nombre) || n === 'sandwiches' || n === 'sandwich';
          if (rubro === 'menu-pecho' || rubro === 'menu' || rubro === 'pechuga-pollo') {
            return n.includes('arroz con pollo') || (n.includes('caldo') && n.includes('pollo')) || n.includes('pollo a la olla') || n.includes('pollo olla');
          }
          return false;
        },

        clavesVentaDe(row) {
          const clave = row && this.claveDeFila[row.id];
          if (row && row.id === 'pechuga') return ['pechuga-pollo', 'pollo-lena', 'menu-pecho', 'sandwiches'];
          if (row && row.id === 'filete') {
            return ['filete', 'filete-pollo', 'filete-junior', 'milanesa', 'milanesa-junior', 'chaufa-pollo', 'salt-pollo', 'chicharron-pollo', 'chi-pollo-bbq', 'chi-pollo-acevichada', 'chi-chico', 'fuente-chi'];
          }
          const extras = {
            pierna: ['pierna-pollo', 'pollada', 'pachamanca-pollo', 'pierna-lena', 'menu', 'menu-pierna'],
            arroz_blanco: ['arroz-blanco'],
            arroz_verde: ['arroz-verde', 'arroz-pato'],
            arroz_beata: ['arroz-beata'],
            arroz_rio_lindo: ['arroz-rio-lindo'],
            trozo_panceta: ['trozo-panceta', 'chancho-lena', 'chancho-lena-bbq', 'mix-lena'],
            chicharron_chancho: ['chicharron-chancho', 'fuente-chicharron-chancho', 'medio-chicharron-chancho', 'desayuno-criollo'],
            pieza_pescado: ['pieza-pescado', 'duo-marino', 'ceviche', 'ceviche-pescado', 'chicharron-pescado', 'jalea-pescado', 'pescado-frito'],
            pieza_pota: ['pieza-pota', 'ceviche-pota', 'chicharron-pota'],
            cuy: ['cuy', 'cuy-entero', 'medio-cuy'],
            pechuga_pato: ['pechuga-pato'],
            pierna_pato: ['pierna-pato'],
            octavo_pollo: ['octavo-pollo', 'arroz-pollo', 'pollo-olla', 'caldo-pollo']
          };
          const hijos = row ? this.platosOcultosDe(row.id).map((n) => this.claveDeFila[n.id]).filter(Boolean) : [];
          return [clave].concat(hijos, extras[row && row.id] || []).filter(Boolean);
        },

        filtroVentaFila(row) {
          const clave = this.claveDeFila[row.id];
          const propia = this.filaPachamancaIndependiente(row);
          return {
            id: row.id,
            nombre: row.nombre,
            venta: this.ventaColumna(row),
            clave: clave,
            claves: propia ? [clave] : this.clavesVentaDe(row),
            incluirCubierta: propia
          };
        },

        abrirVentaFila(row) {
          if (!row) return;
          this.abrirVenta(this.filtroVentaFila(row), this.datosVentasVista());
        },

        filtroVentaSectorOctavo(dest) {
          const row = this.filaReal('octavo_pollo');
          if (!dest || !row) return null;
          const clave = this.claveDeFila.octavo_pollo;
          return { nombre: dest.nombre, sector: dest.nombre, clave, claves: this.clavesVentaDe(row), venta: 0 };
        },

        abrirVentaSectorOctavo(dest) {
          const filtro = this.filtroVentaSectorOctavo(dest);
          if (filtro) this.abrirVenta(filtro, this.datosVentasVista());
        },

        filaDetalleCuadro(id) {
          return this.filaReal(id) || this.filaReal(this.filaIdDePlatoTransformar(id));
        },

        ventasPiezasPanceta() {
          const fila = this.filaReal('trozo_panceta');
          const platos = new Map();
          let total = 0;
          if (!fila) return { platos: [], total };
          const detalle = this.detalleVenta(this.filtroVentaFila(fila), { ventas: this.ventasPeriodo, movimientos: this.movimientosPeriodo });
          for (const linea of detalle.lineas) {
            if (linea.manual || !(linea.propia > 0)) continue;
            const clave = this.norm(linea.nombre);
            const plato = platos.get(clave) || { nombre: linea.nombre, platos: 0, cantidad: 0 };
            plato.platos += linea.platos;
            plato.cantidad += linea.propia;
            total += linea.propia;
            platos.set(clave, plato);
          }
          return { platos: Array.from(platos.values()).sort((a, b) => b.platos - a.platos || a.nombre.localeCompare(b.nombre, 'es')), total };
        },

        queryRango(r) {
          return 'ciclo=04&desde=' + encodeURIComponent(r.desde) + '&hasta=' + encodeURIComponent(r.hasta)
            + (r.turno ? '&turno=' + encodeURIComponent(r.turno) : '');
        },

        claseUsoVenta(uso) {
          const u = String(uso || '');
          if (u.indexOf('Cocido') === 0) return 'bg-amber-950 text-[#d4af37]';
          if (u.indexOf('Crudo') === 0 || u.indexOf('Macerado') === 0) return 'bg-emerald-950 text-emerald-300';
          return 'bg-[#1c1c2b] text-white';
        },

        textoUsoVenta(linea) {
          const uso = Number(linea && linea.cantidad) || 0;
          const factor = Number(linea && linea.factor) > 0 ? Number(linea.factor) : 1;
          const platos = Number(linea && linea.platos) > 0 ? Number(linea.platos) : (factor ? uso / factor : uso);
          const limpio = (n) => String(Math.round(n * 100) / 100);
          return limpio(platos) + ' × ' + limpio(factor) + ' = ' + limpio(uso);
        },

        horaVenta(iso) {
          if (!iso) return '—';
          const d = new Date(iso);
          if (Number.isNaN(d.getTime())) return '—';
          return d.toLocaleString('es-PE', { timeZone: 'America/Lima', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
        },

        verComandaVenta(linea) {
          if (!linea || !linea.comandaId) return;
          const q = new URLSearchParams({ id: String(linea.comandaId), embed: '1' });
          if (linea.nombre) q.set('plato', linea.nombre);
          this.comandaVerUrl = '/comandas.html?' + q.toString();
          this.modalComandaVer = true;
        },

        cerrarVerComanda() {
          this.modalComandaVer = false;
          this.comandaVerUrl = '';
        },

        motivoEscritoVenta(motivo) {
          let s = String(motivo || '').trim();
          if (s.indexOf('Venta manual') !== 0) return '';
          const sector = this.detalleDescargaSector(s);
          if (sector) return sector.nombre + (sector.nota ? ' · Motivo: ' + sector.nota : '');
          s = s.slice('Venta manual'.length);
          const placa = s.match(/^\s*·\s*.+?\s×\s*\d+\s*/);
          if (placa) s = s.slice(placa[0].length);
          // El corte ya sale en la etiqueta de la línea; aquí queda el sector o la nota.
          s = s.replace(/\s*·\s*(pecho|pierna)\s*(?=·|$)/i, '');
          return s.replace(/^\s*·\s*/, '').trim();
        },

        // Pierna o Pecho de una descarga de octavos. Solo el octavo y sus platos llevan esa marca.
        corteDeVentaManual(m) {
          const rubro = m && m.rubro;
          const esOctavo = rubro === 'octavo-pollo' || rubro === this.claveDeFila.octavo_pollo || this.esPlatoOctavo({ nombre: m && m.nombre });
          if (!esOctavo) return '';
          const motivo = String(m.motivo || '');
          const sector = this.detalleDescargaSector(motivo);
          const marca = sector ? sector.corte : motivo.split('·').slice(1)
            .map((p) => this.norm(p).trim())
            .find((p) => p === 'pierna' || p === 'pecho');
          if (marca === 'pierna') return 'Pierna';
          return marca === 'pecho' ? 'Pecho' : '';
        },

        loteVentaManual() {
          const a = Date.now().toString(36).slice(-10);
          const b = (Math.random().toString(36).slice(2) + '000000').slice(0, 6);
          return 'vm-' + a + '-' + b;
        },

        lineasDeVentaManual(movimientos, claves, f) {
          const todas = (movimientos || []).filter((m) => m && m.clase === 'egreso' && String(m.motivo || '').indexOf('Venta manual') === 0);
          const grupos = [];
          const porLote = new Map();
          const sueltos = [];
          todas.forEach((m) => {
            const lote = String(m.lote || '').trim();
            if (lote) {
              if (!porLote.has(lote)) porLote.set(lote, []);
              porLote.get(lote).push(m);
            } else sueltos.push(m);
          });
          porLote.forEach((lista, lote) => grupos.push({ lote, movs: lista }));
          sueltos.forEach((m) => grupos.push({ lote: '', movs: [m] }));
          const lineas = [];
          grupos.forEach((g) => {
            const visibles = g.movs.filter((m) => claves.has(m.rubro) && (!f?.sector || this.sectorDeMotivo(m.motivo) === f.sector));
            const cantidad = visibles.reduce((a, m) => a + (Number(m.cantidad) || 0), 0);
            if (!cantidad) return;
            const primero = visibles.slice().sort((a, b) => new Date(a.fecha) - new Date(b.fecha))[0];
            const usos = [];
            visibles.forEach((m) => {
              const tipo = m.tipoProducto === 'cocido' ? 'Cocido' : 'Crudo';
              const esPrincipal = m.rubro === (f && f.clave);
              const corte = this.corteDeVentaManual(m);
              const uso = (esPrincipal && !f.reporte
                ? ('Principal — ' + (f.nombre || m.nombre || m.rubro))
                : (tipo + ' — ' + (m.nombre || m.rubro))) + (corte ? ' · ' + corte : '');
              const n = Number(m.cantidad) || 0;
              const previo = usos.find((u) => u.uso === uso);
              if (previo) previo.cantidad = this.redondear3(previo.cantidad + n);
              else usos.push({ uso, cantidad: n });
            });
            const textoUso = usos.map((u) => u.uso).join(' · ');
            const escrito = g.movs.map((m) => this.motivoEscritoVenta(m.motivo)).find((t) => t) || '';
            const propia = visibles.reduce((a, m) => a + (m.rubro === (f && f.clave) ? (Number(m.cantidad) || 0) : 0), 0);
            lineas.push({
              propia,
              usos,
              nombre: primero.nombre || (f && f.nombre) || 'Descarga manual',
              cantidad,
              platos: cantidad,
              factor: 1,
              comanda: 'Descarga manual',
              comandaId: '',
              hora: primero.fecha,
              uso: textoUso,
              manual: true,
              motivo: escrito,
              nota: escrito,
              lote: g.lote || '',
              ids: g.movs.map((m) => String(m._id))
            });
          });
          return lineas;
        },

        async eliminarVentaManual(linea) {
          if (!linea || !linea.manual || this.ventaEliminando) return;
          const cual = linea.nota ? (linea.nombre + ' · ' + linea.nota) : linea.nombre;
          if (!window.confirm('¿Eliminar esta descarga manual de ' + cual + '? Se revertirá el movimiento.')) return;
          const filtro = this.ventaFiltro;
          const desdeReporte = this.ventaDesdeReporte;
          this.ventaEliminando = true;
          try {
            await (this._colaTransformar || Promise.resolve());
            const resultado = await this.api('/inventario/venta-manual/eliminar', {
              method: 'POST',
              body: JSON.stringify(linea.lote ? { lote: linea.lote } : { ids: linea.ids || [] })
            });
            this._cacheKardex = { tabla: null, transformar: null };
            this.toastMessage = resultado?.sectorRestaurado
              ? 'Descarga revertida. La cantidad volvió al cuadro de ' + resultado.sectorRestaurado + ' en Transformar.'
              : 'Descarga manual eliminada. El stock volvió.';
            this.sonarVenta('borrar');
            await this.cargarKardex();
            if (desdeReporte && this.reporteDiaAbierto) await this.cargarReporteDia();
            if (!filtro) return;
            const pack = desdeReporte
              ? { ventas: this.reporteDiaVista.ventas, movimientos: this.reporteDiaVista.movimientos }
              : this.datosVentasVista();
            this.abrirVenta(filtro, pack, desdeReporte);
          } catch (e) {
            this.toastMessage = e.message || 'No se pudo eliminar la descarga manual';
          } finally {
            this.ventaEliminando = false;
          }
        },

        detalleVenta(f, pack) {
          const claves = new Set((f && f.claves) || [f && f.clave]);
          const ventas = !f.sector && pack && pack.ventas ? pack.ventas : [];
          const movimientos = pack && pack.movimientos ? pack.movimientos : [];
          const esVistaPecho = !f.reporte && f.clave === 'pechuga-pollo';
          const map = new Map();
          const clavePlatoComanda = (p) => {
            const comanda = p && (p.comandaId || p.comanda);
            return comanda && p.nombre ? String(comanda) + '\u0000' + this.norm(p.nombre) : '';
          };
          const platosPropios = new Set();
          if (!f.reporte) ventas.forEach((v) => {
            if (!v || (v.rubro || v.plato) !== (f && f.clave)) return;
            if (v.sinSaldo && !(f && f.incluirCubierta)) return;
            (Array.isArray(v.detalle) ? v.detalle : []).forEach((p) => {
              const key = clavePlatoComanda(p);
              if (key && Number(p.cantidad) > 0) platosPropios.add(key);
            });
          });
          // Un plato de una comanda es una sola línea, aunque haya salido de cocido y crudo
          // o de dos productos. Debajo se ve de dónde salió cada parte.
          const sumar = (datos) => {
            const n = Number(datos.cantidad) || 0;
            if (!datos.nombre || !n) return;
            const etiqueta = datos.comanda || '—';
            const comandaId = datos.comandaId ? String(datos.comandaId) : '';
            const key = (comandaId || etiqueta) + '\u0000' + this.norm(datos.nombre);
            let l = map.get(key);
            if (!l) {
              l = { nombre: datos.nombre, cantidad: 0, platos: 0, factor: 1, comanda: etiqueta, comandaId, hora: datos.hora || null, uso: '', usos: [], propia: 0, porOrigen: {} };
              map.set(key, l);
            }
            l.cantidad += n;
            const origen = datos.origen || '';
            l.porOrigen[origen] = (l.porOrigen[origen] || 0) + (Number(datos.platos) > 0 ? Number(datos.platos) : n);
            let u = l.usos.find((x) => x.uso === datos.uso);
            if (!u) {
              u = { uso: datos.uso, cantidad: 0 };
              l.usos.push(u);
            }
            u.cantidad += n;
            if (datos.propia) l.propia += n;
          };
          const usoDe = (v) => {
            const rubro = v && (v.rubro || v.plato);
            const origen = v && v.origen;
            const plato = (v && v.nombre) || rubro || '';
            if (f.reporte) {
              const fila = this.filaPorClave(rubro);
              const tipo = this.esVentaStockGeneral(rubro) ? 'Stock general' : this.etiquetaTipo(v.tipoProducto, fila);
              return tipo + ' — ' + (fila ? fila.nombre : (origen === rubro ? plato : rubro));
            }
            const detalleJunior = Array.isArray(v && v.detalle) && v.detalle.some((d) => {
              const n = this.norm(d && d.nombre);
              return n.includes('filete') && n.includes('junior');
            });
            if ((this.norm(plato).includes('filete') && this.norm(plato).includes('junior')) || detalleJunior) {
              return 'Principal — Filete de pollo';
            }
            if (origen && rubro && origen !== rubro) {
              if (v.usoNombre && String(v.usoNombre).indexOf('Principal') === 0) return v.usoNombre;
              return 'Principal — ' + (v.usoNombre || rubro);
            }
            const tipo = this.etiquetaTipo(v && v.tipoProducto === 'cocido' ? 'cocido' : 'crudo', this.filaPorClave(rubro));
            if (this.esVentaStockGeneral(rubro)) return plato || tipo;
            return plato ? (tipo + ' — ' + plato) : tipo;
          };
          (ventas || []).forEach((v) => {
            const rubro = v && (v.rubro || v.plato);
            if (!rubro) return;
            if (f.reporte) {
              if (v.sinSaldo || !claves.has(v.origen || rubro)) return;
            } else {
              if (f.incluirCubierta && rubro !== f.clave) return;
              if (v.sinSaldo && !(f.incluirCubierta && rubro === f.clave)) return;
              if (!claves.has(rubro) && !claves.has(v.origen)) return;
            }
            const uso = usoDe(v);
            // El rubro de salida ya identifica el corte de leña, incluso si cambia el nombre en la carta.
            const descuentaPechoLena = esVistaPecho && rubro === 'pollo-lena';
            const partes = f.reporte ? this.partesVentaReporte(v) : (Array.isArray(v.detalle) && v.detalle.length
              ? v.detalle
              : [{ nombre: v.nombre || rubro, cantidad: v.cantidad, comanda: '', hora: v.fecha }]);
            partes.forEach((p) => {
              // El producto ya explica esta venta: el registro de su plato relacionado no es otra unidad.
              // Una reserva del mismo plato sí puede ser una parte adicional del consumo.
              if (!f.reporte && !descuentaPechoLena && rubro !== f.clave && v.origen !== f.clave && platosPropios.has(clavePlatoComanda(p))) return;
              if (esVistaPecho && !descuentaPechoLena && !this.lineaEsDePecho(rubro, p.nombre || v.nombre)) return;
              sumar({
                nombre: p.nombre,
                cantidad: p.cantidad,
                comanda: p.comanda,
                comandaId: p.comandaId,
                hora: p.hora || v.fecha,
                platos: p.platos,
                uso,
                origen: v.origen || rubro,
                propia: rubro === (f && f.clave)
              });
            });
          });
          (movimientos || []).forEach((m) => {
            if (f.sector || !claves.has(m.rubro) || m.clase !== 'egreso') return;
            const motivo = String(m.motivo || '');
            if (motivo.indexOf('Venta') !== 0 || motivo.indexOf('Venta manual') === 0) return;
            const tipo = m.tipoProducto === 'cocido' ? 'Cocido' : 'Crudo';
            const esPrincipal = m.rubro === (f && f.clave);
            sumar({
              nombre: m.nombre || f.nombre || motivo,
              cantidad: m.cantidad,
              comanda: motivo,
              hora: m.fecha,
              platos: m.cantidad,
              uso: esPrincipal && !f.reporte ? ('Principal — ' + (f.nombre || m.nombre || m.rubro)) : (tipo + ' — ' + (m.nombre || m.rubro)),
              origen: m.rubro,
              propia: esPrincipal
            });
          });
          const deComandas = Array.from(map.values()).map((l) => {
            // Cocido y crudo de un mismo producto suman platos. Dos productos del mismo plato no.
            l.platos = this.redondear3(Object.keys(l.porOrigen).reduce((a, k) => Math.max(a, l.porOrigen[k]), 0));
            delete l.porOrigen;
            l.cantidad = this.redondear3(l.cantidad);
            l.propia = this.redondear3(l.propia);
            l.factor = l.platos > 0 ? this.redondear3(l.cantidad / l.platos) : 1;
            l.usos.sort((a, b) => b.cantidad - a.cantidad);
            l.usos.forEach((u) => { u.cantidad = this.redondear3(u.cantidad); });
            l.uso = l.usos.length ? l.usos[0].uso : '';
            return l;
          });
          const lineas = deComandas.concat(this.lineasDeVentaManual(movimientos, claves, f)).sort((a, b) => {
            const c = String(a.comanda).localeCompare(String(b.comanda), 'es');
            return c || String(a.nombre).localeCompare(String(b.nombre), 'es');
          });
          const totalLineas = this.redondear3(lineas.reduce((a, l) => a + (Number(l.cantidad) || 0), 0));
          const propia = this.redondear3(lineas.reduce((a, l) => a + (Number(l.propia) || 0), 0));
          let nota = '';
          if (!f.reporte && !f.sector && f.clave && Math.abs(totalLineas - propia) > 0.0005) {
            nota = propia > 0
              ? ('De esta fila se restaron ' + this.formatNum(propia) + '. Los otros ' + this.formatNum(this.redondear3(totalLineas - propia)) + ' salieron de sus platos o de la pieza principal.')
              : 'Estas ventas no restan el stock de esta fila: salieron de sus platos o de la pieza principal.';
          }
          return {
            nombre: f.nombre,
            total: f.reporte || pack?.omitirTotalFila ? totalLineas : (totalLineas || f.venta),
            propia,
            nota,
            lineas: lineas,
            esOctavo: !f.sector && (f.id === 'octavo_pollo' || f.clave === 'octavo-pollo' || this.esPlatoOctavo({ id: f.id, nombre: f.nombre, filaId: f.id }))
          };
        },

        abrirVenta(f, pack, desdeReporte) {
          this.ventaFiltro = f || null;
          this.ventaDesdeReporte = desdeReporte === true || !!(pack && pack === this.reporteDiaVista);
          const yaAbierta = this.ventaAbierta && !this.ventaCerrando;
          clearTimeout(this._ventaCierreTimer);
          this.ventaInfo = this.detalleVenta(f, pack);
          this.ventaCerrando = false;
          this.ventaAbierta = true;
          if (!yaAbierta) {
            this.ventaFiltroUso = 'todos';
            this.ventaBusqueda = '';
            this.sonarVenta('abrir');
          }
          this.animarContadorVenta(this.ventaInfo.total, yaAbierta ? this.ventaContador : 0);
        },

        cerrarVenta() {
          if (this.modalComandaVer) {
            this.cerrarVerComanda();
            return;
          }
          if (!this.ventaAbierta || this.ventaCerrando) return;
          this.ventaCerrando = true;
          this.sonarVenta('cerrar');
          const reducido = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          clearTimeout(this._ventaCierreTimer);
          this._ventaCierreTimer = setTimeout(() => {
            this.ventaAbierta = false;
            this.ventaCerrando = false;
          }, reducido ? 0 : 170);
        },

        filtrarVenta(id) {
          if (this.ventaFiltroUso === id) return;
          this.ventaFiltroUso = id;
          this.sonarVenta('filtro');
        },

        categoriaDeUso(uso) {
          const u = String(uso || '');
          if (u.indexOf('Principal') === 0) return 'reserva';
          if (u.indexOf('Cocido') === 0) return 'cocido';
          return 'crudo';
        },

        categoriaUsoVenta(l) {
          if (!l) return 'crudo';
          return l.manual ? 'manual' : this.categoriaDeUso(l.uso);
        },

        usosDeLinea(l) {
          return l && l.usos && l.usos.length ? l.usos : [{ uso: l && l.uso, cantidad: l && l.cantidad }];
        },

        colorUsoVenta(l) {
          const id = this.categoriaUsoVenta(l);
          const u = this.usosVenta.find((x) => x.id === id);
          return u ? u.color : '#34d399';
        },

        // Se pide varias veces por pintado (tarjetas, barra, chips): se guarda mientras no cambie ventaInfo.
        resumenVenta() {
          const info = this.ventaInfo;
          if (this._resumenVenta && this._resumenVenta.info === info) return this._resumenVenta.res;
          const lineas = (info && info.lineas) || [];
          const porUso = { cocido: 0, crudo: 0, reserva: 0, manual: 0 };
          const cuenta = { cocido: 0, crudo: 0, reserva: 0, manual: 0 };
          const comandas = new Set();
          const platos = new Set();
          let ultima = null;
          let total = 0;
          lineas.forEach((l) => {
            const n = Number(l.cantidad) || 0;
            this.usosDeLinea(l).forEach((u) => {
              const cat = l.manual ? 'manual' : this.categoriaDeUso(u.uso);
              porUso[cat] += Number(u.cantidad) || 0;
              cuenta[cat] += 1;
            });
            total += n;
            if (l.comandaId) comandas.add(String(l.comandaId));
            else if (!l.manual && l.comanda && l.comanda !== '—') comandas.add(String(l.comanda));
            if (l.nombre) platos.add(this.norm(l.nombre));
            const t = l.hora ? new Date(l.hora).getTime() : NaN;
            if (!Number.isNaN(t) && (ultima === null || t > new Date(ultima).getTime())) ultima = l.hora;
          });
          const res = { total, porUso, cuenta, comandas: comandas.size, platos: platos.size, ultima };
          this._resumenVenta = { info, res };
          return res;
        },

        textoRepartoVenta() {
          const r = this.resumenVenta();
          return this.usosVenta.filter((u) => r.porUso[u.id] > 0).map((u) => u.nombre + ' ' + this.formatNum(r.porUso[u.id])).join(', ');
        },

        // Solo el texto del modal. El nombre guardado de la comanda no cambia.
        nombreVisibleVenta(nombre) {
          return String(nombre || '')
            .replace(/panceta de chancho a la leña/ig, 'Mix de chancho a la leña')
            .replace(/panceta de chancho leña/ig, 'Mix de chancho a la leña')
            .replace(/panceta de chancho lena/ig, 'Mix de chancho a la leña');
        },

        // Lista visible: filtro por uso + búsqueda, lo más reciente arriba.
        lineasVentaVista() {
          const info = this.ventaInfo;
          const filtro = this.ventaFiltroUso;
          const q = this.norm(this.ventaBusqueda || '').trim();
          const c = this._vistaVenta;
          if (c && c.info === info && c.filtro === filtro && c.q === q) return c.list;
          const list = ((info && info.lineas) || [])
            .filter((l) => filtro === 'todos' || this.usosDeLinea(l).some((u) => (l.manual ? 'manual' : this.categoriaDeUso(u.uso)) === filtro))
            .filter((l) => !q || this.norm((l.nombre || '') + ' ' + this.nombreVisibleVenta(l.nombre) + ' ' + (l.comanda || '') + ' ' + (l.motivo || '') + ' ' + (l.uso || '')).includes(q))
            .slice()
            .sort((a, b) => {
              const ta = a.hora ? new Date(a.hora).getTime() : 0;
              const tb = b.hora ? new Date(b.hora).getTime() : 0;
              return (tb || 0) - (ta || 0);
            });
          this._vistaVenta = { info, filtro, q, list };
          return list;
        },

        // Cuenta de 0 al total en ~0,5 s. Sin animación si el sistema pide menos movimiento.
        animarContadorVenta(destino, desde) {
          const fin = Number(destino) || 0;
          const inicio = Number(desde) || 0;
          if (this._ventaRaf) cancelAnimationFrame(this._ventaRaf);
          const reducido = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          if (reducido || typeof requestAnimationFrame !== 'function' || inicio === fin) {
            this.ventaContador = fin;
            return;
          }
          const dur = 520;
          const t0 = performance.now();
          const paso = (t) => {
            const p = Math.min(1, (t - t0) / dur);
            const e = 1 - Math.pow(1 - p, 3);
            this.ventaContador = p >= 1 ? fin : Math.round((inicio + (fin - inicio) * e) * 100) / 100;
            if (p < 1) this._ventaRaf = requestAnimationFrame(paso);
          };
          this._ventaRaf = requestAnimationFrame(paso);
        },

        // Sonidos cortos con Web Audio (sin archivos). Respetan el interruptor de sonido de Configuración.
        sonarVenta(tipo) {
          if (!this.soundEnabled) return;
          try {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (!Ctx) return;
            if (!this._audioCtx) this._audioCtx = new Ctx();
            const ctx = this._audioCtx;
            if (ctx.state === 'suspended') ctx.resume();
            const notas = {
              abrir: [{ f: 523.25, t: 0, d: 0.12 }, { f: 659.25, t: 0.07, d: 0.12 }, { f: 783.99, t: 0.14, d: 0.2 }],
              cerrar: [{ f: 587.33, t: 0, d: 0.08 }, { f: 440, t: 0.06, d: 0.12 }],
              filtro: [{ f: 880, t: 0, d: 0.05 }],
              tecla: [{ f: 680, t: 0, d: 0.045 }],
              tomarFila: [{ f: 440, t: 0, d: 0.055 }],
              colocarFila: [{ f: 587.33, t: 0, d: 0.07 }, { f: 783.99, t: 0.045, d: 0.10 }],
              borrar: [{ f: 392, t: 0, d: 0.1 }, { f: 293.66, t: 0.08, d: 0.16 }]
            }[tipo] || [{ f: 660, t: 0, d: 0.08 }];
            const vol = ['filtro', 'tecla', 'tomarFila', 'colocarFila'].includes(tipo) ? 0.035 : 0.06;
            const ahora = ctx.currentTime;
            notas.forEach((n) => {
              const osc = ctx.createOscillator();
              const gain = ctx.createGain();
              osc.type = tipo === 'borrar' ? 'triangle' : 'sine';
              osc.frequency.setValueAtTime(n.f, ahora + n.t);
              gain.gain.setValueAtTime(0.0001, ahora + n.t);
              gain.gain.exponentialRampToValueAtTime(vol, ahora + n.t + 0.015);
              gain.gain.exponentialRampToValueAtTime(0.0001, ahora + n.t + n.d);
              osc.connect(gain);
              gain.connect(ctx.destination);
              osc.start(ahora + n.t);
              osc.stop(ahora + n.t + n.d + 0.02);
            });
          } catch (e) {}
        },

        precargarKardex() {
          const vista = this.vistaKardex();
          const r = vista === 'transformar' ? this.rangoPeriodoTransformar() : this.rangoPeriodo();
          const q = this.queryRango(r);
          const k = this.api('/inventario/kardex?carta=1&' + q);
          const m = this.api('/inventario/movimientos?' + q);
          k.catch(() => {});
          m.catch(() => {});
          this._precargaKardexPedidaEn = Date.now();
          this._precargaKardexUsada = false;
          this._precargaKardex = { q: q, k: k, m: m };
        },

        // Una sola recarga a la vez. Si piden otra mientras corre, se hace una más al terminar (no N en paralelo).
        cargarKardex() {
          if (this._kardexEnCurso) {
            this._kardexOtraVez = true;
            return this._kardexEnCurso;
          }
          this._kardexEnCurso = (async () => {
            try {
              do {
                this._kardexOtraVez = false;
                await this.cargarKardexUnaVez();
              } while (this._kardexOtraVez);
            } finally {
              this._kardexEnCurso = null;
            }
          })();
          return this._kardexEnCurso;
        },

        pintarCacheKardex(slot) {
          if (!slot) return;
          this.ventasPeriodo = slot.ventas || [];
          this.cocidoOpciones = slot.cocido || [];
          this.movimientosPeriodo = slot.movimientos || [];
          this._movimientosRangoKardex = slot.q;
          this.movimientosTurno = slot.turno || [];
          this.movimientosOctavoDia = slot.octavo;
          this.aplicarOpcionesCocido(this.cocidoOpciones);
          this.aplicarKardex(slot.filas || [], this.movimientosPeriodo, this.ventasPeriodo);
        },

        async cargarKardexUnaVez() {
          try {
            const vista = this.vistaKardex();
            const r = vista === 'transformar' ? this.rangoPeriodoTransformar() : this.rangoPeriodo();
            const q = this.queryRango(r);
            const pre = this._precargaKardex;
            this._precargaKardex = null;
            this._precargaKardexUsada = !!(pre && pre.q === q);
            const kPromise = pre && pre.q === q
              ? pre.k.catch(() => this.api('/inventario/kardex?carta=1&' + q))
              : this.api('/inventario/kardex?carta=1&' + q);
            const movPromise = pre && pre.q === q
              ? pre.m.catch(() => this.api('/inventario/movimientos?' + q))
              : this.api('/inventario/movimientos?' + q);
            movPromise.catch(() => {});
            const k = await kPromise;
            const sigue = () => this.vistaKardex() === vista && q === this.queryRango(vista === 'transformar' ? this.rangoPeriodoTransformar() : this.rangoPeriodo());
            // Respuesta vieja: cambió el período o la sección. Pintarla haría saltar los números.
            if (!sigue()) { this._kardexOtraVez = true; return; }
            if ((this._escriturasPendientes || 0) > 0) { this.programarRecargaKardex(); return; }
            this.ventasPeriodo = k.ventas || [];
            this.cocidoOpciones = k.cocidoOpciones || [];
            this.aplicarOpcionesCocido(this.cocidoOpciones);
            this.registrarDescuadresOmitidos(q, k.descuadresOmitidos || []);
            this.aplicarKardex(k.filas || [], this.movimientosPeriodo, this.ventasPeriodo);
            const movs = await movPromise;
            if (!sigue()) { this._kardexOtraVez = true; return; }
            if ((this._escriturasPendientes || 0) > 0) { this.programarRecargaKardex(); return; }
            this.movimientosPeriodo = movs.movimientos || [];
            this._movimientosRangoKardex = q;
            this.movimientosOctavoDia = null;
            await this.cargarMovimientosTurno(r);
            await this.cargarMovimientosOctavoDia(r);
            if (!sigue()) { this._kardexOtraVez = true; return; }
            if (this.activeTab === 'grafico') this.cargarDatosGrafico();
            this._cacheKardex[vista] = {
              q: q,
              filas: k.filas || [],
              movimientos: this.movimientosPeriodo,
              ventas: this.ventasPeriodo,
              cocido: this.cocidoOpciones,
              turno: this.movimientosTurno,
              octavo: this.movimientosOctavoDia
            };
            this._kardexVista = vista;
            this.refrescarReporteDiaSiAbierto();
          } catch (e) {
            this.cargandoDatosTabla = false;
            this.toastMessage = e.message;
          }
        },

        asegurarFilasVendidas(ventas) {
          const vistos = new Set();
          (ventas || []).forEach((v) => {
            const rubro = v && (v.rubro || v.plato);
            if (!rubro || v.sinSaldo || vistos.has(rubro) || this.filaPorClave(rubro)) return;
            vistos.add(rubro);
            const grupo = rubro.indexOf('gaseosa-') === 0 ? 'gaseosas' : (rubro.indexOf('licor-') === 0 ? 'licores' : (rubro.indexOf('agua-') === 0 ? 'bebidas' : ''));
            if (!grupo) return;
            const detalle = Array.isArray(v.detalle) ? v.detalle.find((d) => d && d.nombre) : null;
            this.claveDeFila[rubro] = rubro;
            this.rows.push({
              id: rubro,
              grupo: grupo,
              // v.nombre es el producto. El detalle es el plato vendido, que puede ser otro.
              nombre: (v.nombre && v.nombre !== rubro ? v.nombre : '') || (detalle && detalle.nombre) || rubro,
              detalle: grupo === 'gaseosas' ? 'Gaseosa' : (grupo === 'bebidas' ? 'Agua' : 'Licor'),
              unidad: 'unid',
              saldoAnterior: 0,
              ingreso: 0,
              correccion: 0,
              venta: 0,
              cubierta: 0,
              ritmoVentaDiario: 0,
              transformacion: 0,
              destinoTrans: '',
              inventario: null,
              crudo: 0,
              cocido: 0,
              tieneCocido: false,
              reservaClave: ''
            });
          });
        },

        // Cuentas del kardex por rubro y tipo, sin tocar la hoja. aplicarKardex las pinta en las filas;
        // la auditoría las usa con su propio período. Una sola matemática para las dos.
        // Una venta de comanda tal como la cuenta la hoja: filete de la carta = 1 filete crudo,
        // filete junior = 0,5; milanesa junior y T643 no entran. null = no entra al kardex.
        ventaKardexNormalizada(v) {
          let rubro = v && (v.rubro || v.plato);
          if (!rubro || this.esRubroRetirado(rubro) || rubro === 'milanesa-junior' || rubro === 'milanesa_junior' || (v && v.codigo === 'T643')) return null;
          let n = Number(v && v.cantidad) || 0;
          let tipo = v && v.tipoProducto === 'crudo' ? 'crudo' : 'cocido';
          if (rubro === 'filete-pollo' || rubro === 'filete_pollo') {
            rubro = 'filete';
            tipo = 'crudo';
            if (v.platos != null && !(Number(v.factor) > 0)) n = Number(v.platos) * 1;
          } else if (rubro === 'arroz-blanco' || rubro === 'arroz-verde' || rubro === 'sandwiches') {
            tipo = 'cocido';
          } else if (rubro === 'filete-junior' || rubro === 'filete_junior') {
            rubro = 'filete';
            tipo = 'crudo';
            if (v.platos != null) {
              n = Number(v.platos) * 0.5;
            } else if (Number(v.factor) !== 0.5) {
              n = n * 0.5;
            }
          }
          const textoJunior = this.norm([v && v.nombre].concat((v && v.detalle) || []).map((d) => (d && d.nombre) || d).join(' '));
          if (textoJunior.includes('milanesa') && textoJunior.includes('junior') && (rubro === 'filete' || rubro === 'milanesa')) {
            const platos = v.platos != null ? Number(v.platos) : ((v.detalle && v.detalle[0] && Number(v.detalle[0].platos)) || 0);
            if (platos > 0 && n + 0.001 >= platos) n = this.redondear3(platos * 0.5);
            rubro = 'filete';
            tipo = 'crudo';
          }
          if (n <= 0) return null;
          return { rubro, tipo, n, sinSaldo: !!v.sinSaldo };
        },

        resumenKardex(filas) {
          const porClave = {};
          (filas || []).forEach((f) => {
            const clave = f.rubro || f.plato;
            if (!clave) return;
            if (!porClave[clave]) porClave[clave] = [];
            porClave[clave].push(f);
          });
          return { porClave };
        },

        // Columnas de una fila para un resumen del kardex (mismos nombres de campo que la fila).
        // null = el kardex no trae nada de esa clave y la fila se deja como está.
        valoresKardexFila(rk, clave, row) {
          const partes = rk.porClave[clave] || [];
          if (!partes.length) return null;
          const crudo = partes.find((p) => p.tipoProducto === 'crudo') || {};
          const cocido = partes.find((p) => p.tipoProducto === 'cocido') || {};
          const v = {};
          const carga = (p, tipo) => {
            const poner = (base, valor) => { v[this.campoTipo(base, tipo)] = valor; };
            poner('saldoAnterior', Number(p.saldoInicial) || 0);
            v[tipo === 'cocido' ? 'deudaPlatosCocido' : 'deudaPlatos'] = Array.isArray(p.deudaPlatos) ? p.deudaPlatos : [];
            poner('cierreAnterior', Number(p.cierreAnterior) || 0);
            poner('ajusteApertura', Number(p.ajusteApertura) || 0);
            poner('ajusteEmergencia', Number(p.ajusteEmergencia) || 0);
            poner('ingreso', Number(p.ingresoBruto) || 0);
            poner('correccion', (Number(p.regulacion) || 0) + (Number(p.ajuste) || 0));
            poner('venta', (Number(p.egreso) || 0) + (Number(p.venta) || 0));
            poner('cubierta', Number(p.cubierta) || 0);
            poner('transformacion', Number(p.transformacion) || 0);
            poner('inventario', p.tieneConteo ? (Number(p.conteo) || 0) : null);
            poner('difConteo', p.tieneConteo ? (Number(p.difConteo) || 0) : null);
            v[this.campoTipo('saldoReal', tipo)] = p.tieneSaldoReal ? (Number(p.saldoReal) || 0) : null;
          };
          carga(crudo, 'crudo');
          carga(cocido, 'cocido');
          const bases = ['saldoAnterior', 'cierreAnterior', 'ajusteApertura', 'ajusteEmergencia', 'ingreso', 'correccion', 'venta', 'transformacion', 'cubierta'];
          const mover = (de, a) => {
            bases.forEach((b) => {
              v[b + a] = (Number(v[b + a]) || 0) + (Number(v[b + de]) || 0);
              v[b + de] = 0;
            });
            ['inventario', 'difConteo'].forEach((b) => {
              if (v[b + de] !== null && v[b + de] !== undefined) v[b + a] = (Number(v[b + a]) || 0) + Number(v[b + de]);
              v[b + de] = null;
            });
          };
          const unirPlatos = (a, b) => {
            const acc = [];
            (a || []).concat(b || []).forEach((p) => {
              const nombre = String(p && p.nombre || '').trim();
              if (!nombre) return;
              const comanda = String(p.comanda || '').trim();
              const comandaId = String(p.comandaId || '').trim();
              const fecha = p.fecha || p.hora || null;
              // Misma comanda + mismo plato se suman. Distintas comandas se listan aparte.
              const clave = (comandaId || comanda || 'sin') + '|' + nombre;
              const ya = acc.find((x) => x.clave === clave);
              if (ya) {
                ya.cantidad = this.redondear3(ya.cantidad + (Number(p.cantidad) || 0));
                if (!ya.fecha && fecha) ya.fecha = fecha;
                return;
              }
              acc.push({
                clave,
                nombre,
                cantidad: Number(p.cantidad) || 0,
                comanda,
                comandaId,
                fecha
              });
            });
            return acc;
          };
          if (!row.tieneCocido) {
            mover('Cocido', '');
            if (v.saldoReal == null && v.saldoRealCocido != null) v.saldoReal = v.saldoRealCocido;
            v.saldoRealCocido = null;
            v.deudaPlatos = unirPlatos(v.deudaPlatos, v.deudaPlatosCocido);
            v.deudaPlatosCocido = [];
          }
          v.crudo = Number(crudo.queda) || 0;
          v.cocido = Number(cocido.queda) || 0;
          v.cortesOctavo = crudo.cortes || null;
          v.pendientesSectoresOctavo = crudo.pendientesSectores || null;
          v.octavoTransformado = crudo.octavoTransformado || cocido.octavoTransformado ? {
            crudo: { ...(crudo.octavoTransformado || {}) },
            cocido: { ...(cocido.octavoTransformado || {}) }
          } : null;
          v.repartoPlatoOctavo = Number.isFinite(crudo.pechoOctavo) || Number.isFinite(cocido.pechoOctavo) ? {
            crudo: { pecho: Number(crudo.pechoOctavo) || 0, saldo: Number(crudo.sinTope) || 0 },
            cocido: { pecho: Number(cocido.pechoOctavo) || 0, saldo: Number(cocido.sinTope) || 0 }
          } : null;
          if (row.soloCocido) {
            mover('', 'Cocido');
            if (v.saldoRealCocido == null && v.saldoReal != null) v.saldoRealCocido = v.saldoReal;
            v.saldoReal = null;
            v.deudaPlatosCocido = unirPlatos(v.deudaPlatos, v.deudaPlatosCocido);
            v.deudaPlatos = [];
            v.cocido = v.crudo + v.cocido;
            v.crudo = 0;
            if (v.octavoTransformado) {
              for (const corte of ['pecho', 'pierna']) {
                const orig = v.octavoTransformado;
                orig.cocido[corte] = this.redondear3((orig.crudo[corte] || 0) + (orig.cocido[corte] || 0));
              }
              v.octavoTransformado.crudo = {};
            }
            if (v.repartoPlatoOctavo) {
              const cortes = v.repartoPlatoOctavo;
              cortes.cocido.pecho = this.redondear3(cortes.crudo.pecho + cortes.cocido.pecho);
              cortes.cocido.saldo = this.redondear3(cortes.crudo.saldo + cortes.cocido.saldo);
              cortes.crudo = { pecho: 0, saldo: 0 };
            }
          }
          return v;
        },

        aplicarKardex(filas, movimientos, ventas) {
          this.asegurarFilasVendidas(ventas);
          const rk = this.resumenKardex(filas);
          const porClave = rk.porClave;
          const enCero = { porClave: { vacia: [{ tipoProducto: 'crudo' }, { tipoProducto: 'cocido' }] } };
          this.rows.forEach((row) => {
            // Sin datos en este período la fila va en 0. Antes se quedaba con los números del período anterior.
            const vals = this.valoresKardexFila(rk, this.claveDeFila[row.id], row) || this.valoresKardexFila(enCero, 'vacia', row);
            Object.assign(row, vals);
          });
          this.syncIngresoDirecto();
          this.tocarHoja();
          this.cargandoDatosTabla = false;
          this.eventos.forEach((ev) => {
            const partes = porClave[ev.clave] || [];
            if (!partes.length) return;
            ev.disponible = partes.reduce((a, p) => a + (Number(p.queda) || 0), 0);
          });
        },

        cuerpoMovimiento(rubro, tipo, cantidad, motivo, clase, nombre, fecha, lote, paseTipo, edicion) {
          const n = Number(cantidad) || 0;
          const claseFinal = clase || 'ingreso';
          if (!n && claseFinal !== 'inventario') return null;
          const body = {
            rubro,
            tipoProducto: tipo || 'crudo',
            clase: claseFinal,
            cantidad: claseFinal === 'egreso' && !(n < 0 && String(motivo || '').indexOf('Venta manual') === 0) ? Math.abs(n) : n,
            motivo
          };
          if (edicion && (edicion.modo === 'apertura' || edicion.modo === 'stock')) {
            body.modoEdicion = edicion.modo;
            body.origenEdicion = edicion.origen === 'tabla' ? 'tabla' : 'transformar';
          }
          // Sin fecha, el servidor pone la hora real. Con las 12:00 fijas, un cocido cargado a las 9:00
          // quedaba después de una venta de las 10:00 y la venta restaba crudo.
          if (fecha) body.fecha = fecha;
          if (nombre) body.nombre = nombre;
          if (lote) body.lote = lote;
          if (paseTipo) body.paseTipo = true;
          return body;
        },

        nuevoLoteTransformar() {
          const azar = (Math.random().toString(36).slice(2) + '00000000').slice(0, 8);
          return 'lt-' + (Date.now().toString(36) + azar).slice(0, 32);
        },

        marcarEscriturasInventario() {
          window.__lgInventarioEscriturasPendientes = this._escriturasPendientes || 0;
        },

        leerLotesPendientes() {
          try {
            const raw = sessionStorage.getItem('lg-inv-lotes-pendientes');
            const lista = raw ? JSON.parse(raw) : [];
            return Array.isArray(lista) ? lista : [];
          } catch (_) {
            return [];
          }
        },

        guardarLotesPendientes(lista) {
          try {
            sessionStorage.setItem('lg-inv-lotes-pendientes', JSON.stringify(lista || []));
          } catch (_) { /* El lote igual se intenta guardar. */ }
        },

        recordarLotePendiente(lote) {
          if (!lote || !lote.loteId) return;
          const lista = this.leerLotesPendientes().filter((item) => item && item.loteId !== lote.loteId);
          lista.push(lote);
          this.guardarLotesPendientes(lista);
        },

        olvidarLotePendiente(loteId) {
          this.guardarLotesPendientes(this.leerLotesPendientes().filter((item) => item && item.loteId !== loteId));
        },

        vigilarEscriturasInventario() {
          if (this._vigilaEscrituras) return;
          this._vigilaEscrituras = true;
          this.marcarEscriturasInventario();
          const vaciar = () => { this.enviarLotesPendientes(true); };
          window.addEventListener('pagehide', vaciar);
          window.addEventListener('beforeunload', vaciar);
        },

        async enviarLotesPendientes(keepalive) {
          const pendientes = this.leerLotesPendientes();
          for (const lote of pendientes) {
            if (!lote || !lote.loteId || !Array.isArray(lote.movimientos) || !lote.movimientos.length) continue;
            try {
              await this.api('/inventario/movimientos/lote', {
                method: 'POST',
                keepalive: !!keepalive,
                body: JSON.stringify({ loteId: lote.loteId, movimientos: lote.movimientos })
              });
              this.olvidarLotePendiente(lote.loteId);
            } catch (_) {
              if (!keepalive) throw _;
            }
          }
        },

        async guardarLoteMovimientos(movimientos, opts) {
          const lista = (movimientos || []).filter(Boolean);
          if (!lista.length) return;
          const loteId = (opts && opts.loteId) || this.nuevoLoteTransformar();
          this.recordarLotePendiente({ loteId, movimientos: lista });
          this._escriturasPendientes = (this._escriturasPendientes || 0) + 1;
          this.marcarEscriturasInventario();
          this._ignorarAlertaHasta = Date.now() + 4000;
          try {
            await this.api('/inventario/movimientos/lote', {
              method: 'POST',
              keepalive: true,
              body: JSON.stringify({ loteId, movimientos: lista })
            });
            this.olvidarLotePendiente(loteId);
          } finally {
            this._escriturasPendientes = Math.max(0, (this._escriturasPendientes || 0) - 1);
            this.marcarEscriturasInventario();
          }
        },

        async paso(rubro, tipo, cantidad, motivo, clase, nombre, fecha, lote, paseTipo, edicion) {
          const body = this.cuerpoMovimiento(rubro, tipo, cantidad, motivo, clase, nombre, fecha, lote, paseTipo, edicion);
          if (!body) return;
          this._ignorarAlertaHasta = Date.now() + 4000;
          await this.api('/inventario/movimientos', {
            method: 'POST',
            keepalive: true,
            body: JSON.stringify(body)
          });
        },

        async pasos(items, edicion) {
          const pedidos = (items || []).filter(Boolean);
          const movimientos = pedidos.map((item) => this.cuerpoMovimiento(
            item.rubro, item.tipoProducto || item.tipo, item.cantidad, item.motivo, item.clase || 'ingreso',
            item.nombre, item.fechaFija || item.fecha, item.lote, item.paseTipo, edicion || item.edicion
          )).filter(Boolean);
          if (movimientos.length === 1) {
            const item = pedidos[0];
            return this.paso(
              item.rubro, item.tipoProducto || item.tipo, item.cantidad, item.motivo, item.clase || 'ingreso',
              item.nombre, item.fechaFija || item.fecha || null, item.lote || null
            );
          }
          return this.guardarLoteMovimientos(movimientos);
        },


        ponerMotivoDescarga(texto) {
          this.ventaManualMotivo = this.ventaManualMotivo === texto ? '' : texto;
        },

        sectoresDescarga() {
          return [
            { id: 'beata', nombre: 'Beata' },
            { id: 'personal', nombre: 'Personal' },
            { id: 'evento', nombre: 'Evento' },
            { id: 'rio-lindo', nombre: 'Rio Lindo' }
          ];
        },

        sectorDeMotivo(motivo) {
          const partes = this.norm(motivo).split('·').map((s) => s.trim());
          for (let i = 0; i < partes.length; i++) {
            const p = partes[i].replace(/^sector\s+/, '');
            if (p === 'rio lindo' || p.indexOf('rio lindo ') === 0) return 'Rio Lindo';
            if (p === 'beata' || p.indexOf('beata ') === 0) return 'Beata';
            if (p === 'personal' || p.indexOf('personal ') === 0) return 'Personal';
            if (p === 'evento' || p === 'eventos' || p.indexOf('evento ') === 0 || p.indexOf('eventos ') === 0) return 'Evento';
          }
          return '';
        },

        async abrirSectores() {
          await this.abrirReporteDia(this.ymdOperativo());
        },

        rangoSectores() {
          const hoy = this.fechaHoy();
          const p = this.sectoresPeriodo || 'hoy';
          if (window.TurnosDiaNoche && window.TurnosDiaNoche.esSegmento(p)) {
            const r = window.TurnosDiaNoche.rangoDe(p, this);
            if (r) return { desde: r.desde, hasta: r.hasta };
          }
          if (p === 'ayer') {
            const ayer = this.diaOffset(hoy, -1);
            return { desde: ayer, hasta: ayer };
          }
          if (p === '7dias') return { desde: this.diaOffset(hoy, -6), hasta: hoy };
          if (p === '30dias') return { desde: this.diaOffset(hoy, -29), hasta: hoy };
          if (p === 'mes') return { desde: hoy.slice(0, 7) + '-01', hasta: hoy };
          if (p === 'anio') return { desde: this.diaOffset(hoy, -364), hasta: hoy };
          if (p === 'custom') return { desde: this.sectoresCustomDesde || hoy, hasta: this.sectoresCustomHasta || hoy };
          return { desde: hoy, hasta: hoy };
        },

        setPeriodoSectores(id) {
          this.sectoresPeriodo = id || 'hoy';
          const r = this.rangoSectores();
          if (r.desde && String(r.desde).indexOf('T') === -1) {
            this.sectoresCustomDesde = r.desde;
            this.sectoresCustomHasta = r.hasta;
          }
          this.cargarSectores();
        },

        usarRangoSectores() {
          this.sectoresPeriodo = 'custom';
          this.cargarSectores();
        },

        async cargarSectores() {
          const r = this.rangoSectores();
          if (!r.desde || !r.hasta) return;
          this.sectoresCargando = true;
          try {
            const data = await this.api('/inventario/movimientos?ciclo=04&desde=' + encodeURIComponent(r.desde) + '&hasta=' + encodeURIComponent(r.hasta));
            this.sectoresMovs = data.movimientos || [];
          } catch (e) {
            this.sectoresMovs = [];
            this.toastMessage = (e && e.message) || 'No se cargaron los sectores';
          } finally {
            this.sectoresCargando = false;
          }
        },

        periodosSectores() {
          const sector = this.sectoresSector || 'todos';
          const row = this.sectoresProducto ? this.filaReal(this.sectoresProducto) : null;
          const clave = row ? this.claveDeFila[row.id] : '';
          const rango = this.rangoSectores();
          const ini = this.instanteRango(rango.desde, false);
          const fin = this.instanteRango(rango.hasta, true);
          const grupos = new Map();
          (this.sectoresMovs || []).forEach((m) => {
            if (!m || m.clase !== 'egreso') return;
            const t = new Date(m.fecha).getTime();
            if (!Number.isFinite(t) || t < ini || t > fin) return;
            const nombreSector = this.sectorDeMotivo(m.motivo);
            if (!nombreSector || (sector !== 'todos' && nombreSector !== sector)) return;
            if (row && clave && m.rubro !== clave) return;
            const dia = this.ymdOperativo(m.fecha);
            if (!grupos.has(dia)) grupos.set(dia, []);
            const motivo = this.norm(m.motivo);
            const corte = /(?:^|·)\s*pierna\s*$/.test(motivo) ? 'Pierna' : (/(?:^|·)\s*pecho\s*$/.test(motivo) ? 'Pecho' : '');
            const hora = new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(m.fecha));
            grupos.get(dia).push({
              hora: hora,
              fecha: new Date(m.fecha).getTime(),
              sector: nombreSector,
              producto: m.nombre || m.rubro,
              tipo: m.tipoProducto || 'crudo',
              corte: corte,
              cantidad: Number(m.cantidad) || 0
            });
          });
          const pendientes = new Map();
          (this.sectoresMovs || []).forEach((m) => {
            if (!m || m.clase !== 'regulacion' || String(m.motivo || '').indexOf('Separado · ') !== 0) return;
            const t = new Date(m.fecha).getTime();
            if (!Number.isFinite(t) || t < ini || t > fin) return;
            const nombreSector = this.sectorDeMotivo(m.motivo);
            if (!nombreSector || (sector !== 'todos' && nombreSector !== sector)) return;
            if (row && clave && m.rubro !== clave) return;
            const dia = this.ymdOperativo(m.fecha);
            const motivo = this.norm(m.motivo);
            const corte = /(?:^|·)\s*pierna\s*$/.test(motivo) ? 'Pierna' : (/(?:^|·)\s*pecho\s*$/.test(motivo) ? 'Pecho' : '');
            const key = dia + '|' + nombreSector + '|' + corte;
            const prev = pendientes.get(key) || {
              hora: '',
              fecha: 0,
              sector: nombreSector,
              producto: (m.nombre || m.rubro || 'Octavo de pollo') + ' · sin descargar',
              tipo: m.tipoProducto || 'crudo',
              corte: corte,
              cantidad: 0,
              dia: dia
            };
            prev.cantidad += -(Number(m.cantidad) || 0);
            if (t >= prev.fecha) {
              prev.fecha = t;
              prev.hora = new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(m.fecha));
            }
            pendientes.set(key, prev);
          });
          pendientes.forEach((fila) => {
            if (!(fila.cantidad > 0.0004)) return;
            if (!grupos.has(fila.dia)) grupos.set(fila.dia, []);
            grupos.get(fila.dia).push(fila);
          });
          const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic'];
          return Array.from(grupos.keys()).sort((a, b) => b.localeCompare(a)).map((dia) => {
            const filas = grupos.get(dia).sort((a, b) => b.fecha - a.fecha);
            const partes = dia.split('-');
            let etiqueta = Number(partes[2]) + ' ' + meses[Number(partes[1]) - 1] + ' ' + partes[0];
            if (window.TurnosDiaNoche && window.TurnosDiaNoche.esSegmento(this.sectoresPeriodo)) {
              const et = window.TurnosDiaNoche.etiqueta(this.sectoresPeriodo, this.primerCierreHoyAt, this);
              if (et) etiqueta = et;
            }
            const total = this.redondear3(filas.reduce((a, f) => a + f.cantidad, 0));
            return { dia: dia, etiqueta: etiqueta, filas: filas, total: total };
          });
        },

        abrirEditarSector(dest) {
          if (!dest) return;
          const pecho = this.octavosEnDestino(dest.id, 'pechugas');
          const pierna = this.octavosEnDestino(dest.id, 'piernas');
          this.editarStock = {
            abierto: true,
            id: dest.id,
            nombre: dest.nombre,
            sector: dest.id,
            tieneCocido: false,
            soloCocido: false,
            octavo: false,
            cortes: false,
            grupo: false,
            lineas: [],
            crudo: 0,
            cocido: 0,
            pecho: pecho,
            pierna: pierna,
            pechoAntes: pecho,
            piernaAntes: pierna,
            motivo: '',
            error: '',
            guardando: false
          };
          this.enfocarEditarStock();
        },

        abrirDescargaSector(dest) {
          if (!dest) return;
          this.descargaSector = {
            destino: dest,
            motivo: '',
            pechugas: this.octavosSeparadosDestino(dest.id, 'pechugas'),
            piernas: this.octavosSeparadosDestino(dest.id, 'piernas')
          };
          this.$nextTick(() => this.$refs.modalDescargaSector.showModal());
        },

        abrirCantidadDescarga(corte) {
          const dest = this.descargaSector.destino;
          if (!dest || (corte !== 'pechugas' && corte !== 'piernas')) return;
          const max = this.octavosSeparadosDestino(dest.id, corte);
          const actual = this.redondear3(Math.min(max, Math.max(0, Number(this.descargaSector[corte]) || 0)));
          const nombre = corte === 'piernas' ? 'Pierna' : 'Pecho';
          campoTecladoTransformar = {
            isConnected: true,
            value: String(actual),
            min: '0',
            max: String(max),
            step: 'any',
            dataset: {},
            dispatchEvent() {}
          };
          this.tecladoTransformar = {
            etiqueta: nombre + ' a descargar',
            etiquetaMonto: 'Cantidad',
            cantidad: String(actual),
            decimales: true,
            error: '',
            formula: null,
            descargaCorte: corte,
            motivo: ''
          };
          const dialogo = this.$refs.dialogoTecladoTransformar;
          const entrada = this.$refs.valorTecladoTransformar;
          entrada.value = this.tecladoTransformar.cantidad;
          dialogo.showModal();
          entrada.select();
        },

        confirmarDescargaSector() {
          const { destino, motivo, pechugas, piernas } = this.descargaSector;
          if (this.descargarSectorOctavo(destino, motivo, { pechugas, piernas })) this.$refs.modalDescargaSector.close();
        },

        abrirVentaManual(row, sector = null) {
          if (!row) return;
          this.ventaManualFila = row;
          this.ventaManualSector = sector;
          this.ventaManualCantidad = 1;
          this.ventaManualMotivo = '';
          this.ventaManualModo = 'unidad';
          this.ventaManualPlatos = 1;
          const lista = this.platosVentaManual(row);
          this.ventaManualPlatoKey = lista.length ? lista[0].key : '';
          if (this.esFilaOctavo(row) || this.esPlatoOctavo(row)) {
            const pPierna = this.octavosStockCorte('piernas');
            const pPecho = this.octavosStockCorte('pechugas');
            this.ventaManualCorte = pPierna >= pPecho ? 'piernas' : 'pechugas';
          } else {
            this.ventaManualCorte = '';
          }
          this.ventaManualTipoTira = '';
          this.ventaManualAbierta = true;
        },

        esFilaTiraPanceta(row) {
          if (!row) return false;
          return row.id === 'tira_panceta' || this.claveDeFila[row.id] === 'tira-panceta';
        },

        esFilaOctavo(row) {
          if (!row) return false;
          return row.id === 'octavo_pollo' || this.claveDeFila[row.id] === 'octavo-pollo';
        },

        esPlatoOctavo(p) {
          if (!p) return false;
          if (p.id === 'arroz_con_pollo' || p.id === 'pollo_olla' || p.id === 'caldo_pollo') return true;
          if (p.filaId === 'arroz_con_pollo' || p.filaId === 'pollo_olla' || p.filaId === 'caldo_pollo') return true;
          const n = this.norm(p.nombre);
          return n.includes('arroz con pollo') || n.includes('pollo a la olla') || n.includes('pollo olla') || (n.includes('caldo') && n.includes('pollo'));
        },

        ventaManualPideCorte() {
          if (this.esFilaOctavo(this.ventaManualFila) || this.esPlatoOctavo(this.ventaManualFila)) return true;
          return this.ventaManualModo === 'plato' && this.esPlatoOctavo(this.platoVentaManualElegido());
        },

        resumenOctavoVentaManual() {
          const octPierna = this.redondear3(this.octavosStockCorte('piernas'));
          const octPecho = this.redondear3(this.octavosStockCorte('pechugas'));
          const octTotal = this.redondear3(this.stockCuadro('octavo_pollo', 'crudo'));
          const platosIds = ['arroz_con_pollo', 'pollo_olla', 'caldo_pollo'];
          let platosPiernaCrudo = 0;
          let platosPiernaCocido = 0;
          let platosPechoCrudo = 0;
          let platosPechoCocido = 0;
          platosIds.forEach((pid) => {
            const r = this.filaReal(pid);
            platosPiernaCrudo += this.stockOctavoPlato(pid, 'piernas', 'crudo');
            platosPechoCrudo += this.stockOctavoPlato(pid, 'pechugas', 'crudo');
            if (r && (r.tieneCocido || r.soloCocido)) {
              platosPiernaCocido += this.stockOctavoPlato(pid, 'piernas', 'cocido');
              platosPechoCocido += this.stockOctavoPlato(pid, 'pechugas', 'cocido');
            }
          });
          const platosPierna = this.redondear3(platosPiernaCrudo + platosPiernaCocido);
          const platosPecho = this.redondear3(platosPechoCrudo + platosPechoCocido);
          const totalPiernaDisp = this.redondear3(octPierna + platosPierna);
          const totalPechoDisp = this.redondear3(octPecho + platosPecho);
          const totalOctavosDisp = this.redondear3(octTotal + platosPierna + platosPecho);
          const pollosEquiv = this.redondear3(totalOctavosDisp / 8);
          const rowPierna = this.getRow('pierna');
          const rowPecho = this.getRow('pechuga');
          const rowPollo = this.getRow('pollo_fresco');
          const stockPiernaPollo = rowPierna ? this.redondear3(this.calcSaldoTipo(rowPierna, 'crudo')) : 0;
          const stockPechoPollo = rowPecho ? this.redondear3(this.calcSaldoTipo(rowPecho, 'crudo')) : 0;
          const stockPolloFresco = rowPollo ? this.redondear3(this.calcSaldoTipo(rowPollo, 'crudo')) : 0;
          return {
            octPierna,
            octPecho,
            octTotal,
            platosPierna,
            platosPecho,
            platosPiernaCrudo: this.redondear3(platosPiernaCrudo),
            platosPiernaCocido: this.redondear3(platosPiernaCocido),
            platosPechoCrudo: this.redondear3(platosPechoCrudo),
            platosPechoCocido: this.redondear3(platosPechoCocido),
            totalPiernaDisp,
            totalPechoDisp,
            totalOctavosDisp,
            pollosEquiv,
            totalDisponiblePierna: totalPiernaDisp,
            octavosLibresPierna: octPierna,
            enPlatosPiernaCrudo: this.redondear3(platosPiernaCrudo),
            enPlatosPiernaCocido: this.redondear3(platosPiernaCocido),
            stockPiernaPollo,
            totalDisponiblePecho: totalPechoDisp,
            octavosLibresPecho: octPecho,
            enPlatosPechoCrudo: this.redondear3(platosPechoCrudo),
            enPlatosPechoCocido: this.redondear3(platosPechoCocido),
            stockPechoPollo,
            stockPolloFresco,
            totalOctavosDisponibles: totalOctavosDisp,
            piezasPiernaReserva: stockPiernaPollo,
            piezasPechoReserva: stockPechoPollo,
            polloFrescoReserva: stockPolloFresco
          };
        },


        calculoOctavoVentaManual() {
          const r = this.resumenOctavoVentaManual();
          const corte = this.ventaManualCorte;
          if (corte !== 'piernas' && corte !== 'pechugas') return '';
          const porPlato = this.ventaManualModo === 'plato';
          let n = Number(porPlato ? this.ventaManualPlatos : this.ventaManualCantidad) || 0;
          if (porPlato) {
            const p = this.platoVentaManualElegido();
            n = this.redondear3(n * (p ? (Number(p.cantidad) || 1) : 1));
          }
          const disp = corte === 'piernas' ? r.totalDisponiblePierna : r.totalDisponiblePecho;
          const nombre = corte === 'piernas' ? 'pierna' : 'pecho';
          const queda = this.redondear3(disp - n);
          return 'Cálculo: ' + this.formatNum(n) + ' octavos de ' + nombre + '. Hay ' + this.formatNum(disp) + '. Quedan ' + this.formatNum(queda) + '.';
        },

        platosVentaManual(row) {
          if (!row) return [];
          const out = [];
          const vistos = new Set();
          const vinculadas = this.relacionesDeFila(row);
          const push = (p) => {
            const k = this.norm(p.nombre);
            if (!k || vistos.has(k) || !(Number(p.cantidad) > 0)) return;
            vistos.add(k);
            out.push(p);
          };
          const conFila = (id, cantidad) => {
            const hijo = this.filaReal(id);
            if (!hijo || hijo.id === row.id || !this.claveDeFila[hijo.id]) return;
            if (hijo.id === 'sandwich' && vinculadas.some((rel) => this.esRelacionPanConPollo(rel))) return;
            let origen = 'Plato con stock propio. Gasta su cocido, su crudo y después ' + row.nombre;
            if (hijo.id === 'pierna_lena') origen = 'Solo cocido de Pierna a la leña. No baja Pierna de Pollo';
            if (hijo.id === 'sandwich') origen = 'Sandwich cocido';
            push({ key: 'fila:' + hijo.id, nombre: hijo.nombre, cantidad: cantidad, filaId: hijo.id, origen: origen });
          };
          this.platosDirectosDe(row.id).forEach((n) => {
            if (this.esPlatoRepetidoDeLena(n)) return;
            conFila(n.id, this.factorUsoPlato(row.id, n.id));
          });
          if (row.id === 'carnero') this.platosDelCarnero().forEach((p) => conFila(p.id, this.factorUsoPlato('carnero', p.id)));
          vinculadas.forEach((rel) => {
            const sandwich = this.esRelacionPanConPollo(rel);
            push({ key: 'rel:' + rel.id, nombre: rel.plato, cantidad: Number(rel.cantidad), filaId: sandwich ? 'sandwich' : '', origen: sandwich ? 'Sandwich cocido' : (rel.complemento || 'Relación de platos') });
          });
          this.platosDeclaradosEnTabla(row).forEach((p) => {
            push({ key: 'tabla:' + this.norm(p.nombre), nombre: p.nombre, cantidad: Number(p.cantidad), filaId: '', origen: p.complemento || 'Inventario Tabla' });
          });
          return out;
        },

        platoVentaManualElegido() {
          return this.platosVentaManual(this.ventaManualFila).find((p) => p.key === this.ventaManualPlatoKey) || null;
        },

        partesVentaManualPlato() {
          const row = this.ventaManualFila;
          const p = this.platoVentaManualElegido();
          const n = Math.round(Number(this.ventaManualPlatos) || 0);
          if (!row || !p || !(n > 0)) return [];
          const clave = this.claveDeFila[row.id];
          if (!clave) return [];
          if (!p.filaId) return this.repartirVentaManual(clave, row, this.redondear3(n * p.cantidad));
          const hijo = this.filaReal(p.filaId);
          const claveH = hijo && this.claveDeFila[hijo.id];
          if (!hijo || !claveH) return this.repartirVentaManual(clave, row, this.redondear3(n * p.cantidad));
          if (claveH === 'pierna-lena') return [{ rubro: claveH, tipo: 'cocido', cantidad: n, nombre: hijo.nombre }];
          if (claveH === 'sandwiches') return this.repartirVentaManual(claveH, hijo, this.redondear3(n * p.cantidad));
          const partes = [];
          let falta = n;
          (hijo.tieneCocido ? ['cocido', 'crudo'] : ['crudo']).forEach((t) => {
            if (falta <= 0) return;
            const toma = Math.min(falta, Math.max(0, this.calcSaldoTipo(hijo, t)));
            if (toma > 0) {
              partes.push({ rubro: claveH, tipo: t, cantidad: toma, nombre: hijo.nombre });
              falta -= toma;
            }
          });
          if (falta > 0) return partes.concat(this.repartirVentaManual(clave, row, this.redondear3(falta * p.cantidad)));
          return partes;
        },

        textoPartesVentaManual() {
          const row = this.ventaManualFila;
          if (!row) return '';
          const porPlato = this.ventaManualModo === 'plato';
          let partes = [];
          if (porPlato) {
            partes = this.partesVentaManualPlato();
          } else {
            const n = Number(this.ventaManualCantidad) || 0;
            const clave = this.claveDeFila[row.id];
            if (n > 0 && clave) partes = this.repartirVentaManual(clave, row, n);
          }
          const corteTag = this.ventaManualPideCorte() && this.ventaManualCorte
            ? (' [' + (this.ventaManualCorte === 'piernas' ? 'Pierna' : 'Pecho') + ']')
            : '';
          return partes.map((p) => p.nombre + corteTag + ' ' + (p.tipo === 'cocido' ? 'cocido' : 'crudo') + ' −' + this.formatNum(p.cantidad)).join(' · ');
        },

        async confirmarVentaManual() {
          const row = this.ventaManualFila;
          const porPlato = this.ventaManualModo === 'plato';
          const n = Number(porPlato ? this.ventaManualPlatos : this.ventaManualCantidad);
          if (!row || !(n > 0)) {
            this.toastMessage = porPlato ? 'Escribe cuántos platos se vendieron.' : 'Escribe las unidades a restar.';
            return;
          }
          if (this.productoBloqueado(row.id)) {
            this.toastMessage = row.nombre + ' está bloqueado. No se puede vender desde la hoja.';
            return;
          }
          const clave = this.claveDeFila[row.id];
          if (!clave) {
            this.toastMessage = 'Este producto no tiene clave de inventario.';
            return;
          }
          const plato = porPlato ? this.platoVentaManualElegido() : null;
          if (porPlato && !plato) {
            this.toastMessage = 'Elige el plato vinculado.';
            return;
          }
          const partes = porPlato ? this.partesVentaManualPlato() : this.repartirVentaManual(clave, row, n);
          const nota = String(this.ventaManualMotivo || '').trim();
          const base = porPlato ? ('Venta manual · ' + plato.nombre + ' ×' + n) : 'Venta manual';
          if (this.ventaManualPideCorte() && this.ventaManualCorte !== 'pechugas' && this.ventaManualCorte !== 'piernas') {
            this.toastMessage = 'Elige si el octavo es de pecho o de pierna.';
            return;
          }
          const tira = this.esFilaTiraPanceta(row);
          if (tira && this.ventaManualTipoTira !== 'crudo' && this.ventaManualTipoTira !== 'cocido') {
            this.toastMessage = 'Elige si la tira de panceta es cruda o cocida.';
            return;
          }
          const marca = this.ventaManualPideCorte() ? (' · ' + this.marcaCorte(this.ventaManualCorte)) : '';
          const marcaTira = tira ? (' · ' + (this.ventaManualTipoTira === 'cocido' ? 'cocida' : 'cruda')) : '';
          const sector = this.ventaManualSector;
          const motivo = base + marca + marcaTira + (sector ? ' · Sector ' + sector.nombre : '') + (nota ? ' · ' + nota : '');
          this.ventaManualGuardando = true;
          const lote = this.loteVentaManual();
          try {
            await (this._colaTransformar || Promise.resolve());
            await this.pasos(partes.map((p) => ({
              rubro: p.rubro, tipo: p.tipo, cantidad: p.cantidad, motivo, clase: 'egreso', nombre: p.nombre, lote
            })));
            this.ventaManualAbierta = false;
            const notaTira = tira ? (' ' + (this.ventaManualTipoTira === 'cocido' ? 'cocida' : 'cruda')) : '';
            this.toastMessage = porPlato
              ? ('Se restaron ' + n + ' × ' + plato.nombre + (marca ? ' (' + this.marcaCorte(this.ventaManualCorte) + ')' : '') + notaTira + '.')
              : ('Se restaron ' + n + ' de ' + row.nombre + notaTira + (marca ? ' (' + this.marcaCorte(this.ventaManualCorte) + ')' : '') + '.');
            await this.cargarKardex();
          } catch (e) {
            this.toastMessage = e.message || 'No se pudo restar';
          } finally {
            this.ventaManualGuardando = false;
          }
        },


        opcionesVE() {
          return (typeof window !== 'undefined' && window.VentaEspecialOpciones) || null;
        },

        metaPlatoVentaEspecial(nombre) {
          const lib = this.opcionesVE();
          const carta = (this.platosCarta || []).find((c) => this.norm(c && c.nombre) === this.norm(nombre));
          if (!lib) return { esPacha: false, esLena: false, saboresPorPlato: 0 };
          return lib.metaPlato(nombre, carta && carta.saboresPorUnidad);
        },

        esIngredienteSaborVE(ing) {
          const lib = this.opcionesVE();
          return !!(lib && lib.esIngredienteSabor(ing));
        },

        corteLenaDeVE(ing) {
          const lib = this.opcionesVE();
          return lib ? lib.corteLenaDe(ing) : '';
        },

        pideCorteLenaVE(nombre, items) {
          const meta = this.metaPlatoVentaEspecial(nombre);
          if (!meta.esLena) return false;
          const cortes = (items || []).map((i) => this.corteLenaDeVE(i));
          return cortes.indexOf('piernas') >= 0 && cortes.indexOf('pechugas') >= 0;
        },

        cantidadDescargaIngredienteVE(platoKey, nombre, ing, cantPlatos) {
          const lib = this.opcionesVE();
          if (!lib) return this.redondear3((Number(cantPlatos) || 0) * (Number(ing.factor) || 1));
          const map = ((this.ventaEspecial.saboresPlato || {})[platoKey]) || {};
          const corte = (this.ventaEspecial.cortePlato || {})[platoKey] || 'piernas';
          return lib.cantidadDescarga({
            cantPlatos: cantPlatos,
            factor: ing.factor,
            ing: ing,
            meta: this.metaPlatoVentaEspecial(nombre),
            corteElegido: corte,
            saboresElegidos: Number(map[ing.rowId]) || 0
          });
        },

        avisoOpcionesVentaEspecial() {
          const lib = this.opcionesVE();
          if (!lib) return '';
          const map = (this.ventaEspecial && this.ventaEspecial.cantidadesPlato) || {};
          const relaciones = (this.config && this.config.relaciones) || [];
          const keys = Object.keys(map);
          for (let i = 0; i < keys.length; i++) {
            const platoKey = keys[i];
            const cant = Number(map[platoKey]) || 0;
            if (!(cant > 0)) continue;
            let nombre = platoKey;
            const items = [];
            relaciones.forEach((rel) => {
              if (!rel || this.norm(rel.plato) !== platoKey) return;
              nombre = rel.plato;
              const row = this.filaDeRubroRelacion(rel.rubro);
              if (!row) return;
              items.push({ rowId: row.id, complemento: rel.complemento, nota: rel.complemento, productoNombre: row.nombre, rubro: rel.rubro, unidadNota: rel.unidadNota });
            });
            const meta = this.metaPlatoVentaEspecial(nombre);
            const sabMap = ((this.ventaEspecial.saboresPlato || {})[platoKey]) || {};
            const got = Object.keys(sabMap).reduce((a, k) => a + (Number(sabMap[k]) || 0), 0);
            const aviso = lib.avisoPlato({ nombre: nombre, cant: cant, meta: meta, saboresElegidos: got });
            if (aviso) return aviso;
          }
          return '';
        },

        saborElegidoVE(platoKey, rowId) {
          const map = ((this.ventaEspecial.saboresPlato || {})[platoKey]) || {};
          return Number(map[rowId]) || 0;
        },

        textoSaboresPlatoVE(plato) {
          const cant = this.cantidadPlatoVentaEspecial(plato.key);
          const need = (Number(plato.saboresPorPlato) || 1) * cant;
          const map = ((this.ventaEspecial.saboresPlato || {})[plato.key]) || {};
          const got = Object.keys(map).reduce((a, k) => a + (Number(map[k]) || 0), 0);
          return got + ' / ' + need + ' sabores';
        },

        moverSaborPlatoVE(platoKey, rowId, delta, porPlato) {
          const cant = this.cantidadPlatoVentaEspecial(platoKey);
          const tope = Math.max(1, Number(porPlato) || 1) * Math.max(1, cant);
          const mapAll = Object.assign({}, this.ventaEspecial.saboresPlato || {});
          const map = Object.assign({}, mapAll[platoKey] || {});
          const actual = Number(map[rowId]) || 0;
          const suma = Object.keys(map).reduce((a, k) => a + (Number(map[k]) || 0), 0);
          if (delta > 0 && suma >= tope) return;
          const next = Math.max(0, actual + delta);
          if (next) map[rowId] = next;
          else delete map[rowId];
          mapAll[platoKey] = map;
          this.ventaEspecial.saboresPlato = mapAll;
        },

        // ===== Modal Venta Especial (estilo Bloqueo: Productos vs Platos vinculados) =====
        abrirVentaEspecial() {
          this.asegurarRelacionesDeTabla();
          this.eventos.forEach((ev) => { ev.usar = ''; });
          this.ventaEspecial = Object.assign({}, this.ventaEspecial, {
            tab: 'platos',
            busqueda: '',
            familia: (this.ventaEspecial && this.ventaEspecial.familia) || 'todas',
            guardando: false
          });
          this.ventaEspecialAbierta = true;
        },

        cerrarVentaEspecial() {
          this.ventaEspecialAbierta = false;
        },

        cambiarTabVentaEspecial(tab) {
          this.ventaEspecial.tab = tab;
          this.ventaEspecial.busqueda = '';
        },

        limpiarSeleccionVentaEspecial() {
          this.ventaEspecial.cantidadesProducto = {};
          this.ventaEspecial.cantidadesPlato = {};
          this.ventaEspecial.modoTipoProducto = {};
          this.ventaEspecial.corteProducto = {};
          this.ventaEspecial.cortePlato = {};
          this.ventaEspecial.modoIngredientePlato = {};
          this.ventaEspecial.saboresPlato = {};
        },

        usarMotivoVentaEspecial(m) {
          const marca = 'Sector ' + m;
          const actual = String((this.ventaEspecial && this.ventaEspecial.motivo) || '').trim();
          const limpio = actual.replace(/^Sector (Beata|Personal|Evento|Rio Lindo)(?: · )?/, '').trim();
          this.ventaEspecial.motivo = actual.indexOf(marca) === 0 ? limpio : (limpio ? (marca + ' · ' + limpio) : marca);
        },

        sectorMotivoVentaEspecial() {
          return this.sectorDeMotivo(this.ventaEspecial && this.ventaEspecial.motivo);
        },

        conteoProductosVentaEspecial() {
          const map = (this.ventaEspecial && this.ventaEspecial.cantidadesProducto) || {};
          return Object.keys(map).filter((k) => Number(map[k]) > 0).length;
        },

        conteoPlatosVinculadosVentaEspecial() {
          const map = (this.ventaEspecial && this.ventaEspecial.cantidadesPlato) || {};
          return Object.keys(map).filter((k) => Number(map[k]) > 0).length;
        },

        totalPlatosVinculadosVentaEspecial() {
          const set = new Set();
          ((this.config && this.config.relaciones) || []).forEach((rel) => {
            const n = this.norm(rel && rel.plato);
            if (n) set.add(n);
          });
          return set.size;
        },

        familiaDeFilaConfig(row) {
          const fam = this.familiaDeProducto(row);
          return (fam && fam.id) || 'suelto';
        },

        itemProductoVentaEspecial(row, extra) {
          const base = this.itemBloqueo(row, extra);
          const tipos = base.tipos || ['crudo'];
          const esOctavo = this.esFilaOctavo(row) || this.esPlatoOctavo(row);
          return Object.assign(base, {
            row,
            familia: this.familiaDeFilaConfig(row),
            tieneCrudo: tipos.indexOf('crudo') >= 0,
            tieneCocido: tipos.indexOf('cocido') >= 0,
            esOctavo,
            stockPierna: esOctavo ? this.octavosStockCorte('piernas') : 0,
            stockPecho: esOctavo ? this.octavosStockCorte('pechugas') : 0
          });
        },

        listaProductosVentaEspecial() {
          const q = this.norm((this.ventaEspecial && this.ventaEspecial.busqueda) || '').trim();
          const fam = (this.ventaEspecial && this.ventaEspecial.familia) || 'todas';
          const pasaFamilia = (row) => fam === 'todas' || this.familiaDeFilaConfig(row) === fam;
          const out = [];
          const enGrupo = new Set();
          this.gruposBloqueoPorPlato().forEach((gid) => {
            const padre = this.filaReal(gid);
            if (!padre) return;
            enGrupo.add(padre.id);
            const hijos = this.filasTransformacionDe(padre).filter((h) => h && this.claveDeFila[h.id]);
            hijos.forEach((h) => enGrupo.add(h.id));
            const todosCorte = [padre].concat(hijos).filter(pasaFamilia);
            if (!todosCorte.length) return;
            const coincideGrupo = !q || this.norm(padre.nombre).includes(q);
            const visibles = coincideGrupo
              ? todosCorte
              : todosCorte.filter((h) => this.norm(h.nombre + ' ' + (h.detalle || '')).includes(q));
            if (!visibles.length) return;
            out.push({
              kind: 'grupo',
              id: gid,
              nombre: padre.nombre,
              unidad: padre.unidad || 'unid',
              stock: this.quedaGrupo(padre),
              cuantos: hijos.length
            });
            visibles.forEach((h) => {
              out.push(this.itemProductoVentaEspecial(h, {
                enGrupo: true,
                grupoNombre: padre.nombre
              }));
            });
          });
          const sueltas = (this.rows || [])
            .filter((r) => r && r.id && this.claveDeFila[r.id] && !enGrupo.has(r.id))
            .filter(pasaFamilia)
            .filter((r) => !q || this.norm(r.nombre + ' ' + (r.detalle || '')).includes(q))
            .map((r) => this.itemProductoVentaEspecial(r))
            .sort((a, b) => b.stock - a.stock || String(a.nombre).localeCompare(String(b.nombre), 'es'))
            .slice(0, 60);
          return out.concat(sueltas);
        },

        cantidadProductoVentaEspecial(rowId) {
          return Number(this.ventaEspecial && this.ventaEspecial.cantidadesProducto && this.ventaEspecial.cantidadesProducto[rowId]) || 0;
        },

        fijarCantidadProductoVentaEspecial(rowId, val) {
          const n = Math.max(0, this.redondear3(Number(val) || 0));
          const map = Object.assign({}, (this.ventaEspecial && this.ventaEspecial.cantidadesProducto) || {});
          if (n > 0) map[rowId] = n;
          else delete map[rowId];
          this.ventaEspecial.cantidadesProducto = map;
        },

        modoTipoProductoVentaEspecial(idOrRow) {
          const row = typeof idOrRow === 'string' ? this.getRow(idOrRow) : idOrRow;
          if (!row || !row.id) return 'crudo';
          if (row.soloCocido) return 'cocido';
          if (!row.tieneCocido) return 'crudo';
          const m = this.ventaEspecial && this.ventaEspecial.modoTipoProducto && this.ventaEspecial.modoTipoProducto[row.id];
          return m || 'auto';
        },

        fijarModoTipoProductoVentaEspecial(rowId, modo) {
          this.ventaEspecial.modoTipoProducto = Object.assign({}, (this.ventaEspecial && this.ventaEspecial.modoTipoProducto) || {}, { [rowId]: modo });
        },

        corteProductoVentaEspecial(rowId) {
          const c = this.ventaEspecial && this.ventaEspecial.corteProducto && this.ventaEspecial.corteProducto[rowId];
          return c || 'piernas';
        },

        fijarCorteProductoVentaEspecial(rowId, corte) {
          this.ventaEspecial.corteProducto = Object.assign({}, (this.ventaEspecial && this.ventaEspecial.corteProducto) || {}, { [rowId]: corte });
        },

        repartirDescargaProductoModo(row, cantidad, modoPref) {
          const n = this.redondear3(Number(cantidad) || 0);
          if (!row || !(n > 0)) return [];
          const clave = this.claveDeFila[row.id];
          if (!clave) return [];
          const modo = modoPref || this.modoTipoProductoVentaEspecial(row);
          const buildPart = (tipo, cant, disp) => ({
            rowId: row.id,
            rubro: clave,
            nombre: row.nombre,
            productoNombre: row.nombre,
            unidad: row.unidad || 'unid',
            tipo,
            cantidad: this.redondear3(cant),
            stockActual: disp,
            stockResultante: this.redondear3(disp - cant),
            stockAntes: disp,
            stockDespues: this.redondear3(disp - cant)
          });
          if (row.soloCocido || clave === 'pierna-lena' || clave === 'trozo-panceta' || (row.tieneCocido && modo !== 'crudo')) {
            const disp = Math.max(0, this.calcSaldoTipo(row, 'cocido'));
            return [buildPart('cocido', n, disp)];
          }
          if (!row.tieneCocido || modo === 'crudo') {
            const disp = Math.max(0, this.calcSaldoTipo(row, 'crudo'));
            return [buildPart('crudo', n, disp)];
          }
          if (modo === 'cocido') {
            const disp = Math.max(0, this.calcSaldoTipo(row, 'cocido'));
            return [buildPart('cocido', n, disp)];
          }
          // auto: primero Cocido disponible y luego Crudo
          const dispCocido = Math.max(0, this.calcSaldoTipo(row, 'cocido'));
          const dispCrudo = Math.max(0, this.calcSaldoTipo(row, 'crudo'));
          const partes = [];
          const tomaCocido = Math.min(n, dispCocido);
          if (tomaCocido > 0) {
            partes.push(buildPart('cocido', tomaCocido, dispCocido));
          }
          const falta = this.redondear3(n - tomaCocido);
          if (falta > 0) {
            partes.push(buildPart('crudo', falta, dispCrudo));
          }
          return partes;
        },

        previewDescargaProductoVentaEspecial(itemOrRow) {
          const row = (itemOrRow && itemOrRow.row) ? itemOrRow.row : (typeof itemOrRow === 'string' ? this.getRow(itemOrRow) : this.getRow(itemOrRow && itemOrRow.id) || itemOrRow);
          const n = this.cantidadProductoVentaEspecial(row && row.id);
          if (!row || !row.id || !(n > 0)) return [];
          const partes = this.repartirDescargaProductoModo(row, n, this.modoTipoProductoVentaEspecial(row));
          const pideCorte = this.esFilaOctavo(row) || this.esPlatoOctavo(row);
          const corte = pideCorte ? this.corteProductoVentaEspecial(row.id) : '';
          return partes.map((p) => Object.assign({}, p, {
            key: p.rowId + ':' + p.tipo,
            corte
          }));
        },

        filaDeRubroRelacion(rubro) {
          if (!rubro) return null;
          const nr = this.norm(rubro).trim();
          if (!nr) return null;
          const rDirecto = this.filaPorClave(rubro) || this.getRow(rubro);
          if (rDirecto && rDirecto.id) return rDirecto;
          const alias = {
            'filete-pollo': 'filete',
            'filete de pollo': 'filete',
            'filete-junior': 'filete',
            'pechuga-pollo': 'pechuga',
            'pechuga de pollo': 'pechuga',
            'pecho de pollo': 'pechuga',
            'pierna-pollo': 'pierna',
            'pierna de pollo': 'pierna',
            'arroz-verde': 'arroz_verde',
            'arroz verde': 'arroz_verde',
            'arroz verde + pato': 'arroz_verde',
            'arroz-blanco': 'arroz_blanco',
            'arroz blanco': 'arroz_blanco',
            'arroz-beata': 'arroz_beata',
            'arroz a la beata': 'arroz_beata',
            'arroz-rio-lindo': 'arroz_rio_lindo',
            'arroz rio lindo': 'arroz_rio_lindo',
            'octavo-pollo': 'octavo_pollo',
            'octavo de pollo': 'octavo_pollo',
            'trozo-panceta': 'trozo_panceta',
            'trozo de panceta': 'trozo_panceta',
            'chicharron-chancho': 'chicharron_chancho',
            'chicharron de chancho': 'chicharron_chancho',
            'pieza-pescado': 'pieza_pescado',
            'pieza-pota': 'pieza_pota',
            'pechuga-pato': 'pechuga_pato',
            'pierna-pato': 'pierna_pato'
          };
          if (alias[nr]) {
            const rAlias = this.getRow(alias[nr]);
            if (rAlias && rAlias.id) return rAlias;
          }
          const rows = this.rows || [];
          for (let i = 0; i < rows.length; i++) {
            const r = rows[i];
            if (!r || !r.id) continue;
            const clave = this.claveDeFila[r.id] || r.id;
            const vista = this.nombreVistaProductoRelacion ? this.nombreVistaProductoRelacion(r) : r.nombre;
            const candidatos = (this.rubrosRelacionDeFila ? this.rubrosRelacionDeFila(r.id) : []).concat([
              r.id,
              r.nombre,
              vista,
              clave
            ]);
            for (let j = 0; j < candidatos.length; j++) {
              if (candidatos[j] && this.norm(candidatos[j]).trim() === nr) {
                return r;
              }
            }
          }
          return null;
        },

        listaPlatosVinculadosVentaEspecial() {
          const relaciones = (this.config && Array.isArray(this.config.relaciones)) ? this.config.relaciones : [];
          const fam = (this.ventaEspecial && this.ventaEspecial.familia) || 'todas';
          const grupos = new Map();
          relaciones.forEach((rel) => {
            if (!rel || !rel.plato || !rel.rubro) return;
            const nombrePlato = String(rel.plato).trim();
            const key = this.norm(nombrePlato);
            if (!key) return;
            const row = rel.rubro ? this.filaDeRubroRelacion(rel.rubro) : null;
            if (!grupos.has(key)) {
              const carta = (this.platosCarta || []).find((c) => this.norm(c.nombre) === key);
              grupos.set(key, {
                key,
                nombre: nombrePlato,
                familia: (carta && (carta.familia || carta.categoria)) || '',
                relacionesMap: new Map()
              });
            }
            const g = grupos.get(key);
            const rKey = rel.id != null ? ('rel:' + rel.id) : ((row && row.id) || this.norm(rel.rubro));
            const factor = Number(rel.cantidad) > 0 ? Number(rel.cantidad) : 1;
            if (!g.relacionesMap.has(rKey)) {
              g.relacionesMap.set(rKey, {
                relId: rel.id != null ? rel.id : rKey,
                row,
                rowId: row ? row.id : rKey,
                rubro: (row && this.claveDeFila[row.id]) || rel.rubro || '',
                productoNombre: (row && row.nombre) || rel.rubro || 'Producto',
                factor,
                unidad: rel.unidadNota || (row && row.unidad) || 'unid',
                complemento: rel.complemento || '',
                unidadNota: rel.unidadNota || ''
              });
            }
          });

          const q = this.norm((this.ventaEspecial && this.ventaEspecial.busqueda) || '');
          const lista = [];
          grupos.forEach((g) => {
            const items = Array.from(g.relacionesMap.values());
            if (!items.length) return;
            if (fam !== 'todas' && !items.some((i) => i.row && this.familiaDeFilaConfig(i.row) === fam)) return;
            const textoBusqueda = this.norm(
              g.nombre + ' ' + g.familia + ' ' + items.map((i) => i.productoNombre + ' ' + i.complemento).join(' ')
            );
            if (q && !textoBusqueda.includes(q)) return;
            const cantPlatos = this.cantidadPlatoVentaEspecial(g.key);
            const metaPlato = this.metaPlatoVentaEspecial(g.nombre);
            const usaOctavo = items.some((i) => this.esFilaOctavo(i.row) || this.esPlatoOctavo(i.row)) || this.esPlatoOctavo({ nombre: g.nombre });
            const pideCorteLena = this.pideCorteLenaVE(g.nombre, items);
            const corteElegido = (usaOctavo || pideCorteLena) ? this.cortePlatoVentaEspecial(g.key) : '';
            const ingredientes = items.map((ing) => {
              const totalRestar = cantPlatos > 0
                ? this.cantidadDescargaIngredienteVE(g.key, g.nombre, ing, cantPlatos)
                : ing.factor;
              const modoPref = ing.row ? this.modoIngredientePlatoVE(g.key, ing.rowId) : 'crudo';
              const partes = ing.row ? this.repartirDescargaProductoModo(ing.row, totalRestar, modoPref) : [];
              const tipos = ing.row ? this.tiposDe(ing.row) : [];
              const tieneCrudo = tipos.indexOf('crudo') >= 0;
              const tieneCocido = tipos.indexOf('cocido') >= 0;
              const stockCrudo = tieneCrudo ? Math.max(0, this.calcSaldoTipo(ing.row, 'crudo')) : 0;
              const stockCocido = tieneCocido ? Math.max(0, this.calcSaldoTipo(ing.row, 'cocido')) : 0;
              const stockTotal = this.redondear3(stockCrudo + stockCocido);
              const descargaCocido = this.redondear3(partes.filter((p) => p.tipo === 'cocido').reduce((a, p) => a + p.cantidad, 0));
              const descargaCrudo = this.redondear3(partes.filter((p) => p.tipo === 'crudo').reduce((a, p) => a + p.cantidad, 0));
              const modoEfectivo = descargaCocido > 0 ? 'cocido' : 'crudo';
              const partesTexto = partes.map((pt) => '−' + this.formatNum(pt.cantidad) + ' ' + (pt.tipo === 'cocido' ? 'Cocido' : 'Crudo') + ' (Queda ' + this.formatNum(pt.stockDespues) + ')').join(' · ');
              return {
                key: g.key + ':' + ing.relId,
                relId: ing.relId,
                rowId: ing.rowId,
                row: ing.row,
                rubro: ing.rubro,
                nombreProducto: ing.productoNombre,
                productoNombre: ing.productoNombre,
                cantidadPorPlato: ing.factor,
                factor: ing.factor,
                unidad: ing.unidad,
                nota: ing.complemento,
                corteLena: this.corteLenaDeVE(ing),
                complemento: ing.complemento,
                tieneCrudo,
                tieneCocido,
                soloCocido: !!(ing.row && ing.row.soloCocido),
                modoElegido: modoPref,
                modoEfectivo,
                stockCrudo,
                stockCocido,
                stockTotal,
                descargaCocido,
                descargaCrudo,
                textoDescarga: partesTexto,
                totalRestar: cantPlatos > 0 ? this.redondear3(cantPlatos * ing.factor) : ing.factor,
                stockResultanteTotal: this.redondear3(stockTotal - (cantPlatos > 0 ? cantPlatos * ing.factor : ing.factor)),
                partes: partes.map((pt) => Object.assign({}, pt, {
                  corte: (ing.row && (this.esFilaOctavo(ing.row) || this.esPlatoOctavo(ing.row) || this.corteLenaDeVE(ing))) ? corteElegido : ''
                }))
              };
            });
            const resumenReceta = ingredientes.map((i) => this.formatNum(i.factor) + ' ' + i.unidad + ' de ' + i.productoNombre).join(' + ');
            lista.push({
              key: g.key,
              nombre: g.nombre,
              familia: g.familia,
              resumenReceta,
              pideCorteOctavo: usaOctavo,
              pideCorteLena,
              pideSabores: !!(metaPlato.saboresPorPlato > 0 && ingredientes.some((i) => this.esIngredienteSaborVE(i))),
              saboresPorPlato: metaPlato.saboresPorPlato,
              sabores: ingredientes.filter((i) => this.esIngredienteSaborVE(i)).map((i) => ({
                rowId: i.rowId,
                nombre: String(i.nota || '').replace(/^sabor:\s*/i, '') || i.nombreProducto,
                stock: i.stockTotal
              })),
              usaOctavo,
              corteElegido,
              ingredientes
            });
          });
          // Ordenar: primero los platos con múltiples productos (como Arroz con pollo) y los seleccionados
          lista.sort((a, b) => {
            const ca = this.cantidadPlatoVentaEspecial(a.key) > 0 ? 1 : 0;
            const cb = this.cantidadPlatoVentaEspecial(b.key) > 0 ? 1 : 0;
            if (ca !== cb) return cb - ca;
            if (a.ingredientes.length !== b.ingredientes.length) return b.ingredientes.length - a.ingredientes.length;
            return a.nombre.localeCompare(b.nombre, 'es');
          });
          return lista;
        },

        cantidadPlatoVentaEspecial(platoKey) {
          return Number(this.ventaEspecial && this.ventaEspecial.cantidadesPlato && this.ventaEspecial.cantidadesPlato[platoKey]) || 0;
        },

        fijarCantidadPlatoVentaEspecial(platoKey, val) {
          const n = Math.max(0, Math.round(Number(val) || 0));
          const map = Object.assign({}, (this.ventaEspecial && this.ventaEspecial.cantidadesPlato) || {});
          if (n > 0) map[platoKey] = n;
          else delete map[platoKey];
          this.ventaEspecial.cantidadesPlato = map;
          const sab = Object.assign({}, (this.ventaEspecial.saboresPlato || {})[platoKey] || {});
          const elegidos = Object.keys(sab).filter((k) => Number(sab[k]) > 0);
          if (elegidos.length !== 1) return;
          let nombre = platoKey;
          ((this.config && this.config.relaciones) || []).forEach((rel) => {
            if (rel && this.norm(rel.plato) === platoKey) nombre = rel.plato;
          });
          if (this.metaPlatoVentaEspecial(nombre).saboresPorPlato !== 1) return;
          const todos = Object.assign({}, this.ventaEspecial.saboresPlato || {});
          todos[platoKey] = n > 0 ? { [elegidos[0]]: n } : {};
          this.ventaEspecial.saboresPlato = todos;
        },

        elegirSaborPlatoVE(platoKey, rowId) {
          const cant = Math.max(1, this.cantidadPlatoVentaEspecial(platoKey));
          if (!this.cantidadPlatoVentaEspecial(platoKey)) this.fijarCantidadPlatoVentaEspecial(platoKey, 1);
          const todos = Object.assign({}, this.ventaEspecial.saboresPlato || {});
          todos[platoKey] = { [rowId]: cant };
          this.ventaEspecial.saboresPlato = todos;
        },

        cortePlatoVentaEspecial(platoKey) {
          const c = this.ventaEspecial && this.ventaEspecial.cortePlato && this.ventaEspecial.cortePlato[platoKey];
          return c || 'piernas';
        },

        fijarCortePlatoVentaEspecial(platoKey, corte) {
          this.ventaEspecial.cortePlato = Object.assign({}, (this.ventaEspecial && this.ventaEspecial.cortePlato) || {}, { [platoKey]: corte });
        },

        modoIngredientePlatoVE(platoKey, rowOrId) {
          const row = typeof rowOrId === 'string' ? this.getRow(rowOrId) : rowOrId;
          if (!row || !row.id) return 'crudo';
          if (row.soloCocido) return 'cocido';
          if (!row.tieneCocido) return 'crudo';
          const k = platoKey + ':' + row.id;
          const m = this.ventaEspecial && this.ventaEspecial.modoIngredientePlato && this.ventaEspecial.modoIngredientePlato[k];
          return m || 'auto';
        },

        fijarModoIngredientePlatoVE(platoKey, rowId, modo) {
          const k = platoKey + ':' + rowId;
          this.ventaEspecial.modoIngredientePlato = Object.assign({}, (this.ventaEspecial && this.ventaEspecial.modoIngredientePlato) || {}, { [k]: modo });
        },

        resumenVentaEspecial() {
          const map = new Map();
          const operaciones = [];
          const acumular = (parte, origenLabel) => {
            if (!parte || !(parte.cantidad > 0)) return;
            const k = parte.rowId + '|' + parte.tipo + '|' + (parte.corte || '');
            const row = this.getRow(parte.rowId);
            const stockActual = row ? Math.max(0, this.calcSaldoTipo(row, parte.tipo)) : parte.stockActual;
            if (!map.has(k)) {
              map.set(k, {
                key: k,
                rowId: parte.rowId,
                rubro: parte.rubro,
                nombre: parte.productoNombre || parte.nombre,
                productoNombre: parte.productoNombre || parte.nombre,
                unidad: parte.unidad || 'unid',
                tipo: parte.tipo,
                corte: parte.corte ? (parte.corte === 'piernas' ? 'Pierna' : 'Pecho') : '',
                corteRaw: parte.corte || '',
                cantidad: 0,
                stockActual,
                stockResultante: stockActual,
                stockAntes: stockActual,
                stockDespues: stockActual,
                origenes: [],
                origenTexto: ''
              });
            }
            const item = map.get(k);
            item.cantidad = this.redondear3(item.cantidad + parte.cantidad);
            item.stockResultante = this.redondear3(item.stockActual - item.cantidad);
            item.stockDespues = item.stockResultante;
            if (origenLabel && item.origenes.indexOf(origenLabel) < 0) item.origenes.push(origenLabel);
            item.origenTexto = item.origenes.join(' · ');
            operaciones.push(Object.assign({}, parte, { origenLabel }));
          };

          // 1. Productos directos seleccionados
          const mapProd = (this.ventaEspecial && this.ventaEspecial.cantidadesProducto) || {};
          Object.keys(mapProd).forEach((rowId) => {
            const cant = Number(mapProd[rowId]) || 0;
            if (!(cant > 0)) return;
            const row = this.getRow(rowId);
            if (!row) return;
            const partes = this.previewDescargaProductoVentaEspecial(row);
            partes.forEach((pt) => {
              acumular(pt, 'Directo: ' + row.nombre);
            });
          });

          // 2. Platos vinculados seleccionados
          const mapPlatos = (this.ventaEspecial && this.ventaEspecial.cantidadesPlato) || {};
          if (Object.keys(mapPlatos).some((k) => Number(mapPlatos[k]) > 0)) {
            const relaciones = (this.config && Array.isArray(this.config.relaciones)) ? this.config.relaciones : [];
            Object.keys(mapPlatos).forEach((platoKey) => {
              const cantPlatos = Number(mapPlatos[platoKey]) || 0;
              if (!(cantPlatos > 0)) return;
              let nombrePlato = platoKey;
              relaciones.forEach((rel) => {
                if (!rel || this.norm(rel.plato) !== platoKey) return;
                nombrePlato = rel.plato;
                const row = rel.rubro ? this.filaDeRubroRelacion(rel.rubro) : null;
                if (!row || !row.id) return;
                const factor = Number(rel.cantidad) > 0 ? Number(rel.cantidad) : 1;
                const ingMini = { rowId: row.id, factor: factor, complemento: rel.complemento, nota: rel.complemento, productoNombre: row.nombre, rubro: rel.rubro, unidadNota: rel.unidadNota };
                const totalRestar = this.cantidadDescargaIngredienteVE(platoKey, nombrePlato, ingMini, cantPlatos);
                if (!(totalRestar > 0)) return;
                const modoPref = this.modoIngredientePlatoVE(platoKey, row.id);
                const partes = this.repartirDescargaProductoModo(row, totalRestar, modoPref);
                const pideCorte = this.esFilaOctavo(row) || this.esPlatoOctavo(row) || this.esPlatoOctavo({ nombre: nombrePlato }) || !!this.corteLenaDeVE(ingMini);
                const corte = pideCorte ? this.cortePlatoVentaEspecial(platoKey) : '';
                partes.forEach((pt) => {
                  acumular(
                    Object.assign({}, pt, { corte: (this.esFilaOctavo(row) || this.esPlatoOctavo(row) || this.corteLenaDeVE(ingMini)) ? corte : '' }),
                    nombrePlato + ' ×' + this.formatNum(cantPlatos)
                  );
                });
              });
            });
          }

          const items = Array.from(map.values());
          const totalUnidades = this.redondear3(items.reduce((a, it) => a + it.cantidad, 0));
          const totalCrudo = this.redondear3(items.filter((i) => i.tipo === 'crudo').reduce((a, i) => a + i.cantidad, 0));
          const totalCocido = this.redondear3(items.filter((i) => i.tipo === 'cocido').reduce((a, i) => a + i.cantidad, 0));
          const totalLineas = this.conteoProductosVentaEspecial() + this.conteoPlatosVinculadosVentaEspecial();
          return {
            items,
            operaciones,
            totalItems: items.length,
            totalLineas,
            totalCrudo,
            totalCocido,
            totalUnidades
          };
        },

        async apartarEvento(ev) {
          const n = Number(ev.apartar);
          if (!Number.isFinite(n) || n <= 0) {
            this.toastMessage = 'Escribe cuánto de ' + ev.origen + ' pasa a evento.';
            return;
          }
          const row = this.getRow(ev.origenId);
          if (!row || !row.id) {
            this.toastMessage = 'No está ' + ev.origen + ' en la hoja.';
            return;
          }
          try {
            await this.pasos([
              { rubro: ev.origenClave, tipo: 'crudo', cantidad: -n, motivo: 'Pasa a ' + ev.nombre },
              { rubro: ev.clave, tipo: 'cocido', cantidad: n, motivo: 'Sale de ' + ev.origen }
            ]);
          } catch (e) {
            this.toastMessage = e.message || 'No se guardó el pase a evento.';
            return;
          }
          row.transformacion = (Number(row.transformacion) || 0) + n;
          ev.disponible = (Number(ev.disponible) || 0) + n;
          ev.apartar = '';
          this.pulseRowTotal(row.id);
          this.anotarHistorial('transforma', ev.origen + ' → ' + ev.nombre, n);
          this.toastMessage = n + ' de ' + ev.origen + ' quedó en ' + ev.nombre + '.';
        },

        async aplicarVentaEspecial() {
          const resumen = this.resumenVentaEspecial();
          const lineasEvento = (this.eventos || []).filter((ev) => Number(ev.usar) > 0);
          if (!resumen.items.length && !lineasEvento.length) {
            this.toastMessage = 'Selecciona al menos un Producto o Plato vinculado para aplicar la Venta Especial.';
            return;
          }
          const avisoOpcion = this.avisoOpcionesVentaEspecial();
          if (avisoOpcion) {
            this.toastMessage = avisoOpcion;
            return;
          }
          for (const ev of lineasEvento) {
            const n = Number(ev.usar);
            if (!Number.isFinite(n) || n <= 0) continue;
            if (n > Number(ev.disponible)) {
              this.toastMessage = ev.nombre + ' solo tiene ' + ev.disponible + ' apartado.';
              return;
            }
          }
          this.ventaEspecial.guardando = true;
          const lote = this.loteVentaManual();
          const notaUsuario = String((this.ventaEspecial && this.ventaEspecial.motivo) || '').trim();
          try {
            const loteMovs = [];
            for (const item of resumen.items) {
              const origenTexto = item.origenes.join(' + ');
              const marcaCorte = item.corteRaw ? (' · ' + this.marcaCorte(item.corteRaw)) : '';
              const motivo = 'Venta especial'
                + (origenTexto ? (' · ' + origenTexto) : '')
                + marcaCorte
                + (notaUsuario ? (' · ' + notaUsuario) : '');
              loteMovs.push({
                rubro: item.rubro,
                tipo: item.tipo,
                cantidad: item.cantidad,
                motivo,
                clase: 'egreso',
                nombre: item.productoNombre + (origenTexto ? (' (' + origenTexto + ')') : ''),
                lote
              });
            }
            for (const ev of lineasEvento) {
              const n = Number(ev.usar);
              loteMovs.push({
                rubro: ev.clave, tipo: 'cocido', cantidad: n, motivo: 'Venta especial · ' + ev.nombre,
                clase: 'egreso', nombre: ev.nombre, lote
              });
            }
            await this.pasos(loteMovs);
            for (const ev of lineasEvento) {
              const n = Number(ev.usar);
              ev.disponible = (Number(ev.disponible) || 0) - n;
              ev.usar = '';
            }
            const totalDesc = resumen.items.map((i) => this.formatNum(i.cantidad) + ' ' + i.productoNombre + ' (' + (i.tipo === 'cocido' ? 'Cocido' : 'Crudo') + ')').join(', ');
            this.limpiarSeleccionVentaEspecial();
            this.ventaEspecialAbierta = false;
            this.playUiSound();
            this.toastMessage = totalDesc
              ? ('Descarga especial aplicada: −' + totalDesc + '.')
              : 'Descarga especial aplicada.';
            await this.cargarKardex();
          } catch (e) {
            this.toastMessage = e.message || 'No se pudo aplicar la venta especial.';
          } finally {
            this.ventaEspecial.guardando = false;
          }
        },

        // ===== Bloqueo de inventario =====
        abrirBloqueo() {
          const vigente = this.finBloqueoMs() !== null && !this.bloqueoVencidoAhora();
          const duracion = Object.assign({}, this.bloqueo.duracion, { modo: vigente ? 'mantener' : 'sin', preset: '' });
          this.bloqueo = Object.assign({}, this.bloqueo, { abierto: true, busqueda: '', duracion });
          this.bloqueoAhora = Date.now();
          clearInterval(this._relojBloqueo);
          // El reloj solo corre con el modal abierto; solo lo leen la cuenta regresiva y la fecha de fin.
          this._relojBloqueo = setInterval(() => { this.bloqueoAhora = Date.now(); }, 1000);
        },

        cerrarBloqueo() {
          clearInterval(this._relojBloqueo);
          this._relojBloqueo = null;
          this.bloqueo = Object.assign({}, this.bloqueo, { abierto: false });
        },

        // ----- Duración del bloqueo -----
        presetsBloqueo() {
          return [
            { id: '1h', nombre: '1 hora', ms: 3600000 },
            { id: '3h', nombre: '3 horas', ms: 3 * 3600000 },
            { id: '6h', nombre: '6 horas', ms: 6 * 3600000 },
            { id: 'turno', nombre: 'Fin del turno', ms: 0 },
            { id: '1d', nombre: '1 día', ms: 86400000 },
            { id: '3d', nombre: '3 días', ms: 3 * 86400000 },
            { id: '1s', nombre: '1 semana', ms: 7 * 86400000 },
            { id: '2s', nombre: '2 semanas', ms: 14 * 86400000 }
          ];
        },

        unidadesBloqueo() {
          return [
            { id: 'h', nombre: 'Horas', uno: 'hora', varios: 'horas', ms: 3600000, max: 72 },
            { id: 'd', nombre: 'Días', uno: 'día', varios: 'días', ms: 86400000, max: 60 },
            { id: 's', nombre: 'Semanas', uno: 'semana', varios: 'semanas', ms: 7 * 86400000, max: 12 }
          ];
        },

        // Próximo cierre del día operativo (04:00 Lima, UTC−5 fijo).
        finTurnoBloqueo(ms) {
          const limaYmd = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date(ms));
          let t = Date.parse(limaYmd + 'T04:00:00-05:00');
          while (t <= ms) t += 86400000;
          return t;
        },

        elegirModoBloqueo(modo, preset) {
          const d = Object.assign({}, this.bloqueo.duracion, { modo, preset: preset || '' });
          if (modo === 'fecha' && !d.fecha) {
            const base = new Date(Date.now() + 3 * 3600000);
            base.setMinutes(0, 0, 0);
            const pad = (n) => String(n).padStart(2, '0');
            d.fecha = base.getFullYear() + '-' + pad(base.getMonth() + 1) + '-' + pad(base.getDate()) + 'T' + pad(base.getHours()) + ':00';
          }
          this.bloqueo.duracion = d;
          this.bloqueoAhora = Date.now();
          if (this.soundEnabled) this.sonarVenta('filtro');
        },

        moverCantidadBloqueo(delta) {
          const u = this.unidadesBloqueo().find((x) => x.id === this.bloqueo.duracion.unidad) || this.unidadesBloqueo()[0];
          this.fijarCantidadBloqueo((Number(this.bloqueo.duracion.cantidad) || 0) + delta, u);
        },

        fijarCantidadBloqueo(valor, unidad) {
          const u = unidad || this.unidadesBloqueo().find((x) => x.id === this.bloqueo.duracion.unidad) || this.unidadesBloqueo()[0];
          const n = Math.min(u.max, Math.max(1, Math.round(Number(valor) || 1)));
          this.bloqueo.duracion = Object.assign({}, this.bloqueo.duracion, { modo: 'custom', cantidad: n });
        },

        fijarUnidadBloqueo(id) {
          const u = this.unidadesBloqueo().find((x) => x.id === id);
          if (!u) return;
          const n = Math.min(u.max, Math.max(1, Number(this.bloqueo.duracion.cantidad) || 1));
          this.bloqueo.duracion = Object.assign({}, this.bloqueo.duracion, { modo: 'custom', unidad: id, cantidad: n });
        },

        // Fin guardado, en ms. Acepta la hora suelta "HH:MM" de la versión anterior (se lee como el próximo HH:MM del día operativo).
        finBloqueoMs(hasta, desde) {
          const s = String(hasta === undefined ? (this.bloqueo.hasta || '') : (hasta || '')).trim();
          if (!s) return null;
          const hm = s.match(/^(\d{1,2}):(\d{2})$/);
          if (hm) {
            const ref = Date.parse(desde || this.bloqueo.desde || '') || Date.now();
            const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date(ref));
            let t = Date.parse(ymd + 'T' + hm[1].padStart(2, '0') + ':' + hm[2] + ':00-05:00');
            if (t <= ref) t += 86400000;
            return t;
          }
          const t = Date.parse(s);
          return Number.isNaN(t) ? null : t;
        },

        bloqueoVencidoAhora() {
          const fin = this.finBloqueoMs();
          // Lee el reloj del modal para que la vista cambie sola al llegar la hora de fin.
          const ahora = Math.max(Date.now(), this.bloqueoAhora || 0);
          return fin !== null && ahora >= fin;
        },

        // Fin que se guardará al pulsar Aplicar (se recalcula con el reloj mientras el modal está abierto).
        finBloqueoElegido() {
          const d = this.bloqueo.duracion || {};
          const ahora = this.bloqueoAhora || Date.now();
          if (d.modo === 'sin') return null;
          if (d.modo === 'mantener') return this.finBloqueoMs();
          if (d.modo === 'preset') {
            const p = this.presetsBloqueo().find((x) => x.id === d.preset);
            if (!p) return null;
            return p.id === 'turno' ? this.finTurnoBloqueo(ahora) : ahora + p.ms;
          }
          if (d.modo === 'custom') {
            const u = this.unidadesBloqueo().find((x) => x.id === d.unidad) || this.unidadesBloqueo()[0];
            return ahora + (Number(d.cantidad) || 1) * u.ms;
          }
          if (d.modo === 'fecha') {
            const t = Date.parse(d.fecha || '');
            return Number.isNaN(t) ? null : t;
          }
          return null;
        },

        textoDuracionElegida() {
          const d = this.bloqueo.duracion || {};
          if (d.modo === 'sin') return 'Sin límite';
          if (d.modo === 'mantener') return this.bloqueo.duracionTexto || 'El fin ya guardado';
          if (d.modo === 'preset') {
            const p = this.presetsBloqueo().find((x) => x.id === d.preset);
            return p ? p.nombre : '';
          }
          if (d.modo === 'custom') {
            const u = this.unidadesBloqueo().find((x) => x.id === d.unidad) || this.unidadesBloqueo()[0];
            const n = Number(d.cantidad) || 1;
            return n + ' ' + (n === 1 ? u.uno : u.varios);
          }
          if (d.modo === 'fecha') return 'Hasta una fecha';
          return '';
        },

        formatoFinBloqueo(ms) {
          if (ms === null || ms === undefined) return '';
          return new Date(ms).toLocaleString('es-PE', { timeZone: 'America/Lima', weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
        },

        // "2 d 05:12:33" o "05:12:33".
        cuentaRegresivaBloqueo(ms) {
          if (ms === null || ms === undefined) return '';
          let s = Math.max(0, Math.floor((ms - (this.bloqueoAhora || Date.now())) / 1000));
          const d = Math.floor(s / 86400); s -= d * 86400;
          const h = Math.floor(s / 3600); s -= h * 3600;
          const m = Math.floor(s / 60); s -= m * 60;
          const pad = (n) => String(n).padStart(2, '0');
          return (d ? d + ' d ' : '') + pad(h) + ':' + pad(m) + ':' + pad(s);
        },

        // Estado del cronómetro para la vista: fin, lo que falta y la fracción que queda (anillo).
        relojBloqueo() {
          const fin = this.finBloqueoElegido();
          const ahora = this.bloqueoAhora || Date.now();
          const d = this.bloqueo.duracion || {};
          if (fin === null) return { fin: null, valido: d.modo === 'sin', fraccion: 1, falta: '', vencido: false };
          const vencido = fin <= ahora;
          let fraccion = 1;
          if (d.modo === 'mantener') {
            const inicio = Date.parse(this.bloqueo.desde || '');
            if (!Number.isNaN(inicio) && fin > inicio) fraccion = Math.max(0, Math.min(1, (fin - ahora) / (fin - inicio)));
          }
          return { fin, valido: !vencido, fraccion: vencido ? 0 : fraccion, falta: this.cuentaRegresivaBloqueo(fin), vencido };
        },

        // ----- Motivo (opcional) -----
        motivosSugeridosBloqueo() {
          return ['Evento', 'Se acabó', 'Calidad', 'Pedido especial', 'Mantenimiento', 'Falta insumo'];
        },

        usarMotivoBloqueo(texto) {
          const actual = String(this.bloqueo.motivo || '').trim();
          if (actual.toLowerCase().indexOf(texto.toLowerCase()) !== -1) return;
          this.bloqueo.motivo = (actual ? actual + ' · ' + texto : texto).slice(0, 120);
          this.$nextTick(() => { const el = this.$refs && this.$refs.motivoBloqueo; if (el) el.focus(); });
        },

        // Pecho, Pierna y Octavo de pollo no se reservan como pieza: se reservan y bloquean sus platos.
        gruposBloqueoPorPlato() {
          return ['pechuga', 'pierna', 'octavo_pollo'];
        },

        // Filas que no admiten reserva ni bloqueo propio (Pollo fresco + los grupos por plato).
        esBloqueable(id) {
          return id !== 'pollo_fresco' && this.gruposBloqueoPorPlato().indexOf(id) === -1;
        },

        itemBloqueo(row, extra) {
          const tipos = this.tiposDe(row);
          return Object.assign({
            kind: 'fila',
            id: row.id,
            nombre: row.nombre,
            unidad: row.unidad || 'unid',
            grupo: this.getGroupName(row.grupo),
            tipos,
            crudo: this.redondear3(this.saldoRealColumnaTipo(row, 'crudo')),
            cocido: this.redondear3(this.saldoRealColumnaTipo(row, 'cocido')),
            stock: this.redondear3(this.saldoRealColumna(row))
          }, extra || {});
        },

        // Lista plana del modal: primero los cuadros de Pecho / Pierna / Octavo con sus platos, luego el resto.
        listaBloqueo() {
          const q = this.norm(this.bloqueo.busqueda || '').trim();
          const out = [];
          const enGrupo = new Set();
          this.gruposBloqueoPorPlato().forEach((gid) => {
            const padre = this.filaReal(gid);
            if (!padre) return;
            const hijos = this.filasTransformacionDe(padre).filter((h) => h && this.esBloqueable(h.id) && this.claveDeFila[h.id]);
            hijos.forEach((h) => enGrupo.add(h.id));
            if (!hijos.length) return;
            const coincideGrupo = !q || this.norm(padre.nombre).includes(q);
            const visibles = coincideGrupo ? hijos : hijos.filter((h) => this.norm(h.nombre).includes(q));
            if (!visibles.length) return;
            out.push({ kind: 'grupo', id: gid, nombre: padre.nombre, unidad: padre.unidad || 'unid', stock: this.quedaGrupo(padre), cuantos: hijos.length });
            visibles.forEach((h) => out.push(this.itemBloqueo(h, { enGrupo: true, grupoNombre: padre.nombre })));
          });
          const sueltas = (this.rows || [])
            .filter((r) => r && r.id && this.claveDeFila[r.id] && this.esBloqueable(r.id) && !enGrupo.has(r.id))
            .filter((r) => !q || this.norm(r.nombre).includes(q))
            .map((r) => this.itemBloqueo(r))
            .sort((a, b) => b.stock - a.stock || String(a.nombre).localeCompare(String(b.nombre), 'es'))
            .slice(0, 60);
          return out.concat(sueltas);
        },

        platosBloqueo() {
          const q = this.norm(this.bloqueo.busqueda || '').trim();
          return (this.platosCarta || [])
            .filter((p) => p && p.nombre && (!q || this.norm(p.nombre).includes(q)))
            .slice(0, 60);
        },

        // Solo lectura, para la plantilla. Crear la línea mientras se pinta escribía estado reactivo
        // en cada fila de la lista (60 escrituras por pintado) y volvía a disparar el pintado.
        verLineaBloqueo(key) {
          return (this.bloqueo.lineas && this.bloqueo.lineas[key]) || { bloqueado: false, reserva: 0, reservaCrudo: 0, reservaCocido: 0 };
        },

        reservaLineaTipo(key, tipo) {
          const l = this.verLineaBloqueo(key);
          return Math.max(0, Number(tipo === 'cocido' ? l.reservaCocido : l.reservaCrudo) || 0);
        },

        // Línea guardada → forma actual. Una reserva vieja sin tipo cuenta como crudo.
        normalizarLineaBloqueo(l) {
          const tieneTipos = l && (l.reservaCrudo !== undefined || l.reservaCocido !== undefined);
          const crudo = Math.max(0, Number(tieneTipos ? l.reservaCrudo : (l && l.reserva)) || 0);
          const cocido = Math.max(0, Number(tieneTipos ? l.reservaCocido : 0) || 0);
          return { bloqueado: !!(l && l.bloqueado), reservaCrudo: crudo, reservaCocido: cocido, reserva: this.redondear3(crudo + cocido), nombre: (l && l.nombre) || '' };
        },

        lineaBloqueo(key) {
          if (!this.bloqueo.lineas[key]) this.bloqueo.lineas[key] = { bloqueado: false, reserva: 0, reservaCrudo: 0, reservaCocido: 0 };
          return this.bloqueo.lineas[key];
        },

        alternarBloqueo(key) {
          const l = this.lineaBloqueo(key);
          l.bloqueado = !l.bloqueado;
          this.bloqueo.lineas = Object.assign({}, this.bloqueo.lineas);
        },

        fijarReservaBloqueo(key, val, tipo) {
          const l = this.lineaBloqueo(key);
          const n = Math.max(0, Number(val) || 0);
          if (tipo === 'cocido') l.reservaCocido = n;
          else l.reservaCrudo = n;
          l.reserva = this.redondear3((Number(l.reservaCrudo) || 0) + (Number(l.reservaCocido) || 0));
          this.bloqueo.lineas = Object.assign({}, this.bloqueo.lineas);
        },

        // Pasada la hora de fin, el bloqueo y las reservas dejan de contar (igual que en el servidor).
        productoBloqueado(id) {
          if (!this.esBloqueable(id) || this.bloqueoVencidoAhora()) return false;
          const l = this.bloqueo.lineas && this.bloqueo.lineas['p:' + id];
          return !!(l && l.bloqueado);
        },

        // Reserva de esa fila. Con tipo, solo la del crudo o la del cocido; sin tipo, la suma.
        reservaDe(id, tipo) {
          if (!this.esBloqueable(id) || this.bloqueoVencidoAhora()) return 0;
          const l = this.bloqueo.lineas && this.bloqueo.lineas['p:' + id];
          if (!l) return 0;
          if (tipo === 'cocido') return Math.max(0, Number(l.reservaCocido) || 0);
          if (tipo === 'crudo') return Math.max(0, Number(l.reservaCrudo !== undefined ? l.reservaCrudo : l.reserva) || 0);
          return Math.max(0, Number(l.reserva) || 0);
        },

        aplicarLineasBloqueo(cuerpo) {
          const lineas = {};
          (cuerpo && cuerpo.lineas || []).forEach((l) => {
            if (!l || !l.id) return;
            const key = (l.tipo === 'plato' ? 'c:' : 'p:') + l.id;
            lineas[key] = this.normalizarLineaBloqueo(l);
          });
          const hasta = (cuerpo && cuerpo.hasta) || '';
          const desde = (cuerpo && cuerpo.desde) || '';
          const fin = this.finBloqueoMs(hasta, desde);
          this.bloqueo = Object.assign({}, this.bloqueo, {
            motivo: (cuerpo && cuerpo.motivo) || '',
            hasta: fin === null ? '' : new Date(fin).toISOString(),
            desde,
            duracionTexto: (cuerpo && cuerpo.duracion) || '',
            vencido: fin !== null && Date.now() >= fin,
            lineas
          });
        },

        cargarBloqueoLocal() {
          try {
            const raw = localStorage.getItem('inventario-bloqueo');
            if (raw) this.aplicarLineasBloqueo(JSON.parse(raw));
          } catch (e) {}
        },

        async cargarBloqueo() {
          try {
            const data = await this.api('/inventario/bloqueo');
            const localTiene = Object.keys(this.bloqueo.lineas || {}).length > 0;
            if (data && Array.isArray(data.lineas) && (data.lineas.length || !localTiene)) {
              this.aplicarLineasBloqueo(data);
              try { localStorage.setItem('inventario-bloqueo', JSON.stringify({ motivo: data.motivo || '', hasta: data.hasta || '', desde: data.desde || '', duracion: data.duracion || '', lineas: data.lineas })); } catch (e) {}
            }
          } catch (e) {}
        },

        cuerpoBloqueo() {
          const lineas = [];
          Object.keys(this.bloqueo.lineas || {}).forEach((key) => {
            const l = this.bloqueo.lineas[key];
            if (!l || (!l.bloqueado && !(Number(l.reserva) > 0))) return;
            const tipo = key.indexOf('c:') === 0 ? 'plato' : 'producto';
            const id = key.slice(2);
            // Pollo fresco, Pecho, Pierna y Octavo no se guardan: van por plato.
            if (tipo === 'producto' && !this.esBloqueable(id)) return;
            let nombre = l.nombre || '';
            if (tipo === 'producto') {
              const row = this.filaReal(id);
              if (row && row.nombre) nombre = row.nombre;
            } else {
              const p = (this.platosCarta || []).find((x) => x.clave === id);
              if (p) nombre = p.nombre || nombre;
            }
            const n = this.normalizarLineaBloqueo(l);
            if (tipo === 'plato') { n.reservaCrudo = 0; n.reservaCocido = 0; n.reserva = 0; }
            if (!n.bloqueado && !(n.reserva > 0)) return;
            lineas.push({ tipo, id, nombre, bloqueado: n.bloqueado, reserva: n.reserva, reservaCrudo: n.reservaCrudo, reservaCocido: n.reservaCocido });
          });
          // El cronómetro arranca al aplicar: el fin se calcula con la hora de este clic.
          this.bloqueoAhora = Date.now();
          const modo = (this.bloqueo.duracion && this.bloqueo.duracion.modo) || 'sin';
          const fin = this.finBloqueoElegido();
          const mantener = modo === 'mantener';
          return {
            motivo: String(this.bloqueo.motivo || '').trim(),
            hasta: fin === null ? '' : new Date(fin).toISOString(),
            desde: fin === null ? '' : (mantener && this.bloqueo.desde ? this.bloqueo.desde : new Date().toISOString()),
            duracion: fin === null ? '' : (mantener ? (this.bloqueo.duracionTexto || '') : this.textoDuracionElegida()),
            lineas
          };
        },

        async aplicarBloqueo() {
          const r = this.relojBloqueo();
          if (this.bloqueo.duracion.modo === 'fecha' && !r.valido) {
            this.toastMessage = 'Elige una fecha y hora de fin que todavía no haya pasado.';
            return;
          }
          const cuerpo = this.cuerpoBloqueo();
          try { localStorage.setItem('inventario-bloqueo', JSON.stringify(cuerpo)); } catch (e) {}
          try {
            const data = await this.api('/inventario/bloqueo', { method: 'PUT', body: JSON.stringify(cuerpo) });
            this.aplicarLineasBloqueo(data);
            this.cerrarBloqueo();
            const fin = this.finBloqueoMs();
            this.toastMessage = fin === null
              ? 'Bloqueo aplicado sin límite. Los platos bloqueados salen de la carta de los mozos.'
              : 'Bloqueo aplicado hasta ' + this.formatoFinBloqueo(fin) + '. Después vuelve todo solo a la carta.';
            if (this.soundEnabled) this.sonarVenta('abrir');
          } catch (e) {
            this.aplicarLineasBloqueo(cuerpo);
            this.toastMessage = 'El bloqueo quedó en este navegador. No se pudo guardar en el servidor.';
          }
        },

        resumenBloqueo() {
          const todas = this.bloqueo.lineas || {};
          const lineas = Object.keys(todas)
            .filter((k) => k.indexOf('p:') !== 0 || this.esBloqueable(k.slice(2)))
            .map((k) => todas[k]);
          return {
            bloqueados: lineas.filter((l) => l.bloqueado).length,
            reservas: lineas.filter((l) => Number(l.reserva) > 0).length
          };
        },

        initSocket() {
          if (typeof io === 'undefined') return;
          const socket = io('/admin', { auth: { token: this.token() }, transports: ['websocket', 'polling'] });
          this._socket = socket;
          let espera = null;
          let entra = false;
          const refrescar = (payload) => {
            if (this.periodoIncluyeDia(this.diaDeEventoInventario(payload))) entra = true;
            clearTimeout(espera);
            espera = setTimeout(() => {
              if (!entra) return;
              entra = false;
              if (document.hidden) {
                this._kardexPendiente = true;
                return;
              }
              this.cargarKardex();
            }, 800);
          };
          socket.on('inventario:alerta', (payload) => {
            if (Date.now() < (this._ignorarAlertaHasta || 0)) return;
            refrescar(payload);
          });
          socket.on('inventario:stock-actualizado', () => {
            if (this.tabConfig === 'mozos') this.cargarConfigStockMozos();
            if (this.tabConfig === 'cocina') this.cargarConfigStockCocina();
            this.refrescarReporteDiaSiAbierto();
          });
          const eventos = [
            'nueva-comanda',
            'comanda-actualizada',
            'reportes:boucher-nuevo',
            'reportes:comanda-nueva',
            'reportes:comanda-eliminada',
            'comanda-eliminada',
            'comanda-anulada',
            'plato-anulado',
            'ticket-eliminado',
            'ticket-actualizado',
            'comanda-aprobada'
          ];
          eventos.forEach((ev) => socket.on(ev, refrescar));
          socket.on('connect', () => {
            if (this._socketConectado) {
              this.cargarKardex();
            } else if (this._precargaKardexUsada && Date.now() - (this._precargaKardexPedidaEn || 0) > 1500) {
              this.cargarKardex();
            }
            this._precargaKardexUsada = false;
            this._socketConectado = true;
          });
          document.addEventListener('visibilitychange', () => {
            if (document.hidden || !this._kardexPendiente) return;
            this._kardexPendiente = false;
            if (this.periodoIncluyeDia(this.ymdOperativo())) this.cargarKardex();
          });
        },

        initSoundClip() {},

        playUiSound() {
          if (!this.soundEnabled) return;
          try {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (!Ctx) return;
            if (!this._audioCtx) this._audioCtx = new Ctx();
            const ctx = this._audioCtx;
            if (ctx.state === 'suspended') ctx.resume();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(660, ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.05);
            gain.gain.setValueAtTime(0.0001, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.11);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.12);
          } catch (e) {}
        },

        toggleSound() {
          this.soundEnabled = !this.soundEnabled;
          if (this.soundEnabled) {
            this.playUiSound();
          }
        },

        // Activa la transición fluida de color de fondo sobre oro (#d4af37) + scale-up
        pulseRowTotal(rowId) {
          this.updatedRows[rowId] = true;
          setTimeout(() => {
            this.updatedRows[rowId] = false;
          }, 540);
        },

        // Alterna la apertura de un grupo activando el staggered fade-in en sus filas hijas
        toggleGroup(group) {
          group.open = !group.open;
          if (group.open) {
            group.staggerKey = (group.staggerKey || 1) + 1;
          }
          if (group && group.id === 'pachamancas') this.tocarHoja();
        },

        toggleNodo(node) {
          if (!node) return;
          node.open = !node.open;
          this.tocarHoja();
        },

        indiceFilas() {
          const rows = this.rows || [];
          if (this._indiceFilas && this._indiceRev === (this._revHoja || 0) && this._indiceLen === rows.length) return this._indiceFilas;
          const map = new Map();
          for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            if (row && row.id) map.set(row.id, row);
          }
          this._indiceFilas = map;
          this._indiceRev = this._revHoja || 0;
          this._indiceLen = rows.length;
          return map;
        },

        tocarHoja() {
          this._revHoja = (this._revHoja || 0) + 1;
        },

        claveVistaHoja() {
          const rows = this.rows || [];
          let venta = 0;
          if (this.ordenHoja === 'cantidad') {
            for (let i = 0; i < rows.length; i++) {
              venta += Number(rows[i] && rows[i].venta) || 0;
              venta += Number(rows[i] && rows[i].ventaCocido) || 0;
            }
          }
          return [this.busqueda || '', this.ordenHoja || '', this.filtroCategoria || '', this._revHoja || 0, rows.length, venta, this.mostrarPatoFresco ? '1' : '0', this.mostrarPolloFresco ? '1' : '0', this.filaReveladaTabla].join('\u0001');
        },

        filasPollo(raiz, troncoDesde, troncoHasta) {
          const q = (this.busqueda || '').trim().toLowerCase();
          const vistaPacha = this.vistaPachamanca();
          const out = [];
          const porId = this.indiceFilas();
          const nombreDe = (node, row) => node.nombre || (row && row.nombre) || '';
          const filaReal = (id) => porId.get(id) || null;
          const coincide = (node) => {
            const row = filaReal(node.id);
            if (vistaPacha) {
              if (row && this.filaPachamanca(row) && this.matchesSearch(row)) return true;
              return (node.children || []).some(coincide);
            }
            if (!row) return false;
            if (!q) return true;
            if (nombreDe(node, row).toLowerCase().includes(q)) return true;
            if (this.matchesSearch(row)) return true;
            return (node.children || []).some(coincide);
          };

          const walk = (node, depth, ancestorsOpen, branchGroup, padreOrden) => {
            if (node.plato) return;
            if (!coincide(node)) return;
            const row = filaReal(node.id);
            if (!row) return;
            if (this.filtroCategoria === 'todos' && this.filaPachamanca(row)) return;
            const key = node.alias || node.id;
            const currentBranch = depth === 0 ? 'root' : (depth === 1 ? key : branchGroup);
            const mostrar = !vistaPacha || this.filaPachamanca(row);
            const visible = vistaPacha ? true : Boolean(ancestorsOpen || q);
            const hijosVisibles = (node.children || []).filter((ch) => !ch.plato);

            const enTabla = this.filaTablaVisible(row);
            if (mostrar && enTabla) {
              out.push({
                key: key,
                row: row,
                depth: depth,
                hasChildren: vistaPacha ? false : hijosVisibles.length > 0,
                node: node,
                padreOrden,
                nombre: nombreDe(node, row),
                branchGroup: currentBranch,
                visible: visible,
                connectUp: false,
                connectDown: false,
                trunkStartPolloFresco: false,
                trunkPassThrough: false,
                trunkEndPierna: false,
                connectorTitle: ''
              });
            }

            const nextOpen = mostrar ? (ancestorsOpen && (Boolean(node.open) || !enTabla)) : true;
            let hijos = node.children || [];
            if (this.ordenHoja === 'cantidad' || this.ordenHoja === 'nombre' || this.ordenHoja === 'personalizado') {
              hijos = hijos.slice().sort((a, b) => {
                const na = String(a.nombre || a.id);
                const nb = String(b.nombre || b.id);
                if (this.ordenHoja === 'personalizado') return this.indiceOrdenPersonal(a.id) - this.indiceOrdenPersonal(b.id);
                if (this.ordenHoja === 'nombre') return na.localeCompare(nb, 'es');
                const va = Number((filaReal(a.id) || {}).venta) || 0;
                const vb = Number((filaReal(b.id) || {}).venta) || 0;
                return vb - va || na.localeCompare(nb, 'es');
              });
            }
            hijos.forEach((ch) => walk(ch, depth + 1, nextOpen, currentBranch, node.id));
          };

          walk(raiz || this.arbolPollo, 0, true, 'root');

          // Calculamos los conectores de círculos únicamente sobre las filas visibles y relacionadas
          const visibles = out.filter((item) => item.visible);
          const idxPolloFresco = visibles.findIndex((x) => x.key === (troncoDesde || 'pollo_fresco'));
          const idxPierna = visibles.findIndex((x) => x.key === (troncoHasta || 'pierna'));
          const hayRamaPechuga = visibles.some((x) => x.branchGroup === 'pechuga' && x.key !== 'pechuga');
          const hasTrunkPolloToPierna = hayRamaPechuga && idxPolloFresco !== -1 && idxPierna !== -1 && idxPierna > idxPolloFresco;

          visibles.forEach((curr, idx) => {
            const prev = idx > 0 ? visibles[idx - 1] : null;
            const next = idx < visibles.length - 1 ? visibles[idx + 1] : null;

            const isPiernaStartAfterPechuga =
              hayRamaPechuga && curr.key === 'pierna' && prev !== null && prev.branchGroup === 'pechuga';
            const isLastPechugaBeforePierna =
              hayRamaPechuga && next !== null && next.key === 'pierna' && curr.branchGroup === 'pechuga';

            const raizKey = troncoDesde || 'pollo_fresco';
            let connectUp = false;
            if (prev !== null && !isPiernaStartAfterPechuga) {
              if (!hayRamaPechuga || curr.branchGroup === prev.branchGroup || prev.key === raizKey) {
                connectUp = true;
              }
            }

            let connectDown = false;
            if (next !== null && !isLastPechugaBeforePierna) {
              if (!hayRamaPechuga || curr.branchGroup === next.branchGroup || curr.key === raizKey) {
                connectDown = true;
              }
            }

            curr.connectUp = connectUp;
            curr.connectDown = connectDown;
            curr.trunkStartPolloFresco = hasTrunkPolloToPierna && idx === idxPolloFresco;
            curr.trunkPassThrough = hasTrunkPolloToPierna && idx > idxPolloFresco && idx < idxPierna;
            curr.trunkEndPierna = hasTrunkPolloToPierna && idx === idxPierna;

            const parts = [];
            if (connectUp && prev) parts.push('↑ ' + prev.nombre);
            if (connectDown && next) parts.push('↓ ' + next.nombre);
            if (curr.trunkStartPolloFresco && raizKey === 'pollo_fresco') parts.push('↳ Troncal a Pierna de Pollo');
            if (curr.trunkEndPierna && raizKey === 'pollo_fresco') parts.push('↰ Conectado desde Pollo fresco');
            curr.connectorTitle = parts.length ? ('Conectado con: ' + parts.join(' · ')) : 'Fin de rama (no conecta con otra familia)';
          });

          return out;
        },

        filasDeGrupo(group) {
          const firma = this.claveVistaHoja() + '|' + group.id + '|' + (group.open ? 1 : 0);
          if (!this._filasGrupo) this._filasGrupo = new Map();
          const hit = this._filasGrupo.get(group.id);
          if (hit && hit.firma === firma) return hit.list;
          const list = this.armarFilasDeGrupo(group);
          for (let i = 0; i < list.length; i++) list[i].enGrupo = true;
          this._filasGrupo.set(group.id, { firma, list });
          return list;
        },

        armarFilasDeGrupo(group) {
          let list;
          if (group.id === 'pollo') {
            list = this.filasPollo();
          } else {
            const raiz = this.arbolesGrupo[group.id];
            if (raiz) {
              const hijos = raiz.children || [];
              const hasta = hijos.length > 1 ? (hijos[hijos.length - 1].alias || hijos[hijos.length - 1].id) : '';
              list = this.filasPollo(raiz, raiz.id, hasta);
            } else if (this.bosquesGrupo[group.id]) {
              const nodos = this.ordenarNodos(this.bosquesGrupo[group.id]);
              list = nodos.flatMap((nodo) => this.filasPollo(nodo, nodo.id, ''));
            } else {
              list = this.filasPlanasDeGrupo(group);
            }
          }
          return this.completarFilasDeGrupo(group, list || []);
        },

        filasPlanasDeGrupo(group) {
          const rows = this.getFilteredRowsByGroup(group.id);
          return rows.map((row, idx) => {
            const prev = idx > 0 ? rows[idx - 1] : null;
            const next = idx < rows.length - 1 ? rows[idx + 1] : null;
            const connectUp = idx > 0;
            const connectDown = idx < rows.length - 1;
            const parts = [];
            if (connectUp && prev) parts.push('↑ ' + prev.nombre);
            if (connectDown && next) parts.push('↓ ' + next.nombre);
            return {
              key: row.id,
              row: row,
              depth: 1,
              hasChildren: false,
              node: null,
              nombre: row.nombre,
              visible: Boolean(group.open || (this.busqueda || '').trim() !== '' || this.vistaPachamanca()),
              connectUp: connectUp,
              connectDown: connectDown,
              trunkStartPolloFresco: false,
              trunkPassThrough: false,
              trunkEndPierna: false,
              connectorTitle: parts.length ? ('Grupo ' + group.nombre + ': ' + parts.join(' · ')) : group.nombre
            };
          });
        },

        completarFilasDeGrupo(group, list) {
          const vistos = new Set();
          (list || []).forEach((item) => {
            if (item && item.row && item.row.id) vistos.add(item.row.id);
          });
          const extra = this.getFilteredRowsByGroup(group.id).filter((row) => row && !vistos.has(row.id) && this.filaTablaVisible(row));
          if (!extra.length) return list;
          return list.concat(extra.map((row) => ({
            key: row.id,
            row: row,
            depth: 1,
            hasChildren: false,
            node: null,
            nombre: row.nombre,
            visible: Boolean(group.open || (this.busqueda || '').trim() !== '' || this.vistaPachamanca()),
            connectUp: false,
            connectDown: false,
            trunkStartPolloFresco: false,
            trunkPassThrough: false,
            trunkEndPierna: false,
            connectorTitle: group.nombre
          })));
        },

        expandAllGroups(state) {
          this.tableGroups.forEach(g => {
            g.open = state;
            if (state) g.staggerKey = (g.staggerKey || 1) + 1;
          });
          const walk = (node) => {
            node.open = state;
            (node.children || []).forEach(walk);
          };
          walk(this.arbolPollo);
          Object.keys(this.arbolesGrupo).forEach((id) => walk(this.arbolesGrupo[id]));
          Object.keys(this.bosquesGrupo).forEach((id) => this.bosquesGrupo[id].forEach(walk));
          this.tocarHoja();
        },

        textoRend(obtenido, ingresado) {
          const o = Number(obtenido) || 0;
          const i = Number(ingresado) || 0;
          if (!i) return String(o);
          return o + ' / ' + i;
        },

        anotarHistorial(tipo, detalle, cantidad) {
          this.historialLocal.unshift({
            tipo: tipo,
            que: tipo === 'transforma' ? 'Transformación' : tipo,
            detalle: detalle,
            cantidad: cantidad,
            fecha: this.ymdOperativo()
          });
          this.historialLocal = this.historialLocal.slice(0, 30);
        },

        historialCorto(tipo) {
          if (tipo === 'transforma') return this.historialHoy();
          return this.historialLocal.filter((h) => h.tipo !== 'transforma');
        },

        historialHoy() {
          const hoy = this.ymdOperativo();
          return this.historialLocal.filter((h) => h.tipo === 'transforma' && h.fecha === hoy);
        },

        cuadrosCrudo() {
          const fila = (id, nombre) => {
            const row = this.getRow(id);
            if (!row) return null;
            const cocido = Number(row.cocido) || 0;
            const crudo = Number(row.crudo) || 0;
            return {
              id: id,
              nombre: nombre || row.nombre,
              anterior: Math.max(0, Number(row.saldoAnterior) || 0),
              cocido: cocido,
              crudo: crudo,
              tieneCocido: row.tieneCocido === true,
              total: cocido + crudo,
              final: this.saldoRealColumna(row)
            };
          };
          const cuadro = (nombre, pares) => ({
            nombre: nombre,
            filas: pares.map((p) => fila(p[0], p[1])).filter(Boolean)
          });
          return [
            cuadro('Pachamanca', [['pollo_pachamanca', 'Pollo pachamanca pierna'], ['cerdo_pachamanca', 'Cerdo pachamanca'], ['carnero_pachamanca', 'Carnero pachamanca'], ['carne_pachamanca', 'Carne Pachamanca']]),
            cuadro('Pollo', [
              ['pollo_fresco', 'Pollo fresco'],
              ['pechuga', 'Pecho de Pollo'],
              ['pollo_lena', 'Pecho a la Leña'],
              ['pierna', 'Pierna de Pollo']
            ]),
            cuadro('Pescados', [['mariscos', 'Mariscos'], ['trucha_entera', 'Trucha entera'], ['filete_trucha', 'Filete de trucha'], ['pieza_pescado', 'Pieza de pescado']]),
            cuadro('Panceta', [['panceta', 'Panceta'], ['trozo_panceta', 'Pieza de panceta']]),
            cuadro('Carnes', [['carne_bistec', 'Carne Bistec'], ['lomo_fino', 'Lomo Fino'], ['carne_guiso', 'Seco de Res']]),
            cuadro('Arroz', [['arroz', 'Arroz crudo'], ['arroz_blanco', 'Arroz blanco'], ['arroz_verde', 'Arroz verde + Pato'], ['arroz_beata', 'Arroz Beata'], ['arroz_rio_lindo', 'Arroz Rio lindo']]),
            cuadro('Pato', [['pato_fresco', 'Pato fresco'], ['pechuga_pato', 'Pecho de Pato'], ['pierna_pato', 'Pierna de pato']]),
            cuadro('Pota', [['pieza_pota', 'Pieza de pota']]),
            cuadro('Guarnición', [['papas', 'Papas'], ['tamal_chancho', 'Tamal de chancho'], ['tamal_pollo', 'Tamal de pollo'], ['humita', 'Humita'], ['yuca', 'Yuca']]),
            cuadro('Carta', [['delicias', 'Delicias'], ['helados', 'Helados'], ['hotdog', 'Hotdog'], ['frugos_15', 'Frugos 1.5L'], ['pizza_30', 'Pizza grande 30x30'], ['pizza_20', 'Pizza 20x20']])
          ].filter((c) => c.filas.length);
        },

        sincronizarIngresoDesdeCrudo(row) {
          if (!row || !row.id) return;
          const total = Number(row.crudo || 0) + Number(row.cocido || 0);
          const base = Math.max(0, Number(row.saldoAnterior || 0)) + Number(row.correccion || 0) - Number(row.venta || 0) - Number(row.transformacion || 0);
          const ingreso = total - base;
          if (ingreso >= 0) row.ingreso = ingreso;
          else {
            row.ingreso = 0;
            row.correccion = Number(row.correccion || 0) + ingreso;
          }
        },

        ajustarCrudoCampo(id, campo, delta) {
          const row = this.filaReal(id);
          if (!row) return;
          row[campo] = Math.max(0, (Number(row[campo]) || 0) + delta);
          this.sincronizarIngresoDesdeCrudo(row);
          this.anotarHistorial(campo === 'cocido' ? 'Cocido' : 'Crudo', row.nombre, row[campo]);
          this.pulseRowTotal(id);
        },

        fijarCrudoCampo(id, campo, valor) {
          const row = this.filaReal(id);
          const n = Number(valor);
          if (!row || !Number.isFinite(n)) return;
          row[campo] = Math.max(0, n);
          this.sincronizarIngresoDesdeCrudo(row);
          this.anotarHistorial(campo === 'cocido' ? 'Cocido' : 'Crudo', row.nombre, row[campo]);
          this.pulseRowTotal(id);
        },

        polloTransVista() {
          const origen = this.getRow('pollo_fresco');
          const pares = [
            ['pierna', 'Pierna de Pollo'],
            ['pechuga', 'Pecho de Pollo'],
            ['filete', 'Filete Pollo Crudo'],
            ['pollada', 'Pollada'],
            ['pollo_pachamanca', 'Pollo pachamanca pierna'],
            ['pollo_lena', 'Pecho a la Leña'],
            ['pierna_lena', 'Pierna a la leña'],
            ['milanesa', 'Milanesa de pollo'],
            ['menu', 'Menú']
          ];
          const hijos = pares.map((p) => {
            const row = this.getRow(p[0]);
            return row ? { id: p[0], obtenido: p[1], obtenida: Number(row.ingreso) || 0 } : null;
          }).filter(Boolean);
          return {
            ingresada: origen ? (Number(origen.ingreso) || 0) : 0,
            aplicado: hijos.reduce((a, h) => a + h.obtenida, 0),
            hijos: hijos
          };
        },

        ajustarIngresoFila(id, valor) {
          const row = this.getRow(id);
          const n = Number(valor);
          if (!row || !Number.isFinite(n)) return;
          row.ingreso = Math.max(0, n);
          this.anotarHistorial('transforma', row.nombre, row.ingreso);
          this.pulseRowTotal(id);
        },

        moverPescado(idx, campo, delta) {
          const p = this.transPescado[idx];
          if (!p) return;
          p[campo] = Math.max(0, (Number(p[campo]) || 0) + delta);
          this.anotarHistorial('transforma', p.origen + ' → ' + p.destino, p[campo]);
        },

        fijarPescado(idx, campo, valor) {
          const p = this.transPescado[idx];
          const n = Number(valor);
          if (!p || !Number.isFinite(n)) return;
          p[campo] = Math.max(0, n);
          this.anotarHistorial('transforma', p.origen + ' → ' + p.destino, p[campo]);
        },

        restaurarEjemploDespiece(silent = false) {
          this.despiece = {
            frescos: 10,
            piernasAFilete: 0,
            pechugasAFilete: 6,
            platosFilete: { 'filete-pollo': 0, 'filete-junior': 0, filete_junior: 0, milanesa: 0 },
            octavos: { pechugas: 0, piernas: 0 },
            platosOctavo: { arroz_con_pollo: 0, pollo_olla: 0, caldo_pollo: 0 },
            paseCocido: {
              pollada: 2,
              pollo_pachamanca: 8,
              pollo_lena: 2,
              pierna_lena: 0,
              menu: 3,
              carnero_pachamanca: 3,
              cerdo_pachamanca: 0,
              carne_pachamanca: 6,
              milanesa: 0,
              salt_pollo: 0,
              chaufa_pollo: 0,
              chicharron_pollo: 0,
              filete_junior: 0
            },
            aderezos: {
            pollo_pachamanca: { piernas: 4, pechugas: 0 },
            pollo_lena: { piernas: 0, pechugas: 0 },
            mix_lena_pecho: { piernas: 0, pechugas: 0 },
            sandwich: { piernas: 0, pechugas: 0 },
            pierna_lena: { piernas: 0, pechugas: 0 },
            pollada: { piernas: 2, pechugas: 0 },
            menu: { piernas: 0, pechugas: 1 }
            },
            pancetasSalen: 1,
            tirasUsadas: 0,
            trozosPanceta: 12,
            pescadosUsados: 0,
            piezasPescado: 0,
            potasUsadas: 0,
            piezasPota: 0,
            carneroSalen: 3,
            arrozCrudo: 20,
            arrozBlanco: 6,
            arrozVerde: 0,
            arrozPato: 4,
            arrozChaufa: 0,
            arrozMariscos: 0,
            dinamico: {}
          };

          this.rows = [
            // GRUPO POLLO (sin fila aparte para Filete junior ni Milanesa junior; Filete Pollo Crudo es el stock crudo de Filete de pollo y Filete junior)
            { id: 'pollo_fresco', grupo: 'pollo', nombre: 'Pollo fresco', detalle: 'Salieron 10 por transformación', unidad: 'unid', saldoAnterior: 10, ingreso: 0, correccion: 0, venta: 0, ritmoVentaDiario: 12, transformacion: 10, destinoTrans: '→ Piezas', inventario: null, crudo: 0, cocido: 0 },
            { id: 'pierna', grupo: 'pollo', nombre: 'Pierna de Pollo', detalle: 'Incluye pierna a la leña, pollada, 1/4 y mix de pierna', unidad: 'pza', saldoAnterior: 0, ingreso: 20, correccion: 0, venta: 0, ritmoVentaDiario: 12, transformacion: 10, destinoTrans: '→ Aderezos', inventario: null, crudo: 10, cocido: 0 },
            { id: 'pechuga', grupo: 'pollo', nombre: 'Pecho de Pollo', detalle: 'Venta: 1/4 leña pecho, arroz con pollo, caldo de pollo y pollo a la olla', unidad: 'pza', saldoAnterior: 0, ingreso: 20, correccion: 0, venta: 0, ritmoVentaDiario: 12, transformacion: 14, destinoTrans: '→ Filete', inventario: null, crudo: 6, cocido: 0 },
            { id: 'filete', grupo: 'pollo', nombre: 'Filete de pollo', detalle: 'Abarca milanesa, filete junior, chicharrón, chaufa y saltado', unidad: 'unid', saldoAnterior: 0, ingreso: 12, correccion: 0, venta: 0, ritmoVentaDiario: 8, transformacion: 0, destinoTrans: '', inventario: null, crudo: 12, cocido: 0 },
            { id: 'pollo_pachamanca', grupo: 'pollo', nombre: 'Pollo pachamanca pierna', detalle: 'Sale de pierna. El sabor Pollo de la pachamanca resta aquí', unidad: 'pza', saldoAnterior: 0, ingreso: 0, ingresoCocido: 8, correccion: 0, venta: 0, ritmoVentaDiario: 10, transformacion: 0, destinoTrans: '', inventario: null, crudo: 0, cocido: 8 },
            { id: 'pollo_lena', grupo: 'pollo', nombre: 'Pecho a la Leña', detalle: '1/4 pollo a la leña (pecho) y Mix a la leña (pecho). El mix cuenta en la venta', unidad: 'pza', saldoAnterior: 0, ingreso: 1, ingresoCocido: 2, correccion: 0, venta: 0, ritmoVentaDiario: 6, transformacion: 0, destinoTrans: '', inventario: null, crudo: 1, cocido: 2 },
            { id: 'pecho_pachamanca', grupo: 'pollo', nombre: 'Pecho pachamanca', detalle: 'Sale de Pecho de Pollo. Sabor Pollo de la pachamanca. Crudo y cocido', unidad: 'pza', saldoAnterior: 0, ingreso: 0, ingresoCocido: 0, correccion: 0, venta: 0, ritmoVentaDiario: 2, transformacion: 0, destinoTrans: '', inventario: null, tieneCocido: true, crudo: 0, cocido: 0 },
            { id: 'pollo_baby', grupo: 'pollo', nombre: 'Pollo Baby', detalle: 'Solo el 1/2 pollo a la leña baby. Cada plato consume 0.5. Crudo y cocido', unidad: 'pza', saldoAnterior: 0, ingreso: 0, ingresoCocido: 0, correccion: 0, venta: 0, ritmoVentaDiario: 0, transformacion: 0, destinoTrans: '', inventario: null, tieneCocido: true, crudo: 0, cocido: 0 },
            { id: 'pierna_lena', grupo: 'pollo', nombre: 'Pierna a la leña', detalle: 'Pieza de pierna a la leña', unidad: 'pza', saldoAnterior: 0, ingreso: 0, ingresoCocido: 0, correccion: 0, venta: 0, ritmoVentaDiario: 4, transformacion: 0, destinoTrans: '', inventario: null, tieneCocido: true, crudo: 0, cocido: 0 },
            { id: 'pollada', grupo: 'pollo', nombre: 'Pollada', detalle: 'La venta resta el macerado de Pollada', unidad: 'pza', saldoAnterior: 0, ingreso: 2, ingresoCocido: 2, correccion: 0, venta: 0, ritmoVentaDiario: 6, transformacion: 0, destinoTrans: '', inventario: null, crudo: 2, cocido: 2 },
            { id: 'menu', grupo: 'pollo', nombre: 'Menú', detalle: 'Stock anterior. Sin cocido', unidad: 'pza', saldoAnterior: 0, ingreso: 0, correccion: 0, venta: 0, ritmoVentaDiario: 5, transformacion: 0, destinoTrans: '', inventario: null, tieneCocido: false, crudo: 0, cocido: 0 },
            { id: 'sandwich', grupo: 'pollo', nombre: 'Sandwich', detalle: 'Pan con pollo. Sale de Pecho de Pollo', unidad: 'pza', saldoAnterior: 0, ingreso: 0, ingresoCocido: 0, correccion: 0, venta: 0, ritmoVentaDiario: 4, transformacion: 0, destinoTrans: '', inventario: null, tieneCocido: false, soloCocido: true, crudo: 0, cocido: 0 },
            { id: 'octavo_pollo', grupo: 'pollo', nombre: 'Octavo de pollo', detalle: '2 octavos salen de 1 pecho o de 1 pierna', unidad: 'pza', saldoAnterior: 0, ingreso: 0, correccion: 0, venta: 0, ritmoVentaDiario: 0, transformacion: 0, destinoTrans: '', inventario: null, tieneCocido: false, crudo: 0, cocido: 0 },
            { id: 'arroz_con_pollo', grupo: 'pollo', nombre: 'Arroz con pollo', detalle: 'Sale de octavo de pollo', unidad: 'pza', saldoAnterior: 0, ingreso: 0, ingresoCocido: 0, correccion: 0, venta: 0, ritmoVentaDiario: 6, transformacion: 0, destinoTrans: '', inventario: null, tieneCocido: false, soloCocido: true, crudo: 0, cocido: 0 },
            { id: 'pollo_olla', grupo: 'pollo', nombre: 'Pollo a la olla', detalle: 'Sale de octavo de pollo', unidad: 'pza', saldoAnterior: 0, ingreso: 0, ingresoCocido: 0, correccion: 0, venta: 0, ritmoVentaDiario: 6, transformacion: 0, destinoTrans: '', inventario: null, tieneCocido: false, soloCocido: true, crudo: 0, cocido: 0 },
            { id: 'caldo_pollo', grupo: 'pollo', nombre: 'Caldo de pollo', detalle: 'Sale de octavo de pollo', unidad: 'pza', saldoAnterior: 0, ingreso: 0, correccion: 0, venta: 0, ritmoVentaDiario: 6, transformacion: 0, destinoTrans: '', inventario: null, tieneCocido: false, soloCocido: true, crudo: 0, cocido: 0 },
            { id: 'chi_pollo_bbq', grupo: 'pollo', nombre: 'Chi. pollo a la BBQ', detalle: 'Aderezo de la carta', unidad: 'pza', saldoAnterior: 0, ingreso: 0, correccion: 0, venta: 0, ritmoVentaDiario: 4, transformacion: 0, destinoTrans: '', inventario: null, crudo: 0, cocido: 0 },
            { id: 'chi_pollo_acevichada', grupo: 'pollo', nombre: 'Chi. pollo acevichada', detalle: 'Aderezo de la carta', unidad: 'pza', saldoAnterior: 0, ingreso: 0, correccion: 0, venta: 0, ritmoVentaDiario: 4, transformacion: 0, destinoTrans: '', inventario: null, crudo: 0, cocido: 0 },
            { id: 'chicharron_pollo', grupo: 'pollo', nombre: 'Chicharrón de pollo', detalle: 'Aderezo de la carta', unidad: 'pza', saldoAnterior: 0, ingreso: 0, ingresoCocido: 0, correccion: 0, venta: 0, ritmoVentaDiario: 4, transformacion: 0, destinoTrans: '', inventario: null, crudo: 0, cocido: 0 },
            { id: 'salt_pollo', grupo: 'pollo', nombre: 'Lomo saltado de pollo', detalle: 'Por completar en la relación', unidad: 'pza', saldoAnterior: 0, ingreso: 0, ingresoCocido: 0, correccion: 0, venta: 0, ritmoVentaDiario: 4, transformacion: 0, destinoTrans: '', inventario: null, crudo: 0, cocido: 0 },
            { id: 'chaufa_pollo', grupo: 'pollo', nombre: 'Chaufa de pollo', detalle: 'No sale del arroz blanco', unidad: 'pza', saldoAnterior: 0, ingreso: 0, ingresoCocido: 0, correccion: 0, venta: 0, ritmoVentaDiario: 4, transformacion: 0, destinoTrans: '', inventario: null, crudo: 0, cocido: 0 },
            { id: 'milanesa', grupo: 'pollo', nombre: 'Milanesa de pollo', detalle: 'Come 1 filete', unidad: 'unid', saldoAnterior: 0, ingreso: 0, ingresoCocido: 0, correccion: 0, venta: 0, ritmoVentaDiario: 4, transformacion: 0, destinoTrans: '', inventario: null, crudo: 0, cocido: 0 },

            { id: 'pato_fresco', grupo: 'pato', nombre: 'Pato fresco', detalle: '1 pato = 2 pechugas y 2 piernas', unidad: 'unid', saldoAnterior: 0, ingreso: 0, correccion: 0, venta: 0, ritmoVentaDiario: 4, transformacion: 0, destinoTrans: '', inventario: null, crudo: 0, cocido: 0 },
            { id: 'pechuga_pato', grupo: 'pato', nombre: 'Pecho de Pato', detalle: 'Abarca el arroz con pato de pecho', unidad: 'pza', saldoAnterior: 0, ingreso: 0, correccion: 0, venta: 0, ritmoVentaDiario: 4, transformacion: 0, destinoTrans: '', inventario: null, crudo: 0, cocido: 0 },
            { id: 'pierna_pato', grupo: 'pato', nombre: 'Pierna de pato', detalle: 'Abarca el arroz con pato de pierna', unidad: 'pza', saldoAnterior: 0, ingreso: 0, correccion: 0, venta: 0, ritmoVentaDiario: 4, transformacion: 0, destinoTrans: '', inventario: null, crudo: 0, cocido: 0 },
            // GRUPO PANCETA
            { id: 'panceta', grupo: 'panceta', nombre: 'Panceta', detalle: '1 panceta = 6 tiras', unidad: 'unid', saldoAnterior: 5, ingreso: 0, correccion: 0, venta: 0, ritmoVentaDiario: 3, transformacion: 1, destinoTrans: '→ tiras', inventario: null, crudo: 4, cocido: 0 },
            { id: 'tira_panceta', grupo: 'panceta', nombre: 'Tira de panceta', detalle: 'Sale de la panceta. No se vende', unidad: 'tiras', saldoAnterior: 0, ingreso: 0, correccion: 0, venta: 0, ritmoVentaDiario: 0, transformacion: 0, destinoTrans: '→ trozos', inventario: null, crudo: 0, cocido: 0 },
            { id: 'trozo_panceta', grupo: 'panceta', nombre: 'Pieza de panceta', detalle: 'Sale de las tiras. Solo cocido', unidad: 'pzas', saldoAnterior: 0, ingreso: 0, ingresoCocido: 12, correccion: 0, venta: 0, ritmoVentaDiario: 12, transformacion: 0, destinoTrans: '', inventario: null, soloCocido: true, tieneCocido: false, crudo: 0, cocido: 12 },
            { id: 'chicharron_chancho', grupo: 'panceta', nombre: 'Chicharrón de chancho crudo', detalle: 'Ingreso por unidad. Pertenece a la familia Panceta', unidad: 'unid', saldoAnterior: 0, ingreso: 0, correccion: 0, venta: 0, ritmoVentaDiario: 2, transformacion: 0, destinoTrans: '', inventario: null, crudo: 0, cocido: 0 },
            { id: 'cuy', grupo: null, nombre: 'Cuy', detalle: 'Ingreso por unidad. El medio vale 0.5', unidad: 'unid', saldoAnterior: 0, ingreso: 0, correccion: 0, venta: 0, ritmoVentaDiario: 1, transformacion: 0, destinoTrans: '', inventario: null, crudo: 0, cocido: 0 },
            { id: 'pieza_pescado', grupo: 'pescados', nombre: 'Pieza de pescado', detalle: 'Ingreso directo. Los platos vinculados restan esta pieza', unidad: 'pzas', saldoAnterior: 0, ingreso: 0, correccion: 0, venta: 0, ritmoVentaDiario: 2, transformacion: 0, destinoTrans: '', inventario: null, crudo: 0, cocido: 0 },
            { id: 'mariscos', grupo: 'pescados', nombre: 'Mariscos', detalle: 'Ingreso directo. En Relación de platos se vincula a los platos que crees', unidad: 'pzas', saldoAnterior: 0, ingreso: 0, correccion: 0, venta: 0, ritmoVentaDiario: 0, transformacion: 0, destinoTrans: '', inventario: null, crudo: 0, cocido: 0 },
            { id: 'pieza_pota', grupo: null, nombre: 'Pieza de pota', detalle: 'Ingreso directo. Los platos vinculados restan esta pieza', unidad: 'pzas', saldoAnterior: 0, ingreso: 0, correccion: 0, venta: 0, ritmoVentaDiario: 1, transformacion: 0, destinoTrans: '', inventario: null, crudo: 0, cocido: 0 },
            { id: 'chancho_lena', grupo: 'panceta', nombre: 'Chancho a la leña', detalle: 'Entra directo. Solo crudo', unidad: 'pza', saldoAnterior: 0, ingreso: 0, correccion: 0, venta: 0, ritmoVentaDiario: 2, transformacion: 0, destinoTrans: '', inventario: null, crudo: 0, cocido: 0 },
            { id: 'chancho_lena_bbq', grupo: 'panceta', nombre: 'Chancho a la leña BBQ', detalle: 'Entra directo. Solo crudo', unidad: 'pza', saldoAnterior: 0, ingreso: 0, correccion: 0, venta: 0, ritmoVentaDiario: 2, transformacion: 0, destinoTrans: '', inventario: null, crudo: 0, cocido: 0 },

            // GRUPO CARNES (Sin transformación, ingreso directo)
            { id: 'carne_bistec', grupo: 'carnes', nombre: 'Carne Bistec', detalle: 'La venta del plato Bistec resta aquí', unidad: 'porc', saldoAnterior: 0, ingreso: 8, correccion: 0, venta: 0, ritmoVentaDiario: 8, transformacion: 0, destinoTrans: '', inventario: null, crudo: 8, cocido: 0 },
            { id: 'lomo_fino', grupo: 'carnes', nombre: 'Lomo Fino', detalle: 'Ingreso directo, sin transformación', unidad: 'porc', saldoAnterior: 0, ingreso: 5, correccion: 0, venta: 0, ritmoVentaDiario: 6, transformacion: 0, destinoTrans: '', inventario: null, crudo: 5, cocido: 0 },
            { id: 'carne_pachamanca', grupo: 'carnes', nombre: 'Carne Pachamanca', detalle: 'Ingreso directo de la familia Carnes', unidad: 'porc', saldoAnterior: 0, ingreso: 6, correccion: 0, venta: 0, ritmoVentaDiario: 8, transformacion: 0, destinoTrans: '', inventario: null, crudo: 0, cocido: 6 },
            { id: 'carne_guiso', grupo: 'carnes', nombre: 'Seco de Res', detalle: 'Ingreso directo, sin transformación', unidad: 'porc', saldoAnterior: 0, ingreso: 3, correccion: 0, venta: 0, ritmoVentaDiario: 5, transformacion: 0, destinoTrans: '', inventario: null, crudo: 1, cocido: 2 },

            // GRUPO TRUCHA (Sin transformación)
            { id: 'trucha_entera', grupo: 'pescados', nombre: 'Trucha entera', detalle: 'Ingreso directo, sin transformación', unidad: 'unid', saldoAnterior: 0, ingreso: 7, correccion: 0, venta: 0, ritmoVentaDiario: 8, transformacion: 0, destinoTrans: '', inventario: null, crudo: 7, cocido: 0 },
            { id: 'filete_trucha', grupo: 'pescados', nombre: 'Filete de trucha', detalle: 'Ingreso directo, sin transformación', unidad: 'unid', saldoAnterior: 0, ingreso: 9, correccion: 0, venta: 0, ritmoVentaDiario: 7, transformacion: 0, destinoTrans: '', inventario: null, crudo: 9, cocido: 0 },

            // GRUPO CARNERO
            { id: 'carnero_pachamanca', grupo: 'carnero', nombre: 'Carnero pachamanca', detalle: 'Ingreso directo del grupo de pachamanca', unidad: 'porc', saldoAnterior: 0, ingreso: 3, correccion: 0, venta: 0, ritmoVentaDiario: 6, transformacion: 0, destinoTrans: '', inventario: null, crudo: 0, cocido: 3 },
            { id: 'seco_carnero', grupo: 'carnero', nombre: 'Seco de carnero', detalle: 'Entra crudo. Solo se transforma de crudo a cocido, uno por uno. La venta resta el cocido', unidad: 'porc', saldoAnterior: 0, ingreso: 0, ingresoCocido: 0, correccion: 0, venta: 0, ritmoVentaDiario: 4, transformacion: 0, destinoTrans: '', inventario: null, tieneCocido: true, crudo: 0, cocido: 0 },

            // FILAS SOLAS (Directas en la tabla, sin grupo de despiece)
            { id: 'cerdo_pachamanca', grupo: null, nombre: 'Cerdo pachamanca', detalle: 'Sabor de pachamanca. La venta de Cerdo de pachamanca resta aquí', unidad: 'porc', saldoAnterior: 0, ingreso: 0, correccion: 0, venta: 0, ritmoVentaDiario: 4, transformacion: 0, destinoTrans: '', inventario: null, crudo: 0, cocido: 0 },
            { id: 'arroz', grupo: 'arroz', nombre: 'Arroz crudo', detalle: 'Lo que ingresa', unidad: 'unid', saldoAnterior: 0, ingreso: 20, correccion: 0, venta: 0, ritmoVentaDiario: 10, transformacion: 18, destinoTrans: '→ tipos', inventario: null, crudo: 2, cocido: 0 },
            { id: 'arroz_blanco', grupo: 'arroz', nombre: 'Arroz blanco', detalle: '1 crudo = 8. El stock es cocido y la venta lo resta', unidad: 'unid', saldoAnterior: 0, ingreso: 6, correccion: 0, venta: 0, ritmoVentaDiario: 6, transformacion: 0, destinoTrans: '', inventario: null, soloCocido: true, tieneCocido: false, crudo: 0, cocido: 6 },
            { id: 'arroz_verde', grupo: 'arroz', nombre: 'Arroz verde + Pato', detalle: '1 crudo = 6. El stock es cocido y la venta lo resta', unidad: 'unid', saldoAnterior: 0, ingreso: 0, correccion: 0, venta: 0, ritmoVentaDiario: 0, transformacion: 0, destinoTrans: '', inventario: null, soloCocido: true, tieneCocido: false, crudo: 0, cocido: 0 },
            { id: 'arroz_beata', grupo: 'arroz', nombre: 'Arroz Beata', detalle: '1 crudo = el factor de Beata', unidad: 'unid', saldoAnterior: 0, ingreso: 0, correccion: 0, venta: 0, ritmoVentaDiario: 0, transformacion: 0, destinoTrans: '', inventario: null, crudo: 0, cocido: 0 },
            { id: 'arroz_rio_lindo', grupo: 'arroz', nombre: 'Arroz Rio lindo', detalle: '1 crudo = el factor de Rio lindo', unidad: 'unid', saldoAnterior: 0, ingreso: 0, correccion: 0, venta: 0, ritmoVentaDiario: 0, transformacion: 0, destinoTrans: '', inventario: null, crudo: 0, cocido: 0 },
            { id: 'papas', grupo: null, nombre: 'Papas', detalle: 'Papa fritas de la carta', unidad: 'porc', saldoAnterior: 0, ingreso: 0, correccion: 0, venta: 0, ritmoVentaDiario: 0, transformacion: 0, destinoTrans: '', inventario: null, crudo: 0, cocido: 0 },
            { id: 'tamal_chancho', grupo: null, nombre: 'Tamal de chancho', detalle: 'Solo cocido. El ingreso y la venta usan el mismo stock', unidad: 'unid', saldoAnterior: 0, ingreso: 0, correccion: 0, venta: 0, ritmoVentaDiario: 0, transformacion: 0, destinoTrans: '', inventario: null, soloCocido: true, tieneCocido: false, crudo: 0, cocido: 0 },
            { id: 'tamal_pollo', grupo: null, nombre: 'Tamal de pollo', detalle: 'Solo cocido. El ingreso y la venta usan el mismo stock', unidad: 'unid', saldoAnterior: 0, ingreso: 0, correccion: 0, venta: 0, ritmoVentaDiario: 0, transformacion: 0, destinoTrans: '', inventario: null, soloCocido: true, tieneCocido: false, crudo: 0, cocido: 0 },
            { id: 'humita', grupo: null, nombre: 'Humita', detalle: '1 sabor = 1, 2 sabores = 2, 3 = 3, 4 = 4. La pieza no cambia la cuenta', unidad: 'unid', saldoAnterior: 0, ingreso: 0, correccion: 0, venta: 0, ritmoVentaDiario: 0, transformacion: 0, destinoTrans: '', inventario: null, crudo: 0, cocido: 0 },
            { id: 'yuca', grupo: null, nombre: 'Yuca', detalle: '1 por chicharrón de pota, pescado, pollo, trucha, jalea de pescado, fuente de pollo y dúo truchero', unidad: 'unid', saldoAnterior: 0, ingreso: 0, correccion: 0, venta: 0, ritmoVentaDiario: 0, transformacion: 0, destinoTrans: '', inventario: null, crudo: 0, cocido: 0 },
            { id: 'delicias', grupo: null, nombre: 'Delicias', detalle: 'Venta del plato Delicia', unidad: 'unid', saldoAnterior: 0, ingreso: 0, correccion: 0, venta: 0, ritmoVentaDiario: 0, transformacion: 0, destinoTrans: '', inventario: null, crudo: 0, cocido: 0 },
            { id: 'helados', grupo: null, nombre: 'Helados', detalle: 'Venta del plato Helado Artesanal', unidad: 'unid', saldoAnterior: 0, ingreso: 0, correccion: 0, venta: 0, ritmoVentaDiario: 0, transformacion: 0, destinoTrans: '', inventario: null, crudo: 0, cocido: 0 },
            { id: 'hotdog', grupo: null, nombre: 'Hotdog', detalle: 'Sale 1 por cada Salchipapa', unidad: 'unid', saldoAnterior: 0, ingreso: 0, correccion: 0, venta: 0, ritmoVentaDiario: 0, transformacion: 0, destinoTrans: '', inventario: null, crudo: 0, cocido: 0 },
            { id: 'frugos_15', grupo: null, nombre: 'Frugos 1.5L', detalle: 'Venta de Frugos 1.5 L', unidad: 'unid', saldoAnterior: 0, ingreso: 0, correccion: 0, venta: 0, ritmoVentaDiario: 0, transformacion: 0, destinoTrans: '', inventario: null, crudo: 0, cocido: 0 },
            { id: 'pizza_30', grupo: null, nombre: 'Pizza grande 30x30', detalle: 'Pizza grande', unidad: 'unid', saldoAnterior: 0, ingreso: 0, correccion: 0, venta: 0, ritmoVentaDiario: 0, transformacion: 0, destinoTrans: '', inventario: null, crudo: 0, cocido: 0 },
            { id: 'pizza_20', grupo: null, nombre: 'Pizza 20x20', detalle: 'Pizza 20 x 20', unidad: 'unid', saldoAnterior: 0, ingreso: 0, correccion: 0, venta: 0, ritmoVentaDiario: 0, transformacion: 0, destinoTrans: '', inventario: null, crudo: 0, cocido: 0 },
          ];
          this.aplicarOpcionesCocido(this.cocidoOpciones);
          this.rehidratarProductosLocal();
          this.aplicarOpcionesCocido(this.cocidoOpciones);
          this.tocarHoja();

          if (!silent) {
            this.playUiSound();
            this.toastMessage = 'Se restauró el ejemplo original (10 pollos frescos despiezados).';
          }
        },

        borrarHoy() {
          this.rows.forEach(r => {
            r.ingreso = 0;
            r.correccion = 0;
            r.venta = 0;
            r.transformacion = 0;
            r.inventario = null;
            r.crudo = this.calcSaldo(r);
            r.cocido = 0;
            this.pulseRowTotal(r.id);
          });
          this.despiece.frescos = 0;
          this.despiece.piernasAFilete = 0;
          this.despiece.pechugasAFilete = 0;
          this.despiece.platosFilete = { filete_junior: 0, milanesa: 0 };
          Object.keys(this.despiece.aderezos).forEach(k => {
            this.despiece.aderezos[k].piernas = 0;
            this.despiece.aderezos[k].pechugas = 0;
          });
          this.playUiSound();
          this.toastMessage = 'Movimientos de hoy puestos en cero (el saldo anterior se conserva).';
        },

        idsPachamanca() {
          return ['pollo_pachamanca', 'pecho_pachamanca', 'carne_pachamanca', 'carnero_pachamanca', 'cerdo_pachamanca', 'humita'];
        },

        busquedaEsPachamanca() {
          return this.norm(this.busqueda).trim() === 'pachamanca';
        },

        vistaPachamanca() {
          return this.filtroCategoria === 'pachamanca' || this.busquedaEsPachamanca();
        },

        filaPachamanca(row) {
          return !!(row && this.idsPachamanca().indexOf(row.id) !== -1);
        },

        filaPachamancaIndependiente(row) {
          return this.vistaPachamanca() && !!(row && (row.id === 'pollo_pachamanca' || row.id === 'pecho_pachamanca'));
        },

        filaFueraDeTabla(row) {
          if (!row || row.id === 'pieza_pescado' || row.id === 'pieza_pota') return false;
          const id = String(row.id || '');
          const nombre = this.norm(row.nombre || '');
          const clave = (this.claveDeFila && this.claveDeFila[id]) || '';
          if (id === 'pescado_entero' || id === 'pescado' || id === 'pescado_origen' || id === 'pota' || id === 'pota_entera') return true;
          if (clave === 'pescado-origen' || clave === 'pescado' || clave === 'pota') return true;
          if (id === 'carnero' || clave === 'carnero' || nombre === 'carnero crudo' || nombre === 'carnero') return true;
          return nombre === 'pescado' || nombre === 'pota' || nombre === 'pescado entero' || nombre === 'pota entera';
        },

        totalProductosTabla() {
          return (this.rows || []).filter((r) => !this.filaFueraDeTabla(r)).length;
        },

        matchesSearch(row) {
          if (this.filaFueraDeTabla(row)) return false;
          const q = (this.busqueda || '').trim().toLowerCase();
          if (this.vistaPachamanca()) {
            if (!this.filaPachamanca(row)) return false;
            if (this.filtroCategoria && this.filtroCategoria !== 'todos' && this.filtroCategoria !== 'pachamanca') {
              if (this.filtroCategoria === 'bebidas') {
                if (row.grupo !== 'gaseosas' && row.grupo !== 'licores' && row.grupo !== 'bebidas') return false;
              } else if (row.grupo !== this.filtroCategoria) {
                return false;
              }
            }
            if (!q || this.busquedaEsPachamanca()) return true;
            return row.nombre.toLowerCase().includes(q) || (row.detalle && row.detalle.toLowerCase().includes(q));
          }
          if (this.filtroCategoria === 'emergencia') {
            if (!this.emergenciaFila(row)) return false;
          } else if (this.filtroCategoria && this.filtroCategoria !== 'todos') {
            if (this.filtroCategoria === 'bebidas') {
              if (row.grupo !== 'gaseosas' && row.grupo !== 'licores' && row.grupo !== 'bebidas') return false;
            } else if (row.grupo !== this.filtroCategoria) {
              return false;
            }
          }
          if (!q) return true;
          return row.nombre.toLowerCase().includes(q) || (row.detalle && row.detalle.toLowerCase().includes(q));
        },

        ordenarFilas(lista) {
          const out = lista.slice();
          if (this.ordenHoja === 'nombre') {
            out.sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), 'es'));
          } else if (this.ordenHoja === 'cantidad') {
            out.sort((a, b) => (Number(b.venta) || 0) - (Number(a.venta) || 0) || String(a.nombre).localeCompare(String(b.nombre), 'es'));
          } else if (this.ordenHoja === 'personalizado') {
            out.sort((a, b) => this.indiceOrdenPersonal(a.id) - this.indiceOrdenPersonal(b.id));
          }
          return out;
        },

        indiceOrdenPersonal(id) {
          const i = (this.ordenPersonal || []).indexOf(id);
          return i === -1 ? 100000 : i;
        },

        cargarOrdenPersonal() {
          try {
            const raw = localStorage.getItem('inventario-orden-personal');
            const lista = raw ? JSON.parse(raw) : [];
            this.ordenPersonal = (Array.isArray(lista) ? lista : []).map((id) => id === 'bloque:g-trucha' ? 'bloque:g-pescados' : id);
          } catch (e) {
            this.ordenPersonal = [];
          }
        },

        guardarOrdenPersonal() {
          try {
            localStorage.setItem('inventario-orden-personal', JSON.stringify(this.ordenPersonal || []));
          } catch (e) {}
          if (!this._aplicandoVista && this._vistaServidorLista) this.guardarVistaServidor();
        },

        anotarVista() {
          if (this._aplicandoVista || !this._vistaServidorLista) return;
          clearTimeout(this._vistaTimer);
          this._vistaTimer = setTimeout(() => {
            this._vistaTimer = 0;
            this.guardarVistaServidor();
          }, 400);
        },

        snapshotVista() {
          return {
            orden: (this.ordenPersonal || []).slice(),
            perfiles: (this.perfilesOrden || []).slice(),
            vista: {
              mostrarSaldoYConteo: !!this.mostrarSaldoYConteo,
              mostrarDiferencia: !!this.mostrarDiferencia,
              mostrarEstado: !!this.mostrarEstado,
              mostrarCorreccion: !!this.mostrarCorreccion,
              mostrarMasMenosIngreso: !!this.mostrarMasMenosIngreso,
              mostrarTransformacion: !!this.mostrarTransformacion,
              mostrarPatoFresco: !!this.mostrarPatoFresco,
              mostrarPolloFresco: !!this.mostrarPolloFresco,
              mostrarOtrosFileteIngreso: !!this.mostrarOtrosFileteIngreso,
              mostrarEncabezadoMapa: !!this.mostrarEncabezadoMapa,
              mostrarIngresosTransformar: !!this.mostrarIngresosTransformar,
              mostrarIngresosPlatosGrupo: !!this.mostrarIngresosPlatosGrupo,
              arrozEnKg: !!this.arrozEnKg,
              frescoTransformadoEnCero: !!this.frescoTransformadoEnCero,
              tamLetras: this.tamLetras,
              tamNumeros: this.tamNumeros,
              tamImpresion: this.tamImpresion,
              tamLetrasTransformar: this.tamLetrasTransformar,
              tamNumerosTransformar: this.tamNumerosTransformar,
              filasOcultas: Object.keys(this.filasOcultasTabla || {})
            }
          };
        },

        aplicarVistaTabla(v) {
          const o = v || {};
          const antes = !!this._aplicandoVista;
          this._aplicandoVista = true;
          try {
            this.setOcultarSaldoYConteo(!o.mostrarSaldoYConteo);
            this.setOcultarDiferencia(!o.mostrarDiferencia);
            this.setOcultarEstado(!o.mostrarEstado);
            this.setOcultarCorreccion(!o.mostrarCorreccion);
            this.setOcultarMasMenosIngreso(!o.mostrarMasMenosIngreso);
            this.setOcultarTransformacion(!o.mostrarTransformacion);
            this.setOcultarPatoFresco(!o.mostrarPatoFresco);
            this.setOcultarPolloFresco(!o.mostrarPolloFresco);
            this.setOcultarOtrosFileteIngreso(!o.mostrarOtrosFileteIngreso);
            this.setOcultarEncabezadoMapa(!o.mostrarEncabezadoMapa);
            this.setOcultarIngresosTransformar(o.mostrarIngresosTransformar === false);
            this.setOcultarIngresosPlatosGrupo(o.mostrarIngresosPlatosGrupo !== true);
            this.setArrozEnKg(o.arrozEnKg !== false);
            this.setFrescoTransformadoEnCero(o.frescoTransformadoEnCero !== false);
            this.aplicarTamGuardado(o);
            const next = {};
            (Array.isArray(o.filasOcultas) ? o.filasOcultas : []).forEach((id) => {
              if (id && id !== 'pollo_fresco' && id !== 'pato_fresco') next[String(id)] = 1;
            });
            this.filasOcultasTabla = next;
            try {
              const ids = Object.keys(next);
              if (ids.length) localStorage.setItem('inventario-tabla-filas-ocultas', JSON.stringify(ids));
              else localStorage.removeItem('inventario-tabla-filas-ocultas');
            } catch (e) {}
            this.tocarHoja();
          } finally {
            this._aplicandoVista = antes;
          }
        },

        async cargarVistaServidor() {
          let subirLocal = false;
          try {
            const data = await this.api('/inventario/vista');
            if (data && data.guardado) {
              const g = data.guardado;
              this._aplicandoVista = true;
              try {
                if (Array.isArray(g.orden)) {
                  this.ordenPersonal = g.orden.map((id) => id === 'bloque:g-trucha' ? 'bloque:g-pescados' : id);
                  try { localStorage.setItem('inventario-orden-personal', JSON.stringify(this.ordenPersonal)); } catch (e) {}
                }
                this.perfilesOrden = Array.isArray(g.perfiles) ? g.perfiles : [];
                if (g.vista) this.aplicarVistaTabla(g.vista);
              } finally {
                this._aplicandoVista = false;
              }
            } else if (data) {
              subirLocal = true;
            }
          } catch (e) {}
          this._vistaServidorLista = true;
          if (subirLocal) this.guardarVistaServidor();
        },

        async guardarVistaServidor() {
          clearTimeout(this._vistaTimer);
          this._vistaTimer = 0;
          if (typeof this.api !== 'function') return;
          try {
            await this.api('/inventario/vista', {
              method: 'PUT',
              body: JSON.stringify(this.snapshotVista())
            });
          } catch (e) {
            const msg = (e && e.message) || 'No se guardó la configuración del inventario.';
            if (this.toastMessage !== msg) this.toastMessage = msg;
          }
        },

        async guardarPerfilOrden() {
          const nombre = String(this.nombrePerfilOrden || '').trim().slice(0, 60);
          if (!nombre) {
            this.toastMessage = 'Ponle un nombre al perfil.';
            return false;
          }
          const id = ('p' + Date.now().toString(36) + Math.floor(Math.random() * 36).toString(36)).slice(0, 40);
          const vista = this.snapshotVista().vista;
          const perfil = { id, nombre, orden: (this.ordenPersonal || []).slice(), vista };
          const mismo = (p) => String(p && p.nombre || '').trim().toLowerCase() === nombre.toLowerCase();
          this.perfilesOrden = (this.perfilesOrden || []).filter((p) => !mismo(p)).concat(perfil).slice(-30);
          this.nombrePerfilOrden = '';
          await this.guardarVistaServidor();
          this.toastMessage = 'Perfil «' + nombre + '» guardado.';
          return true;
        },

        async cargarPerfilOrden(id) {
          const p = (this.perfilesOrden || []).find((x) => x.id === id);
          if (!p) return false;
          this.ordenHoja = 'personalizado';
          this._aplicandoVista = true;
          try {
            this.ordenPersonal = (Array.isArray(p.orden) ? p.orden : []).map((k) => k === 'bloque:g-trucha' ? 'bloque:g-pescados' : k);
            try { localStorage.setItem('inventario-orden-personal', JSON.stringify(this.ordenPersonal)); } catch (e) {}
            this.aplicarVistaTabla(p.vista || {});
          } finally {
            this._aplicandoVista = false;
          }
          this.tocarHoja();
          await this.guardarVistaServidor();
          this.toastMessage = 'Perfil «' + p.nombre + '» cargado. La tabla quedó en Personalizado.';
          return true;
        },

        async eliminarPerfilOrden(id) {
          const antes = (this.perfilesOrden || []).length;
          this.perfilesOrden = (this.perfilesOrden || []).filter((p) => p.id !== id);
          if (this.perfilesOrden.length === antes) return false;
          await this.guardarVistaServidor();
          this.toastMessage = 'Perfil quitado.';
          return true;
        },

        alCambiarOrdenHoja() {
          this.cancelarArrastreFila();
          this.tocarHoja();
        },

        ambitoOrdenFila(bloque, item) {
          if (bloque.suelto && bloque.key.startsWith('s-')) return 'hoja';
          const grupo = bloque.group?.id;
          const raiz = grupo === 'pollo' ? this.arbolPollo : this.arbolesGrupo[grupo];
          if (raiz && item.node?.id === raiz.id && !item.padreOrden) return 'hoja';
          return bloque.key + '/' + (item.padreOrden || '');
        },

        idsOrdenHoja(ambito) {
          if (ambito === 'hoja') {
            const grupos = this.tableGroups.flatMap((g) => g.id === 'pollo' ? ['g-pollo', 'g-pachamancas'] : ['g-' + g.id]);
            const sueltos = this.ordenarFilas(this.getLooseRows().filter((r) => !this.filaPachamanca(r))).map((r) => 's-' + r.id);
            return grupos.concat(sueltos).map((k) => 'bloque:' + k)
              .sort((a, b) => this.indiceOrdenPersonal(a) - this.indiceOrdenPersonal(b));
          }
          const [bloque, padre] = ambito.split('/');
          const grupo = bloque.slice(2);
          const nodos = padre ? this.nodoInventario(padre)?.children : this.bosquesGrupo[grupo];
          if (nodos) return this.ordenarNodos(nodos.filter((n) => !n.plato)).map((n) => n.id);
          const filas = bloque === 'g-pachamancas' || bloque === 'pachamanca'
            ? this.idsPachamanca().map((id) => this.filaReal(id)).filter(Boolean)
            : this.getRowsByGroup(grupo);
          return this.ordenarFilas(filas).map((r) => r.id);
        },

        moverOrdenHoja(ambito, id, objetivo, despues) {
          if (this.ordenHoja !== 'personalizado' || id === objetivo) return false;
          const ids = this.idsOrdenHoja(ambito);
          const origen = ids.indexOf(id);
          const destino = ids.indexOf(objetivo);
          if (origen === -1 || destino === -1) return false;
          const posicion = destino + Number(despues) - Number(origen < destino);
          if (posicion === origen) return false;
          ids.splice(origen, 1);
          ids.splice(posicion, 0, id);
          const enAmbito = new Set(ids);
          this.ordenPersonal = this.ordenPersonal.filter((k) => !enAmbito.has(k)).concat(ids);
          this.guardarOrdenPersonal();
          this.tocarHoja();
          return true;
        },

        filasOrdenablesVisibles(tabla) {
          return Array.from(tabla.querySelectorAll('tbody tr[data-orden-id]')).filter((fila) => fila.getClientRects().length);
        },

        zonasOrdenFila(tabla, ambito) {
          const visibles = this.filasOrdenablesVisibles(tabla);
          const zonas = [];
          for (let i = 0; i < visibles.length; i++) {
            const fila = visibles[i];
            if (fila.dataset.ordenAmbito !== ambito) continue;
            let filas;
            if (ambito === 'hoja') {
              filas = visibles.filter((f) => f.parentElement === fila.parentElement);
            } else {
              let fin = i + 1;
              const nivel = Number(fila.dataset.ordenProfundidad);
              while (visibles[fin]?.parentElement === fila.parentElement && Number(visibles[fin].dataset.ordenProfundidad) > nivel) fin++;
              filas = visibles.slice(i, fin);
            }
            zonas.push({ fila, filas });
          }
          return zonas;
        },

        iniciarArrastreFila(evento) {
          if (arrastreFila || this.ordenHoja !== 'personalizado' || evento.button !== 0 || !evento.isPrimary) return;
          const asa = evento.target.closest('.asa-orden-fila');
          const fila = asa?.closest('tr');
          if (!fila) return;
          const tabla = evento.currentTarget;
          const ambito = fila.dataset.ordenAmbito;
          const zonas = this.zonasOrdenFila(tabla, ambito);
          const origen = zonas.find((z) => z.fila === fila);
          if (!origen || zonas.length < 2) return;
          asa.setPointerCapture(evento.pointerId);
          arrastreFila = { asa, tabla, ambito, zonas, origen, puntero: evento.pointerId, x: evento.clientX, y: evento.clientY, activo: false };
        },

        moverArrastreFila(evento) {
          const arrastre = arrastreFila;
          if (!arrastre || arrastre.puntero !== evento.pointerId) return;
          if (!arrastre.activo) {
            if (Math.hypot(evento.clientX - arrastre.x, evento.clientY - arrastre.y) < 5) return;
            arrastre.activo = true;
            arrastre.origen.filas.forEach((fila) => fila.classList.add('fila-en-arrastre'));
            arrastre.tabla.classList.add('tabla-reordenando');
            this.sonarVenta('tomarFila');
          }
          arrastre.x = evento.clientX;
          arrastre.y = evento.clientY;
          this.marcarDestinoArrastre(arrastre);
        },

        marcarDestinoArrastre(arrastre) {
          arrastre.marca?.classList.remove('fila-destino-antes', 'fila-destino-despues');
          arrastre.marca = null;
          const bajoPuntero = document.elementFromPoint(arrastre.x, arrastre.y)?.closest('tbody tr[data-orden-id]');
          const destino = arrastre.zonas.find((z) => z !== arrastre.origen && z.filas.includes(bajoPuntero));
          arrastre.destino = destino;
          if (destino) {
            const primera = destino.filas[0];
            const ultima = destino.filas.at(-1);
            arrastre.despues = arrastre.y >= (primera.getBoundingClientRect().top + ultima.getBoundingClientRect().bottom) / 2;
            arrastre.marca = arrastre.despues ? ultima : primera;
            arrastre.marca.classList.add(arrastre.despues ? 'fila-destino-despues' : 'fila-destino-antes');
          }
          const limites = arrastre.tabla.getBoundingClientRect();
          const arriba = Math.max(0, limites.top);
          const abajo = Math.min(window.innerHeight, limites.bottom);
          const superior = arriba + (arrastre.tabla.querySelector('thead')?.offsetHeight || 0);
          if (arrastre.x < limites.left || arrastre.x > limites.right || arrastre.y < arriba || arrastre.y > abajo) return;
          const paso = arrastre.y < superior + 32 ? -12 : (arrastre.y > abajo - 32 ? 12 : 0);
          if (!paso || arrastre.raf) return;
          arrastre.raf = requestAnimationFrame(() => {
            arrastre.raf = 0;
            if (arrastreFila !== arrastre) return;
            const previo = arrastre.tabla.scrollTop;
            arrastre.tabla.scrollTop += paso;
            if (previo !== arrastre.tabla.scrollTop) {
              this.marcarDestinoArrastre(arrastre);
            } else if (arrastre.y <= 32 || arrastre.y >= window.innerHeight - 32) {
              const scrollPrevio = window.scrollY;
              window.scrollBy(0, paso);
              if (scrollPrevio !== window.scrollY) this.marcarDestinoArrastre(arrastre);
            }
          });
        },

        soltarArrastreFila(evento) {
          const arrastre = arrastreFila;
          if (!arrastre || arrastre.puntero !== evento.pointerId) return;
          if (arrastre.activo) {
            arrastre.x = evento.clientX;
            arrastre.y = evento.clientY;
            this.marcarDestinoArrastre(arrastre);
          }
          this.cancelarArrastreFila(evento);
          if (arrastre.destino) this.colocarFilaOrden(arrastre.tabla, arrastre.origen.fila, arrastre.destino.fila, arrastre.despues);
        },

        cancelarArrastreFila(evento) {
          const arrastre = arrastreFila;
          if (!arrastre || (evento && arrastre.puntero !== evento.pointerId)) return;
          arrastreFila = null;
          if (arrastre.raf) cancelAnimationFrame(arrastre.raf);
          arrastre.marca?.classList.remove('fila-destino-antes', 'fila-destino-despues');
          arrastre.origen.filas.forEach((fila) => fila.classList.remove('fila-en-arrastre'));
          arrastre.tabla.classList.remove('tabla-reordenando');
          if (arrastre.asa.hasPointerCapture(arrastre.puntero)) arrastre.asa.releasePointerCapture(arrastre.puntero);
        },

        teclaOrdenFila(evento) {
          if (this.ordenHoja !== 'personalizado' || !['ArrowUp', 'ArrowDown'].includes(evento.key)) return;
          const asa = evento.target.closest('.asa-orden-fila');
          const fila = asa?.closest('tr');
          if (!fila) return;
          evento.preventDefault();
          const despues = evento.key === 'ArrowDown';
          const tabla = evento.currentTarget;
          const zonas = this.zonasOrdenFila(tabla, fila.dataset.ordenAmbito);
          const indice = zonas.findIndex((z) => z.fila === fila);
          const destino = zonas[indice + (despues ? 1 : -1)];
          if (indice < 0 || !destino || !this.colocarFilaOrden(tabla, fila, destino.fila, despues)) return;
          this.$nextTick(() => { asa.focus({ preventScroll: true }); asa.scrollIntoView({ block: 'nearest', inline: 'nearest' }); });
        },

        colocarFilaOrden(tabla, fila, destino, despues) {
          const { ordenAmbito, ordenId } = fila.dataset;
          if (ordenAmbito !== destino.dataset.ordenAmbito) return false;
          const reducido = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
          const posiciones = reducido ? [] : this.filasOrdenablesVisibles(tabla).map((el) => [el, el.getBoundingClientRect().top]);
          if (!this.moverOrdenHoja(ordenAmbito, ordenId, destino.dataset.ordenId, despues)) return false;
          const nombre = fila.querySelector('.asa-orden-fila').getAttribute('aria-label').replace(/^Mover /, '');
          this.mensajeOrdenHoja = nombre + (despues ? ' se movió hacia abajo.' : ' se movió hacia arriba.');
          this.sonarVenta('colocarFila');
          this.$nextTick(() => {
            posiciones.forEach(([el, anterior]) => {
              if (!el.isConnected) return;
              const distancia = anterior - el.getBoundingClientRect().top;
              if (distancia) el.animate?.([{ translate: '0 ' + distancia + 'px' }, { translate: '0 0' }], { duration: 210, easing: 'ease-out' });
            });
          });
          return true;
        },

        ordenarNodos(nodos) {
          const out = (nodos || []).slice();
          if (this.ordenHoja === 'nombre') {
            out.sort((a, b) => String(a.nombre || a.id).localeCompare(String(b.nombre || b.id), 'es'));
          } else if (this.ordenHoja === 'cantidad') {
            out.sort((a, b) => {
              const va = Number((this.filaReal(a.id) || {}).venta) || 0;
              const vb = Number((this.filaReal(b.id) || {}).venta) || 0;
              return vb - va || String(a.nombre || a.id).localeCompare(String(b.nombre || b.id), 'es');
            });
          } else if (this.ordenHoja === 'personalizado') {
            out.sort((a, b) => this.indiceOrdenPersonal(a.id) - this.indiceOrdenPersonal(b.id));
          }
          return out;
        },

        tipoBebida(plato) {
          const nombre = plato && plato.nombre ? plato.nombre : plato;
          const n = this.norm(nombre);
          const extra = plato && plato.nombre ? this.norm([plato.categoria, plato.categorias, plato.grupoSos].filter(Boolean).join(' ')) : '';
          if (/gaseosa|inca kola|inkakola|coca[- ]?cola|sprite|fanta|guarana/.test(n) || extra.indexOf('gaseosa') !== -1) return 'gaseosas';
          const licor = /\b(vino|vinos|cerveza|pisco|ron|whisky|whiskey|vodka|chilcano|tequila|sangria|licor|licores|gin)\b/.test(n) || extra.indexOf('alcohol') !== -1 || extra.indexOf('vino') !== -1 || extra.indexOf('licor') !== -1;
          if (licor && !n.includes('vinagre')) return 'licores';
          if (/\bagua\b/.test(n)) return 'bebidas';
          return '';
        },

        prefijoBebida(tipo) {
          if (tipo === 'gaseosas') return 'gaseosa';
          if (tipo === 'bebidas') return 'agua';
          return 'licor';
        },

        detalleBebida(tipo) {
          if (tipo === 'gaseosas') return 'Gaseosa';
          if (tipo === 'bebidas') return 'Agua';
          return 'Licor';
        },

        claveBebida(prefijo, nombre) {
          const s = this.norm(nombre).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
          return prefijo + '-' + (s || 'bebida');
        },

        sincronizarBebidas() {
          const vistos = new Set();
          const lista = [];
          (this.platosCarta || []).forEach((p) => {
            const tipo = this.tipoBebida(p);
            if (!tipo) return;
            const clave = this.claveBebida(this.prefijoBebida(tipo), p.nombre);
            if (vistos.has(clave)) return;
            vistos.add(clave);
            lista.push({ tipo, clave, nombre: p.nombre });
          });
          const incaPersonal = { tipo: 'gaseosas', clave: 'gaseosa-inca-kola-300ml', nombre: 'Inca Kola 300ml' };
          if (!vistos.has(incaPersonal.clave)) {
            vistos.add(incaPersonal.clave);
            lista.push(incaPersonal);
          }
          lista.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
          this.rows = this.rows.filter((r) => (r.grupo !== 'gaseosas' && r.grupo !== 'licores' && r.grupo !== 'bebidas') || vistos.has(r.id));
          lista.forEach((b) => {
            this.claveDeFila[b.clave] = b.clave;
            const ya = this.filaReal(b.clave);
            if (ya) {
              ya.nombre = b.nombre;
              ya.grupo = b.tipo;
              return;
            }
            this.rows.push({
              id: b.clave,
              grupo: b.tipo,
              nombre: b.nombre,
              detalle: this.detalleBebida(b.tipo),
              unidad: 'unid',
              saldoAnterior: 0,
              ingreso: 0,
              correccion: 0,
              venta: 0,
              ritmoVentaDiario: 0,
              transformacion: 0,
              destinoTrans: '',
              inventario: null,
              crudo: 0,
              cocido: 0,
              tieneCocido: false,
              reservaClave: ''
            });
          });
          this.aplicarOpcionesCocido(this.cocidoOpciones);
          this.tocarHoja();
        },

        groupHasMatch(groupId) {
          if (groupId === 'pachamancas') return this.filtroCategoria === 'todos' && this.filasVistaPachamanca().length > 0;
          if (this.vistaPachamanca()) {
            if (['pollo', 'panceta', 'carnes', 'carnero'].indexOf(groupId) === -1) return false;
          } else if (this.filtroCategoria && this.filtroCategoria !== 'todos') {
            if (this.filtroCategoria === 'bebidas') {
              if (groupId !== 'gaseosas' && groupId !== 'licores' && groupId !== 'bebidas') return false;
            } else if (groupId !== this.filtroCategoria) {
              return false;
            }
          }
          const grupo = this.tableGroups.find((g) => g.id === groupId);
          if (grupo && grupo.sinDatos) {
            const busca = (this.busqueda || '').trim();
            if (!busca) return true;
            return this.getFilteredRowsByGroup(groupId).length > 0;
          }
          if (groupId === 'pollo') {
            const grupoPollo = this.tableGroups.find((g) => g.id === 'pollo');
            return grupoPollo ? this.filasDeGrupo(grupoPollo).length > 0 : false;
          }
          return this.getFilteredRowsByGroup(groupId).length > 0;
        },

        getRowsByGroup(groupId) {
          return this.rows.filter(r => r.grupo === groupId);
        },

        getFilteredRowsByGroup(groupId) {
          return this.ordenarFilas(this.rows.filter((r) => {
            if (r.grupo !== groupId || !this.matchesSearch(r) || !this.filaTablaVisible(r)) return false;
            if (this.filtroCategoria === 'todos' && this.filaPachamanca(r)) return false;
            return true;
          }));
        },

        getLooseRows() {
          return this.rows.filter(r => r.grupo === null);
        },

        getFilteredLooseRows() {
          return this.ordenarFilas(this.rows.filter((r) => {
            if (r.grupo !== null || !this.matchesSearch(r) || !this.filaTablaVisible(r)) return false;
            // Cerdo y humita ya van en el grupo Pachamancas. Pintarlos otra vez como sueltos duplicaba la fila.
            if (this.filtroCategoria === 'todos' && this.filaPachamanca(r)) return false;
            return true;
          }));
        },

        filaSuelta(row) {
          return {
            key: row.id,
            row: row,
            enGrupo: false,
            depth: 0,
            hasChildren: false,
            node: null,
            nombre: row.nombre,
            visible: true,
            connectUp: false,
            connectDown: false,
            trunkStartPolloFresco: false,
            trunkPassThrough: false,
            trunkEndPierna: false,
            connectorTitle: ''
          };
        },

        filasSueltas() {
          const firma = this.claveVistaHoja();
          if (this._sueltas && this._sueltas.firma === firma) return this._sueltas.list;
          const list = this.getFilteredLooseRows().map((row) => this.filaSuelta(row));
          this._sueltas = { firma, list };
          return list;
        },

        filasVistaPachamanca() {
          const porId = this.indiceFilas();
          const rows = [];
          const ids = this.idsPachamanca();
          for (let i = 0; i < ids.length; i++) {
            const row = porId.get(ids[i]);
            if (row && this.matchesSearch(row) && this.filaTablaVisible(row)) rows.push(row);
          }
          const lista = this.ordenHoja === 'hoja' ? rows : this.ordenarFilas(rows);
          return lista.map((row) => this.filaSuelta(row));
        },

        bloquesHoja() {
          const groups = this.tableGroups || [];
          let opens = '';
          for (let i = 0; i < groups.length; i++) {
            const g = groups[i];
            opens += g.id + (g.open ? '1' : '0') + (g.staggerKey || 0) + ',';
          }
          const firma = this.claveVistaHoja() + '|' + opens;
          if (this._bloques && this._bloques.firma === firma) return this._bloques.list;
          if (this.filtroCategoria === 'emergencia') {
            const q = (this.busqueda || '').trim().toLowerCase();
            const rows = this.filasEmergencia().filter((row) => !q || row.nombre.toLowerCase().includes(q) || (row.detalle && row.detalle.toLowerCase().includes(q)));
            this._bloques = { firma, list: [{ key: 'emergencia', suelto: true, group: null, filas: rows.map((row) => this.filaSuelta(row)) }] };
            return this._bloques.list;
          }
          if (this.vistaPachamanca()) {
            const solo = [{ key: 'pachamanca', suelto: true, group: null, filas: this.filasVistaPachamanca() }];
            this._bloques = { firma, list: solo };
            return solo;
          }
          const list = [];
          const personalizado = this.ordenHoja === 'personalizado';
          for (let i = 0; i < groups.length; i++) {
            const group = groups[i];
            const filas = this.filasDeGrupo(group);
            const raiz = group.id === 'pollo' ? this.arbolPollo : this.arbolesGrupo[group.id];
            const necesitaCabecera = personalizado && (this.bosquesGrupo[group.id] || (raiz && !filas.some((f) => f.node?.id === raiz.id)));
            const cabeceraOrden = necesitaCabecera && ({ pollo: 'Pollo', pato: 'Pato' }[group.id] || group.nombre);
            list.push({ key: 'g-' + group.id, suelto: false, group, filas, cabeceraOrden });
            if (group.id === 'pollo' && this.filtroCategoria === 'todos') {
              list.push({
                key: 'g-pachamancas',
                suelto: false,
                group: this.grupoPachamancas,
                filas: this.filasVistaPachamanca().map((f) => Object.assign({}, f, { enGrupo: true, visible: this.grupoPachamancas.open !== false }))
              });
            }
          }
          const sueltos = this.filasSueltas();
          if (personalizado) {
            list.push(...sueltos.map((fila) => ({ key: 's-' + fila.row.id, suelto: true, group: null, filas: [fila] })));
            list.sort((a, b) => this.indiceOrdenPersonal('bloque:' + a.key) - this.indiceOrdenPersonal('bloque:' + b.key));
          } else {
            list.push({ key: 'sueltos', suelto: true, group: null, filas: sueltos });
          }
          this._bloques = { firma, list };
          return list;
        },

        filasEmergencia() {
          return (this.rows || []).filter((row) => row && !this.filaFueraDeTabla(row) && this.emergenciaFila(row));
        },

        claseFilaHoja(item) {
          const row = item.row || {};
          const marca = this.updatedRows[row.id] ? 'row-updated-bar' : '';
          const ir = this.filaResaltadaId === row.id ? 'fila-resaltada-ir' : '';
          if (!item.enGrupo) return [marca, ir, 'bg-[#14141f] hover:bg-[#1a1a28] transition-colors fila-suelta'];
          return [
            row.isNew ? 'row-slide-in' : 'stagger-fade-in',
            marca,
            ir,
            item.depth === 0 ? 'bg-[#1a1a28]' : 'bg-[#14141f]',
            'hover:bg-[#232336] transition-colors'
          ];
        },

        estiloFilaHoja(item, idx, group) {
          const row = item.row || {};
          if (!item.enGrupo) return this.rowBgColors[row.id] ? ('background-color:' + this.rowBgColors[row.id]) : '';
          const fondo = this.colorFondoFila(row, group, item);
          return 'animation-delay: ' + (idx * 45) + 'ms; transition-delay: ' + (idx * 45) + 'ms' + (fondo ? ';background-color:' + fondo : '');
        },

        getRow(id) {
          return this.rows.find(r => r.id === id) || { saldoAnterior: 0, ingreso: 0, correccion: 0, venta: 0, transformacion: 0, inventario: null, saldoAnteriorCocido: 0, ingresoCocido: 0, correccionCocido: 0, ventaCocido: 0, transformacionCocido: 0, inventarioCocido: null, tieneCocido: false, crudo: 0, cocido: 0 };
        },

        getGroupName(groupId) {
          if (!groupId) return 'Fila sola (Sin grupo)';
          const g = this.tableGroups.find(x => x.id === groupId);
          return g ? g.nombre : 'Fila sola';
        },

        // Fórmulas de Inventario Tabla
        tiposDe(row) {
          if (row && row.soloCocido) return ['cocido'];
          return row && row.tieneCocido ? ['crudo', 'cocido'] : ['crudo'];
        },

        tipoConteoDe(row) {
          if (row && row.soloCocido) return 'cocido';
          if (row && row.tieneCocido) return this.countForm.tipo || 'crudo';
          return 'crudo';
        },

        campoTipo(base, tipo) {
          return tipo === 'cocido' ? base + 'Cocido' : base;
        },

        valorTipo(row, base, tipo) {
          const n = Number(row && row[this.campoTipo(base, tipo)]) || 0;
          // Lo que salió a un vinculado (sandwich, filete, pecho, pierna) también es transformación,
          // aunque el pase haya quedado solo anotado en el destino.
          if (base !== 'transformacion' || tipo === 'cocido' || !row) return n;
          return this.redondear3(n + this.extraTransformacionVinculada(row));
        },

        etiquetaTipo(tipo, row) {
          if (tipo === 'cocido') return 'Cocido';
          const id = row && typeof row === 'object' ? row.id : row;
          if (id === 'pollo_pachamanca' || id === 'pecho_pachamanca' || id === 'carne_pachamanca' || id === 'carnero_pachamanca' || id === 'cerdo_pachamanca' || id === 'pollada') return 'Macerado';
          return 'Crudo';
        },

        conteoTipo(row, tipo) {
          const v = row ? row[this.campoTipo('inventario', tipo)] : null;
          return v === null || v === undefined || v === '' ? null : Number(v);
        },

        // null = todavía no se anotó. El 0 es un saldo real vacío, no un guion.
        saldoRealTipo(row, tipo) {
          if (!row) return null;
          const v = row[this.campoTipo('saldoReal', tipo)];
          return v === null || v === undefined || v === '' ? null : Number(v);
        },

        // Ingreso bruto para calcular el stock antes de descontar movimientos de salida.
        // Un saldo anterior negativo (Debes) se resta: 12 de ingreso − 2 que se deben = 10.
        calcIngresoTotalTipo(row, tipo) {
          return this.redondear3(this.valorTipo(row, 'saldoAnterior', tipo) + this.valorTipo(row, 'ingreso', tipo));
        },

        // Queda = ingreso bruto − venta − transformación + cubierta + corrección. Es el stock de la fila,
        // el mismo número en la tabla, en Transformar y en el lápiz. Lo calcula igual el servidor.
        esPiezaPolloEntera(id) {
          return id === 'pechuga' || id === 'pierna';
        },

        // Pecho y pierna son piezas. Un sándwich suelto o un octavo no los parte.
        calcSaldoTipo(row, tipo) {
          const saldo = Math.max(0, this.quedaSinTopeTipo(row, tipo));
          if (row && this.esPiezaPolloEntera(row.id)) return Math.round(saldo);
          return saldo;
        },

        calcSaldoRealTipo(row, tipo) {
          return this.calcSaldoTipo(row, tipo);
        },

        // Sobrante (+) o faltante (−) que encontró el último conteo frente al stock de ese momento.
        calcDiferenciaTipo(row, tipo) {
          if (this.conteoTipo(row, tipo) === null) return null;
          return this.redondear3(Number(row[this.campoTipo('difConteo', tipo)]) || 0);
        },

        // id → nodo del árbol. Los árboles (arbolPollo, arbolesGrupo) son fijos: se indexan una vez.
        // Antes cada platosDirectosDe/platosOcultosDe hacía una búsqueda recursiva, varias veces por fila y por pintado.
        nodoInventario(id) {
          const pollo = this.arbolPollo;
          const grupos = this.arbolesGrupo || {};
          let cache = this._idxNodos;
          if (!cache || cache.pollo !== pollo || cache.grupos !== grupos) {
            const map = new Map();
            const walk = (nodo) => {
              if (!nodo) return;
              if (nodo.id != null && !map.has(nodo.id)) map.set(nodo.id, nodo);
              (nodo.children || []).forEach(walk);
            };
            walk(pollo);
            Object.keys(grupos).forEach((k) => walk(grupos[k]));
            cache = { pollo, grupos, map };
            this._idxNodos = cache;
          }
          if (cache.map.has(id)) return cache.map.get(id);
          return this.nodoInventarioBuscar(id);
        },

        nodoInventarioBuscar(id) {
          const buscar = (nodo) => {
            if (!nodo) return null;
            if (nodo.id === id) return nodo;
            const hijos = nodo.children || [];
            for (let i = 0; i < hijos.length; i++) {
              const hallado = buscar(hijos[i]);
              if (hallado) return hallado;
            }
            return null;
          };
          const pollo = buscar(this.arbolPollo);
          if (pollo) return pollo;
          const grupos = this.arbolesGrupo || {};
          const ids = Object.keys(grupos);
          for (let i = 0; i < ids.length; i++) {
            const hallado = buscar(grupos[ids[i]]);
            if (hallado) return hallado;
          }
          return null;
        },

        platosOcultosDe(rowId) {
          const nodo = this.nodoInventario(rowId);
          const out = [];
          const walk = (n) => {
            (n.children || []).forEach((ch) => {
              if (ch.plato) out.push(ch);
              else walk(ch);
            });
          };
          if (nodo) walk(nodo);
          return out;
        },

        saldoPlatosOcultos(row) {
          if (!row) return 0;
          return this.platosOcultosDe(row.id).reduce((a, n) => {
            const hijo = this.filaReal(n.id);
            if (!hijo) return a;
            return a + this.tiposDe(hijo).reduce((s, t) => s + this.calcSaldoTipo(hijo, t), 0);
          }, 0);
        },

        calcIngresoTotal(row) {
          return this.tiposDe(row).reduce((a, t) => a + this.calcIngresoTotalTipo(row, t), 0);
        },

        calcSaldo(row) {
          return this.tiposDe(row).reduce((a, t) => a + this.calcSaldoTipo(row, t), 0) + this.saldoPlatosOcultos(row);
        },

        calcSaldoReal(row) {
          return this.tiposDe(row).reduce((a, t) => a + this.calcSaldoRealTipo(row, t), 0);
        },

        platosDirectosDe(rowId) {
          const nodo = this.nodoInventario(rowId);
          return ((nodo && nodo.children) || []).filter((ch) => ch && ch.plato);
        },

        filasTransformacionDe(row) {
          if (!row) return [];
          const clavePadre = this.claveDeFila[row.id];
          const vistos = new Set();
          const out = [];
          this.platosDirectosDe(row.id).forEach((n) => {
            if (this.esPlatoRepetidoDeLena(n)) return;
            const hijo = this.filaReal(n.id);
            if (!hijo || hijo.id === row.id) return;
            const clave = this.claveDeFila[hijo.id];
            if (clave && clavePadre && clave === clavePadre) return;
            const marca = clave || hijo.id;
            if (vistos.has(marca)) return;
            vistos.add(marca);
            out.push(hijo);
          });
          return out;
        },

        saldoAnteriorColumnaTipo(row, tipo) {
          return this.redondear3(this.valorTipo(row, 'saldoAnterior', tipo));
        },

        // La hoja en pantalla es el día de hoy (no un turno ni un rango).
        vistaEsHoy() {
          const r = this.rangoVista() || {};
          if (r.turno === 'noche') return false;
          const hoy = this.ymdOperativo();
          const dia = (v) => String(v || '').slice(0, 10);
          return dia(r.desde) === hoy && dia(r.hasta) === hoy;
        },

        // Las ventas anteriores al 30 de noviembre de 2026 no generan deuda.
        corteDebes() {
          return '2026-11-30';
        },

        diaEnCorteDebes(fecha) {
          if (!fecha) return false;
          return this.ymdOperativo(fecha) >= this.corteDebes();
        },

        periodoEnCorteDebes() {
          const hasta = String((this.rangoVista() || {}).hasta || this.ymdOperativo()).slice(0, 10);
          return hasta >= this.corteDebes();
        },

        // Lo que se debe desde el 30/11/2026: apertura negativa de un día ya incluido, o la venta de ese día que dejó el stock en negativo.
        deudaSaldoAnteriorCelda(row, tipo) {
          if (!this.periodoEnCorteDebes()) return 0;
          const n = this.cifraGrupo(row, 'saldoAnterior', tipo);
          if (n < -0.0004) return this.redondear3(-n);
          const falta = -this.faltanteCelda(row, tipo);
          return falta > 0.0004 ? this.redondear3(falta) : 0;
        },

        textoSaldoAnteriorCelda(row, tipo) {
          const n = this.cifraGrupo(row, 'saldoAnterior', tipo);
          const deuda = this.deudaSaldoAnteriorCelda(row, tipo);
          if (deuda > 0) return 'Debes ' + this.formatNum(deuda);
          return this.formatNum(n);
        },

        // El ingreso ya cubrió la venta: el cuadro deja el rojo y vuelve al estilo normal.
        deudaCubierta(row, tipo) {
          if (!(this.deudaSaldoAnteriorCelda(row, tipo) > 0)) return false;
          return !(this.faltanteCelda(row, tipo) < -0.0004);
        },

        // Transformar: aviso rojo solo mientras aún falta ingresar lo debido.
        deudaVisibleCuadro(row) {
          if (!row || this.deudaCubierta(row)) return 0;
          return this.deudaSaldoAnteriorCelda(row) || 0;
        },

        mostrarDetalleVentaCuadro(row) {
          return this.ventaComandasCocido(row) > 0 || this.deudaVisibleCuadro(row) > 0;
        },

        claseSaldoAnterior(row, tipo) {
          if (this.deudaCubierta(row, tipo)) return 'debes-saldado';
          if (this.deudaSaldoAnteriorCelda(row, tipo)) return 'saldo-anterior-alarma';
          return this.ajusteAperturaCelda(row, tipo) ? 'text-amber-300' : (tipo === 'cocido' ? 'text-amber-200' : 'text-purple-200');
        },

        platosDeudaDe(row) {
          const acc = [];
          const unir = (lista) => {
            (lista || []).forEach((p) => {
              if (!p || !this.diaEnCorteDebes(p.fecha)) return;
              const nombre = String(p.nombre || '').trim();
              if (!nombre) return;
              acc.push({
                nombre,
                cantidad: Number(p.cantidad) || 0,
                comanda: p.comanda || '—',
                comandaId: p.comandaId || '',
                hora: p.fecha,
                manual: false
              });
            });
          };
          this.filasDelGrupo(row).forEach((fila) => {
            unir(fila.deudaPlatos);
            unir(fila.deudaPlatosCocido);
          });
          return acc;
        },

        // Ventas del producto desde el 30/11/2026, aunque el detalle no traiga hora.
        ventasDeuda(row) {
          const claves = new Set(this.clavesVentaDe(row));
          const out = [];
          const partesDe = (v) => {
            const d = v && v.detalle;
            if (Array.isArray(d) && d.length) return d;
            if (d && typeof d === 'object') {
              const vals = Object.values(d).filter((p) => p && typeof p === 'object');
              if (vals.length) return vals;
            }
            return [{
              nombre: (v && v.nombre) || row.nombre,
              cantidad: v && v.cantidad,
              comanda: (v && v.comanda) || '',
              comandaId: (v && v.comandaId) || '',
              hora: v && v.fecha
            }];
          };
          (this.ventasPeriodo || []).forEach((v) => {
            const rubro = v && (v.rubro || v.plato);
            if (!v || !claves.has(rubro)) return;
            if (v.fecha && !this.diaEnCorteDebes(v.fecha)) return;
            partesDe(v).forEach((p) => {
              const cantidad = Number(p && p.cantidad) || 0;
              if (!(cantidad > 0)) return;
              const hora = (p && (p.hora || p.fecha)) || v.fecha;
              if (hora && !this.diaEnCorteDebes(hora) && v.fecha && !this.diaEnCorteDebes(v.fecha)) return;
              const comanda = String((p && p.comanda) || v.comanda || '').trim();
              const comandaId = String((p && p.comandaId) || v.comandaId || '').trim();
              out.push({
                nombre: (p && p.nombre) || v.nombre || row.nombre,
                cantidad,
                comanda: comanda || '—',
                comandaId,
                hora,
                manual: false
              });
            });
          });
          return out.sort((a, b) => new Date(a.hora || 0) - new Date(b.hora || 0));
        },

        platoDeudaPorDefecto(row) {
          if (row && row.id === 'sandwich') return 'Pan con pollo';
          const declarados = this.platosDeclaradosEnTabla(row);
          return (declarados[0] && declarados[0].nombre) || (row && row.nombre) || 'Plato';
        },

        // Las comandas que cubren lo que se debe. Si no hay comanda, igual dice el plato.
        lineasDeuda(row) {
          const deuda = this.deudaSaldoAnteriorCelda(row);
          if (!(deuda > 0) || !row) return [];
          const ventas = this.ventasDeuda(row);
          const llevadas = this.platosDeudaDe(row);
          // Preferir la lista que trae número de comanda (p. ej. Inca Kola 300ml).
          const conComanda = (lista) => (lista || []).some((l) => l && l.comanda && l.comanda !== '—');
          let pool;
          if (conComanda(ventas)) pool = ventas.slice();
          else if (conComanda(llevadas)) pool = llevadas.slice();
          else pool = (ventas.length ? ventas : llevadas).slice();
          let falta = deuda;
          const out = [];
          for (let i = pool.length - 1; i >= 0 && falta > 0.0004; i--) {
            const linea = pool[i];
            const n = Math.min(Number(linea.cantidad) || 0, falta);
            if (n > 0.0004) out.push(Object.assign({}, linea, { cantidad: this.redondear3(n) }));
            falta = this.redondear3(falta - n);
          }
          if (!out.length) {
            out.push({ nombre: this.platoDeudaPorDefecto(row), cantidad: deuda, comanda: '—', comandaId: '', hora: null, manual: false });
          }
          return out.reverse();
        },

        abrirDeudaVenta(row) {
          if (!row) return;
          this.deudaLupa = {
            nombre: row.nombre,
            cantidad: this.deudaSaldoAnteriorCelda(row),
            lineas: this.lineasDeuda(row)
          };
        },

        esFilaPapas(row) {
          if (!row) return false;
          if (row.id === 'papas') return true;
          const n = this.norm(row.nombre || '');
          return n === 'papas' || n === 'papa';
        },

        quedaSinTopeTipo(row, tipo) {
          return this.redondear3(this.calcIngresoTotalTipo(row, tipo)
            + this.valorTipo(row, 'correccion', tipo)
            - this.valorTipo(row, 'venta', tipo)
            - this.valorTipo(row, 'transformacion', tipo)
            + this.valorTipo(row, 'cubierta', tipo));
        },

        esVentaStockGeneral(rubro) {
          const clave = String(rubro || '');
          return clave === 'helados' || clave === 'delicias' || clave === 'yuca' || clave === 'cuy' || clave === 'bisteck' || clave === 'lomo-fino' || clave === 'carne-guiso' || clave === 'seco-res' || clave === 'humita' || clave === 'trucha' || clave === 'filete-trucha' || clave === 'pieza-pescado' || clave === 'mariscos' || clave === 'filete' || clave.indexOf('frugos') === 0 || clave.indexOf('pizza') === 0 || clave.indexOf('gaseosa-') === 0 || clave.indexOf('licor-') === 0 || clave.indexOf('agua-') === 0;
        },

        stockGeneral(row) {
          if (!row) return false;
          const grupo = row.grupo;
          if (grupo === 'gaseosas' || grupo === 'licores' || grupo === 'bebidas') return true;
          const id = String(row.id || '');
          const clave = String((this.claveDeFila && this.claveDeFila[id]) || id);
          if (id === 'helados' || id === 'delicias' || id === 'yuca' || id === 'cuy' || id === 'carne_bistec' || id === 'lomo_fino' || id === 'carne_guiso' || id === 'frugos_15' || id === 'pizza_30' || id === 'pizza_20' || id === 'humita' || id === 'trucha_entera' || id === 'filete_trucha' || id === 'pieza_pescado' || id === 'mariscos' || id === 'filete') return true;
          return clave === 'helados' || clave === 'delicias' || clave === 'yuca' || clave === 'cuy' || clave === 'bisteck' || clave === 'lomo-fino' || clave === 'carne-guiso' || clave === 'seco-res' || clave === 'humita' || clave === 'trucha' || clave === 'filete-trucha' || clave === 'pieza-pescado' || clave === 'mariscos' || clave === 'filete' || clave.indexOf('frugos') === 0 || clave.indexOf('pizza') === 0 || clave.indexOf('gaseosa-') === 0 || clave.indexOf('licor-') === 0 || clave.indexOf('agua-') === 0;
        },

        // La fila Arroz con pollo es el plato de octavo. La venta de ese nombre sale de Arroz verde + pato.
        emergenciaDeArrozConPollo(row) {
          if (!row) return false;
          return row.id === 'arroz_con_pollo' || this.claveDeFila[row.id] === 'arroz-pollo';
        },

        // Emergencia: se restó más de lo que había. Se ve en este día; mañana abre en 0.
        emergenciaTipo(row, tipo) {
          if (!row || this.esFilaPapas(row) || this.emergenciaDeArrozConPollo(row)) return false;
          return this.faltantePendienteTipo(row, tipo) < -0.0004;
        },

        faltantePendienteTipo(row, tipo) {
          return Math.min(0, this.redondear3(this.quedaSinTopeTipo(row, tipo) + this.valorTipo(row, 'ajusteEmergencia', tipo)));
        },

        emergenciaFila(row) {
          if (!row || this.esFilaPapas(row) || this.emergenciaDeArrozConPollo(row)) return false;
          return this.tiposDe(row).some((tipo) => this.emergenciaTipo(row, tipo));
        },

        tituloQueda(row, tipo) {
          const emergencia = tipo ? this.emergenciaTipo(row, tipo) : this.emergenciaFila(row);
          if (!emergencia) return 'Queda';
          const n = tipo ? this.faltantePendienteTipo(row, tipo) : this.tiposDe(row).reduce((a, t) => a + this.faltantePendienteTipo(row, t), 0);
          return 'Emergencia: faltan ' + this.formatNum(Math.abs(n)) + '. Se restó más de lo que había. Resuélvelo en Descuadre.';
        },

        saldoAnteriorColumna(row) {
          return this.redondear3(this.tiposDe(row).reduce((a, t) => a + this.saldoAnteriorColumnaTipo(row, t), 0));
        },

        textoSaldoAnterior(row, tipo) {
          const valor = tipo ? this.saldoAnteriorColumnaTipo(row, tipo) : this.saldoAnteriorColumna(row);
          return String(this.formatNum(valor));
        },

        ajusteAperturaFila(row, tipo) {
          const tipos = tipo ? [tipo] : this.tiposDe(row);
          return this.redondear3(tipos.reduce((a, t) => a + this.valorTipo(row, 'ajusteApertura', t), 0));
        },

        tituloSaldoAnterior(row, tipo) {
          const tipos = tipo ? [tipo] : this.tiposDe(row);
          const ayer = this.redondear3(tipos.reduce((a, t) => a + this.valorTipo(row, 'cierreAnterior', t), 0));
          const ajuste = this.ajusteAperturaFila(row, tipo);
          const cierre = this.periodoVista() === 'noche' ? 'en el turno Día' : 'el día anterior';
          if (Math.abs(ajuste) < 0.0005) return 'Lo que quedó ' + cierre + ': ' + this.formatNum(ayer);
          return 'Quedó ' + this.formatNum(ayer) + ' ' + cierre + '. Ajuste de apertura: ' + (ajuste > 0 ? '+' : '−') + this.formatNum(Math.abs(ajuste)) + '.';
        },

        // Tres situaciones distintas, cada una con su salida:
        // emergencia = se restó más de lo que había · apertura = hoy no abre con lo que quedó ayer
        // · conteo = lo contado no coincidía con el stock (ya quedó corregido, es informativo).
        ajusteAperturaPendiente(row, tipo) {
          const ajuste = this.valorTipo(row, 'ajusteApertura', tipo);
          if (Math.abs(ajuste) < 0.0005) return 0;
          const inicio = new Date(this.fechaSaldoAnterior()).getTime();
          const fin = inicio + 86400000;
          const editado = (this.movimientosPeriodo || []).reduce((suma, m) => {
            if (!m || m.rubro !== this.claveDeFila[row.id] || m.clase !== 'ingreso') return suma;
            if ((m.tipoProducto || 'crudo') !== tipo || !String(m.motivo || '').startsWith('Ajuste apertura · Editar stock')) return suma;
            const fecha = new Date(m.fecha).getTime();
            if (!Number.isFinite(fecha) || fecha < inicio || fecha >= fin) return suma;
            return suma + (Number(m.cantidad) || 0);
          }, 0);
          // El lápiz establece una apertura elegida por el usuario; no es un descuadre.
          return this.redondear3(ajuste - editado);
        },

        filasDescuadre() {
          const n = (v) => this.formatNum(this.redondear3(v));
          const omitidos = new Set(this.descuadresOmitidos[this.queryRango(this.rangoVista())] || []);
          const out = [];
          (this.rows || []).forEach((row) => {
            if (!row || !row.id || this.esFilaPapas(row) || !this.claveDeFila[row.id]) return;
            this.tiposDe(row).forEach((tipo) => {
              const base = { id: row.id, nombre: row.nombre, tipo, etiqueta: this.etiquetaTipo(tipo, row) };
              const firma = (clase, ...cifras) => [this.claveDeFila[row.id], tipo, clase, ...cifras.map((v) => this.redondear3(v))].join('|');
              if (this.emergenciaTipo(row, tipo)) {
                const falta = -this.faltantePendienteTipo(row, tipo);
                const crudoLibre = this.crudoLibreParaCocido(row, tipo);
                out.push(Object.assign({}, base, {
                  clase: 'emergencia', orden: 0, falta, crudoLibre, firma: firma('emergencia', falta),
                  titulo: 'Faltan ' + n(falta),
                  explica: 'Se vendió o se descargó más de lo que había.' + (crudoLibre > 0 ? ' Hay ' + n(crudoLibre) + ' en crudo.' : '')
                }));
              }
              const ajuste = this.ajusteAperturaPendiente(row, tipo);
              if (Math.abs(ajuste) > 0.0004) {
                const cierreAnterior = this.valorTipo(row, 'cierreAnterior', tipo);
                const apertura = this.saldoAnteriorColumnaTipo(row, tipo);
                out.push(Object.assign({}, base, {
                  clase: 'apertura', orden: 1, ajuste: this.redondear3(ajuste),
                  firma: firma('apertura', ajuste, cierreAnterior, apertura),
                  titulo: (ajuste > 0 ? '+' : '−') + n(Math.abs(ajuste)),
                  explica: 'Quedó ' + n(cierreAnterior) + ' el día anterior y abre con ' + n(apertura) + '.'
                }));
              }
              const dif = this.calcDiferenciaTipo(row, tipo);
              if (dif !== null && Math.abs(dif) > 0.0004) {
                const contado = this.conteoTipo(row, tipo);
                out.push(Object.assign({}, base, {
                  clase: 'conteo', orden: 2,
                  firma: firma('conteo', dif, contado),
                  titulo: (dif > 0 ? 'Sobraron ' : 'Faltaron ') + n(Math.abs(dif)),
                  explica: 'Se contó ' + n(contado) + ' y el sistema esperaba ' + n(contado - dif) + '. El stock ya quedó en lo contado.'
                }));
              }
            });
          });
          out.sort((a, b) => (a.orden - b.orden) || String(a.nombre).localeCompare(String(b.nombre), 'es'));
          return out.filter((aviso) => !omitidos.has(aviso.firma));
        },

        registrarDescuadresOmitidos(q, avisos) {
          if (!avisos.length) return;
          this.descuadresOmitidos[q] = [...new Set([...(this.descuadresOmitidos[q] || []), ...avisos])];
        },

        async omitirDescuadre(item) {
          if (!item || this.descuadreGuardando) return;
          const q = this.queryRango(this.rangoVista());
          if (this._cacheKardex[this.vistaKardex()]?.q !== q) {
            this.toastMessage = 'Espera a que termine de cargar este período.';
            return;
          }
          this.descuadreGuardando = item.firma;
          try {
            await this.api('/inventario/descuadres/omitidos?' + q, {
              method: 'PUT', body: JSON.stringify({ aviso: item.firma })
            });
            this.registrarDescuadresOmitidos(q, [item.firma]);
            this.toastMessage = 'Se quitó el aviso de ' + item.nombre + '.';
          } catch (e) {
            this.toastMessage = e.message || 'No se pudo quitar el aviso';
          } finally {
            this.descuadreGuardando = '';
          }
        },

        // Lo que pide atención. Las diferencias de conteo ya están resueltas: no prenden la alerta.
        cuentaDescuadre() {
          return this.filasDescuadre().filter((i) => i.clase !== 'conteo').length;
        },

        crudoLibreParaCocido(row, tipo) {
          if (!row || tipo !== 'cocido' || !row.tieneCocido || row.soloCocido) return 0;
          return this.redondear3(Math.max(0, this.calcSaldoTipo(row, 'crudo') - (this.reservaDe(row.id, 'crudo') || 0)));
        },

        // Fecha para escribir en el período que se está viendo. Hoy: la pone el servidor. Un día pasado: su cierre.
        fechaCierreVista() {
          const hasta = String((this.rangoVista() || {}).hasta || '');
          if (!/^\d{4}-\d{2}-\d{2}$/.test(hasta) || hasta >= this.ymdOperativo()) return undefined;
          return this.diaOffset(hasta, 1) + 'T03:59:00-05:00';
        },

        fechaSaldoRealVista() {
          if (this.rangoVista().turno === 'dia') {
            const corte = Date.parse(this.primerCierreHoyAt);
            if (Number.isFinite(corte)) return new Date(corte - 1).toISOString();
          }
          return this.fechaCierreVista();
        },

        async resolverDescuadre(item, accion) {
          if (!item || this.descuadreGuardando) return;
          this.descuadreGuardando = item.id + '|' + item.tipo + '|' + item.clase;
          try {
            await this.aplicarDescuadre(item, accion);
          } catch (e) {
            this.toastMessage = (e && e.message) || 'No se pudo resolver el descuadre';
          } finally {
            this.descuadreGuardando = '';
            await this.cargarKardex();
          }
        },

        async aplicarDescuadre(item, accion) {
          const row = this.filaReal(item.id);
          const clave = row && this.claveDeFila[row.id];
          if (!row || !clave) return;
          if (accion === 'apertura') {
            const ajuste = this.ajusteAperturaPendiente(row, item.tipo);
            if (!ajuste) return;
            await this.paso(clave, item.tipo, -ajuste, 'Ajuste apertura · vuelve a lo que quedó ayer', 'ingreso', row.nombre, this.fechaAjusteApertura());
            this.toastMessage = row.nombre + ': abre otra vez con lo que quedó el día anterior.';
            return;
          }
          let falta = -this.faltantePendienteTipo(row, item.tipo);
          if (!(falta > 0)) return;
          if (accion === 'crudo') {
            const n = Math.round(Math.min(falta, this.crudoLibreParaCocido(row, item.tipo)));
            if (!(n > 0)) {
              this.toastMessage = 'No hay crudo libre para cubrir el cocido de ' + row.nombre + '.';
              return;
            }
            if (this.pasarCrudoACocido(row.id, n) === false) return;
            await (this._colaTransformar || Promise.resolve());
            this.toastMessage = 'Se pasaron ' + this.formatNum(n) + ' de crudo a cocido en ' + row.nombre + '.';
            return;
          }
          await this.paso(clave, item.tipo, falta, 'Ingreso de emergencia ' + item.tipo, 'ingreso', row.nombre, this.fechaCierreVista());
          this.toastMessage = 'Se ingresaron ' + this.formatNum(falta) + ' en ' + row.nombre + '.';
        },

        // Resuelve las emergencias: primero con el crudo disponible, y lo que falte con un ingreso.
        async resolverTodosDescuadres() {
          if (this.descuadreGuardando) return;
          const lista = this.filasDescuadre().filter((i) => i.clase === 'emergencia');
          if (!lista.length) return;
          this.descuadreGuardando = 'todos';
          try {
            for (const item of lista) {
              if (item.crudoLibre > 0) {
                await this.aplicarDescuadre(item, 'crudo');
                await this.cargarKardex();
              }
              await this.aplicarDescuadre(item, 'ingreso');
            }
          } catch (e) {
            this.toastMessage = (e && e.message) || 'No se pudo resolver el descuadre';
          } finally {
            this.descuadreGuardando = '';
            await this.cargarKardex();
          }
        },

        filaSaldoSolo(row) {
          return !!(row && row.id === 'trozo_panceta');
        },

        ingresoTotalColumnaTipo(row, tipo) {
          const sectores = tipo === 'crudo' && this.esFilaOctavo(row) ? this.resumenSectoresOctavoPeriodo().salida : 0;
          const neto = this.calcIngresoTotalTipo(row, tipo) - this.valorTipo(row, 'transformacion', tipo) - sectores;
          // Debes 2 con ingreso 0 no se muestra como −2. El faltante sigue en Debes y en Queda.
          return this.redondear3(Math.max(0, neto));
        },

        ingresoTotalColumna(row) {
          return this.redondear3(this.tiposDe(row).reduce((a, t) => a + this.ingresoTotalColumnaTipo(row, t), 0));
        },

        // Platos que cuelgan de esta fila para las columnas agrupadas y el desglose.
        miembrosGrupo(row) {
          if (!row || this.filaSaldoSolo(row) || this.filaPachamancaIndependiente(row)) return [];
          return this.filasTransformacionDe(row);
        },

        tieneGrupo(row) {
          return this.miembrosGrupo(row).length > 0;
        },

        sumaGrupo(row, leer) {
          return this.redondear3(this.miembrosGrupo(row).reduce((a, hijo) => a + leer(hijo), leer(row)));
        },

        saldoAnteriorGrupo(row) {
          return this.sumaGrupo(row, (f) => this.saldoAnteriorColumna(f));
        },

        ingresoTotalGrupo(row) {
          return this.sumaGrupo(row, (f) => this.ingresoTotalColumna(f));
        },

        ventaGrupo(row) {
          return this.sumaGrupo(row, (f) => this.ventaColumna(f));
        },

        quedaGrupo(row) {
          return this.sumaGrupo(row, (f) => this.saldoRealColumna(f));
        },

        filasDelGrupo(row) {
          return [row].concat(this.miembrosGrupo(row));
        },

        leerColumnaGrupo(columna, fila, tipo) {
          if (columna === 'saldoAnterior') return this.saldoAnteriorColumnaTipo(fila, tipo);
          if (columna === 'ingresoTotal') return this.ingresoTotalColumnaTipo(fila, tipo);
          if (columna === 'saldo') return this.calcSaldoTipo(fila, tipo);
          if (columna === 'queda') return this.saldoRealColumnaTipo(fila, tipo);
          return this.valorTipo(fila, columna, tipo);
        },

        tiposDelCuadro(fila, tipo) {
          return this.tiposDe(fila).filter((t) => !tipo || t === tipo);
        },

        // Lo que muestra un cuadro de la tabla. Sin platos es el número de la fila;
        // con platos, la suma del grupo. Sin tipo suma crudo y cocido.
        cifraGrupo(row, columna, tipo) {
          return this.redondear3(this.filasDelGrupo(row).reduce((suma, fila) => (
            suma + this.tiposDelCuadro(fila, tipo).reduce((a, t) => a + this.leerColumnaGrupo(columna, fila, t), 0)
          ), 0));
        },

        cifraCelda(row, columna, tipo) {
          return this.cifraGrupo(row, columna, row && row.tieneCocido ? tipo : undefined);
        },

        cifraIngresoTabla(row, columna, tipo) {
          if (columna === 'ingreso') {
            if (row.tieneCocido && row.id !== 'tira_panceta') return this.cifraGrupo(row, columna, tipo);
            const filas = row.id === 'pierna' ? [row] : this.filasDelGrupo(row);
            return this.redondear3(filas.reduce((suma, fila) => suma + this.tiposDelCuadro(fila, tipo)
              .reduce((a, t) => a + this.ingresoAnotadoTipo(fila, t), 0), 0));
          }
          return this.cifraGrupo(row, columna, tipo);
        },

        sumaIngresoTotalGrupo(row) {
          return this.sumaGrupo(row, (fila) => this.sumaIngresoTotalFila(fila));
        },

        restaIngresoTotalGrupo(row) {
          return this.sumaGrupo(row, (fila) => this.restaIngresoTotalFila(fila));
        },

        ajusteAperturaCelda(row, tipo) {
          return this.redondear3(this.filasDelGrupo(row).reduce((suma, fila) => (
            suma + this.tiposDelCuadro(fila, tipo).reduce((a, t) => a + this.valorTipo(fila, 'ajusteApertura', t), 0)
          ), 0));
        },

        tituloSaldoAnteriorCelda(row, tipo) {
          const deuda = this.deudaSaldoAnteriorCelda(row, tipo);
          if (deuda > 0) return 'Debes ' + this.formatNum(deuda) + '. Se resta en el ingreso total. La lupa muestra el plato de esa venta.';
          if (!this.tieneGrupo(row)) return this.tituloSaldoAnterior(row, tipo);
          const ajuste = this.ajusteAperturaCelda(row, tipo);
          const texto = 'Saldo anterior de ' + row.nombre + ' y su grupo.';
          return ajuste ? texto + ' Incluye un ajuste de apertura de ' + (ajuste > 0 ? '+' : '−') + this.formatNum(Math.abs(ajuste)) + '.' : texto;
        },

        faltanteCelda(row, tipo) {
          return this.redondear3(this.filasDelGrupo(row).reduce((suma, fila) => {
            if (this.esFilaPapas(fila)) return suma;
            return suma + this.tiposDelCuadro(fila, tipo).reduce((a, t) => a + this.faltantePendienteTipo(fila, t), 0);
          }, 0));
        },

        emergenciaCelda(row, tipo) {
          if (this.emergenciaDeArrozConPollo(row)) return false;
          return this.faltanteCelda(row, tipo) < -0.0004;
        },

        textoQuedaCelda(row, tipo) {
          const total = this.cifraGrupo(row, 'queda', tipo);
          if (total > 0) return this.formatNum(total);
          const faltante = -this.faltanteCelda(row, tipo);
          return faltante > 0 ? 'No hay stock (' + this.formatNum(faltante) + ')' : 'No hay stock';
        },

        grupoAvisoSinStock(row) {
          return !!(row && (row.id === 'pechuga' || row.id === 'pierna' || row.id === 'octavo_pollo'));
        },

        faltantesStock(row) {
          const aviso = this.grupoAvisoSinStock(row);
          return this.filasDelGrupo(row).flatMap((fila) => this.tiposDe(fila).filter((tipo) => {
            if (this.esFilaPapas(fila) || this.faltantePendienteTipo(fila, tipo) >= -0.0004) return false;
            return aviso || this.emergenciaTipo(fila, tipo);
          }).map((tipo) => ({
            id: fila.id + '|' + tipo,
            nombre: fila.nombre + (fila.tieneCocido ? (aviso ? ' · ' + this.etiquetaTipo(tipo, fila) : ' (' + this.etiquetaTipo(tipo, fila) + ')') : ''),
            cantidad: -this.faltantePendienteTipo(fila, tipo),
            unidad: fila.unidad || 'unid',
            avisoSinStock: aviso
          })));
        },

        textoFaltanteStock(faltante) {
          if (faltante.avisoSinStock) {
            return 'No hay stock (' + faltante.nombre + '). Falta ingresar ' + this.formatNum(faltante.cantidad) + '.';
          }
          return faltante.nombre + ' · Agrega ' + this.formatNum(faltante.cantidad) + ' ' + faltante.unidad
            + ' para cubrir el faltante y una cantidad adicional para que quede stock.';
        },

        tituloQuedaCelda(row, tipo) {
          if (!this.tieneGrupo(row)) return this.tituloQueda(row, tipo);
          if (!this.emergenciaCelda(row, tipo)) return 'Lo que queda en ' + row.nombre + ' y su grupo';
          return 'Emergencia en el grupo: faltan ' + this.formatNum(Math.abs(this.faltanteCelda(row, tipo))) + '. Resuélvelo en Descuadre.';
        },

        abrirDesgloseGrupo(row, columna) {
          if (!row || !this.tieneGrupo(row)) return;
          const textos = {
            saldoAnterior: { titulo: 'Saldo anterior', ayuda: 'Lo que cada uno traía del día anterior.', accion: '' },
            ingresoTotal: { titulo: 'Ingreso total', ayuda: this.esFilaOctavo(row)
              ? 'La tabla suma las cantidades de abajo después de descontar transformaciones y traslados a sectores.'
              : 'La tabla suma las cantidades de abajo después de descontar las salidas por transformación de cada producto.', accion: 'Ver detalle del ingreso' },
            queda: { titulo: 'Queda', ayuda: 'Lo que hay ahora en cada uno.', accion: 'Ver procedimiento' }
          }[columna];
          if (!textos) return;
          const partes = this.partesFamilia(this.filasDelGrupo(row), row, (f, t) => this.leerColumnaGrupo(columna, f, t), true);
          const filas = partes.filter((p) => p.propio).concat(partes.filter((p) => !p.propio).sort((a, b) => b.total - a.total || String(a.nombre).localeCompare(String(b.nombre), 'es')));
          if (this.esFilaOctavo(row)) filas.forEach((p) => { p.cortes = this.cortesDeFilaOctavo(p.id, row, columna, p.total); });
          const mayor = filas.reduce((a, p) => Math.max(a, Math.abs(p.total)), 0);
          filas.forEach((p) => { p.porcentaje = mayor ? Math.round(Math.abs(p.total) * 100 / mayor) : 0; });
          this.modalGrupoCerrando = false;
          this.desgloseGrupo = Object.assign({}, textos, {
            id: row.id,
            columna,
            nombre: row.nombre,
            unidad: row.unidad || 'unid',
            total: this.cifraGrupo(row, columna),
            faltantes: columna === 'queda' ? this.faltantesStock(row) : [],
            filas
          });
          this.sonarVenta('abrir');
        },

        accionDesgloseGrupo() {
          const info = this.desgloseGrupo;
          const row = info && this.filaReal(info.id);
          this.desgloseGrupo = null;
          if (!row) return;
          if (info.columna === 'ingresoTotal') this.abrirIngresoLupa(row);
          if (info.columna === 'queda') this.abrirModalProcedimientoSaldoReal(row);
        },

        cerrarModalGrupo(prop) {
          const info = this[prop];
          if (!info || this.modalGrupoCerrando) return;
          this.sonarVenta('cerrar');
          const reducido = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          if (reducido) {
            this[prop] = null;
            return;
          }
          this.modalGrupoCerrando = true;
          setTimeout(() => {
            this[prop] = null;
            this.modalGrupoCerrando = false;
          }, 170);
        },

        // Cada cuadro guarda igual que los ingresos de Transformar, para que ambas pantallas coincidan.
        // El cuadro abre con lo ya ingresado en el período. Se escribe el ingreso total:
        // 30 → 40 suma 10; 30 → 0 revierte los 30.
        lineaIngresoGrupo(fila, row) {
          const tipos = this.tiposDe(fila);
          const cuadro = (tipo, corte, etiqueta) => {
            const ya = this.ingresoDirectoPeriodo(fila.id, tipo, corte);
            return {
              key: fila.id + '|' + tipo + '|' + (corte || ''),
              tipo,
              corte,
              etiqueta,
              hay: this.hayCuadroIngreso(fila, tipo, corte),
              ya,
              valor: String(ya)
            };
          };
          const cuadros = [];
          if (this.esFilaOctavo(row)) {
            ['piernas', 'pechugas'].forEach((corte) => tipos.forEach((tipo) => {
              const nombre = corte === 'piernas' ? 'Pierna' : 'Pecho';
              cuadros.push(cuadro(tipo, corte, tipos.length > 1 || tipo === 'cocido' ? nombre + ' ' + tipo : nombre));
            }));
          } else {
            tipos.forEach((tipo) => cuadros.push(cuadro(tipo, undefined, this.etiquetaTipo(tipo, fila))));
          }
          const hayCortes = this.esFilaOctavo(row) ? ['piernas', 'pechugas'].map((corte) => ({
            id: corte,
            texto: (corte === 'piernas' ? 'Pierna ' : 'Pecho ') + this.formatNum(this.redondear3(cuadros.filter((c) => c.corte === corte).reduce((a, c) => a + c.hay, 0))),
            clase: corte === 'piernas' ? 'bg-emerald-950/70 text-emerald-300' : 'bg-sky-950/60 text-sky-300'
          })) : null;
          return { id: fila.id, nombre: fila.nombre, principal: fila.id === row.id, hay: this.saldoRealColumna(fila), hayCortes, cuadros };
        },

        // Lo que hay ahora en ese cuadro: por tipo y, en octavos, por pierna o pecho.
        hayCuadroIngreso(fila, tipo, corte) {
          if (corte && fila.id === 'octavo_pollo') return this.octavosStockCorte(corte);
          if (corte) return this.stockOctavoPlato(fila.id, corte, tipo);
          return this.redondear3(Math.max(0, this.calcSaldoTipo(fila, tipo)));
        },

        // En Filete de pollo, la opción de Configuración → Tabla deja solo el ingreso del filete.
        verOtrosIngresoGrupo() {
          const grupo = this.ingresoGrupo;
          if (!grupo || !grupo.lineas.some((l) => !l.principal)) return false;
          if (grupo.id === 'filete' && !this.mostrarOtrosFileteIngreso) return false;
          return true;
        },

        abrirIngresoGrupo(row) {
          if (!row || !this.tieneGrupo(row)) return;
          const origen = this.origenIngresoDe(row);
          this.modalGrupoCerrando = false;
          this.ingresoGrupo = {
            id: row.id,
            nombre: row.nombre,
            lineas: this.filasDelGrupo(row).filter((f) => this.claveDeFila[f.id]).map((f) => this.lineaIngresoGrupo(f, row)),
            stockAntes: this.cifraGrupo(row, 'queda'),
            transformaciones: origen.lineas.filter((l) => l.clase === 'transformacion'),
            diaPasado: !!this.fechaCierreVista(),
            error: ''
          };
          this.sonarVenta('abrir');
          if (this.$nextTick) this.$nextTick(() => {
            const campo = typeof document !== 'undefined' && document.querySelector('[data-testid="modal-ingreso-grupo"] input');
            if (campo) {
              campo.focus({ preventScroll: true });
              if (typeof campo.select === 'function') campo.select();
            }
          });
        },

        // Ingreso total escrito en el cuadro. Vacío o inválido deja el que ya había.
        objetivoIngresoGrupo(cuadro) {
          if (!cuadro) return 0;
          const texto = String(cuadro.valor == null ? '' : cuadro.valor).trim();
          const n = Number(texto);
          if (texto === '' || !Number.isFinite(n)) return Number(cuadro.ya) || 0;
          return this.redondear3(n);
        },

        // Cambio que aplica el cuadro: ingreso escrito menos lo ya ingresado.
        cantidadIngresoGrupo(cuadro) {
          if (!cuadro) return 0;
          return this.redondear3(this.objetivoIngresoGrupo(cuadro) - (Number(cuadro.ya) || 0));
        },

        hayCambiosIngresoGrupo() {
          return !!this.ingresoGrupo?.lineas.some((l) => l.cuadros.some((c) => this.cantidadIngresoGrupo(c) !== 0));
        },

        totalIngresoGrupo() {
          const info = this.ingresoGrupo;
          if (!info) return 0;
          return this.redondear3(info.lineas.reduce((suma, l) => suma + l.cuadros.reduce((a, c) => a + this.cantidadIngresoGrupo(c), 0), 0));
        },

        stockPrevistoIngresoGrupo() {
          const info = this.ingresoGrupo;
          if (!info) return 0;
          let diferencia = 0;
          for (const linea of info.lineas) {
            const fila = this.filaReal(linea.id);
            if (!fila) continue;
            for (const tipo of this.tiposDe(fila)) {
              const delta = linea.cuadros.reduce((a, c) => a + (c.tipo === tipo ? this.cantidadIngresoGrupo(c) : 0), 0);
              const saldo = this.quedaSinTopeTipo(fila, tipo);
              diferencia += Math.max(0, saldo + delta) - Math.max(0, saldo);
            }
          }
          return this.redondear3(info.stockAntes + diferencia);
        },

        guardarIngresoGrupo() {
          const info = this.ingresoGrupo;
          if (!info) return false;
          const cambios = info.lineas.flatMap((linea) => linea.cuadros.map((cuadro) => ({ linea, cuadro, cantidad: this.cantidadIngresoGrupo(cuadro) })))
            .filter((cambio) => cambio.cantidad !== 0);
          if (!cambios.length) {
            info.error = 'Escribe al menos una cantidad.';
            return false;
          }
          for (const { linea, cuadro } of cambios) {
            if (this.objetivoIngresoGrupo(cuadro) < 0) {
              info.error = 'El ingreso de ' + linea.nombre + ' (' + cuadro.etiqueta + ') no puede ser negativo. Pon 0 para quitar todo lo ingresado.';
              return false;
            }
          }
          info.error = '';
          let pendientes = false;
          for (const { linea, cuadro } of cambios) {
            // Se compara con lo guardado ahora, no con lo que había al abrir.
            const objetivo = this.objetivoIngresoGrupo(cuadro);
            cuadro.ya = this.ingresoDirectoPeriodo(linea.id, cuadro.tipo, cuadro.corte);
            const cantidad = this.redondear3(objetivo - cuadro.ya);
            if (!cantidad) {
              cuadro.valor = String(cuadro.ya);
              continue;
            }
            const ctx = this.contextoIngresoDirecto(linea.id, cuadro.tipo, cuadro.corte);
            if (!ctx || !this.aplicarVariacionIngreso(ctx, cantidad, 0)) {
              pendientes = true;
              continue;
            }
            cuadro.ya = this.ingresoDirectoPeriodo(linea.id, cuadro.tipo, cuadro.corte);
            cuadro.valor = String(cuadro.ya);
            cuadro.hay = this.hayCuadroIngreso(ctx.row, cuadro.tipo, cuadro.corte);
            linea.hay = this.saldoRealColumna(ctx.row);
          }
          if (pendientes) {
            info.stockAntes = this.cifraGrupo(this.filaReal(info.id), 'queda');
            info.error = 'No se pudo aplicar el cambio que quedó escrito.';
            return false;
          }
          this.ingresoGrupo = null;
          this.toastMessage = 'Se actualizaron los ingresos de ' + info.nombre + '.';
          this.sonarVenta('filtro');
          return true;
        },

        saldoColumnaTipo(row, tipo) {
          return this.calcSaldoTipo(row, tipo);
        },

        saldoRealColumnaTipo(row, tipo) {
          return this.calcSaldoRealTipo(row, tipo);
        },

        saldoColumna(row) {
          return this.redondear3(this.tiposDe(row).reduce((a, t) => a + this.calcSaldoTipo(row, t), 0));
        },

        saldoRealColumna(row) {
          return this.redondear3(this.tiposDe(row).reduce((a, t) => a + this.calcSaldoRealTipo(row, t), 0));
        },

        ventaNetaTipo(row, tipo) {
          return (this.valorTipo(row, 'venta', tipo) || 0) - (this.valorTipo(row, 'cubierta', tipo) || 0);
        },

        ventaColumnaTipo(row, tipo) {
          if (this.filaPachamancaIndependiente(row)) return this.valorTipo(row, 'venta', tipo);
          return this.ventaNetaTipo(row, tipo);
        },

        ventaColumna(row) {
          return this.redondear3(this.tiposDe(row).reduce((a, t) => a + this.ventaColumnaTipo(row, t), 0));
        },

        ventaComandasCocido(row) {
          return row ? this.totalVentaFiltro(this.filtroVentaFila(row)) : 0;
        },

        datosVentasVista() {
          const ventas = this.ventasPeriodo || [];
          const movimientos = this.movimientosPeriodo || [];
          if (this.activeTab !== 'transformar') return { ventas, movimientos };

          // El kardex conserva el día completo para el stock. Ventas usa las horas del período visible.
          const rango = this.rangoPeriodoTransformar();
          const cargado = this._movimientosRangoKardex;
          const pendiente = !!cargado && cargado !== this.queryRango(rango);
          const { desde, fin, exclusiones, acotado } = this.limitesPeriodoTransformar(rango);
          const firma = JSON.stringify([desde, fin, exclusiones, acotado, pendiente]);
          const cache = this._cacheDatosVentasTransformar;
          if (cache && cache.ventas === ventas && cache.movimientos === movimientos && cache.firma === firma) return cache.datos;

          const enPeriodo = (fecha) => {
            const t = fecha ? new Date(fecha).getTime() : NaN;
            if (!Number.isFinite(t)) return !acotado && !fecha;
            return t >= desde && t <= fin && !exclusiones.some(([inicio, cierre]) => t >= inicio && t <= cierre);
          };
          const datos = {
            omitirTotalFila: acotado || pendiente,
            ventas: pendiente ? [] : ventas.flatMap((v) => {
              if (!v) return [];
              if (!v.detalle?.length) return enPeriodo(v.fecha) ? [v] : [];
              const detalle = v.detalle.filter((p) => p && enPeriodo(p.hora || v.fecha));
              if (!detalle.length) return [];
              return [detalle.length === v.detalle.length ? v : { ...v, detalle }];
            }),
            movimientos: pendiente ? [] : movimientos.filter((m) => m?.clase === 'egreso' && enPeriodo(m.fecha))
          };
          this._cacheDatosVentasTransformar = { ventas, movimientos, firma, datos };
          return datos;
        },

        totalVentaFiltro(filtro) {
          if (!filtro) return 0;
          const datos = this.datosVentasVista();
          const { ventas, movimientos, omitirTotalFila } = datos;
          const rev = this._revHoja || 0;
          const firma = [rev, ventas.length, movimientos.length, !!omitirTotalFila].join('|');
          let cache = this._cacheTotalVentaComandas;
          if (!cache || cache.ventas !== ventas || cache.movimientos !== movimientos || cache.firma !== firma) {
            cache = { ventas, movimientos, firma, totales: new Map() };
            this._cacheTotalVentaComandas = cache;
          }
          const clave = JSON.stringify([filtro.id, filtro.clave, filtro.claves, filtro.incluirCubierta, filtro.venta, filtro.sector]);
          if (cache.totales.has(clave)) return cache.totales.get(clave);
          const total = this.detalleVenta(filtro, datos).total;
          cache.totales.set(clave, total);
          return total;
        },

        etiquetaVenta(row) {
          if (!row || this.stockGeneral(row)) return '';
          if (row.soloCocido) return 'Cocido';
          if (!row.tieneCocido) return '';
          const crudo = this.ventaColumnaTipo(row, 'crudo');
          const cocido = this.ventaColumnaTipo(row, 'cocido');
          if (crudo > 0 && cocido > 0) return 'Total';
          return crudo > 0 ? 'Crudo' : 'Cocido';
        },

        // La descarga manual y la especial dejan el cocido en rojo en todos los productos
        // cuando restan stock que no alcanza. En stock general el rojo es el faltante real.
        ventaEnRojo(row) {
          return this.emergenciaFila(row);
        },

        tituloVentaCocido(row) {
          if (!this.emergenciaFila(row)) return 'Total del detalle de ventas de este producto.';
          const falta = this.tiposDe(row).reduce((a, t) => a + this.faltantePendienteTipo(row, t), 0);
          return 'Emergencia: se restó más de lo que había. Faltan ' + this.formatNum(Math.abs(falta)) + '. Resuélvelo en Descuadre.';
        },

        // Se pide en el title de cada celda de Venta: se guarda por fila mientras no cambien las ventas ni la hoja.
        detalleVentasPlatos(row) {
          const ventas = this.ventasPeriodo || [];
          const rev = this._revHoja || 0;
          let cache = this._cacheVentaPlatos;
          if (!cache || cache.ventas !== ventas || cache.len !== ventas.length || cache.rev !== rev) {
            cache = { ventas, len: ventas.length, rev, map: new Map() };
            this._cacheVentaPlatos = cache;
          }
          const id = row && row.id;
          if (cache.map.has(id)) return cache.map.get(id);
          const out = this.detalleVentasPlatosSinCache(row);
          cache.map.set(id, out);
          return out;
        },

        detalleVentasPlatosSinCache(row) {
          const propio = row && this.claveDeFila[row.id];
          const claves = new Set(this.clavesVentaDe(row));
          const map = {};
          (this.ventasPeriodo || []).forEach((v) => {
            const rubro = v && (v.rubro || v.plato);
            if (!rubro || v.sinSaldo || rubro === propio || !claves.has(rubro)) return;
            const tipo = v.tipoProducto === 'crudo' ? 'crudo' : 'cocido';
            const key = rubro + '|' + tipo;
            if (!map[key]) {
              const fila = this.filaPorClave(rubro);
              map[key] = { rubro: rubro, tipo: tipo, cantidad: 0, nombre: (fila && fila.nombre) || v.nombre || rubro };
            }
            map[key].cantidad += Number(v.cantidad) || 0;
          });
          return Object.keys(map).map((key) => map[key]).filter((p) => p.cantidad > 0);
        },

        tituloVentaColumna(row) {
          if (this.filaPachamancaIndependiente(row)) return 'Ventas de Pollo pachamanca. No incluye el desglose de Pierna de Pollo.';
          let texto = 'Lo que restó de esta fila.';
          if (this.tieneGrupo(row)) texto += ' Con sus platos: ' + this.formatNum(this.ventaGrupo(row)) + '.';
          const partes = this.detalleVentasPlatos(row);
          if (!partes.length) return texto;
          return texto + ' Platos: ' + partes.map((p) => p.nombre + ' ' + (p.tipo === 'cocido' ? 'cocido' : 'crudo') + ' −' + this.formatNum(p.cantidad)).join(' · ');
        },

        calcDiferencia(row) {
          const tipos = this.tiposDe(row).filter((t) => this.conteoTipo(row, t) !== null);
          if (!tipos.length) return null;
          return tipos.reduce((a, t) => a + this.calcDiferenciaTipo(row, t), 0);
        },

        esMateriaClave(clave) {
          return ['pollo-origen', 'pechuga-pollo', 'pierna-pollo', 'filete', 'octavo-pollo'].indexOf(clave) !== -1;
        },

        soloCrudoClave(clave) {
          return ['milanesa', 'milanesa_junior', 'milanesa-junior', 'filete_junior', 'filete-junior', 'salt_pollo', 'salt-pollo', 'chaufa_pollo', 'chaufa-pollo', 'chicharron_pollo', 'chicharron-pollo', 'chi_pollo_bbq', 'chi-pollo-bbq', 'chi_pollo_acevichada', 'chi-pollo-acevichada'].indexOf(String(clave || '')) !== -1;
        },

        semillaCocido: {
          pollada: { tieneCocido: false, reservaClave: '' },
          menu: { tieneCocido: false, reservaClave: '' },
          'menu-pecho': { tieneCocido: false, reservaClave: '' },
          'menu-pierna': { tieneCocido: false, reservaClave: '' },
          sandwiches: { tieneCocido: false, reservaClave: '' },
          'pollo-lena': { tieneCocido: true, reservaClave: '' },
          'pierna-lena': { tieneCocido: true, reservaClave: '' },
          'pachamanca-pollo': { tieneCocido: true, reservaClave: 'pierna-pollo' },
          'pachamanca-chancho': { tieneCocido: true, reservaClave: '' },
          'pachamanca-res': { tieneCocido: true, reservaClave: '' },
          'pachamanca-cordero': { tieneCocido: true, reservaClave: '' },
          carnero: { tieneCocido: true, reservaClave: '' },
          'seco-cordero': { tieneCocido: true, reservaClave: '' },
          'pachamanca-pollo-pecho': { tieneCocido: true, reservaClave: 'pechuga-pollo' },
          'salt-pollo': { tieneCocido: false, reservaClave: 'filete' },
          'chaufa-pollo': { tieneCocido: false, reservaClave: 'filete' },
          milanesa: { tieneCocido: false, reservaClave: 'filete' },
          'filete-pollo': { tieneCocido: false, reservaClave: 'filete' },
          'filete-junior': { tieneCocido: false, reservaClave: 'filete' },
          'chicharron-pollo': { tieneCocido: false, reservaClave: 'filete' },
          'trozo-panceta': { tieneCocido: false, reservaClave: '' },
          'pechuga-pato': { tieneCocido: true, reservaClave: '' },
          'pierna-pato': { tieneCocido: true, reservaClave: '' },
          'pollo-baby': { tieneCocido: true, reservaClave: '' },
          'milanesa-junior': { tieneCocido: false, reservaClave: 'filete' },
          'chi-pollo-bbq': { tieneCocido: false, reservaClave: 'filete' },
          'chi-pollo-acevichada': { tieneCocido: false, reservaClave: 'filete' },
          'tira-panceta': { tieneCocido: true, reservaClave: '' },
          'arroz-pollo': { tieneCocido: false, soloCocido: true, reservaClave: '' },
          'pollo-olla': { tieneCocido: false, soloCocido: true, reservaClave: '' },
          'caldo-pollo': { tieneCocido: false, soloCocido: true, reservaClave: '' }
        },

        opcionCocidoDe(clave) {
          if (!clave || this.esMateriaClave(clave)) return { tieneCocido: false, reservaClave: '' };
          const s = this.semillaCocido[clave];
          if (!s) return { tieneCocido: false, reservaClave: '' };
          return { ...s };
        },

        aplicarOpcionesCocido(lista) {
          const map = {};
          (lista || []).forEach((o) => { if (o && o.clave) map[o.clave] = o; });
          (this.rows || []).forEach((row) => {
            if (!row || !row._propio) return;
            const clave = this.claveDeFila[row.id];
            if (!clave || map[clave]) return;
            map[clave] = {
              clave,
              tieneCocido: row._tieneCocidoPedido === true,
              reservaClave: row._reservaPedida || ''
            };
          });
          this.rows.forEach((row) => {
            const clave = this.claveDeFila[row.id];
            if (!clave) return;
            const op = map[clave];
            const materia = this.esMateriaClave(clave) || row._materiaPrima === true;
            const soloCrudo = this.soloCrudoClave(clave) || this.soloCrudoClave(row.id);
            const base = (op && typeof op.tieneCocido === 'boolean') ? op : this.opcionCocidoDe(clave);
            row.tieneCocido = !materia && !soloCrudo && base.tieneCocido === true;
            if (clave === 'pierna-lena' || row.id === 'pierna_lena') row.tieneCocido = true;
            if (clave === 'pollo-baby' || row.id === 'pollo_baby') row.tieneCocido = true;
            if (clave === 'panceta' || row.id === 'panceta') {
              row.tieneCocido = false;
              row.soloCocido = false;
            }
            if (clave === 'tira-panceta') {
              row.tieneCocido = true;
              row.soloCocido = false;
            }
            if (clave === 'trozo-panceta' || row.id === 'trozo_panceta') {
              row.tieneCocido = false;
              row.soloCocido = true;
            }
            if (clave === 'tamal-chancho' || clave === 'tamal-pollo' || row.id === 'tamal_chancho' || row.id === 'tamal_pollo' || clave === 'sandwiches') {
              row.tieneCocido = false;
              row.soloCocido = true;
            }
            if (this.stockGeneral(row)) {
              row.tieneCocido = false;
              row.soloCocido = false;
            }
            if (clave === 'arroz-blanco' || clave === 'arroz-verde' || row.id === 'arroz_blanco' || row.id === 'arroz_verde') {
              row.tieneCocido = false;
              row.soloCocido = true;
            }
            if (clave === 'carnero' || row.id === 'carnero') row.tieneCocido = true;
            if (clave === 'menu' || clave === 'menu-pecho' || clave === 'menu-pierna') row.tieneCocido = false;
            if (this.semillaCocido[clave]?.soloCocido) {
              row.soloCocido = op?.soloCocido !== false;
              row.tieneCocido = !row.soloCocido;
            }
            if (clave === 'seco-cordero' || clave === 'pachamanca-pollo-pecho') row.tieneCocido = true;
            if (clave === 'pachamanca-pollo' || row.id === 'pollo_pachamanca') row.tieneCocido = true;
            row.reservaClave = materia ? '' : (base.reservaClave || '');
            if (clave === 'sandwiches' || clave === 'tira-panceta' || this.semillaCocido[clave]?.soloCocido) row.reservaClave = '';
            if (clave === 'pachamanca-pollo') row.reservaClave = 'pierna-pollo';
            if (clave === 'pollada' || row.id === 'pollada') {
              row.tieneCocido = true;
              row.soloCocido = false;
              row.reservaClave = '';
            }
            if (clave === 'pachamanca-pollo-pecho') row.reservaClave = 'pechuga-pollo';
            if (clave === 'seco-cordero') row.reservaClave = '';
            if (clave === 'pollo-lena' || clave === 'pierna-lena' || row.id === 'pierna_lena') row.reservaClave = '';
            if (op) row.stockMinimo = Number(op.stockMinimo) || 0;
          });
        },

        filaPorClave(clave) {
          const id = this.idDeClaveExacto(clave);
          return id ? this.filaReal(id) : null;
        },

        async moverCampo(id, base, tipo, delta) {
          const row = this.filaReal(id);
          if (!row) return;
          await this.fijarCampo(id, base, tipo, this.valorTipo(row, base, tipo) + delta);
        },

        async fijarCampo(id, base, tipo, valor) {
          const row = this.filaReal(id);
          if (!row || (tipo === 'cocido' && !row.tieneCocido && !row.soloCocido)) return;
          const escrito = Number(valor);
          if (!Number.isFinite(escrito)) return;
          const next = this.redondear3(escrito);
          const campo = this.campoTipo(base, tipo);
          const actual = Number(row[campo]) || 0;
          const cambio = this.redondear3(next - actual);
          if (!cambio) return;
          if (base === 'ingreso' && tipo === 'cocido' && row.tieneCocido && !row.soloCocido) {
            return this.pasarCrudoACocido(row.id, cambio);
          }
          row[campo] = next;
          if (base === 'ingreso' && tipo !== 'cocido') {
            if (!this.despiece.ingresoCorte) this.despiece.ingresoCorte = { pechuga: 0, pierna: 0 };
            this.despiece.ingresoCorte[id] = Number(row.ingreso) || 0;
          }
          // Solo el pollo que acaba de entrar o salir. 1 fresco = 2 pechos y 2 piernas.
          // No usar (ingreso nuevo − transformación): si la transformación no estaba guardada, volvía a cortar todo el stock.
          const parteFresco = id === 'pollo_fresco' && base === 'ingreso' && tipo !== 'cocido';
          const partePato = id === 'pato_fresco' && base === 'ingreso' && tipo !== 'cocido';
          this.pulseRowTotal(row.id);
          const clave = this.claveDeFila[row.id];
          if (!clave) return;
          const nombres = { ingreso: 'Ingreso', correccion: 'Corrección', saldoAnterior: 'Ajuste apertura' };
          const clase = base === 'correccion' ? 'regulacion' : 'ingreso';
          const fecha = base === 'saldoAnterior' ? this.fechaAjusteApertura() : this.fechaCierreVista();
          const ahora = new Date().toISOString();
          const movs = [{ rubro: clave, clase: clase, tipoProducto: tipo, cantidad: cambio, motivo: nombres[base] + ' ' + tipo, fecha: fecha || ahora, fechaFija: fecha, nombre: row.nombre }];
          // El número ya está en la fila. Las etiquetas «+N ingreso hoy» leen estos movimientos al instante.
          if (!fecha) this.anotarMovs(movs);
          // Misma cola que Transformar: el ingreso se guarda antes que el pase a piezas que viene detrás.
          this.encolarMovimientos(movs);
          // Ingreso de Pollo fresco en la tabla = lo mismo que el + de Transformar: ese pollo pasa a 2 pechos + 2 piernas.
          if (parteFresco) this.convertirFrescosEntrantes(cambio);
          if (partePato) this.convertirPatosEntrantes(cambio);
        },


        cadenaDeFila(clave, row) {
          if (clave === 'pollada') return [{ rubro: 'pollada', tipo: 'crudo' }];
          if (clave === 'arroz-pollo' || clave === 'pollo-olla' || clave === 'caldo-pollo') return [{ rubro: clave, tipo: 'cocido' }];
          if (clave === 'trozo-panceta' || clave === 'tira-panceta' || clave === 'tamal-chancho' || clave === 'tamal-pollo' || clave === 'arroz-blanco' || clave === 'arroz-verde' || this.platoPolloSoloCocido(clave)) return [{ rubro: clave, tipo: 'cocido' }];
          if (this.esMateriaClave(clave)) return [{ rubro: clave, tipo: 'crudo' }];
          if (row && (row.tieneCocido || row.soloCocido)) return [{ rubro: clave, tipo: 'cocido' }];
          const cadena = [];
          cadena.push({ rubro: clave, tipo: 'crudo' });
          if (row && row.reservaClave && this.esMateriaClave(row.reservaClave)) {
            cadena.push({ rubro: row.reservaClave, tipo: 'crudo' });
          } else if (row && row.reservaClave === 'carnero') {
            cadena.push({ rubro: 'carnero', tipo: 'cocido' });
            cadena.push({ rubro: 'carnero', tipo: 'crudo' });
          }
          return cadena;
        },

        repartirVentaManual(clave, row, n) {
          if (this.esFilaTiraPanceta(row)) {
            const tipo = this.ventaManualTipoTira === 'cocido' ? 'cocido' : (this.ventaManualTipoTira === 'crudo' ? 'crudo' : '');
            if (!tipo) return [];
            return [{ rubro: clave, tipo: tipo, cantidad: n, nombre: row.nombre }];
          }
          const cadena = this.cadenaDeFila(clave, row);
          let falta = n;
          const partes = [];
          cadena.forEach((es, i) => {
            if (falta <= 0) return;
            const fila = es.rubro === clave ? row : this.filaPorClave(es.rubro);
            const saldo = fila ? this.calcSaldoTipo(fila, es.tipo) : 0;
            const toma = i === cadena.length - 1 ? falta : Math.min(falta, Math.max(0, saldo));
            if (toma > 0) {
              partes.push({ rubro: es.rubro, tipo: es.tipo, cantidad: toma, nombre: fila ? fila.nombre : es.rubro });
              falta -= toma;
            }
          });
          return partes;
        },

        nivelEstado(row) {
          const n = Number(this.quedaGrupo(row)) || 0;
          if (n > 10) return 'normal';
          if (n > 5) return 'bajo';
          return 'critico';
        },

        esSaldoSuficiente(row) {
          return this.nivelEstado(row) === 'normal';
        },

        estadoFila(row) {
          const nivel = this.nivelEstado(row);
          if (nivel === 'normal') return 'Normal';
          if (nivel === 'bajo') return 'Bajo';
          return 'Crítico';
        },

        tituloEstado(row) {
          const n = this.formatNum(this.quedaGrupo(row));
          const nivel = this.nivelEstado(row);
          if (nivel === 'normal') return 'Normal: más de 10. Quedan ' + n;
          if (nivel === 'bajo') return 'Bajo: 10 o menos. Conviene preparar más. Quedan ' + n;
          return 'Crítico: 5 o menos. Hay que preparar más. Quedan ' + n;
        },

        claseCirculoEstado(row) {
          const nivel = this.nivelEstado(row);
          if (nivel === 'normal') return 'circulo-saldo-verde';
          if (nivel === 'bajo') return 'circulo-saldo-ambar';
          return 'circulo-saldo-rojo dot-critico';
        },

        clasePuntoEstado(row) {
          const nivel = this.nivelEstado(row);
          if (nivel === 'normal') return 'bg-emerald-400';
          if (nivel === 'bajo') return 'bg-amber-400';
          return 'bg-rose-500';
        },

        claseTextoEstado(row) {
          const nivel = this.nivelEstado(row);
          if (nivel === 'normal') return 'text-emerald-300';
          if (nivel === 'bajo') return 'text-amber-300';
          return 'text-rose-300';
        },

        fmtFecha(fecha) {
          const d = new Date(fecha);
          if (!Number.isFinite(d.getTime())) return '';
          const dia = this.diaDeMovimiento(fecha);
          const hora = d.toLocaleTimeString('es-PE', { timeZone: 'America/Lima', hour: '2-digit', minute: '2-digit', hour12: false });
          const hoy = this.fechaHoy();
          if (dia === hoy) return 'Hoy ' + hora;
          if (dia === this.diaOffset(hoy, -1)) return 'Ayer ' + hora;
          return dia + ' ' + hora;
        },

        instanteRegistroMovimiento(mov) {
          const id = String(mov && mov._id || '');
          if (!/^[0-9a-f]{24}$/i.test(id)) return null;
          // MongoDB guarda el segundo de creación en el ObjectId. La fecha del movimiento puede ser retroactiva.
          return parseInt(id.slice(0, 8), 16) * 1000;
        },

        fechaRegistroInventario(mov) {
          if (!mov || mov.clase !== 'inventario') return null;
          return this.instanteRegistroMovimiento(mov);
        },

        fechaRegistroKardex(mov) {
          const inventario = this.fechaRegistroInventario(mov);
          if (inventario != null) return inventario;
          if (mov && this.esMotivoApertura(mov.motivo)) return this.instanteRegistroMovimiento(mov);
          return null;
        },

        fmtFechaHoraLima(fecha) {
          return new Date(fecha).toLocaleString('es-PE', {
            timeZone: 'America/Lima', day: '2-digit', month: '2-digit', year: 'numeric',
            hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
          });
        },

        diaDeMovimiento(fecha) {
          const t = new Date(fecha).getTime();
          if (!Number.isFinite(t)) return '';
          return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date(t - 4 * 3600 * 1000));
        },

        periodoDeMovimiento(fecha) {
          const dia = this.diaDeMovimiento(fecha);
          const hoy = this.fechaHoy();
          if (dia === hoy) return 'hoy';
          if (dia === this.diaOffset(hoy, -1)) return 'ayer';
          if (dia >= this.diaOffset(hoy, -6)) return '7dias';
          return 'histórico';
        },

        salidasAuditoria() {
          const row = this.auditoriaRow;
          if (!row) return { venta: 0, transformacion: 0 };
          return {
            venta: this.valorTipo(row, 'venta', 'crudo') + this.valorTipo(row, 'venta', 'cocido'),
            transformacion: this.valorTipo(row, 'transformacion', 'crudo') + this.valorTipo(row, 'transformacion', 'cocido')
          };
        },

        cerrarModalAuditoria() {
          this.showAuditoriaModal = false;
          this.nuevoAjusteForm.abierto = false;
        },

        rangoAuditoria() {
          const hoy = this.fechaHoy();
          const p = this.auditoriaFiltroPeriodo;
          if (p === 'ayer') { const a = this.diaOffset(hoy, -1); return { desde: a, hasta: a }; }
          if (p === '7dias') return { desde: this.diaOffset(hoy, -6), hasta: hoy };
          if (p === 'todos') return { desde: '2020-01-01', hasta: hoy };
          if (p === 'personalizado') return { desde: this.auditoriaFechaDesde || hoy, hasta: this.auditoriaFechaHasta || hoy };
          return { desde: hoy, hasta: hoy };
        },

        claseAuditoria(m) {
          if (!m) return 'ingreso';
          if (m.clase === 'inventario') return String(m.motivo || '').startsWith('Saldo real') ? 'saldo-real' : 'conteo';
          if (m.clase === 'egreso') return 'venta';
          if (m.clase === 'regulacion') return 'correccion';
          if (String(m.motivo || '').indexOf('Pasa a ') === 0) return 'transformacion';
          return 'ingreso';
        },

        textoOperacionAuditoria(mov) {
          const motivo = String(mov && mov.motivo || '');
          if (motivo.indexOf('Saldo anterior') === 0 || motivo.indexOf('Ajuste apertura') === 0) return 'Ajuste de apertura';
          if (motivo.indexOf('Ajuste de stock') === 0) return 'Ajuste de stock';
          if (motivo.indexOf('Venta manual') === 0) return 'Descarga manual';
          if (motivo.indexOf('Separado · ') === 0) return 'Separación';
          if (!mov) return '';
          if (mov.clase === 'correccion') return 'Corrección (opcional)';
          if (mov.clase === 'ingreso') return 'Ingreso';
          if (mov.clase === 'saldo-real') return 'Saldo real';
          if (mov.clase === 'conteo') return 'Conteo Cámara';
          if (mov.clase === 'venta') return 'Venta Comandas';
          return 'Transformación';
        },

        esMotivoApertura(motivo) {
          const m = String(motivo || '');
          return m.indexOf('Saldo anterior') === 0 || m.indexOf('Ajuste apertura') === 0;
        },

        async abrirModalAuditoria(row) {
          if (!row) return;
          this.auditoriaRow = row;
          this.auditoriaResumen = null;
          this.auditoriaMovs = [];
          this.auditoriaFiltroMiembro = 'todos';
          this.auditoriaVerFamilia = false;
          // Abre con el período de la sección desde donde se consultó.
          const periodo = this.periodoVista();
          const rh = this.rangoVista();
          const fechaPlana = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
          const preset = ['hoy', 'ayer', '7dias'].includes(periodo);
          this.auditoriaFiltroPeriodo = preset ? periodo : 'hoy';
          this.auditoriaFiltroTipo = 'todos';
          this.auditoriaFiltroClase = 'todos';
          if (!this.showAuditoriaModal) this.sonarVenta('abrir');
          this.auditoriaFechaDesde = this.diaOffset(this.fechaHoy(), -6);
          this.auditoriaFechaHasta = this.fechaHoy();
          // Otro período de días enteros (30 días, mes, rango): se abre como personalizado con esas fechas.
          if (!preset && rh && fechaPlana(rh.desde) && fechaPlana(rh.hasta)) {
            this.auditoriaFiltroPeriodo = 'personalizado';
            this.auditoriaFechaDesde = rh.desde;
            this.auditoriaFechaHasta = rh.hasta;
          }
          this.nuevoAjusteForm = { abierto: false, tipo: row && row.tieneCocido ? 'cocido' : 'crudo', cantidad: -1, motivo: '' };
          this.showAuditoriaModal = true;
          await this.cargarAuditoria();
        },

        async setAuditoriaPeriodo(p) {
          this.auditoriaFiltroPeriodo = p;
          await this.cargarAuditoria();
        },

        async cargarAuditoria() {
          const row = this.auditoriaRow;
          if (!row) return;
          const r = this.rangoAuditoria();
          this.auditoriaCargando = true;
          try {
            const [movs, k] = await Promise.all([
              this.api('/inventario/movimientos?ciclo=04&desde=' + r.desde + '&hasta=' + r.hasta),
              this.api('/inventario/kardex?carta=1&ciclo=04&desde=' + r.desde + '&hasta=' + r.hasta)
            ]);
            if (this.auditoriaRow !== row) return;
            const movimientos = movs.movimientos || [];
            const ventas = k.ventas || [];

            // Familia de la fila: la pieza y sus platos agrupados, con las mismas listas que usan las columnas.
            const fam = this.miembrosFamilia(row);
            const enApertura = new Set(fam.apertura.map((m) => m.id));
            const enSaldo = new Set(fam.saldo.map((m) => m.id));
            const lista = [];
            fam.apertura.concat(fam.saldo).forEach((m) => { if (lista.indexOf(m) === -1) lista.push(m); });
            const independiente = this.filaPachamancaIndependiente(row);

            // Misma matemática que aplicarKardex, con el período de la auditoría.
            const rk = this.resumenKardex(k.filas || [], movimientos, ventas);
            const r3 = (v) => this.redondear3(v);
            const miembros = lista.map((m) => {
              const clave = this.claveDeFila[m.id];
              const v = (clave && this.valoresKardexFila(rk, clave, m)) || {};
              const tipos = this.tiposDe(m);
              const leer = (b) => tipos.reduce((a, t) => a + (Number(v[this.campoTipo(b, t)]) || 0), 0);
              const apertura = leer('saldoAnterior');
              const ingreso = leer('ingreso');
              const correccion = leer('correccion');
              const ventaBruta = leer('venta');
              const cubierta = leer('cubierta');
              const transformacion = leer('transformacion');
              const venta = independiente && m.id === row.id ? ventaBruta : ventaBruta - cubierta;
              const saldo = apertura + ingreso + correccion - ventaBruta + cubierta - transformacion;
              const queda = tipos.reduce((a, t) => {
                const s = (Number(v[this.campoTipo('saldoAnterior', t)]) || 0) + (Number(v[this.campoTipo('ingreso', t)]) || 0)
                  + (Number(v[this.campoTipo('correccion', t)]) || 0) - (Number(v[this.campoTipo('venta', t)]) || 0)
                  - (Number(v[this.campoTipo('transformacion', t)]) || 0) + (Number(v[this.campoTipo('cubierta', t)]) || 0);
                return a + Math.max(0, s);
              }, 0);
              return {
                id: m.id,
                clave: clave || '',
                nombre: m.id === row.id ? (m.nombre + ' (pieza)') : m.nombre,
                nombreCorto: m.nombre,
                propio: m.id === row.id,
                enApertura: enApertura.has(m.id),
                enSaldo: enSaldo.has(m.id),
                tieneCocido: !!m.tieneCocido,
                soloCocido: !!m.soloCocido,
                apertura: r3(apertura), ingreso: r3(ingreso), correccion: r3(correccion),
                venta: r3(venta), transformacion: r3(transformacion), saldo: r3(saldo), queda: r3(queda),
                vals: v
              };
            });
            const suma = (campo, filtro) => r3(miembros.filter(filtro).reduce((a, m) => a + m[campo], 0));
            const deApertura = (m) => m.enApertura;
            const deSaldo = (m) => m.enSaldo;
            const totales = {
              apertura: suma('apertura', deApertura),
              ingreso: suma('ingreso', deApertura),
              correccion: suma('correccion', deApertura),
              venta: suma('venta', deSaldo),
              transformacion: suma('transformacion', deSaldo),
              saldo: suma('saldo', deSaldo),
              queda: suma('queda', deSaldo)
            };
            const propio = miembros.find((m) => m.propio) || { apertura: 0 };
            // La columna es solo la apertura de esta fila. Los platos agrupados tienen la suya.
            const mismoPeriodo = this.queryRango(this.rangoPeriodo()) === this.queryRango(r);
            const colAnt = this.redondear3(this.saldoAnteriorColumna(row));

            // Movimientos de la familia, con saldo resultante por producto y tipo.
            const porClave = {};
            miembros.forEach((m) => { if (m.clave) porClave[m.clave] = m; });
            const tipoMostrado = (m, tipo) => (m.tieneCocido ? tipo : (m.soloCocido ? 'cocido' : 'crudo'));
            const items = [];
            movimientos.forEach((mv) => {
              const m = porClave[mv.rubro];
              if (!m) return;
              const registro = this.fechaRegistroKardex(mv);
              const aplicado = new Date(mv.fecha).getTime();
              items.push({
                id: String(mv._id),
                t: registro != null && this.esMotivoApertura(mv.motivo) ? registro : aplicado,
                registro,
                fecha: mv.fecha,
                claseBase: mv.clase,
                clase: this.claseAuditoria(mv),
                tipoProducto: tipoMostrado(m, mv.tipoProducto === 'cocido' ? 'cocido' : 'crudo'),
                motivo: mv.motivo || '',
                cantidad: mv.clase === 'egreso' ? -Math.abs(Number(mv.cantidad) || 0) : (Number(mv.cantidad) || 0),
                auditor: mv.usuario || '',
                miembroId: m.id, producto: m.nombreCorto, propio: m.propio, clave: m.clave
              });
            });
            const clavesVenta = new Set(this.clavesVentaDe(row));
            ventas.forEach((v, i) => {
              const nv = this.ventaKardexNormalizada(v);
              if (!nv || nv.sinSaldo) return;
              const m = porClave[nv.rubro];
              const rubroOriginal = v.rubro || v.plato;
              if (!m && !clavesVenta.has(rubroOriginal)) return;
              const fila = m ? null : this.filaPorClave(rubroOriginal);
              const detalle = Array.isArray(v.detalle) && v.detalle[0] && v.detalle[0].nombre ? v.detalle[0].nombre : '';
              const nombrePlato = detalle || v.nombre || (fila && fila.nombre) || rubroOriginal;
              items.push({
                id: 'venta-' + i + '-' + (v.fecha || ''),
                t: new Date(v.fecha).getTime(),
                fecha: v.fecha,
                claseBase: 'egreso',
                clase: 'venta',
                tipoProducto: m ? tipoMostrado(m, nv.tipo) : nv.tipo,
                motivo: nombrePlato,
                cantidad: -nv.n,
                auditor: 'Comandas',
                miembroId: m ? m.id : '',
                producto: m ? m.nombreCorto : ((fila && fila.nombre) || rubroOriginal),
                propio: !!(m && m.propio),
                clave: m ? m.clave : rubroOriginal,
                fueraDeSaldo: !m
              });
            });
            const saldo = {};
            items.sort((a, b) => a.t - b.t || (a.registro ?? a.t) - (b.registro ?? b.t)).forEach((it) => {
              if (!it.fueraDeSaldo) {
                const m = porClave[it.clave];
                const key = it.clave + '|' + it.tipoProducto;
                if (!(key in saldo)) saldo[key] = Number(m.vals[this.campoTipo('saldoAnterior', it.tipoProducto)]) || 0;
                // Los ajustes de apertura ya están dentro del saldo con que abre el período.
                if (!this.esMotivoApertura(it.motivo)) saldo[key] = it.claseBase === 'inventario' ? it.cantidad : r3(saldo[key] + it.cantidad);
                it.saldoResultante = saldo[key];
              } else {
                it.saldoResultante = null;
              }
              it.periodoTag = this.periodoDeMovimiento(it.fecha);
              const aplicadoMs = new Date(it.fecha).getTime();
              const apertura = this.esMotivoApertura(it.motivo);
              it.fechaAplicada = !apertura && it.registro != null && it.registro !== Math.floor(aplicadoMs / 1000) * 1000
                ? this.fmtFechaHoraLima(it.fecha) : '';
              it.fecha = it.registro == null
                ? this.fmtFecha(it.fecha)
                : (apertura ? this.fmtFecha(it.registro) : this.fmtFechaHoraLima(it.registro));
            });
            this.auditoriaResumen = {
              miembros,
              totales,
              aperturaPieza: propio.apertura,
              aperturaPlatos: r3(totales.apertura - propio.apertura),
              mismoPeriodo,
              colAnt,
              cuadraAnt: !mismoPeriodo || Math.abs(colAnt - (Number(propio.apertura) || 0)) < 0.0005,
              hayPlatos: miembros.length > 1
            };
            this.auditoriaMovs = items.reverse();
          } catch (e) {
            this.toastMessage = e.message || 'No se cargó la auditoría';
          } finally {
            this.auditoriaCargando = false;
          }
        },

        getMovimientosFiltrados() {
          return (this.auditoriaMovs || []).filter((m) => {
            if (this.auditoriaFiltroTipo !== 'todos' && m.tipoProducto !== this.auditoriaFiltroTipo) return false;
            if (this.auditoriaFiltroClase !== 'todos' && m.clase !== this.auditoriaFiltroClase) return false;
            if (this.auditoriaFiltroMiembro !== 'todos') {
              if (this.auditoriaFiltroMiembro === 'otros') return !!m.fueraDeSaldo;
              if (m.miembroId !== this.auditoriaFiltroMiembro) return false;
            }
            return true;
          });
        },

        cuentaMovsMiembro(id) {
          return (this.auditoriaMovs || []).filter((m) => (id === 'otros' ? m.fueraDeSaldo : m.miembroId === id)).length;
        },

        // Lo que el modal de octavos muestra al abrir: el pecho y la pierna que quedaron guardados.
        // No se reparte el saldo total, porque eso cambiaba 30 y 100 al volver a abrir.
        marcaSaldoAnteriorEditar(row, tipo, corte) {
          if (!row) return 0;
          const inicial = row.id === 'octavo_pollo' && tipo === 'crudo' && row.cortesOctavo && row.cortesOctavo.inicial;
          if (inicial && (Number(inicial.pecho) || Number(inicial.pierna))) return Number(inicial[this.marcaCorte(corte)]) || 0;
          return this.redondear3((this.movimientosPeriodo || []).reduce((s, m) => {
            if (!m || m.rubro !== this.claveDeFila[row.id] || m.clase !== 'ingreso' || !this.esMotivoApertura(m.motivo)) return s;
            const tipoOriginal = m.tipoProducto || 'crudo';
            const soloOctavo = tipo === 'cocido' && row.soloCocido && this.semillaCocido[m.rubro]?.soloCocido;
            if ((!soloOctavo && tipoOriginal !== tipo) || !this.motivoEsCorte(m.motivo, corte)) return s;
            return s + (Number(m.cantidad) || 0);
          }, 0));
        },

        saldoAnteriorCortesEditar(row, tipo) {
          const total = Math.max(0, this.redondear3(this.valorTipo(row, 'saldoAnterior', tipo)));
          if (!row) return { pecho: 0, pierna: 0, real: 0, separados: false };
          let pecho = Math.max(0, this.marcaSaldoAnteriorEditar(row, tipo, 'pechugas'));
          let pierna = Math.max(0, this.marcaSaldoAnteriorEditar(row, tipo, 'piernas'));
          const separados = pecho + pierna > 0;
          if (pecho + pierna > total && pecho + pierna > 0) {
            pecho = this.redondear3(pecho * total / (pecho + pierna));
            pierna = this.redondear3(total - pecho);
          } else if (row.id !== 'octavo_pollo') pierna = this.redondear3(total - pecho);
          return { pecho, pierna, real: total, separados };
        },

        octavosInicialesEditar() {
          return this.saldoAnteriorCortesEditar(this.filaReal('octavo_pollo'), 'crudo');
        },

        // Lápiz de Octavo de pollo (Transformar y tabla). desdeTabla suma los platos del octavo.
        abrirEditarOctavo(desdeTabla) {
          const row = this.filaReal('octavo_pollo');
          if (!row) {
            this.toastMessage = 'Octavo de pollo no está en la hoja';
            return;
          }
          const marcadoPecho = this.octavosStockCorte('pechugas');
          const pierna = this.octavosStockCorte('piernas');
          const pecho = this.redondear3(marcadoPecho + Math.max(0, this.stockCuadro('octavo_pollo', 'crudo') - marcadoPecho - pierna));
          const lineas = desdeTabla ? this.filasTransformacionDe(row).map((hijo) => this.lineaEditarDe(hijo)) : [];
          this.editarStock = {
            abierto: true,
            id: 'octavo_pollo',
            nombre: 'Octavo de pollo',
            tieneCocido: false,
            soloCocido: false,
            octavo: true,
            cortes: false,
            grupo: false,
            lineas,
            crudo: 0,
            cocido: 0,
            pecho: pecho,
            pierna: pierna,
            pechoAntes: pecho,
            piernaAntes: pierna,
            realAntes: this.redondear3(pecho + pierna),
            baseOctavo: this.stockCuadro('octavo_pollo', 'crudo'),
            separados: pecho + pierna > 0,
            motivo: '',
            error: '',
            guardando: false,
            desdeTabla: !!desdeTabla
          };
          this.enfocarEditarStock();
        },

        totalOctavosEditar() {
          const f = this.editarStock;
          return this.redondear3((Number(f.pecho) || 0) + (Number(f.pierna) || 0));
        },

        // Guarda la edición de apertura: se refleja en Saldo anterior e Ingreso total.
        movSaldoDirecto(row, tipo, delta, motivo) {
          const d = this.redondear3(delta);
          const clave = row && this.claveDeFila[row.id];
          if (!d || !clave) return null;
          const tipoOk = tipo === 'cocido' ? 'cocido' : 'crudo';
          const campo = this.campoTipo('saldoAnterior', tipoOk);
          row[campo] = this.redondear3((Number(row[campo]) || 0) + d);
          row[tipoOk] = Math.max(0, this.calcSaldoTipo(row, tipoOk));
          const prefijo = 'Ajuste apertura · Editar stock';
          const texto = String(motivo || '').trim();
          const marca = texto.match(/(?:^|·)\s*(pecho|pierna|sin separar)\s*$/i);
          const sufijo = marca ? ' · ' + marca[1].toLowerCase() : '';
          const detalle = marca ? texto.slice(0, marca.index).trim() : texto;
          // El modelo admite 200 caracteres. Se recorta solo el texto libre para no perder la marca del corte.
          const libre = detalle.slice(0, Math.max(0, 200 - prefijo.length - sufijo.length - 3)).trimEnd();
          return {
            rubro: clave,
            clase: 'ingreso',
            tipoProducto: tipoOk,
            cantidad: d,
            motivo: prefijo + (libre ? ' · ' + libre : '') + sufijo,
            fecha: this.fechaAjusteApertura(),
            nombre: row.nombre
          };
        },

        // Deja el stock en el número pedido. La apertura no baja de 0: lo que sobre se anota como corrección.
        movimientosParaDejar(row, tipo, delta, motivo) {
          const d = this.redondear3(delta);
          if (!d || !row) return [];
          const tipoOk = tipo === 'cocido' ? 'cocido' : 'crudo';
          const apertura = this.redondear3(this.valorTipo(row, 'saldoAnterior', tipoOk));
          const deltaApertura = this.redondear3(Math.max(0, this.redondear3(apertura + d)) - apertura);
          const deltaCorreccion = this.redondear3(d - deltaApertura);
          const movs = [];
          const ap = this.movSaldoDirecto(row, tipoOk, deltaApertura, motivo);
          if (ap) movs.push(ap);
          if (!deltaCorreccion) return movs;
          const campo = this.campoTipo('correccion', tipoOk);
          row[campo] = this.redondear3((Number(row[campo]) || 0) + deltaCorreccion);
          row[tipoOk] = Math.max(0, this.calcSaldoTipo(row, tipoOk));
          const clave = this.claveDeFila[row.id];
          if (!clave) return movs;
          const texto = String(motivo || '').trim();
          const marca = texto.match(/(?:^|·)\s*(pecho|pierna)\s*$/i);
          const sufijo = marca ? ' · ' + marca[1].toLowerCase() : '';
          movs.push({
            rubro: clave,
            clase: 'regulacion',
            tipoProducto: tipoOk,
            cantidad: deltaCorreccion,
            motivo: ('Ajuste de stock ' + tipoOk + sufijo).slice(0, 200),
            fecha: this.fechaCierreVista() || new Date().toISOString(),
            nombre: row.nombre
          });
          return movs;
        },

        // El total de pecho y pierna es el stock. Se anota en Saldo anterior para que Ingreso total sea ese mismo número.
        // La corrección que estaba fuera de Ingreso total se pasa al saldo, sin cambiar el pecho ni la pierna.
        movimientosOctavoEnHoja(row, pecho, pierna, motivo) {
          const movs = [];
          const marca = (corte) => (motivo ? motivo + ' · ' : '') + corte;
          const apertura = (delta, corte) => {
            const m = this.movSaldoDirecto(row, 'crudo', delta, marca(corte));
            if (m) movs.push(m);
          };
          const actual = this.octavosVisibles();
          apertura(this.redondear3(pecho - actual.pecho), 'pecho');
          apertura(this.redondear3(pierna - actual.pierna), 'pierna');
          const total = this.redondear3(pecho + pierna);
          const ventas = this.redondear3(this.valorTipo(row, 'venta', 'crudo') + this.valorTipo(row, 'transformacion', 'crudo') - this.valorTipo(row, 'cubierta', 'crudo'));
          const ingresoTotal = this.calcIngresoTotalTipo(row, 'crudo');
          const correccion = this.redondear3(this.valorTipo(row, 'correccion', 'crudo'));
          const balance = this.movSaldoDirecto(row, 'crudo', this.redondear3(total + ventas - ingresoTotal), motivo);
          if (balance) movs.push(balance);
          const deltaCorreccion = this.redondear3(-correccion);
          if (!deltaCorreccion) return movs;
          const campo = this.campoTipo('correccion', 'crudo');
          row[campo] = this.redondear3((Number(row[campo]) || 0) + deltaCorreccion);
          row.crudo = Math.max(0, this.calcSaldoTipo(row, 'crudo'));
          const clave = this.claveDeFila[row.id];
          if (!clave) return movs;
          movs.push({
            rubro: clave,
            clase: 'regulacion',
            tipoProducto: 'crudo',
            cantidad: deltaCorreccion,
            motivo: 'Ajuste de stock crudo',
            fecha: this.fechaCierreVista() || new Date().toISOString(),
            nombre: row.nombre
          });
          return movs;
        },

        // Edición de apertura por pecho y pierna, sin convertir piezas.
        guardarEditarOctavo() {
          return this.guardarModalStock();
        },

        // Primer instante del día que se ve: el ajuste de apertura es de ese día, no del anterior.
        fechaSaldoAnterior() {
          const rango = typeof this.rangoVista === 'function' ? this.rangoVista() : this.rangoPeriodo();
          if (rango.turno === 'noche' && this.primerCierreHoyAt) return this.primerCierreHoyAt;
          const desde = String((rango || {}).desde || '');
          const ymd = /^\d{4}-\d{2}-\d{2}$/.test(desde) ? desde : this.ymdOperativo(desde || undefined);
          return ymd + 'T04:00:00-05:00';
        },

        ahoraInventario() {
          return new Date();
        },

        // El kardex muestra la hora en que se hizo el ajuste. Si ese instante ya no cae
        // en el primer día del período, el movimiento se queda dentro de ese día.
        fechaAjusteApertura() {
          const inicioIso = this.fechaSaldoAnterior();
          const inicio = new Date(inicioIso).getTime();
          const ahora = this.ahoraInventario();
          const t = ahora.getTime();
          if (!Number.isFinite(inicio) || !Number.isFinite(t)) return inicioIso;
          const ymd = this.ymdOperativo(new Date(inicio));
          const fin = new Date(this.diaOffset(ymd, 1) + 'T03:59:59.999-05:00').getTime();
          if (t >= inicio && t <= fin) return ahora.toISOString();
          return inicioIso;
        },

        abrirEditarStock(id, desdeTabla) {
          const rowId = this.filaReal(id) ? id : (this.filaIdDePlatoTransformar(id) || id);
          const row = this.filaReal(rowId);
          if (!row) {
            this.toastMessage = 'Ese producto no está en la hoja';
            return;
          }
          const solo = !!row.soloCocido;
          const tiene = !!row.tieneCocido && !solo;
          const linea = this.lineaEditarDe(row);
          this.editarStock = {
            abierto: true,
            id: row.id,
            nombre: row.nombre,
            tieneCocido: tiene,
            soloCocido: solo,
            octavo: false,
            cortes: linea.porCorte,
            grupo: false,
            lineas: linea.porCorte ? [linea] : [],
            crudo: linea.crudo,
            cocido: linea.cocido,
            pecho: 0,
            pierna: 0,
            antes: linea.antes,
            motivo: '',
            error: '',
            guardando: false,
            desdeTabla: !!desdeTabla
          };
          this.enfocarEditarStock();
        },

        esPlatoOctavoEditar(id) {
          const rowId = this.filaIdDePlatoTransformar(id) || id;
          return this.platosDelOctavo().some((plato) => (this.filaIdDePlatoTransformar(plato.id) || plato.id) === rowId);
        },

        lineaEditarDe(row) {
          const solo = !!row.soloCocido;
          const tiene = !!row.tieneCocido && !solo;
          const linea = {
            id: row.id,
            nombre: row.nombre,
            tieneCocido: tiene,
            soloCocido: solo,
            porCorte: this.esPlatoOctavoEditar(row.id),
            crudo: solo ? 0 : this.redondear3(Math.max(0, this.quedaSinTopeTipo(row, 'crudo'))),
            cocido: (tiene || solo) ? this.redondear3(Math.max(0, this.quedaSinTopeTipo(row, 'cocido'))) : 0
          };
          linea.antes = { crudo: linea.crudo, cocido: linea.cocido };
          if (linea.porCorte) {
            ['pecho', 'pierna'].forEach((corte) => {
              const marca = corte === 'pecho' ? 'pechugas' : 'piernas';
              linea[corte] = {
                crudo: solo ? 0 : this.saldoAnteriorCortesEditar(row, 'crudo')[corte],
                cocido: (tiene || solo) ? this.saldoAnteriorCortesEditar(row, 'cocido')[corte] : 0
              };
            });
          }
          return linea;
        },

        // En Inventario Tabla el lápiz abre siempre en Saldo anterior. Stock restante queda en el selector.
        abrirEditarStockFila(row) {
          if (!row) return;
          this.abrirEditarStockFilaBase(row);
          const f = this.editarStock;
          if (f && f.abierto && f.desdeTabla && !f.sector) this.cambiarModoEditarStock('apertura', true);
        },

        abrirEditarStockFilaBase(row) {
          // Octavo de pollo se edita por pecho y pierna, con sus platos debajo.
          if (this.esFilaOctavo(row)) return this.abrirEditarOctavo(true);
          const hijos = this.filasTransformacionDe(row);
          if (!hijos.length) return this.abrirEditarStock(row.id, true);
          this.editarStock = {
            abierto: true,
            id: row.id,
            nombre: row.nombre,
            tieneCocido: !!row.tieneCocido,
            octavo: false,
            cortes: false,
            grupo: true,
            lineas: [this.lineaEditarDe(row)].concat(hijos.map((hijo) => this.lineaEditarDe(hijo))),
            crudo: 0,
            cocido: 0,
            pecho: 0,
            pierna: 0,
            motivo: '',
            error: '',
            guardando: false,
            desdeTabla: true
          };
          this.enfocarEditarStock();
        },

        totalLineaEditar(linea) {
          if (!linea) return 0;
          const crudo = linea.soloCocido ? 0 : this.stockLineaTipoEditar(linea, 'crudo');
          const cocido = (linea.tieneCocido || linea.soloCocido) ? this.stockLineaTipoEditar(linea, 'cocido') : 0;
          return this.redondear3(crudo + cocido);
        },

        cantidadesDistintas(a, b) {
          return Math.abs((Number(a) || 0) - (Number(b) || 0)) > 0.0005;
        },

        // El usuario ya cambió pecho, pierna, crudo o cocido en el modo que está viendo.
        cantidadesEditadas(f) {
          const modo = f.modo || 'stock';
          const baseSimple = modo === 'apertura' ? f.aperturaAntes : f.antes;
          const cambioSimple = !!baseSimple && (this.cantidadesDistintas(f.crudo, baseSimple.crudo) || this.cantidadesDistintas(f.cocido, baseSimple.cocido));
          const baseCorte = modo === 'apertura' ? f.aperturaAntes : { pecho: f.pechoAntes, pierna: f.piernaAntes };
          const cambioCorte = !!baseCorte && (this.cantidadesDistintas(f.pecho, baseCorte.pecho) || this.cantidadesDistintas(f.pierna, baseCorte.pierna));
          const cambioLinea = (f.lineas || []).some((linea) => {
            const base = modo === 'apertura' ? linea.aperturaAntes : linea.antes;
            if (!base) return false;
            if (linea.porCorte) {
              return ['crudo', 'cocido'].some((tipo) => this.cantidadesDistintas(linea.pecho && linea.pecho[tipo], base.pecho && base.pecho[tipo]) || this.cantidadesDistintas(linea.pierna && linea.pierna[tipo], base.pierna && base.pierna[tipo]));
            }
            return this.cantidadesDistintas(linea.crudo, base.crudo) || this.cantidadesDistintas(linea.cocido, base.cocido);
          });
          return cambioSimple || cambioCorte || cambioLinea;
        },

        // Al pasar de saldo anterior a stock restante, se conservan los 30 y 33 que acaba de escribir.
        copiarCantidadesEditadas(destino, origen) {
          ['crudo', 'cocido', 'pecho', 'pierna'].forEach((campo) => { destino[campo] = origen[campo]; });
          const porId = new Map((origen.lineas || []).map((linea) => [linea.id, linea]));
          (destino.lineas || []).forEach((linea) => {
            const editada = porId.get(linea.id);
            if (!editada) return;
            linea.crudo = editada.crudo;
            linea.cocido = editada.cocido;
            if (editada.pecho) linea.pecho = JSON.parse(JSON.stringify(editada.pecho));
            if (editada.pierna) linea.pierna = JSON.parse(JSON.stringify(editada.pierna));
          });
        },

        cambiarModoEditarStock(modo, inicial) {
          const f = this.editarStock;
          const actual = f.modo || 'stock';
          if (f.sector || f.guardando || actual === modo) return;
          if (!f.borradores) f.borradores = {};
          f.borradores[actual] = { crudo: f.crudo, cocido: f.cocido, pecho: f.pecho, pierna: f.pierna, lineas: f.lineas };
          if (!f.borradores[modo]) {
            const preparar = (linea) => {
              const row = this.filaReal(linea.id);
              const crudo = this.valorTipo(row, 'saldoAnterior', 'crudo');
              const cocido = this.valorTipo(row, 'saldoAnterior', 'cocido');
              if (!linea.porCorte) return { ...linea, crudo, cocido, aperturaAntes: { crudo, cocido } };
              const cortesCrudo = this.saldoAnteriorCortesEditar(row, 'crudo');
              const cortesCocido = this.saldoAnteriorCortesEditar(row, 'cocido');
              const pecho = { crudo: cortesCrudo.pecho, cocido: cortesCocido.pecho };
              const pierna = { crudo: cortesCrudo.pierna, cocido: cortesCocido.pierna };
              return { ...linea, pecho, pierna, aperturaAntes: { pecho: { ...pecho }, pierna: { ...pierna } } };
            };
            const row = this.filaReal(f.id);
            const crudo = this.valorTipo(row, 'saldoAnterior', 'crudo');
            const cocido = this.valorTipo(row, 'saldoAnterior', 'cocido');
            const cortes = f.octavo ? this.octavosInicialesEditar() : { pecho: 0, pierna: 0, separados: false };
            const hueco = f.octavo ? Math.max(0, this.redondear3((Number(cortes.real) || 0) - cortes.pecho - cortes.pierna)) : 0;
            f.aperturaAntes = { crudo, cocido, pecho: cortes.pecho, pierna: cortes.pierna };
            f.separadosApertura = cortes.separados;
            f.borradores.apertura = { crudo, cocido, pecho: this.redondear3(cortes.pecho + hueco), pierna: cortes.pierna, lineas: (f.lineas || []).map(preparar) };
            f.totalAperturaAntes = this.redondear3((f.grupo || f.cortes || f.octavo)
              ? f.borradores.apertura.lineas.reduce((suma, linea) => suma + this.totalLineaEditar(linea), f.octavo ? crudo : 0)
              : crudo + cocido);
          }
          if (!inicial && this.cantidadesEditadas(f) && f.borradores[modo]) this.copiarCantidadesEditadas(f.borradores[modo], f);
          Object.assign(f, f.borradores[modo]);
          f.modo = modo;
          f.error = '';
        },

        stockLineaTipoEditar(linea, tipo) {
          if (!linea) return 0;
          if (linea.porCorte) return this.redondear3((Number(linea.pecho[tipo]) || 0) + (Number(linea.pierna[tipo]) || 0));
          return Number(linea[tipo]) || 0;
        },

        totalCrudoEditar() {
          return this.redondear3((this.editarStock.lineas || []).reduce((a, linea) => a + (linea.soloCocido ? 0 : this.stockLineaTipoEditar(linea, 'crudo')), 0));
        },

        totalCocidoEditar() {
          return this.redondear3((this.editarStock.lineas || []).reduce((a, linea) => a + ((linea.tieneCocido || linea.soloCocido) ? this.stockLineaTipoEditar(linea, 'cocido') : 0), 0));
        },

        hayCocidoEditar() {
          return (this.editarStock.lineas || []).some((linea) => linea.tieneCocido || linea.soloCocido);
        },

        totalEditar() {
          return this.redondear3(this.totalCrudoEditar() + this.totalCocidoEditar());
        },

        // El lápiz comparte la misma apertura en Transformar y en la tabla.
        guardarEditarStockGrupo() {
          return this.guardarModalStock();
        },

        guardarEditarStock() {
          return this.guardarModalStock();
        },

        stockEditarAntes() {
          const f = this.editarStock;
          if (f.modo === 'apertura') return f.totalAperturaAntes;
          if (f.sector) return this.redondear3((Number(f.pechoAntes) || 0) + (Number(f.piernaAntes) || 0));
          if (f.octavo || f.grupo || f.cortes) {
            const lineas = (f.lineas || []).reduce((suma, linea) => suma + (Number(linea.antes && linea.antes.crudo) || 0) + (Number(linea.antes && linea.antes.cocido) || 0), 0);
            const octavo = f.octavo ? Math.max(Number(f.baseOctavo) || 0, Number(f.realAntes) || 0) : 0;
            return this.redondear3(lineas + octavo);
          }
          return this.redondear3((Number(f.antes && f.antes.crudo) || 0) + (Number(f.antes && f.antes.cocido) || 0));
        },

        stockEditarNuevo() {
          const f = this.editarStock;
          if (f.sector) return this.redondear3((Number(f.pecho) || 0) + (Number(f.pierna) || 0));
          if (f.octavo || f.grupo || f.cortes) return this.redondear3(this.totalEditar() + (f.octavo ? this.totalOctavosEditar() : 0));
          return this.totalLineaEditar(f);
        },

        ingresoTotalEditarStock() {
          const f = this.editarStock;
          const lineas = f.octavo || f.grupo || f.cortes ? (f.lineas || []).slice() : [f];
          if (f.octavo) lineas.push({ id: 'octavo_pollo', tieneCocido: false });
          const ingresos = lineas.reduce((s, linea) => {
            const row = this.filaReal(linea.id);
            const tipos = linea.soloCocido ? ['cocido'] : (linea.tieneCocido ? ['crudo', 'cocido'] : ['crudo']);
            return s + tipos.reduce((a, tipo) => a + this.valorTipo(row, 'ingreso', tipo), 0);
          }, 0);
          return this.redondear3(this.stockEditarNuevo() + ingresos);
        },

        notaEditarStock() {
          if (this.editarStock.sector) return 'Edita las cantidades separadas del sector.';
          if (this.editarStock.modo === 'apertura') return 'Edita el saldo con el que abrió el período. Los ingresos y las ventas se conservan.';
          return 'Escribe el stock que queda. Saldo anterior se recalcula para cuadrar.';
        },

        elementosFocoEditarStock() {
          const panel = this.$refs && this.$refs.modalEditarStock;
          if (!panel) return [];
          return Array.from(panel.querySelectorAll('input:not([disabled]), button:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]')).filter((el) => el.getClientRects().length > 0);
        },

        enfocarEditarStock() {
          if (typeof document === 'undefined') return;
          this._editarStockFocoAnterior = document.activeElement;
          if (this.$nextTick) this.$nextTick(() => {
            const campos = this.elementosFocoEditarStock();
            const primero = campos.find((el) => el.tagName === 'INPUT') || campos[0];
            if (primero) primero.focus({ preventScroll: true });
          });
        },

        cerrarEditarStock() {
          if (this.editarStock.guardando) return;
          this.editarStock.abierto = false;
          const anterior = this._editarStockFocoAnterior;
          if (anterior && anterior.isConnected && anterior.focus) anterior.focus({ preventScroll: true });
          this._editarStockFocoAnterior = null;
        },

        atraparFocoEditarStock(event) {
          if (event.key !== 'Tab') return;
          const campos = this.elementosFocoEditarStock();
          if (!campos.length) { event.preventDefault(); return; }
          const primero = campos[0];
          const ultimo = campos[campos.length - 1];
          if (event.shiftKey && (event.target === primero || !campos.includes(event.target))) {
            event.preventDefault(); ultimo.focus();
          } else if (!event.shiftKey && (event.target === ultimo || !campos.includes(event.target))) {
            event.preventDefault(); primero.focus();
          }
        },

        movimientosSaldoCortes(row, tipo, pecho, pierna, motivo) {
          const apertura = this.saldoAnteriorCortesEditar(row, tipo);
          const actualPecho = apertura.pecho;
          const actualPierna = apertura.pierna;
          const real = this.redondear3(this.valorTipo(row, 'saldoAnterior', tipo));
          if (Math.abs(pecho - actualPecho) < 0.0005 && Math.abs(pierna - actualPierna) < 0.0005) return [];
          const netoPecho = this.marcaSaldoAnteriorEditar(row, tipo, 'pechugas');
          const netoPierna = this.marcaSaldoAnteriorEditar(row, tipo, 'piernas');
          const dPecho = this.redondear3(pecho - netoPecho);
          const dPierna = this.redondear3(pierna - netoPierna);
          const resto = this.redondear3(pecho + pierna - real - dPecho - dPierna);
          const extra = String(motivo || '').trim();
          return [
            this.movSaldoDirecto(row, tipo, dPecho, (extra ? extra + ' · ' : '') + 'pecho'),
            this.movSaldoDirecto(row, tipo, dPierna, (extra ? extra + ' · ' : '') + 'pierna'),
            this.movSaldoDirecto(row, tipo, resto, extra)
          ].filter(Boolean);
        },

        async guardarEditarSector() {
          const f = this.editarStock;
          const leer = (valor) => valor === '' || valor === null || valor === undefined ? 0 : Number(valor);
          const pecho = Math.max(0, Math.round(leer(f.pecho)));
          const pierna = Math.max(0, Math.round(leer(f.pierna)));
          if (!Number.isFinite(pecho) || !Number.isFinite(pierna)) {
            f.error = 'Escribe cantidades válidas de 0 o más antes de guardar.';
            return false;
          }
          f.guardando = true;
          this.transformWarning = '';
          try {
            await (this._colaTransformar || Promise.resolve());
            const cambios = [
              ['pechugas', pecho, f.pechoAntes],
              ['piernas', pierna, f.piernaAntes]
            ];
            let alguno = false;
            for (let i = 0; i < cambios.length; i++) {
              const corte = cambios[i][0];
              const valor = cambios[i][1];
              const antes = Math.round(Number(cambios[i][2]) || 0);
              if (valor === antes) continue;
              if (!this.fijarOctavoDestino(f.sector, corte, valor)) {
                f.error = this.transformWarning || 'No se pudo guardar la separación.';
                return false;
              }
              alguno = true;
            }
            this.toastMessage = alguno ? ('Separación de ' + f.nombre + ' actualizada. Aún no sale en ventas comandas.') : 'Sin cambios de stock';
            f.guardando = false;
            this.cerrarEditarStock();
            return true;
          } catch (e) {
            f.error = (e && e.message) || 'No se guardó el stock. Inténtalo de nuevo.';
            this.toastMessage = f.error;
            return false;
          } finally {
            f.guardando = false;
          }
        },

        async guardarModalStock() {
          const f = this.editarStock;
          if (f.guardando || !f.abierto) return false;
          if (f.sector) return this.guardarEditarSector();
          f.error = '';
          const editarApertura = f.modo === 'apertura';
          const lineas = (f.octavo || f.grupo || f.cortes) ? (f.lineas || []) : [f];
          const leer = (valor) => valor === '' || valor === null || valor === undefined ? 0 : Number(valor);
          const campos = f.octavo ? [f.pecho, f.pierna] : [];
          for (const linea of lineas) {
            if (!this.filaReal(linea.id) || !this.claveDeFila[linea.id]) {
              f.error = 'No se encontró la fila de ' + linea.nombre + '. Recarga el inventario e inténtalo de nuevo.';
              return false;
            }
            const tipos = linea.soloCocido ? ['cocido'] : (linea.tieneCocido ? ['crudo', 'cocido'] : ['crudo']);
            tipos.forEach((tipo) => {
              if (linea.porCorte) campos.push(linea.pecho[tipo], linea.pierna[tipo]);
              else campos.push(linea[tipo]);
            });
          }
          if (f.octavo && (!this.filaReal('octavo_pollo') || !this.claveDeFila.octavo_pollo)) {
            f.error = 'Octavo de pollo no está en la hoja.';
            return false;
          }
          if (campos.some((valor) => !Number.isFinite(leer(valor)) || leer(valor) < 0)) {
            f.error = 'Escribe cantidades válidas de 0 o más antes de guardar.';
            return false;
          }
          f.guardando = true;
          try {
            await (this._colaTransformar || Promise.resolve());
            // Se compara la apertura actual para que guardar el mismo valor no duplique el cambio.
            await this.cargarKardex();
            const movs = [];
            for (const linea of lineas) {
              const row = this.filaReal(linea.id);
              const tipos = linea.soloCocido ? ['cocido'] : (linea.tieneCocido ? ['crudo', 'cocido'] : ['crudo']);
              for (const tipo of tipos) {
                if (linea.porCorte) {
                  const pecho = this.redondear3(leer(linea.pecho[tipo]));
                  const pierna = this.redondear3(leer(linea.pierna[tipo]));
                  if (editarApertura && pecho === linea.aperturaAntes.pecho[tipo] && pierna === linea.aperturaAntes.pierna[tipo]) continue;
                  movs.push(...this.movimientosSaldoCortes(row, tipo, pecho, pierna, f.motivo));
                } else if (editarApertura) {
                  const valor = this.redondear3(leer(linea[tipo]));
                  if (valor === linea.aperturaAntes[tipo]) continue;
                  const mov = this.movSaldoDirecto(row, tipo, valor - this.valorTipo(row, 'saldoAnterior', tipo), f.motivo);
                  if (mov) movs.push(mov);
                } else {
                  movs.push(...this.movimientosParaDejar(row, tipo, this.redondear3(leer(linea[tipo]) - this.quedaSinTopeTipo(row, tipo)), f.motivo));
                }
              }
            }
            // Las marcas nuevas de los platos cambian el disponible por corte del octavo.
            // Proyectarlas primero permite respetar también el conteo escrito para el padre.
            this.anotarMovs(movs);
            if (f.octavo) {
              const row = this.filaReal('octavo_pollo');
              const pecho = this.redondear3(leer(f.pecho));
              const pierna = this.redondear3(leer(f.pierna));
              const delOctavo = editarApertura
                ? (pecho === f.aperturaAntes.pecho && pierna === f.aperturaAntes.pierna ? [] : this.movimientosSaldoCortes(row, 'crudo', pecho, pierna, f.motivo))
                : this.movimientosOctavoEnHoja(row, pecho, pierna, String(f.motivo || '').trim());
              this.anotarMovs(delOctavo);
              movs.push(...delOctavo);
            }
            if (movs.length) {
              if (this._cacheKardex) this._cacheKardex = { tabla: null, transformar: null };
              const edicion = { modo: editarApertura ? 'apertura' : 'stock', origen: f.desdeTabla ? 'tabla' : 'transformar' };
              await this.pasos(movs, edicion);
              await this.cargarKardex();
              const ids = new Set(lineas.map((linea) => linea.id).concat(f.octavo ? ['octavo_pollo'] : []));
              ids.forEach((id) => this.pulseRowTotal(id));
              this.anotarHistorial(editarApertura ? 'Editar saldo anterior' : 'Editar stock', f.nombre, this.formatNum(this.stockEditarNuevo()));
            }
            const tocaCarnero = lineas.some((linea) => linea.id === 'seco_carnero');
            this.toastMessage = tocaCarnero && movs.length
              ? (this.textoQuedaSecoCarnero() || ((editarApertura ? 'Saldo anterior de ' : 'Stock de ') + f.nombre + ' actualizado.'))
              : (movs.length ? ((editarApertura ? 'Saldo anterior de ' : 'Stock de ') + f.nombre + ' actualizado.') : 'No hubo cambios.');
            f.guardando = false;
            this.cerrarEditarStock();
            return true;
          } catch (e) {
            f.error = (e && e.message) || 'No se guardó el stock. Inténtalo de nuevo.';
            this.toastMessage = f.error;
            try { await this.cargarKardex(); } catch (_) { /* Mantiene el error de guardado visible. */ }
            return false;
          } finally {
            f.guardando = false;
          }
        },

        async guardarNuevoAjusteModal() {
          const row = this.auditoriaRow;
          if (!row) return;
          const cant = parseInt(this.nuevoAjusteForm.cantidad, 10);
          if (!cant) { this.toastMessage = 'La cantidad no puede ser 0'; return; }
          const motivo = (this.nuevoAjusteForm.motivo || '').trim() || 'Corrección';
          const tipo = row.tieneCocido ? (this.nuevoAjusteForm.tipo || 'crudo') : 'crudo';
          const clave = this.claveDeFila[row.id];
          if (!clave) return;
          try {
            await this.paso(clave, tipo, cant, motivo, 'regulacion', row.nombre);
            await this.cargarKardex();
            await this.cargarAuditoria();
            this.nuevoAjusteForm.abierto = false;
            this.toastMessage = 'Ajuste guardado en ' + row.nombre;
          } catch (e) {
            this.toastMessage = e.message || 'No se guardó el ajuste';
          }
        },

        exportarAuditoriaCsv() {
          const row = this.auditoriaRow;
          if (!row) return;
          const q = (s) => '"' + String(s || '').replace(/"/g, '""') + '"';
          const lineas = ['Fecha,Producto,Operacion,Tipo,Motivo,Cantidad,Saldo resultante,Quien'];
          this.getMovimientosFiltrados().forEach((m) => {
            lineas.push([q(m.fecha), q(m.producto), m.clase, m.tipoProducto, q(m.motivo), m.cantidad, m.saldoResultante === null || m.saldoResultante === undefined ? '' : m.saldoResultante, q(m.auditor)].join(','));
          });
          const blob = new Blob([lineas.join('\n')], { type: 'text/csv;charset=utf-8;' });
          const link = document.createElement('a');
          link.href = URL.createObjectURL(blob);
          link.download = 'Auditoria_' + (row.id || 'producto') + '.csv';
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        },

        esGrupoSinDatos(group) {
          if (!group) return false;
          return ['carnes', 'gaseosas', 'licores', 'bebidas'].indexOf(group.id) !== -1;
        },

        raizProductoDeGrupo(groupId) {
          const mapa = {
            pollo: 'pollo_fresco',
            pato: 'pato_fresco',
            panceta: 'panceta',
            carnero: 'carnero',
            arroz: 'arroz'
          };
          return mapa[groupId] || '';
        },

        grupoDeRaizProducto(rowId) {
          const mapa = {
            pollo_fresco: 'pollo',
            pato_fresco: 'pato',
            panceta: 'panceta',
            carnero: 'carnero',
            arroz: 'arroz'
          };
          return mapa[rowId] || '';
        },

        colorFondoGrupo(group) {
          if (!group || !this.rowBgColors) return '';
          return this.rowBgColors[group.id] || '';
        },

        colorFondoFila(row, group, item) {
          if (!row || !this.rowBgColors) return '';
          if (this.rowBgColors[row.id]) return this.rowBgColors[row.id];
          if (item && item.depth === 0 && group && this.rowBgColors[group.id]) {
            return this.rowBgColors[group.id];
          }
          return '';
        },

        setRowBgColor(id, color) {
          const next = Object.assign({}, this.rowBgColors, { [id]: color });
          const raizId = this.raizProductoDeGrupo(id);
          if (raizId) next[raizId] = color;
          const grpId = this.grupoDeRaizProducto(id);
          if (grpId) next[grpId] = color;
          this.rowBgColors = next;
          localStorage.setItem('inventario-row-colors', JSON.stringify(this.rowBgColors));
        },

        filasCoincidentesContador() {
          return this.rows.filter(r => this.matchesSearch(r)).length;
        },

        digitosDe(n) {
          const num = Number(n);
          if (!Number.isFinite(num)) return 1;
          const texto = String(Math.round(num * 1000) / 1000);
          return Math.min(6, Math.max(1, texto.length));
        },

        ajustarCajaDigitos(el) {
          const texto = String((el && el.value) || '');
          const n = Math.min(8, Math.max(1, texto.length || 1));
          if (!el || !el.style) return;
          el.style.setProperty('--digitos', String(n));
          const caja = el.closest?.('.caja-stock-step');
          if (caja && !caja.classList?.contains('caja-stock-origen')) {
            el.style.setProperty('width', 'calc(' + n + 'ch + 1.15rem)', 'important');
          }
        },

        setFiltroCategoria(cat) {
          this.filtroCategoria = cat;
          if (cat === 'todos') this.limpiarBusqueda();
        },

        aplicarColorAGrupo(groupId, color) {
          const next = Object.assign({}, this.rowBgColors, { [groupId]: color });
          const raizId = this.raizProductoDeGrupo(groupId);
          if (raizId) next[raizId] = color;
          this.rows.filter(r => r.grupo === groupId).forEach(r => {
            next[r.id] = color;
          });
          this.rowBgColors = next;
          localStorage.setItem('inventario-row-colors', JSON.stringify(this.rowBgColors));
          this.toastMessage = 'Color aplicado a ' + groupId + ' y todas sus filas.';
        },

        revertirColor(id) {
          const next = Object.assign({}, this.rowBgColors);
          delete next[id];
          const raizId = this.raizProductoDeGrupo(id);
          if (raizId) delete next[raizId];
          const grpId = this.grupoDeRaizProducto(id);
          if (grpId) delete next[grpId];
          this.rowBgColors = next;
          localStorage.setItem('inventario-row-colors', JSON.stringify(this.rowBgColors));
        },

        abrirModalNuevoPlato() {
          this.nuevoPlatoForm = {
            nombre: '',
            categoria: 'POLLO - CARNES',
            complemento: '',
            rubro: 'Filete',
            cantidad: 1
          };
          this.showNuevoPlatoModal = true;
        },

        guardarNuevoPlatoCarta() {
          if (!this.nuevoPlatoForm.nombre.trim()) {
            this.toastMessage = 'Escribe el nombre del plato comercial.';
            return;
          }
          const clave = 'plato-nuevo-' + Date.now();
          const nuevo = {
            clave: clave,
            nombre: this.nuevoPlatoForm.nombre.trim(),
            categoria: this.nuevoPlatoForm.categoria || 'POLLO - CARNES',
            complemento: this.nuevoPlatoForm.complemento.trim(),
            id: clave
          };
          this.platosCarta.unshift(nuevo);
          
          if (this.nuevoPlatoForm.rubro.trim()) {
            this.config.relaciones.unshift({
              id: Date.now(),
              rubro: this.nuevoPlatoForm.rubro.trim(),
              plato: nuevo.nombre,
              complemento: nuevo.complemento,
              cantidad: Number(this.nuevoPlatoForm.cantidad) > 0 ? Number(this.nuevoPlatoForm.cantidad) : 1,
              unidadNota: 'porción',
              manual: true
            });
            this.marcarRelacionManual(this.config.relaciones[0]);
            this.invalidarCachesRelacion();
          }
          
          this.showNuevoPlatoModal = false;
          this.toastMessage = 'Plato "' + nuevo.nombre + '" añadido a la carta y vinculado.';
        },

        abrirModalEditarRelacion(rel) {
          this.editarRelacionForm = {
            id: rel.id,
            rubro: rel.rubro,
            plato: rel.plato,
            complemento: rel.complemento || '',
            cantidad: rel.cantidad || 1,
            unidadNota: rel.unidadNota || 'unidad'
          };
          this.showEditarRelacionModal = true;
        },

        guardarEdicionRelacion() {
          const form = this.editarRelacionForm;
          const rel = this.config.relaciones.find(r => r.id === form.id);
          if (rel) {
            const anterior = { plato: rel.plato, rubro: rel.rubro };
            rel.rubro = form.rubro;
            rel.cantidad = Number(form.cantidad) > 0 ? Number(form.cantidad) : 1;
            rel.unidadNota = form.unidadNota;
            rel.complemento = form.complemento;
            this.marcarRelacionManual(rel, anterior);
            this.invalidarCachesRelacion();
            this.toastMessage = 'Relación de ' + rel.plato + ' actualizada.';
          }
          this.showEditarRelacionModal = false;
        },

        eliminarRelacion(relId) {
          const rel = (this.config.relaciones || []).find((r) => r.id === relId);
          if (rel) {
            this._relacionesQuitadas = (this._relacionesQuitadas || []).concat([{ plato: rel.plato, rubro: rel.rubro }]);
          }
          this.config.relaciones = (this.config.relaciones || []).filter((r) => r.id !== relId);
          this._relacionesManuales = (this.config.relaciones || []).filter((r) => r && r.manual);
          this.invalidarCachesRelacion();
          this.persistirRelaciones();
          this.toastMessage = 'Relación eliminada.';
        },

        resetearColoresFilas() {
          this.rowBgColors = {};
          localStorage.removeItem('inventario-row-colors');
        },

        cargarColoresLocal() {
          try {
            const raw = localStorage.getItem('inventario-row-colors');
            if (raw) this.rowBgColors = JSON.parse(raw) || {};
          } catch (e) {}
        },

        cargarVistaTablaLocal() {
          try {
            const ver = (key) => localStorage.getItem(key) === '1';
            this.mostrarSaldoYConteo = ver('inventario-tabla-saldo-conteo');
            this.mostrarDiferencia = ver('inventario-tabla-diferencia');
            this.mostrarEstado = ver('inventario-tabla-estado');
            this.mostrarCorreccion = ver('inventario-tabla-correccion');
            this.mostrarMasMenosIngreso = ver('inventario-tabla-mas-menos-ingreso');
            this.mostrarTransformacion = ver('inventario-tabla-transformacion');
            this.mostrarPatoFresco = ver('inventario-tabla-pato-fresco');
            this.mostrarPolloFresco = ver('inventario-tabla-pollo-fresco');
            this.mostrarOtrosFileteIngreso = ver('inventario-tabla-filete-otros-ingreso');
            this.mostrarEncabezadoMapa = ver('inventario-transformar-encabezado-mapa');
            this.mostrarIngresosTransformar = localStorage.getItem('inventario-transformar-ingresos') !== '0';
            this.mostrarIngresosPlatosGrupo = localStorage.getItem('inventario-transformar-ingresos-platos') === '1';
            this.arrozEnKg = localStorage.getItem('inventario-transformar-arroz-kg') !== '0';
            this.frescoTransformadoEnCero = localStorage.getItem('inventario-tabla-fresco-en-cero') !== '0';
            this.aplicarTamGuardado({
              tamLetras: localStorage.getItem('inventario-tabla-tam-letras'),
              tamNumeros: localStorage.getItem('inventario-tabla-tam-numeros'),
              tamImpresion: localStorage.getItem('inventario-tabla-tam-impresion'),
              tamLetrasTransformar: localStorage.getItem('inventario-transformar-tam-letras'),
              tamNumerosTransformar: localStorage.getItem('inventario-transformar-tam-numeros')
            });
            const rawOcultas = localStorage.getItem('inventario-tabla-filas-ocultas');
            if (rawOcultas) {
              const ids = JSON.parse(rawOcultas);
              const map = {};
              if (Array.isArray(ids)) ids.forEach((id) => { if (id) map[String(id)] = 1; });
              this.filasOcultasTabla = map;
            }
          } catch (e) {}
        },

        setArrozEnKg(enKg) {
          this.arrozEnKg = !!enKg;
          try {
            localStorage.setItem('inventario-transformar-arroz-kg', this.arrozEnKg ? '1' : '0');
          } catch (e) {}
          this.anotarVista();
        },

        setFrescoTransformadoEnCero(activo) {
          this.frescoTransformadoEnCero = !!activo;
          this._faltantesTrans = null;
          this._indiceSalidasTransformar = null;
          try {
            localStorage.setItem('inventario-tabla-fresco-en-cero', this.frescoTransformadoEnCero ? '1' : '0');
          } catch (e) {}
          this.tocarHoja();
          this.anotarVista();
        },

        setOcultarIngresosTransformar(ocultar) {
          this.mostrarIngresosTransformar = !ocultar;
          try {
            localStorage.setItem('inventario-transformar-ingresos', this.mostrarIngresosTransformar ? '1' : '0');
          } catch (e) {}
          this.anotarVista();
        },

        setOcultarIngresosPlatosGrupo(ocultar) {
          this.mostrarIngresosPlatosGrupo = !ocultar;
          try {
            localStorage.setItem('inventario-transformar-ingresos-platos', this.mostrarIngresosPlatosGrupo ? '1' : '0');
          } catch (e) {}
          this.anotarVista();
        },

        opcionesTamTabla() {
          return [
            { id: 'letras', nombre: 'Letras de la tabla' },
            { id: 'numeros', nombre: 'Números de la tabla' },
            { id: 'impresion', nombre: 'Impresión (letras y números)' },
            { id: 'letrasTransformar', nombre: 'Letras de Transformar' },
            { id: 'numerosTransformar', nombre: 'Números de Transformar' }
          ];
        },

        pasosDeTam(id) {
          if (id === 'numeros' || id === 'numerosT2') return [17, 20, 23, 26, 30];
          if (id === 'impresion') return [100, 120, 140, 160];
          if (id === 'letrasTransformar' || id === 'numerosTransformar') return [20, 23, 26, 30, 34];
          return [13, 15, 17, 20, 23];
        },

        valorTam(id) {
          if (id === 'numeros') return this.tamNumeros;
          if (id === 'impresion') return this.tamImpresion;
          if (id === 'letrasTransformar') return this.tamLetrasTransformar;
          if (id === 'numerosTransformar') return this.tamNumerosTransformar;
          if (id === 'letrasT2') return this.tamLetrasT2;
          if (id === 'numerosT2') return this.tamNumerosT2;
          return this.tamLetras;
        },

        etiquetaTamTabla(id) {
          const v = this.valorTam(id);
          return id === 'impresion' ? v + '%' : v + ' px';
        },

        tamEnTope(id, delta) {
          const pasos = this.pasosDeTam(id);
          const i = pasos.indexOf(Number(this.valorTam(id)));
          if (delta < 0) return i <= 0;
          return i < 0 || i >= pasos.length - 1;
        },

        moverTamTabla(id, delta) {
          const pasos = this.pasosDeTam(id);
          const i = Math.max(0, pasos.indexOf(Number(this.valorTam(id))));
          const next = pasos[Math.min(pasos.length - 1, Math.max(0, i + delta))];
          if (next === Number(this.valorTam(id))) return;
          if (id === 'numeros') this.tamNumeros = next;
          else if (id === 'impresion') this.tamImpresion = next;
          else if (id === 'letrasTransformar') this.tamLetrasTransformar = next;
          else if (id === 'numerosTransformar') this.tamNumerosTransformar = next;
          else if (id === 'letrasT2') this.tamLetrasT2 = next;
          else if (id === 'numerosT2') this.tamNumerosT2 = next;
          else this.tamLetras = next;
          this.guardarTamTabla();
        },

        guardarTamTabla() {
          try {
            localStorage.setItem('inventario-tabla-tam-letras', String(this.tamLetras));
            localStorage.setItem('inventario-tabla-tam-numeros', String(this.tamNumeros));
            localStorage.setItem('inventario-tabla-tam-impresion', String(this.tamImpresion));
            localStorage.setItem('inventario-transformar-tam-letras', String(this.tamLetrasTransformar));
            localStorage.setItem('inventario-transformar-tam-numeros', String(this.tamNumerosTransformar));
            localStorage.setItem('inventario-tabla2-tam-letras', String(this.tamLetrasT2));
            localStorage.setItem('inventario-tabla2-tam-numeros', String(this.tamNumerosT2));
          } catch (e) {}
          this.anotarVista();
        },

        aplicarTamGuardado(o) {
          const tomar = (valor, id) => {
            const n = Number(valor);
            return this.pasosDeTam(id).includes(n) ? n : null;
          };
          const letras = tomar(o && o.tamLetras, 'letras');
          const numeros = tomar(o && o.tamNumeros, 'numeros');
          const impresion = tomar(o && o.tamImpresion, 'impresion');
          const letrasTf = tomar(o && o.tamLetrasTransformar, 'letrasTransformar');
          const numerosTf = tomar(o && o.tamNumerosTransformar, 'numerosTransformar');
          const letrasT2 = tomar(o && o.tamLetrasT2, 'letrasT2');
          const numerosT2 = tomar(o && o.tamNumerosT2, 'numerosT2');
          if (letras != null) this.tamLetras = letras;
          if (numeros != null) this.tamNumeros = numeros;
          if (impresion != null) this.tamImpresion = impresion;
          if (letrasTf != null) this.tamLetrasTransformar = letrasTf;
          if (numerosTf != null) this.tamNumerosTransformar = numerosTf;
          if (letrasT2 != null) this.tamLetrasT2 = letrasT2;
          if (numerosT2 != null) this.tamNumerosT2 = numerosT2;
          if (letras == null && numeros == null && impresion == null && letrasTf == null && numerosTf == null && letrasT2 == null && numerosT2 == null) return;
          try {
            localStorage.setItem('inventario-tabla-tam-letras', String(this.tamLetras));
            localStorage.setItem('inventario-tabla-tam-numeros', String(this.tamNumeros));
            localStorage.setItem('inventario-tabla-tam-impresion', String(this.tamImpresion));
            localStorage.setItem('inventario-transformar-tam-letras', String(this.tamLetrasTransformar));
            localStorage.setItem('inventario-transformar-tam-numeros', String(this.tamNumerosTransformar));
            localStorage.setItem('inventario-tabla2-tam-letras', String(this.tamLetrasT2));
            localStorage.setItem('inventario-tabla2-tam-numeros', String(this.tamNumerosT2));
          } catch (e) {}
        },

        estiloTamTabla() {
          return '--tam-letras:' + this.tamLetras + 'px;--tam-numeros:' + this.tamNumeros + 'px';
        },

        estiloTamTransformar() {
          return '--tam-letras-tf:' + this.tamLetrasTransformar + 'px;--tam-numeros-tf:' + this.tamNumerosTransformar + 'px';
        },

        setOcultarSaldoYConteo(ocultar) {
          this.mostrarSaldoYConteo = !ocultar;
          try {
            localStorage.setItem('inventario-tabla-saldo-conteo', this.mostrarSaldoYConteo ? '1' : '0');
          } catch (e) {}
          this.anotarVista();
        },

        setOcultarDiferencia(ocultar) {
          this.mostrarDiferencia = !ocultar;
          try {
            localStorage.setItem('inventario-tabla-diferencia', this.mostrarDiferencia ? '1' : '0');
          } catch (e) {}
          this.anotarVista();
        },

        setOcultarEstado(ocultar) {
          this.mostrarEstado = !ocultar;
          try {
            localStorage.setItem('inventario-tabla-estado', this.mostrarEstado ? '1' : '0');
          } catch (e) {}
          this.anotarVista();
        },

        setOcultarCorreccion(ocultar) {
          this.mostrarCorreccion = !ocultar;
          try {
            localStorage.setItem('inventario-tabla-correccion', this.mostrarCorreccion ? '1' : '0');
          } catch (e) {}
          this.anotarVista();
        },

        setOcultarMasMenosIngreso(ocultar) {
          this.mostrarMasMenosIngreso = !ocultar;
          try {
            localStorage.setItem('inventario-tabla-mas-menos-ingreso', this.mostrarMasMenosIngreso ? '1' : '0');
          } catch (e) {}
          this.anotarVista();
        },

        setOcultarTransformacion(ocultar) {
          this.mostrarTransformacion = !ocultar;
          try {
            localStorage.setItem('inventario-tabla-transformacion', this.mostrarTransformacion ? '1' : '0');
          } catch (e) {}
          this.anotarVista();
        },

        setOcultarPatoFresco(ocultar) {
          if (ocultar && this.filaReveladaTabla === 'pato_fresco') this.filaReveladaTabla = '';
          this.mostrarPatoFresco = !ocultar;
          try {
            localStorage.setItem('inventario-tabla-pato-fresco', this.mostrarPatoFresco ? '1' : '0');
          } catch (e) {}
          this.tocarHoja();
          this.anotarVista();
        },

        setOcultarPolloFresco(ocultar) {
          if (ocultar && this.filaReveladaTabla === 'pollo_fresco') this.filaReveladaTabla = '';
          this.mostrarPolloFresco = !ocultar;
          try {
            localStorage.setItem('inventario-tabla-pollo-fresco', this.mostrarPolloFresco ? '1' : '0');
          } catch (e) {}
          this.tocarHoja();
          this.anotarVista();
        },

        setOcultarOtrosFileteIngreso(ocultar) {
          this.mostrarOtrosFileteIngreso = !ocultar;
          try {
            localStorage.setItem('inventario-tabla-filete-otros-ingreso', this.mostrarOtrosFileteIngreso ? '1' : '0');
          } catch (e) {}
          this.anotarVista();
        },

        filaOcultaPorUsuario(row) {
          if (!row) return false;
          if (this.filasOcultasTabla && this.filasOcultasTabla[row.id]) return true;
          if (!this.mostrarPatoFresco && (row.id === 'pato_fresco' || this.norm(row.nombre) === 'pato fresco')) return true;
          if (!this.mostrarPolloFresco && (row.id === 'pollo_fresco' || this.norm(row.nombre) === 'pollo fresco')) return true;
          return false;
        },

        filaTablaVisible(row) {
          if (!row || row.id === this.filaReveladaTabla) return true;
          return !this.filaOcultaPorUsuario(row);
        },

        filasConfigEnStock() {
          const q = this.norm(this.filtroEnStock || '');
          const orden = new Map((this.tableGroups || []).map((g, i) => [g.id, i]));
          const vistos = new Set();
          return (this.rows || []).filter((r) => {
            if (!r || !r.id || vistos.has(r.id) || this.filaFueraDeTabla(r)) return false;
            vistos.add(r.id);
            if (!q) return true;
            return this.norm(r.nombre).includes(q) || this.norm(this.getGroupName(r.grupo)).includes(q);
          }).sort((a, b) => {
            const ga = orden.has(a.grupo) ? orden.get(a.grupo) : 999;
            const gb = orden.has(b.grupo) ? orden.get(b.grupo) : 999;
            return ga - gb || String(a.nombre).localeCompare(String(b.nombre), 'es');
          });
        },

        totalFilasOcultasTabla() {
          const vistos = new Set();
          return (this.rows || []).filter((r) => {
            if (!r || !r.id || vistos.has(r.id) || this.filaFueraDeTabla(r)) return false;
            vistos.add(r.id);
            return this.filaOcultaPorUsuario(r);
          }).length;
        },

        setOcultarFilaTabla(id, ocultar) {
          if (!id) return;
          const row = this.filaReal(id);
          const nombre = row ? this.norm(row.nombre) : '';
          if (id === 'pollo_fresco' || nombre === 'pollo fresco') return this.setOcultarPolloFresco(!!ocultar);
          if (id === 'pato_fresco' || nombre === 'pato fresco') return this.setOcultarPatoFresco(!!ocultar);
          const next = Object.assign({}, this.filasOcultasTabla);
          if (ocultar) next[id] = 1;
          else delete next[id];
          if (ocultar && this.filaReveladaTabla === id) this.filaReveladaTabla = '';
          this.filasOcultasTabla = next;
          try {
            const ids = Object.keys(next);
            if (ids.length) localStorage.setItem('inventario-tabla-filas-ocultas', JSON.stringify(ids));
            else localStorage.removeItem('inventario-tabla-filas-ocultas');
          } catch (e) {}
          this.tocarHoja();
          this.anotarVista();
        },

        mostrarTodasFilasTabla() {
          this.filasOcultasTabla = {};
          try { localStorage.removeItem('inventario-tabla-filas-ocultas'); } catch (e) {}
          const pollo = !this.mostrarPolloFresco;
          const pato = !this.mostrarPatoFresco;
          if (pollo) this.setOcultarPolloFresco(false);
          if (pato) this.setOcultarPatoFresco(false);
          if (!pollo && !pato) this.tocarHoja();
          this.anotarVista();
        },

        setOcultarEncabezadoMapa(ocultar) {
          this.mostrarEncabezadoMapa = !ocultar;
          try {
            localStorage.setItem('inventario-transformar-encabezado-mapa', this.mostrarEncabezadoMapa ? '1' : '0');
          } catch (e) {}
          this.anotarVista();
        },

        columnasCierre() {
          return (this.mostrarSaldoYConteo ? 2 : 0) + 2 + (this.mostrarDiferencia ? 1 : 0) + (this.mostrarEstado ? 1 : 0);
        },

        columnasRestoGrupo() {
          return (this.mostrarCorreccion ? 5 : 4) + (this.mostrarTransformacion ? 1 : 0) + this.columnasCierre();
        },

        // Necesidad predictiva: sugiere pedido mínimo para mañana según tasa de Venta actual y Saldo
        calcNecesidadPredictiva(row) {
          const saldoReal = this.quedaGrupo(row);
          const saldoDisponible = Math.max(0, saldoReal);
          const tasaVentaEfectiva = Math.max(
            0,
            Number(row.venta || 0),
            Number(row.ritmoVentaDiario || 0)
          );
          const demandaManana = Math.ceil(tasaVentaEfectiva * 1.25);
          const pedidoSugerido = Math.max(0, demandaManana - saldoDisponible);

          let estado = 'cubierto';
          if (pedidoSugerido > 0) {
            estado = saldoDisponible === 0 || pedidoSugerido >= Math.ceil(demandaManana * 0.65)
              ? 'urgente'
              : 'pedir';
          }

          return {
            tasaVentaEfectiva,
            demandaManana,
            saldoReal,
            pedidoSugerido,
            estado
          };
        },

        predictiveTooltip(row) {
          const p = this.calcNecesidadPredictiva(row);
          return `${row.nombre} — Ritmo de venta: ${p.tasaVentaEfectiva} ${row.unidad}/día × 1.25 (margen seguridad) = Meta mañana ${p.demandaManana} − Saldo real (${p.saldoReal}) = Pedido mínimo sugerido: ${p.pedidoSugerido} ${row.unidad}`;
        },

        getGroupPredictiveAlertCount(groupId) {
          return this.getRowsByGroup(groupId).filter(r => this.calcNecesidadPredictiva(r).pedidoSugerido > 0).length;
        },

        // Exporta e imprime el estado actual de la tabla de inventario como archivo CSV para contabilidad offline
        exportarInventarioCSV() {
          const escapeCsv = (val) => {
            const str = val === null || val === undefined ? '' : String(val);
            if (str.includes(',') || str.includes('"') || str.includes('\n')) {
              return '"' + str.replace(/"/g, '""') + '"';
            }
            return str;
          };

          const headers = [
            'Grupo / Nivel',
            'Producto',
            'Unidad',
            'Saldo Anterior',
            'Ingreso',
            'Correccion',
            'Ingreso Total',
            'Venta (Comandas)',
            'Transformacion',
            'Saldo',
            'Inventario (Conteo Fisico)',
            'Saldo Real',
            'Diferencia',
            'Ritmo Venta Diario',
            'Necesidad Predictiva (Pedido Manana)',
            'Estado Planificacion'
          ];

          const lines = [headers.map(escapeCsv).join(',')];

          this.rows.forEach(row => {
            const grupoLabel = this.getGroupName(row.grupo);
            const ingresoTotal = this.ingresoTotalColumna(row);
            const saldo = this.saldoColumna(row);
            const tieneConteo = row.inventario !== null && row.inventario !== '';
            const saldoReal = this.saldoRealColumna(row);
            const dif = this.calcDiferencia(row);
            const pred = this.calcNecesidadPredictiva(row);

            const line = [
              grupoLabel,
              row.nombre,
              row.unidad,
              this.saldoAnteriorColumna(row),
              row.ingreso,
              row.correccion,
              ingresoTotal,
              row.venta,
              row.transformacion,
              saldo,
              tieneConteo ? row.inventario : 'Sin contar',
              saldoReal,
              dif === null ? '—' : dif,
              pred.tasaVentaEfectiva,
              pred.pedidoSugerido,
              pred.pedidoSugerido === 0 ? 'Cubierto' : 'Pedir +' + pred.pedidoSugerido + ' ' + row.unidad
            ];
            lines.push(line.map(escapeCsv).join(','));
          });

          const csvContent = '\uFEFF' + lines.join('\r\n');
          this.ultimoCsvExportado = csvContent;

          try {
            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            const fecha = new Date().toISOString().slice(0, 10);
            a.href = url;
            a.setAttribute('download', `inventario_las_gambusinas_${fecha}.csv`);
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          } catch (e) {}

          this.playUiSound();
          this.toastMessage = 'Reporte CSV descargado (' + this.rows.length + ' productos exportados con Necesidad Predictiva para contabilidad offline).';
        },

        formulaTooltip(row) {
          const suma = (base) => this.redondear3(this.tiposDe(row).reduce((a, t) => a + this.valorTipo(row, base, t), 0));
          const sectores = this.esFilaOctavo(row) ? this.resumenSectoresOctavoPeriodo() : null;
          const transformacion = suma('transformacion');
          const partes = [
            this.formatNum(this.saldoAnteriorColumna(row)) + ' (saldo anterior)',
            '+ ' + this.formatNum(suma('ingreso')) + ' (ingreso)'
          ];
          if (transformacion) partes.push((transformacion > 0 ? '− ' : '+ ') + this.formatNum(Math.abs(transformacion)) + ' (transformación)');
          if (sectores?.salida) partes.push((sectores.salida > 0 ? '− ' : '+ ') + this.formatNum(Math.abs(sectores.salida)) + ' (sectores)');
          partes.push(
            '= ' + this.formatNum(this.ingresoTotalColumna(row)) + ' (ingreso total)',
            '− ' + this.formatNum(this.ventaColumna(row) - (sectores?.egreso || 0)) + ' (venta)'
          );
          const correccion = this.redondear3(suma('correccion') - (sectores?.ajuste || 0));
          if (correccion) partes.push((correccion > 0 ? '+ ' : '− ') + this.formatNum(Math.abs(correccion)) + ' (ajustes)');
          return row.nombre + ': ' + partes.join(' ') + ' = ' + this.formatNum(this.saldoRealColumna(row));
        },

        activarSkeletonTabla() {
          this.cargandoDatosTabla = true;
        },

        sumaIngresoTotalFila(row) {
          if (!row) return 0;
          const ajusteSector = this.esFilaOctavo(row) ? this.resumenSectoresOctavoPeriodo().ajuste : 0;
          const ing = this.tiposDe(row).reduce((a, t) => a + Math.max(0, Number(this.valorTipo(row, 'ingreso', t)) || 0), 0);
          const corPos = this.tiposDe(row).reduce((a, t) => a + Math.max(0, this.valorTipo(row, 'correccion', t) - (t === 'crudo' ? ajusteSector : 0)), 0);
          return ing + corPos;
        },


        platoConTransformacion(padreId, platoId) {
          const padres = ['pechuga', 'pierna', 'pechuga_pato', 'pierna_pato', 'octavo_pollo', 'filete', 'carnero'];
          if (padres.indexOf(padreId) === -1) return false;
          const id = this.filaIdDePlatoTransformar(platoId) || platoId;
          return !!this.filaReal(id);
        },


        factorSandwichPorPecho() {
          return 4;
        },

        factorUsoPlato(padreId, platoId) {
          if (padreId === 'carnero' && platoId === 'carnero_pachamanca') {
            return 1 / (Number(this.config.factorCarneroPachamanca) || 1);
          }
          if (padreId === 'pechuga' && platoId === 'sandwich') return 1 / this.factorSandwichPorPecho();
          if (padreId !== 'filete') return 1;
          if (platoId === 'filete_junior' || platoId === 'filete-junior') return 0.5;
          const lista = this.platosDelFilete();
          const hallado = lista.find((p) => p.id === platoId || String(p.id).replace(/-/g, '_') === platoId);
          return hallado && Number(hallado.cantidad) > 0 ? Number(hallado.cantidad) : 1;
        },

        esMixLena(id, nombre) {
          const clave = String(id || '');
          const n = this.norm(nombre || '');
          if (clave.indexOf('mix') !== -1 && clave.indexOf('lena') !== -1) return true;
          return (n.includes('mix') || n.includes('mixto')) && n.includes('lena');
        },

        esPlatoRepetidoDeLena(nodo) {
          const id = String(nodo && nodo.id || '');
          const nombre = this.norm(nodo && nodo.nombre || '');
          if (id === 'cuarto_lena_pierna' || id === 'mix_lena_pierna' || id === 'cuarto_lena_pecho' || id === 'mix_lena_pecho') return true;
          if ((nombre.includes('1/4') || nombre.includes('cuarto')) && nombre.includes('lena')) return true;
          return this.esMixLena(id, nodo && nodo.nombre);
        },

        cortesDeFresco() {
          const pecho = Number(this.config.factorPechugasPorFresco) || 2;
          const pierna = Number(this.config.factorPiernasPorFresco) || 2;
          return [
            { id: 'pechuga', nombre: 'Pecho de Pollo', factor: pecho },
            { id: 'pierna', nombre: 'Pierna de Pollo', factor: pierna }
          ].map((n) => {
            const hijo = this.filaReal(n.id);
            return {
              id: n.id,
              nombre: n.nombre,
              factor: n.factor,
              transforma: true,
              tieneCocido: false,
              venta: 0,
              uso: 0,
              crudo: hijo ? Math.max(0, this.calcSaldoTipo(hijo, 'crudo')) : 0,
              cocido: 0
            };
          });
        },

        platosIngresoDe(row) {
          if (row && row.id === 'pollo_fresco') return this.cortesDeFresco();
          return this.detallePlatosDe(row);
        },

        detallePlatosDe(row) {
          if (!row) return [];
          return this.platosOcultosDe(row.id).filter((n) => !this.esPlatoRepetidoDeLena(n)).map((n) => {
            const hijo = this.filaReal(n.id);
            const venta = hijo ? this.tiposDe(hijo).reduce((a, t) => a + Math.max(0, this.valorTipo(hijo, 'venta', t)), 0) : 0;
            const transforma = this.platoConTransformacion(row.id, n.id);
            const soloCocido = !!hijo?.soloCocido;
            const tieneCocido = soloCocido || !!(transforma && hijo && hijo.tieneCocido);
            return {
              id: n.id,
              nombre: n.nombre,
              transforma: transforma,
              tieneCocido: tieneCocido,
              soloCocido,
              venta: venta,
              uso: venta * this.factorUsoPlato(row.id, n.id),
              crudo: this.stockPlatoTransformar(n.id, 'crudo'),
              cocido: tieneCocido ? this.stockPlatoTransformar(n.id, 'cocido') : 0
            };
          }).sort((a, b) => (b.crudo + b.cocido + b.venta) - (a.crudo + a.cocido + a.venta) || String(a.nombre).localeCompare(String(b.nombre), 'es'));
        },

        platosIngresoOctavo(row) {
          const todos = this.platosDelOctavo();
          const lista = this.esFilaOctavo(row) ? todos : todos.filter((p) => p.id === row.id);
          return lista.map((p) => {
            const fila = this.filaReal(p.id);
            const cocido = this.tiposDe(fila).includes('cocido');
            return {
              id: p.id,
              nombre: (fila && fila.nombre) || p.nombre,
              cocido,
              soloCocido: !!fila?.soloCocido,
              piernaCrudo: this.stockOctavoPlato(p.id, 'piernas', 'crudo'),
              piernaCocido: cocido ? this.stockOctavoPlato(p.id, 'piernas', 'cocido') : 0,
              pechoCrudo: this.stockOctavoPlato(p.id, 'pechugas', 'crudo'),
              pechoCocido: cocido ? this.stockOctavoPlato(p.id, 'pechugas', 'cocido') : 0
            };
          });
        },

        moverOctavoIngreso(platoId, corte, tipo, delta) {
          const n = Math.round(Number(delta) || 0);
          if (!n) return;
          const actual = platoId ? this.stockOctavoPlato(platoId, corte, tipo) : this.octavosStockCorte(corte);
          const ok = platoId
            ? this.fijarOctavoPlato(platoId, corte, tipo, actual + n)
            : this.fijarOctavosStock(corte, actual + n);
          if (ok === false) return;
          const row = this.ingresoLupa && this.filaReal(this.ingresoLupa.id);
          if (row) this.abrirIngresoLupa(row, true);
        },

        abrirIngresoLupa(row, conservarOrden) {
          if (!row) return;
          const esOctavo = this.esFilaOctavo(row) || this.esPlatoOctavo(row);
          const platos = esOctavo ? this.platosIngresoOctavo(row) : this.platosIngresoDe(row);
          const orden = conservarOrden && this.ingresoLupa && this.ingresoLupa.orden;
          const lista = this.aplicarOrdenPlatos(platos, orden);
          this.ingresoLupa = {
            id: row.id,
            nombre: row.nombre,
            esOctavo: esOctavo,
            pierna: esOctavo ? this.octavosStockCorte('piernas') : 0,
            pecho: esOctavo ? this.octavosStockCorte('pechugas') : 0,
            tieneCocido: !!(row.tieneCocido || row.soloCocido),
            saldoAnterior: this.saldoAnteriorColumna(row),
            ingresoDia: this.redondear3(this.tiposDe(row).reduce((a, t) => a + this.valorTipo(row, 'ingreso', t), 0)),
            transformadoSalida: this.totalTransformacionFila(row),
            trasladosSectores: this.esFilaOctavo(row) ? this.resumenSectoresOctavoPeriodo().salida : 0,
            ingresoTotal: this.ingresoTotalColumna(row),
            tieneGrupo: this.tieneGrupo(row),
            ingresoTotalGrupo: this.ingresoTotalGrupo(row),
            frescos: this.frescosHoy(),
            factorPechuga: Number(this.config.factorPechugasPorFresco) || 2,
            factorPierna: Number(this.config.factorPiernasPorFresco) || 2,
            crudo: Math.max(0, this.calcSaldoTipo(row, 'crudo')),
            cocido: (row.tieneCocido || row.soloCocido) ? Math.max(0, this.calcSaldoTipo(row, 'cocido')) : 0,
            platos: lista,
            orden: lista.map((p) => p.id),
            reordenando: false
          };
        },

        aplicarOrdenPlatos(platos, orden) {
          if (!orden || !orden.length) return platos;
          const porId = {};
          platos.forEach((p) => { porId[p.id] = p; });
          const lista = orden.map((id) => porId[id]).filter(Boolean);
          platos.forEach((p) => { if (orden.indexOf(p.id) === -1) lista.push(p); });
          return lista;
        },

        soltarOrdenIngreso() {
          if (!this.ingresoLupa) return;
          const row = this.filaReal(this.ingresoLupa.id);
          if (!row) return;
          if (this.ingresoLupa.esOctavo) {
            this.ingresoLupa = Object.assign({}, this.ingresoLupa, {
              platos: this.platosIngresoOctavo(row),
              pierna: this.octavosStockCorte('piernas'),
              pecho: this.octavosStockCorte('pechugas')
            });
            return;
          }
          const platos = this.platosIngresoDe(row);
          const antes = (this.ingresoLupa.orden || []).join('|');
          const ahora = platos.map((p) => p.id).join('|');
          const cambio = antes !== ahora;
          this.ingresoLupa = Object.assign({}, this.ingresoLupa, {
            platos: platos,
            orden: platos.map((p) => p.id),
            reordenando: cambio
          });
          if (!cambio) return;
          setTimeout(() => {
            if (this.ingresoLupa) this.ingresoLupa = Object.assign({}, this.ingresoLupa, { reordenando: false });
          }, 280);
        },

        soltarOrdenSaldo() {
          if (!this.saldoRealInfo || !this.saldoRealInfo.platosConSaldo) return;
          const actual = this.saldoRealInfo.platosConSaldo;
          const platos = actual.slice().sort((a, b) => (b.crudo + b.cocido) - (a.crudo + a.cocido) || String(a.nombre).localeCompare(String(b.nombre), 'es'));
          const cambio = platos.some((p, i) => !actual[i] || p.id !== actual[i].id);
          if (!cambio) return;
          this.saldoRealInfo = Object.assign({}, this.saldoRealInfo, { platosConSaldo: platos, reordenando: true });
          setTimeout(() => {
            if (this.saldoRealInfo) this.saldoRealInfo = Object.assign({}, this.saldoRealInfo, { reordenando: false });
          }, 280);
        },


        puedeSumarPlato(padreId, plato, tipo) {
          if (!plato || !plato.transforma) return false;
          if (tipo === 'cocido') return plato.tieneCocido && plato.crudo > 0;
          return this.quedanDe(padreId) > 0;
        },

        corteDeFamilia(padreId) {
          if (padreId === 'pierna' || padreId === 'pierna_pato') return 'piernas';
          if (padreId === 'filete') return 'filete';
          return 'pechugas';
        },

        async moverSaldoTransformacion(padre, plato, dir) {
          const clavePadre = this.claveDeFila[padre.id];
          const clavePlato = this.claveDeFila[plato.id];
          if (!clavePadre || !clavePlato) return false;
          try {
            if (dir > 0) {
              await this.pasos([
                { rubro: clavePadre, tipo: 'crudo', cantidad: -1, motivo: 'Pasa a ' + plato.nombre, clase: 'ingreso', nombre: padre.nombre },
                { rubro: clavePlato, tipo: 'crudo', cantidad: 1, motivo: 'Sale de ' + padre.nombre, clase: 'ingreso', nombre: plato.nombre }
              ]);
            } else {
              await this.pasos([
                { rubro: clavePlato, tipo: 'crudo', cantidad: -1, motivo: 'Devuelve a ' + padre.nombre, clase: 'ingreso', nombre: plato.nombre },
                { rubro: clavePadre, tipo: 'crudo', cantidad: 1, motivo: 'Sale de ' + plato.nombre, clase: 'ingreso', nombre: padre.nombre }
              ]);
            }
            await this.cargarKardex();
            this.marcarAportePintado();
            this.marcarPadresPintados();
            return true;
          } catch (e) {
            this.toastMessage = e.message || 'No se movió la pieza';
            return false;
          }
        },


        // + / − de un plato: pasa piezas del padre al crudo del plato (o las devuelve).
        async moverIngresoPlato(padreId, platoId, tipo, delta) {
          const n = Math.round(Number(delta) || 0);
          if (!n) return false;
          if (padreId === 'pollo_fresco') return this.setPollosFrescosConvertir(this.frescosHoy() + n);
          if (tipo === 'cocido') return this.pasarCrudoACocido(platoId, n);
          const rowId = this.filaIdDePlatoTransformar(platoId) || platoId;
          const row = this.filaReal(rowId);
          if (!row) return this.avisoTransformar('Aviso ámbar: ' + platoId + ' no tiene fila en Inventario Tabla.');
          if (!this.filaReal(padreId)) return this.avisoTransformar('Aviso ámbar: ' + padreId + ' no tiene fila en Inventario Tabla.');
          // 1 pecho = 4 sándwiches. 21 sándwiches restarían 5.25 y el pecho dejaría de ser piezas enteras.
          if (row.id === 'sandwich' && n % this.factorSandwichPorPecho() !== 0) {
            return this.avisoTransformar('Aviso ámbar: el sándwich solo sale de pechos enteros. 1 pecho = ' + this.factorSandwichPorPecho() + ' sándwiches, así que la cantidad tiene que ser de ' + this.factorSandwichPorPecho() + ' en ' + this.factorSandwichPorPecho() + '.');
          }
          const come = this.factorUsoPlato(padreId, platoId);
          const ok = this.transferir({
            origenId: padreId,
            salen: n * come,
            destinos: [{ id: rowId, entran: n, tipo: 'crudo' }],
            motivo: this.motivoHacia(rowId),
            historial: this.nombreFila(padreId) + ' → ' + row.nombre
          });
          const padre = this.filaReal(padreId);
          if (ok && this.ingresoLupa && this.ingresoLupa.id === padreId && padre) this.abrirIngresoLupa(padre, true);
          return ok;
        },

        restaIngresoTotalFila(row) {
          if (!row) return 0;
          const sectores = this.esFilaOctavo(row) ? this.resumenSectoresOctavoPeriodo() : null;
          const corNeg = this.tiposDe(row).reduce((a, t) => a + Math.abs(Math.min(0, this.valorTipo(row, 'correccion', t) - (t === 'crudo' ? sectores?.ajuste || 0 : 0))), 0);
          const vtas = this.tiposDe(row).reduce((a, t) => a + Math.max(0, this.ventaNetaTipo(row, t) - (t === 'crudo' ? sectores?.egreso || 0 : 0)), 0);
          return corNeg + vtas;
        },

        async irAFilaProducto(prodId, familiaId) {
          if (!prodId && !familiaId) return;
          this.showTransformacionModal = false;
          this.showSaldoRealModal = false;
          const carga = this.irA('tabla');
          this.setFiltroCategoria('todos');
          if (this.vistaDesfasada()) await carga;
          if (this.activeTab !== 'tabla' || this.vistaDesfasada()) return;

          const bloqueDe = (id) => {
            if (!id) return null;
            this.filaReveladaTabla = id;
            return this.bloquesHoja().find((bloque) => bloque.filas.some((item) => item.row.id === id));
          };
          const propio = bloqueDe(prodId);
          const id = propio ? prodId : familiaId;
          const bloque = propio || bloqueDe(familiaId);
          if (!bloque) {
            this.filaReveladaTabla = '';
            this.toastMessage = 'Este producto no tiene una fila visible en Inventario Tabla.';
            return;
          }
          if (bloque.group) {
            const grupo = bloque.group;
            if (!grupo.open) this.toggleGroup(grupo);
            const arbol = grupo.id === 'pollo' ? this.arbolPollo : this.arbolesGrupo[grupo.id];
            const abrir = (nodo) => {
              nodo.open = true;
              (nodo.children || []).filter((hijo) => !hijo.plato).forEach(abrir);
            };
            const raices = arbol ? [arbol] : (this.bosquesGrupo[grupo.id] || []);
            raices.forEach(abrir);
            this.tocarHoja();
          }
          this.filaResaltadaId = id;
          this.$nextTick(() => {
            if (this.activeTab !== 'tabla' || this.filaResaltadaId !== id) return;
            const fila = document.getElementById('fila-prod-' + id);
            if (!fila) return;
            this.enfocarDestinoInventario(fila, fila.querySelector('.btn-ir-transformar'));
          });
          clearTimeout(this._resaltadoFilaTimer);
          this._resaltadoFilaTimer = setTimeout(() => { this.filaResaltadaId = ''; }, 4200);
        },

        etiquetaPeriodoSeleccionado() {
          const mapa = {
            hoy: 'Hoy',
            ayer: 'Ayer',
            '7dias': 'Últimos 7 días',
            '30dias': 'Últimos 30 días',
            mes: 'Este mes',
            anio: 'Último año',
            dia: 'Turno Día',
            noche: 'Turno Noche',
            custom: 'Personalizado'
          };
          return mapa[this.periodo] || 'Hoy';
        },

        diasMultiplicadorPeriodo() {
          const r = this.rangoPeriodo();
          if (!r || !r.desde || !r.hasta || String(r.desde).indexOf('T') !== -1) return 1;
          const d1 = new Date(r.desde + 'T00:00:00');
          const d2 = new Date(r.hasta + 'T00:00:00');
          const diff = Math.round((d2 - d1) / (1000 * 60 * 60 * 24)) + 1;
          return Math.max(1, Math.min(365, diff || 1));
        },

        abrirModalProcedimientoSaldoReal(row) {
          if (!row) return;
          this.saldoRealInfo = this.construirProcedimientoSaldoReal(row);
          if (!this.showSaldoRealModal) this.sonarVenta('abrir');
          this.showSaldoRealModal = true;
        },

        // Filas que suma cada columna de la tabla para esta fila (mismas funciones que la tabla):
        // - apertura: Saldo ant. e Ingreso total → la fila + filasTransformacionDe
        // - saldo: Venta, Saldo y Queda → la fila + platosDirectosDe (o solo la fila en Pachamanca independiente)
        // La fila y los platos que cuelgan de ella. Las columnas son de la fila; esto es para ver el grupo.
        miembrosFamilia(row) {
          const lista = [row].concat(this.miembrosGrupo(row));
          return { apertura: lista, saldo: lista };
        },

        // Una línea de desglose: crudo, cocido y total de un miembro para un valor.
        parteFamilia(m, row, leer) {
          const tipos = this.tiposDe(m);
          const crudo = tipos.indexOf('crudo') !== -1 ? this.redondear3(leer(m, 'crudo')) : 0;
          const cocido = tipos.indexOf('cocido') !== -1 ? this.redondear3(leer(m, 'cocido')) : 0;
          return {
            id: m.id,
            nombre: m.id === row.id ? (m.nombre + ' (pieza)') : m.nombre,
            propio: m.id === row.id,
            tieneCocido: tipos.indexOf('cocido') !== -1,
            tieneCrudo: tipos.indexOf('crudo') !== -1,
            crudo,
            cocido,
            total: this.redondear3(crudo + cocido)
          };
        },

        partesFamilia(lista, row, leer, todas) {
          return lista.map((m) => this.parteFamilia(m, row, leer)).filter((p) => todas || p.propio || Math.abs(p.total) > 0.0005);
        },

        sumaPartes(partes) {
          return partes.reduce((a, p) => ({
            crudo: this.redondear3(a.crudo + p.crudo),
            cocido: this.redondear3(a.cocido + p.cocido),
            total: this.redondear3(a.total + p.total)
          }), { crudo: 0, cocido: 0, total: 0 });
        },

        // Pecho y pierna de un saldo de octavos. Lo que no tenía corte cuenta como pecho:
        // en Editar stock ese número ya se eligió como pecho.
        cortesDeSaldoOctavo(cortes, total) {
          if (!cortes) return null;
          const pierna = Number(cortes.pierna) || 0;
          let pecho = Number(cortes.pecho) || 0;
          const dif = this.redondear3((Number(total) || 0) - pierna - pecho);
          if (dif > 0.0005) pecho = this.redondear3(pecho + dif);
          const lista = [
            { id: 'pierna', texto: 'Pierna ' + this.formatNum(pierna), clase: 'bg-emerald-950/70 text-emerald-300' },
            { id: 'pecho', texto: 'Pecho ' + this.formatNum(pecho), clase: 'bg-sky-950/25 text-sky-300' }
          ];
          if (dif < -0.0005) lista.push({ id: 'sin-corte', texto: 'Salió sin corte −' + this.formatNum(-dif), clase: 'bg-[#1c1c2b] text-rose-300' });
          return lista;
        },

        // Ingresos y salidas por transformación del corte. Cocinar cambia el tipo dentro de la misma fila.
        ingresoMarcadoOctavo(fila, corte) {
          const clave = this.claveDeFila[fila.id];
          return this.redondear3((this.movimientosPeriodo || []).reduce((a, m) => {
            if (!m || m.rubro !== clave || m.clase !== 'ingreso' || this.esMotivoApertura(m.motivo) || this.esIngresoDescargaSector(m.motivo)) return a;
            if (m.paseTipo || m.paseId || this.esPaseEntreTipos(m.motivo)) return a;
            if (!this.motivoEsCorte(m.motivo, corte)) return a;
            return a + (Number(m.cantidad) || 0);
          }, 0));
        },

        // Solo para la lupa de Saldo anterior. El libro excluye las notas de reparto
        // de cortes.inicial, pero esas notas sí identifican las unidades de la apertura.
        cortesAperturaOctavoEnModal(fila, total) {
          const inicial = fila.cortesOctavo && fila.cortesOctavo.inicial;
          const desde = this.rangoPeriodo().desde;
          const dia = String(desde).includes('T') ? this.ymdOperativo(desde) : desde;
          const reparto = { pecho: 0, pierna: 0, 'sin separar': 0 };
          const clave = this.claveDeFila[fila.id];
          for (const m of this.movimientosPeriodo || []) {
            if (!m || m.rubro !== clave || m.clase !== 'ingreso' || (m.tipoProducto || 'crudo') !== 'crudo') continue;
            if (!this.esNotaRepartoOctavo(m.motivo) || !m.fecha) continue;
            const fecha = new Date(m.fecha);
            if (Number.isNaN(fecha.getTime()) || this.ymdOperativo(fecha) !== dia) continue;
            const marca = m.motivo.slice('Saldo anterior · '.length);
            reparto[marca] += Number(m.cantidad) || 0;
          }
          const asignado = this.redondear3(reparto.pecho + reparto.pierna);
          if (asignado <= 0 || this.redondear3(asignado + reparto['sin separar']) !== 0) return inicial;
          const pecho = this.redondear3(reparto.pecho + (Number(inicial && inicial.pecho) || 0));
          const pierna = this.redondear3(reparto.pierna + (Number(inicial && inicial.pierna) || 0));
          if (pecho < 0 || pierna < 0 || this.redondear3(pecho + pierna - total) > 0) return inicial;
          return { pecho, pierna };
        },

        // Pierna y pecho de una fila del grupo del octavo para cada cuadro de la tabla.
        cortesDeFilaOctavo(id, row, columna, total) {
          const fila = this.filaReal(id);
          if (!fila) return null;
          const esOctavo = id === row.id;
          const marcas = esOctavo ? row.cortesOctavo : null;
          let inicial;
          if (esOctavo) inicial = marcas && marcas.inicial;
          else {
            inicial = { pierna: 0, pecho: 0 };
            this.tiposDe(fila).forEach((tp) => {
              const c = this.saldoAnteriorCortesEditar(fila, tp);
              inicial.pierna += c.pierna;
              inicial.pecho += c.pecho;
            });
          }
          if (columna === 'saldoAnterior') {
            return this.cortesDeSaldoOctavo(esOctavo ? this.cortesAperturaOctavoEnModal(fila, total) : inicial, total);
          }
          if (columna === 'queda') {
            return esOctavo ? this.cortesDeSaldoOctavo(marcas && marcas.queda, total) : this.cortesDePlatoOctavo(fila, total);
          }
          if (!inicial) return null;
          const clasificado = esOctavo ? this.cortesAperturaOctavoEnModal(fila, this.saldoAnteriorColumna(fila)) : inicial;
          const salidaCortes = esOctavo ? this.resumenSectoresOctavoPeriodo() : null;
          return this.cortesDeSaldoOctavo({
            pierna: (clasificado && clasificado.pierna || 0) + this.ingresoMarcadoOctavo(fila, 'piernas') - (salidaCortes?.pierna || 0),
            pecho: (clasificado && clasificado.pecho || 0) + this.ingresoMarcadoOctavo(fila, 'pechugas') - (salidaCortes?.pecho || 0)
          }, total);
        },

        // Platos de octavo: solo se reparte lo que tiene marca; el resto queda «sin separar».
        cortesDePlatoOctavo(hijo, total) {
          let pierna = 0;
          let pecho = 0;
          this.tiposDe(hijo).forEach((t) => {
            const pechoArrastrado = hijo.repartoPlatoOctavo?.[t]?.pecho > 0;
            if (!(pechoArrastrado || this.netoMarcado(hijo.id, 'piernas', t) > 0 || this.netoMarcado(hijo.id, 'pechugas', t) > 0)) return;
            pierna += this.stockOctavoPlato(hijo.id, 'piernas', t);
            pecho += this.stockOctavoPlato(hijo.id, 'pechugas', t);
          });
          return this.cortesDeSaldoOctavo({ pierna, pecho }, total);
        },

        construirProcedimientoSaldoReal(row) {
          const filaOctavo = this.esFilaOctavo(row);
          const marcasOctavo = filaOctavo ? row.cortesOctavo : null;
          const sectores = filaOctavo ? this.resumenSectoresOctavoPeriodo() : null;
          const salidaSectores = sectores?.salida || 0;
          const ventaSectores = sectores?.egreso || 0;
          const ajusteSectores = sectores?.ajuste || 0;
          const r = this.rangoPeriodo();
          const dias = this.diasMultiplicadorPeriodo();
          const etqPeriodo = this.etiquetaPeriodoSeleccionado();
          const rangoFechas = (r && r.desde && r.hasta) ? (r.desde === r.hasta ? r.desde : (r.desde + ' → ' + r.hasta + ' (' + dias + ' días)')) : 'Hoy';
          const unidad = row.unidad || 'unid';
          const independiente = this.filaPachamancaIndependiente(row);
          const iguales = (a, b) => Math.abs((Number(a) || 0) - (Number(b) || 0)) < 0.0005;
          const n = (v) => this.formatNum(v);
          const signo = (v) => (v >= 0 ? '+' : '−') + n(Math.abs(v));
          const partes = (leer) => this.partesFamilia([row], row, leer, true);

          const pAnt = partes((m, t) => this.saldoAnteriorColumnaTipo(m, t));
          const sAnt = this.sumaPartes(pAnt);
          const colAnt = this.saldoAnteriorColumna(row);
          const ayer = this.redondear3(this.tiposDe(row).reduce((a, t) => a + this.valorTipo(row, 'cierreAnterior', t), 0));
          const ajusteApertura = this.ajusteAperturaFila(row);
          const pIng = partes((m, t) => this.valorTipo(m, 'ingreso', t));
          const sIng = this.sumaPartes(pIng);
          const colIT = this.ingresoTotalColumna(row);
          const pTra = partes((m, t) => this.valorTipo(m, 'transformacion', t));
          const sTra = this.sumaPartes(pTra);
          const sumaIT = this.redondear3(sAnt.total + sIng.total - sTra.total - salidaSectores);
          const pVta = partes((m, t) => this.ventaColumnaTipo(m, t) - (t === 'crudo' ? ventaSectores : 0));
          const sVta = this.sumaPartes(pVta);
          const colVta = this.ventaColumna(row);
          const pCor = partes((m, t) => this.valorTipo(m, 'correccion', t) - (t === 'crudo' ? ajusteSectores : 0));
          const sCor = this.sumaPartes(pCor);
          const cubierta = independiente ? this.redondear3(this.tiposDe(row).reduce((a, t) => a + this.valorTipo(row, 'cubierta', t), 0)) : 0;
          const colQueda = this.saldoRealColumna(row);
          const calculado = this.redondear3(sumaIT - sVta.total + sCor.total + cubierta);
          const faltante = colQueda > calculado + 0.0005 ? this.redondear3(colQueda - calculado) : 0;
          const familia = this.quedaGrupo(row);
          const hayPlatos = this.tieneGrupo(row);
          const etiquetaColumna = (nombre) => (hayPlatos ? 'Solo esta fila, ' : 'Columna ') + nombre;
          const contados = this.tiposDe(row).filter((t) => this.conteoTipo(row, t) !== null);
          const cortesQueda = this.cortesDeSaldoOctavo(marcasOctavo && marcasOctavo.queda, colQueda);
          const esOctavo = filaOctavo || this.esPlatoOctavo(row);
          const resumenOctavo = esOctavo ? this.resumenOctavoVentaManual() : null;
          // Los sueltos salen del libro, igual que Saldo anterior y Queda de este modal.
          const octavosDe = (sueltosHoja, enPlatos, marca) => {
            const sueltos = marcasOctavo ? marcasOctavo.queda[marca] : sueltosHoja;
            return { sueltos, total: this.redondear3(sueltos + enPlatos) };
          };
          const octavos = resumenOctavo ? {
            pierna: octavosDe(resumenOctavo.octavosLibresPierna, resumenOctavo.platosPierna, 'pierna'),
            pecho: octavosDe(resumenOctavo.octavosLibresPecho, resumenOctavo.platosPecho, 'pecho')
          } : null;

          const pasos = [
            {
              clave: 'apertura', tipo: 'apertura', icono: '1',
              titulo: 'Saldo anterior',
              etiquetaAccion: 'QUEDÓ EL DÍA ANTERIOR',
              explicacion: iguales(ajusteApertura, 0)
                ? ('Lo que quedó en ' + row.nombre + ' al cerrar el día anterior.')
                : ('El día anterior quedó ' + n(ayer) + '. Ajuste de apertura: ' + signo(ajusteApertura) + '.'),
              valor: sAnt.total, valorFormateado: n(sAnt.total),
              crudo: sAnt.crudo, cocido: sAnt.cocido,
              partes: pAnt,
              cortes: this.cortesDeSaldoOctavo(marcasOctavo && marcasOctavo.inicial, sAnt.total),
              columna: { etiqueta: etiquetaColumna('Saldo anterior'), valor: colAnt, ok: iguales(sAnt.total, colAnt) },
              abierto: true
            },
            {
              clave: 'ingreso', tipo: 'suma', icono: '+',
              titulo: 'Ingreso del período',
              etiquetaAccion: sIng.total ? 'SUMA' : 'SIN INGRESO',
              explicacion: sIng.total ? 'Compras, despiece y pases que entraron.' : 'No hubo entradas en este período.',
              valor: sIng.total, valorFormateado: '+' + n(sIng.total),
              crudo: sIng.crudo, cocido: sIng.cocido,
              partes: pIng, columna: null, abierto: false
            },
            {
              clave: 'transformacion', tipo: sTra.total < 0 ? 'suma' : 'resta', icono: sTra.total < 0 ? '+' : '−',
              titulo: 'Transformación',
              etiquetaAccion: sTra.total > 0 ? 'RESTA' : (sTra.total < 0 ? 'DEVOLUCIÓN' : 'SIN TRANSFORMACIÓN'),
              explicacion: sTra.total > 0 ? 'Stock convertido a otros productos o platos.'
                : (sTra.total < 0 ? 'Stock devuelto desde otros productos o platos.' : 'No hubo salidas por transformación.'),
              valor: sTra.total, valorFormateado: (sTra.total < 0 ? '+' : '−') + n(Math.abs(sTra.total)),
              crudo: sTra.crudo, cocido: sTra.cocido,
              partes: pTra, columna: null, abierto: false
            },
            {
              clave: 'it', tipo: 'subtotal', icono: '=',
              titulo: 'Ingreso total',
              etiquetaAccion: 'SALDO ANTERIOR + INGRESO' + (sTra.total > 0 ? ' − TRANSFORMACIÓN' : (sTra.total < 0 ? ' + DEVOLUCIÓN' : ''))
                + (salidaSectores > 0 ? ' − SECTORES' : (salidaSectores < 0 ? ' + DEVOLUCIONES DE SECTORES' : '')),
              explicacion: 'Lo que quedó disponible en esta fila después de las transformaciones y los traslados a sectores.',
              valor: sumaIT, valorFormateado: n(sumaIT),
              crudo: this.redondear3(sAnt.crudo + sIng.crudo - sTra.crudo - salidaSectores),
              cocido: this.redondear3(sAnt.cocido + sIng.cocido - sTra.cocido),
              partes: [], columna: { etiqueta: etiquetaColumna('Ingreso total'), valor: colIT, ok: iguales(sumaIT, colIT) }, abierto: false
            },
            {
              clave: 'venta', tipo: 'resta', icono: '−',
              titulo: 'Ventas (comandas y manual)',
              etiquetaAccion: sVta.total ? 'RESTA' : (ventaSectores ? 'SIN VENTAS ADICIONALES' : 'SIN VENTAS'),
              explicacion: ventaSectores ? 'Los egresos a sectores ya están incluidos en el cálculo de Ingreso total.'
                : (colVta ? 'Lo que las ventas restaron de esta fila.' : 'No hubo ventas que restaran esta fila.'),
              valor: sVta.total, valorFormateado: '−' + n(sVta.total),
              crudo: sVta.crudo, cocido: sVta.cocido,
              partes: pVta, columna: { etiqueta: etiquetaColumna('Venta') + (ventaSectores ? ' (incluye sectores)' : ''), valor: colVta, ok: iguales(sVta.total + ventaSectores, colVta) }, abierto: false
            },
            {
              clave: 'correccion', tipo: sCor.total < 0 ? 'resta' : 'suma', icono: '±',
              titulo: 'Ajustes de stock',
              etiquetaAccion: iguales(sCor.total, 0) ? 'SIN AJUSTES' : (sCor.total > 0 ? 'SUMA' : 'RESTA'),
              explicacion: ajusteSectores ? 'Los ajustes de sectores ya están incluidos en el cálculo de Ingreso total.' : iguales(sCor.total, 0)
                ? 'Nadie editó el stock en este período.'
                : ('Lápiz, corrección y conteo de cámara' + (contados.length ? ' (se contó en este período)' : '') + ': ' + signo(sCor.total) + '.'),
              valor: sCor.total, valorFormateado: signo(sCor.total),
              crudo: sCor.crudo, cocido: sCor.cocido,
              partes: pCor, columna: null, abierto: false
            }
          ];
          if (faltante) {
            pasos.push({
              clave: 'ajuste', tipo: 'suma', icono: '!',
              titulo: 'Faltó stock',
              etiquetaAccion: 'NO BAJA DE 0',
              explicacion: 'Se restó más de lo que había. Queda no baja de 0 y mañana abre en 0.',
              valor: faltante, valorFormateado: '+' + n(faltante),
              crudo: 0, cocido: 0, partes: [], columna: null, abierto: false
            });
          }
          pasos.push({
            clave: 'queda', tipo: 'cierre', icono: '★',
            titulo: 'Queda',
            etiquetaAccion: 'RESULTADO EN ' + etqPeriodo.toUpperCase(),
            explicacion: 'Mañana este número es el Saldo anterior.',
            valor: colQueda, valorFormateado: n(colQueda),
            crudo: this.redondear3(this.saldoRealColumnaTipo(row, 'crudo')), cocido: this.redondear3(this.saldoRealColumnaTipo(row, 'cocido')),
            partes: partes((m, t) => this.calcSaldoRealTipo(m, t)),
            cortes: cortesQueda,
            columna: { etiqueta: etiquetaColumna('Queda'), valor: colQueda, ok: iguales(this.redondear3(calculado + faltante), colQueda) },
            abierto: false
          });
          pasos.forEach((p, i) => { p.indice = i; });

          return {
            id: row.id,
            nombre: row.nombre,
            esOctavo,
            octavos,
            unidad,
            tieneCocido: !!(row.tieneCocido || row.soloCocido),
            etiquetaPeriodo: etqPeriodo,
            rangoFechas,
            hayPlatos,
            miembros: 1 + this.miembrosGrupo(row).length,
            saldoAnterior: sAnt.total,
            ingreso: sIng.total,
            salidaSectores,
            correccion: sCor.total,
            ingresoTotal: sumaIT,
            ventas: sVta.total,
            ventasRegistradas: colVta,
            transformacion: sTra.total,
            ajuste: this.redondear3(cubierta + faltante),
            saldoTeorico: calculado,
            quedaSaldoReal: colQueda,
            cuadra: pasos.every((p) => !p.columna || p.columna.ok),
            sueltas: colQueda,
            cortesSueltas: cortesQueda,
            enPlatos: this.redondear3(familia - colQueda),
            familia,
            faltantes: this.faltantesStock(row),
            platosConSaldo: this.miembrosGrupo(row).map((hijo) => {
              const crudo = this.calcSaldoRealTipo(hijo, 'crudo');
              const tieneCocido = hijo.tieneCocido || hijo.soloCocido;
              const cocido = tieneCocido ? this.calcSaldoRealTipo(hijo, 'cocido') : 0;
              return {
                id: hijo.id,
                nombre: hijo.nombre,
                tieneCocido: !!tieneCocido,
                crudo: crudo,
                cocido: cocido,
                cortes: filaOctavo ? this.cortesDePlatoOctavo(hijo, this.redondear3(crudo + cocido)) : null,
                ventaCrudo: this.ventaNetaTipo(hijo, 'crudo'),
                ventaCocido: tieneCocido ? this.ventaNetaTipo(hijo, 'cocido') : 0
              };
            }).filter((p) => p.crudo || p.cocido || p.ventaCrudo || p.ventaCocido),
            estadoTexto: this.estadoFila(row),
            puntoEstado: this.clasePuntoEstado(row),
            pasos
          };
        },

        alternarPasoSaldo(paso) {
          if (!paso || !paso.partes || !paso.partes.length) return;
          paso.abierto = !paso.abierto;
          this.sonarVenta('filtro');
        },

        totalTransformacionFila(row) {
          if (!row) return 0;
          return (Number(this.valorTipo(row, 'transformacion', 'crudo')) || 0) +
                 (Number(this.valorTipo(row, 'transformacion', 'cocido')) || 0);
        },

        anclaTransformacion(row) {
          const id = row && row.id;
          const pollo = {
            pollo_fresco: 1, pechuga: 1, pierna: 1, filete: 1,
            pollo_pachamanca: 1, pecho_pachamanca: 1, pierna_lena: 1, pollada: 1,
            pollo_lena: 1, sandwich: 1, octavo_pollo: 1, menu: 1,
            arroz_con_pollo: 1, pollo_olla: 1, caldo_pollo: 1,
            chi_pollo_bbq: 1, chi_pollo_acevichada: 1, chicharron_pollo: 1,
            salt_pollo: 1, chaufa_pollo: 1, milanesa: 1
          };
          if (id === 'pollo_baby') return 'trans-pollo-baby';
          if (pollo[id]) return 'trans-pollo';
          if (id === 'panceta' || id === 'tira_panceta' || id === 'trozo_panceta' || id === 'chancho_lena' || id === 'chancho_lena_bbq') return 'trans-panceta';
          if (id === 'carne_pachamanca' || id === 'cerdo_pachamanca' || id === 'carnero_pachamanca') return 'trans-pachamanca';
          if (id === 'carnero' || id === 'seco_carnero') return 'trans-carnero';
          if (id === 'chicharron_chancho') return 'trans-chicharron';
          if (id === 'cuy') return 'trans-cuy';
          if (id === 'arroz' || id === 'arroz_blanco' || id === 'arroz_verde' || id === 'arroz_beata') return 'trans-arroz';
          if (id === 'pieza_pescado') return 'trans-pescado';
          if (id === 'pieza_pota') return 'trans-pota';
          return '';
        },

        enfocarDestinoInventario(elemento, control = elemento) {
          control?.focus({ preventScroll: true });
          const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
          elemento.scrollIntoView({ behavior, block: 'center', inline: 'nearest' });
        },

        async irATransformar(row, desdeFila = false) {
          if (!row) return;
          const ancla = this.anclaTransformacion(row);
          if (!ancla && !desdeFila) {
            this.abrirModalTransformacion(row);
            return;
          }
          this.showTransformacionModal = false;
          this.familiaTransformar = 'todos';
          const carga = this.irA('transformar');
          if (this.vistaDesfasada()) await carga;
          this.$nextTick(() => {
            if (this.activeTab !== 'transformar' || this.vistaDesfasada()) return;
            const selector = '[data-producto-transformar="' + CSS.escape(row.id) + '"]';
            const cuadros = Array.from(document.querySelectorAll(selector)).filter((cuadro) => cuadro.getClientRects().length);
            const familiar = ancla ? document.getElementById(ancla) : null;
            const preferido = this.filaPachamanca(row) ? document.getElementById('trans-pachamanca') : familiar;
            const cuadro = cuadros.find((elemento) => preferido?.contains(elemento)) || cuadros[0];
            const destino = cuadro || (familiar?.getClientRects().length ? familiar : null);
            if (destino) this.enfocarDestinoInventario(destino, cuadro);
            else this.abrirModalTransformacion(row);
          });
        },

        abrirModalTransformacion(row) {
          if (!row) return;
          this.transformacionInfo = this.construirDetalleTransformacion(row);
          this.showTransformacionModal = true;
        },

        construirDetalleTransformacion(row) {
          const id = row.id;
          const saldoAnterior = this.tiposDe(row).reduce((a, t) => a + Math.max(0, this.valorTipo(row, 'saldoAnterior', t)), 0);
          const ingreso = this.tiposDe(row).reduce((a, t) => a + this.valorTipo(row, 'ingreso', t), 0);
          const correccion = this.tiposDe(row).reduce((a, t) => a + this.valorTipo(row, 'correccion', t), 0);
          const ingresoTotal = this.calcIngresoTotal(row);
          const transformado = this.totalTransformacionFila(row);
          const ventas = this.tiposDe(row).reduce((a, t) => a + this.valorTipo(row, 'venta', t), 0);
          const queda = this.calcSaldo(row);

          const basePct = Math.max(1, ingresoTotal);
          const pctTransformado = Math.min(100, Math.round((Math.max(0, transformado) / basePct) * 100));
          const pctQueda = Math.max(0, Math.min(100 - pctTransformado, Math.round((Math.max(0, queda) / basePct) * 100)));

          const info = {
            origen: {
              id: row.id,
              nombre: row.nombre,
              unidad: row.unidad || 'unid',
              saldoAnterior,
              ingreso,
              correccion,
              ingresoTotal,
              transformado,
              ventas,
              queda,
              quedaCrudo: this.calcSaldoRealTipo(row, 'crudo'),
              quedaCocido: this.calcSaldoRealTipo(row, 'cocido'),
              pctTransformado,
              pctQueda
            },
            subtitulo: 'Disposición vertical simétrica: arriba el producto origen y debajo los cortes/platos resultantes con botón Ir.',
            resumenConversion: 'Se transforma verticalmente en:',
            origenPadreId: '',
            origenPadreNombre: '',
            destinos: [],
            mensajeSinDestino: ''
          };

          const cantidadGuardadaEn = (rowId) => {
            const hijo = this.filaReal(rowId);
            if (!hijo) return 0;
            const ingreso = this.tiposDe(hijo).reduce((a, t) => a + Math.max(0, this.valorTipo(hijo, 'ingreso', t)), 0);
            if (ingreso > 0) return ingreso;
            return this.tiposDe(hijo).reduce((a, t) => a + Math.max(0, this.calcSaldoTipo(hijo, t)), 0);
          };
          const cantidadTransformadaEn = (rowId, delMapa) => {
            const mapa = Number(delMapa) || 0;
            return mapa > 0 ? mapa : cantidadGuardadaEn(rowId);
          };

          const makeDest = (destRowId, factorTexto, usadoDelOrigen, generado, color, tieneSub = false, detalleQueda = '') => {
            const rDest = this.getRow(destRowId);
            const fila = this.filaReal(destRowId) || rDest;
            const tieneCocido = !!(fila && fila.tieneCocido);
            const transHijo = this.totalTransformacionFila(fila);
            const ventasHijo = this.tiposDe(fila).reduce((a, t) => a + this.valorTipo(fila, 'venta', t), 0);
            const pasaronCocido = tieneCocido ? Math.max(0, this.valorTipo(fila, 'ingreso', 'cocido')) : 0;
            return {
              id: destRowId,
              nombre: (fila && fila.nombre) || destRowId,
              unidad: (fila && fila.unidad) || 'pza',
              factorTexto,
              usadoDelOrigen,
              generado,
              transformadoHijo: transHijo,
              ventasHijo,
              queda: this.calcSaldoReal(fila),
              tieneCocido,
              quedaCrudo: this.calcSaldoRealTipo(fila, 'crudo'),
              quedaCocido: this.calcSaldoRealTipo(fila, 'cocido'),
              pasaronCocido,
              color: color || 'gold',
              tieneSubTransformacion: tieneSub,
              detalleQueda
            };
          };

          if (id === 'pollo_fresco') {
            const fPech = Number(this.config.factorPechugasPorFresco) || 2;
            const fPier = Number(this.config.factorPiernasPorFresco) || 2;
            const frescos = this.frescosHoy() || transformado;
            info.resumenConversion = frescos + ' Pollo(s) Fresco(s) → ' + (frescos * fPech) + ' Pecho + ' + (frescos * fPier) + ' Piernas';
            info.destinos = [
              makeDest('pechuga', '1 Pollo → ' + fPech + ' Pecho', frescos, frescos * fPech, 'sky', true, 'De ' + (frescos * fPech) + ' pechos, salieron ' + this.pechugasUsadas() + ' a filetes y platos'),
              makeDest('pierna', '1 Pollo → ' + fPier + ' Piernas', frescos, frescos * fPier, 'emerald', true, 'De ' + (frescos * fPier) + ' piernas, salieron ' + this.piernasUsadas() + ' a platos')
            ];
          } else if (id === 'pechuga') {
            info.origenPadreId = 'pollo_fresco';
            info.origenPadreNombre = 'Pollo fresco';
            const fFil = Number(this.config.factorFiletesPorPechuga) || 2;
            const pechAFi = this.pechugasAFileteHoy();
            info.resumenConversion = transformado + ' Pecho(s) repartidos hacia Filete y Platos de Pechuga';
            info.destinos.push(
              makeDest('filete', '1 Pecho → ' + fFil + ' Filetes', pechAFi, pechAFi * fFil, 'gold', true, pechAFi + ' pechos produjeron ' + (pechAFi * fFil) + ' filetes')
            );
            this.aderezosDeCorte('pechugas').forEach((ad) => {
              const usadas = cantidadTransformadaEn(ad.id, this.transformadoHoy('pechuga', this.motivoHacia(ad.id)));
              info.destinos.push(
                makeDest(ad.id, '1 Pechuga → 1 pza', usadas, usadas, 'sky', false, 'Recibió ' + usadas + ' pechuga(s)')
              );
            });
            const octPech = this.octavosDe('pechugas');
            if (octPech > 0) info.destinos.push(makeDest('octavo_pollo', '1 Pecho → 2 Octavos', octPech / 2, octPech, 'gold', true, octPech + ' octavos salieron de pecho'));
          } else if (id === 'pierna') {
            info.origenPadreId = 'pollo_fresco';
            info.origenPadreNombre = 'Pollo fresco';
            info.resumenConversion = transformado + ' Pierna(s) repartidas hacia Platos de Pierna';
            if (this.hasFactorPiernaFilete()) {
              const fFilP = Number(this.config.factorFiletesPorPierna) || 1;
              const pierAFi = this.piernasAFileteHoy();
              info.destinos.push(
                makeDest('filete', '1 Pierna → ' + fFilP + ' Filete', pierAFi, pierAFi * fFilP, 'gold', true)
              );
            }
            this.aderezosDeCorte('piernas').forEach((ad) => {
              const usadas = cantidadTransformadaEn(ad.id, this.piezasPiernaPlato(ad.id));
              info.destinos.push(
                makeDest(ad.id, '1 Pierna → 1 pza', usadas, usadas, 'emerald', false, 'Recibió ' + usadas + ' pierna(s)')
              );
            });
            const octPier = this.octavosDe('piernas');
            if (octPier > 0) info.destinos.push(makeDest('octavo_pollo', '1 Pierna → 2 Octavos', octPier / 2, octPier, 'gold', true, octPier + ' octavos salieron de pierna'));
          } else if (id === 'filete') {
            info.origenPadreId = 'pechuga';
            info.origenPadreNombre = 'Pecho de Pollo';
            info.resumenConversion = 'Reparto de Filete Pollo Crudo hacia Platos de Filete';
            this.platosDelFilete().forEach((plato) => {
              const rowId = this.filaIdDePlatoTransformar(plato.id);
              if (!rowId) return;
              const delMapa = this.transformadoHoy('filete', this.motivoHacia(rowId));
              const cant = cantidadTransformadaEn(rowId, delMapa);
              if (!(cant > 0)) return;
              const factor = Number(plato.cantidad) || 1;
              info.destinos.push(
                makeDest(rowId, 'Come ' + factor + ' filete', cant * factor, cant, 'gold', false)
              );
            });
          } else if (id === 'octavo_pollo') {
            info.resumenConversion = transformado + ' octavo(s) repartidos en Arroz con pollo, Pollo a la olla y Caldo de pollo';
            this.platosDelOctavo().forEach((plato) => {
              const base = this.motivoHacia(plato.id);
              const clave = this.claveDeFila.octavo_pollo;
              const cant = (this.movimientosPeriodo || []).reduce((a, m) => {
                if (!m || m.rubro !== clave || m.clase !== 'ingreso') return a;
                if (String(m.motivo || '').indexOf(base) !== 0) return a;
                return a - (Number(m.cantidad) || 0);
              }, 0);
              const usado = Math.max(0, this.redondear3(cant));
              if (!(usado > 0)) return;
              const fila = this.filaReal(plato.id);
              const soloCocido = !!fila?.soloCocido;
              const detalle = soloCocido ? 'Cocido' : 'Crudo y cocido';
              info.destinos.push({ ...makeDest(plato.id, '1 octavo → 1 pza', usado, usado, 'gold', false, detalle), soloCocido });
            });
          } else if (id === 'panceta') {
            const sal = this.pancetasHoy() || transformado;
            const tiras = sal * 6;
            info.resumenConversion = sal + ' Panceta(s) → ' + tiras + ' Tiras de panceta (1 panceta = 6 tiras)';
            info.destinos = [
              makeDest('tira_panceta', '1 Panceta → 6 Tiras', sal, tiras, 'gold', true, 'De ' + tiras + ' tiras se usaron ' + this.tirasUsadasHoy() + ' para trozos')
            ];
          } else if (id === 'tira_panceta') {
            info.origenPadreId = 'panceta';
            info.origenPadreNombre = 'Panceta';
            const tirasU = this.tirasUsadasHoy() || transformado;
            const trozos = this.piezasVisiblesTransformacion();
            info.resumenConversion = this.textoRelacionTiraPieza(tirasU, trozos);
            info.destinos = [
              makeDest('trozo_panceta', 'Corte variable', tirasU, trozos, 'gold', false, this.textoRelacionTiraPieza(tirasU, trozos))
            ];
          } else if (id === 'pescado_entero') {
            const peces = this.pescadosHoy() || transformado;
            const piezas = this.piezasPescadoHoy();
            info.resumenConversion = peces + ' Pescado(s) usado(s) → ' + piezas + ' Pieza(s) de pescado';
            info.destinos = [
              makeDest('pieza_pescado', 'Variable', peces, piezas, 'sky', false, 'Las ventas descuentan Pieza de pescado')
            ];
          } else if (id === 'pota') {
            const potas = this.potasHoy() || transformado;
            const piezas = this.piezasPotaHoy();
            info.resumenConversion = potas + ' Pota(s) usada(s) → ' + piezas + ' Pieza(s) de pota';
            info.destinos = [
              makeDest('pieza_pota', 'Variable', potas, piezas, 'sky', false, 'Las ventas descuentan Pieza de pota')
            ];
          } else if (id === 'carnero') {
            const aSeco = this.carneroHoy('seco_carnero');
            info.resumenConversion = aSeco + ' Carnero → ' + aSeco + ' Seco de carnero';
            info.destinos = [
              makeDest('seco_carnero', '1 → 1 Seco', aSeco, aSeco, 'gold', false)
            ];
          } else if (id === 'arroz') {
            info.resumenConversion = transformado + ' de Arroz crudo repartido en ollas de arroz cocido';
            this.destinosArroz().forEach((d) => {
              const crudos = this.arrozHacia(d);
              const factor = Number(this.config[d.factorKey]) || 1;
              const generado = this.ingresoTransformaArroz(d);
              info.destinos.push(
                makeDest(d.id, '1 crudo → ' + factor, crudos, generado, 'sky', false)
              );
            });
          } else if (id === 'pato_fresco') {
            const mapaPato = (this.mapasCargados ? this.mapas : this.mapasRespaldo()).find(m => m.id === 'pato-fresco');
            const origPato = this.origenMapa('pato-fresco') || transformado;
            info.resumenConversion = origPato + ' Pato(s) fresco(s) → Pechugas y Piernas de pato';
            if (mapaPato && mapaPato.cortes) {
              mapaPato.cortes.forEach((c, idx) => {
                const cId = this.idDeClave(c.clave);
                const f = Number(c.factor) || 2;
                info.destinos.push(
                  makeDest(cId, '1 Pato → ' + f, origPato, origPato * f, idx === 0 ? 'sky' : 'emerald', false)
                );
              });
            }
          } else {
            const padresMap = {
              pollo_pachamanca: 'pierna',
              pollo_lena: 'pechuga',
              pierna_lena: 'pierna',
              pollada: 'pierna',
              menu: 'pechuga',
              milanesa: 'filete',
              milanesa_junior: 'filete',
              filete_junior: 'filete',
              chi_pollo_bbq: 'filete',
              chi_pollo_acevichada: 'filete',
              chicharron_pollo: 'filete',
              salt_pollo: 'filete',
              chaufa_pollo: 'filete',
              tira_panceta: 'panceta',
              trozo_panceta: 'tira_panceta',
              carnero_pachamanca: 'carnero',
              arroz_blanco: 'arroz',
              arroz_verde: 'arroz',
              arroz_beata: 'arroz',
              arroz_rio_lindo: 'arroz',
              arroz_con_pollo: 'octavo_pollo',
              pollo_olla: 'octavo_pollo',
              caldo_pollo: 'octavo_pollo',
              pechuga_pato: 'pato_fresco',
              pierna_pato: 'pato_fresco'
            };
            if (padresMap[id]) {
              const pRow = this.getRow(padresMap[id]);
              info.origenPadreId = padresMap[id];
              info.origenPadreNombre = pRow ? pRow.nombre : padresMap[id];
              info.mensajeSinDestino = row.nombre + ' recibe su ingreso desde "' + info.origenPadreNombre + '". Pulsa el botón superior "↑ Subir a ' + info.origenPadreNombre + '" para ver el árbol completo de transformación.';
            } else {
              info.mensajeSinDestino = row.nombre + ' es un producto de ingreso directo en la hoja y no requiere transformación intermedia.';
            }
          }

          info.destinos = (info.destinos || []).filter((d) => (Number(d.usadoDelOrigen) || 0) > 0 || (Number(d.generado) || 0) > 0);
          if (!info.destinos.length && !info.mensajeSinDestino) {
            info.mensajeSinDestino = row.nombre + ' todavía no tiene productos transformados.';
          }

          return info;
        },

        formatNum(n) {
          if (n === null || n === undefined || Number.isNaN(Number(n))) return '0';
          return Number(n);
        },


        // ===== Transformar sobre la hoja =====
        // Cada + / − guarda el pase en el momento: el origen resta en Transformación y el destino suma en Ingreso.
        // Los números de los cuadros se leen de esos movimientos guardados, así no se pierden al recargar
        // y la tabla y el mapa cuentan la misma historia.
        redondear3(n) {
          return Math.round((Number(n) || 0) * 1000) / 1000;
        },

        nombreFila(id) {
          const row = this.filaReal(id);
          return (row && row.nombre) || String(id || '');
        },

        motivoHacia(destinoId) {
          const id = this.filaIdDePlatoTransformar(destinoId) || destinoId;
          return 'Pasa a ' + this.nombreFila(id);
        },

        motivoDesde(origenId) {
          return 'Sale de ' + this.nombreFila(origenId);
        },

        etiquetaSalidaTransformar() {
          const periodo = this.periodoTransformar;
          if (periodo === 'custom') {
            const rango = this.rangoPeriodoTransformar();
            return rango.desde === rango.hasta ? rango.desde : rango.desde + ' → ' + rango.hasta;
          }
          const TD = window.TurnosDiaNoche;
          if (TD?.esSegmento(periodo)) return TD.etiqueta(periodo, this.primerCierreHoyAt, this);
          return this.periodosVisibles().find((p) => p.id === periodo)?.label || 'Hoy';
        },

        cantidadSalidaTransformar(cantidad) {
          const signo = cantidad > 0 ? '−' : (cantidad < 0 ? '+' : '');
          return signo + this.formatNum(Math.abs(cantidad));
        },

        destinoSalidaTransformar(id, concepto) {
          const destino = concepto.replace(/^(?:Pasa|Devuelve) a /, '');
          const tipo = /^(crudo|cocido)\b/.exec(destino)?.[1];
          if (tipo) return this.etiquetaTipo(tipo, id);
          if (concepto.startsWith('Cocido desde crudo ')) return this.etiquetaTipo('cocido', id);
          if (destino === 'piezas') {
            if (id === 'pollo_fresco') return [this.nombreFila('pechuga'), this.nombreFila('pierna')].join(' y ');
            if (id === 'pescado_entero') return this.nombreFila('pieza_pescado');
            if (id === 'pota') return this.nombreFila('pieza_pota');
          }
          if (id === 'panceta' && destino === 'tiras') return this.nombreFila('tira_panceta');
          if (id === 'tira_panceta' && destino === 'trozos') return this.nombreFila('trozo_panceta');
          if (destino === 'cortes') {
            const mapa = this.mapasSueltos().find((m) => m.origen?.clave === this.claveDeFila[id]);
            if (mapa) return this.cortesDeOrigen(mapa).filter((c) => Number(c.factor) > 0).map((c) => c.nombre).join(' y ') || destino;
          }
          return destino;
        },

        limitesPeriodoTransformar(rango) {
          const TD = window.TurnosDiaNoche;
          const periodo = this.periodoTransformar;
          const tramo = TD?.esSegmento(periodo) ? (TD.rangoDe(periodo, this) || rango) : rango;
          const desde = this.instanteRango(tramo.desde, false);
          const hasta = this.instanteRango(tramo.hasta, true);
          const segmento = tramo === rango ? null : this.turnosSegmentos?.find((s) => s.id === periodo);
          const exclusiones = (rango.turno === 'noche' ? [] : (tramo.excluir || []))
            .map((r) => [Date.parse(r.desde), Date.parse(r.hasta) - (r.abierto ? 0 : 1)]);
          const fin = segmento && periodo !== 'noche' && !segmento.abierto ? hasta - 1 : hasta;
          return { desde, fin, exclusiones, acotado: tramo !== rango };
        },

        indiceSalidasTransformar(rango) {
          const { desde, fin, exclusiones } = this.limitesPeriodoTransformar(rango);
          const firma = [desde, fin, ...exclusiones].join('|');
          const lista = this.movimientosPeriodo || [];
          const cache = this._indiceSalidasTransformar;
          if (cache && cache.lista === lista && cache.firma === firma && cache.revision === this._revHoja) return cache.indice;

          const indice = new Map();
          const agregar = (row, destino, origen, cantidad, fecha, agrupado = false) => {
            let salida = indice.get(row.id);
            if (!salida) {
              salida = { id: row.id, nombre: row.nombre, unidad: row.unidad || 'unid', total: 0, grupos: new Map() };
              indice.set(row.id, salida);
            }
            const clave = this.norm(destino) + '|' + origen;
            const grupo = salida.grupos.get(clave) || { clave, destino, origen, total: 0, movimientos: [] };
            grupo.total = this.redondear3(grupo.total + cantidad);
            if (!agrupado) grupo.movimientos.push({ cantidad, fecha });
            salida.total = this.redondear3(salida.total + cantidad);
            salida.grupos.set(clave, grupo);
          };
          const sectores = [];
          const filaOctavo = this.filaReal('octavo_pollo');
          for (const m of lista) {
            if (!m || m.paseRevertido || m.reviertePase) continue;
            const cantidad = -Number(m.cantidad);
            const fecha = new Date(m.fecha).getTime();
            if (!cantidad || !Number.isFinite(fecha) || fecha < desde || fecha > fin) continue;
            if (exclusiones.some(([inicio, cierre]) => fecha >= inicio && fecha <= cierre)) continue;
            if (filaOctavo && m.rubro === this.claveDeFila.octavo_pollo) sectores.push(m);
            if (m.clase !== 'ingreso') continue;
            const motivo = String(m.motivo || '');
            if (this.esIngresoDescargaSector(motivo) || !/^(?:(?:Pasa|Devuelve) a |Cocido desde crudo )/.test(motivo)) continue;
            const tipo = m.tipoProducto || 'crudo';
            if ((m.paseId && tipo === m.paseDestino) || (motivo.startsWith('Cocido desde crudo ') && tipo !== 'crudo')) continue;
            const row = this.filaPorClave(m.rubro);
            if (!row || !this.esSalidaIngreso(motivo, row.nombre, m.nombre)) continue;
            if (row.soloCocido && this.semillaCocido[m.rubro]?.soloCocido
              && (m.paseId || this.esPaseEntreTipos(motivo) || motivo.startsWith('Cocido desde crudo '))) continue;
            const [concepto, ...marcas] = motivo.split(' · ');
            const corte = marcas.find((marca) => /^(?:pecho|pierna)$/i.test(marca));
            const origen = [this.etiquetaTipo(tipo, row.id), corte].filter(Boolean).join(' · ');
            agregar(row, this.destinoSalidaTransformar(row.id, concepto), origen, cantidad, fecha);
          }
          if (sectores.length) {
            for (const grupo of this.resumenSectoresOctavoPeriodo(sectores).grupos) {
              if (grupo.salida) agregar(filaOctavo, grupo.nombre, 'Separación · ' + grupo.corte, grupo.salida, grupo.fecha, true);
            }
          }
          for (const [id, info] of this.faltantesTransformacion()) {
            const row = this.filaReal(id);
            if (!row) continue;
            for (const parte of info.partes) agregar(row, parte.nombre, 'Vinculado', parte.unidades, parte.fecha || 0);
          }
          for (const salida of indice.values()) {
            salida.grupos = Array.from(salida.grupos.values());
            for (const grupo of salida.grupos) grupo.movimientos.sort((a, b) => b.fecha - a.fecha);
          }
          this._indiceSalidasTransformar = { lista, firma, revision: this._revHoja, indice };
          return indice;
        },

        resumenSalidaProducto(id) {
          if (!id || this.activeTab !== 'transformar') return null;
          const rango = this.rangoPeriodoTransformar();
          if (this._movimientosRangoKardex !== this.queryRango(rango)) return null;
          const rowId = this.filaIdDePlatoTransformar(id) || id;
          return this.indiceSalidasTransformar(rango).get(rowId) || null;
        },

        get salidaTransformarSeleccionada() {
          if (this.salidaTransformarReporte) return this.salidaTransformarReporte;
          if (this.salidaTransformarEntrada) return this.resumenPiezasTransformadas();
          return this.resumenSalidaProducto(this.salidaTransformarId);
        },

        abrirSalidaTransformar(salida) {
          const dialogo = this.$refs.dialogoSalidaTransformar;
          if (!salida || dialogo.open) return;
          this.salidaTransformarEntrada = !!salida.entrada;
          this.salidaTransformarId = salida.id;
          this.$nextTick(() => { if (!dialogo.open) dialogo.showModal(); });
        },

        // Aviso rojo de Pieza de panceta. Sale al usar tiras, aunque las piezas sigan en 0:
        // esa pareja es una sola transformación y el corte no tiene factor.
        resumenPiezasTransformadas() {
          if (this.activeTab !== 'transformar') return null;
          const rango = this.rangoPeriodoTransformar();
          if (this._movimientosRangoKardex !== this.queryRango(rango)) return null;
          const tiras = this.tirasUsadasHoy();
          const piezas = this.piezasVisiblesTransformacion();
          if (!(tiras > 0) && !(piezas > 0)) return null;
          const row = this.filaReal('trozo_panceta');
          if (!row) return null;
          const relacion = this.textoRelacionTiraPieza(tiras, piezas);
          return {
            id: row.id,
            nombre: row.nombre,
            unidad: 'tiras',
            total: tiras,
            tiras,
            piezas,
            relacion,
            entrada: true,
            grupos: [{
              clave: 'tira-pieza',
              destino: relacion,
              origen: 'Tiras cocidas usadas',
              total: tiras,
              movimientos: []
            }]
          };
        },

        // Lo que salió del origen con ese motivo en el período (neto de devoluciones).
        transformadoHoy(origenId, motivo) {
          const clave = this.claveDeFila[origenId];
          if (!clave) return 0;
          const total = this.indiceMotivosPeriodo().get(clave + '\u0000' + String(motivo || '')) || 0;
          return Math.max(0, this.redondear3(-total));
        },

        // Lo que entró al destino con ese motivo en el período.
        ingresadoHoy(destinoId, motivo) {
          const clave = this.claveDeFila[destinoId];
          if (!clave) return 0;
          const total = this.indiceMotivosPeriodo().get(clave + '\u0000' + String(motivo || '')) || 0;
          return Math.max(0, this.redondear3(total));
        },

        // Suma de ingresos por (rubro, motivo) del período. Se arma una vez por cada lista de movimientos:
        // anotarMovs y cargarKardex crean una lista nueva, así que el índice se rehace solo cuando cambia.
        indiceMotivosPeriodo() {
          const lista = this.movimientosPeriodo || [];
          const cache = this._idxMotivos;
          if (cache && cache.lista === lista && cache.len === lista.length) return cache.map;
          const map = new Map();
          for (let i = 0; i < lista.length; i++) {
            const m = lista[i];
            if (!m || m.clase !== 'ingreso') continue;
            const key = m.rubro + '\u0000' + String(m.motivo || '');
            map.set(key, (map.get(key) || 0) + (Number(m.cantidad) || 0));
          }
          this._idxMotivos = { lista, len: lista.length, map };
          return map;
        },

        // Movimientos del turno del cuadro agrupados por rubro|tipo, ya filtrados por hora.
        // Antes cada caja recorría todos los movimientos y armaba fechas por cada uno, en cada pintado.
        indiceTurnoCuadro() {
          const lista = this.movimientosTurno || [];
          const r = this.rangoTurnoCuadro();
          const firma = r.desde + '|' + r.hasta;
          const cache = this._idxTurno;
          if (cache && cache.lista === lista && cache.len === lista.length && cache.firma === firma) return cache.map;
          const desde = new Date(r.desde).getTime();
          const hasta = new Date(r.hasta).getTime();
          const map = new Map();
          for (let i = 0; i < lista.length; i++) {
            const m = lista[i];
            if (!m || (m.clase !== 'ingreso' && m.clase !== 'regulacion')) continue;
            if (m.fecha) {
              const t = new Date(m.fecha).getTime();
              if (!Number.isNaN(t) && (t < desde || t > hasta)) continue;
            }
            const key = m.rubro + '|' + (m.rubro === 'sandwiches' ? 'cocido' : (m.tipoProducto || 'crudo'));
            let arr = map.get(key);
            if (!arr) { arr = []; map.set(key, arr); }
            arr.push({ motivo: String(m.motivo || ''), cantidad: Number(m.cantidad) || 0 });
          }
          this._idxTurno = { lista, len: lista.length, firma, map };
          return map;
        },

        anotarMovs(movs) {
          const lista = movs || [];
          for (const m of lista) {
            const fila = this.filaPorClave(m.rubro);
            const pendientes = fila?.pendientesSectoresOctavo;
            if (pendientes && m.clase === 'regulacion' && (m.tipoProducto || 'crudo') === 'crudo'
              && String(m.motivo || '').startsWith('Separado · ')) {
              const sector = this.norm(this.sectorDeMotivo(m.motivo));
              const corteSector = / · (pecho|pierna)$/i.exec(m.motivo)?.[1].toLowerCase();
              if (sector && corteSector) {
                const claveSector = sector + '|' + corteSector;
                fila.pendientesSectoresOctavo = { ...pendientes,
                  [claveSector]: this.redondear3((pendientes[claveSector] || 0) - (Number(m.cantidad) || 0)) };
              }
            }
            const quedaOctavo = fila?.cortesOctavo?.queda;
            const corte = quedaOctavo && (this.motivoEsCorte(m.motivo, 'piernas') ? 'pierna'
              : (this.motivoEsCorte(m.motivo, 'pechugas') ? 'pecho' : ''));
            if (corte && (m.tipoProducto || 'crudo') === 'crudo' && !this.esNotaRepartoOctavo(m.motivo)
              && ['ingreso', 'regulacion', 'egreso'].includes(m.clase)) {
              const delta = (m.clase === 'egreso' ? -1 : 1) * (Number(m.cantidad) || 0);
              fila.cortesOctavo = { ...fila.cortesOctavo, queda: { ...quedaOctavo, [corte]: this.redondear3((Number(quedaOctavo[corte]) || 0) + delta) } };
            }
            const tipo = fila?.soloCocido ? 'cocido' : (m.tipoProducto || 'crudo');
            const transformado = fila?.octavoTransformado?.[tipo];
            const corteTransformado = transformado && m.clase === 'ingreso' && /^Sale de Octavo de pollo · (pecho|pierna)$/i.exec(m.motivo || '')?.[1].toLowerCase();
            if (corteTransformado) transformado[corteTransformado] = this.redondear3((transformado[corteTransformado] || 0) + Number(m.cantidad));
            const reparto = fila && fila.repartoPlatoOctavo && fila.repartoPlatoOctavo[tipo];
            if (!reparto) continue;
            const antes = Math.max(0, reparto.saldo);
            const n = Number(m.cantidad) || 0;
            reparto.saldo = this.redondear3(m.clase === 'inventario' ? n : reparto.saldo + (m.clase === 'egreso' ? -n : n));
            const despues = Math.max(0, reparto.saldo);
            if (this.motivoEsCorte(m.motivo, 'pechugas')) reparto.pecho += despues - antes;
            else if (despues < antes && !this.motivoEsCorte(m.motivo, 'piernas')) reparto.pecho *= despues / antes;
            reparto.pecho = Math.max(0, Math.min(despues, this.redondear3(reparto.pecho)));
          }
          this.movimientosPeriodo = (this.movimientosPeriodo || []).concat(lista);
          this.movimientosTurno = (this.movimientosTurno || []).concat(lista);
          if (Array.isArray(this.movimientosOctavoDia)) this.movimientosOctavoDia = this.movimientosOctavoDia.concat(lista);
        },

        rangoTurnoCuadro() {
          const TD = window.TurnosDiaNoche;
          const p = this.periodoVista();
          const ymd = p === 'ayer' ? this.rangoVista().desde : (TD ? TD.limaYMD() : this.fechaHoy());
          if (TD && TD.esSegmento(p)) {
            const r = TD.rangoDe(p, this);
            if (r) return r;
          }
          if (TD) return { desde: TD.limaDayStart(ymd).toISOString(), hasta: TD.limaDayEnd(ymd).toISOString() };
          return { desde: ymd + 'T04:00:00-05:00', hasta: this.diaOffset(ymd, 1) + 'T03:59:59.999-05:00' };
        },

        instanteRango(valor, fin) {
          const s = String(valor || '');
          if (s.indexOf('T') !== -1) return new Date(s).getTime();
          if (fin && window.TurnosDiaNoche) return new Date(window.TurnosDiaNoche.addDaysYMD(s, 1) + 'T03:59:59.999-05:00').getTime();
          return new Date(s + (fin ? 'T23:59:59-05:00' : 'T04:00:00-05:00')).getTime();
        },

        async cargarMovimientosTurno(rangoTabla) {
          const turno = this.rangoTurnoCuadro();
          const cubre = rangoTabla && this.instanteRango(rangoTabla.desde, false) <= this.instanteRango(turno.desde, false)
            && this.instanteRango(rangoTabla.hasta, true) >= this.instanteRango(turno.hasta, true);
          if (cubre) {
            this.movimientosTurno = (this.movimientosPeriodo || []).slice();
            return;
          }
          try {
            const extra = await this.api('/inventario/movimientos?' + this.queryRango(turno));
            this.movimientosTurno = (extra && extra.movimientos) || [];
          } catch (e) {
            this.movimientosTurno = (this.movimientosPeriodo || []).slice();
          }
        },

        enTurnoCuadro(m) {
          if (!m || !m.fecha) return true;
          const t = new Date(m.fecha).getTime();
          if (Number.isNaN(t)) return true;
          const r = this.rangoTurnoCuadro();
          return t >= new Date(r.desde).getTime() && t <= new Date(r.hasta).getTime();
        },

        partesMovimiento(id, tipo, filtro) {
          const rowId = this.filaIdDePlatoTransformar(id) || id;
          const clave = this.claveDeFila[rowId];
          const tipoOk = tipo === 'cocido' ? 'cocido' : 'crudo';
          const busca = filtro ? String(filtro) : '';
          let neto = 0;
          const lista = clave ? (this.indiceTurnoCuadro().get(clave + '|' + tipoOk) || []) : [];
          for (let i = 0; i < lista.length; i++) {
            if (this.esMotivoApertura(lista[i].motivo) || String(lista[i].motivo || '').indexOf('Ajuste de stock') === 0) continue;
            if (busca && lista[i].motivo.indexOf(busca) === -1) continue;
            neto += lista[i].cantidad;
          }
          neto = this.redondear3(neto);
          if (neto > 0) return { ingreso: neto, resto: 0 };
          if (neto < 0) return { ingreso: 0, resto: this.redondear3(-neto) };
          return { ingreso: 0, resto: 0 };
        },

        ingresoDetalleTransformar(id, tipo, filtro) {
          const row = this.filaDetalleCuadro(id);
          if (!row) return null;
          const tipos = this.tiposDe(row);
          const tipoVisible = tipos.includes(tipo) ? tipo : tipos[0];
          const acepta = (motivo, mov) => (!filtro || motivo.includes(filtro)) && !this.esMotivoApertura(motivo)
            && !mov.paseRevertido && !mov.reviertePase && !this.esIngresoDescargaSector(motivo)
            && !this.esSalidaIngreso(motivo, row.nombre, mov.nombre)
            && !(row.soloCocido && this.esPaseEntreTipos(motivo));
          const tiposOrigen = tipos.length === 1 ? ['crudo', 'cocido'] : [tipoVisible];
          const total = this.redondear3(tiposOrigen.reduce((a, t) => a + this.sumaFormulaTransformar(row.id, t, acepta), 0));
          const saldoReal = this.detalleSaldoRealTransformar(row, tipoVisible);
          if (!(total > 0) && !saldoReal) return null;
          return { row, tipo: tipoVisible, total: total > 0 ? total : 0, saldoReal };
        },

        parsePasoSaldoReal(motivo) {
          const base = this.motivoSinNota(motivo);
          if (!String(base || '').startsWith('Saldo real')) return null;
          const paso = /·\s*([\d.]+)\s*→\s*([\d.]+)/.exec(base);
          return {
            nota: this.notaMotivoIngreso(motivo),
            desde: paso ? Number(paso[1]) : null,
            hasta: paso ? Number(paso[2]) : null
          };
        },

        textoPasoSaldoReal(linea) {
          if (!linea) return '';
          const hasta = this.formatNum(linea.hasta);
          return linea.desde == null ? hasta : (this.formatNum(linea.desde) + ' → ' + hasta);
        },

        armarMotivoSaldoReal(tipo, desde, hasta, nota) {
          return this.motivoConNota('Saldo real ' + tipo + ' · ' + this.formatNum(desde) + ' → ' + this.formatNum(hasta), nota);
        },

        lineasSaldoRealPeriodo(row, tipo) {
          const clave = row && this.claveDeFila[row.id];
          if (!clave) return [];
          const tipoOk = tipo === 'cocido' ? 'cocido' : 'crudo';
          return (this.movimientosPeriodo || []).filter((m) => {
            if (!m || m.rubro !== clave || this.claseAuditoria(m) !== 'saldo-real') return false;
            return (m.tipoProducto === 'cocido' ? 'cocido' : 'crudo') === tipoOk;
          }).sort((a, b) => new Date(a.fecha) - new Date(b.fecha)
            || (this.fechaRegistroInventario(a) ?? 0) - (this.fechaRegistroInventario(b) ?? 0)).map((m) => {
            const paso = this.parsePasoSaldoReal(m.motivo) || {};
            const hasta = paso.hasta == null ? (Number(m.cantidad) || 0) : paso.hasta;
            const registro = this.fechaRegistroInventario(m);
            const hora = registro == null ? this.horaVenta(m.fecha) : this.fmtFechaHoraLima(registro);
            return { hora, nota: paso.nota || '', desde: paso.desde, hasta, texto: this.textoPasoSaldoReal({ desde: paso.desde, hasta }) };
          });
        },

        saldoRealDe(id, tipo) {
          const row = this.filaReal(this.filaIdDePlatoTransformar(id) || id);
          if (!row) return null;
          return this.saldoRealTipo(row, tipo === 'cocido' ? 'cocido' : 'crudo');
        },

        datosSrInput(el) {
          const caja = el && el.closest ? (el.closest('.caja-sr') || el) : el;
          const hermano = caja && caja.previousElementSibling;
          const raw = hermano && hermano.getAttribute && hermano.getAttribute('data-stock-ingreso');
          if (!raw) return null;
          const partes = String(raw).split('|');
          const id = partes[0];
          const tipo = partes[1] === 'cocido' ? 'cocido' : 'crudo';
          const valor = id ? this.saldoRealDe(id, tipo) : null;
          return valor == null ? null : { id, tipo, valor };
        },

        abrirSrInput(el) {
          const datos = this.datosSrInput(el);
          const row = datos && this.filaReal(datos.id);
          if (row) this.abrirMotivoSaldoReal(row, datos.tipo);
        },

        detalleSaldoRealTransformar(row, tipo) {
          if (!row) return null;
          const valor = this.saldoRealTipo(row, tipo);
          if (valor == null) return null;
          const lineas = this.lineasSaldoRealPeriodo(row, tipo);
          const ultima = lineas[lineas.length - 1] || {};
          return { valor, nota: ultima.nota || '', desde: ultima.desde == null ? null : ultima.desde, hasta: ultima.hasta == null ? valor : ultima.hasta };
        },

        abrirMotivoSaldoReal(row, tipo) {
          if (!row) return;
          const lineas = this.lineasSaldoRealPeriodo(row, tipo);
          const valor = this.saldoRealTipo(row, tipo);
          this.motivoSaldoReal = {
            nombre: row.nombre + ' · ' + this.etiquetaTipo(tipo, row),
            lineas: lineas.length ? lineas : [{ hora: '', nota: '', desde: null, hasta: valor, texto: this.textoPasoSaldoReal({ desde: null, hasta: valor }) }]
          };
        },

        stockCuadro(id, tipo) {
          const rowId = this.filaIdDePlatoTransformar(id) || id;
          const row = this.filaReal(rowId);
          if (!row) return 0;
          return Math.max(0, this.redondear3(this.calcSaldoTipo(row, tipo === 'cocido' ? 'cocido' : 'crudo')));
        },

        fijarStockGrupoPachamanca(id, tipo, valor) {
          if (id === 'pollo_pachamanca') return this.fijarStockHijo('pierna', id, tipo, valor);
          return this.fijarStockDirecto(id, tipo, valor);
        },

        async fijarStockDirecto(id, tipo, valor) {
          const rowId = this.filaIdDePlatoTransformar(id) || id;
          const row = this.filaReal(rowId);
          if (!row) return false;
          if (tipo === 'cocido') {
            const next = Math.max(0, this.redondear3(valor));
            return this.pasarCrudoACocido(rowId, next - this.stockCuadro(rowId, 'cocido'));
          }
          const next = Math.max(0, this.redondear3(Number(valor) || 0));
          const actual = this.stockCuadro(rowId, 'crudo');
          const delta = this.redondear3(next - actual);
          if (!delta) return false;
          const clave = this.claveDeFila[row.id];
          if (!clave) return this.avisoTransformar('Aviso ámbar: ' + row.nombre + ' no tiene fila en la hoja.');
          const ingreso = Number(this.valorTipo(row, 'ingreso', 'crudo')) || 0;
          const base = (delta > 0 || ingreso + delta >= -0.0001) ? 'ingreso' : 'correccion';
          const campo = this.campoTipo(base, 'crudo');
          const previo = Number(row[campo]) || 0;
          row[campo] = this.redondear3(previo + delta);
          row.crudo = Math.max(0, this.calcSaldoTipo(row, 'crudo'));
          const motivo = (base === 'ingreso' ? 'Ingreso' : 'Corrección') + ' crudo';
          const clase = base === 'correccion' ? 'regulacion' : 'ingreso';
          const mov = { rubro: clave, clase: clase, tipoProducto: 'crudo', cantidad: delta, motivo: motivo, fecha: new Date().toISOString(), nombre: row.nombre };
          this.anotarMovs([mov]);
          this.pulseRowTotal(row.id);
          // Sin await: el número ya cambió en pantalla. La cola guarda en orden y recarga una vez al final.
          // Si el servidor rechaza, la recarga trae el saldo guardado y el aviso lo dice.
          this.encolarMovimientos([mov]);
          return true;
        },

        fijarStockFilete(valor) {
          const actual = this.stockCuadro('filete', 'crudo');
          const next = Math.max(0, this.redondear3(Number(valor) || 0));
          const deltaFiletes = this.redondear3(next - actual);
          if (!deltaFiletes) return false;
          const factor = Number(this.config.factorFiletesPorPechuga) || 1;
          return this.transferir({
            origenId: 'pechuga',
            salen: this.redondear3(deltaFiletes / factor),
            destinos: [{ id: 'filete', entran: deltaFiletes }],
            motivo: this.motivoHacia('filete'),
            historial: 'Pecho de Pollo → Filete'
          });
        },

        fijarStockHijo(padreId, hijoId, tipo, valor) {
          const id = this.filaIdDePlatoTransformar(hijoId) || hijoId;
          if ((id === 'filete' || hijoId === 'filete') && tipo !== 'cocido') return this.fijarStockFilete(valor);
          const actual = this.stockCuadro(id, tipo);
          const next = Math.max(0, this.redondear3(Number(valor) || 0));
          const delta = this.redondear3(next - actual);
          if (!delta) return false;
          if (tipo === 'cocido') return this.pasarCrudoACocido(id, delta);
          return this.moverIngresoPlato(padreId, id, 'crudo', delta);
        },

        // Cuadros de stock del mapa de pollo: subir pasa desde la pieza de origen y bajar se la devuelve.
        // El ingreso de stock nuevo va aparte, en el icono de Ingreso de cada cuadro.
        // Si el pase no se puede hacer, la caja vuelve a mostrar el stock real.
        async aplicarCuadroTransformar(el, leerActual, accion) {
          const texto = String((el && el.value) || '').trim();
          const escrito = Number(texto);
          let hecho = false;
          if (texto !== '' && Number.isFinite(escrito) && escrito >= 0) hecho = await accion(this.redondear3(escrito));
          if (el) {
            el.value = String(leerActual());
            if (el.dataset) {
              el.dataset.valorAlEnfocar = el.value;
              delete el.dataset.ceroAntesDeEditar;
            }
            this.ajustarCajaDigitos(el);
          }
          return hecho === true;
        },

        cuadroHijo(padreId, id, tipo, el) {
          return this.aplicarCuadroTransformar(el, () => this.stockCuadro(id, tipo), (v) => this.fijarStockHijo(padreId, id, tipo, v));
        },

        // Productos que solo pasan de crudo a cocido: subir gasta crudo y bajar lo devuelve.
        cuadroPaseCocido(id, el) {
          return this.aplicarCuadroTransformar(el, () => this.stockCuadro(id, 'cocido'), (v) => this.fijarPaseCrudoACocido(id, v));
        },

        cuadroFilete(el) {
          return this.aplicarCuadroTransformar(el, () => this.stockCuadro('filete', 'crudo'), (v) => this.fijarStockFilete(v));
        },

        cuadroPlatoFilete(id, el) {
          return this.aplicarCuadroTransformar(el, () => this.crudoVisibleTotal(id), (v) => this.fijarCrudoPlato('filete', id, v));
        },

        cuadroOctavos(corte, el) {
          return this.aplicarCuadroTransformar(el, () => this.octavosStockCorte(corte), (v) => this.fijarOctavosStock(corte, v));
        },

        cuadroOctavoPlato(id, corte, tipo, el) {
          return this.aplicarCuadroTransformar(el, () => this.stockOctavoPlato(id, corte, tipo), (v) => this.fijarOctavoPlato(id, corte, tipo, v));
        },

        cuadroPachamanca(id, tipo, el) {
          if (id === 'pollo_pachamanca') return this.cuadroHijo('pierna', id, tipo, el);
          return this.fijarStockConIngreso(id, tipo, el);
        },

        marcaCorte(corte) {
          return corte === 'piernas' || corte === 'pierna' ? 'pierna' : 'pecho';
        },

        motivoEsCorte(motivo, corte) {
          const corteBuscado = this.marcaCorte(corte);
          const descarga = this.detalleDescargaSector(String(motivo || ''));
          if (descarga && /^(?:Beata|Personal|Eventos?|R[ií]o Lindo)$/i.test(descarga.nombre)) return descarga.corte === corteBuscado;
          const m = this.norm(this.motivoSinNota(motivo));
          // La última marca explícita manda: el motivo libre puede mencionar ambos cortes.
          if (/(?:^|·)\s*sin separar\s*$/.test(m)) return false;
          const marca = m.match(/(?:^|·)\s*(pecho|pierna)\s*$/);
          if (marca) return marca[1] === corteBuscado;
          const pecho = m.includes('pecho') || m.includes('pechuga');
          const pierna = m.includes('pierna');
          if (corte === 'piernas' || corte === 'pierna') return pierna && !pecho;
          return pecho && !pierna;
        },

        netoMarcado(platoId, corte, tipo) {
          const rowId = this.filaIdDePlatoTransformar(platoId) || platoId;
          const clave = this.claveDeFila[rowId];
          const tipoOk = tipo === 'cocido' ? 'cocido' : 'crudo';
          const soloCocido = this.filaReal(rowId)?.soloCocido;
          if (soloCocido && tipoOk === 'crudo') return 0;
          const total = (this.movimientosPeriodo || []).reduce((a, m) => {
            if (!m || m.rubro !== clave || !this.motivoEsCorte(m.motivo, corte)) return a;
            if (!soloCocido && (m.tipoProducto || 'crudo') !== tipoOk) return a;
            const n = Number(m.cantidad) || 0;
            if (m.clase === 'egreso') return a - Math.abs(n);
            if (m.clase === 'ingreso' || m.clase === 'regulacion') return a + n;
            return a;
          }, 0);
          return this.redondear3(total);
        },

        stockOctavoPlato(platoId, corte, tipo) {
          const rowId = this.filaIdDePlatoTransformar(platoId) || platoId;
          const row = this.filaReal(rowId);
          if (row?.soloCocido && tipo !== 'cocido') return 0;
          const total = this.stockCuadro(platoId, tipo);
          const reparto = row && row.repartoPlatoOctavo && row.repartoPlatoOctavo[tipo === 'cocido' ? 'cocido' : 'crudo'];
          let pecho;
          if (reparto) {
            pecho = Math.min(total, reparto.pecho);
          } else {
            // Compatibilidad con un kardex anterior al reparto por plato.
            const marcadoPecho = Math.max(0, this.netoMarcado(platoId, 'pechugas', tipo));
            const marcadoPierna = Math.max(0, this.netoMarcado(platoId, 'piernas', tipo));
            const marcado = marcadoPecho + marcadoPierna;
            pecho = marcado > total ? marcadoPecho * total / marcado : marcadoPecho;
          }
          return this.redondear3(this.marcaCorte(corte) === 'pecho' ? pecho : total - pecho);
        },

        // Los destinos de sector pueden tener separaciones pendientes desde el inicio del día.
        listaOctavoCortes() {
          return Array.isArray(this.movimientosOctavoDia) ? this.movimientosOctavoDia : (this.movimientosPeriodo || []);
        },

        async cargarMovimientosOctavoDia(rango) {
          const TD = window.TurnosDiaNoche;
          if (!TD || !TD.esSegmento(this.periodoVista()) || !rango) return;
          const inicio = TD.limaDayStart(TD.limaYMD()).getTime();
          if (rango.turno !== 'noche' && !(this.instanteRango(rango.desde, false) > inicio + 1500)) return;
          const q = this.queryRango(rango);
          try {
            const hasta = new Date(this.instanteRango(rango.hasta, true)).toISOString();
            const data = await this.api('/inventario/movimientos?' + this.queryRango({ desde: new Date(inicio).toISOString(), hasta }));
            if (q !== this.queryRango(this.rangoVista())) return;
            this.movimientosOctavoDia = (data && data.movimientos) || [];
          } catch (e) { /* La lista del período queda disponible para el detalle de sectores. */ }
        },

        // Octavos marcados de pecho o de pierna, con su signo.
        // Solo cuenta lo que dice la marca de ese corte. No se estira hasta el saldo total
        // ni se cambia por lo producido desde la pieza: eso hacía saltar 30 y 100 al recargar.
        octavosTagNeto(corte) {
          return this.netoOctavoEn(this.listaOctavoCortes(), corte);
        },

        netoOctavoEn(lista, corte) {
          const clave = this.claveDeFila.octavo_pollo;
          let neto = 0;
          (lista || []).forEach((m) => {
            if (!m || m.rubro !== clave || (m.tipoProducto || 'crudo') !== 'crudo' || !this.motivoEsCorte(m.motivo, corte)) return;
            const n = Number(m.cantidad) || 0;
            if (m.clase === 'egreso') neto -= n;
            else if (m.clase === 'ingreso' || m.clase === 'regulacion') neto += n;
          });
          return this.redondear3(neto);
        },

        esNotaRepartoOctavo(motivo) {
          return /^Saldo anterior · (?:pecho|pierna|sin separar)$/.test(String(motivo || ''));
        },

        // El libro ya arrastra el saldo por corte; las antiguas notas de reparto no agregan piezas.
        // Igual que en el desglose de la tabla, los octavos sin corte explícito se muestran como pecho.
        octavosVisibles() {
          const row = this.filaReal('octavo_pollo');
          if (!row) return { pecho: 0, pierna: 0 };
          const total = this.calcSaldoTipo(row, 'crudo');
          const marcaPierna = row.cortesOctavo?.queda?.pierna ?? this.octavosTagNeto('piernas');
          const pierna = Math.min(total, Math.max(0, Number(marcaPierna) || 0));
          return { pecho: this.redondear3(total - pierna), pierna };
        },

        octavosStockCorte(corte) {
          return this.octavosVisibles()[this.marcaCorte(corte)];
        },

        fijarOctavosStock(corte, valor) {
          const actual = this.octavosStockCorte(corte);
          const next = Math.max(0, Math.round(Number(valor) || 0));
          const delta = next - actual;
          if (!delta) return false;
          const padre = corte === 'piernas' ? 'pierna' : 'pechuga';
          return this.transferir({
            origenId: padre,
            salen: this.redondear3(delta / this.factorOctavosPorPieza()),
            destinos: [{ id: 'octavo_pollo', entran: delta }],
            motivo: this.motivoHacia('octavo_pollo'),
            motivoDestino: this.motivoDesde(padre),
            historial: this.nombreFila(padre) + ' → Octavos (2 = 1 pieza)'
          });
        },

        fijarOctavoPlato(platoId, corte, tipo, valor) {
          const row = this.filaReal(this.filaIdDePlatoTransformar(platoId) || platoId);
          if (!row || !this.tiposDe(row).includes(tipo)) return false;
          const actual = this.stockOctavoPlato(platoId, corte, tipo);
          const next = Math.max(0, this.redondear3(Number(valor) || 0));
          const delta = this.redondear3(next - actual);
          if (!delta) return false;
          if (tipo === 'cocido' && !row.soloCocido) {
            return this.pasarCrudoACocido(platoId, delta, corte);
          }
          if (delta > 0) {
            const libres = this.octavosStockCorte(corte);
            if (libres + 0.0001 < delta) {
              return this.avisoTransformar('Aviso ámbar: en octavo de ' + this.marcaCorte(corte) + ' quedan ' + this.formatNum(libres) + '. No alcanza para ' + this.formatNum(delta) + '.');
            }
          }
          const marca = this.marcaCorte(corte);
          const pasa = this.motivoHacia(platoId) + ' · ' + marca;
          return this.transferir({
            origenId: 'octavo_pollo',
            salen: delta,
            destinos: [{ id: platoId, entran: delta, tipo }],
            motivo: pasa,
            motivoDestino: this.motivoDesde('octavo_pollo') + ' · ' + marca,
            historial: 'Octavo ' + marca + ' → ' + this.nombreFila(platoId)
          });
        },

        stockCrudoDe(id) {
          const rowId = this.filaIdDePlatoTransformar(id) || id;
          const row = this.filaReal(rowId);
          return row ? Math.max(0, this.redondear3(this.calcSaldoTipo(row, 'crudo'))) : 0;
        },

        avisoTransformar(texto) {
          this.transformWarning = texto;
          if (this.activeTab !== 'transformar') this.toastMessage = texto;
          return false;
        },

        /**
         * Pase entre filas. op = { origenId, salen, destinos: [{ id, entran, tipo }], motivo, historial }
         * salen > 0: resta el origen (no pasa de su stock crudo de hoja). salen < 0: devuelve al origen.
         * entran < 0: el destino devuelve (no pasa de su stock).
         */
        transferir(op) {
          const origen = this.filaReal(op.origenId);
          const claveO = this.claveDeFila[op.origenId];
          if (!origen || !claveO) return this.avisoTransformar('Aviso ámbar: ' + (op.origenId || 'el origen') + ' no está en la hoja.');
          const tipoSale = claveO === 'tira-panceta' ? 'cocido' : 'crudo';
          const salen = this.redondear3(op.salen);
          const destinos = [];
          for (const d of (op.destinos || [])) {
            const id = this.filaIdDePlatoTransformar(d.id) || d.id;
            const row = this.filaReal(id);
            const clave = this.claveDeFila[id];
            if (!row || !clave) return this.avisoTransformar('Aviso ámbar: ' + (d.nombre || d.id) + ' no tiene fila en la hoja.');
            const entran = this.redondear3(d.entran);
            if (!entran) continue;
            // Una fila «solo cocido» (Pieza de panceta) siempre recibe en cocido: antes caía en crudo,
            // el cuadro no se movía y al restar pedía un crudo que la fila no tiene.
            const soloCrudoPanceta = clave === 'panceta' || id === 'panceta';
            const soloCocidoPanceta = row.soloCocido || clave === 'trozo-panceta' || id === 'trozo_panceta';
            destinos.push({ row, clave, entran, tipo: soloCrudoPanceta ? 'crudo' : (soloCocidoPanceta ? 'cocido' : (d.tipo === 'cocido' && row.tieneCocido ? 'cocido' : 'crudo')) });
          }
          if (!salen && !destinos.length) return false;
          if (this.esPiezaPolloEntera(op.origenId) && Math.abs(salen - Math.round(salen)) > 0.001) {
            return this.avisoTransformar('Aviso ámbar: ' + origen.nombre + ' solo se mueve en piezas enteras. 1 pecho = 4 sándwiches y 2 octavos = 1 pieza.');
          }
          if (salen > 0 && this.productoBloqueado(op.origenId)) {
            return this.avisoTransformar('Aviso ámbar: ' + origen.nombre + ' está bloqueado.');
          }
          // sinTope: el pollo que acaba de ingresar se convierte entero aunque el saldo de fórmula
          // del fresco esté en 0 o negativo (la cascada de ventas puede dejar pollo-origen bajo cero).
          if (salen > 0 && !op.sinTope) {
            const stock = this.redondear3(this.calcSaldoTipo(origen, tipoSale) - this.reservaDe(op.origenId, tipoSale));
            if (stock + 0.0001 < salen) {
              return this.avisoTransformar('Aviso ámbar: ' + origen.nombre + ' no tiene stock de hoja para pasar ' + this.formatNum(salen) + '. Quedan ' + this.formatNum(Math.max(0, stock)) + '.');
            }
          }
          if (salen < 0) {
            const hoy = this.transformadoHoy(op.origenId, op.motivo);
            if (hoy + 0.0001 < -salen) {
              return this.avisoTransformar('Aviso ámbar: no se puede devolver más de lo que pasó en el período (' + this.formatNum(hoy) + '). Para corregir el stock usa el lápiz.');
            }
          }
          for (const d of destinos) {
            if (d.entran >= 0) continue;
            const stock = this.redondear3(this.calcSaldoTipo(d.row, d.tipo));
            if (stock + 0.0001 < -d.entran) {
              return this.avisoTransformar('Aviso ámbar: ' + d.row.nombre + ' no tiene tanto ' + d.tipo + ' para devolver. Tiene ' + this.formatNum(Math.max(0, stock)) + '.');
            }
          }
          this.transformWarning = '';
          const ahora = new Date().toISOString();
          const movs = [];
          if (salen) {
            const campo = this.campoTipo('transformacion', tipoSale);
            origen[campo] = this.redondear3(this.valorTipo(origen, 'transformacion', tipoSale) + salen);
            movs.push({ rubro: claveO, clase: 'ingreso', tipoProducto: tipoSale, cantidad: -salen, motivo: op.motivo, fecha: ahora, nombre: origen.nombre });
            this.pulseRowTotal(origen.id);
          }
          destinos.forEach((d) => {
            const campo = this.campoTipo('ingreso', d.tipo);
            d.row[campo] = this.redondear3((Number(d.row[campo]) || 0) + d.entran);
            movs.push({ rubro: d.clave, clase: 'ingreso', tipoProducto: d.tipo, cantidad: d.entran, motivo: op.motivoDestino || this.motivoDesde(op.origenId), fecha: ahora, nombre: d.row.nombre });
            this.pulseRowTotal(d.row.id);
          });
          this.anotarMovs(movs);
          if (op.historial) {
            const signo = (salen || (destinos[0] && destinos[0].entran) || 0) >= 0 ? '+' : '−';
            this.anotarHistorial('transforma', op.historial, signo + this.formatNum(Math.abs(salen || (destinos[0] && destinos[0].entran) || 0)));
          }
          this.encolarMovimientos(movs);
          return true;
        },

        // Guarda los movimientos en orden, uno detrás de otro, y recarga la hoja al final.
        // Cada clic pinta al instante (optimista) y el guardado corre aquí, en serie.
        // La hoja se recarga una sola vez cuando la cola queda vacía: diez clics = diez POST + 1 recarga.
        encolarMovimientos(movs) {
          const lista = (movs || []).slice();
          if (!lista.length) return;
          this._escriturasPendientes = (this._escriturasPendientes || 0) + 1;
          this.marcarEscriturasInventario();
          this._colaTransformar = (this._colaTransformar || Promise.resolve()).then(async () => {
            await this.pasos(lista);
          }).catch((e) => {
            this.toastMessage = (e && e.message) || 'No se guardó el cambio. La hoja se recarga con lo guardado.';
          }).finally(() => {
            this._escriturasPendientes = Math.max(0, (this._escriturasPendientes || 0) - 1);
            this.marcarEscriturasInventario();
          });
          this.programarRecargaKardex();
        },

        programarRecargaKardex() {
          clearTimeout(this._recargaKardexTimer);
          this._recargaKardexTimer = setTimeout(async () => {
            await (this._colaTransformar || Promise.resolve());
            // Si entró otro clic mientras se guardaba, ese clic ya programó su propia recarga.
            if ((this._escriturasPendientes || 0) > 0) return;
            await this.cargarKardex();
            if (this.ingresoLupa && this.ingresoLupa.id) {
              const fila = this.filaReal(this.ingresoLupa.id);
              if (fila) this.abrirIngresoLupa(fila, true);
            }
            if (this.origenIngreso) this.abrirOrigenIngreso(this.filaReal(this.origenIngreso.id), this.origenIngreso.tipo);
          }, 600);
        },

        // Contadores del período, leídos de los movimientos
        frescosHoy() {
          return this.transformadoHoy('pollo_fresco', 'Pasa a piezas');
        },

        pechugasAFileteHoy() {
          return this.transformadoHoy('pechuga', this.motivoHacia('filete'));
        },

        piernasAFileteHoy() {
          return this.transformadoHoy('pierna', this.motivoHacia('filete'));
        },

        pancetasHoy() {
          return this.transformadoHoy('panceta', 'Pasa a tiras');
        },

        tirasUsadasHoy() {
          return this.transformadoHoy('tira_panceta', 'Pasa a trozos');
        },

        trozosHoy() {
          return this.ingresadoHoy('trozo_panceta', this.motivoDesde('tira_panceta'));
        },

        // En Pieza de panceta el corte no tiene factor: las tiras usadas y las piezas que entraron
        // (por el campo Piezas o por el ingreso/stock de esta tarjeta) son la misma transformación.
        piezasVisiblesTransformacion() {
          const corte = this.trozosHoy();
          if (!(this.tirasUsadasHoy() > 0)) return corte;
          return this.redondear3(corte + this.ingresoDirectoPeriodo('trozo_panceta', 'cocido'));
        },

        pescadosHoy() {
          return this.transformadoHoy('pescado_entero', 'Pasa a piezas');
        },

        piezasPescadoHoy() {
          return this.ingresadoHoy('pieza_pescado', this.motivoDesde('pescado_entero'));
        },

        potasHoy() {
          return this.transformadoHoy('pota', 'Pasa a piezas');
        },

        piezasPotaHoy() {
          return this.ingresadoHoy('pieza_pota', this.motivoDesde('pota'));
        },

        nombreDiaVista() {
          const ymd = String((this.rangoVista() || {}).desde || this.ymdOperativo() || '').slice(0, 10);
          const fecha = new Date(ymd + 'T12:00:00-05:00');
          if (!ymd || Number.isNaN(fecha.getTime())) return ymd;
          const texto = fecha.toLocaleDateString('es-PE', { timeZone: 'America/Lima', weekday: 'long', day: 'numeric', month: 'long' });
          return texto.charAt(0).toUpperCase() + texto.slice(1);
        },

        // La cuenta que se ve en el mapa: Abrió + Ingreso + Ajuste − Ventas, y el pase del día aparte.
        // Si el pase ya entró en Abrió o en Ingreso, la suma cierra sin restarlo otra vez.
        comprobacionSecoCarnero() {
          const row = this.filaReal('seco_carnero');
          if (!row) return null;
          const lado = (tipo) => ({
            abrio: this.redondear3(this.valorTipo(row, 'saldoAnterior', tipo)),
            ingreso: this.redondear3(this.valorTipo(row, 'ingreso', tipo)),
            ingresoDirecto: this.ingresoDirectoPeriodo('seco_carnero', tipo),
            ventas: this.redondear3(this.ventaColumnaTipo(row, tipo)),
            ajuste: this.redondear3(this.valorTipo(row, 'correccion', tipo)),
            transformacion: this.redondear3(Math.max(0, this.valorTipo(row, 'transformacion', tipo))),
            queda: this.stockCuadro('seco_carnero', tipo)
          });
          const crudo = lado('crudo');
          const cocido = lado('cocido');
          const paso = this.redondear3(Math.max(0, this.paseNetoHacia(row, 'cocido')));
          const esperado = (parte, restaPaso) => this.redondear3(parte.abrio + parte.ingreso + parte.ajuste - parte.ventas - (restaPaso ? paso : 0));
          const cerca = (a, b) => Math.abs(a - b) < 0.001;
          const cierraCrudo = cerca(esperado(crudo, true), crudo.queda) || cerca(esperado(crudo, false), crudo.queda);
          const cierraCocido = cerca(esperado(cocido, false) + paso, cocido.queda) || cerca(esperado(cocido, false), cocido.queda);
          const pasoDentro = paso > 0 && !cerca(esperado(crudo, true), crudo.queda) && cerca(esperado(crudo, false), crudo.queda);
          return {
            dia: this.nombreDiaVista(),
            crudo, cocido, paso, pasoDentro,
            cierra: cierraCrudo && cierraCocido
          };
        },

        textoQuedaSecoCarnero() {
          const c = this.comprobacionSecoCarnero();
          if (!c) return '';
          const base = c.dia + '. Quedó crudo ' + this.formatNum(c.crudo.queda) + ', cocido ' + this.formatNum(c.cocido.queda) + '.';
          if (c.cocido.ingresoDirecto > 0) return base + ' El cocido tiene un ingreso directo: solo debe subir al transformar.';
          if (!c.cierra) return base + ' La suma no coincide con el stock.';
          return base;
        },

        avisarQuedaSecoCarnero() {
          const texto = this.textoQuedaSecoCarnero();
          if (texto) this.toastMessage = texto;
        },

        platosDelCarnero() {
          return [
            { id: 'seco_carnero', nombre: 'Seco de carnero', clave: 'seco-cordero', factor: 1, nota: 'Plato Seco de carnero o de cordero' }
          ];
        },

        carneroHoy(destinoId) {
          if (destinoId) return this.transformadoHoy('carnero', this.motivoHacia(destinoId));
          return this.redondear3(this.platosDelCarnero().reduce((a, p) => a + this.transformadoHoy('carnero', this.motivoHacia(p.id)), 0));
        },

        arrozHacia(d) {
          return d ? this.transformadoHoy('arroz', this.motivoHacia(d.id)) : 0;
        },

        porcionesArroz(d) {
          if (!d) return 0;
          const mov = this.partesMovimiento(d.id, this.tipoArrozDestino(d));
          return Math.max(0, this.redondear3((mov.ingreso || 0) - (mov.resto || 0)));
        },

        abrirIngreso(id) {
          this.ingresoAbierto = Object.assign({}, this.ingresoAbierto, { [id]: true });
        },

        contextoIngresoDirecto(id, tipo, corte, sectorId) {
          const raw = String(id || '');
          const aliasFilete = ['filete-pollo', 'filete_pollo', 'filete-junior', 'filete_junior'].includes(raw);
          const rowId = aliasFilete ? 'filete' : (this.filaIdDePlatoTransformar(raw) || this.idDeClaveExacto(raw) || raw);
          const row = this.filaReal(rowId);
          const clave = row && this.claveDeFila[row.id];
          if (!row || !clave) return null;
          const destino = sectorId ? this.destinosOctavoExtra().find((d) => d.id === sectorId) : null;
          if (sectorId && (!destino || row.id !== 'octavo_pollo' || !corte)) return null;
          const tipoFinal = row.soloCocido ? 'cocido' : (row.tieneCocido && tipo === 'cocido' ? 'cocido' : 'crudo');
          const motivo = 'Ingreso independiente ' + tipoFinal + (destino ? ' · Sector ' + destino.nombre : '')
            + (corte ? ' · ' + this.marcaCorte(corte) : '');
          return { row, clave, tipo: tipoFinal, corte, destino, motivo };
        },

        rangoIngresoDirecto() {
          const r = typeof this.rangoVista === 'function' ? this.rangoVista() : this.rangoPeriodo();
          const TD = window.TurnosDiaNoche;
          const periodo = typeof this.periodoVista === 'function' ? this.periodoVista() : this.periodo;
          return TD && TD.esSegmento(periodo) ? (TD.rangoDe(periodo, this) || r) : r;
        },

        ingresoDirectoPeriodo(id, tipo, corte, sectorId) {
          const ctx = this.contextoIngresoDirecto(id, tipo, corte, sectorId);
          if (!ctx) return 0;
          const rango = this.rangoIngresoDirecto();
          const instante = (fecha, fin) => String(fecha).includes('T') ? new Date(fecha).getTime()
            : new Date((fin ? this.diaOffset(fecha, 1) : fecha) + (fin ? 'T03:59:59.999-05:00' : 'T04:00:00-05:00')).getTime();
          const desde = instante(rango.desde, false);
          const hasta = instante(rango.hasta, true);
          const unificado = ctx.row.soloCocido && (ctx.clave === 'sandwiches' || this.semillaCocido[ctx.clave]?.soloCocido);
          const motivoAnterior = unificado ? ctx.motivo.replace('Ingreso independiente cocido', 'Ingreso independiente crudo') : '';
          // La tabla guarda «Ingreso crudo/cocido» y Transformar «Ingreso independiente». Es el mismo ingreso del día.
          const motivoTabla = 'Ingreso ' + ctx.tipo;
          const motivoTablaAnterior = unificado ? 'Ingreso crudo' : '';
          const total = (this.movimientosPeriodo || []).reduce((suma, m) => {
            if (!m || m.rubro !== ctx.clave || m.clase !== 'ingreso') return suma;
            const tipoMovimiento = m.tipoProducto || 'crudo';
            const ingresoAnterior = motivoAnterior && tipoMovimiento === 'crudo' && (this.motivoIngresoDirecto(m.motivo, motivoAnterior) || this.motivoIngresoDirecto(m.motivo, motivoTablaAnterior));
            const ingresoDeEste = this.motivoIngresoDirecto(m.motivo, ctx.motivo) || this.motivoIngresoDirecto(m.motivo, motivoTabla);
            if (!ingresoAnterior && (!ingresoDeEste || tipoMovimiento !== ctx.tipo)) return suma;
            const t = new Date(m.fecha).getTime();
            if (Number.isFinite(t) && (t < desde || t > hasta)) return suma;
            if ((rango.excluir || []).some((r) => t >= new Date(r.desde).getTime()
              && (r.abierto || t < new Date(r.hasta).getTime()))) return suma;
            return suma + (Number(m.cantidad) || 0);
          }, 0);
          return Math.max(0, this.redondear3(total));
        },

        aplicarVariacionIngreso(ctx, cantidad, correccion, comoVenta) {
          if (!cantidad && !correccion) return false;
          const { row, clave, tipo: tipoFinal, corte, destino, motivo } = ctx;
          if (this.productoBloqueado(row.id)) return this.avisoTransformar(row.nombre + ' está bloqueado.');
          const rango = this.rangoIngresoDirecto();
          const hasta = String((rango || {}).hasta || '');
          let fechaFija = typeof this.fechaCierreVista === 'function' ? this.fechaCierreVista()
            : (/^\d{4}-\d{2}-\d{2}$/.test(hasta) && hasta < this.ymdOperativo() ? this.diaOffset(hasta, 1) + 'T03:59:00-05:00' : undefined);
          if (String(rango.desde).includes('T') && hasta.includes('T')) {
            // Un turno cerrado se edita dentro de sus horas, nunca en el turno actual.
            let t = Math.min(Date.now(), new Date(hasta).getTime() - 1);
            const exclusiones = (rango.excluir || []).slice().sort((a, b) => new Date(b.desde) - new Date(a.desde));
            exclusiones.forEach((r) => {
              const inicio = new Date(r.desde).getTime();
              if (t >= inicio && (r.abierto || t < new Date(r.hasta).getTime())) t = inicio - 1;
            });
            if (t < new Date(rango.desde).getTime()) return this.avisoTransformar('El período seleccionado todavía no tiene un tramo disponible para registrar ingresos.');
            fechaFija = new Date(t).toISOString();
          }
          const fecha = fechaFija || new Date().toISOString();
          const movimientos = [];
          const agregar = (clase, n, texto) => movimientos.push({ rubro: clave, clase, tipoProducto: tipoFinal,
            cantidad: n, motivo: texto, fecha, fechaFija, nombre: row.nombre });
            if (cantidad) {
            const base = destino ? 'correccion' : 'ingreso';
            const campo = this.campoTipo(base, tipoFinal);
            row[campo] = this.redondear3(this.valorTipo(row, base, tipoFinal) + cantidad);
            agregar('ingreso', cantidad, this.motivoConNota(motivo, this.motivoIngresoPendiente));
          }
          const ajuste = destino ? this.redondear3(-cantidad - (correccion || 0)) : (correccion || 0);
          if (ajuste) {
            // Bajar el cuadro por debajo del ingreso de hoy no es una corrección: esa cantidad salió
            // y tiene que verse en el modal de ventas. Una corrección no dice qué stock se fue.
            if (comoVenta && ajuste < 0 && !destino) {
              const n = this.redondear3(-ajuste);
              const campo = this.campoTipo('venta', tipoFinal);
              row[campo] = this.redondear3(this.valorTipo(row, 'venta', tipoFinal) + n);
              agregar('egreso', n, 'Venta manual · baja de stock');
            } else {
              const campo = this.campoTipo('correccion', tipoFinal);
              row[campo] = this.redondear3(this.valorTipo(row, 'correccion', tipoFinal) + ajuste);
              agregar('regulacion', ajuste, destino ? 'Separado · ' + destino.nombre + ' · ' + this.marcaCorte(corte)
                : 'Ajuste de stock ' + tipoFinal + (corte ? ' · ' + this.marcaCorte(corte) : ''));
            }
          }
          row[tipoFinal] = this.calcSaldoTipo(row, tipoFinal);
          this.anotarMovs(movimientos);
          this.tocarHoja();
          this.pulseRowTotal(row.id);
          // Una caché anterior no debe resucitar el ingreso al volver a la tabla o a Transformar.
          if (this._cacheKardex) this._cacheKardex = { tabla: null, transformar: null };
          this.encolarMovimientos(movimientos);
          return true;
        },

        registrarIngresoDirecto(id, tipo, el, corte, sectorId) {
          if (!el) return false;
          const escrito = Number(el && el.value);
          if (!Number.isFinite(escrito) || escrito < 0) return false;
          const rowId = this.filaIdDePlatoTransformar(id) || id;
          if (rowId === 'seco_carnero' && tipo === 'cocido') {
            this.toastMessage = 'El cocido de Seco de carnero solo sube al transformar crudo.';
            this.transformWarning = this.toastMessage;
            return false;
          }
          const ctx = this.contextoIngresoDirecto(id, tipo, corte, sectorId);
          if (!ctx) return this.avisoTransformar('Este producto no tiene una fila de inventario para recibir el ingreso.');
          const { guardado, cantidad } = this.fijarIngresoDirectoPeriodo(ctx, escrito);
          el.value = String(cantidad);
          el.dataset.valorAlEnfocar = el.value;
          delete el.dataset.ceroAntesDeEditar;
          this.ajustarCajaDigitos(el);
          if (guardado && rowId === 'seco_carnero') this.avisarQuedaSecoCarnero();
          return guardado;
        },

        fijarIngresoDirectoPeriodo(ctx, valor) {
          const nuevo = this.redondear3(valor);
          const anterior = this.ingresoDirectoPeriodo(ctx.row.id, ctx.tipo, ctx.corte, ctx.destino?.id);
          const cambio = this.redondear3(nuevo - anterior);
          const guardado = this.aplicarVariacionIngreso(ctx, cambio, 0);
          return { guardado, cantidad: guardado || !cambio ? nuevo : anterior };
        },

        fijarStockConIngreso(id, tipo, el, corte, sectorId) {
          if (!el) return false;
          const escrito = Number(el && el.value);
          if (!Number.isFinite(escrito) || escrito < 0) return false;
          const ctx = this.contextoIngresoDirecto(id, tipo, corte, sectorId);
          if (!ctx) return false;
          const actual = sectorId ? this.octavosEnDestino(sectorId, corte)
            : corte ? (ctx.row.id === 'octavo_pollo' ? this.octavosStockCorte(corte) : this.stockOctavoPlato(id, corte, ctx.tipo))
            : this.stockCuadro(ctx.row.id, ctx.tipo);
          const diferencia = this.redondear3(this.redondear3(escrito) - actual);
          const ingreso = this.ingresoDirectoPeriodo(id, tipo, corte, sectorId);
          const cambio = diferencia >= 0 ? diferencia : -Math.min(ingreso, -diferencia);
          const correccion = this.redondear3(diferencia - cambio);
          const bajaDeStock = correccion < -0.0004 && !sectorId && !corte;
          const guardado = this.aplicarVariacionIngreso(ctx, cambio, correccion, bajaDeStock);
          el.dataset.valorAlEnfocar = guardado || !diferencia ? String(this.redondear3(escrito)) : String(actual);
          delete el.dataset.ceroAntesDeEditar;
          this.ajustarCajaDigitos(el);
          if (guardado && ctx.row.id === 'seco_carnero') this.avisarQuedaSecoCarnero();
          return guardado;
        },

        cerrarIngreso(id) {
          const next = Object.assign({}, this.ingresoAbierto);
          next[id] = false;
          this.ingresoAbierto = next;
        },

        ingresoDirectoDe(rowId) {
          const bolsa = this.despiece && this.despiece.ingresoCorte;
          return Math.max(0, Number(bolsa && bolsa[rowId]) || 0);
        },

        syncIngresoDirecto() {
          if (!this.despiece.ingresoCorte) this.despiece.ingresoCorte = { pechuga: 0, pierna: 0 };
          ['pechuga', 'pierna'].forEach((id) => {
            const clave = this.claveDeFila[id];
            const suma = (this.movimientosPeriodo || []).reduce((a, m) => {
              if (!m || m.rubro !== clave || m.clase !== 'ingreso') return a;
              if (String(m.motivo || '') !== 'Ingreso directo') return a;
              if ((m.tipoProducto || 'crudo') !== 'crudo') return a;
              return a + (Number(m.cantidad) || 0);
            }, 0);
            const previo = Math.max(0, Number(this.despiece.ingresoCorte[id]) || 0);
            this.despiece.ingresoCorte[id] = suma > 0 ? suma : previo;
          });
        },

        async fijarIngresoDirecto(rowId, valor) {
          const next = Math.max(0, parseInt(valor, 10) || 0);
          await this.moverIngresoDirecto(rowId, next - this.ingresoDirectoDe(rowId));
        },


        async moverIngresoDirecto(rowId, delta) {
          if (rowId !== 'pechuga' && rowId !== 'pierna') return;
          const cambio = Math.round(Number(delta) || 0);
          if (!cambio) return;
          if (!this.despiece.ingresoCorte) this.despiece.ingresoCorte = { pechuga: 0, pierna: 0 };
          const actual = this.ingresoDirectoDe(rowId);
          const next = actual + cambio;
          if (next < 0) return;
          const row = this.filaReal(rowId);
          const clave = this.claveDeFila[rowId];
          if (!row || !clave) return;
          if (cambio < 0 && this.stockCrudoDe(rowId) < -cambio) {
            this.transformWarning = 'Aviso ámbar: ese ingreso ya está repartido. ' + row.nombre + ' no tiene stock para quitar ' + (-cambio) + '.';
            return;
          }
          this.transformWarning = '';
          const prevIngreso = Number(row.ingreso) || 0;
          this.despiece.ingresoCorte[rowId] = next;
          row.ingreso = prevIngreso + cambio;
          row.crudo = Math.max(0, this.calcSaldo(row));
          this.pulseRowTotal(rowId);
          try {
            await this.paso(clave, 'crudo', cambio, 'Ingreso directo', 'ingreso', row.nombre);
          } catch (e) {
            this.despiece.ingresoCorte[rowId] = actual;
            row.ingreso = prevIngreso;
            row.crudo = Math.max(0, this.calcSaldo(row));
            this.toastMessage = e.message || 'No se guardó el ingreso';
            return;
          }
          try {
            await this.cargarKardex();
          } catch (e) {
            this.toastMessage = e.message || 'El ingreso se guardó, pero la hoja no recargó';
          }
        },

        nudge(valor, delta) {
          return Math.max(0, (Number(valor) || 0) + delta);
        },


        moverDespiece(campo, delta) {
          if (campo === 'carneroSalen') return this.moverIngresoPlato('carnero', 'carnero_pachamanca', 'crudo', delta);
          this.despiece[campo] = this.nudge(this.despiece[campo], delta);
        },


        fijarPancetasSalen(val) {
          const next = Math.max(0, parseInt(val, 10) || 0);
          const delta = next - this.pancetasHoy();
          if (!delta) return false;
          return this.transferir({
            origenId: 'panceta',
            salen: delta,
            destinos: [{ id: 'tira_panceta', entran: delta * 6, tipo: 'crudo' }],
            motivo: 'Pasa a tiras',
            historial: 'Panceta → Tiras (1 = 6)'
          });
        },



        // Bajar la panceta la convierte en tiras (1 = 6). Subirla es un ingreso nuevo, no deshace tiras.
        fijarStockPanceta(val) {
          const row = this.filaReal('panceta');
          if (!row) return false;
          const next = Math.max(0, parseInt(val, 10) || 0);
          const delta = next - this.quedanDe('panceta');
          if (!delta) return false;
          this.transformWarning = '';
          if (delta < 0) return this.fijarPancetasSalen(this.pancetasHoy() + (-delta));
          const ingreso = Number(row.ingreso) || 0;
          if (ingreso + delta >= 0) return this.moverCampo('panceta', 'ingreso', 'crudo', delta);
          return this.moverCampo('panceta', 'correccion', 'crudo', delta);
        },

        fijarTirasUsadas(val) {
          const next = Math.max(0, parseInt(val, 10) || 0);
          const delta = next - this.tirasUsadasHoy();
          if (!delta) return false;
          return this.transferir({ origenId: 'tira_panceta', salen: delta, destinos: [], motivo: 'Pasa a trozos', historial: 'Tiras usadas para trozos' });
        },

        textoRelacionTiraPieza(tiras, piezas) {
          return this.formatNum(tiras) + ' tiras → ' + this.formatNum(piezas) + ' piezas';
        },

        // Lo escrito es lo que se transforma ahora. El campo vuelve a 0, como en pollo fresco.
        // Sin tiras cocidas no pasa: el mismo tope de stock que el resto de cuadros de Transformar.
        aplicarEntradaTirasPanceta(el) {
          const n = Math.max(0, parseInt(el && el.value, 10) || 0);
          this.entradaTirasPanceta = 0;
          if (el) el.value = '0';
          if (!(n > 0)) return false;
          const hay = this.redondear3(this.stockCuadro('tira_panceta', 'cocido'));
          if (hay + 0.0001 < n) {
            return this.avisoTransformar('Aviso ámbar: no hay tiras cocidas para transformar. Quedan ' + this.formatNum(Math.max(0, hay)) + '.');
          }
          return this.fijarTirasUsadas(this.tirasUsadasHoy() + n);
        },

        aplicarEntradaPiezasPanceta(el) {
          const n = Math.max(0, parseInt(el && el.value, 10) || 0);
          this.entradaPiezasPanceta = 0;
          if (el) el.value = '0';
          if (!(n > 0)) return false;
          if (!(this.tirasUsadasHoy() > 0)) {
            this.toastMessage = 'Indica primero cuántas tiras cocidas se transforman.';
            return false;
          }
          return this.transferir({
            origenId: 'tira_panceta',
            salen: 0,
            destinos: [{ id: 'trozo_panceta', entran: n, tipo: 'cocido' }],
            motivo: 'Pasa a trozos',
            historial: 'Tiras cocidas → Piezas de panceta'
          });
        },

        puedeRevertirTiraPanceta() {
          const tiras = this.tirasUsadasHoy();
          if (!(tiras > 0)) return false;
          const piezas = this.piezasVisiblesTransformacion();
          if (!(piezas > 0)) return true;
          const pieza = this.filaReal('trozo_panceta');
          if (!pieza) return false;
          return this.redondear3(this.calcSaldoTipo(pieza, 'cocido')) + 0.0001 >= piezas;
        },

        revertirTransformacionTiraPanceta() {
          if (!this.puedeRevertirTiraPanceta()) {
            this.toastMessage = this.tirasUsadasHoy() > 0
              ? 'No se puede revertir: las piezas de esa transformación ya se usaron.'
              : 'No hay una transformación de tira de panceta para revertir.';
            return false;
          }
          const tiras = this.tirasUsadasHoy();
          const corte = this.trozosHoy();
          const sueltas = this.ingresoDirectoPeriodo('trozo_panceta', 'cocido');
          const piezas = this.piezasVisiblesTransformacion();
          const ok = this.transferir({
            origenId: 'tira_panceta',
            salen: tiras ? -tiras : 0,
            destinos: corte ? [{ id: 'trozo_panceta', entran: -corte, tipo: 'cocido' }] : [],
            motivo: 'Pasa a trozos',
            historial: 'Reversión de tiras cocidas a piezas'
          });
          if (!ok) return false;
          if (sueltas > 0) {
            const ctx = this.contextoIngresoDirecto('trozo_panceta', 'cocido');
            if (!ctx || !this.aplicarVariacionIngreso(ctx, -sueltas, 0)) {
              this.toastMessage = 'Se devolvieron las tiras, pero las piezas del ingreso no se pudieron quitar.';
              return false;
            }
          }
          this.entradaTirasPanceta = 0;
          this.entradaPiezasPanceta = 0;
          this.toastMessage = 'Se revirtió la transformación de ' + this.textoRelacionTiraPieza(tiras, piezas) + '.';
          return true;
        },


        // Subir piezas gasta 1 tira por pieza. Bajar quita primero las de hoy y devuelve esas tiras.
        fijarStockTrozos(valor) {
          const row = this.filaReal('trozo_panceta');
          if (!row) return this.avisoTransformar('Aviso ámbar: Pieza de panceta no está en la hoja.');
          const actual = this.stockCuadro('trozo_panceta', 'cocido');
          const next = Math.max(0, Math.round(Number(valor) || 0));
          const delta = this.redondear3(next - actual);
          if (!delta) return false;
          this.transformWarning = '';
          const ingreso = Number(row.ingresoCocido) || 0;
          if (ingreso + delta >= 0) return this.moverCampo('trozo_panceta', 'ingreso', 'cocido', delta);
          return this.moverCampo('trozo_panceta', 'correccion', 'cocido', delta);
        },

        fijarTrozosPanceta(val) {
          const next = Math.max(0, parseInt(val, 10) || 0);
          const delta = next - this.trozosHoy();
          if (!delta) return false;
          if (delta > 0) {
            const hay = this.stockCuadro('tira_panceta', 'cocido');
            if (hay + 0.0001 < delta) {
              return this.avisoTransformar('Aviso ámbar: no hay tiras para esas piezas. Quedan ' + this.formatNum(Math.max(0, hay)) + '. Cada pieza gasta 1 tira.');
            }
            return this.transferir({
              origenId: 'tira_panceta',
              salen: delta,
              destinos: [{ id: 'trozo_panceta', entran: delta, tipo: 'cocido' }],
              motivo: 'Pasa a trozos',
              historial: 'Tiras → Piezas de panceta'
            });
          }
          const devolver = Math.min(-delta, this.tirasUsadasHoy());
          return this.transferir({
            origenId: 'tira_panceta',
            salen: devolver ? -devolver : 0,
            destinos: [{ id: 'trozo_panceta', entran: delta, tipo: 'cocido' }],
            motivo: 'Pasa a trozos',
            historial: 'Devolución de piezas a tiras'
          });
        },


        fijarPescadosUsados(val) {
          const next = Math.max(0, parseInt(val, 10) || 0);
          const delta = next - this.pescadosHoy();
          if (!delta) return false;
          return this.transferir({ origenId: 'pescado_entero', salen: delta, destinos: [], motivo: 'Pasa a piezas', historial: 'Pescado entero usado' });
        },


        fijarPiezasPescado(val) {
          const next = Math.max(0, parseInt(val, 10) || 0);
          const delta = next - this.piezasPescadoHoy();
          if (!delta) return false;
          if (delta > 0 && !(this.pescadosHoy() > 0)) return this.avisoTransformar('Aviso ámbar: indica primero cuántos pescados se usaron.');
          return this.transferir({ origenId: 'pescado_entero', salen: 0, destinos: [{ id: 'pieza_pescado', entran: delta }], motivo: 'Pasa a piezas', historial: 'Pescado → Piezas' });
        },


        fijarPotasUsadas(val) {
          const next = Math.max(0, parseInt(val, 10) || 0);
          const delta = next - this.potasHoy();
          if (!delta) return false;
          return this.transferir({ origenId: 'pota', salen: delta, destinos: [], motivo: 'Pasa a piezas', historial: 'Pota entera usada' });
        },


        fijarPiezasPota(val) {
          const next = Math.max(0, parseInt(val, 10) || 0);
          const delta = next - this.piezasPotaHoy();
          if (!delta) return false;
          if (delta > 0 && !(this.potasHoy() > 0)) return this.avisoTransformar('Aviso ámbar: indica primero cuántas potas se usaron.');
          return this.transferir({ origenId: 'pota', salen: 0, destinos: [{ id: 'pieza_pota', entran: delta }], motivo: 'Pasa a piezas', historial: 'Pota → Piezas' });
        },

        cantidadRelacionPlato(nombre, rubros) {
          const n = this.norm(nombre);
          if (!n) return null;
          const aceptados = {};
          (rubros || []).forEach((rubro) => {
            const k = this.norm(rubro);
            if (k) aceptados[k] = true;
          });
          const rels = (this.config && this.config.relaciones) || [];
          for (let i = 0; i < rels.length; i++) {
            const rel = rels[i];
            if (!rel || this.norm(rel.plato) !== n || !aceptados[this.norm(rel.rubro)]) continue;
            if (rel.cantidad === '—' || rel.cantidad === '-') return null;
            const cant = Number(rel.cantidad);
            return cant > 0 ? cant : null;
          }
          return null;
        },

        conConsumoDeRubros(lista, rubros) {
          return (lista || []).map((pl) => {
            const cant = this.cantidadRelacionPlato(pl && pl.nombre, rubros);
            if (!(cant > 0) || cant === Number(pl.cantidad)) return pl;
            return Object.assign({}, pl, { cantidad: cant });
          });
        },

        conConsumoDeFila(lista, rowId) {
          return this.conConsumoDeRubros(lista, this.rubrosRelacionDeFila(rowId));
        },

        conConsumoDeClave(lista, clave, nombre) {
          const id = this.idDeClaveExacto(clave);
          const rubros = (id ? this.rubrosRelacionDeFila(id) : []).concat([nombre, clave]);
          return this.conConsumoDeRubros(lista, rubros);
        },

        platosDeTrozoPanceta() {
          return this.conConsumoDeFila([
            { id: 'chancho-lena-frejol', nombre: 'Chancho a la Leña + Frejol + Arroz', cantidad: 4 },
            { id: 'chancho-lena-papa', nombre: 'Chancho a la Leña + PF + Arroz + Ensalada', cantidad: 4 },
            { id: 'mix-lena', nombre: 'Mixto leña 1/4 pollo + 300gr panceta + P-frita + Arroz + ensalada', cantidad: 3 },
            { id: 'chancho-bbq', nombre: 'Chancho a la Leña BBQ', cantidad: 6 },
            { id: 'chaufa-chancho', nombre: 'Arroz Chaufa Chancho', cantidad: 1 }
          ], 'trozo_panceta');
        },

        platosDePiezaPescado() {
          return this.conConsumoDeFila([
            { id: 'duo-marino', nombre: 'Duo Marino Ceviche Chicharron de pescado', cantidad: 2 },
            { id: 'ceviche', nombre: 'Ceviche', cantidad: 1 },
            { id: 'ceviche-pescado', nombre: 'Ceviche de pescado + Huancaína', cantidad: 1 },
            { id: 'chicharron-pescado', nombre: 'Chicharrón de Pescado + yuca frita + zarza', cantidad: 1 },
            { id: 'chicharron-pescado-corto', nombre: 'Chicharron de Pescado', cantidad: 1 },
            { id: 'jalea-pescado', nombre: 'Jalea de Pescado + yuca frita c/zarza', cantidad: 1 },
            { id: 'pescado-frito', nombre: 'Pescado Frito + Arroz + Papa Frita', cantidad: 1 }
          ], 'pieza_pescado');
        },

        platosDePiezaPota() {
          return this.conConsumoDeFila([
            { id: 'chicharron-pota', nombre: 'Chicharrón de Pota + yuca + zarza', cantidad: 1 },
            { id: 'ceviche-chicharron-pota', nombre: 'Ceviche c/ Chicharrón de Pota', cantidad: 1 }
          ], 'pieza_pota');
        },

        platosDeChicharronChancho() {
          return this.conConsumoDeFila([
            { id: 'fuente-chicharron-chancho', nombre: 'Fuente de Chicharrón de chancho', cantidad: 2 },
            { id: 'medio-chicharron-chancho', nombre: '1/2 Chicharrón de chancho + 4 panes', cantidad: 0.5 },
            { id: 'medio-chicharron-camote', nombre: '1/2 Chicharron de chancho + camote frito + zarza criolla', cantidad: 0.5 },
            { id: 'desayuno-criollo-gambusinas', nombre: 'Desayuno Criollo Gambusinas', cantidad: 0.5 }
          ], 'chicharron_chancho');
        },

        platosDeCuy() {
          return this.conConsumoDeFila([
            { id: 'cuy-entero', nombre: 'Cuy entero frito + arroz + papas doradas + zarza criolla', cantidad: 1 },
            { id: 'medio-cuy', nombre: '1/2 cuy frito + arroz + papas doradas + zarza criolla', cantidad: 0.5 }
          ], 'cuy');
        },

        platosDePolloBaby() {
          return this.conConsumoDeFila([
            { id: 'medio-pollo-baby', nombre: '1/2 pollo a la leña baby', cantidad: 0.5 }
          ], 'pollo_baby');
        },

        stepField(rowId, field, delta) {
          return this.moverCampo(rowId, field, 'crudo', delta);
        },

        updateIngresoDirecto(rowId, val) {
          return this.fijarCampo(rowId, 'ingreso', 'crudo', this.redondear3(Number(val) || 0));
        },

        updateCorreccion(rowId, val) {
          return this.fijarCampo(rowId, 'correccion', 'crudo', this.redondear3(Number(val) || 0));
        },

        adjustCrudoCocido(rowId, field, newVal) {
          const row = this.filaReal(rowId);
          if (!row) return;
          row[field] = Math.max(0, parseInt(newVal, 10) || 0);
          this.sincronizarIngresoDesdeCrudo(row);
          this.pulseRowTotal(rowId);
        },

        // Cálculos de Despiece de Pollo en Transformar

        piernasObtenidas() {
          return this.frescosHoy() * Number(this.config.factorPiernasPorFresco || 2);
        },

        stockHojaCrudo(rowId) {
          const row = this.filaReal(rowId);
          if (!row) return 0;
          return this.calcSaldoTipo(row, 'crudo');
        },

        // Lo que se puede transformar: el stock crudo de hoja de esa fila. Sin platos hijos y sin conteo.
        quedanDe(rowId) {
          return Math.max(0, this.redondear3(this.stockHojaCrudo(rowId)));
        },


        // Tres cifras de la misma cuenta: stock antes, lo que salió en el período, stock que queda.
        formulaCorte(rowOrId, mapa, corteObj) {
          let id = typeof rowOrId === 'string' ? rowOrId : (rowOrId && rowOrId.id);
          if (corteObj && !this.filaReal(id)) id = this.idDeClave(corteObj.clave);
          const row = this.filaReal(id);
          if (!row) return { total: 0, usado: 0, libre: 0 };
          const libre = this.quedanDe(id);
          const usado = Math.max(0, this.redondear3(Number(row.transformacion) || 0));
          return { total: this.redondear3(libre + usado), usado: usado, libre: libre };
        },

        pechugasObtenidas() {
          return this.frescosHoy() * Number(this.config.factorPechugasPorFresco || 2);
        },

        // Lectura del cuadro. Multiplica el stock que hay ahora por el factor. No descuenta ni transforma.
        equivalenteDeStock(stock, factor) {
          return this.redondear3((Number(stock) || 0) * (Number(factor) || 0));
        },

        equivalentePolloFresco(corte) {
          const factor = corte === 'pierna'
            ? (Number(this.config.factorPiernasPorFresco) || 2)
            : (Number(this.config.factorPechugasPorFresco) || 2);
          return this.equivalenteDeStock(this.stockCuadro('pollo_fresco', 'crudo'), factor);
        },

        // Pecho y pierna: SA es el stock del cuadro. El segundo número es lo que entró por transformación o ingreso.
        textoSaIngreso(id, tipo) {
          const det = this.ingresoDetalleTransformar(id, tipo || 'crudo');
          const ingreso = det ? det.total : 0;
          return 'SA ' + this.formatNum(this.stockCuadro(id, tipo || 'crudo')) + ' + ' + this.formatNum(ingreso) + ' ingreso';
        },

        hasFactorPiernaFilete() {
          const f = Number(this.config.factorFiletesPorPierna);
          return this.config.factorFiletesPorPierna !== '' && !Number.isNaN(f) && f > 0;
        },


        filetesDePierna() {
          if (!this.hasFactorPiernaFilete()) return 0;
          return this.piernasAFileteHoy() * Number(this.config.factorFiletesPorPierna);
        },


        filetesDePechuga() {
          return this.pechugasAFileteHoy() * Number(this.config.factorFiletesPorPechuga || 1);
        },

        totalFiletesGenerados() {
          return this.filetesDePierna() + this.filetesDePechuga();
        },

        aderezosSinFiletes() {
          return (this.config.aderezos || []).filter((ad) => ad.id !== 'filete' && ad.id !== 'menu_pecho' && ad.id !== 'menu_pierna' && ad.id !== 'menu');
        },

        esPlatoSoloPierna(ad) {
          const id = String(ad && ad.id || '');
          const n = this.norm(ad && ad.nombre || '');
          if (id === 'pollada' || id === 'pollo_pachamanca' || id === 'pachamanca-pollo') return true;
          if (n.includes('pollada')) return true;
          return n.includes('pachamanca') && n.includes('pollo');
        },


        platoPolloSoloCocido(clave) {
          return ['pierna-lena', 'pachamanca-pollo', 'pollo-lena', 'sandwiches', 'pachamanca-pollo-pecho'].indexOf(clave) !== -1;
        },

        ventaPlato(id) {
          const rowId = this.filaReal(id) ? id : (this.filaIdDePlatoTransformar(id) || id);
          const row = this.filaReal(rowId);
          if (!row) return 0;
          return this.redondear3(this.tiposDe(row).reduce((a, t) => a + Math.max(0, this.valorTipo(row, 'venta', t)), 0));
        },

        aderezosDeCorte(corte) {
          const defs = corte === 'piernas'
            ? [
                { id: 'pierna_lena', nombre: 'Pierna a la leña' },
                { id: 'pollo_pachamanca', nombre: 'Pollo pachamanca pierna' },
                { id: 'pollada', nombre: 'Pollada' }
              ]
            : [
                { id: 'pollo_lena', nombre: 'Pecho Leña' },
                { id: 'sandwich', nombre: 'Sandwich' },
                { id: 'pecho_pachamanca', nombre: 'Pecho pachamanca' }
              ];
          const porId = {};
          (this.config.aderezos || []).forEach((ad) => { porId[ad.id] = ad; });
          return defs.map((d) => {
            const ad = porId[d.id] || { id: d.id, nombre: d.nombre, aceptaPierna: corte === 'piernas', aceptaPechuga: corte !== 'piernas' };
            if (d.id === 'pollo_pachamanca') return Object.assign({}, ad, { nombre: 'Pollo pachamanca pierna', aceptaPierna: true, aceptaPechuga: false });
            if (d.id === 'pecho_pachamanca') return Object.assign({}, ad, { nombre: 'Pecho pachamanca', aceptaPierna: false, aceptaPechuga: true });
            return ad;
          });
        },


        pechugasEnPlatosGrupo() {
          return this.redondear3(this.aderezosDeCorte('pechugas').reduce((a, ad) => a + this.transformadoHoy('pechuga', this.motivoHacia(ad.id)), 0));
        },


        piernasEnPlatosGrupo() {
          return this.redondear3(this.aderezosDeCorte('piernas').reduce((a, ad) => a + this.transformadoHoy('pierna', this.motivoHacia(ad.id)), 0));
        },


        piezasPiernaPlato(id) {
          return this.transformadoHoy('pierna', this.motivoHacia(id));
        },

        asegurarOctavos() {
          if (!this.despiece.octavos) this.despiece.octavos = { pechugas: 0, piernas: 0 };
          if (!this.despiece.platosOctavo) this.despiece.platosOctavo = {};
        },

        factorOctavosPorPieza() {
          return 2;
        },

        platosDelOctavo() {
          return [
            { id: 'arroz_con_pollo', nombre: 'Arroz con pollo' },
            { id: 'pollo_olla', nombre: 'Pollo a la olla' },
            { id: 'caldo_pollo', nombre: 'Caldo de pollo' }
          ];
        },

        destinosOctavoExtra() {
          return [
            { id: 'beata', nombre: 'Beata' },
            { id: 'personal', nombre: 'Personal' },
            { id: 'eventos', nombre: 'Evento' },
            { id: 'rio-lindo', nombre: 'Rio Lindo' }
          ];
        },

        nombresSectorOctavo(dest) {
          if (!dest) return [];
          if (dest.id === 'eventos') return ['Evento', 'Eventos'];
          return [dest.nombre];
        },

        motivoSeparadoOctavo(nombre, corte) {
          return 'Separado · ' + nombre + ' · ' + this.marcaCorte(corte);
        },

        detalleDescargaSector(motivo) {
          return motivo.match(/^Venta manual · (?<nombre>[^·]+)(?: · Motivo: (?<nota>.+))? · (?<corte>pecho|pierna)$/s)?.groups;
        },

        motivoDescargaOctavo(nombre, corte, nota) {
          const motivo = String(nota || '').trim().slice(0, 155);
          return 'Venta manual · ' + nombre + (motivo ? ' · Motivo: ' + motivo : '') + ' · ' + this.marcaCorte(corte);
        },

        resumenSectoresOctavoPeriodo(lista = this.movimientosPeriodo) {
          const revision = this._revHoja;
          const cache = this._resumenSectoresOctavo;
          if (cache && cache.lista === lista && cache.revision === revision) return cache.resumen;
          const grupos = new Map();
          for (const m of lista || []) {
            if (!m || m.rubro !== this.claveDeFila.octavo_pollo || (m.tipoProducto || 'crudo') !== 'crudo') continue;
            const motivo = String(m.motivo || '');
            let marca;
            if (m.clase === 'regulacion') marca = /^Separado · (?<nombre>[^·]+) · (?<corte>pecho|pierna)$/i.exec(motivo)?.groups;
            if (m.clase === 'ingreso' && this.esIngresoDescargaSector(motivo)) {
              marca = /·\s*Sector (?<nombre>[^·]+) · (?<corte>pecho|pierna)$/i.exec(motivo)?.groups;
            }
            if (m.clase === 'egreso') marca = this.detalleDescargaSector(motivo);
            if (!marca || !/^(?:Beata|Personal|Eventos?|R[ií]o Lindo)$/i.test(marca.nombre)) continue;
            const nombre = this.sectorDeMotivo(marca.nombre);
            const corte = marca.corte.toLowerCase();
            const clave = nombre + '|' + corte;
            const grupo = grupos.get(clave) || { nombre, corte, ingreso: 0, ajuste: 0, egreso: 0, fecha: 0, fechaIngreso: 0, movimientos: [] };
            const cantidad = Number(m.cantidad) || 0;
            const fecha = new Date(m.fecha).getTime() || 0;
            grupo.movimientos.push(m);
            if (m.clase === 'egreso') grupo.egreso += cantidad;
            else grupo.ajuste += cantidad;
            if (m.clase === 'ingreso') {
              grupo.ingreso += cantidad;
              grupo.fechaIngreso = Math.max(grupo.fechaIngreso, fecha);
            }
            grupo.fecha = Math.max(grupo.fecha, fecha);
            grupos.set(clave, grupo);
          }
          const resumen = { grupos: Array.from(grupos.values()), salida: 0, pierna: 0, pecho: 0, ajuste: 0, egreso: 0 };
          for (const grupo of resumen.grupos) {
            // Descargar cambia la separación por un egreso. Un ingreso directo al sector compensa su separación.
            grupo.salida = this.redondear3(grupo.egreso - grupo.ajuste);
            resumen[grupo.corte] += grupo.salida;
            resumen.ajuste += grupo.ajuste;
            resumen.egreso += grupo.egreso;
          }
          for (const campo of ['pierna', 'pecho', 'ajuste', 'egreso']) resumen[campo] = this.redondear3(resumen[campo]);
          resumen.salida = this.redondear3(resumen.pierna + resumen.pecho);
          if (lista === this.movimientosPeriodo) this._resumenSectoresOctavo = { lista, revision, resumen };
          return resumen;
        },

        textoTransformacionSectorOctavo(cantidad, corte, sector) {
          const unidad = cantidad === 1 ? ' octavo' : ' octavos';
          return 'Se transformó ' + this.formatNum(cantidad) + unidad + ' de ' + corte + ' a ' + sector;
        },

        lineasIngresoSectoresOctavo() {
          const lineas = [];
          const piezas = (cantidad, corte) => this.formatNum(Math.abs(cantidad)) + (Math.abs(cantidad) === 1 ? ' octavo' : ' octavos') + ' de ' + corte;
          for (const grupo of this.resumenSectoresOctavoPeriodo().grupos) {
            const { corte, salida, fecha, fechaIngreso } = grupo;
            const ingreso = this.redondear3(grupo.ingreso);
            const sector = grupo.nombre === 'Rio Lindo' ? 'Río Lindo' : grupo.nombre;
            if (salida) {
              const texto = salida > 0
                ? this.textoTransformacionSectorOctavo(salida, corte, sector)
                : (salida === -1 ? 'Regresó ' : 'Regresaron ') + piezas(salida, corte) + ' de ' + sector;
              lineas.push({ clase: 'transformacion', sector, corte, salida: salida > 0, texto, cantidad: -salida, fecha });
            }
            if (ingreso) {
              const texto = ingreso > 0 ? 'Ingreso directo de ' + piezas(ingreso, corte) + ' a ' + sector
                : 'Se descontó del ingreso directo a ' + sector + ' ' + piezas(ingreso, corte);
              lineas.push({ clase: 'ingreso', sector, corte, texto, cantidad: ingreso, fecha: fechaIngreso });
            }
          }
          return lineas;
        },

        sumaOctavoSector(id, corte, pred) {
          const dest = this.destinosOctavoExtra().find((d) => d.id === id);
          const clave = this.claveDeFila.octavo_pollo;
          if (!dest || !clave) return 0;
          const nombres = this.nombresSectorOctavo(dest);
          const total = (this.listaOctavoCortes() || []).reduce((a, m) => {
            if (!m || m.rubro !== clave || !pred(m)) return a;
            const sector = this.sectorDeMotivo(m.motivo);
            if (nombres.indexOf(sector) === -1 || !this.motivoEsCorte(m.motivo, corte)) return a;
            return a + (Number(m.cantidad) || 0);
          }, 0);
          return this.redondear3(total);
        },

        octavosSeparadosDestino(id, corte) {
          const pendientes = this.filaReal('octavo_pollo')?.pendientesSectoresOctavo;
          if (pendientes) {
            const dest = this.destinosOctavoExtra().find((d) => d.id === id);
            return Math.max(0, pendientes[this.norm(dest?.nombre) + '|' + this.marcaCorte(corte)] || 0);
          }
          const neto = this.sumaOctavoSector(id, corte, (m) => m.clase === 'regulacion' && String(m.motivo || '').indexOf('Separado · ') === 0);
          return Math.max(0, this.redondear3(-neto));
        },

        octavosSeparadosSector(id) {
          return this.redondear3(this.octavosSeparadosDestino(id, 'pechugas') + this.octavosSeparadosDestino(id, 'piernas'));
        },

        octavosEnDestino(id, corte) {
          return this.octavosSeparadosDestino(id, corte);
        },

        octavosTransformadosDestino(destino, corte, actual) {
          if (!actual) return 0;
          const marca = this.marcaCorte(corte);
          const grupo = this.resumenSectoresOctavoPeriodo().grupos.find((g) => g.nombre === destino.nombre && g.corte === marca);
          if (!grupo) return 0;
          const movimientos = grupo.movimientos.slice().sort((a, b) => new Date(a.fecha) - new Date(b.fecha)
            || (a._id && b._id ? String(a._id).localeCompare(String(b._id)) : 0));
          let pendiente = this.redondear3(actual + grupo.ajuste - grupo.ingreso);
          let transformado = 0;
          for (let i = 0; i < movimientos.length; i++) {
            const mov = movimientos[i];
            if (mov.clase !== 'regulacion') continue;
            const cantidad = Number(mov.cantidad) || 0;
            const anterior = movimientos[i - 1];
            const siguiente = movimientos[i + 1];
            // El ingreso y su separación compensatoria se guardan consecutivamente.
            const ingresoDirecto = anterior?.clase === 'ingreso' && Number(anterior.cantidad) === -cantidad;
            const descarga = cantidad > 0 && siguiente?.clase === 'egreso' && Number(siguiente.cantidad) === cantidad
              && (mov.lote ? mov.lote === siguiente.lote : String(mov.fecha) === String(siguiente.fecha));
            // Al anular una descarga, su egreso se convierte en una separación del signo contrario.
            if (cantidad > 0 && mov.lote && siguiente?.clase === 'regulacion' && !siguiente.lote && Number(siguiente.cantidad) === -cantidad) {
              i++;
              continue;
            }
            pendiente = this.redondear3(pendiente - cantidad);
            if (!ingresoDirecto && !descarga) transformado = Math.max(0, this.redondear3(transformado - cantidad));
            transformado = Math.min(Math.max(0, pendiente), transformado);
          }
          return transformado;
        },

        pintarAjusteOctavo(row, separado, venta) {
          if (separado) {
            const campo = this.campoTipo('correccion', 'crudo');
            row[campo] = this.redondear3((Number(row[campo]) || 0) - separado);
          }
          if (venta) {
            const campo = this.campoTipo('venta', 'crudo');
            row[campo] = this.redondear3((Number(row[campo]) || 0) + venta);
          }
          row.crudo = Math.max(0, this.calcSaldoTipo(row, 'crudo'));
        },

        fijarOctavoDestino(id, corte, valor) {
          const dest = this.destinosOctavoExtra().find((d) => d.id === id);
          if (!dest) return false;
          const actual = this.octavosEnDestino(id, corte);
          const next = Math.max(0, Math.round(Number(valor) || 0));
          return this.moverOctavosDestino(dest, corte, this.redondear3(next - actual));
        },

        moverOctavosDestino(dest, corte, delta) {
          const row = this.filaReal('octavo_pollo');
          const clave = this.claveDeFila.octavo_pollo;
          if (!row || !clave || !delta) return false;
          if (this.productoBloqueado('octavo_pollo')) {
            return this.avisoTransformar('Aviso ámbar: Octavo de pollo está bloqueado.');
          }
          if (delta > 0) {
            const libres = this.octavosStockCorte(corte);
            if (libres + 0.0001 < delta) {
              return this.avisoTransformar('Aviso ámbar: en octavo de ' + this.marcaCorte(corte) + ' quedan ' + this.formatNum(libres) + '. No alcanza para ' + dest.nombre + '.');
            }
          }
          const movs = [{
            rubro: clave,
            clase: 'regulacion',
            tipoProducto: 'crudo',
            cantidad: -delta,
            motivo: this.motivoSeparadoOctavo(dest.nombre, corte),
            fecha: new Date().toISOString(),
            nombre: row.nombre
          }];
          this.pintarAjusteOctavo(row, delta, 0);
          this.anotarMovs(movs);
          this.pulseRowTotal(row.id);
          this._cacheKardex = { tabla: null, transformar: null };
          this.encolarMovimientos(movs);
          return true;
        },

        descargarSectorOctavo(dest, motivo, cantidades) {
          const row = this.filaReal('octavo_pollo');
          const clave = this.claveDeFila.octavo_pollo;
          if (!row || !clave || !dest) return false;
          if (this.productoBloqueado('octavo_pollo')) {
            return this.avisoTransformar('Aviso ámbar: Octavo de pollo está bloqueado.');
          }
          const ahora = new Date().toISOString();
          const lote = this.loteVentaManual();
          const movs = [];
          let total = 0;
          const pedido = cantidades || null;
          ['pechugas', 'piernas'].forEach((corte) => {
            const disponible = this.octavosSeparadosDestino(dest.id, corte);
            let n = pedido ? Number(pedido[corte]) : disponible;
            if (!Number.isFinite(n)) n = 0;
            n = this.redondear3(Math.min(disponible, Math.max(0, n)));
            if (!(n > 0.0004)) return;
            total = this.redondear3(total + n);
            movs.push({
              rubro: clave,
              clase: 'regulacion',
              tipoProducto: 'crudo',
              cantidad: n,
              motivo: this.motivoSeparadoOctavo(dest.nombre, corte),
              lote: lote,
              fecha: ahora,
              nombre: row.nombre
            });
            movs.push({
              rubro: clave,
              clase: 'egreso',
              tipoProducto: 'crudo',
              cantidad: n,
              motivo: this.motivoDescargaOctavo(dest.nombre, corte, motivo),
              lote: lote,
              fecha: ahora,
              nombre: row.nombre
            });
          });
          if (!movs.length) {
            this.toastMessage = dest.nombre + ' no tiene octavos separados. Escribe la cantidad y después pulsa Descargar.';
            return false;
          }
          this.pintarAjusteOctavo(row, -total, total);
          this.anotarMovs(movs);
          this.pulseRowTotal(row.id);
          this._cacheKardex = { tabla: null, transformar: null };
          this.encolarMovimientos(movs);
          this.toastMessage = 'Descarga de ' + dest.nombre + ': ' + this.formatNum(total) + ' octavos. Ya salen en ventas comandas de Octavo de pollo.';
          return true;
        },


        octavosDe(corte) {
          const padre = corte === 'piernas' ? 'pierna' : 'pechuga';
          const clave = this.claveDeFila[padre];
          if (!clave) return 0;
          const exacto = this.motivoHacia('octavo_pollo');
          const piezas = (this.movimientosPeriodo || []).reduce((a, m) => {
            if (!m || m.rubro !== clave || m.clase !== 'ingreso') return a;
            const motivo = String(m.motivo || '');
            const esOctavo = motivo === exacto || (motivo.indexOf('Pasa a ') === 0 && this.norm(motivo).includes('octavo'));
            if (!esOctavo) return a;
            return a - (Number(m.cantidad) || 0);
          }, 0);
          return Math.max(0, this.redondear3(piezas * this.factorOctavosPorPieza()));
        },

        piezasPorOctavos(corte) {
          return this.octavosDe(corte) / this.factorOctavosPorPieza();
        },

        totalOctavos() {
          return this.redondear3(this.octavosDe('pechugas') + this.octavosDe('piernas'));
        },

        totalOctavosLibres() {
          return this.stockCuadro('octavo_pollo', 'crudo');
        },

        octavosUsadosEnPlatos() {
          const clave = this.claveDeFila.octavo_pollo;
          return this.redondear3(this.platosDelOctavo().reduce((a, p) => {
            const base = this.motivoHacia(p.id);
            const cant = (this.movimientosPeriodo || []).reduce((s, m) => {
              if (!m || m.rubro !== clave || m.clase !== 'ingreso') return s;
              if (String(m.motivo || '').indexOf(base) !== 0) return s;
              return s - (Number(m.cantidad) || 0);
            }, 0);
            return a + Math.max(0, cant);
          }, 0));
        },


        octavosLibres() {
          return this.stockCrudoDe('octavo_pollo');
        },


        filetesUsadosEnPlatos() {
          const vistos = new Set();
          return this.redondear3(this.platosDelFilete().reduce((a, p) => {
            const rowId = this.filaIdDePlatoTransformar(p.id);
            if (!rowId || vistos.has(rowId)) return a;
            vistos.add(rowId);
            return a + this.transformadoHoy('filete', this.motivoHacia(rowId));
          }, 0));
        },


        filetesLibresEnPieza() {
          return this.stockCrudoDe('filete');
        },


        updatePlatoFilete(platoId, val) {
          return this.fijarCrudoPlato('filete', platoId, val);
        },


        piernasUsadas() {
          const row = this.filaReal('pierna');
          return row ? Math.max(0, this.redondear3(Number(row.transformacion) || 0)) : 0;
        },


        pechugasUsadas() {
          const row = this.filaReal('pechuga');
          return row ? Math.max(0, this.redondear3(Number(row.transformacion) || 0)) : 0;
        },

        piernasLibres() {
          return this.quedanDe('pierna');
        },

        pechugasLibres() {
          return this.quedanDe('pechuga');
        },


        aplicarEntradaPolloFresco(el) {
          const n = Math.max(0, this.redondear3(Number(el && el.value) || 0));
          this.entradaPolloFresco = 0;
          if (el) el.value = '0';
          if (!(n > 0)) return false;
          return this.setPollosFrescosConvertir(this.redondear3(this.frescosHoy() + n));
        },

        puedeRevertirPolloFresco() {
          const n = this.frescosHoy();
          if (!(n > 0)) return false;
          const fp = Number(this.config.factorPechugasPorFresco) || 2;
          const fl = Number(this.config.factorPiernasPorFresco) || 2;
          const pecho = this.filaReal('pechuga');
          const pierna = this.filaReal('pierna');
          if (!pecho || !pierna) return false;
          const stockPecho = this.redondear3(this.calcSaldoTipo(pecho, 'crudo'));
          const stockPierna = this.redondear3(this.calcSaldoTipo(pierna, 'crudo'));
          return stockPecho + 0.0001 >= this.redondear3(n * fp) && stockPierna + 0.0001 >= this.redondear3(n * fl);
        },

        revertirTransformacionPolloFresco() {
          if (!this.puedeRevertirPolloFresco()) {
            this.toastMessage = this.frescosHoy() > 0
              ? 'No se puede revertir: el pecho o la pierna de esa transformación ya se usaron.'
              : 'No hay una transformación de pollo fresco para revertir.';
            return false;
          }
          const n = this.frescosHoy();
          const ok = this.setPollosFrescosConvertir(0);
          this.entradaPolloFresco = 0;
          if (ok) this.toastMessage = 'Se revirtió la transformación de ' + this.formatNum(n) + ' pollos frescos.';
          return !!ok;
        },

        setPollosFrescosConvertir(val, opts) {
          const next = Math.max(0, this.redondear3(Number(val) || 0));
          const delta = this.redondear3(next - this.frescosHoy());
          if (!delta) return false;
          const fp = Number(this.config.factorPechugasPorFresco) || 2;
          const fl = Number(this.config.factorPiernasPorFresco) || 2;
          return this.transferir({
            origenId: 'pollo_fresco',
            salen: delta,
            destinos: [
              { id: 'pechuga', entran: this.redondear3(delta * fp) },
              { id: 'pierna', entran: this.redondear3(delta * fl) }
            ],
            motivo: 'Pasa a piezas',
            historial: 'Pollo fresco → Pecho y Pierna',
            sinTope: !!(opts && opts.sinTope)
          });
        },

        // Pollos que acaban de entrar (+) o salir (−) por el Ingreso, en la tabla o en Transformar.
        // Entran: se convierten todos (2 pechos + 2 piernas c/u), sin mirar el saldo previo del fresco.
        // Salen: se devuelve lo que se pueda (lo convertido en el período y lo que aún queda de pecho y pierna);
        //        el resto baja solo el fresco.
        convertirFrescosEntrantes(cambio) {
          const n = this.redondear3(Number(cambio) || 0);
          if (!n) return false;
          if (n > 0) {
            if (this.productoBloqueado('pollo_fresco')) {
              this.toastMessage = 'Pollo fresco está bloqueado: el ingreso quedó, pero no se pasó a piezas.';
              return false;
            }
            return this.setPollosFrescosConvertir(this.redondear3(this.frescosHoy() + n), { sinTope: true });
          }
          const fp = Number(this.config.factorPechugasPorFresco) || 2;
          const fl = Number(this.config.factorPiernasPorFresco) || 2;
          const pecho = this.filaReal('pechuga');
          const pierna = this.filaReal('pierna');
          const maxPecho = pecho ? Math.max(0, this.calcSaldoTipo(pecho, 'crudo')) / fp : 0;
          const maxPierna = pierna ? Math.max(0, this.calcSaldoTipo(pierna, 'crudo')) / fl : 0;
          const devolver = this.redondear3(Math.floor(Math.min(-n, this.frescosHoy(), maxPecho, maxPierna) * 1000) / 1000);
          if (devolver < -n) {
            this.toastMessage = devolver > 0
              ? 'Se devolvieron ' + this.formatNum(devolver) + ' pollos desde pecho y pierna. El resto ya estaba usado.'
              : 'El pecho y la pierna de esos pollos ya se usaron. Solo bajó el ingreso de Pollo fresco.';
          }
          if (!(devolver > 0)) return false;
          return this.setPollosFrescosConvertir(this.redondear3(this.frescosHoy() - devolver));
        },

        async fijarStockPolloFresco(valor) {
          const actual = this.stockCuadro('pollo_fresco', 'crudo');
          const next = Math.max(0, this.redondear3(Number(valor) || 0));
          const delta = this.redondear3(next - actual);
          if (!(delta > 0)) return this.fijarStockDirecto('pollo_fresco', 'crudo', next);
          const ok = await this.fijarStockDirecto('pollo_fresco', 'crudo', next);
          if (ok === false) return false;
          return this.convertirFrescosEntrantes(delta);
        },

        mapaPatoFresco() {
          return (this.mapas || []).find((m) => m.id === 'pato-fresco') || this.mapasRespaldo().find((m) => m.id === 'pato-fresco') || null;
        },

        // 1 pato fresco que entra = 2 pechos y 2 piernas. Al bajar, devuelve solo lo que aún está en las piezas.
        convertirPatosEntrantes(cambio) {
          const n = this.redondear3(Number(cambio) || 0);
          const mapa = this.mapaPatoFresco();
          if (!n || !mapa || !mapa.origen) return false;
          const origenId = this.idDeClave(mapa.origen.clave);
          const cortes = this.cortesDeOrigen(mapa).filter((c) => Number(c.factor) > 0);
          if (n > 0) {
            if (this.productoBloqueado(origenId)) {
              this.toastMessage = 'Pato fresco está bloqueado: el ingreso quedó, pero no se pasó a pecho y pierna.';
              return false;
            }
            return this.transferir({
              origenId: origenId,
              salen: n,
              destinos: cortes.map((c) => ({ id: this.idDeClave(c.clave), nombre: c.nombre, entran: this.redondear3(n * Number(c.factor)) })),
              motivo: 'Pasa a cortes',
              historial: 'Pato fresco → Pecho y Pierna',
              sinTope: true
            });
          }
          let devolver = -n;
          cortes.forEach((c) => {
            const factor = Number(c.factor) || 0;
            const row = this.filaReal(this.idDeClave(c.clave));
            const max = row && factor > 0 ? Math.max(0, this.calcSaldoTipo(row, 'crudo')) / factor : 0;
            devolver = Math.min(devolver, max);
          });
          devolver = this.redondear3(Math.floor(Math.min(devolver, this.origenMapa('pato-fresco')) * 1000) / 1000);
          if (devolver < -n) {
            this.toastMessage = devolver > 0
              ? 'Se devolvieron ' + this.formatNum(devolver) + ' patos desde pecho y pierna. El resto ya estaba usado.'
              : 'El pecho y la pierna de esos patos ya se usaron. Solo bajó el ingreso de Pato fresco.';
          }
          if (!(devolver > 0)) return false;
          return this.fijarOrigenMapa(mapa, this.redondear3(this.origenMapa('pato-fresco') - devolver));
        },

        fijarStockOrigenMapa(mapa, valor) {
          if (!mapa || !mapa.origen) return false;
          if (mapa.id === 'pollo-fresco') return this.fijarStockPolloFresco(valor);
          if (mapa.id === 'pato-fresco') return this.fijarStockPatoFresco(valor);
          return this.fijarStockDirecto(this.idDeClave(mapa.origen.clave), 'crudo', valor);
        },

        async fijarStockPatoFresco(valor) {
          const actual = this.stockCuadro('pato_fresco', 'crudo');
          const next = Math.max(0, this.redondear3(Number(valor) || 0));
          const delta = this.redondear3(next - actual);
          if (!(delta > 0)) return this.fijarStockDirecto('pato_fresco', 'crudo', next);
          const ok = await this.fijarStockDirecto('pato_fresco', 'crudo', next);
          if (ok === false) return false;
          return this.convertirPatosEntrantes(delta);
        },


        updatePiernasAFilete(val) {
          if (!this.hasFactorPiernaFilete()) {
            return this.avisoTransformar('Pierna a filete está apagada en Configuración: el factor pierna → filete está vacío.');
          }
          const next = Math.max(0, parseInt(val, 10) || 0);
          const delta = next - this.piernasAFileteHoy();
          if (!delta) return false;
          return this.transferir({
            origenId: 'pierna',
            salen: delta,
            destinos: [{ id: 'filete', entran: delta * Number(this.config.factorFiletesPorPierna) }],
            motivo: this.motivoHacia('filete'),
            historial: 'Pierna de Pollo → Filete'
          });
        },


        updatePechugasAFilete(val) {
          const next = Math.max(0, parseInt(val, 10) || 0);
          const delta = next - this.pechugasAFileteHoy();
          if (!delta) return false;
          return this.transferir({
            origenId: 'pechuga',
            salen: delta,
            destinos: [{ id: 'filete', entran: delta * (Number(this.config.factorFiletesPorPechuga) || 1) }],
            motivo: this.motivoHacia('filete'),
            historial: 'Pecho de Pollo → Filete'
          });
        },


        updateOctavos(corte, val) {
          const next = Math.max(0, parseInt(val, 10) || 0);
          const delta = next - this.octavosDe(corte);
          if (!delta) return false;
          const padre = corte === 'piernas' ? 'pierna' : 'pechuga';
          return this.transferir({
            origenId: padre,
            salen: delta / this.factorOctavosPorPieza(),
            destinos: [{ id: 'octavo_pollo', entran: delta }],
            motivo: this.motivoHacia('octavo_pollo'),
            historial: this.nombreFila(padre) + ' → Octavos (2 = 1 pieza)'
          });
        },


        updatePlatoOctavo(platoId, val) {
          return this.fijarCrudoPlato('octavo', platoId, val);
        },


        // El número del cuadro de un plato es su stock crudo en la hoja.
        crudoVisibleTotal(id) {
          return this.stockCrudoDe(id);
        },


        crudoVisibleAderezo(id) {
          return this.stockCrudoDe(id);
        },


        fijarCrudoVisible(id, corte, val) {
          const padre = corte === 'piernas' ? 'pierna' : 'pechuga';
          const delta = Math.max(0, parseInt(val, 10) || 0) - this.stockCrudoDe(id);
          return this.moverIngresoPlato(padre, id, 'crudo', delta);
        },


        restarCrudoVisible(id, corte) {
          return this.moverIngresoPlato(corte === 'piernas' ? 'pierna' : 'pechuga', id, 'crudo', -1);
        },


        padreDeTipoPlato(tipo) {
          if (tipo === 'octavo') return 'octavo_pollo';
          if (tipo === 'filete') return 'filete';
          if (tipo === 'piernas') return 'pierna';
          if (tipo === 'pechugas') return 'pechuga';
          return tipo;
        },

        fijarCrudoPlato(tipo, id, val) {
          const delta = Math.max(0, parseInt(val, 10) || 0) - this.stockCrudoDe(id);
          return this.moverIngresoPlato(this.padreDeTipoPlato(tipo), id, 'crudo', delta);
        },


        restarCrudoPlato(tipo, id) {
          return this.moverIngresoPlato(this.padreDeTipoPlato(tipo), id, 'crudo', -1);
        },


        updateAderezoCorte(aderezoId, corte, val) {
          return this.fijarCrudoVisible(aderezoId, corte, val);
        },

        // Antes copiaba contadores de sesión a la hoja y pisaba ingresos. Ahora cada pase se guarda
        // al momento (transferir); aquí solo se pide recargar la hoja.
        volcarTransformacionEnTabla() {
          this.programarRecargaKardex();
        },


        async pasarALaHoja() {
          this.playUiSound();
          this.toastMessage = 'Guardando y abriendo Inventario Tabla…';
          clearTimeout(this._recargaKardexTimer);
          await (this._colaTransformar || Promise.resolve());
          await this.cargarKardex();
          this.irA('tabla');
          this.toastMessage = 'La transformación ya está en Inventario Tabla.';
        },

        esPaseEntreTipos(motivo) {
          return /^Pasa (?:a|de) (?:crudo|cocido)\b/.test(String(motivo || ''));
        },


        programarGuardadoDespiece() {
          this.programarRecargaKardex();
        },

        aporteDespieceDe(rowId) {
          const id = String(rowId || '');
          const ad = this.despiece.aderezos && this.despiece.aderezos[id];
          if (ad) return (Number(ad.piernas) || 0) + (Number(ad.pechugas) || 0);
          if (id === 'carnero_pachamanca') return Number(this.despiece.carneroSalen || 0) * Number(this.config.factorCarneroPachamanca || 1);
          const arroz = this.destinosArroz().find((d) => d.id === id);
          if (arroz) return (Number(this.despiece[arroz.campo]) || 0) * (Number(this.config[arroz.factorKey]) || 1);
          let porciones = 0;
          this.platosDelFilete().forEach((plato) => {
            if (this.filaIdDePlatoTransformar(plato.id) === id) {
              porciones += Number(this.despiece.platosFilete && this.despiece.platosFilete[plato.id] || 0);
            }
          });
          return porciones;
        },

        fotoTransformacion() {
          const paseDe = (clave, total) => {
            const rowId = Object.keys(this.claveDeFila).find((k) => this.claveDeFila[k] === clave) || '';
            const pase = Math.min(total, Math.max(0, Number(this.despiece.paseCocido && (this.despiece.paseCocido[rowId] || this.despiece.paseCocido[clave]) || 0)));
            return { crudo: Math.max(0, total - pase), cocido: pase };
          };
          const piezas = {};
          const sumar = (clave, cant) => {
            if (!clave || !cant) return;
            piezas[clave] = (piezas[clave] || 0) + cant;
          };
          const vistosPieza = new Set();
          this.aderezosSinFiletes()
            .concat(this.aderezosDeCorte('piernas'), this.aderezosDeCorte('pechugas'))
            .forEach((ad) => {
              if (!ad || !ad.id || vistosPieza.has(ad.id)) return;
              vistosPieza.add(ad.id);
              const a = this.despiece.aderezos[ad.id] || {};
              sumar(this.claveDeFila[ad.id] || ad.id, (Number(a.piernas) || 0) + (Number(a.pechugas) || 0));
            });
          this.platosDelFilete().forEach((plato) => {
            const rowId = this.filaIdDePlatoTransformar(plato.id);
            const cant = Number(this.despiece.platosFilete && this.despiece.platosFilete[plato.id] || 0);
            if (rowId) sumar(this.claveDeFila[rowId], cant);
          });
          this.platosDelOctavo().forEach((plato) => {
            const cant = Number(this.despiece.platosOctavo && this.despiece.platosOctavo[plato.id] || 0);
            sumar(this.claveDeFila[plato.id] || plato.id, cant);
          });
          const destinos = {};
          Object.keys(piezas).forEach((clave) => { destinos[clave] = paseDe(clave, piezas[clave]); });
          const carnero = Number(this.despiece.carneroSalen || 0) * Number(this.config.factorCarneroPachamanca || 1);
          const arroz = {};
          this.destinosArroz().forEach((d) => {
            arroz[d.clave] = (Number(this.despiece[d.campo]) || 0) * (Number(this.config[d.factorKey]) || 1);
          });
          return {
            frescoSale: Number(this.despiece.frescos || 0),
            piernasEntran: this.piernasObtenidas(),
            pechugasEntran: this.pechugasObtenidas(),
            piernasSalen: this.piernasUsadas(),
            pechugasSalen: this.pechugasUsadas(),
            filetesEntran: this.totalFiletesGenerados(),
            filetesSalen: this.filetesUsadosEnPlatos(),
            octavosEntran: this.totalOctavos(),
            octavosSalen: this.octavosUsadosEnPlatos(),
            pancetaSale: Number(this.despiece.pancetasSalen || 0),
            tirasEntran: Number(this.despiece.pancetasSalen || 0) * 6,
            tirasSalen: Math.min(Number(this.despiece.pancetasSalen || 0) * 6, Math.max(0, Number(this.despiece.tirasUsadas || 0))),
            trozo: paseDe('trozo-panceta', Number(this.despiece.tirasUsadas || 0) > 0 ? Math.max(0, parseInt(this.despiece.trozosPanceta, 10) || 0) : 0),
            pescadoSale: Math.max(0, Number(this.despiece.pescadosUsados || 0)),
            piezasPescado: Number(this.despiece.pescadosUsados || 0) > 0 ? Math.max(0, Number(this.despiece.piezasPescado || 0)) : 0,
            potaSale: Math.max(0, Number(this.despiece.potasUsadas || 0)),
            piezasPota: Number(this.despiece.potasUsadas || 0) > 0 ? Math.max(0, Number(this.despiece.piezasPota || 0)) : 0,
            carneroSale: Number(this.despiece.carneroSalen || 0),
            carnero: paseDe('pachamanca-cordero', carnero),
            arrozSale: this.arrozUsado(),
            arroz: arroz,
            destinos: destinos
          };
        },


        arrozLibre() {
          return this.quedanDe('arroz');
        },


        fijarArrozCrudo() {
          this.avisoTransformar('El arroz crudo se reparte desde cada tipo (blanco, verde, pato…). El tope es el stock de hoja del arroz crudo.');
        },


        tipoArrozDestino(d) {
          if (this.esArrozPorcion(d)) return 'cocido';
          const row = d && this.filaReal(d.id);
          return row && (row.tieneCocido || row.soloCocido) ? 'cocido' : 'crudo';
        },

        esArrozPorcion(d) {
          const id = d && d.id ? d.id : d;
          return id === 'arroz_blanco' || id === 'arroz_verde';
        },

        esArrozDescarga(d) {
          const id = d && d.id ? d.id : d;
          return id === 'arroz_beata' || id === 'arroz_rio_lindo';
        },

        sectorArrozDescarga(d) {
          const id = d && d.id ? d.id : d;
          if (id === 'arroz_beata') return 'Beata';
          if (id === 'arroz_rio_lindo') return 'Rio Lindo';
          return '';
        },

        kgDescargaArroz(d) {
          const id = d && d.id ? d.id : d;
          const clave = this.claveDeFila[id];
          const sector = this.sectorArrozDescarga(id);
          if (!clave || !sector) return 0;
          const tipo = this.tipoArrozDestino({ id: id });
          const total = (this.movimientosPeriodo || []).reduce((a, m) => {
            if (!m || m.rubro !== clave || m.clase !== 'egreso') return a;
            if ((m.tipoProducto || 'crudo') !== tipo) return a;
            if (String(m.motivo || '').indexOf('Venta manual') !== 0) return a;
            if (this.sectorDeMotivo(m.motivo) !== sector) return a;
            return a + (Number(m.cantidad) || 0);
          }, 0);
          return Math.max(0, this.redondear3(total));
        },

        ajustarVentaManualArroz(d, deltaKg, motivo) {
          const row = this.filaReal(d.id);
          const clave = row && this.claveDeFila[row.id];
          if (!row || !clave) return false;
          const tipo = this.tipoArrozDestino(d);
          const delta = this.redondear3(deltaKg);
          if (!delta) return false;
          if (delta > 0) {
            const stock = this.redondear3(this.calcSaldoTipo(row, tipo));
            if (stock + 0.0001 < delta) {
              return this.avisoTransformar('Aviso ámbar: ' + row.nombre + ' no tiene ' + this.formatNum(delta) + ' kg para descargar.');
            }
          }
          const campo = this.campoTipo('venta', tipo);
          row[campo] = this.redondear3((Number(row[campo]) || 0) + delta);
          row[tipo] = Math.max(0, this.calcSaldoTipo(row, tipo));
          const mov = {
            rubro: clave,
            clase: 'egreso',
            tipoProducto: tipo,
            cantidad: delta,
            motivo: motivo,
            lote: this.loteVentaManual(),
            fecha: new Date().toISOString(),
            nombre: row.nombre
          };
          this.anotarMovs([mov]);
          this.pulseRowTotal(row.id);
          this.encolarMovimientos([mov]);
          return true;
        },

        fijarDescargaArroz(campo, valor) {
          const d = this.destinosArroz().find((x) => x.campo === campo);
          if (!d || !this.esArrozDescarga(d)) return false;
          const factor = Number(this.config[d.factorKey]) || 1;
          const actual = this.kgDescargaArroz(d);
          const next = Math.max(0, this.redondear3(Number(valor) || 0));
          const deltaKg = this.redondear3(next - actual);
          if (!deltaKg) return false;
          const deltaCrudo = this.redondear3(deltaKg / factor);
          const motivo = 'Venta manual · ' + this.sectorArrozDescarga(d);
          const crudoObjetivo = this.redondear3(this.arrozHacia(d) + deltaCrudo);
          if (deltaKg < 0) {
            if (!this.ajustarVentaManualArroz(d, deltaKg, motivo)) return false;
            if (!this.fijarArrozDestino(campo, crudoObjetivo)) {
              this.ajustarVentaManualArroz(d, -deltaKg, motivo);
              return false;
            }
            return true;
          }
          if (!this.fijarArrozDestino(campo, crudoObjetivo)) return false;
          if (!this.ajustarVentaManualArroz(d, deltaKg, motivo)) {
            this.fijarArrozDestino(campo, this.redondear3(crudoObjetivo - deltaCrudo));
            return false;
          }
          return true;
        },

        prepararTecladoTransformar(ev) {
          const el = ev && ev.target;
          if (!el?.matches?.('input[type="number"]:enabled:not([readonly])')) return false;
          el.inputMode = 'none';
          el.setAttribute('aria-haspopup', 'dialog');
          el.setAttribute('aria-keyshortcuts', 'Alt+ArrowDown');
          return true;
        },

        abrirTecladoTransformar(ev) {
          const dialogo = this.$refs.dialogoTecladoTransformar;
          if (ev.defaultPrevented || dialogo.open || !this.prepararTecladoTransformar(ev)) return;
          ev.preventDefault();
          const el = ev.target;
          campoTecladoTransformar = el;
          const formula = this.formulaTeclado(el);
          const escrito = el.value || el.dataset.ceroAntesDeEditar || '';
          this.tecladoTransformar = {
            etiqueta: el.getAttribute('aria-label') || el.labels?.[0]?.textContent.trim() || el.title || 'Editar cantidad',
            etiquetaMonto: formula?.conversion ? 'Pechos' : (formula?.panceta === 'tiras' ? 'Tiras' : (formula?.panceta === 'piezas' ? 'Piezas' : (formula ? el.dataset.etiquetaMonto || formula.tipo : 'Cantidad'))),
            cantidad: formula?.conversion
              ? String(this.redondear3((Number(escrito) || 0) / formula.conversion))
              : (formula?.ingresoStock ? String(formula.cantidad) : escrito),
            decimales: !formula?.conversion && el.step !== '1',
            error: '',
            formula,
            motivo: ''
          };
          const entrada = this.$refs.valorTecladoTransformar;
          entrada.value = this.tecladoTransformar.cantidad;
          dialogo.showModal();
          entrada.select();
        },

        // El teclado de un cuadro Transformar o Ingreso muestra Stock + monto = Total.
        // El monto es lo que se escribe: en Transformar es la transformación y en Ingreso es el ingreso.
        // Desde el stock, se edita la misma cantidad del período que en el campo de ingreso.
        // En Transformar se ajusta lo transformado que todavía está disponible.
        formulaTeclado(el) {
          const datos = (el && el.dataset) || {};
          if (datos.stockIngreso) {
            const f = this.formulaIngreso('directo|' + datos.stockIngreso);
            return f ? { tipo: 'Ingreso', stock: f.stock, cantidad: f.ya, ingresoStock: datos.stockIngreso } : null;
          }
          if (datos.panceta === 'tiras' || datos.panceta === 'piezas') {
            const tiras = datos.panceta === 'tiras';
            return {
              tipo: 'Transformar',
              panceta: datos.panceta,
              resta: tiras,
              stock: this.stockCuadro(tiras ? 'tira_panceta' : 'trozo_panceta', 'cocido')
            };
          }
          if (datos.formula) {
            const f = this.formulaTransformar(datos.formula);
            if (!f.fijar) return null;
            // 1 pecho escrito en el teclado son 4 sándwiches. El cuadro de ingreso no convierte.
            if (datos.formula === 'hijo|pechuga|sandwich') return { tipo: 'Transformar', stock: f.stock, conversion: this.factorSandwichPorPecho() };
            return { tipo: 'Transformar', stock: f.stock };
          }
          if (datos.ingreso) {
            const f = this.formulaIngreso(datos.ingreso);
            return f ? { tipo: 'Ingreso', stock: f.stock } : null;
          }
          if (datos.ingresoTabla) {
            const [id, tipo] = String(datos.ingresoTabla).split('|');
            const row = this.filaReal(id);
            const stock = row ? Math.max(0, this.valorTipo(row, 'saldoAnterior', tipo || 'crudo')) : 0;
            return { tipo: 'Ingreso', stock, tabla: true };
          }
          return null;
        },

        totalTecladoTransformar() {
          const f = this.tecladoTransformar.formula;
          if (!f) return 0;
          const n = Number(String(this.tecladoTransformar.cantidad || '').trim().replace(',', '.'));
          const monto = (Number.isFinite(n) ? n : 0) * (f.conversion || 1);
          return this.redondear3(f.resta ? f.stock - monto : f.stock + monto);
        },

        cerrarTecladoTransformar() {
          campoTecladoTransformar = null;
          this.$refs.dialogoTecladoTransformar.close();
        },

        pulsarTeclaTransformar(tecla, ev) {
          const campo = campoTecladoTransformar;
          if (!campo) return;
          const entrada = this.$refs.valorTecladoTransformar;
          const valor = entrada.value;
          const min = campo.min === '' ? -Infinity : Number(campo.min);
          const max = campo.max === '' ? Infinity : Number(campo.max);
          let inicio = entrada.selectionStart;
          let fin = entrada.selectionEnd;
          let nuevo;
          if (tecla === '+' || tecla === '−') {
            const paso = Number(campo.step) || 1;
            const actual = Number(valor.replace(',', '.')) || 0;
            const ajustado = actual + (tecla === '+' ? paso : -paso);
            nuevo = String(Math.min(max, Math.max(min, this.redondear3(ajustado))));
            inicio = 0;
            fin = nuevo.length;
          } else {
            const borrar = tecla === '⌫';
            if (borrar && inicio === fin) inicio = Math.max(0, inicio - 1);
            nuevo = valor.slice(0, inicio) + (borrar ? '' : tecla) + valor.slice(fin);
            if (!/^-?\d*(?:[.,]\d*)?$/.test(nuevo)) return;
            inicio += borrar ? 0 : 1;
            fin = inicio;
          }
          this.tecladoTransformar.cantidad = nuevo;
          this.tecladoTransformar.error = '';
          entrada.value = nuevo;
          if (ev.detail > 0) entrada.focus({ preventScroll: true });
          entrada.setSelectionRange(inicio, fin);
          this.sonarVenta('tecla');
        },

        aplicarTecladoTransformar() {
          const el = campoTecladoTransformar;
          if (!el || !el.isConnected) return this.cerrarTecladoTransformar();
          const texto = this.tecladoTransformar.cantidad.trim().replace(',', '.');
          const valor = Number(texto);
          const formula = this.tecladoTransformar.formula;
          if (this.tecladoTransformar.descargaCorte) {
            const corte = this.tecladoTransformar.descargaCorte;
            const max = el.max === '' ? Infinity : Number(el.max);
            if (texto === '') {
              this.descargaSector[corte] = 0;
              return this.cerrarTecladoTransformar();
            }
            if (!/^(?:\d+\.?\d*|\.\d+)$/.test(texto) || !Number.isFinite(valor) || valor < 0 || valor - max > 0.0001) {
              this.tecladoTransformar.error = 'Ingresa una cantidad entre 0 y ' + this.formatNum(max) + '.';
              return;
            }
            this.descargaSector[corte] = this.redondear3(Math.min(valor, max));
            return this.cerrarTecladoTransformar();
          }
          const nota = (formula?.tipo === 'Ingreso' || formula?.cierre) ? this.limpiarNotaIngreso(this.tecladoTransformar.motivo) : '';
          if (formula?.saldoReal) {
            if (!/^-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(texto) || !Number.isFinite(valor) || valor < 0) {
              this.tecladoTransformar.error = 'Ingresa una cantidad válida.';
              return;
            }
            const destino = formula.saldoReal;
            this.cerrarTecladoTransformar();
            this.registrarSaldoReal(destino.id, destino.tipo, valor, nota);
            return;
          }
          if (formula?.conversion && (!Number.isInteger(valor) || valor < 0)) {
            this.tecladoTransformar.error = 'Escribe pechos enteros. 1 pecho = ' + formula.conversion + ' sándwiches.';
            return;
          }
          if (formula?.panceta === 'tiras' && valor > formula.stock + 0.0001) {
            this.tecladoTransformar.error = 'No hay tantas tiras cocidas. Quedan ' + this.formatNum(Math.max(0, formula.stock)) + '.';
            return;
          }
          if (formula?.panceta === 'piezas' && !(this.tirasUsadasHoy() > 0)) {
            this.tecladoTransformar.error = 'Indica primero cuántas tiras cocidas se transforman.';
            return;
          }
          const aplicado = formula?.conversion ? this.redondear3(valor * formula.conversion) : valor;
          const actual = formula?.ingresoStock ? formula.cantidad : (el.value || el.dataset.ceroAntesDeEditar);
          if (texto !== '' && Number(actual) === aplicado) return this.cerrarTecladoTransformar();
          if (!/^-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(texto) || !Number.isFinite(valor)
            || (el.min !== '' && valor < Number(el.min)) || (el.max !== '' && aplicado > Number(el.max))
            || (!formula?.conversion && el.step === '1' && !Number.isInteger(valor))) {
            this.tecladoTransformar.error = 'Ingresa una cantidad válida.';
            return;
          }
          this.cerrarTecladoTransformar();
          this.motivoIngresoPendiente = nota;
          try {
            if (formula?.ingresoStock) {
              const [id, tipo] = formula.ingresoStock.split('|');
              const ctx = this.contextoIngresoDirecto(id, tipo);
              if (ctx) this.fijarIngresoDirectoPeriodo(ctx, valor);
              return;
            }
            el.value = String(aplicado);
            el.dispatchEvent(new Event('input', { bubbles: true }));
            el.dispatchEvent(new Event('change', { bubbles: true }));
          } finally {
            this.motivoIngresoPendiente = '';
          }
        },

        vaciarSiCero(ev) {
          const el = ev && ev.target;
          if (el && el.value !== '' && Number(el.value) === 0) {
            el.dataset.ceroAntesDeEditar = el.value;
            el.value = '';
          }
        },

        esNumeroTransformar(el) {
          return !!(el && el.matches && el.matches('.caja-stock-step input[type="number"], .ingreso-panel input[type="number"], .arroz-caja input[type="number"], .tf-formula input[type="number"], input.paso-num'));
        },

        prepararNumeroTransformar(ev) {
          if (!this.esNumeroTransformar(ev && ev.target)) return;
          if (ev.type === 'focusin') ev.target.dataset.valorAlEnfocar = ev.target.value;
          this.vaciarSiCero(ev);
          this.ajustarCajaDigitos(ev.target);
        },

        restaurarCeroTransformar(ev) {
          const el = ev && ev.target;
          if (!this.esNumeroTransformar(el)) return;
          if (el.value === '' && el.dataset.ceroAntesDeEditar !== undefined) {
            el.value = el.dataset.ceroAntesDeEditar;
          }
          delete el.dataset.ceroAntesDeEditar;
          delete el.dataset.valorAlEnfocar;
          this.ajustarCajaDigitos(el);
        },

        ignorarIngresoVacio(ev) {
          const el = ev && ev.target;
          if (!this.esNumeroTransformar(el) || el.value !== '' || el.dataset.ceroAntesDeEditar === undefined) return;
          // Un cero escrito para borrar un ingreso existente sí debe llegar al setter.
          if (el.dataset.valorAlEnfocar !== undefined && Number(el.dataset.valorAlEnfocar) !== 0) return;
          // Abrir un cero y salir sin escribir no guarda un movimiento de inventario.
          ev.stopPropagation();
          this.restaurarCeroTransformar(ev);
        },

        stockAnteriorArroz(d) {
          const id = d && d.id ? d.id : d;
          const row = this.filaReal(id);
          if (!row) return 0;
          const tipo = this.tipoArrozDestino({ id: id });
          return Math.max(0, this.redondear3(this.valorTipo(row, 'saldoAnterior', tipo)));
        },

        ingresoTransformaArroz(d) {
          return this.ingresadoHoy(d.id, this.motivoDesde('arroz'));
        },

        totalPorcionesArroz(d) {
          const row = d && this.filaReal(d.id);
          return row ? this.calcIngresoTotalTipo(row, this.tipoArrozDestino(d)) : 0;
        },

        ventaPorcionesArroz(d) {
          const id = d && d.id ? d.id : d;
          const row = this.filaReal(id);
          if (!row || !this.esArrozPorcion(id)) return 0;
          return Math.max(0, this.redondear3(this.ventaNetaTipo(row, this.tipoArrozDestino({ id: id }))));
        },

        saldoPorcionesArroz(d) {
          return this.stockCuadro(d.id, this.tipoArrozDestino(d));
        },

        ajustePorcionesArroz(d) {
          const row = d && this.filaReal(d.id);
          return row ? this.redondear3(this.valorTipo(row, 'correccion', this.tipoArrozDestino(d))) : 0;
        },

        textoKgArroz(d, porciones) {
          return this.formatNum(this.kgDeArroz(d, porciones)) + ' kg';
        },

        // En Transformar, arroz blanco y verde se llenan en kg. La hoja sigue guardando porciones:
        // porciones = kg × factor. Debajo de cada cuadro se ven las porciones.
        factorArroz(d) {
          return Number(d && this.config[d.factorKey]) || 1;
        },

        kgDeArroz(d, porciones) {
          return this.redondear3((Number(porciones) || 0) / this.factorArroz(d));
        },

        porcionesDeKgArroz(d, kg) {
          return this.redondear3(this.redondear3(kg) * this.factorArroz(d));
        },

        textoPorcionesArroz(d, porciones) {
          return this.formatNum(this.redondear3(Number(porciones) || 0)) + ' p';
        },

        // Lee el kg escrito. null si está vacío o no es un número válido.
        leerKgArroz(valor) {
          const texto = String(valor == null ? '' : valor).trim();
          const n = Number(texto);
          if (texto === '' || !Number.isFinite(n) || n < 0) return null;
          return this.redondear3(n);
        },

        fijarStockAnteriorArrozKg(d, valor) {
          const kg = this.leerKgArroz(valor);
          // Volver a escribir el kg que ya se ve no crea un movimiento por redondeo.
          if (kg === null || kg === this.kgDeArroz(d, this.stockAnteriorArroz(d))) return false;
          return this.fijarStockAnteriorArroz(d, this.porcionesDeKgArroz(d, kg));
        },

        fijarIngresoArrozKg(campo, valor) {
          const d = this.destinosArroz().find((x) => x.campo === campo);
          const kg = this.leerKgArroz(valor);
          if (!d || kg === null || kg === this.kgDeArroz(d, this.ingresoTransformaArroz(d))) return false;
          return this.fijarIngresoArrozPorciones(campo, this.porcionesDeKgArroz(d, kg));
        },

        registrarIngresoArrozKg(d, el) {
          if (!d || !el) return false;
          const tipo = this.tipoArrozDestino(d);
          const anterior = this.ingresoDirectoPeriodo(d.id, tipo);
          const kg = this.leerKgArroz(el.value);
          let guardado = false;
          if (kg !== null && kg !== this.kgDeArroz(d, anterior)) {
            const ctx = this.contextoIngresoDirecto(d.id, tipo);
            if (!ctx) return this.avisoTransformar('Este producto no tiene una fila de inventario para recibir el ingreso.');
            const cambio = this.redondear3(this.porcionesDeKgArroz(d, kg) - anterior);
            guardado = !!cambio && this.aplicarVariacionIngreso(ctx, cambio, 0);
          }
          el.value = String(this.kgDeArroz(d, this.ingresoDirectoPeriodo(d.id, tipo)));
          if (el.dataset) {
            el.dataset.valorAlEnfocar = el.value;
            delete el.dataset.ceroAntesDeEditar;
          }
          this.ajustarCajaDigitos(el);
          return guardado;
        },

        // Cuadros de arroz blanco y verde según Configuración → Tabla → "De porciones a kg".
        // Con kg: el número grande es kg y abajo van las porciones. Sin kg: al revés, como antes.
        unidadCuadroArroz() {
          return this.arrozEnKg ? 'kg' : 'p';
        },

        valorCuadroArroz(d, porciones) {
          return this.arrozEnKg ? this.kgDeArroz(d, porciones) : this.redondear3(Number(porciones) || 0);
        },

        textoBajoCuadroArroz(d, porciones) {
          return this.arrozEnKg ? this.textoPorcionesArroz(d, porciones) : this.textoKgArroz(d, porciones);
        },

        fijarStockAnteriorArrozCuadro(d, valor) {
          return this.arrozEnKg ? this.fijarStockAnteriorArrozKg(d, valor) : this.fijarStockAnteriorArroz(d, valor);
        },

        fijarIngresoArrozCuadro(campo, valor) {
          return this.arrozEnKg ? this.fijarIngresoArrozKg(campo, valor) : this.fijarIngresoArrozPorciones(campo, valor);
        },

        registrarIngresoArrozCuadro(d, el) {
          return this.arrozEnKg ? this.registrarIngresoArrozKg(d, el) : this.registrarIngresoDirecto(d.id, this.tipoArrozDestino(d), el);
        },

        // ===== Cuadro Stock + Transformar = Total (el modelo del arroz blanco en un solo cuadro) =====
        // Transformar muestra cuánto de lo producido en el período queda disponible.
        // Las salidas reducen Stock primero y, al agotarlo, reducen Transformar.
        indiceFormulaTransformar() {
          const lista = this.movimientosPeriodo || [];
          const cache = this._idxFormulaTransformar;
          if (cache && cache.lista === lista && cache.len === lista.length) return cache.map;
          const map = new Map();
          for (let i = 0; i < lista.length; i++) {
            const m = lista[i];
            if (!m || m.clase !== 'ingreso') continue;
            const key = m.rubro + '|' + (m.tipoProducto || 'crudo');
            let arr = map.get(key);
            if (!arr) { arr = []; map.set(key, arr); }
            arr.push({ motivo: String(m.motivo || ''), cantidad: Number(m.cantidad) || 0,
              nombre: m.nombre, paseRevertido: m.paseRevertido, reviertePase: m.reviertePase });
          }
          this._idxFormulaTransformar = { lista, len: lista.length, map };
          return map;
        },

        sumaFormulaTransformar(rowId, tipo, acepta) {
          const clave = this.claveDeFila[rowId];
          const lista = clave ? (this.indiceFormulaTransformar().get(clave + '|' + tipo) || []) : [];
          let total = 0;
          for (let i = 0; i < lista.length; i++) if (acepta(lista[i].motivo, lista[i])) total += lista[i].cantidad;
          return this.redondear3(total);
        },

        // Pases Crudo ↔ Cocido que llegaron a este tipo, netos. Se cuenta solo la entrada «Pasa de …»:
        // la salida a veces viene guardada y a veces la arma el servidor, así nunca se cuenta dos veces.
        paseNetoHacia(row, tipo, corte) {
          const otro = tipo === 'cocido' ? 'crudo' : 'cocido';
          const delCorte = (m) => !corte || this.motivoEsCorte(m, corte);
          const entra = this.sumaFormulaTransformar(row.id, tipo, (m) => m.indexOf('Pasa de ' + otro + ' ') === 0 && delCorte(m));
          const sale = this.sumaFormulaTransformar(row.id, otro, (m) => m.indexOf('Pasa de ' + tipo + ' ') === 0 && delCorte(m));
          return this.redondear3(entra - sale);
        },

        // clave: 'filete', 'hijo|<padre>|<plato>', 'octavo|<corte>', 'platoOctavo|<plato>|<corte>|<tipo>',
        // 'octavoSector|<sector>|<corte>', 'cocido|<producto>', 'tira', 'mapa|<mapa>|<clave del corte>', 'arroz|<campo>'.
        // stock y transformado reparten el saldo disponible del cuadro.
        // El rojo avisa solo cuando no hay nada: Stock 0 + Transformar 12 sigue siendo stock.
        formulaSinStock(ft, monto) {
          if (!ft) return true;
          const transformado = monto === null || monto === undefined ? ft.transformado : monto;
          return this.redondear3((Number(ft.stock) || 0) + (Number(transformado) || 0)) <= 0;
        },

        extraTransformacionVinculada(row) {
          const info = row && this.faltantesTransformacion().get(row.id);
          return info ? info.unidades : 0;
        },

        // Destinos que recibieron «Sale de / Viene de» este producto y el origen no tiene el pase.
        // Pollo fresco y pato fresco solo descuentan si la opción de Tabla está marcada.
        faltantesTransformacion() {
          const lista = this.movimientosPeriodo || [];
          const firma = [
            this.frescoTransformadoEnCero ? '1' : '0',
            Number(this.config && this.config.factorFiletesPorPechuga) || 0,
            Number(this.config && this.config.factorFiletesPorPierna) || 0,
            Number(this.config && this.config.factorPechugasPorFresco) || 0,
            Number(this.config && this.config.factorPiernasPorFresco) || 0
          ].join('|');
          const cache = this._faltantesTrans;
          if (cache && cache.lista === lista && cache.firma === firma) return cache.map;
          if (this._armandoFaltantes) return new Map();
          this._armandoFaltantes = true;
          try {
            const map = this.calcularFaltantesTransformacion(lista);
            this._faltantesTrans = { lista, firma, map };
            return map;
          } finally {
            this._armandoFaltantes = false;
          }
        },

        calcularFaltantesTransformacion(lista) {
          const recibos = new Map();
          for (const m of lista) {
            if (!m || m.clase !== 'ingreso' || !m.rubro) continue;
            const n = Number(m.cantidad) || 0;
            if (!n) continue;
            const concepto = this.norm(String(m.motivo || '').split(' · ')[0]);
            let origenNombre = '';
            if (concepto.indexOf('sale de ') === 0) origenNombre = concepto.slice('sale de '.length);
            else if (concepto.indexOf('viene de ') === 0) origenNombre = concepto.slice('viene de '.length);
            else continue;
            let bag = recibos.get(origenNombre);
            if (!bag) { bag = new Map(); recibos.set(origenNombre, bag); }
            bag.set(m.rubro, this.redondear3((bag.get(m.rubro) || 0) + n));
          }
          const out = new Map();
          const sumar = (row, parte) => {
            if (!(parte.unidades > 0)) return;
            let acc = out.get(row.id);
            if (!acc) { acc = { unidades: 0, partes: [] }; out.set(row.id, acc); }
            acc.unidades = this.redondear3(acc.unidades + parte.unidades);
            acc.partes.push(parte);
          };
          for (const row of this.rows || []) {
            const bag = recibos.get(this.norm(row.nombre));
            if (!bag) continue;
            const fresco = row.id === 'pollo_fresco' || row.id === 'pato_fresco';
            if (fresco) {
              if (!this.frescoTransformadoEnCero) continue;
              const cortes = this.cortesDeFrescoTransformado(row);
              let implied = 0;
              let fecha = 0;
              for (const corte of cortes) {
                const hijo = this.filaReal(corte.id);
                const clave = hijo && this.claveDeFila[hijo.id];
                const recibido = clave ? (bag.get(clave) || 0) : 0;
                if (!(corte.factor > 0) || recibido <= 0) continue;
                implied = Math.max(implied, this.redondear3(recibido / corte.factor));
              }
              const ya = this.transformadoHoy(row.id, row.id === 'pollo_fresco' ? 'Pasa a piezas' : 'Pasa a cortes');
              const extra = this.redondear3(Math.max(0, implied - ya));
              sumar(row, { nombre: row.id === 'pollo_fresco' ? 'Pecho y Pierna' : 'Pecho y Pierna de pato', unidades: extra, fecha });
              continue;
            }
            if (row.id === 'arroz' || row.id === 'arroz_blanco' || row.id === 'arroz_verde' || row.id === 'arroz_beata') continue;
            for (const [rubro, recibido] of bag) {
              if (!(recibido > 0)) continue;
              const hijo = this.filaPorClave(rubro);
              if (!hijo || hijo.id === row.id) continue;
              const factor = this.factorDesdeOrigen(row.id, hijo.id);
              if (!(factor > 0)) continue;
              let unidades = this.redondear3(recibido / factor);
              let ya = this.redondear3(this.yaPasoHacia(row.id, hijo.id) + this.paseMasivoYaContado(row.id, hijo.id));
              if (this.esPiezaPolloEntera(row.id)) {
                unidades = Math.floor(unidades + 1e-9);
                ya = Math.floor(ya + 1e-9);
              }
              const extra = this.redondear3(Math.max(0, unidades - ya));
              sumar(row, { nombre: hijo.nombre, unidades: extra, fecha: 0 });
            }
          }
          return out;
        },

        cortesDeFrescoTransformado(row) {
          if (row.id === 'pollo_fresco') {
            return [
              { id: 'pechuga', factor: Number(this.config.factorPechugasPorFresco) || 2 },
              { id: 'pierna', factor: Number(this.config.factorPiernasPorFresco) || 2 }
            ];
          }
          const mapa = this.mapaPatoFresco && this.mapaPatoFresco();
          const cortes = mapa ? this.cortesDeOrigen(mapa).filter((c) => Number(c.factor) > 0) : [];
          if (cortes.length) return cortes.map((c) => ({ id: this.idDeClave(c.clave), factor: Number(c.factor) || 0 }));
          return [{ id: 'pechuga_pato', factor: 2 }, { id: 'pierna_pato', factor: 2 }];
        },

        factorDesdeOrigen(origenId, destinoId) {
          if (origenId === 'pechuga' && destinoId === 'sandwich') return this.factorSandwichPorPecho();
          if (origenId === 'pechuga' && destinoId === 'filete') return Number(this.config.factorFiletesPorPechuga) || 1;
          if (origenId === 'pierna' && destinoId === 'filete') {
            const f = Number(this.config.factorFiletesPorPierna);
            return f > 0 ? f : 0;
          }
          if ((origenId === 'pechuga' || origenId === 'pierna') && destinoId === 'octavo_pollo') return this.factorOctavosPorPieza();
          if (origenId === 'panceta' && destinoId === 'tira_panceta') return 6;
          if (origenId === 'tira_panceta' && destinoId === 'trozo_panceta') return 0;
          if (origenId === 'arroz') return 0;
          return 1;
        },

        // «Pasa a Arroz con pollo · pierna» cuenta como pase hacia ese plato.
        yaPasoHacia(origenId, destinoId) {
          const clave = this.claveDeFila[origenId];
          const prefijo = this.norm(this.motivoHacia(destinoId));
          if (!clave || !prefijo) return 0;
          let total = 0;
          for (const m of this.movimientosPeriodo || []) {
            if (!m || m.clase !== 'ingreso' || m.rubro !== clave) continue;
            const concepto = this.norm(String(m.motivo || '').split(' · ')[0]);
            if (concepto !== prefijo) continue;
            total -= Number(m.cantidad) || 0;
          }
          return this.redondear3(total);
        },

        paseMasivoYaContado(origenId, destinoId) {
          if (origenId === 'panceta' && destinoId === 'tira_panceta') return this.transformadoHoy(origenId, 'Pasa a tiras');
          if (origenId === 'tira_panceta' && destinoId === 'trozo_panceta') return this.transformadoHoy(origenId, 'Pasa a trozos');
          if (origenId === 'pescado_entero' && destinoId === 'pieza_pescado') return this.transformadoHoy(origenId, 'Pasa a piezas');
          if (origenId === 'pota' && destinoId === 'pieza_pota') return this.transformadoHoy(origenId, 'Pasa a piezas');
          return 0;
        },

        formulaTransformar(clave) {
          const [tipoCuadro, a, b, c] = String(clave || '').split('|');
          const vacio = { stock: 0, transformado: 0, fijar: null, paso: 'any', entero: false, sr: null, srId: '', srTipo: 'crudo' };
          const fila = (id) => {
            const row = this.filaReal(this.filaIdDePlatoTransformar(id) || id);
            return row && this.claveDeFila[row.id] ? row : null;
          };
          const igual = (motivo) => (m) => m === motivo;
          const cuadro = (actual, t, fijar, paso, entero, srRow, srTipo) => {
            const disponible = Math.max(0, this.redondear3(actual));
            const transformado = Math.min(disponible, Math.max(0, this.redondear3(t)));
            const tipoSr = srTipo === 'cocido' ? 'cocido' : 'crudo';
            return {
              stock: this.redondear3(disponible - transformado),
              transformado,
              fijar,
              paso: paso || 'any',
              entero: !!entero,
              sr: srRow ? this.saldoRealTipo(srRow, tipoSr) : null,
              srId: srRow ? srRow.id : '',
              srTipo: tipoSr
            };
          };

          if (tipoCuadro === 'filete') {
            const row = fila('filete');
            if (!row) return vacio;
            const t = this.sumaFormulaTransformar(row.id, 'crudo', igual(this.motivoDesde('pechuga')));
            return cuadro(this.stockCuadro('filete', 'crudo'), t,
              (delta) => this.fijarStockFilete(this.redondear3(this.stockCuadro('filete', 'crudo') + delta)), undefined, false, row, 'crudo');
          }
          if (tipoCuadro === 'hijo') {
            const row = fila(b);
            if (!row || !this.filaReal(a)) return vacio;
            const tipo = row.soloCocido ? 'cocido' : 'crudo';
            const acepta = igual(this.motivoDesde(a));
            const anterior = row.id === 'sandwich' ? this.sumaFormulaTransformar(row.id, 'crudo', acepta) : 0;
            const t = this.redondear3(this.sumaFormulaTransformar(row.id, tipo, acepta) + anterior);
            return cuadro(this.stockCuadro(row.id, tipo), t, (delta) => this.moverIngresoPlato(a, b, 'crudo', delta), '1', true, row, tipo);
          }
          if (tipoCuadro === 'octavo') {
            const row = fila('octavo_pollo');
            if (!row) return vacio;
            const corte = a === 'piernas' ? 'piernas' : 'pechugas';
            const t = this.sumaFormulaTransformar(row.id, 'crudo', igual(this.motivoDesde(corte === 'piernas' ? 'pierna' : 'pechuga')));
            return cuadro(this.octavosStockCorte(corte), t,
              (delta) => this.fijarOctavosStock(corte, this.octavosStockCorte(corte) + delta), '1', true, row, 'crudo');
          }
          if (tipoCuadro === 'platoOctavo') {
            const row = fila(a);
            if (!row) return vacio;
            const corte = b === 'piernas' ? 'piernas' : 'pechugas';
            const tipo = c === 'cocido' ? 'cocido' : 'crudo';
            if (!this.tiposDe(row).includes(tipo)) return vacio;
            const marca = this.marcaCorte(corte);
            const delOctavo = igual(this.motivoDesde('octavo_pollo') + ' · ' + marca);
            const registrado = row.octavoTransformado?.[tipo]?.[marca];
            const t = row.soloCocido
              ? (registrado ?? this.sumaFormulaTransformar(row.id, 'crudo', delOctavo) + this.sumaFormulaTransformar(row.id, 'cocido', delOctavo))
              : tipo === 'cocido'
              ? this.paseNetoHacia(row, 'cocido', corte)
              : (registrado ?? this.sumaFormulaTransformar(row.id, 'crudo', delOctavo));
            return cuadro(this.stockOctavoPlato(a, corte, tipo), t,
              (delta) => this.fijarOctavoPlato(a, corte, tipo, this.redondear3(this.stockOctavoPlato(a, corte, tipo) + delta)), undefined, false, row, tipo);
          }
          if (tipoCuadro === 'octavoSector') {
            const destino = this.destinosOctavoExtra().find((d) => d.id === a);
            if (!destino || !fila('octavo_pollo') || (b !== 'pechugas' && b !== 'piernas')) return vacio;
            const actual = this.octavosEnDestino(a, b);
            const t = this.octavosTransformadosDestino(destino, b, actual);
            return cuadro(actual, t, (delta) => this.moverOctavosDestino(destino, b, delta), '1', true);
          }
          if (tipoCuadro === 'cocido') {
            const row = fila(a);
            if (!row) return vacio;
            // Sin cocido activo el cuadro solo muestra el stock: no hay de dónde pasar.
            const pase = row.tieneCocido && this.tienePaseCocido(row.id);
            return cuadro(this.stockCuadro(row.id, 'cocido'), pase ? this.paseNetoHacia(row, 'cocido') : 0,
              pase ? (delta) => this.pasarCrudoACocido(a, delta) : null, undefined, false, row, 'cocido');
          }
          if (tipoCuadro === 'tira') {
            const row = fila('tira_panceta');
            if (!row) return vacio;
            const t = this.sumaFormulaTransformar(row.id, 'crudo', igual(this.motivoDesde('panceta')));
            // 1 panceta = 6 tiras: se pasan pancetas enteras, como en «Pancetas a tiras».
            return cuadro(this.stockCuadro('tira_panceta', 'crudo'), t, (delta) => {
              const pancetas = Math.round(delta / 6);
              return pancetas ? this.fijarPancetasSalen(this.pancetasHoy() + pancetas) : false;
            }, '6', true, row, 'crudo');
          }
          if (tipoCuadro === 'mapa') {
            const mapa = this.mapasSueltos().find((m) => m.id === a);
            const corteDef = mapa && mapa.tipo !== 'directo' ? this.cortesDeOrigen(mapa).find((x) => x.clave === b) : null;
            const factor = Number(corteDef && corteDef.factor) || 0;
            const row = corteDef ? fila(this.idDeClave(corteDef.clave)) : null;
            if (!row || !(factor > 0)) return vacio;
            const t = this.sumaFormulaTransformar(row.id, 'crudo', igual(this.motivoDesde(this.idDeClave(mapa.origen.clave))));
            // Se pasan unidades enteras del origen (1 pato = factor piezas), como en su Transformar.
            return cuadro(this.stockCuadro(row.id, 'crudo'), t, (delta) => {
              const unidades = Math.round(delta / factor);
              return unidades ? this.fijarOrigenMapa(mapa, this.origenMapa(mapa.id) + unidades) : false;
            }, String(factor), true, row, 'crudo');
          }
          if (tipoCuadro === 'arroz') {
            // Arroz blanco y verde, en la unidad de su cuadro (kg o porciones). Su Transformar guarda el total del período.
            const d = this.destinosArroz().find((x) => x.campo === a);
            if (!d || !this.esArrozPorcion(d)) return vacio;
            const t = this.valorCuadroArroz(d, this.ingresoTransformaArroz(d));
            const row = fila(d.id);
            return cuadro(this.valorCuadroArroz(d, this.saldoPorcionesArroz(d)), t,
              (delta) => this.fijarIngresoArrozCuadro(d.campo, this.redondear3(t + delta)), undefined, false, row, this.tipoArrozDestino(d));
          }
          return vacio;
        },

        // Lo mismo para un cuadro de Ingreso: lo que se escribe es el ingreso del período (el cuadro guarda
        // ese total) y Stock es lo que había sin él. ya: lo ingresado en el período.
        // clave: 'directo|<producto>|<tipo>|<corte>|<sector>' o 'arroz|<campo>'.
        formulaIngreso(clave) {
          const [tipoCuadro, id, tipo, corte, sector] = String(clave || '').split('|');
          if (tipoCuadro === 'arroz') {
            const d = this.destinosArroz().find((x) => x.campo === id);
            if (!d || !this.esArrozPorcion(d)) return null;
            const ya = this.valorCuadroArroz(d, this.ingresoDirectoPeriodo(d.id, this.tipoArrozDestino(d)));
            return { stock: this.redondear3(Math.max(0, this.valorCuadroArroz(d, this.saldoPorcionesArroz(d))) - ya), ya };
          }
          // Beata, Personal, Evento y Rio Lindo apartan octavos: no es stock que entra.
          if (tipoCuadro !== 'directo' || sector) return null;
          const ctx = this.contextoIngresoDirecto(id, tipo, corte || undefined);
          if (!ctx) return null;
          // El mismo stock que usa el cuadro de stock con ingreso (fijarStockConIngreso).
          const stock = !corte ? this.stockCuadro(ctx.row.id, ctx.tipo)
            : (ctx.row.id === 'octavo_pollo' ? this.octavosStockCorte(corte) : this.stockOctavoPlato(id, corte, ctx.tipo));
          const ya = this.ingresoDirectoPeriodo(id, tipo, corte || undefined);
          return { stock: this.redondear3(Math.max(0, this.redondear3(stock)) - ya), ya };
        },

        // Lo escrito ajusta el saldo transformado visible. Subir trae más del origen y bajar devuelve el saldo indicado.
        fijarFormulaTransformar(clave, valor) {
          const f = this.formulaTransformar(clave);
          if (!f.fijar) return false;
          const n = Number(valor) || 0;
          const objetivo = Math.max(0, f.entero ? Math.round(n) : this.redondear3(n));
          const delta = this.redondear3(objetivo - f.transformado);
          if (!delta) return false;
          return f.fijar(delta);
        },

        cuadroFormulaTransformar(clave, el) {
          return this.aplicarCuadroTransformar(el, () => this.formulaTransformar(clave).transformado, (v) => this.fijarFormulaTransformar(clave, v));
        },

        fijarStockAnteriorArroz(d, valor) {
          const row = d && this.filaReal(d.id);
          const clave = row && this.claveDeFila[row.id];
          if (!row || !clave) return false;
          const tipo = this.tipoArrozDestino(d);
          const next = Math.max(0, this.redondear3(Number(valor) || 0));
          const delta = this.redondear3(next - this.stockAnteriorArroz(d));
          if (!delta) return false;
          const campo = this.campoTipo('saldoAnterior', tipo);
          row[campo] = this.redondear3((Number(row[campo]) || 0) + delta);
          const mov = {
            rubro: clave,
            clase: 'ingreso',
            tipoProducto: tipo,
            cantidad: delta,
            motivo: 'Ajuste apertura',
            fecha: this.fechaAjusteApertura(),
            fechaFija: this.fechaAjusteApertura(),
            nombre: row.nombre
          };
          this.anotarMovs([mov]);
          this.pulseRowTotal(row.id);
          this.encolarMovimientos([mov]);
          return true;
        },

        fijarIngresoArrozPorciones(campo, valor) {
          const d = this.destinosArroz().find((x) => x.campo === campo);
          if (!d || !this.esArrozPorcion(d)) return false;
          const factor = Number(this.config[d.factorKey]) || 1;
          const porciones = Math.max(0, this.redondear3(Number(valor) || 0));
          const kgActuales = this.arrozHacia(d);
          // El peso se guarda al gramo. Las porciones se guardan con su cantidad escrita.
          const deltaKg = this.redondear3(this.redondear3(porciones / factor) - kgActuales);
          const deltaPorciones = this.redondear3(porciones - this.ingresoTransformaArroz(d));
          if (!deltaPorciones || (!deltaKg && deltaPorciones > 0 && !kgActuales)) return false;
          if (!deltaKg && deltaPorciones > 0 && this.productoBloqueado('arroz')) {
            return this.avisoTransformar('Aviso ámbar: ' + this.nombreFila('arroz') + ' está bloqueado.');
          }
          return this.transferir({
            origenId: 'arroz',
            salen: deltaKg,
            destinos: [{ id: d.id, entran: deltaPorciones, tipo: this.tipoArrozDestino(d) }],
            motivo: this.motivoHacia(d.id),
            historial: 'Arroz crudo → ' + d.nombre + ' (1 = ' + factor + ')'
          });
        },

        fijarStockArrozTipo(campo, valor) {
          const d = this.destinosArroz().find((x) => x.campo === campo);
          if (!d) return false;
          const factor = Number(this.config[d.factorKey]) || 1;
          const actual = this.porcionesArroz(d);
          const next = Math.max(0, this.redondear3(Number(valor) || 0));
          const deltaPorciones = this.redondear3(next - actual);
          if (!deltaPorciones) return false;
          return this.fijarArrozDestino(campo, this.arrozHacia(d) + deltaPorciones / factor);
        },

        fijarArrozDestino(campo, val) {
          const d = this.destinosArroz().find((x) => x.campo === campo);
          if (!d) return false;
          const next = Math.max(0, this.redondear3(Number(val) || 0));
          const delta = this.redondear3(next - this.arrozHacia(d));
          if (!delta) return false;
          const factor = Number(this.config[d.factorKey]) || 1;
          return this.transferir({
            origenId: 'arroz',
            salen: delta,
            destinos: [{ id: d.id, entran: delta * factor, tipo: this.tipoArrozDestino(d) }],
            motivo: this.motivoHacia(d.id),
            historial: 'Arroz crudo → ' + d.nombre + ' (1 = ' + factor + ')'
          });
        },


        // Los pases ya se guardan al momento. Solo espera la cola y recarga la hoja.
        async guardarDespieceEnServidor() {
          await (this._colaTransformar || Promise.resolve());
          await this.cargarKardex();
        },

        // Modal Contar Cámara
        openCountModal(rowId = 'pollo_fresco', tipo = 'crudo') {
          this.countForm.rowId = rowId;
          this.countForm.tipo = tipo;
          this.syncCountFormValue();
          this.showCountModal = true;
        },

        syncCountFormValue() {
          const row = this.getRow(this.countForm.rowId);
          if (row.soloCocido) this.countForm.tipo = 'cocido';
          else if (!row.tieneCocido) this.countForm.tipo = 'crudo';
          const tipo = this.countForm.tipo || 'crudo';
          const c = this.conteoTipo(row, tipo);
          this.countForm.valor = c !== null ? c : this.calcSaldoTipo(row, tipo);
        },

        abrirSaldoRealCuadro(row) {
          const fila = this.filaReal(row && row.id) || (row && row.id ? null : row);
          if (!fila || !fila.id) return;
          this.saldoRealCuadroGuardando = false;
          this.saldoRealCuadro = {
            id: fila.id,
            nombre: fila.nombre,
            nota: '',
            lineas: this.tiposDe(fila).map((tipo) => {
              const actual = this.saldoRealTipo(fila, tipo);
              return {
                tipo,
                etiqueta: this.etiquetaTipo(tipo, fila),
                valor: actual == null ? '' : String(actual),
                stock: this.stockCuadro(fila.id, tipo)
              };
            })
          };
        },

        async guardarSaldoRealCuadro() {
          const form = this.saldoRealCuadro;
          const fila = form && this.filaReal(form.id);
          const clave = fila && this.claveDeFila[fila.id];
          if (!fila || !clave || this.saldoRealCuadroGuardando) return;
          const cambios = [];
          for (const linea of form.lineas) {
            const texto = String(linea.valor == null ? '' : linea.valor).trim().replace(',', '.');
            if (!texto) continue;
            const n = Number(texto);
            if (!Number.isFinite(n) || n < 0) {
              this.toastMessage = 'Escribe un saldo real de ' + String(linea.etiqueta || '').toLowerCase() + ' mayor o igual a 0.';
              return;
            }
            const actual = this.saldoRealTipo(fila, linea.tipo);
            const valor = this.redondear3(n);
            if (actual != null && Math.abs(actual - valor) < 0.0005 && !this.emergenciaTipo(fila, linea.tipo)) continue;
            cambios.push({ tipo: linea.tipo, valor });
          }
          if (!cambios.length) {
            this.saldoRealCuadro = null;
            return;
          }
          this.saldoRealCuadroGuardando = true;
          try {
            const nota = this.limpiarNotaIngreso(form.nota);
            for (const c of cambios) {
              const previo = this.saldoRealTipo(fila, c.tipo);
              const desde = previo == null ? this.stockCuadro(fila.id, c.tipo) : previo;
              await this.paso(clave, c.tipo, c.valor, this.armarMotivoSaldoReal(c.tipo, desde, c.valor, nota), 'inventario', fila.nombre, this.fechaSaldoRealVista());
            }
            await this.cargarKardex();
            this.saldoRealCuadro = null;
            this.toastMessage = fila.nombre + ': saldo real guardado.';
          } catch (e) {
            this.toastMessage = (e && e.message) || 'No se guardó el saldo real';
          } finally {
            this.saldoRealCuadroGuardando = false;
          }
        },

        abrirSaldoReal(row, tipo) {
          if (!row) return;
          const tipoFinal = row.soloCocido ? 'cocido' : (row.tieneCocido ? (tipo || 'crudo') : 'crudo');
          const actual = this.saldoRealTipo(row, tipoFinal);
          campoTecladoTransformar = { isConnected: true, value: actual == null ? '' : String(actual), min: '0', max: '', step: 'any', dataset: {}, dispatchEvent() {} };
          this.tecladoTransformar = {
            etiqueta: 'Saldo real de ' + row.nombre,
            etiquetaMonto: 'Saldo real',
            cantidad: actual == null ? '' : String(actual),
            decimales: true,
            error: '',
            formula: { tipo: 'Saldo real', cierre: true, saldoReal: { id: row.id, tipo: tipoFinal } },
            motivo: ''
          };
          const dialogo = this.$refs.dialogoTecladoTransformar;
          const entrada = this.$refs.valorTecladoTransformar;
          entrada.value = this.tecladoTransformar.cantidad;
          dialogo.showModal();
          entrada.select();
        },

        async registrarSaldoReal(id, tipo, valor, nota) {
          const row = this.filaReal(id);
          const clave = row && this.claveDeFila[row.id];
          if (!row || !clave) return;
          const n = Math.max(0, this.redondear3(Number(valor) || 0));
          try {
            const previo = this.saldoRealTipo(row, tipo);
            const desde = previo == null ? this.stockCuadro(row.id, tipo) : previo;
            await this.paso(clave, tipo, n, this.armarMotivoSaldoReal(tipo, desde, n, nota), 'inventario', row.nombre, this.fechaSaldoRealVista());
            await this.cargarKardex();
            this.toastMessage = row.nombre + ': saldo real guardado (' + this.formatNum(n) + ').';
          } catch (e) {
            this.toastMessage = (e && e.message) || 'No se guardó el saldo real';
          }
        },

        async guardarConteoCamara() {
          const row = this.getRow(this.countForm.rowId);
          const tipo = this.tipoConteoDe(row);
          const campo = this.campoTipo('inventario', tipo);
          const antes = row[campo] === undefined ? null : row[campo];
          const valor = Math.max(0, this.redondear3(Number(this.countForm.valor) || 0));
          row[campo] = valor;
          this.showCountModal = false;
          this.pulseRowTotal(row.id);
          const clave = this.claveDeFila[row.id];
          if (clave) {
            try {
              await this.paso(clave, tipo, valor, 'Conteo ' + tipo, 'inventario', row.nombre);
              await this.cargarKardex();
            } catch (e) {
              row[campo] = antes;
              this.toastMessage = e.message || 'No se guardó el conteo';
              return;
            }
          }
          this.playUiSound();
          this.toastMessage = 'Conteo ' + tipo + ' de ' + row.nombre + ': ' + valor + '.';
        },

        limpiarConteoProducto() {
          const row = this.getRow(this.countForm.rowId);
          row[this.campoTipo('inventario', this.tipoConteoDe(row))] = null;
          this.showCountModal = false;
          this.pulseRowTotal(row.id);
        },

        // Relación de platos
        normalizarRelacionesArroz() {
          const nuevo = {
            'arroz pato': 'Arroz verde + Pato',
            'arroz verde': 'Arroz verde + Pato',
            'arroz con pato': 'Arroz verde + Pato',
            'arroz beata': 'Arroz Beata'
          };
          const quitar = {
            'arroz chaufa': true,
            'arroz con mariscos': true,
            'arroz mariscos': true,
            'arroz pollo': true,
            'arroz tipo pollo': true,
            'carnero crudo': true,
            'carnero': true
          };
          const consumoUno = {
            'arroz blanco': true,
            'arroz verde + pato': true,
            'arroz verde': true,
            'arroz pato': true,
            'arroz con pato': true,
            'arroz beata': true
          };
          this.config.relaciones = (this.config.relaciones || []).filter((r) => {
            if (!r) return false;
            const n = this.norm(r.rubro);
            if (quitar[n]) return false;
            if (nuevo[n]) r.rubro = nuevo[n];
            if (consumoUno[n] || consumoUno[this.norm(r.rubro)]) {
              const cant = Number(r.cantidad);
              if (!(cant > 0)) r.cantidad = 1;
            }
            return true;
          });
        },

        rubrosRelacionDeFila(rowId) {
          const mapa = {
            pechuga: ['Pechuga de Pollo', 'Pechuga de pollo', 'Pecho de Pollo', 'Pecho de pollo'],
            pierna: ['Pierna de Pollo', 'Pierna de pollo'],
            filete: ['Filete', 'Filete de pollo', 'Filete Pollo Crudo'],
            pollo_lena: ['Pecho a la Leña', 'Pecho a la leña', 'Pollo leña'],
            pierna_lena: ['Pierna a la leña', 'Pierna a la Leña'],
            pollo_baby: ['Pollo Baby'],
            menu: ['Menú', 'Menu'],
            menu_pecho: ['Menú pecho', 'Menu pecho'],
            menu_pierna: ['Menú pierna', 'Menu pierna'],
            sandwich: ['Sandwich', 'Sandwiches'],
            pollada: ['Pollada'],
            salt_pollo: ['Salt de pollo', 'Lomo saltado de pollo'],
            chaufa_pollo: ['Chaufa de pollo'],
            milanesa: ['Milanesa', 'Milanesa de pollo'],
            chi_pollo_bbq: ['Chi. pollo a la BBQ'],
            chi_pollo_acevichada: ['Chi. pollo acevichada'],
            chicharron_pollo: ['Chicharrón de pollo'],
            pollo_pachamanca: ['Pollo pachamanca pierna', 'Pollo pachamanca'],
            cerdo_pachamanca: ['Cerdo pachamanca', 'Cerdo de pachamanca'],
            carne_pachamanca: ['Carne Pachamanca', 'Res de pachamanca'],
            carnero_pachamanca: ['Carnero pachamanca'],
            seco_carnero: ['Seco de carnero', 'Seco de cordero'],
            pecho_pachamanca: ['Pecho pachamanca', 'Pollo pachamanca pecho'],
            arroz_blanco: ['Arroz blanco'],
            arroz_con_pollo: ['Arroz con pollo'],
            pollo_olla: ['Pollo a la olla'],
            caldo_pollo: ['Caldo de pollo'],
            octavo_pollo: ['Octavo de pollo'],
            arroz_verde: ['Arroz verde + Pato', 'Arroz verde', 'Arroz pato', 'Arroz con pato'],
            arroz_beata: ['Arroz Beata'],
            arroz_rio_lindo: ['Arroz Rio lindo'],
            trozo_panceta: ['Pieza de panceta', 'Trozo de panceta', 'Panceta'],
            chicharron_chancho: ['Chicharrón de chancho crudo', 'Chicharrón de chancho'],
            pechuga_pato: ['Pechuga de pato', 'Pecho de Pato', 'Pato'],
            pierna_pato: ['Pierna de pato'],
            pieza_pescado: ['Pieza de pescado', 'Pescado'],
            mariscos: ['Mariscos'],
            pieza_pota: ['Pieza de pota', 'Pota'],
            carne_bistec: ['Carne Bistec', 'Bistec', 'Bisteck'],
            lomo_fino: ['Lomo Fino'],
            carne_guiso: ['Seco de Res', 'Seco de res', 'Carne Guiso'],
            trucha_entera: ['Trucha entera', 'Trucha'],
            filete_trucha: ['Filete de trucha'],
            cuy: ['Cuy'],
            papas: ['Papas'],
            tamal_chancho: ['Tamal de chancho', 'Tamal chancho'],
            tamal_pollo: ['Tamal de pollo', 'Tamal pollo'],
            humita: ['Humita'],
            yuca: ['Yuca'],
            hotdog: ['Hotdog', 'Salchipapa'],
            delicias: ['Delicias'],
            helados: ['Helados'],
            frugos_15: ['Frugos 1.5L', 'Frugos 1.5Lt']
          };
          if (mapa[rowId]) return mapa[rowId];
          const row = this.filaReal(rowId);
          const clave = this.claveDeFila[rowId];
          return [row && row.nombre, clave].filter(Boolean);
        },

        formatDecimalComa(val) {
          const n = Number(val);
          if (!Number.isFinite(n)) return '0';
          return String(Math.round(n * 100) / 100).replace('.', ',');
        },

        nombreVistaProductoRelacion(row) {
          if (!row) return 'Pecho de Pollo';
          if (row.id === 'pechuga') return 'Pecho de Pollo';
          return row.nombre || row.id;
        },

        mapaDeProductoRelacion(row) {
          if (!row) return { id: '', nombre: 'Sin transformación', tipo: '' };
          const clave = this.claveDeFila[row.id] || row.id;
          const listaMapas = (this.mapas && this.mapas.length) ? this.mapas : this.mapasRespaldo();
          for (const m of listaMapas) {
            if (!m) continue;
            if (m.origen && m.origen.clave === clave) {
              return { id: m.id, nombre: m.nombre, tipo: m.tipo };
            }
            if ((m.cortes || []).some((c) => c && c.clave === clave)) {
              return { id: m.id, nombre: m.nombre, tipo: m.tipo };
            }
          }
          return { id: '', nombre: 'Sin transformación', tipo: '' };
        },

        familiaDeProducto(row) {
          if (!row) return { id: 'suelto', nombre: 'Otros / Directos', icono: '🍽️' };
          const g = String(row.grupo || '').toLowerCase();
          const id = String(row.id || '').toLowerCase();
          if (g === 'pachamanca' || this.filaPachamanca(row) || id.includes('pachamanca') || id === 'humita') {
            return { id: 'pachamanca', nombre: 'Pachamanca', icono: '🍲' };
          }
          if (g === 'pollo' || id.includes('pollo') || id === 'pechuga' || id === 'pierna') {
            return { id: 'pollo', nombre: 'Pollo y Aves', icono: '🐔' };
          }
          if (g === 'pato' || id.includes('pato')) {
            return { id: 'pato', nombre: 'Pato', icono: '🦆' };
          }
          if (g === 'panceta' || id.includes('panceta') || id.includes('chancho') || id === 'chicharron_chancho') {
            return { id: 'panceta', nombre: 'Panceta y Chancho', icono: '🥓' };
          }
          if (g === 'carnero' || id.includes('carnero')) {
            return { id: 'carnero', nombre: 'Carnero', icono: '🍖' };
          }
          if (g === 'carnes' || id.includes('carne') || id.includes('lomo') || id.includes('bistec') || id.includes('cuy') || id.includes('chuleta')) {
            return { id: 'carnes', nombre: 'Carnes y Res/Cordero', icono: '🥩' };
          }
          if (g === 'pescados' || g === 'trucha' || id === 'mariscos' || id.includes('marisco') || id.includes('trucha') || id.includes('pescado')) {
            return { id: 'pescados', nombre: 'Pescados', icono: '🐟' };
          }
          if (id.includes('pota')) {
            return { id: 'marinos', nombre: 'Pota', icono: '🦑' };
          }
          if (g === 'arroz' || id.includes('arroz')) {
            return { id: 'arroz', nombre: 'Arroces y Guarniciones', icono: '🍚' };
          }
          if (g === 'bebidas' || g === 'gaseosas' || g === 'licores' || id.includes('chicha') || id.includes('maracuya') || id.includes('jarra') || id.includes('litro')) {
            return { id: 'bebidas', nombre: 'Bebidas y Refrescos', icono: '🍹' };
          }
          return { id: 'suelto', nombre: 'Otros / Directos', icono: '🍽️' };
        },

        familiasInventarioConfig() {
          const firma = (this._revRelacion || 0) + '|' + ((this.rows || []).length);
          if (this._cacheFamilias && this._cacheFamilias.firma === firma) return this._cacheFamilias.list;
          const orden = [
            { id: 'pollo', nombre: 'Pollo y Aves', icono: '🐔' },
            { id: 'pato', nombre: 'Pato', icono: '🦆' },
            { id: 'panceta', nombre: 'Panceta y Chancho', icono: '🥓' },
            { id: 'carnes', nombre: 'Carnes y Res/Cordero', icono: '🥩' },
            { id: 'pescados', nombre: 'Pescados', icono: '🐟' },
            { id: 'marinos', nombre: 'Pota', icono: '🦑' },
            { id: 'carnero', nombre: 'Carnero', icono: '🍖' },
            { id: 'arroz', nombre: 'Arroces y Guarniciones', icono: '🍚' },
            { id: 'bebidas', nombre: 'Bebidas y Refrescos', icono: '🍹' },
            { id: 'pachamanca', nombre: 'Pachamanca', icono: '🍲' },
            { id: 'suelto', nombre: 'Otros / Directos', icono: '🍽️' }
          ];
          const conteo = {};
          (this.rows || []).forEach((r) => {
            const fam = this.familiaDeProducto(r);
            conteo[fam.id] = (conteo[fam.id] || 0) + 1;
          });
          const list = orden
            .map((f) => ({ ...f, cantidad: conteo[f.id] || 0 }))
            .filter((f) => f.cantidad > 0);
          this._cacheFamilias = { firma, list };
          return list;
        },

        esPlatoDeTabla(rowId) {
          const id = String(rowId || '');
          let hallado = false;
          const walk = (n) => {
            if (!n || hallado) return;
            if (n.plato && n.id === id) hallado = true;
            (n.children || []).forEach(walk);
          };
          walk(this.arbolPollo);
          Object.keys(this.arbolesGrupo || {}).forEach((k) => walk(this.arbolesGrupo[k]));
          return hallado;
        },

        platosDeclaradosEnTabla(row) {
          if (!row) return [];
          if (row.id === 'sandwich') return [{ nombre: 'Pan con Pollo', cantidad: 1, complemento: 'Sandwich cocido' }];
          const out = [];
          const push = (nombre, cantidad, complemento) => {
            const limpio = String(nombre || '').trim();
            if (!limpio) return;
            const cant = Number(cantidad);
            out.push({ nombre: limpio, cantidad: cant > 0 ? cant : 1, complemento: complemento || '' });
          };
          this.platosDirectosDe(row.id).forEach((n) => {
            if (n.id === 'sandwich' || this.esPlatoRepetidoDeLena(n)) return;
            push(n.nombre, this.factorUsoPlato(row.id, n.id));
          });
          const listas = {
            trozo_panceta: () => this.platosDeTrozoPanceta(),
            pieza_pescado: () => this.platosDePiezaPescado(),
            pieza_pota: () => this.platosDePiezaPota(),
            chicharron_chancho: () => this.platosDeChicharronChancho(),
            cuy: () => this.platosDeCuy(),
            pollo_baby: () => this.platosDePolloBaby()
          };
          if (listas[row.id]) listas[row.id]().forEach((p) => push(p.nombre, p.cantidad));
          if (!out.length) {
            const clave = this.norm(this.claveDeFila[row.id]);
            const mapas = (this.mapas && this.mapas.length) ? this.mapas : (this.mapasRespaldo ? this.mapasRespaldo() : []);
            mapas.forEach((m) => {
              (m.platos || []).forEach((p) => {
                if (!p || this.norm(p.cuelgaDe) !== clave) return;
                if (this.esVentaDirectaDeFilete && this.esVentaDirectaDeFilete(p.id)) return;
                push(p.nombre, p.cantidad, p.complemento || '');
              });
            });
          }
          if (!out.length && this.esPlatoDeTabla(row.id)) push(row.nombre, 1);
          const vistos = new Set();
          return out.filter((p) => {
            const k = this.norm(p.nombre);
            if (!k || vistos.has(k)) return false;
            vistos.add(k);
            return true;
          });
        },

        asegurarRelacionesDeTabla() {
          if (!Array.isArray(this.config.relaciones)) this.config.relaciones = [];
          let siguiente = this.config.relaciones.reduce((m, r) => Math.max(m, Number(r.id) || 0), 0);
          (this.rows || []).forEach((row) => {
            const platos = this.platosDeclaradosEnTabla(row);
            if (!platos.length) return;
            const rubro = this.nombreVistaProductoRelacion(row);
            const aceptados = this.rubrosRelacionDeFila(row.id).concat([row.nombre, rubro, this.claveDeFila[row.id]]);
            platos.forEach((p) => {
              const existe = this.config.relaciones.some((r) => {
                if (!r || this.norm(r.plato) !== this.norm(p.nombre)) return false;
                return aceptados.some((a) => a && this.norm(a) === this.norm(r.rubro));
              });
              if (existe || aceptados.some((a) => a && this.relacionQuitada(p.nombre, a))) return;
              siguiente += 1;
              this.config.relaciones.push({
                id: siguiente,
                rubro: rubro,
                plato: p.nombre,
                complemento: p.complemento || 'En Inventario Tabla',
                cantidad: p.cantidad,
                unidadNota: row.unidad || 'unid'
              });
            });
          });
          this.invalidarCachesRelacion();
        },

        indiceRelaciones() {
          const rel = (this.config && this.config.relaciones) || [];
          const rev = (this._revRelacion || 0) + '|' + rel.length;
          if (this._indiceRelRubro && this._indiceRelRev === rev) return this._indiceRelRubro;
          const map = new Map();
          for (let i = 0; i < rel.length; i++) {
            const r = rel[i];
            if (!r || !r.rubro) continue;
            const k = this.norm(r.rubro);
            const arr = map.get(k);
            if (arr) arr.push(r);
            else map.set(k, [r]);
          }
          this._indiceRelRubro = map;
          this._indiceRelRev = rev;
          return map;
        },

        esRelacionPanConPollo(rel) {
          return this.esPanConPollo(rel?.plato) && this.filaDeRubroRelacion(rel.rubro)?.id === 'sandwich';
        },

        relacionesDeFila(rowOrProd) {
          if (!rowOrProd) return [];
          const id = rowOrProd.id;
          const rev = (this._revRelacion || 0) + '|' + (((this.config && this.config.relaciones) || []).length);
          if (!this._cacheRelFila) this._cacheRelFila = new Map();
          const hit = this._cacheRelFila.get(id);
          if (hit && hit.rev === rev) return hit.list;
          const clave = this.claveDeFila[id] || rowOrProd.clave || id;
          const nombreVista = this.nombreVistaProductoRelacion(rowOrProd);
          const rubros = this.rubrosRelacionDeFila(id).concat([rowOrProd.nombre, nombreVista, clave]).filter(Boolean);
          const indice = this.indiceRelaciones();
          const vistos = new Set();
          const list = [];
          for (let i = 0; i < rubros.length; i++) {
            const arr = indice.get(this.norm(rubros[i]));
            if (!arr) continue;
            for (let j = 0; j < arr.length; j++) {
              if (vistos.has(arr[j])) continue;
              vistos.add(arr[j]);
              list.push(arr[j]);
            }
          }
          if (id === 'pechuga') {
            list.push(...this.relacionesDeFila(this.filaReal('sandwich')).filter((rel) => this.esPanConPollo(rel.plato)));
          }
          const tienePanConPollo = (id === 'pechuga' || id === 'sandwich') && list.some((rel) => this.esRelacionPanConPollo(rel));
          const visibles = tienePanConPollo
            ? list.filter((rel) => this.norm(rel.plato) !== 'sandwich' || rel.complemento !== 'En Inventario Tabla')
            : list;
          this._cacheRelFila.set(id, { rev, list: visibles });
          return visibles;
        },

        abrirModalProductosYPlatos() {
          this.asegurarRelacionesDeTabla();
          this.busquedaModalProdPlatos = '';
          this.familiaModalProdPlatos = 'todas';
          this.filtroEstadoModalProdPlatos = 'todos';
          this.productoModalDestino = '';
          this.productosYPlatosModalAbierto = true;
        },

        abrirProductoEnModalPlatos(row) {
          if (!row) return;
          this.asegurarRelacionesDeTabla();
          this.busquedaModalProdPlatos = '';
          this.familiaModalProdPlatos = 'todas';
          this.filtroEstadoModalProdPlatos = 'todos';
          this.productoModalDestino = row.id;
          this.productosYPlatosModalAbierto = true;
          const mostrar = () => {
            const tarjeta = document.getElementById('card-pp-mod-' + row.id);
            if (!tarjeta) return false;
            tarjeta.scrollIntoView({ block: 'center', behavior: 'smooth' });
            return true;
          };
          this.$nextTick(() => { if (!mostrar()) this.$nextTick(mostrar); });
        },

        catalogoProductosYPlatosModal() {
          const q = this.norm(this.busquedaModalProdPlatos || '');
          const famFiltro = this.familiaModalProdPlatos || 'todas';
          const estFiltro = this.filtroEstadoModalProdPlatos || 'todos';

          return (this.rows || []).map((r) => {
            const clave = this.claveDeFila[r.id] || r.id;
            const infoMapa = this.mapaDeProductoRelacion(r);
            const fam = this.familiaDeProducto(r);
            const esMateria = (r.id === 'pollo_fresco' || r.id === 'pato_fresco' || r.id === 'panceta' || r.id === 'tira_panceta' || r.id === 'arroz' || r.id === 'pieza_pescado' || r.id === 'pieza_pota' || r._materiaPrima === true);
            const tieneCocido = !esMateria && Boolean(r.tieneCocido);
            const platos = this.relacionesDeFila(r);
            const stockCrudo = Number(this.calcSaldoTipo ? this.calcSaldoTipo(r, 'crudo') : (r.crudo || 0)) || 0;
            const stockCocido = tieneCocido ? (Number(this.calcSaldoTipo ? this.calcSaldoTipo(r, 'cocido') : (r.cocido || 0)) || 0) : 0;
            return {
              id: r.id,
              nombre: this.nombreVistaProductoRelacion(r),
              nombreOriginal: r.nombre,
              clave,
              unidad: r.unidad || 'unid',
              familiaId: fam.id,
              familiaNombre: fam.nombre,
              familiaIcono: fam.icono,
              esMateria,
              tieneCocido,
              stockTotal: Math.round((stockCrudo + stockCocido) * 100) / 100,
              mapaNombre: infoMapa.nombre,
              platos
            };
          }).filter((item) => {
            if (famFiltro !== 'todas' && item.familiaId !== famFiltro) return false;
            if (estFiltro === 'con-platos' && item.platos.length === 0) return false;
            if (estFiltro === 'sin-platos' && item.platos.length > 0) return false;
            if (estFiltro === 'con-cocido' && !item.tieneCocido) return false;
            if (!q) return true;
            const coincideProd =
              this.norm(item.nombre).includes(q) ||
              this.norm(item.nombreOriginal).includes(q) ||
              this.norm(item.clave).includes(q) ||
              this.norm(item.familiaNombre).includes(q);
            if (coincideProd) return true;
            return item.platos.some((pl) => {
              const vista = this.vistaDeRelacion(pl, item);
              return this.norm(pl.plato).includes(q) ||
                this.norm(pl.complemento || '').includes(q) ||
                this.norm(vista.carta).includes(q) ||
                this.norm(vista.tipoPieza).includes(q) ||
                this.norm(vista.guarniciones).includes(q);
            });
          });
        },

        irAConfigurarProductoDesdeModal(rowId) {
          this.productosYPlatosModalAbierto = false;
          this.irA('platos');
          this.vistaConfiguradorPlatos = 'estudio';
          this.seleccionarProductoRelacion(rowId);
        },

        productosTablaRelacion() {
          const firma = [
            this.busquedaProductoRelacion || '',
            this.familiaFiltroRelacion || '',
            this._revRelacion || 0,
            (this.rows || []).length,
            ((this.config && this.config.relaciones) || []).length,
            (this.mapas || []).length
          ].join('\u0001');
          if (this._cacheProdTabla && this._cacheProdTabla.firma === firma) return this._cacheProdTabla.list;
          const q = this.norm(this.busquedaProductoRelacion || '');
          const famFiltro = this.familiaFiltroRelacion || 'todas';
          const list = (this.rows || []).map((r) => {
            const clave = this.claveDeFila[r.id] || r.id;
            const infoMapa = this.mapaDeProductoRelacion(r);
            const fam = this.familiaDeProducto(r);
            const platosVinculados = this.relacionesDeFila(r);
            const esMateria = (r.id === 'pollo_fresco' || r.id === 'pato_fresco' || r.id === 'panceta' || r.id === 'tira_panceta' || r.id === 'arroz' || r.id === 'pieza_pescado' || r.id === 'pieza_pota' || r._materiaPrima === true);
            const nombreVista = this.nombreVistaProductoRelacion(r);
            return {
              id: r.id,
              nombre: r.nombre,
              nombreVista,
              clave,
              unidad: r.unidad || 'unid',
              familiaId: fam.id,
              familiaLabel: fam.icono + ' ' + fam.nombre,
              platosCount: platosVinculados.length,
              _rels: platosVinculados,
              esMateria,
              tieneCocido: !esMateria && Boolean(r.tieneCocido),
              mapaId: infoMapa.id,
              mapaNombre: infoMapa.nombre,
              mapaTipo: infoMapa.tipo
            };
          }).filter((item) => {
            if (famFiltro !== 'todas' && item.familiaId !== famFiltro) return false;
            if (!q) return true;
            const coincideProd =
              this.norm(item.nombreVista).includes(q) ||
              this.norm(item.nombre).includes(q) ||
              this.norm(item.clave).includes(q) ||
              this.norm(item.mapaNombre).includes(q);
            if (coincideProd) return true;
            return (item._rels || []).some((rel) => this.norm(rel.plato).includes(q));
          });
          this._cacheProdTabla = { firma, list };
          return list;
        },

        productoRelacionActual() {
          const firma = (this._revRelacion || 0) + '|' + (this.productoRelacionId || '') + '|' + ((this.rows || []).length) + '|' + ((this.mapas || []).length);
          if (this._cacheProdActual && this._cacheProdActual.firma === firma) return this._cacheProdActual.obj;
          const encontrado = (this.rows || []).find((r) => r.id === this.productoRelacionId);
          let obj;
          if (encontrado) {
            const clave = this.claveDeFila[encontrado.id] || encontrado.id;
            const infoMapa = this.mapaDeProductoRelacion(encontrado);
            const fam = this.familiaDeProducto(encontrado);
            const esMateria = (encontrado.id === 'pollo_fresco' || encontrado.id === 'pato_fresco' || encontrado.id === 'panceta' || encontrado.id === 'tira_panceta' || encontrado.id === 'arroz' || encontrado.id === 'pieza_pescado' || encontrado.id === 'pieza_pota' || encontrado._materiaPrima === true);
            obj = {
              id: encontrado.id,
              nombre: encontrado.nombre,
              nombreVista: this.nombreVistaProductoRelacion(encontrado),
              clave,
              unidad: encontrado.unidad || 'unid',
              familiaId: fam.id,
              familiaLabel: fam.icono + ' ' + fam.nombre,
              esMateria,
              tieneCocido: !esMateria && Boolean(encontrado.tieneCocido),
              mapaId: infoMapa.id,
              mapaNombre: infoMapa.nombre,
              mapaTipo: infoMapa.tipo
            };
          } else {
            const todos = this.productosTablaRelacion();
            obj = todos[0] || {
              id: 'pechuga',
              nombre: 'Pechuga de Pollo',
              nombreVista: 'Pecho de Pollo',
              clave: 'pechuga-pollo',
              unidad: 'unid',
              familiaId: 'pollo',
              familiaLabel: '🐔 Pollo y Aves',
              esMateria: false,
              tieneCocido: false,
              mapaId: 'pollo-fresco',
              mapaNombre: 'Pollo fresco',
              mapaTipo: 'despiece'
            };
          }
          this._cacheProdActual = { firma, obj };
          return obj;
        },

        seleccionarProductoRelacion(rowId) {
          this.productoRelacionId = rowId;
          this.relacionError = '';
          const prod = this.productoRelacionActual();
          this.nuevaRelacion.rubro = prod.id === 'pechuga' ? 'Pechuga de Pollo' : prod.nombre;
          if (prod.mapaId) {
            this.mapaSemanticoSeleccionadoId = prod.mapaId;
            this.forzarSinMapaRelacion = false;
          } else {
            this.forzarSinMapaRelacion = true;
          }
          if (rowId === 'pechuga') this.estadoVisualRelacion = 1;
          else if (rowId === 'carne_guiso' && this.relacionesDeProductoActual().length === 0) this.estadoVisualRelacion = 4;
          else this.estadoVisualRelacion = 0;
        },

        relacionesDeProductoActual() {
          return this.relacionesDeFila(this.productoRelacionActual());
        },

        categoriasCartaRelacion() {
          const firma = (this._revRelacion || 0) + '|' + ((this.platosCarta || []).length);
          if (this._cacheCatsCarta && this._cacheCatsCarta.firma === firma) return this._cacheCatsCarta.list;
          const set = new Set();
          (this.platosCarta || []).forEach((p) => {
            if (p && p.categoria) set.add(p.categoria);
          });
          const list = Array.from(set);
          this._cacheCatsCarta = { firma, list };
          return list;
        },

        platosCartaFiltradosRelacion() {
          const firma = [
            this.busquedaCartaRelacion || '',
            this.categoriaCartaFiltroRelacion || '',
            (this.platosCarta || []).length,
            this._revRelacion || 0
          ].join('\u0001');
          if (this._cacheCartaFiltrada && this._cacheCartaFiltrada.firma === firma) return this._cacheCartaFiltrada.list;
          const q = this.norm(this.busquedaCartaRelacion || '');
          const cat = this.categoriaCartaFiltroRelacion || 'todas';
          const lista = this.platosCarta || [];
          const list = lista.filter((p) => {
            if (cat !== 'todas' && p.categoria !== cat) return false;
            if (!q) return true;
            return (
              this.norm(p.nombre).includes(q) ||
              this.norm(p.categoria).includes(q) ||
              this.norm(p.complemento).includes(q)
            );
          });
          this._cacheCartaFiltrada = { firma, list };
          return list;
        },

        platosCartaPaginaRelacion() {
          const n = this.cartaRelacionVisibles || 30;
          return this.platosCartaFiltradosRelacion().slice(0, n);
        },

        fichaComplementosDePlato(p) {
          const grupos = Array.isArray(p && p.complementos) ? p.complementos : [];
          const esGuarni = (g) => this.norm(g && g.grupo).includes('guarnicion');
          const esVar = (g) => !!(g && (g.anexarVarianteAlNombre || g.esVariantePlato)) || ['variacion', 'variante', 'tipo'].includes(this.norm(g && g.grupo));
          const nombres = (g) => (g && g.opciones || []).map((o) => o && o.nombre).filter(Boolean);
          const guarniciones = [];
          const variaciones = [];
          grupos.forEach((g) => {
            if (esGuarni(g)) nombres(g).forEach((n) => guarniciones.push(n));
            else if (esVar(g)) nombres(g).forEach((n) => variaciones.push(this.etiquetaPiezaNombre(n)));
          });
          return {
            guarniciones: this.unicosTexto(guarniciones),
            variaciones: this.unicosTexto(variaciones)
          };
        },

        unicosTexto(lista) {
          const out = [];
          const vistos = new Set();
          (lista || []).forEach((x) => {
            const t = String(x || '').trim();
            const k = this.norm(t);
            if (!k || vistos.has(k)) return;
            vistos.add(k);
            out.push(t);
          });
          return out;
        },

        etiquetaPiezaNombre(nombre) {
          const n = this.norm(nombre);
          if (n === 'pie' || n === 'pierna' || n.includes('pierna')) return 'Pierna';
          if (n === 'pec' || n === 'pecho' || n.includes('pecho') || n.includes('pechug')) return 'Pecho';
          return String(nombre || '').trim();
        },

        guarnicionesDesdeTexto(texto) {
          const m = String(texto || '').match(/guarnici[oó]nes?(?:\s*\([^)]*\))?\s*:\s*([^·]+)/i);
          return m ? m[1].trim() : '';
        },

        guarnicionesDePlato(p) {
          if (p && Array.isArray(p.guarniciones) && p.guarniciones.length) return p.guarniciones.join(', ');
          return this.guarnicionesDesdeTexto(p && p.complemento);
        },

        esPlatoDeMenu(p, rel) {
          const tipos = [].concat((p && p.tipos) || [], p && p.tipo ? [p.tipo] : []);
          if (tipos.some((t) => {
            const n = this.norm(t);
            return n.includes('escolar') || n.includes('menu');
          })) return true;
          const blob = this.norm([p && p.categoria, p && p.nombre, rel && rel.plato, rel && rel.rubro].filter(Boolean).join(' '));
          return blob.includes('menu');
        },

        platoCuartoLena() {
          return (this.platosCarta || []).find((p) => {
            const n = this.norm(p && p.nombre);
            return n.includes('1/4') && n.includes('pollo') && n.includes('lena') && !n.includes('mix');
          }) || null;
        },

        platoCartaParaRelacion(rel) {
          const nombre = this.norm(rel && rel.plato);
          if (!nombre) return null;
          const lista = this.platosCarta || [];
          const esCorteLena = nombre.includes('pierna a la lena') || nombre.includes('pecho a la lena') || nombre.includes('pecho lena') || (nombre.includes('1/4') && nombre.includes('lena') && !nombre.includes('mix'));
          const esMenuCorte = nombre.includes('menu') && (nombre.includes('pierna') || nombre.includes('pecho') || nombre.includes('pollo'));
          if (esCorteLena || esMenuCorte) {
            const cuarto = this.platoCuartoLena();
            if (cuarto) return cuarto;
          }
          return lista.find((p) => this.norm(p.nombre) === nombre || this.norm(p.nombreCocina) === nombre) || null;
        },

        tipoPiezaDeRelacion(rel, carta, producto) {
          const blobRel = this.norm([rel && rel.plato, rel && rel.rubro, rel && rel.unidadNota, rel && rel.complemento].filter(Boolean).join(' '));
          const blobProd = this.norm(producto && (producto.nombreVista || producto.nombre));
          const variaciones = (carta && carta.variaciones) || [];
          const tieneCorte = variaciones.length > 0 || blobRel.includes('pierna a la lena') || blobRel.includes('pecho a la lena') || blobRel.includes('menu');
          if (!tieneCorte) return '';
          const blob = variaciones.length ? (blobRel + ' ' + blobProd) : blobRel;
          if (blob.includes('pierna') || /(^| )pie($| )/.test(blob)) return 'Pierna';
          if (blob.includes('pecho') || blob.includes('pechug') || /(^| )pec($| )/.test(blob)) return 'Pecho';
          return '';
        },

        vistaDeRelacion(rel, producto) {
          const prod = producto === undefined ? this.productoRelacionActual() : producto;
          const key = String(rel && rel.id) + '|' + String(rel && rel.plato) + '|' + String(prod && prod.id) + '|' + ((this.platosCarta || []).length);
          if (!this._vistaRelCache) this._vistaRelCache = new Map();
          const hit = this._vistaRelCache.get(key);
          if (hit) return hit;
          const carta = this.platoCartaParaRelacion(rel);
          const tipoPieza = this.tipoPiezaDeRelacion(rel, carta, prod);
          const guarniciones = this.guarnicionesDePlato(carta);
          const esMenu = this.norm([rel && rel.plato, rel && rel.rubro, prod && (prod.nombreVista || prod.nombre)].filter(Boolean).join(' ')).includes('menu');
          const cartaNombre = carta && this.norm(carta.nombre) !== this.norm(rel && rel.plato) ? carta.nombre : '';
          const vista = {
            plato: (rel && rel.plato) || '',
            carta: cartaNombre,
            tipoPieza,
            guarniciones,
            esMenu: !!esMenu
          };
          if (this._vistaRelCache.size > 400) this._vistaRelCache.clear();
          this._vistaRelCache.set(key, vista);
          return vista;
        },

        vistaDePlatoCarta(p) {
          const clave = (p && (p.clave || p.nombre)) || '';
          const firma = clave + '|' + ((this.platosCarta || []).length);
          if (!this._cacheVistaPlato) this._cacheVistaPlato = new Map();
          const hit = this._cacheVistaPlato.get(firma);
          if (hit) return hit;
          const ficha = (p && Array.isArray(p.guarniciones)) ? p : Object.assign({}, p, this.fichaComplementosDePlato(p));
          const vista = {
            variaciones: (ficha.variaciones || []).join(' · '),
            guarniciones: this.guarnicionesDePlato(ficha),
            esMenu: this.esPlatoDeMenu(p, null)
          };
          this._cacheVistaPlato.set(firma, vista);
          return vista;
        },

        platoEstaVinculadoAProductoActual(nombrePlato) {
          const n = this.norm(nombrePlato || '');
          if (!n) return false;
          const prod = this.productoRelacionActual();
          const firma = (this._revRelacion || 0) + '|' + (prod && prod.id) + '|' + (((this.config && this.config.relaciones) || []).length);
          if (!this._nombresVinculados || this._nombresVinculados.firma !== firma) {
            const set = new Set();
            this.relacionesDeFila(prod).forEach((r) => set.add(this.norm(r.plato)));
            this._nombresVinculados = { firma, set };
          }
          return this._nombresVinculados.set.has(n);
        },

        vincularPlatoRapidoDesdeCatalogo(platoObj) {
          if (!platoObj || !platoObj.nombre) return;
          const prod = this.productoRelacionActual();
          this.nuevaRelacion.rubro = prod.id === 'pechuga' ? 'Pechuga de Pollo' : prod.nombre;
          this.nuevaRelacion.plato = platoObj.nombre;
          const vistaPlato = this.vistaDePlatoCarta(platoObj);
          const tipo = this.tipoPiezaDeRelacion({ plato: platoObj.nombre, rubro: prod.nombre, unidadNota: '', complemento: '' }, platoObj, prod);
          const esMenu = this.norm(prod.nombre + ' ' + platoObj.nombre).includes('menu');
          const nota = [];
          if (tipo) nota.push('Tipo: ' + tipo);
          if (esMenu) nota.push('Menú');
          if (vistaPlato.guarniciones) nota.push('Guarnición: ' + vistaPlato.guarniciones);
          this.nuevaRelacion.complemento = nota.join(' · ') || platoObj.categoria || '';
          this.nuevaRelacion.cantidad = Number(this.nuevaRelacion.cantidad) || 1;
          this.agregarLineaRelacion();
        },

        desvincularPlatoDesdeCatalogo(nombrePlato) {
          const n = this.norm(nombrePlato || '');
          if (!n) return;
          const rel = this.relacionesDeProductoActual().find((r) => this.norm(r.plato) === n);
          if (rel) {
            this.eliminarRelacion(rel.id);
            this.animarModificacionRelacion(null, this.productoRelacionId);
          }
        },

        animarModificacionRelacion(relId, prodId = null) {
          const pid = prodId || this.productoRelacionId;
          if (this._relAnimTimer) clearTimeout(this._relAnimTimer);
          this.ultimaRelacionModificadaId = relId;
          this.ultimoProductoModificadoId = pid;
          this._relAnimTimer = setTimeout(() => {
            if (this.ultimaRelacionModificadaId === relId) this.ultimaRelacionModificadaId = null;
            if (this.ultimoProductoModificadoId === pid) this.ultimoProductoModificadoId = null;
          }, 1100);
          if (this._relAnimTimer && typeof this._relAnimTimer.unref === 'function') {
            this._relAnimTimer.unref();
          }
        },

        togglePanelCrearProductoInline() {
          if (!this.panelCrearProductoInline) {
            this.abrirModalCrearProducto(false);
            this.showCrearProductoModal = false;
            this.panelCrearProductoInline = true;
          } else {
            this.panelCrearProductoInline = false;
          }
        },

        editarCampoRelacionInline(relId, campo, valor) {
          const rel = (this.config.relaciones || []).find((r) => r.id === relId);
          if (!rel) return;
          const anterior = { plato: rel.plato, rubro: rel.rubro };
          if (campo === 'plato') {
            const limpio = String(valor || '').trim();
            if (!limpio) return;
            rel.plato = limpio;
          } else if (campo === 'complemento') {
            rel.complemento = String(valor || '').trim();
          } else if (campo === 'unidadNota') {
            rel.unidadNota = String(valor || '').trim() || 'unid';
          }
          this.marcarRelacionManual(rel, anterior);
          this.animarModificacionRelacion(rel.id);
          this.playUiSound();
          this.toastMessage = 'Vínculo guardado: ' + rel.plato;
        },

        editarProductoActualInline(campo, valor) {
          const prod = this.productoRelacionActual();
          const row = this.getRow(prod.id);
          if (!row) return;
          if (campo === 'nombre') {
            const limpio = String(valor || '').trim();
            if (!limpio) return;
            row.nombre = limpio;
          } else if (campo === 'unidad') {
            row.unidad = String(valor || 'unid').trim();
          }
          this.invalidarCachesRelacion();
          this.animarModificacionRelacion(null, prod.id);
          this.playUiSound();
          this.toastMessage = 'Producto actualizado en línea: ' + row.nombre;
        },

        cambiarConsumoRelacionInline(relId, nuevaCantidad) {
          const rel = (this.config.relaciones || []).find((r) => r.id === relId);
          if (!rel) return;
          const num = parseFloat(nuevaCantidad);
          if (Number.isNaN(num) || num <= 0) return;
          rel.cantidad = num;
          this.marcarRelacionManual(rel);
          this.invalidarCachesRelacion();
          this.animarModificacionRelacion(rel.id);
          this.playUiSound();
          this.toastMessage = 'Consumo guardado: ' + rel.plato + ' ahora descuenta ' + this.formatDecimalComa(rel.cantidad) + '.';
        },

        toggleCocidoProductoActual() {
          const prod = this.productoRelacionActual();
          const row = this.getRow(prod.id);
          if (!row || prod.esMateria) return;
          row.tieneCocido = !row.tieneCocido;
          this.invalidarCachesRelacion();
          const op = (this.cocidoOpciones || []).find((o) => o.clave === prod.clave);
          if (op) op.tieneCocido = row.tieneCocido;
          this.playUiSound();
          this.toastMessage = row.nombre + ': ' + (row.tieneCocido ? 'Habilitado Crudo + Cocido' : 'Configurado como Solo Crudo');
        },

        reservaDeProductoActual() {
          const prod = this.productoRelacionActual();
          const row = this.getRow(prod.id);
          if (row && row.reservaClave !== undefined) return row.reservaClave || '';
          const op = (this.cocidoOpciones || []).find((o) => o.clave === prod.clave);
          return (op && op.reservaClave) || '';
        },

        cambiarReservaProductoActual(nuevaReservaClave) {
          const prod = this.productoRelacionActual();
          const row = this.getRow(prod.id);
          if (row) row.reservaClave = nuevaReservaClave || '';
          const op = (this.cocidoOpciones || []).find((o) => o.clave === prod.clave);
          if (op) op.reservaClave = nuevaReservaClave || '';
          this.playUiSound();
          this.toastMessage = 'Reserva de ' + prod.nombreVista + ' actualizada.';
        },

        todosLosMapasSemanticosVista() {
          const guardados = this.catalogoMapasSemanticos();
          return guardados
            .map((m) => this.obtenerMapaSemanticoVista(m.id))
            .filter((v) => v && v.tieneMapa);
        },

        platoCartaSeleccionadoInfo() {
          const nom = this.nuevaRelacion && this.nuevaRelacion.plato;
          return (this.platosCarta || []).find((p) => p.nombre === nom) || (this.platosCarta && this.platosCarta[0]) || null;
        },

        catalogoMapasSemanticos() {
          const firma = (this._revRelacion || 0) + '|' + ((this.mapas || []).length);
          if (this._cacheMapasCat && this._cacheMapasCat.firma === firma) return this._cacheMapasCat.list;
          const fuente = (this.mapas && this.mapas.length) ? this.mapas : this.mapasRespaldo();
          const tipoLabelDe = (t) => t === 'despiece' ? 'Despiece' : (t === 'manual' ? 'Manual' : 'Directo');
          const list = fuente.map((m) => ({
            id: m.id,
            nombre: m.nombre,
            tipo: m.tipo,
            tipoLabel: tipoLabelDe(m.tipo)
          }));
          this._cacheMapasCat = { firma, list };
          return list;
        },

        seleccionarMapaSemantico(mapaId) {
          this.mapaSemanticoSeleccionadoId = mapaId;
          this.forzarSinMapaRelacion = false;
        },

        esNodoSeleccionadoEnMapa(clave) {
          const prod = this.productoRelacionActual();
          return prod && prod.clave === clave;
        },

        obtenerMapaSemanticoVista(mapaIdOverride = null) {
          if (mapaIdOverride) return this.armarMapaSemanticoVista(mapaIdOverride);
          const firma = [
            this.mapaSemanticoSeleccionadoId || '',
            this.forzarSinMapaRelacion ? 1 : 0,
            this.productoRelacionId || '',
            this._revRelacion || 0,
            (this.mapas || []).length
          ].join('|');
          if (this._cacheMapaVista && this._cacheMapaVista.firma === firma) return this._cacheMapaVista.obj;
          const obj = this.armarMapaSemanticoVista(null);
          this._cacheMapaVista = { firma, obj };
          return obj;
        },

        armarMapaSemanticoVista(mapaIdOverride = null) {
          const prod = this.productoRelacionActual();
          if (!mapaIdOverride && (this.forzarSinMapaRelacion || !this.mapaSemanticoSeleccionadoId)) {
            return { tieneMapa: false, id: '', tipoLabel: 'Sin transformación', ramas: [] };
          }
          const id = mapaIdOverride || this.mapaSemanticoSeleccionadoId || prod.mapaId || 'pollo-fresco';
          const fuente = (this.mapas && this.mapas.length) ? this.mapas : this.mapasRespaldo();
          const mapa = fuente.find((m) => m.id === id) || fuente[0];
          if (!mapa) {
            return { tieneMapa: false, id: '', tipoLabel: 'Sin transformación', ramas: [] };
          }

          if (mapa.id === 'pollo-fresco') {
            const factorPiernaFilete = Number(this.config.factorFiletesPorPierna) || 0;
            return {
              tieneMapa: true,
              id: 'pollo-fresco',
              nombre: 'Pollo fresco',
              tipo: 'despiece',
              tipoLabel: 'Despiece',
              origenNombre: 'Pollo fresco',
              origenClave: 'pollo-origen',
              origenSubtexto: '1 pollo fresco = 2 Pechos de Pollo y 2 Piernas de Pollo',
              resumenRegla: '1 pollo fresco produce a la vez 2 Pechos de Pollo y 2 Piernas de Pollo. 1 pecho produce 2 filetes. 2 octavos restan 1 pecho o 1 pierna.',
              notaNoSuma: 'Esos cortes no se suman entre sí',
              ramas: [
                {
                  clave: 'pechuga-pollo',
                  nombre: 'Pecho de Pollo',
                  color: '#38bdf8',
                  factorTexto: 'Factor: 1 pollo = 2 Pechos de Pollo',
                  subFactorTexto: 'Factor: 1 pecho = 2 filetes',
                  notaCorte: 'Del pecho cuelgan los platos de filete, chicharrón, chaufa, lomo saltado y Pecho a la leña. También puede pasar a Octavo de pollo: 2 octavos = 1 pecho.',
                  platos: [
                    { nombre: 'Filete de Pollo', complemento: 'A31', cantidad: 1, esAderezo: false },
                    { nombre: 'Milanesa de pollo', complemento: 'A32', cantidad: 1, esAderezo: false },
                    { nombre: 'Filete junior', complemento: 'U342 · Descuenta 0,5', cantidad: 0.5, esAderezo: false },
                    { nombre: 'Fuente de Chicharrón de pollo', complemento: 'A33', cantidad: 2, esAderezo: false },
                    { nombre: 'Arroz chaufa de pollo', complemento: 'A64', cantidad: 1, esAderezo: false },
                    { nombre: 'Chicharrón de pollo acevichada', complemento: 'A36', cantidad: 1, esAderezo: false },
                    { nombre: 'Chicharrón de pollo a la BBQ', complemento: 'A35', cantidad: 1, esAderezo: false },
                    { nombre: 'Chicharrón de pollo chico', complemento: 'A34', cantidad: 1, esAderezo: false },
                    { nombre: 'Lomo saltado de pollo', complemento: 'A50', cantidad: 1, esAderezo: false },
                    { nombre: 'Pecho a la leña', complemento: 'Aderezo', cantidad: 1, esAderezo: true }
                  ]
                },
                {
                  clave: 'pierna-pollo',
                  nombre: 'Pierna de Pollo',
                  color: '#34d399',
                  factorTexto: 'Factor: 1 pollo = 2 Piernas de Pollo',
                  subFactorTexto: factorPiernaFilete > 0 ? ('Factor pierna → filete: ' + factorPiernaFilete) : 'Pierna → filete: solo si factor > 0',
                  notaCorte: 'La pierna solo pasa a filete si el factor es mayor que 0. También puede pasar a Octavo de pollo: 2 octavos = 1 pierna. De la pierna cuelgan:',
                  platos: [
                    { nombre: 'Pollo pachamanca pierna', complemento: 'Pachamanca', cantidad: 1, esAderezo: true },
                    { nombre: 'Pierna a la leña', complemento: 'Solo crudo', cantidad: 1, esAderezo: true },
                    { nombre: 'Pollada', complemento: 'A37 · Crudo y cocido', cantidad: 1, esAderezo: true }
                  ]
                },
                {
                  clave: 'octavo-pollo',
                  nombre: 'Octavo de pollo',
                  color: '#fbbf24',
                  factorTexto: '2 octavos = 1 pecho o 1 pierna',
                  subFactorTexto: 'Elige pecho o pierna',
                  notaCorte: 'El stock de cada plato se separa por corte de pecho o pierna.',
                  platos: [
                    { nombre: 'Arroz con pollo', complemento: 'Octavo de pollo', cantidad: 1, esAderezo: true },
                    { nombre: 'Pollo a la olla', complemento: 'Octavo de pollo', cantidad: 1, esAderezo: true },
                    { nombre: 'Caldo de pollo', complemento: 'Octavo de pollo', cantidad: 1, esAderezo: true }
                  ]
                }
              ]
            };
          }

          if (mapa.id === 'panceta') {
            return {
              tieneMapa: true,
              id: 'panceta',
              nombre: 'Panceta',
              tipo: 'manual',
              tipoLabel: 'Manual',
              origenNombre: 'Panceta entera',
              origenClave: 'panceta',
              origenSubtexto: 'Factor fijo: 1 panceta = 6 Tiras de panceta',
              resumenRegla: '1 panceta = 6 Tiras de panceta (factor fijo). De Tira sale Pieza de panceta con conteo manual del cocinero.',
              notaNoSuma: 'Los platos cuelgan de Pieza de panceta',
              ramas: [
                {
                  clave: 'tira-panceta',
                  nombre: 'Tira de panceta → Pieza de panceta',
                  color: '#38bdf8',
                  factorTexto: 'Factor fijo: 1 panceta = 6 Tiras',
                  subFactorTexto: 'Tira → Trozo: conteo manual (sin factor fijo)',
                  notaCorte: 'La tira no se vende directo. Los platos descuentan de Pieza de panceta (solo cocido):',
                  platos: [
                    { nombre: 'Chancho a la leña con frejol + arroz + zarza criolla y yuca', complemento: 'A38', cantidad: 4, esAderezo: false },
                    { nombre: 'Chancho a la leña con papa frita o doradas + arroz + ensalada', complemento: 'A39', cantidad: 4, esAderezo: false },
                    { nombre: 'Mix a la leña', complemento: 'A45', cantidad: 3, esAderezo: false },
                    { nombre: 'Chancho a la BBQ', complemento: 'A40', cantidad: 6, esAderezo: false },
                    { nombre: 'Chaufa de chancho', complemento: 'A66', cantidad: 1, esAderezo: false }
                  ]
                }
              ]
            };
          }

          if (mapa.id === 'carnero') {
            return {
              tieneMapa: true,
              id: 'carnero',
              nombre: 'Seco de carnero',
              tipo: 'directo',
              tipoLabel: 'Crudo → Cocido',
              origenNombre: 'Seco de carnero',
              origenClave: 'seco-cordero',
              origenSubtexto: 'Entra crudo',
              resumenRegla: '1 Seco de carnero crudo = 1 Seco de carnero cocido.',
              notaNoSuma: 'La venta resta el cocido de Seco de carnero.',
              ramas: [
                {
                  clave: 'seco-cordero',
                  nombre: 'Seco de carnero cocido',
                  color: '#d4af37',
                  factorTexto: '1 crudo = 1 cocido',
                  subFactorTexto: '',
                  notaCorte: 'La venta de Seco de carnero o de cordero resta el cocido.',
                  platos: [
                    { nombre: 'Seco de carnero', complemento: 'Carta', cantidad: 1, esAderezo: false }
                  ]
                }
              ]
            };
          }

          if (mapa.id === 'arroz') {
            return {
              tieneMapa: true,
              id: 'arroz',
              nombre: 'Arroz',
              tipo: 'despiece',
              tipoLabel: 'Despiece',
              origenNombre: 'Arroz crudo',
              origenClave: 'arroz',
              origenSubtexto: 'Se reparte en blanco, verde + pato y beata',
              resumenRegla: 'De 1 arroz crudo salen 8 blanco o 6 verde + pato. Beata usa su factor.',
              notaNoSuma: 'Factores por 1 unidad de arroz crudo',
              ramas: [
                { clave: 'arroz-blanco', nombre: 'Arroz blanco', color: '#38bdf8', factorTexto: 'Factor: 8', subFactorTexto: 'Guarnición general', notaCorte: '', platos: [{ nombre: 'Platos con guarnición de arroz blanco', complemento: 'Carta', cantidad: 1, esAderezo: false }] },
                { clave: 'arroz-verde', nombre: 'Arroz verde + Pato', color: '#34d399', factorTexto: 'Factor: 6', subFactorTexto: '1 crudo = 6', notaCorte: '', platos: [{ nombre: 'Arroz con pato', complemento: 'Sale de este arroz', cantidad: 1, esAderezo: false }] },
                { clave: 'arroz-beata', nombre: 'Arroz Beata', color: '#d4af37', factorTexto: 'Factor: 1', subFactorTexto: 'Según configuración', notaCorte: '', platos: [] }
              ]
            };
          }

          if (mapa.id === 'carnes-directo') {
            return {
              tieneMapa: true,
              id: 'carnes-directo',
              nombre: 'Carnes y trucha',
              tipo: 'directo',
              tipoLabel: 'Directo',
              origenNombre: 'Carnes y trucha',
              origenClave: 'bisteck',
              origenSubtexto: 'Entran como producto directo sin despiece intermedio',
              resumenRegla: 'Cada producto entra directo a su propia fila en Inventario Tabla (relación 1 a 1).',
              notaNoSuma: 'Tipo directo',
              ramas: [
                {
                  clave: 'bisteck',
                  nombre: 'Productos directos de la hoja',
                  color: '#d4af37',
                  factorTexto: 'Factor: 1 a 1 directo',
                  subFactorTexto: '',
                  notaCorte: 'Cada venta resta directamente de su fila en Inventario Tabla:',
                  platos: [
                    { nombre: 'Carne Bistec', complemento: 'bisteck', cantidad: 1, esAderezo: false },
                    { nombre: 'Lomo Fino', complemento: 'lomo-fino', cantidad: 1, esAderezo: false },
                    { nombre: 'Chicharrón de chancho crudo', complemento: 'chicharron-chancho', cantidad: 1, esAderezo: false },
                    { nombre: 'Cuy', complemento: 'cuy', cantidad: 1, esAderezo: false },
                    { nombre: 'Trucha entera', complemento: 'trucha', cantidad: 1, esAderezo: false },
                    { nombre: 'Filete de trucha', complemento: 'filete-trucha', cantidad: 1, esAderezo: false }
                  ]
                }
              ]
            };
          }

          if (mapa.id === 'pato-fresco') {
            return {
              tieneMapa: true,
              id: 'pato-fresco',
              nombre: 'Pato fresco',
              tipo: 'despiece',
              tipoLabel: 'Despiece',
              origenNombre: 'Pato fresco',
              origenClave: 'pato',
              origenSubtexto: '1 pato fresco = 2 Pechugas de pato y 2 Piernas de pato',
              resumenRegla: '1 pato fresco = 2 Pechugas de pato y 2 Piernas de pato. Arroz con pato descuenta según el complemento elegido.',
              notaNoSuma: 'Pechuga y pierna llevan crudo y cocido',
              ramas: [
                {
                  clave: 'pechuga-pato',
                  nombre: 'Pechuga de pato',
                  color: '#38bdf8',
                  factorTexto: 'Factor: 1 pato = 2 Pechugas de pato',
                  subFactorTexto: 'Crudo y cocido',
                  notaCorte: 'De la pechuga cuelga Arroz con pato a la chiclayana con complemento pecho:',
                  platos: [
                    { nombre: 'Arroz con pato a la chiclayana', complemento: 'pecho', cantidad: 1, esAderezo: false }
                  ]
                },
                {
                  clave: 'pierna-pato',
                  nombre: 'Pierna de pato',
                  color: '#34d399',
                  factorTexto: 'Factor: 1 pato = 2 Piernas de pato',
                  subFactorTexto: 'Crudo y cocido',
                  notaCorte: 'De la pierna cuelga el mismo plato con complemento pierna:',
                  platos: [
                    { nombre: 'Arroz con pato a la chiclayana', complemento: 'pierna', cantidad: 1, esAderezo: false }
                  ]
                }
              ]
            };
          }

          if (mapa.id === 'pescado-trans') {
            return {
              tieneMapa: true,
              id: 'pescado-trans',
              nombre: 'Pieza de pescado',
              tipo: 'directo',
              tipoLabel: 'Directo',
              origenNombre: 'Pieza de pescado',
              origenClave: 'pieza-pescado',
              origenSubtexto: 'Ingreso directo. Los platos vinculados restan la pieza',
              resumenRegla: 'El stock es de piezas. Los platos vinculados restan Pieza de pescado.',
              notaNoSuma: 'Consumo por plato vendido',
              ramas: [
                {
                  clave: 'pieza-pescado',
                  nombre: 'Pieza de pescado',
                  color: '#38bdf8',
                  factorTexto: 'Transformación manual (sin factor fijo)',
                  subFactorTexto: '',
                  notaCorte: 'De Pieza de pescado cuelgan:',
                  platos: [
                    { nombre: 'Duo marino', complemento: 'A84', cantidad: 2, esAderezo: false },
                    { nombre: 'Ceviche', complemento: 'Carta', cantidad: 1, esAderezo: false },
                    { nombre: 'Ceviche de pescado', complemento: 'A73', cantidad: 1, esAderezo: false },
                    { nombre: 'Chicharrón de pescado', complemento: 'A80', cantidad: 1, esAderezo: false },
                    { nombre: 'Jalea de pescado', complemento: 'A77', cantidad: 1, esAderezo: false },
                    { nombre: 'Pescado frito', complemento: 'Carta', cantidad: 1, esAderezo: false }
                  ]
                }
              ]
            };
          }

          if (mapa.id === 'pota') {
            return {
              tieneMapa: true,
              id: 'pota',
              nombre: 'Pieza de pota',
              tipo: 'directo',
              tipoLabel: 'Directo',
              origenNombre: 'Pieza de pota',
              origenClave: 'pieza-pota',
              origenSubtexto: 'Ingreso directo. Los platos vinculados restan la pieza',
              resumenRegla: 'El stock es de piezas. Los platos vinculados restan Pieza de pota.',
              notaNoSuma: 'Consumo por plato vendido',
              ramas: [
                {
                  clave: 'pieza-pota',
                  nombre: 'Pieza de pota',
                  color: '#34d399',
                  factorTexto: 'Transformación manual (sin factor fijo)',
                  subFactorTexto: '',
                  notaCorte: 'De Pieza de pota cuelgan:',
                  platos: [
                    { nombre: 'Ceviche con chicharrón de pota', complemento: 'A75', cantidad: 1, esAderezo: false },
                    { nombre: 'Chicharrón de pota', complemento: 'A81', cantidad: 1, esAderezo: false }
                  ]
                }
              ]
            };
          }

          // Mapa creado por el usuario
          const colores = ['#38bdf8', '#34d399', '#d4af37', '#f472b6'];
          const ramasCustom = (mapa.cortes && mapa.cortes.length)
            ? mapa.cortes.map((c, idx) => ({
                clave: c.clave,
                nombre: c.nombre,
                color: colores[idx % colores.length],
                factorTexto: mapa.tipo === 'manual' ? 'Manual (sin factor fijo)' : ('Factor: ' + (c.factor || 1)),
                subFactorTexto: '',
                notaCorte: '',
                platos: (mapa.platos || []).filter((p) => p.cuelgaDe === c.clave).map((p) => ({
                  nombre: p.nombre,
                  complemento: p.complemento || '',
                  cantidad: p.cantidad || 1,
                  esAderezo: p.venta === false
                }))
              }))
            : [
                {
                  clave: (mapa.origen && mapa.origen.clave) || mapa.id,
                  nombre: (mapa.origen && mapa.origen.nombre) || mapa.nombre,
                  color: '#d4af37',
                  factorTexto: 'Directo 1 a 1',
                  subFactorTexto: '',
                  notaCorte: '',
                  platos: (mapa.platos || []).map((p) => ({
                    nombre: p.nombre,
                    complemento: p.complemento || '',
                    cantidad: p.cantidad || 1,
                    esAderezo: p.venta === false
                  }))
                }
              ];

          return {
            tieneMapa: true,
            id: mapa.id,
            nombre: mapa.nombre,
            tipo: mapa.tipo,
            tipoLabel: mapa.tipo === 'despiece' ? 'Despiece' : (mapa.tipo === 'manual' ? 'Manual' : 'Directo'),
            origenNombre: (mapa.origen && mapa.origen.nombre) || mapa.nombre,
            origenClave: (mapa.origen && mapa.origen.clave) || mapa.id,
            origenSubtexto: this.textoMapa(mapa),
            resumenRegla: this.textoMapa(mapa),
            notaNoSuma: 'Mismo mapa que Transformar',
            ramas: ramasCustom
          };
        },

        verEnTransformarDesdeRelacion() {
          this.irA('transformar');
          this.toastMessage = 'Vista abierta en Transformar (sin ejecutar Pasar a la hoja).';
        },

        editarMapaActualDesdeRelacion() {
          const vista = this.obtenerMapaSemanticoVista();
          const fuente = (this.mapas && this.mapas.length) ? this.mapas : this.mapasRespaldo();
          if (!this.mapas || !this.mapas.length) this.mapas = JSON.parse(JSON.stringify(fuente));
          const encontrado = this.mapas.find((m) => m.id === vista.id) || this.mapas[0];
          if (encontrado) {
            this.editarMapa(encontrado);
            this.editorMapasAbierto = true;
          } else {
            this.abrirEditorMapas();
          }
        },

        abrirModalCrearProducto(conEjemploEstado2) {
          this.crearProductoError = '';
          if (conEjemploEstado2) {
            this.nuevoProductoForm = {
              nombre: 'Pavo criollo fresco',
              clave: 'pavo-criollo',
              claveEditada: false,
              unidad: 'unid',
              grupo: 'carnes',
              materiaPrima: false,
              tieneCocido: true,
              reservaClave: 'pechuga-pollo',
              modoTransformacion: 'nuevo',
              mapaExistenteId: 'pollo-fresco',
              rolEnMapaExistente: 'corte',
              factorExistente: 2,
              mapaNuevoNombre: 'Pavo criollo',
              mapaNuevoTipo: 'despiece',
              cortes: [
                { nombre: 'Pecho de pavo', clave: 'pecho-pavo', factor: 2 },
                { nombre: 'Pierna de pavo', clave: 'pierna-pavo', factor: 2 }
              ],
              platos: [
                { nombre: 'Pavo a la leña', cuelgaDe: 'pecho-pavo', cantidad: 1 }
              ]
            };
          } else {
            this.nuevoProductoForm = {
              nombre: '',
              clave: '',
              claveEditada: false,
              unidad: 'unid',
              grupo: 'carnes',
              materiaPrima: false,
              tieneCocido: true,
              reservaClave: '',
              modoTransformacion: 'ninguno',
              mapaExistenteId: 'pollo-fresco',
              rolEnMapaExistente: 'corte',
              factorExistente: 1,
              mapaNuevoNombre: '',
              mapaNuevoTipo: 'despiece',
              cortes: [{ nombre: '', clave: '', factor: 2 }],
              platos: []
            };
          }
          this.showCrearProductoModal = true;
        },

        actualizarClaveSugeridaProducto() {
          if (this.nuevoProductoForm.claveEditada) return;
          const base = String(this.nuevoProductoForm.nombre || '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '');
          this.nuevoProductoForm.clave = base;
          if (!this.nuevoProductoForm.mapaNuevoNombre) {
            this.nuevoProductoForm.mapaNuevoNombre = this.nuevoProductoForm.nombre;
          }
        },

        gruposParaNuevoProducto() {
          return [
            { id: 'pescados', etiqueta: '🐟 Pescados (Mariscos, trucha, pieza)' },
            { id: 'pollo', etiqueta: '🍗 Pollo' },
            { id: 'pato', etiqueta: '🦆 Pato' },
            { id: 'panceta', etiqueta: '🥓 Panceta' },
            { id: 'carnes', etiqueta: '🥩 Carnes' },
            { id: 'carnero', etiqueta: '🍖 Carnero' },
            { id: 'arroz', etiqueta: '🍚 Arroces' },
            { id: 'suelto', etiqueta: '🍽️ Fila suelta' }
          ];
        },

        grupoTablaDeProducto(grupo) {
          const id = String(grupo || '').trim();
          if (!id || id === 'suelto') return null;
          if (id === 'arroces') return 'arroz';
          return id;
        },

        ubicarProductoEnGrupo(id, nombre, grupo) {
          if (!id || !grupo) return;
          const hoja = { id: id, nombre: nombre || id, open: true };
          const bosque = this.bosquesGrupo[grupo];
          if (Array.isArray(bosque)) {
            if (!bosque.some((n) => n && n.id === id)) bosque.push(hoja);
            return;
          }
          const raiz = grupo === 'pollo' ? this.arbolPollo : this.arbolesGrupo[grupo];
          if (!raiz) return;
          raiz.children = raiz.children || [];
          if (!raiz.children.some((n) => n && n.id === id)) raiz.children.push(hoja);
        },

        incorporarProductoPropio(def) {
          if (!def || this.esRubroRetirado(def.clave) || this.esRubroRetirado(def.nombre)) return null;
          const clave = String(def.clave || '').trim();
          const nombre = String(def.nombre || '').trim();
          if (!clave || !nombre || !/^[a-z0-9]+(?:-[a-z0-9]+){0,12}$/.test(clave)) return null;
          const id = clave.replace(/-/g, '_');
          const grupo = this.grupoTablaDeProducto(def.grupo);
          const materia = def.materiaPrima === true;
          this.claveDeFila[id] = clave;
          let row = this.filaReal(id);
          if (!row) {
            row = {
              id: id,
              grupo: grupo,
              nombre: nombre,
              detalle: def.detalle || (materia ? 'Solo se transforma' : 'Creado en Relación de platos'),
              unidad: def.unidad || 'unid',
              saldoAnterior: 0,
              ingreso: 0,
              correccion: 0,
              venta: 0,
              cubierta: 0,
              ritmoVentaDiario: 0,
              transformacion: 0,
              destinoTrans: '',
              inventario: null,
              saldoAnteriorCocido: 0,
              ingresoCocido: 0,
              correccionCocido: 0,
              ventaCocido: 0,
              cubiertaCocido: 0,
              transformacionCocido: 0,
              inventarioCocido: null,
              crudo: 0,
              cocido: 0,
              tieneCocido: !materia && def.tieneCocido === true,
              reservaClave: materia ? '' : (def.reservaClave || ''),
              _materiaPrima: materia,
              _propio: true,
              _tieneCocidoPedido: !materia && def.tieneCocido === true,
              _reservaPedida: materia ? '' : (def.reservaClave || '')
            };
            this.rows.push(row);
          } else if (row._propio) {
            row.nombre = nombre;
            row.grupo = grupo;
            row.unidad = def.unidad || row.unidad || 'unid';
            if (def.detalle) row.detalle = def.detalle;
            row._materiaPrima = materia;
            row._tieneCocidoPedido = !materia && def.tieneCocido === true;
            row._reservaPedida = materia ? '' : (def.reservaClave || '');
          }
          this.ubicarProductoEnGrupo(id, row.nombre, grupo);
          if (!(this.cocidoOpciones || []).some((o) => o && o.clave === clave)) {
            this.cocidoOpciones.push({
              clave: clave,
              nombre: row.nombre,
              materia: materia,
              tieneCocido: row._tieneCocidoPedido === true,
              reservaClave: row._reservaPedida || ''
            });
          }
          return row;
        },

        listaProductosPropios() {
          return (this.rows || []).filter((r) => r && r._propio).map((r) => ({
            clave: this.claveDeFila[r.id] || String(r.id || '').replace(/_/g, '-'),
            nombre: r.nombre,
            unidad: r.unidad || 'unid',
            grupo: r.grupo || 'suelto',
            detalle: r.detalle || '',
            tieneCocido: r._tieneCocidoPedido === true,
            reservaClave: r._reservaPedida || '',
            materiaPrima: r._materiaPrima === true
          }));
        },

        persistirProductosLocal() {
          try {
            localStorage.setItem('inventario-productos-propios', JSON.stringify(this.listaProductosPropios()));
          } catch (e) {}
        },

        rehidratarProductosLocal() {
          let lista = [];
          try {
            const raw = localStorage.getItem('inventario-productos-propios');
            lista = raw ? JSON.parse(raw) : [];
          } catch (e) {
            lista = [];
          }
          if (!Array.isArray(lista)) return;
          lista.forEach((p) => this.incorporarProductoPropio(p));
        },

        async guardarProductosEnServidor() {
          return this.api('/inventario/productos', {
            method: 'PUT',
            body: JSON.stringify({ productos: this.listaProductosPropios() })
          });
        },

        async cargarProductosServidor() {
          this.rehidratarProductosLocal();
          try {
            const data = await this.api('/inventario/productos');
            (data.productos || []).forEach((p) => this.incorporarProductoPropio(p));
            this.persistirProductosLocal();
          } catch (e) {}
          this.aplicarOpcionesCocido(this.cocidoOpciones);
          this.tocarHoja();
        },

        guardarProductoDesdeRelacion() {
          this.crearProductoError = '';
          const f = this.nuevoProductoForm;
          const nombre = String(f.nombre || '').trim();
          const clave = String(f.clave || '').trim();
          if (!nombre || !clave) {
            this.crearProductoError = 'Completa el nombre y la clave del producto.';
            return;
          }
          if (!/^[a-z0-9]+(?:-[a-z0-9]+){0,12}$/.test(clave)) {
            this.crearProductoError = 'La clave solo puede usar minúsculas, números y guiones. Ej. mariscos.';
            return;
          }
          if (this.esRubroRetirado(clave) || this.esRubroRetirado(nombre)) {
            this.crearProductoError = 'Arroz Chaufa Chancho usa el stock de Pieza de panceta.';
            return;
          }
          const clavesExistentes = new Set(Object.values(this.claveDeFila || {}));
          if (clavesExistentes.has(clave)) {
            this.crearProductoError = 'La clave «' + clave + '» ya existe en Inventario Tabla. Elige otra sin duplicar.';
            return;
          }
          const id = clave.replace(/-/g, '_');
          const tieneCocido = f.materiaPrima ? false : Boolean(f.tieneCocido);
          const reservaClave = f.materiaPrima ? '' : (f.reservaClave || '');
          const nuevaFila = this.incorporarProductoPropio({
            clave: clave,
            nombre: nombre,
            unidad: f.unidad || 'unid',
            grupo: f.grupo,
            detalle: f.materiaPrima ? 'Solo se transforma' : 'Creado en Relación de platos. Listo para vincular platos.',
            tieneCocido: tieneCocido,
            reservaClave: reservaClave,
            materiaPrima: Boolean(f.materiaPrima)
          });
          if (!nuevaFila) {
            this.crearProductoError = 'No se pudo crear el producto en Inventario Tabla.';
            return;
          }

          if (!this.mapas || !this.mapas.length) {
            this.mapas = JSON.parse(JSON.stringify(this.mapasRespaldo()));
          }

          if (f.modoTransformacion === 'existente') {
            const m = this.mapas.find((x) => x.id === f.mapaExistenteId);
            if (m) {
              if (f.rolEnMapaExistente === 'corte') {
                m.cortes = m.cortes || [];
                m.cortes.push({ clave, nombre, factor: Number(f.factorExistente) || 1, factorDesde: '' });
              } else {
                m.platos = m.platos || [];
                m.platos.push({
                  id: clave,
                  nombre,
                  complemento: '',
                  cuelgaDe: (m.origen && m.origen.clave) || '',
                  cantidad: Number(f.factorExistente) || 1,
                  venta: true,
                  aliases: []
                });
              }
              this.mapaSemanticoSeleccionadoId = m.id;
              this.forzarSinMapaRelacion = false;
            }
          } else if (f.modoTransformacion === 'nuevo') {
            const mapaId = clave + '-mapa';
            const cortesLimpios = (f.cortes || [])
              .filter((c) => c && String(c.nombre || '').trim())
              .map((c) => {
                const cClave = String(c.clave || c.nombre).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
                if (cClave && cClave !== clave) {
                  this.incorporarProductoPropio({
                    clave: cClave,
                    nombre: String(c.nombre || '').trim(),
                    unidad: f.unidad || 'unid',
                    grupo: f.grupo,
                    detalle: 'Corte de ' + nombre,
                    tieneCocido: false,
                    reservaClave: '',
                    materiaPrima: false
                  });
                }
                return { clave: cClave, nombre: c.nombre, factor: Number(c.factor) || 1, factorDesde: '' };
              });
            const platosLimpios = (f.platos || [])
              .filter((p) => p && String(p.nombre || '').trim())
              .map((p, idx) => ({
                id: clave + '-pl-' + idx,
                nombre: p.nombre,
                complemento: '',
                cuelgaDe: p.cuelgaDe || (cortesLimpios[0] && cortesLimpios[0].clave) || clave,
                cantidad: Number(p.cantidad) || 1,
                venta: true,
                aliases: []
              }));
            this.mapas.push({
              id: mapaId,
              nombre: String(f.mapaNuevoNombre || nombre).trim(),
              tipo: f.mapaNuevoTipo || 'despiece',
              origen: { clave, nombre },
              cortes: cortesLimpios,
              platos: platosLimpios
            });
            this.mapaSemanticoSeleccionadoId = mapaId;
            this.forzarSinMapaRelacion = false;
          } else {
            this.forzarSinMapaRelacion = true;
          }

          this.persistirProductosLocal();
          if (typeof this.api === 'function') {
            this.guardarProductosEnServidor().catch((e) => {
              this.toastMessage = (e && e.message) || 'El producto quedó en la tabla de esta pantalla. No se pudo guardar en el servidor.';
            });
            if ((f.modoTransformacion === 'nuevo' || f.modoTransformacion === 'existente') && this.mapasCargados) {
              this.guardarMapasEnServidor().catch((e) => {
                this.toastMessage = (e && e.message) || 'No se guardó el mapa de despiece.';
              });
            }
          }
          this.aplicarOpcionesCocido(this.cocidoOpciones);
          this.tocarHoja();
          this.invalidarCachesRelacion();
          const fam = this.familiaDeProducto(nuevaFila);
          if (fam && fam.id) this.familiaFiltroRelacion = fam.id;
          this.productoRelacionId = id;
          this.nuevaRelacion.rubro = nombre;
          this.seleccionarProductoRelacion(id);
          this.showCrearProductoModal = false;
          this.playUiSound();
          this.toastMessage = 'Producto «' + nombre + '» quedó en Inventario Tabla, familia ' + (fam && fam.nombre ? fam.nombre : 'de la hoja') + ', listo para vincular.';
        },

        abrirModalVincularPlato() {
          const prod = this.productoRelacionActual();
          this.vincularModalForm = {
            rubro: prod.id === 'pechuga' ? 'Pechuga de Pollo' : prod.nombre,
            filtro: 'Filete junior',
            plato: 'Filete junior + papas fritas',
            cantidad: 0.5,
            complemento: 'PORCIONES - ADICIONALES (U342)'
          };
          this.showVincularPlatoModal = true;
        },

        platosFiltradosModalVincular() {
          const q = this.norm(this.vincularModalForm.filtro || '');
          const lista = this.platosCarta || [];
          if (!q) return lista;
          return lista.filter((p) =>
            this.norm(p.nombre).includes(q) ||
            this.norm(p.categoria).includes(q) ||
            this.norm(p.complemento).includes(q)
          );
        },

        confirmarVincularPlatoModal() {
          this.nuevaRelacion.rubro = this.vincularModalForm.rubro;
          this.nuevaRelacion.plato = this.vincularModalForm.plato;
          this.nuevaRelacion.cantidad = Number(this.vincularModalForm.cantidad) || 0.5;
          this.nuevaRelacion.complemento = this.vincularModalForm.complemento || '';
          this.agregarLineaRelacion();
          if (!this.relacionError) {
            this.showVincularPlatoModal = false;
          }
        },

        aplicarEstadoRelacion(n) {
          this.irA('platos');
          this.estadoVisualRelacion = n;
          this.relacionError = '';
          if (n === 1) {
            this.showCrearProductoModal = false;
            this.showVincularPlatoModal = false;
            this.productoRelacionId = 'pechuga';
            this.mapaSemanticoSeleccionadoId = 'pollo-fresco';
            this.forzarSinMapaRelacion = false;
            this.nuevaRelacion.rubro = 'Pechuga de Pollo';
          } else if (n === 2) {
            this.showVincularPlatoModal = false;
            this.productoRelacionId = 'pechuga';
            this.mapaSemanticoSeleccionadoId = 'pollo-fresco';
            this.forzarSinMapaRelacion = false;
            this.abrirModalCrearProducto(true);
          } else if (n === 3) {
            this.showCrearProductoModal = false;
            this.productoRelacionId = 'pechuga';
            this.mapaSemanticoSeleccionadoId = 'pollo-fresco';
            this.forzarSinMapaRelacion = false;
            this.abrirModalVincularPlato();
          } else if (n === 4) {
            this.showCrearProductoModal = false;
            this.showVincularPlatoModal = false;
            this.productoRelacionId = 'carne_guiso';
            this.forzarSinMapaRelacion = true;
            this.nuevaRelacion.rubro = 'Seco de Res';
          }
        },

        getRelacionGroups() {
          const map = {};
          this.config.relaciones.forEach(r => {
            if (!map[r.rubro]) map[r.rubro] = [];
            map[r.rubro].push(r);
          });
          return Object.keys(map).map(rubro => ({
            rubro,
            items: map[rubro]
          }));
        },

        toggleRelGroup(rubro) {
          this.relGroupOpen[rubro] = !this.isRelGroupOpen(rubro);
        },

        isRelGroupOpen(rubro) {
          return this.relGroupOpen[rubro] !== false;
        },

        agregarLineaRelacion() {
          const rubroTrim = (this.nuevaRelacion.rubro || '').trim();
          const lower = this.norm(rubroTrim);

          if (lower.includes('ensalada')) {
            this.relacionError = '«' + rubroTrim + '»: falta en la carta (no se controla como producto con stock en Inventario Tabla).';
            return;
          }
          let rubro = rubroTrim;
          if (lower === 'pecho de pollo' || lower === 'pechuga de pollo' || lower === 'pecho') rubro = 'Pechuga de Pollo';
          if (rubro === 'Pechuga de Pollo' && this.esPanConPollo(this.nuevaRelacion.plato)) rubro = 'Sandwich';
          if (lower === 'pierna de pollo' || lower === 'pierna') rubro = 'Pierna de Pollo';
          if (lower.includes('papa frita') || lower.includes('papas fritas') || lower === 'papas') rubro = 'Papas';
          if (lower === 'gaseosa' || lower === 'gaseosas') rubro = 'Gaseosas';
          if (lower === 'agua' || lower === 'aguas' || lower === 'bebida' || lower === 'bebidas') rubro = 'Bebidas';
          if (lower === 'delicia' || lower === 'delicias') rubro = 'Delicias';
          if (lower === 'helado' || lower === 'helados') rubro = 'Helados';
          if (lower === 'hotdog' || lower === 'hot dog') rubro = 'Hotdog';
          if (lower === 'tamal de chancho' || lower === 'tamal chancho') rubro = 'Tamal de chancho';
          if (lower === 'tamal de pollo' || lower === 'tamal pollo') rubro = 'Tamal de pollo';
          this.nuevaRelacion.rubro = rubro;

          if (!rubro) {
            this.relacionError = 'Indica un rubro de inventario válido.';
            return;
          }

          // Validar que el producto exista en Inventario Tabla (o en los rubros admitidos)
          const existeEnTabla = (this.rows || []).some((r) => {
            const aceptados = this.rubrosRelacionDeFila(r.id).concat([r.nombre, this.nombreVistaProductoRelacion(r), this.claveDeFila[r.id]]);
            return aceptados.some((a) => this.norm(a) === this.norm(rubro));
          }) || ['papas', 'tamal de chancho', 'tamal de pollo', 'gaseosas', 'bebidas', 'delicias', 'helados', 'hotdog'].includes(this.norm(rubro));

          if (!existeEnTabla) {
            this.relacionError = '«' + rubroTrim + '»: falta en la carta (no se controla como producto con stock en Inventario Tabla).';
            return;
          }

          const cant = parseFloat(this.nuevaRelacion.cantidad);
          if (Number.isNaN(cant) || cant <= 0) {
            this.relacionError = 'La cantidad decimal debe ser mayor a 0.';
            return;
          }

          this.relacionError = '';
          const nuevoId = Date.now() + Math.floor(Math.random() * 1000);
          const nueva = {
            id: nuevoId,
            rubro: rubro,
            plato: this.nuevaRelacion.plato,
            complemento: this.nuevaRelacion.complemento || '',
            cantidad: cant,
            unidadNota: 'unidad',
            manual: true
          };
          this.config.relaciones.push(nueva);
          this.marcarRelacionManual(nueva);
          this.relGroupOpen[rubro] = true;
          this.invalidarCachesRelacion();
          this.animarModificacionRelacion(nuevoId);
          this.playUiSound();
          this.toastMessage = 'Relación agregada en ' + rubro + '.';
        },

        // Modal Configuración (Conversiones)
        openConversionesModal() {
          this.configError = '';
          this.draftConfig = JSON.parse(JSON.stringify(this.config));
          const actual = this.porClaveCocido(this.cocidoOpciones);
          this.draftCocido = this.filasConfigCocido().map((r) => {
            const clave = this.claveDeFila[r.id];
            const materia = this.esMateriaClave(clave);
            const o = actual[clave];
            const base = (o && typeof o.tieneCocido === 'boolean') ? o : this.opcionCocidoDe(clave);
            const octavo = this.semillaCocido[clave]?.soloCocido;
            return {
              clave,
              nombre: r.nombre,
              materia,
              ...(octavo ? { soloCocido: o?.soloCocido !== false } : {}),
              tieneCocido: clave === 'tira-panceta' || (!materia && clave !== 'panceta' && clave !== 'trozo-panceta' && clave !== 'sandwiches' && base.tieneCocido === true),
              reservaClave: materia || octavo || clave === 'sandwiches' || clave === 'tira-panceta' ? '' : (base.reservaClave || '')
            };
          });
          this.showConversionesModal = true;
        },

        quitarAderezoDraft(idx) {
          this.draftConfig.aderezos.splice(idx, 1);
        },

        agregarAderezoDraft() {
          const nombre = (this.nuevoAderezoNombre || '').trim();
          if (!nombre) return;
          const id = nombre.toLowerCase().replace(/[^a-z0-9]+/g, '_') + '_' + Date.now().toString().slice(-3);
          this.draftConfig.aderezos.push({
            id,
            nombre,
            aceptaPierna: true,
            aceptaPechuga: true,
            isNew: true
          });
          if (!this.despiece.aderezos[id]) {
            this.despiece.aderezos[id] = { piernas: 0, pechugas: 0 };
          }
          this.nuevoAderezoNombre = '';
          this.playUiSound();
        },

        async guardarConfiguracion() {
          if (this.guardandoConfig) return;
          const fPierna = Number(this.draftConfig.factorPiernasPorFresco);
          const fPechuga = Number(this.draftConfig.factorPechugasPorFresco);
          const fFilPech = Number(this.draftConfig.factorFiletesPorPechuga);
          const fCarnero = Number(this.draftConfig.factorCarneroPachamanca);
          const rawFilPierna = String(this.draftConfig.factorFiletesPorPierna ?? '').trim();

          if (!(fPierna > 0) || !(fPechuga > 0) || !(fFilPech > 0) || !(fCarnero > 0)) {
            this.configError = 'Todos los factores obligatorios deben ser mayores que 0.';
            return;
          }

          if (rawFilPierna !== '' && !(Number(rawFilPierna) > 0)) {
            this.configError = 'El factor de pierna → filetes debe quedar vacío o ser mayor que 0.';
            return;
          }

          this.configError = '';
          this.guardandoConfig = true;
          try {
            await this.guardarCocidoConfig();
          } catch (e) {
            this.configError = e.message || 'No se pudo guardar la configuración del stock.';
            return;
          } finally {
            this.guardandoConfig = false;
          }
          const relacionesVivas = this.config.relaciones;
          this.config = JSON.parse(JSON.stringify(this.draftConfig));
          this.config.relaciones = relacionesVivas;
          if (rawFilPierna === '') {
            this.config.factorFiletesPorPierna = '';
            this.despiece.piernasAFilete = 0;
          } else {
            this.config.factorFiletesPorPierna = Number(rawFilPierna);
          }

          this.config.aderezos.forEach(ad => {
            if (!this.despiece.aderezos[ad.id]) {
              this.despiece.aderezos[ad.id] = { piernas: 0, pechugas: 0 };
            }
          });
          this.completarFactoresArroz();

          this.guardarConfigLocal();
          this.volcarConfigAlMapaPollo();
          this.guardarMapasEnServidor().catch((e) => { this.toastMessage = e.message; });
          this.showConversionesModal = false;
          this.toastMessage = 'Configuración guardada. El despiece usa estos factores al pasar a la hoja.';
        },

        async guardarCocidoConfig() {
          const antes = this.porClaveCocido(this.cocidoOpciones);
          const cambios = this.draftCocido.filter((d) => {
            if (d.materia || d.clave === 'sandwiches') return false;
            const a = antes[d.clave] || this.opcionCocidoDe(d.clave);
            if (d.soloCocido !== undefined) return (a.soloCocido !== false) !== d.soloCocido;
            return !!a.tieneCocido !== !!d.tieneCocido || (a.reservaClave || '') !== (d.reservaClave || '');
          });
          if (!cambios.length) return;
          try {
            if (cambios.some((d) => d.soloCocido !== undefined)) await this._colaTransformar;
            for (const d of cambios) {
              const body = d.soloCocido === undefined
                ? { tieneCocido: !!d.tieneCocido, reservaClave: d.reservaClave || '' }
                : { soloCocido: d.soloCocido };
              await this.api('/inventario/rubros/' + encodeURIComponent(d.clave), { method: 'PUT', body: JSON.stringify(body) });
            }
          } finally {
            this._cacheKardex = { tabla: null, transformar: null };
            await this.cargarKardex();
          }
          const guardadas = this.porClaveCocido(this.cocidoOpciones);
          if (cambios.some((d) => d.soloCocido !== undefined && guardadas[d.clave]?.soloCocido !== d.soloCocido)) {
            throw new Error('El servidor no confirmó el modo de stock. Vuelve a intentarlo cuando esté actualizado.');
          }
        },

        porClaveCocido(lista) {
          const m = {};
          (lista || []).forEach((o) => { if (o && o.clave) m[o.clave] = o; });
          return m;
        },

        filasConfigCocido() {
          const vistas = {};
          const materias = [];
          const resto = [];
          const ordenMateria = ['pollo-origen', 'pechuga-pollo', 'pierna-pollo', 'filete'];
          this.rows.forEach((r) => {
            const clave = this.claveDeFila[r.id];
            if (!clave || vistas[clave]) return;
            vistas[clave] = true;
            if (this.esMateriaClave(clave)) materias.push(r);
            else resto.push(r);
          });
          materias.sort((a, b) => ordenMateria.indexOf(this.claveDeFila[a.id]) - ordenMateria.indexOf(this.claveDeFila[b.id]));
          return materias.concat(resto);
        },

        tieneMapa(id) {
          if (!this.mapasCargados) return true;
          return (this.mapas || []).some((m) => m.id === id);
        },

        get familiasMapasFijosTransformar() {
          return {
            arroz: this.tieneMapa('arroz') && 'arroz',
            'pollo-fresco': this.tieneMapa('pollo-fresco') && 'pollo',
            'pollo-baby': 'pollo',
            panceta: this.tieneMapa('panceta') && 'panceta',
            'pescado-trans': this.tieneMapa('pescado-trans') && 'trucha',
            pota: this.tieneMapa('pota') && 'trucha',
            'chicharron-chancho': 'panceta',
            cuy: 'carnes',
            carnero: 'carnero',
            'carnes-directo': this.tieneMapa('carnes-directo') && 'carnes',
            'pachamanca-grupo': 'pachamanca'
          };
        },

        mostrarFamiliaTransformar(familia) {
          return this.familiaTransformar === 'todos' || this.familiaTransformar === familia;
        },

        get mapasFijosVisiblesTransformar() {
          return Object.entries(this.familiasMapasFijosTransformar)
            .filter(([, familia]) => familia && this.mostrarFamiliaTransformar(familia))
            .map(([id]) => id);
        },

        familiaMapaSueltoTransformar(mapa) {
          const id = this.idDeClave(mapa.origen.clave);
          const row = this.getRow(id);
          if (this.filaPachamanca({ id })) return 'pachamanca';
          if (this.familiasTabla.some((familia) => familia.id === row.grupo)) return row.grupo;
          const familia = this.familiaDeProducto({ id, grupo: row.grupo }).id;
          if (familia === 'marinos') return 'trucha';
          return familia === 'suelto' ? 'otros' : familia;
        },

        get familiasConMapasTransformar() {
          const familias = new Set(Object.values(this.familiasMapasFijosTransformar));
          this.mapasSueltos().forEach((mapa) => familias.add(this.familiaMapaSueltoTransformar(mapa)));
          return this.familiasTabla.concat({ id: 'otros', etiqueta: 'Otros' })
            .filter(({ id }) => id === 'todos' || id === this.familiaTransformar || familias.has(id));
        },

        mapasSueltos() {
          const fijos = new Set(['pollo-fresco', 'panceta', 'carnero', 'arroz', 'carnes-directo', 'pescado-trans', 'pota', 'pollo-baby']);
          const primero = ['pato-fresco'];
          const fuente = this.mapasCargados ? (this.mapas || []) : this.mapasRespaldo();
          const lista = fuente.filter((m) => m && m.origen && !fijos.has(m.id));
          const rango = (m) => {
            const i = primero.indexOf(m.id);
            return i === -1 ? primero.length : i;
          };
          return lista
            .map((m, i) => ({ m, i }))
            .sort((a, b) => rango(a.m) - rango(b.m) || a.i - b.i)
            .map((x) => x.m);
        },

        filaIdDePlatoTransformar(idOrClave) {
          const raw = String(idOrClave || '');
          if (!raw || raw === 'filete-pollo' || raw === 'filete_pollo' || raw === 'filete-junior' || raw === 'filete_junior') return '';
          const mapa = {
            'fuente-chi': 'chicharron_pollo',
            fuente_chi: 'chicharron_pollo',
            'chi-chico': 'chicharron_pollo',
            chi_chico: 'chicharron_pollo',
            'chicharron-pollo': 'chicharron_pollo',
            chicharron_pollo: 'chicharron_pollo',
            'chaufa-pollo': 'chaufa_pollo',
            chaufa_pollo: 'chaufa_pollo',
            'salt-pollo': 'salt_pollo',
            salt_pollo: 'salt_pollo',
            'chi-pollo-bbq': 'chi_pollo_bbq',
            chi_pollo_bbq: 'chi_pollo_bbq',
            'chi-pollo-acevichada': 'chi_pollo_acevichada',
            chi_pollo_acevichada: 'chi_pollo_acevichada',
            milanesa: 'milanesa',
            'pachamanca-pollo': 'pollo_pachamanca',
            pollo_pachamanca: 'pollo_pachamanca',
            'pachamanca-pollo-pecho': 'pecho_pachamanca',
            pecho_pachamanca: 'pecho_pachamanca',
            'seco-cordero': 'seco_carnero',
            seco_carnero: 'seco_carnero',
            'pollo-lena': 'pollo_lena',
            pollo_lena: 'pollo_lena',
            'pierna-lena': 'pierna_lena',
            pierna_lena: 'pierna_lena',
            pollada: 'pollada',
            menu: 'menu',
            'menu-pecho': 'menu_pecho',
            menu_pecho: 'menu_pecho',
            'menu-pierna': 'menu_pierna',
            menu_pierna: 'menu_pierna',
            'pachamanca-chancho': 'cerdo_pachamanca',
            cerdo_pachamanca: 'cerdo_pachamanca',
            'pachamanca-res': 'carne_pachamanca',
            carne_pachamanca: 'carne_pachamanca',
            'pachamanca-cordero': 'carnero_pachamanca',
            carnero_pachamanca: 'carnero_pachamanca',
            'octavo-pollo': 'octavo_pollo',
            octavo_pollo: 'octavo_pollo',
            'arroz-pollo': 'arroz_con_pollo',
            arroz_con_pollo: 'arroz_con_pollo',
            'pollo-olla': 'pollo_olla',
            pollo_olla: 'pollo_olla',
            'caldo-pollo': 'caldo_pollo',
            caldo_pollo: 'caldo_pollo'
          };
          const alt = raw.indexOf('-') !== -1 ? raw.replace(/-/g, '_') : raw.replace(/_/g, '-');
          return mapa[raw] || mapa[alt] || (this.filaReal(raw) ? raw : (this.filaReal(alt) ? alt : ''));
        },

        claveDeProductoTransformar(idOrClave) {
          const raw = String(idOrClave || '');
          const mapaClave = {
            pollo_fresco: 'pollo-origen',
            pechuga: 'pechuga-pollo',
            pierna: 'pierna-pollo',
            filete: 'filete',
            'filete-pollo': 'filete',
            filete_pollo: 'filete',
            'filete-junior': 'filete-junior',
            filete_junior: 'filete-junior',
            milanesa: 'milanesa',
            'milanesa-junior': 'milanesa-junior',
            milanesa_junior: 'milanesa-junior',
            'chi-pollo-bbq': 'chi-pollo-bbq',
            chi_pollo_bbq: 'chi-pollo-bbq',
            'chi-pollo-acevichada': 'chi-pollo-acevichada',
            chi_pollo_acevichada: 'chi-pollo-acevichada',
            'fuente-chi': 'chicharron-pollo',
            fuente_chi: 'chicharron-pollo',
            'chi-chico': 'chicharron-pollo',
            chi_chico: 'chicharron-pollo',
            'chicharron-pollo': 'chicharron-pollo',
            chicharron_pollo: 'chicharron-pollo',
            'salt-pollo': 'salt-pollo',
            salt_pollo: 'salt-pollo',
            'chaufa-pollo': 'chaufa-pollo',
            chaufa_pollo: 'chaufa-pollo',
            pollada: 'pollada',
            menu: 'menu',
            'menu-pecho': 'menu-pecho',
            menu_pecho: 'menu-pecho',
            'menu-pierna': 'menu-pierna',
            menu_pierna: 'menu-pierna',
            'pollo-lena': 'pollo-lena',
            pollo_lena: 'pollo-lena',
            'pierna-lena': 'pierna-lena',
            pierna_lena: 'pierna-lena',
            'pachamanca-pollo': 'pachamanca-pollo',
            pollo_pachamanca: 'pachamanca-pollo',
            pecho_pachamanca: 'pachamanca-pollo-pecho',
            seco_carnero: 'seco-cordero',
            'octavo-pollo': 'octavo-pollo',
            octavo_pollo: 'octavo-pollo',
            'arroz-pollo': 'arroz-pollo',
            arroz_con_pollo: 'arroz-pollo',
            'pollo-olla': 'pollo-olla',
            pollo_olla: 'pollo-olla',
            'caldo-pollo': 'caldo-pollo',
            caldo_pollo: 'caldo-pollo',
            'pachamanca-chancho': 'pachamanca-chancho',
            cerdo_pachamanca: 'pachamanca-chancho',
            'pachamanca-res': 'pachamanca-res',
            carne_pachamanca: 'pachamanca-res',
            'pachamanca-cordero': 'pachamanca-cordero',
            carnero_pachamanca: 'pachamanca-cordero'
          };
          return mapaClave[raw] || this.claveDeFila[raw] || raw;
        },

        loteDeAderezo(id) {
          const ad = (this.despiece.aderezos && this.despiece.aderezos[id]) || {};
          const total = (Number(ad.piernas) || 0) + (Number(ad.pechugas) || 0);
          const pideCocido = this.tienePaseCocido(id);
          const pase = pideCocido ? Math.min(total, Math.max(0, Number(this.despiece.paseCocido && this.despiece.paseCocido[id] || 0))) : 0;
          return { total: total, crudo: Math.max(0, total - pase), cocido: pase };
        },

        marcarPadresPintados() {
          this.despiece.padresPintados = {
            fresco: Number(this.despiece.frescos || 0),
            piernaIng: this.piernasObtenidas() + this.ingresoDirectoDe('pierna'),
            piernaTrans: this.piernasUsadas(),
            pechugaIng: this.pechugasObtenidas() + this.ingresoDirectoDe('pechuga'),
            pechugaTrans: this.pechugasUsadas(),
            fileteIng: this.totalFiletesGenerados(),
            fileteTrans: this.filetesUsadosEnPlatos(),
            octavoIng: this.totalOctavos(),
            octavoTrans: this.octavosUsadosEnPlatos()
          };
        },

        aplicarDeltaPadre(row, campo, ahora, clavePintada) {
          if (!row || !row.id) return;
          if (!this.despiece.padresPintados) this.despiece.padresPintados = {};
          const antes = this.despiece.padresPintados[clavePintada];
          const valor = Number(ahora) || 0;
          if (antes === undefined) {
            this.despiece.padresPintados[clavePintada] = valor;
            return;
          }
          const d = valor - (Number(antes) || 0);
          if (d) row[campo] = Math.max(0, (Number(row[campo]) || 0) + d);
          this.despiece.padresPintados[clavePintada] = valor;
        },

        marcarAportePintado() {
          if (!this.despiece.aportePintado) this.despiece.aportePintado = {};
          this.aderezosSinFiletes().forEach((ad) => {
            const lote = this.loteDeAderezo(ad.id);
            this.despiece.aportePintado[ad.id] = { crudo: lote.crudo, cocido: lote.cocido };
          });
        },

        aplicarLotePlato(row, crudoMapa, cocidoMapa) {
          if (!row) return;
          if (!this.despiece.aportePintado) this.despiece.aportePintado = {};
          const antes = this.despiece.aportePintado[row.id];
          if (!antes) {
            this.despiece.aportePintado[row.id] = { crudo: crudoMapa, cocido: cocidoMapa };
            row.crudo = Math.max(0, this.calcSaldoTipo(row, 'crudo'));
            row.cocido = row.tieneCocido ? Math.max(0, this.calcSaldoTipo(row, 'cocido')) : 0;
            return;
          }
          const dC = crudoMapa - (Number(antes.crudo) || 0);
          const dK = cocidoMapa - (Number(antes.cocido) || 0);
          if (dC) row.ingreso = Math.max(0, (Number(row.ingreso) || 0) + dC);
          if (dK) row.ingresoCocido = Math.max(0, (Number(row.ingresoCocido) || 0) + dK);
          this.despiece.aportePintado[row.id] = { crudo: crudoMapa, cocido: cocidoMapa };
          row.crudo = Math.max(0, this.calcSaldoTipo(row, 'crudo'));
          row.cocido = row.tieneCocido ? Math.max(0, this.calcSaldoTipo(row, 'cocido')) : 0;
        },


        stockPlatoTransformar(idOrClave, tipo) {
          const rowId = this.filaIdDePlatoTransformar(idOrClave) || String(idOrClave || '');
          const row = rowId ? this.filaReal(rowId) : null;
          if (!row) return 0;
          return Math.max(0, this.redondear3(this.calcSaldoTipo(row, tipo === 'cocido' ? 'cocido' : 'crudo')));
        },

        tienePaseCocido(idOrClave) {
          const raw = String(idOrClave || '');
          if (!raw || raw === 'filete-pollo' || raw === 'filete_pollo' || this.soloCrudoClave(raw)) return false;
          const clave = this.claveDeProductoTransformar(raw);
          if (!clave || this.esMateriaClave(clave)) return false;
          const rowId = this.filaIdDePlatoTransformar(raw);
          const row = rowId ? this.filaReal(rowId) : null;
          if (row && typeof row.tieneCocido === 'boolean') return row.tieneCocido === true;
          return this.opcionCocidoDe(clave).tieneCocido === true;
        },


        crudoActualTransformar(idOrClave) {
          return this.stockPlatoTransformar(idOrClave, 'crudo');
        },


        cocidoActualTransformar(idOrClave) {
          return this.stockPlatoTransformar(idOrClave, 'cocido');
        },

        moverTipoEnFila(row, desde, hacia, n) {
          const apertura = Math.min(n, this.saldoAnteriorColumnaTipo(row, desde));
          const ingreso = Math.min(this.redondear3(n - apertura), Math.max(0, this.valorTipo(row, 'ingreso', desde)));
          const mover = (base, cantidad) => {
            row[this.campoTipo(base, desde)] = this.redondear3(this.valorTipo(row, base, desde) - cantidad);
            row[this.campoTipo(base, hacia)] = this.redondear3(this.valorTipo(row, base, hacia) + cantidad);
          };
          mover('saldoAnterior', apertura);
          mover('ingreso', ingreso);
          mover('correccion', this.redondear3(n - apertura - ingreso));
        },


        // Pase Crudo → Cocido (o de vuelta) en la misma fila. Se guarda al momento con la hora real,
        // así la venta de comandas que llegue después gasta primero ese cocido.
        pasarCrudoACocido(idOrClave, delta, corte) {
          const raw = String(idOrClave || '');
          const n = this.redondear3(delta);
          if (!n) return false;
          const rowId = this.filaIdDePlatoTransformar(raw) || raw;
          const row = this.filaReal(rowId);
          const clave = row && this.claveDeFila[row.id];
          if (!row || !clave) return this.avisoTransformar('Aviso ámbar: ' + raw + ' no tiene fila en la hoja.');
          if (!row.tieneCocido || !this.tienePaseCocido(row.id)) {
            return this.avisoTransformar('Aviso ámbar: ' + row.nombre + ' no tiene cocido. Actívalo en Configuración → Cocido y reservas.');
          }
          if (this.productoBloqueado(row.id)) return this.avisoTransformar('Aviso ámbar: ' + row.nombre + ' está bloqueado.');
          const desde = n > 0 ? 'crudo' : 'cocido';
          const hacia = n > 0 ? 'cocido' : 'crudo';
          const cant = Math.abs(n);
          const marca = corte ? (' · ' + this.marcaCorte(corte)) : '';
          if (corte && this.stockOctavoPlato(row.id, corte, desde) + 0.0001 < cant) {
            return this.avisoTransformar('Aviso ámbar: no hay suficiente ' + desde + ' de ' + this.marcaCorte(corte) + ' en ' + row.nombre + '.');
          }
          // Lo reservado de ese tipo queda apartado: no se pasa a cocido (ni vuelve a crudo).
          const reservado = this.reservaDe(row.id, desde);
          const disp = this.redondear3(this.calcSaldoTipo(row, desde) - reservado);
          if (disp + 0.0001 < cant) {
            return this.avisoTransformar('Aviso ámbar: ' + row.nombre + ' no tiene ' + desde + ' para pasar a ' + hacia + '. Tiene ' + this.formatNum(Math.max(0, disp)) + (reservado > 0 ? ' libres (' + this.formatNum(reservado) + ' reservados)' : '') + '.');
          }
          this.transformWarning = '';
          this.moverTipoEnFila(row, desde, hacia, cant);
          row.crudo = Math.max(0, this.calcSaldoTipo(row, 'crudo'));
          row.cocido = Math.max(0, this.calcSaldoTipo(row, 'cocido'));
          const ahora = new Date().toISOString();
          const movs = [
            { rubro: clave, clase: 'ingreso', tipoProducto: desde, cantidad: -cant, motivo: 'Pasa a ' + hacia + ' ' + row.nombre + marca, fecha: ahora, nombre: row.nombre },
            { rubro: clave, clase: 'ingreso', tipoProducto: hacia, cantidad: cant, motivo: 'Pasa de ' + desde + ' ' + row.nombre + marca, fecha: ahora, nombre: row.nombre, paseTipo: true }
          ];
          this.anotarMovs(movs);
          this.pulseRowTotal(row.id);
          this.anotarHistorial('transforma', row.nombre + (n > 0 ? ' (Crudo → Cocido)' : ' (Cocido → Crudo)'), (n > 0 ? '+' : '−') + cant + ' cocido');
          this.encolarMovimientos([movs[1]]);
          if (row.id === 'seco_carnero') this.avisarQuedaSecoCarnero();
          return true;
        },


        fijarPaseCrudoACocido(idOrClave, nuevoValorCocido) {
          const objetivo = Math.max(0, this.redondear3(nuevoValorCocido));
          const delta = objetivo - this.cocidoActualTransformar(idOrClave);
          if (delta !== 0) return this.pasarCrudoACocido(idOrClave, delta);
          return false;
        },

        mapasRespaldo() {
          return [
            {
              id: 'pollo-fresco',
              nombre: 'Pollo fresco',
              tipo: 'despiece',
              origen: { clave: 'pollo-origen', nombre: 'Pollo fresco' },
              cortes: [
                { clave: 'pechuga-pollo', nombre: 'Pecho de Pollo', factor: 2, factorDesde: '' },
                { clave: 'pierna-pollo', nombre: 'Pierna de Pollo', factor: 2, factorDesde: '' }
              ],
              platos: [
                { id: 'filete-pollo', nombre: 'Filete de pollo + papas fritas + arroz + ensalada', complemento: '', cuelgaDe: 'filete-pollo', cantidad: 1, venta: true, aliases: ['filete de pollo'] },
                { id: 'milanesa', nombre: 'Milanesa con arroz + papas fritas + ensalada', complemento: '', cuelgaDe: 'milanesa', cantidad: 1, venta: true, aliases: ['milanesa de pollo'] },
                { id: 'filete-junior', nombre: 'Filete junior', complemento: '', cuelgaDe: 'filete-junior', cantidad: 0.5, venta: true, aliases: ['filete junior + papas fritas'] },
                { id: 'fuente-chi', nombre: 'Fuente de Chicharron de pollo', complemento: '', cuelgaDe: 'chicharron-pollo', cantidad: 2, venta: true, aliases: [] },
                { id: 'chaufa-pollo', nombre: 'Arroz chaufa de pollo', complemento: '', cuelgaDe: 'chaufa-pollo', cantidad: 1, venta: true, aliases: ['chaufa de pollo'] },
                { id: 'chi-pollo-acevichada', nombre: 'Chicharron de pollo acevichada + arroz + papa frita', complemento: '', cuelgaDe: 'chi-pollo-acevichada', cantidad: 1, venta: true, aliases: ['chi. pollo acevichada'] },
                { id: 'chi-pollo-bbq', nombre: 'Chicharrón de pollo a la BBQ + arroz + papas fritas', complemento: '', cuelgaDe: 'chi-pollo-bbq', cantidad: 1, venta: true, aliases: ['chi. pollo a la bbq'] },
                { id: 'chi-chico', nombre: 'Chicharron de pollo chico', complemento: '', cuelgaDe: 'chicharron-pollo', cantidad: 1, venta: true, aliases: [] },
                { id: 'salt-pollo', nombre: 'Lomo saltado de pollo', complemento: '', cuelgaDe: 'salt-pollo', cantidad: 1, venta: true, aliases: ['salt de pollo'] },
                { id: 'pollo-lena', nombre: 'Pecho a la Leña', complemento: '', cuelgaDe: 'pechuga-pollo', cantidad: 1, venta: false, aliases: [] },
                { id: 'pecho-pachamanca', nombre: 'Pecho pachamanca', complemento: 'pollo', cuelgaDe: 'pechuga-pollo', cantidad: 1, venta: false, aliases: [] },
                { id: 'menu', nombre: 'Menú', complemento: '', cuelgaDe: 'pechuga-pollo', cantidad: 1, venta: false, aliases: [] },
                { id: 'pierna-lena', nombre: 'Pierna a la leña', complemento: '', cuelgaDe: 'pierna-pollo', cantidad: 1, venta: false, aliases: ['pierna leña'] },
                { id: 'pollada', nombre: 'Pollada', complemento: '', cuelgaDe: 'pierna-pollo', cantidad: 1, venta: false, aliases: [] },
                { id: 'pachamanca-pollo', nombre: 'Pollo pachamanca pierna', complemento: 'pollo', cuelgaDe: 'pierna-pollo', cantidad: 1, venta: false, aliases: ['pollo de pachamanca'] },
                { id: 'menu', nombre: 'Menú', complemento: '', cuelgaDe: 'pierna-pollo', cantidad: 1, venta: false, aliases: [] }
              ]
            },
            {
              id: 'pato-fresco',
              nombre: 'Pato fresco',
              tipo: 'despiece',
              origen: { clave: 'pato', nombre: 'Pato fresco' },
              cortes: [
                { clave: 'pechuga-pato', nombre: 'Pecho de Pato', factor: 2, factorDesde: '' },
                { clave: 'pierna-pato', nombre: 'Pierna de pato', factor: 2, factorDesde: '' }
              ],
              platos: [
                { id: 'arroz-pato-pecho', nombre: 'Arroz con pato a la chiclayana', complemento: 'pecho', cuelgaDe: 'pechuga-pato', cantidad: 1, venta: true, aliases: ['arroz con pato'] },
                { id: 'arroz-pato-pierna', nombre: 'Arroz con pato a la chiclayana', complemento: 'pierna', cuelgaDe: 'pierna-pato', cantidad: 1, venta: true, aliases: ['arroz con pato'] }
              ]
            },
            {
              id: 'pota',
              nombre: 'Pieza de pota',
              tipo: 'directo',
              origen: { clave: 'pieza-pota', nombre: 'Pieza de pota' },
              cortes: [],
              platos: [
                { id: 'chicharron-pota', nombre: 'Chicharrón de pota', complemento: '', cuelgaDe: 'pieza-pota', cantidad: 1, venta: true, aliases: ['chicharron de pota'] },
                { id: 'ceviche-pota', nombre: 'Ceviche con chicharrón de pota', complemento: '', cuelgaDe: 'pieza-pota', cantidad: 1, venta: true, aliases: ['ceviche de chicharron de pota', 'ceviche con chicharron de pota'] }
              ]
            },
            {
              id: 'panceta',
              nombre: 'Panceta',
              tipo: 'manual',
              origen: { clave: 'panceta', nombre: 'Panceta entera' },
              cortes: [
                { clave: 'trozo-panceta', nombre: 'Pieza de panceta', factor: 0, factorDesde: '' }
              ],
              platos: []
            },
            {
              id: 'carnero',
              nombre: 'Seco de carnero',
              tipo: 'directo',
              origen: { clave: 'seco-cordero', nombre: 'Seco de carnero' },
              cortes: [],
              platos: []
            },
            {
              id: 'arroz',
              nombre: 'Arroz crudo',
              tipo: 'despiece',
              origen: { clave: 'arroz', nombre: 'Arroz crudo' },
              cortes: [
                { clave: 'arroz-blanco', nombre: 'Arroz blanco', factor: 8, factorDesde: '' },
                { clave: 'arroz-verde', nombre: 'Arroz verde + Pato', factor: 6, factorDesde: '' },
                { clave: 'arroz-beata', nombre: 'Arroz Beata', factor: 1, factorDesde: '' }
              ],
              platos: []
            },
            {
              id: 'carnes-directo',
              nombre: 'Carnes y trucha',
              tipo: 'directo',
              origen: { clave: 'bisteck', nombre: 'Grupo Carnes' },
              cortes: [
                { clave: 'bisteck', nombre: 'Carne Bistec', factor: 1, factorDesde: '' },
                { clave: 'lomo-fino', nombre: 'Lomo Fino', factor: 1, factorDesde: '' },
                { clave: 'pachamanca-res', nombre: 'Carne Pachamanca', factor: 1, factorDesde: '' },
                { clave: 'pachamanca-chancho', nombre: 'Cerdo pachamanca', factor: 1, factorDesde: '' },
                { clave: 'carne-guiso', nombre: 'Seco de Res', factor: 1, factorDesde: '' },
                { clave: 'trucha', nombre: 'Trucha entera', factor: 1, factorDesde: '' },
                { clave: 'filete-trucha', nombre: 'Filete de trucha', factor: 1, factorDesde: '' }
              ],
              platos: []
            },
            {
              id: 'pescado-trans',
              nombre: 'Pieza de pescado',
              tipo: 'directo',
              origen: { clave: 'pieza-pescado', nombre: 'Pieza de pescado' },
              cortes: [],
              platos: []
            }
          ];
        },

        ordenMapas() {
          const grupos = [['arroz'], ['pollo-fresco']]
            .concat(this.mapasSueltos().map((m) => [m.id]))
            .concat([['pollo-baby'], ['panceta', 'carnero'], ['carnes-directo'], ['pachamanca-grupo'], ['pescado-trans']]);
          return grupos.filter((g) => g[0] === 'pollo-baby' || g[0] === 'pachamanca-grupo' || g.some((id) => this.tieneMapa(id)));
        },

        numeroMapa(ids) {
          const idx = this.ordenMapas().findIndex((g) => g.some((id) => ids.includes(id)));
          return idx >= 0 ? idx + 1 : '';
        },

        claseRama(idx, total) {
          if (total <= 1) return 'solo';
          if (idx === 0) return 'primero';
          if (idx === total - 1) return 'ultimo';
          return '';
        },

        ramasDeMapa(mapa) {
          if (!mapa) return [];
          const colores = ['#38bdf8', '#34d399', '#f472b6', '#a78bfa', '#fb923c', '#facc15'];
          const platos = mapa.platos || [];
          const ramas = [];
          if (mapa.tipo !== 'directo') {
            this.cortesDeOrigen(mapa).forEach((corte, i) => {
              ramas.push({
                key: 'corte-' + corte.clave,
                tipo: 'corte',
                nombre: corte.nombre,
                color: colores[i % colores.length],
                corte: corte,
                platos: this.conConsumoDeClave(platos.filter((p) => p.cuelgaDe === corte.clave), corte.clave, corte.nombre)
              });
            });
          }
          const delOrigen = platos.filter((p) => p.cuelgaDe === (mapa.origen && mapa.origen.clave));
          if (delOrigen.length) {
            ramas.push({
              key: 'platos-origen',
              tipo: 'platos',
              nombre: 'Platos de ' + mapa.origen.nombre,
              color: mapa.tipo === 'directo' ? '#d4af37' : colores[ramas.length % colores.length],
              corte: null,
              platos: this.conConsumoDeClave(delOrigen, mapa.origen && mapa.origen.clave, mapa.origen && mapa.origen.nombre)
            });
          }
          return ramas;
        },

        esVentaDirectaDeFilete(id) {
          const s = String(id || '');
          return s === 'filete-pollo' || s === 'filete_pollo' || s === 'filete-junior' || s === 'filete_junior';
        },

        platosDelFilete() {
          const fuente = (this.mapas && this.mapas.length) ? this.mapas : this.mapasRespaldo();
          const pollo = (fuente || []).find((m) => m.id === 'pollo-fresco');
          const base = ((pollo && pollo.platos) || []).filter((p) => p.cuelgaDe === 'filete');
          const lista = base.length ? base : (this.mapasRespaldo()[0].platos || []).filter((p) => p.cuelgaDe === 'filete');
          return this.conConsumoDeFila(lista.filter((p) => !this.esVentaDirectaDeFilete(p.id)), 'filete');
        },

        textoMapa(mapa) {
          if (!mapa) return '';
          if (mapa.tipo === 'directo') {
            const n = (mapa.platos || []).length;
            return 'Sin despiece. ' + mapa.origen.nombre + ' abarca ' + n + (n === 1 ? ' plato' : ' platos') + ' y cada venta resta de su fila.';
          }
          if (mapa.tipo === 'manual') return 'El cocinero anota el resultado, sin factor fijo.';
          const cortes = (mapa.cortes || []).filter((c) => !c.factorDesde).map((c) => c.factor + ' ' + c.nombre);
          return cortes.length ? ('1 origen = ' + cortes.join(' y ')) : 'Despiece';
        },

        cortesDeOrigen(mapa) {
          return (mapa.cortes || []).filter((c) => !c.factorDesde);
        },

        platosDeMapa(mapa) {
          return mapa.platos || [];
        },

        estadoMapa(id) {
          if (!this.despiece.dinamico) this.despiece.dinamico = {};
          if (!this.despiece.dinamico[id]) this.despiece.dinamico[id] = { origen: 0 };
          return this.despiece.dinamico[id];
        },


        origenMapa(id) {
          const mapa = this.mapasSueltos().find((m) => m.id === id);
          if (!mapa || !mapa.origen) return 0;
          return this.transformadoHoy(this.idDeClave(mapa.origen.clave), 'Pasa a cortes');
        },

        obtenidasCorte(mapa, corte) {
          if (!mapa || !corte) return 0;
          return this.origenMapa(mapa.id) * (Number(corte.factor) || 0);
        },


        fijarOrigenMapa(mapa, valor) {
          if (!mapa || !mapa.origen) return false;
          const next = Math.max(0, parseInt(valor, 10) || 0);
          const delta = next - this.origenMapa(mapa.id);
          if (!delta) return false;
          const destinos = this.cortesDeOrigen(mapa)
            .filter((c) => Number(c.factor) > 0)
            .map((c) => ({ id: this.idDeClave(c.clave), nombre: c.nombre, entran: delta * Number(c.factor) }));
          return this.transferir({
            origenId: this.idDeClave(mapa.origen.clave),
            salen: delta,
            destinos: destinos,
            motivo: 'Pasa a cortes',
            historial: mapa.origen.nombre + ' → cortes'
          });
        },

        idDeClave(clave) {
          const id = this.idDeClaveExacto(clave);
          return id || String(clave || '').replace(/-/g, '_');
        },

        // clave → id con índice inverso. Antes era Object.keys().find() en cada llamada (cientos por pintado).
        // claveDeFila solo agrega claves nuevas (nunca cambia el valor de una existente), así que basta
        // rehacer el índice cuando cambia la cantidad de claves. Un acierto se verifica igual.
        idDeClaveExacto(clave) {
          if (!clave) return '';
          const fuente = this.claveDeFila || {};
          const ids = Object.keys(fuente);
          let cache = this._idxClaves;
          if (!cache || cache.len !== ids.length) {
            const map = new Map();
            for (let i = 0; i < ids.length; i++) {
              if (!map.has(fuente[ids[i]])) map.set(fuente[ids[i]], ids[i]);
            }
            cache = { len: ids.length, map };
            this._idxClaves = cache;
          }
          const id = cache.map.get(clave);
          if (id === undefined) return '';
          if (fuente[id] === clave) return id;
          this._idxClaves = null;
          return ids.find((x) => fuente[x] === clave) || '';
        },

        filaReal(id) {
          return this.indiceFilas().get(id) || null;
        },

        asegurarFila(clave, nombre, grupo) {
          if (!clave || this.esRubroRetirado(clave)) return;
          const id = this.idDeClave(clave);
          this.claveDeFila[id] = clave;
          if (this.filaReal(id)) return;
          this.rows.push({
            id: id,
            grupo: grupo || null,
            nombre: nombre || clave,
            detalle: '',
            unidad: 'unid',
            saldoAnterior: 0,
            ingreso: 0,
            correccion: 0,
            venta: 0,
            ritmoVentaDiario: 0,
            transformacion: 0,
            destinoTrans: '',
            inventario: null,
            crudo: 0,
            cocido: 0,
            tieneCocido: false,
            reservaClave: ''
          });
          this.aplicarOpcionesCocido(this.cocidoOpciones);
        },

        asegurarFilasDeMapas() {
          (this.mapas || []).forEach((mapa) => {
            const grupo = mapa.id === 'pato-fresco' ? 'pato' : null;
            this.asegurarFila(mapa.origen && mapa.origen.clave, mapa.origen && mapa.origen.nombre, grupo);
            (mapa.cortes || []).forEach((c) => this.asegurarFila(c.clave, c.nombre, grupo));
          });
        },

        aplicarFactoresDeMapas() {
          const pollo = (this.mapas || []).find((m) => m.id === 'pollo-fresco');
          if (!pollo) return;
          const cortes = pollo.cortes || [];
          const pechuga = cortes.find((c) => c.clave === 'pechuga-pollo' && !c.factorDesde);
          const pierna = cortes.find((c) => c.clave === 'pierna-pollo' && !c.factorDesde);
          const filetePechuga = cortes.find((c) => c.clave === 'filete' && c.factorDesde === 'pechuga-pollo');
          const filetePierna = cortes.find((c) => c.clave === 'filete' && c.factorDesde === 'pierna-pollo');
          if (pechuga && pechuga.factor > 0) this.config.factorPechugasPorFresco = pechuga.factor;
          if (pierna && pierna.factor > 0) this.config.factorPiernasPorFresco = pierna.factor;
          if (filetePechuga && filetePechuga.factor > 0) this.config.factorFiletesPorPechuga = filetePechuga.factor;
          if (filetePierna) this.config.factorFiletesPorPierna = filetePierna.factor > 0 ? filetePierna.factor : '';
          const normAdId = (id) => {
            if (id === 'pachamanca-pollo') return 'pollo_pachamanca';
            if (id === 'pollo-lena') return 'pollo_lena';
            if (id === 'pierna-lena') return 'pierna_lena';
            return id;
          };
          const dePechuga = new Set([
            'filete-pollo', 'filete_pollo', 'filete-junior', 'filete_junior',
            'milanesa', 'milanesa-junior', 'milanesa_junior',
            'fuente-chi', 'fuente_chi', 'chaufa-pollo', 'chaufa_pollo',
            'chi-pollo-acevichada', 'chi_pollo_acevichada',
            'chi-pollo-bbq', 'chi_pollo_bbq',
            'chi-chico', 'chi_chico', 'chicharron-pollo', 'chicharron_pollo',
            'salt-pollo', 'salt_pollo'
          ]);
          const soloPierna = new Set(['pollada', 'pollo_pachamanca', 'pachamanca-pollo', 'pierna_lena', 'pierna-lena']);
          const pieza = {};
          (pollo.platos || []).forEach((p) => {
            const adId = normAdId(p.id);
            const esExFilete = dePechuga.has(p.id) || dePechuga.has(p.cuelgaDe) || p.cuelgaDe === 'filete';
            const esPieza = p.cuelgaDe === 'pechuga-pollo' || p.cuelgaDe === 'pierna-pollo' || esExFilete;
            if (!esPieza) return;
            if (!pieza[adId]) pieza[adId] = { id: adId, nombre: p.nombre, aceptaPierna: false, aceptaPechuga: false };
            if (esExFilete || p.cuelgaDe === 'pechuga-pollo') pieza[adId].aceptaPechuga = true;
            if (p.cuelgaDe === 'pierna-pollo') pieza[adId].aceptaPierna = true;
          });
          Object.keys(pieza).forEach((id) => {
            if (!soloPierna.has(id)) return;
            pieza[id].aceptaPechuga = false;
            pieza[id].aceptaPierna = true;
          });
          if (!pieza.pierna_lena) {
            pieza.pierna_lena = { id: 'pierna_lena', nombre: 'Pierna a la leña', aceptaPierna: true, aceptaPechuga: false };
          }
          if (!pieza.pollada) {
            pieza.pollada = { id: 'pollada', nombre: 'Pollada', aceptaPierna: true, aceptaPechuga: false };
          }
          if (!pieza.pollo_lena) {
            pieza.pollo_lena = { id: 'pollo_lena', nombre: 'Pecho a la Leña', aceptaPierna: false, aceptaPechuga: true };
          }
          if (pieza.pollo_lena) {
            pieza.pollo_lena.aceptaPierna = false;
            pieza.pollo_lena.aceptaPechuga = true;
            pieza.pollo_lena.nombre = 'Pecho a la Leña';
          }
          pieza.pierna_lena.nombre = 'Pierna a la leña';
          pieza.pierna_lena.aceptaPierna = true;
          pieza.pierna_lena.aceptaPechuga = false;
          if (!pieza.pollo_pachamanca) {
            pieza.pollo_pachamanca = { id: 'pollo_pachamanca', nombre: 'Pollo pachamanca pierna', aceptaPierna: true, aceptaPechuga: false };
          }
          pieza.pollo_pachamanca.nombre = 'Pollo pachamanca pierna';
          pieza.pollo_pachamanca.aceptaPierna = true;
          pieza.pollo_pachamanca.aceptaPechuga = false;
          const lista = Object.keys(pieza).map((k) => pieza[k]);
          if (lista.length) this.config.aderezos = lista;
          this.platosDelFilete().forEach((p) => {
            if (this.despiece.platosFilete[p.id] == null) this.despiece.platosFilete[p.id] = 0;
          });
        },

        volcarConfigAlMapaPollo() {
          const pollo = (this.mapas || []).find((m) => m.id === 'pollo-fresco');
          if (!pollo) return;
          (pollo.cortes || []).forEach((c) => {
            if (c.clave === 'pechuga-pollo' && !c.factorDesde) c.factor = Number(this.config.factorPechugasPorFresco) || 2;
            if (c.clave === 'pierna-pollo' && !c.factorDesde) c.factor = Number(this.config.factorPiernasPorFresco) || 2;
            if (c.clave === 'filete' && c.factorDesde === 'pechuga-pollo') c.factor = Number(this.config.factorFiletesPorPechuga) || 1;
            if (c.clave === 'filete' && c.factorDesde === 'pierna-pollo') {
              const raw = this.config.factorFiletesPorPierna;
              c.factor = raw === '' || raw == null ? 0 : Number(raw) || 0;
            }
          });
          const filete = (pollo.platos || []).filter((p) => p.cuelgaDe === 'filete');
          const pieza = [];
          (this.config.aderezos || []).forEach((ad) => {
            if (ad.aceptaPechuga) pieza.push({ id: ad.id, nombre: ad.nombre, complemento: '', cuelgaDe: 'pechuga-pollo', cantidad: 1, venta: false, aliases: [] });
            if (ad.aceptaPierna) pieza.push({ id: ad.id, nombre: ad.nombre, complemento: '', cuelgaDe: 'pierna-pollo', cantidad: 1, venta: false, aliases: [] });
          });
          pollo.platos = filete.concat(pieza);
        },

        nombrarPechoDePato() {
          (this.mapas || []).forEach((mapa) => {
            (mapa.cortes || []).forEach((corte) => {
              if (corte && (corte.clave === 'pechuga-pato' || corte.clave === 'pechuga_pato')) corte.nombre = 'Pecho de Pato';
            });
          });
          const fila = this.filaReal && this.filaReal('pechuga_pato');
          if (fila) fila.nombre = 'Pecho de Pato';
        },

        async cargarMapas() {
          try {
            const data = await this.api('/inventario/mapas');
            this.mapas = Array.isArray(data.mapas) ? data.mapas : [];
            this.nombrarPechoDePato();
            this.mapasCargados = true;
            this.aplicarFactoresDeMapas();
            this.asegurarFilasDeMapas();
          } catch (e) {
            this.mapas = this.mapasRespaldo();
            this.nombrarPechoDePato();
            this.mapasCargados = false;
            this.aplicarFactoresDeMapas();
          }
        },

        async guardarMapasEnServidor() {
          const data = await this.api('/inventario/mapas', {
            method: 'PUT',
            body: JSON.stringify({ mapas: this.mapas })
          });
          this.mapas = data.mapas || this.mapas;
          this.nombrarPechoDePato();
          this.mapasCargados = true;
          this.aplicarFactoresDeMapas();
          this.asegurarFilasDeMapas();
        },

        abrirEditorMapas() {
          this.editorError = '';
          this.editorModo = 'lista';
          this.mapaDraft = null;
          this.editorMapasAbierto = true;
          if (!this.mapasCargados) this.cargarMapas();
        },

        crearMapa() {
          this.mapaEsNuevo = true;
          this.editorError = '';
          this.mapaDraft = {
            id: '',
            nombre: '',
            tipo: 'directo',
            origen: { clave: '', nombre: '' },
            cortes: [],
            platos: []
          };
          this.editorModo = 'form';
        },

        editarMapa(mapa) {
          this.mapaEsNuevo = false;
          this.editorError = '';
          this.mapaDraft = JSON.parse(JSON.stringify(mapa));
          if (!this.mapaDraft.origen) this.mapaDraft.origen = { clave: '', nombre: '' };
          if (!this.mapaDraft.cortes) this.mapaDraft.cortes = [];
          if (!this.mapaDraft.platos) this.mapaDraft.platos = [];
          this.editorModo = 'form';
        },

        agregarCorteDraft() {
          this.mapaDraft.cortes.push({ clave: '', nombre: '', factor: 1, factorDesde: '' });
        },

        agregarPlatoDraft() {
          this.mapaDraft.platos.push({
            id: '',
            nombre: '',
            complemento: '',
            cuelgaDe: this.mapaDraft.origen.clave || '',
            cantidad: 1,
            venta: true,
            aliases: []
          });
        },

        async guardarMapaDraft() {
          const draft = this.mapaDraft;
          if (!draft || !String(draft.nombre || '').trim() || !String(draft.origen && draft.origen.clave || '').trim()) {
            this.editorError = 'El mapa necesita nombre y clave de origen.';
            return;
          }
          if (!draft.id) {
            draft.id = String(draft.nombre).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
          }
          (draft.platos || []).forEach((p, i) => {
            if (!p.id) p.id = 'plato-' + i;
            if (p.venta !== false) p.venta = true;
          });
          const idx = this.mapas.findIndex((m) => m.id === draft.id);
          if (this.mapaEsNuevo && idx >= 0) {
            this.editorError = 'Ya hay un mapa con ese nombre.';
            return;
          }
          if (idx >= 0) this.mapas.splice(idx, 1, draft);
          else this.mapas.push(draft);
          try {
            await this.guardarMapasEnServidor();
            this.editorError = '';
            this.editorModo = 'lista';
            this.toastMessage = 'Mapa guardado.';
          } catch (e) {
            this.editorError = e.message;
          }
        },

        async eliminarMapa(mapa) {
          if (!window.confirm('¿Eliminar el mapa ' + mapa.nombre + '? Los movimientos ya guardados se quedan.')) return;
          this.mapas = this.mapas.filter((m) => m.id !== mapa.id);
          try {
            await this.guardarMapasEnServidor();
            this.toastMessage = 'Mapa eliminado de Transformar.';
          } catch (e) {
            this.editorError = e.message;
            await this.cargarMapas();
          }
        },


        volcarMapasDinamicosEnFilas() {
          // Los mapas del editor ya guardan cada pase al momento (fijarOrigenMapa).
        },

        // Antes volvía a guardar el acumulado de la sesión en cada guardado y duplicaba el pase.
        // Ahora fijarOrigenMapa guarda cada + / − al momento.
        async guardarMapasDinamicos() {
          await (this._colaTransformar || Promise.resolve());
        }
      };
    }
