const mozos = require('../database/models/mozos.model');
const mongoose = require('mongoose');
const { syncJsonFile } = require('../utils/jsonSync');
const fs = require('fs');
const path = require('path');
const { normalizarPinCocina, esPinCocinaValido } = require('../utils/pinCocina');
const { sanitizarColorPerfil } = require('../utils/colorPerfilMozo');
const { rolPrincipalDeSeleccion } = require('../utils/rolPrincipalUsuario');
const { hashClaveWeb, esHashScrypt } = require('../utils/claveWeb');

function passwordWebGuardada(valor) {
    if (valor == null || valor === '') return valor;
    const texto = String(valor);
    return esHashScrypt(texto) ? texto : hashClaveWeb(texto);
}

function escapeRegex(s) {
    return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const DATA_DIR = path.join(__dirname, '../../data');

const listarMozos = async () => {
    const data = await mozos.find();
    return data;

}

const crearMozo = async (data) => {
    if (data && Object.prototype.hasOwnProperty.call(data, 'ruc')) delete data.ruc;
    if (data.pinAcceso !== undefined) {
        const pin = normalizarPinCocina(data.pinAcceso);
        data.pinAcceso = esPinCocinaValido(pin) ? pin : '';
    }
    if (data.colorPerfil !== undefined) {
        data.colorPerfil = sanitizarColorPerfil(data.colorPerfil);
    }
    if (data.colorLetraPerfil !== undefined) {
        data.colorLetraPerfil = sanitizarColorPerfil(data.colorLetraPerfil);
    }
    if (Array.isArray(data.roles) && data.roles.length) {
        data.rol = rolPrincipalDeSeleccion(data.roles, data.rol || 'mozos');
    }
    if (data.passwordWeb !== undefined && data.passwordWeb !== '') {
        data.passwordWeb = passwordWebGuardada(data.passwordWeb);
    }
    await mozos.create(data);
    const todoslosmozos = await listarMozos();
    try {
        await syncJsonFile('mozos.json', todoslosmozos);
    } catch (syncErr) {
        console.error('[mozos] syncJsonFile tras crear (BD ya guardada):', syncErr.message);
    }
    return todoslosmozos;
}

const obtenerMozosPorId = async (id) => {
    let mozo;
    
    // Si parece un ObjectId de MongoDB (24 caracteres hex)
    if (typeof id === 'string' && id.length === 24 && /^[0-9a-fA-F]{24}$/.test(id)) {
        mozo = await mozos.findById(id);
    } else {
        // Buscar por mozoId (Number)
        mozo = await mozos.findOne({ mozoId: id });
    }
    
    return mozo;
}

const actualizarMozo = async (id, newData) => {
    try {
        // Buscar por _id (ObjectId) primero
        let mozo = await mozos.findById(id);
        
        // Si no se encuentra, buscar por mozoId
        if (!mozo) {
            mozo = await mozos.findOne({ mozoId: parseInt(id) });
        }
        
        if (!mozo) {
            throw new Error('Mozo no encontrado');
        }

        // Actualizar los campos
        if (newData.nombres !== undefined) mozo.nombres = newData.nombres;
        if (newData.apellidos !== undefined) mozo.apellidos = newData.apellidos;
        if (newData.name !== undefined) mozo.name = newData.name;
        if (newData.DNI !== undefined && String(newData.DNI).trim() !== '') mozo.DNI = newData.DNI;
        if (newData.phoneNumber !== undefined) mozo.phoneNumber = newData.phoneNumber;
        if (newData.fotoUrl !== undefined) mozo.fotoUrl = newData.fotoUrl;
        if (newData.colorPerfil !== undefined) {
            mozo.colorPerfil = sanitizarColorPerfil(newData.colorPerfil);
            mozo.markModified('colorPerfil');
        }
        if (newData.colorLetraPerfil !== undefined) {
            mozo.colorLetraPerfil = sanitizarColorPerfil(newData.colorLetraPerfil);
            mozo.markModified('colorLetraPerfil');
        }
        if (newData.email !== undefined) mozo.email = newData.email;
        if (newData.fechaNacimiento !== undefined) mozo.fechaNacimiento = newData.fechaNacimiento;
        if (newData.genero !== undefined) mozo.genero = newData.genero;
        if (newData.direccion !== undefined) mozo.direccion = newData.direccion;
        if (newData.contactoEmergenciaNombre !== undefined) mozo.contactoEmergenciaNombre = newData.contactoEmergenciaNombre;
        if (newData.contactoEmergenciaTelefono !== undefined) mozo.contactoEmergenciaTelefono = newData.contactoEmergenciaTelefono;
        if (newData.borrarPinAcceso === true) {
            mozo.pinAcceso = '';
        } else if (newData.pinAcceso !== undefined && String(newData.pinAcceso).trim() !== '') {
            const pin = normalizarPinCocina(newData.pinAcceso);
            if (esPinCocinaValido(pin)) mozo.pinAcceso = pin;
        }
        if (newData.usuarioWeb !== undefined) mozo.usuarioWeb = newData.usuarioWeb;
        if (newData.borrarPasswordWeb === true) {
            mozo.passwordWeb = '';
        } else if (newData.passwordWeb !== undefined && newData.passwordWeb !== '') {
            mozo.passwordWeb = passwordWebGuardada(newData.passwordWeb);
        }
        if (newData.borrarPushToken === true) {
            mozo.pushToken = '';
            mozo.pushDeviceId = '';
        } else if (newData.pushToken !== undefined && String(newData.pushToken).trim() !== '') {
            mozo.pushToken = newData.pushToken;
        }
        if (Array.isArray(newData.roles) && newData.roles.length) {
            mozo.rol = rolPrincipalDeSeleccion(newData.roles, newData.rol || mozo.rol || 'mozos');
        } else if (newData.rol !== undefined) {
            mozo.rol = newData.rol;
        }
        if (newData.activo !== undefined) mozo.activo = newData.activo;
        if (newData.enTurno !== undefined) mozo.enTurno = newData.enTurno;
        if (newData.permisos !== undefined) mozo.permisos = newData.permisos;
        if (newData.platosFavoritos !== undefined) {
            const { sanitizePlatosFavoritos } = require('../utils/platosFavoritosMozo');
            mozo.platosFavoritos = sanitizePlatosFavoritos(newData.platosFavoritos);
        }
        if (newData.prefsApp !== undefined && newData.prefsApp && typeof newData.prefsApp === 'object') {
            const prev = (mozo.prefsApp && typeof mozo.prefsApp === 'object')
                ? (typeof mozo.prefsApp.toObject === 'function' ? mozo.prefsApp.toObject() : { ...mozo.prefsApp })
                : {};
            const incoming = newData.prefsApp;
            if (incoming.cuadroCategoriaEscala !== undefined) {
                const n = Number(incoming.cuadroCategoriaEscala);
                if (Number.isFinite(n)) {
                    prev.cuadroCategoriaEscala = Math.min(160, Math.max(70, Math.round(n)));
                }
            }
            mozo.prefsApp = prev;
            mozo.markModified('prefsApp');
        }

        await mozo.save();
        const leaf = mozo.toObject ? mozo.toObject() : mozo;
        try {
            const todoslosmozos = await listarMozos();
            await syncJsonFile('mozos.json', todoslosmozos);
        } catch (syncErr) {
            console.error('[mozos] syncJsonFile tras actualizar (BD ya guardada):', syncErr.message);
        }
        return leaf;
    } catch (error) {
        console.error('Error al actualizar el mozo:', error);
        throw error;
    }
}



const borrarMozo = async (id) => {
    try {
        // Usar _id (ObjectId de MongoDB) para eliminar
        await mozos.findByIdAndDelete(id);

        const todoslosmozos = await listarMozos();
        // Sincronizar con el archivo JSON
        await syncJsonFile('mozos.json', todoslosmozos);
        return  todoslosmozos;
    } catch(error){
        console.error('Error al eliminar usuario', error);
        throw error;
    }
};


/**
 * Login mozo: identificador (nombre completo, primer nombre, nombres o usuarioWeb)
 * + contraseña = DNI (8 dígitos; admite puntos/guiones al pegar).
 * Si el mozo tiene pinAcceso no vacío en BD, también acepta ese PIN (p. ej. app cocina).
 * La clave universal (6, 7 u 8 dígitos) abre la sesión de ese usuario en panel, cocina y mozos.
 */
/** Login aditivo de caja: acepta passwordWeb si el usuario la cambió. No lo usan mozos ni cocina. */
const autenticarPasswordWeb = async (name, secretRaw) => {
    const nameClean = String(name || '').trim().replace(/\s+/g, ' ');
    const secretStr = String(secretRaw == null ? '' : secretRaw);
    if (!nameClean || !secretStr) return null;
    const escapedFull = escapeRegex(nameClean);
    const candidatos = await mozos.find({
        $or: [
            { name: new RegExp(`^${escapedFull.replace(/\s+/g, '\\s+')}$`, 'i') },
            { usuarioWeb: new RegExp(`^${escapedFull}$`, 'i') },
        ],
    }).lean();
    const { verificarClaveWeb, esHashScrypt, hashClaveWeb } = require('../utils/claveWeb');
    const hallado = candidatos.find((m) => m.passwordWeb && verificarClaveWeb(m.passwordWeb, secretStr)) || null;
    if (hallado && hallado.passwordWeb && !esHashScrypt(hallado.passwordWeb)) {
        const hashed = hashClaveWeb(secretStr);
        try {
            await mozos.findByIdAndUpdate(hallado._id, { passwordWeb: hashed });
            hallado.passwordWeb = hashed;
        } catch (_) { /* el login sigue aunque el rehash falle */ }
    }
    return hallado;
};

const autenticarMozo = async (name, secretRaw) => {
    try {
        const normalizeName = (s) => String(s || '').trim().replace(/\s+/g, ' ');
        const nameClean = normalizeName(name);
        const secretStr = String(secretRaw == null ? '' : secretRaw).trim();
        if (!nameClean || !secretStr) {
            return null;
        }

        const nameKey = (s) => normalizeName(s).toLowerCase();
        const targetKey = nameKey(nameClean);

        // Evitar find({}) en cada login: con muchos mozos cargar todo supera timeouts del cliente.
        // Búsqueda acotada por nombre/usuarioWeb/nombres + primer nombre; si no hay candidatos, fallback al escaneo completo.
        let todosLosMozos;
        const quickOr = [];
        if (nameClean) {
            const escapedFull = escapeRegex(nameClean);
            quickOr.push({ name: new RegExp(`^${escapedFull.replace(/\s+/g, '\\s+')}$`, 'i') });
            quickOr.push({ usuarioWeb: new RegExp(`^${escapedFull}$`, 'i') });
            quickOr.push({ nombres: new RegExp(`^${escapedFull}$`, 'i') });
        }
        if (targetKey.length >= 2) {
            quickOr.push({ name: new RegExp(`^${escapeRegex(targetKey)}(\\s|$)`, 'i') });
        }
        if (quickOr.length) {
            todosLosMozos = await mozos.find({ $or: quickOr }).lean();
        }
        if (!todosLosMozos || todosLosMozos.length === 0) {
            todosLosMozos = await mozos.find({}).lean();
        }

        const collectCandidatos = () => {
            const byId = new Map();
            const add = (m) => {
                if (m && m._id) byId.set(String(m._id), m);
            };
            for (const m of todosLosMozos) {
                const full = nameKey(m.name);
                if (full === targetKey) {
                    add(m);
                    continue;
                }
                const nom = nameKey(m.nombres || '');
                if (nom && nom === targetKey) {
                    add(m);
                    continue;
                }
                const uw = nameKey(m.usuarioWeb || '');
                if (uw && uw === targetKey) {
                    add(m);
                    continue;
                }
                const parts = full.split(' ').filter(Boolean);
                const first = parts[0];
                if (first === targetKey && targetKey.length >= 2) {
                    add(m);
                }
            }
            return Array.from(byId.values());
        };

        const candidatos = collectCandidatos();

        const dniDigitsFromSecret = secretStr.replace(/\D/g, '');
        const secretIsOnlyDigits = /^\d+$/.test(secretStr);
        const dniParsedFromSecret =
            dniDigitsFromSecret.length >= 8 && /^\d+$/.test(dniDigitsFromSecret)
                ? parseInt(dniDigitsFromSecret, 10)
                : secretIsOnlyDigits && secretStr.length >= 8
                  ? parseInt(secretStr, 10)
                  : NaN;

        const dniMatchesDoc = (m) => {
            if (m.DNI === undefined || m.DNI === null || m.DNI === '') return false;
            const n = Number(m.DNI);
            if (!Number.isNaN(n) && !Number.isNaN(dniParsedFromSecret) && n === dniParsedFromSecret) {
                return true;
            }
            const docDigits = String(m.DNI).replace(/\D/g, '');
            return (
                docDigits.length > 0 &&
                dniDigitsFromSecret.length > 0 &&
                docDigits === dniDigitsFromSecret
            );
        };

        let pinUniversal = '';
        if (esPinCocinaValido(secretStr)) {
            try {
                const ConfiguracionSistema = require('../database/models/configuracionSistema.model');
                const cfg = await ConfiguracionSistema.obtenerConfiguracion();
                pinUniversal = String(cfg?.pinUniversalCocina || '').trim();
            } catch (_) { /* el DNI sigue siendo válido si no hay config */ }
        }

        const secretMatchesMozo = (m) => {
            const pin = m.pinAcceso != null ? String(m.pinAcceso).trim() : '';
            if (pin && pin === secretStr) {
                return true;
            }
            if (pinUniversal && esPinCocinaValido(pinUniversal) && pinUniversal === secretStr) {
                return true;
            }
            return !Number.isNaN(dniParsedFromSecret) && dniMatchesDoc(m);
        };

        for (const m of candidatos) {
            if (secretMatchesMozo(m)) {
                return m;
            }
        }

        return null;
    } catch (error) {
        console.error('❌ Error al autenticar usuario', error);
        throw error;
    }
};

/**
 * Importa mozos desde data/mozos.json.
 */
const importarMozosDesdeJSON = async () => {
    try {
        const filePath = path.join(DATA_DIR, 'mozos.json');
        if (!fs.existsSync(filePath)) {
            console.log('⚠️ Archivo mozos.json no encontrado');
            return { imported: 0, updated: 0, errors: 0 };
        }
        const jsonData = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        const arr = Array.isArray(jsonData) ? jsonData : [jsonData];
        let imported = 0, errors = 0;
        for (const item of arr) {
            try {
                const key = item.mozoId != null ? item.mozoId : item.DNI;
                const existente = await mozos.findOne({ $or: [{ mozoId: item.mozoId }, { DNI: item.DNI }, { name: item.name }] });
                if (existente) continue;
                await mozos.create({
                    _id: item._id ? new mongoose.Types.ObjectId(item._id) : undefined,
                    mozoId: item.mozoId,
                    name: item.name,
                    DNI: item.DNI,
                    phoneNumber: item.phoneNumber != null ? item.phoneNumber : 0
                });
                imported++;
            } catch (err) {
                errors++;
                console.error(`❌ Error al importar mozo ${item.name}:`, err.message);
            }
        }
        if (imported > 0 || errors > 0) {
            console.log(`✅ Mozos: ${imported} importados${errors ? `, ${errors} errores` : ''}`);
        }
        return { imported, updated: 0, errors };
    } catch (error) {
        console.error('❌ Error al importar mozos:', error.message);
        return { imported: 0, updated: 0, errors: 1 };
    }
};

const inicializarUsuarioAdmin = async () => {
    try {
        console.log('');
        console.log('═══════════════════════════════════════════════════════════════');
        console.log('🔐 VERIFICANDO USUARIO ADMINISTRADOR');
        console.log('═══════════════════════════════════════════════════════════════');

        // Verificar si el usuario admin ya existe (buscar por nombre primero)
        const adminExistente = await mozos.findOne({
            name: 'admin'
        });

        if (!adminExistente) {
            // Solo en el primer arranque: DNI 12345678 es la contraseña inicial.
            await mozos.create({
                name: 'admin',
                DNI: 12345678,
                phoneNumber: 0,
                rol: 'admin',
                activo: true
            });
            
            console.log('');
            console.log('┌─────────────────────────────────────────────────────────────┐');
            console.log('│  ✅ USUARIO ADMIN CREADO EXITOSAMENTE                        │');
            console.log('├─────────────────────────────────────────────────────────────┤');
            console.log('│                                                             │');
            console.log('│   📧 Usuario:    admin                                      │');
            console.log('│   🔑 Contraseña: 12345678                                   │');
            console.log('│   👤 Rol:        admin                                      │');
            console.log('│                                                             │');
            console.log('│   ⚠️  IMPORTANTE: Cambie la contraseña después del primer    │');
            console.log('│      inicio de sesión. No se resetea al reiniciar.          │');
            console.log('│                                                             │');
            console.log('└─────────────────────────────────────────────────────────────┘');
            console.log('');
            
            const todoslosmozos = await listarMozos();
            await syncJsonFile('mozos.json', todoslosmozos);
        } else {
            // Nunca tocar DNI / PIN / passwordWeb: eso es la contraseña.
            let necesitaActualizacion = false;
            
            if (adminExistente.rol !== 'admin') {
                adminExistente.rol = 'admin';
                necesitaActualizacion = true;
            }
            
            if (adminExistente.activo !== true) {
                adminExistente.activo = true;
                necesitaActualizacion = true;
            }
            
            if (necesitaActualizacion) {
                await adminExistente.save();
                const todoslosmozos = await listarMozos();
                await syncJsonFile('mozos.json', todoslosmozos);
            }
            
            console.log('ℹ️ Usuario admin ya existe — credenciales no se modifican al arrancar.');
        }
    } catch (error) {
        console.error('❌ Error al inicializar usuario admin:', error);
        throw error;
    }
};




module.exports = {
    listarMozos,
    crearMozo,
    obtenerMozosPorId,
    actualizarMozo,
    borrarMozo,
    autenticarMozo,
    autenticarPasswordWeb,
    inicializarUsuarioAdmin,
    importarMozosDesdeJSON
};