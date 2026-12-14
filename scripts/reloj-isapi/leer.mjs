#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// leer.mjs — extractor ISAPI del reloj checador Hikvision
//
// SOLO LECTURA. No escribe nada en el equipo.
//
//   node leer.mjs info                      datos del equipo y su reloj
//   node leer.mjs eventos [--desde N]        checadas (major 5) y eventos
//   node leer.mjs padron                     personas dadas de alta en el equipo
//   node leer.mjs stream [--segundos N]      escucha el push de la LAN (alertStream)
//   node leer.mjs pull [--estado cursor.json] extraccion incremental + resumen
//
// Variables de entorno (o scripts/reloj-isapi/.env):
//   HIK_HOST  192.168.0.217
//   HIK_USER  admin
//   HIK_PASS  ****
// ═══════════════════════════════════════════════════════════════════════════

import { createHash, randomBytes } from 'node:crypto';
import { request as httpRequest } from 'node:http';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));

// ── entorno ────────────────────────────────────────────────────────────────
function cargarEnv() {
  const archivo = join(AQUI, '.env');
  if (existsSync(archivo)) {
    for (const linea of readFileSync(archivo, 'utf8').split(/\r?\n/)) {
      const m = /^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)$/.exec(linea);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim();
    }
  }
}
cargarEnv();

const HOST = process.env.HIK_HOST || '192.168.0.217';
const USER = process.env.HIK_USER || 'admin';
const PASS = process.env.HIK_PASS || '';

if (!PASS) {
  console.error('Falta HIK_PASS (archivo scripts/reloj-isapi/.env o variable de entorno).');
  process.exit(2);
}

// ── Digest MD5 (el reloj no acepta Basic) ──────────────────────────────────
const md5 = (s) => createHash('md5').update(s, 'utf8').digest('hex');

let sesion = null; // { realm, nonce, opaque, qop }

function cabeceraDigest(metodo, ruta) {
  const { realm, nonce, opaque, qop } = sesion;
  const ha1 = md5(`${USER}:${realm}:${PASS}`);
  const ha2 = md5(`${metodo}:${ruta}`);
  const nc = '00000001';
  const cnonce = randomBytes(8).toString('hex');
  const respuesta = qop
    ? md5(`${ha1}:${nonce}:${nc}:${cnonce}:${qop}:${ha2}`)
    : md5(`${ha1}:${nonce}:${ha2}`);
  const partes = [
    `username="${USER}"`,
    `realm="${realm}"`,
    `nonce="${nonce}"`,
    `uri="${ruta}"`,
    `response="${respuesta}"`,
  ];
  if (qop) partes.push(`qop=${qop}`, `nc=${nc}`, `cnonce="${cnonce}"`);
  if (opaque) partes.push(`opaque="${opaque}"`);
  return `Digest ${partes.join(', ')}`;
}

function parsearChallenge(cabecera) {
  const campos = {};
  for (const m of cabecera.matchAll(/(\w+)=(?:"([^"]*)"|([^,\s]+))/g)) {
    campos[m[1].toLowerCase()] = m[2] !== undefined ? m[2] : m[3];
  }
  return {
    realm: campos.realm,
    nonce: campos.nonce,
    opaque: campos.opaque,
    qop: campos.qop ? 'auth' : null,
  };
}

function unaPeticion(metodo, ruta, cuerpo, { autenticada }) {
  return new Promise((resolve, reject) => {
    const cabeceras = { Accept: '*/*' };
    if (autenticada) cabeceras.Authorization = cabeceraDigest(metodo, ruta);
    if (cuerpo) {
      cabeceras['Content-Type'] = 'application/json';
      cabeceras['Content-Length'] = Buffer.byteLength(cuerpo);
    }
    const req = httpRequest({ host: HOST, port: 80, method: metodo, path: ruta, headers: cabeceras }, (res) => {
      const trozos = [];
      res.on('data', (c) => trozos.push(c));
      res.on('end', () => resolve({ estado: res.statusCode, cabeceras: res.headers, texto: Buffer.concat(trozos).toString('utf8') }));
    });
    req.on('error', reject);
    req.setTimeout(30000, () => req.destroy(new Error('timeout del reloj')));
    if (cuerpo) req.write(cuerpo);
    req.end();
  });
}

/** Peticion con renegociacion: el nonce dura pocas peticiones. */
async function pedir(metodo, ruta, cuerpo = null) {
  if (sesion) {
    const r = await unaPeticion(metodo, ruta, cuerpo, { autenticada: true });
    if (r.estado !== 401) return r;
  }
  const reto = await unaPeticion(metodo, ruta, cuerpo, { autenticada: false });
  if (reto.estado !== 401) return reto;
  sesion = parsearChallenge(reto.cabeceras['www-authenticate'] || '');
  if (!sesion.realm) throw new Error('el equipo no mando un reto Digest');
  return unaPeticion(metodo, ruta, cuerpo, { autenticada: true });
}

async function pedirJson(metodo, ruta, cuerpo = null) {
  const r = await pedir(metodo, ruta, cuerpo);
  if (r.estado !== 200) throw new Error(`${metodo} ${ruta} -> HTTP ${r.estado}: ${r.texto.slice(0, 300)}`);
  return r.texto;
}

// ── lecturas ───────────────────────────────────────────────────────────────
const xml = (texto, etiqueta) => {
  const m = new RegExp(`<${etiqueta}>([\\s\\S]*?)</${etiqueta}>`).exec(texto);
  return m ? m[1].trim() : null;
};

async function info() {
  const t = await pedirJson('GET', '/ISAPI/System/deviceInfo');
  const hora = await pedirJson('GET', '/ISAPI/System/time');
  return {
    nombre: xml(t, 'deviceName'),
    modelo: xml(t, 'model'),
    serie: xml(t, 'serialNumber'),
    firmware: `${xml(t, 'firmwareVersion')} ${xml(t, 'firmwareReleasedDate')}`,
    mac: xml(t, 'macAddress'),
    tipo: xml(t, 'deviceType'),
    horaEquipo: xml(hora, 'localTime'),
    zona: xml(hora, 'timeZone'),
    modoHora: xml(hora, 'timeMode'),
  };
}

/** Ultimos eventos del log. `major` 0 = todos. `desdeHora`/`hastaHora` = ventana ISO. */
async function eventos({ major = 5, desde = 0, desdeHora = null, hastaHora = null, max = 2000 } = {}) {
  const salida = [];
  const searchID = `leer-${Date.now()}`;
  let posicion = 0;
  while (posicion < 150000) {
    const cond = {
      searchID,
      searchResultPosition: posicion,
      maxResults: 30, // el equipo lo topa a 30 aunque se pida mas
      major,
      minor: 0,
      timeReverseOrder: true,
    };
    if (desdeHora) cond.startTime = desdeHora;
    if (hastaHora) cond.endTime = hastaHora;
    const texto = await pedirJson('POST', '/ISAPI/AccessControl/AcsEvent?format=json', JSON.stringify({ AcsEventCond: cond }));
    const datos = JSON.parse(texto);
    const bloque = datos.AcsEvent || {};
    const pagina = bloque.InfoList || [];
    if (!pagina.length) break;
    for (const ev of pagina) {
      if (desde && ev.serialNo <= desde) return salida;
      salida.push(ev);
      if (salida.length >= max) return salida;
    }
    posicion += pagina.length;
    if (bloque.responseStatusStrg !== 'MORE') break;
  }
  return salida;
}

async function padron() {
  const texto = await pedirJson(
    'POST',
    '/ISAPI/AccessControl/UserInfo/Search?format=json',
    JSON.stringify({ UserInfoSearchCond: { searchID: `padron-${Date.now()}`, searchResultPosition: 0, maxResults: 30 } }),
  );
  const datos = JSON.parse(texto);
  const lista = datos.UserInfoSearch?.UserInfo;
  return {
    total: datos.UserInfoSearch?.totalMatches ?? 0,
    usuarios: (Array.isArray(lista) ? lista : lista ? [lista] : []).map((u) => ({
      empleado: String(u.employeeNo ?? ''),
      nombre: u.name ?? '',
      valido: u.Valid?.enable === true,
      desde: u.Valid?.beginTime ?? null,
      hasta: u.Valid?.endTime ?? null,
      huellas: u.numOfFP ?? 0,
      tarjetas: u.numOfCard ?? 0,
      tipo: u.userType ?? null,
    })),
  };
}

// ── stream: el push dentro de la LAN ───────────────────────────────────────
// Es un HTTP largo (multipart/mixed) que NO termina: se abre, se acumula un
// rato y se corta. Al conectar, el equipo reenvia el historial reciente.
async function stream(segundos = 10) {
  const ruta = '/ISAPI/Event/notification/alertStream';
  if (!sesion) {
    const reto = await unaPeticion('GET', ruta, null, { autenticada: false });
    sesion = parsearChallenge(reto.cabeceras['www-authenticate'] || '');
  }

  const texto = await new Promise((resolve, reject) => {
    const trozos = [];
    const req = httpRequest(
      { host: HOST, port: 80, method: 'GET', path: ruta, headers: { Authorization: cabeceraDigest('GET', ruta) } },
      (res) => {
        if (res.statusCode !== 200) {
          reject(new Error(`alertStream -> HTTP ${res.statusCode}`));
          return;
        }
        res.on('data', (c) => trozos.push(c));
      },
    );
    req.on('error', reject);
    req.setTimeout(0);
    req.end();
    setTimeout(() => {
      req.destroy();
      resolve(Buffer.concat(trozos).toString('utf8'));
    }, segundos * 1000);
  });

  console.error(`Recibidos ${texto.length} bytes en ${segundos} s.`);
  const partes = texto.split(/--MIME_boundary/).filter((p) => p.includes('{'));
  const eventosSalida = [];
  for (const parte of partes) {
    const m = /\{[\s\S]*\}/.exec(parte);
    if (!m) continue;
    try {
      eventosSalida.push(JSON.parse(m[0]));
    } catch {
      /* parte truncada por el corte */
    }
  }
  return eventosSalida.slice(-Math.max(1, segundos));
}

// ── resumen por persona ────────────────────────────────────────────────────
function resumen(lista) {
  const porPersona = new Map();
  for (const ev of lista) {
    const quien = ev.employeeNoString ?? '(sin empleado)';
    if (!porPersona.has(quien)) porPersona.set(quien, []);
    porPersona.get(quien).push(ev);
  }
  return [...porPersona.entries()].map(([quien, evs]) => ({
    empleado: quien,
    eventos: evs.length,
    primera: evs[evs.length - 1]?.time,
    ultima: evs[0]?.time,
    seriales: evs.map((e) => e.serialNo),
  }));
}

// ── CLI ────────────────────────────────────────────────────────────────────
const argv = process.argv.slice(2);
const orden = argv[0] || 'info';
const opcion = (nombre, porDefecto) => {
  const i = argv.indexOf(`--${nombre}`);
  return i >= 0 ? argv[i + 1] : porDefecto;
};

try {
  if (orden === 'info') {
    console.log(JSON.stringify(await info(), null, 2));
  } else if (orden === 'eventos') {
    const lista = await eventos({
      major: Number(opcion('major', 5)),
      desde: Number(opcion('desde', 0)),
      desdeHora: opcion('desde-hora', null),
      hastaHora: opcion('hasta-hora', null),
    });
    console.log(JSON.stringify(lista, null, 2));
  } else if (orden === 'checadas') {
    // La checada es el evento que TIENE empleado. Los demas son la puerta.
    const lista = await eventos({
      major: 5,
      desde: Number(opcion('desde', 0)),
      desdeHora: opcion('desde-hora', null),
      hastaHora: opcion('hasta-hora', null),
    });
    const checadas = lista.filter((e) => e.employeeNoString);
    console.log(
      JSON.stringify(
        {
          total: checadas.length,
          de: lista.length,
          checadas: checadas.map((e) => ({
            empleado: e.employeeNoString,
            nombre: e.name ?? null,
            hora: e.time,
            modo: e.currentVerifyMode ?? null,
            puerta: e.doorNo ?? null,
            serial: e.serialNo,
          })),
        },
        null,
        2,
      ),
    );
  } else if (orden === 'padron') {
    console.log(JSON.stringify(await padron(), null, 2));
  } else if (orden === 'stream') {
    console.log(JSON.stringify(await stream(Number(opcion('segundos', 15))), null, 2));
  } else if (orden === 'pull') {
    const estadoArchivo = opcion('estado', join(AQUI, 'cursor.json'));
    const cursor = existsSync(estadoArchivo) ? JSON.parse(readFileSync(estadoArchivo, 'utf8')) : { desdeSerial: 0 };
    const lista = await eventos({ major: 5, desde: cursor.desdeSerial });
    const nuevo = lista.reduce((m, e) => Math.max(m, e.serialNo), cursor.desdeSerial);
    const equipo = await info();
    console.log(JSON.stringify({ equipo, nuevas: lista.length, desdeSerial: cursor.desdeSerial, hastaSerial: nuevo, resumen: resumen(lista), eventos: lista }, null, 2));
    writeFileSync(estadoArchivo, JSON.stringify({ desdeSerial: nuevo, actualizado: new Date().toISOString() }, null, 2));
    console.error(`cursor guardado en ${estadoArchivo} (desdeSerial=${nuevo})`);
  } else {
    console.error('Orden desconocida. Usa: info | eventos | padron | stream | pull');
    process.exit(2);
  }
} catch (e) {
  console.error('ERROR:', e.message);
  process.exit(1);
}
