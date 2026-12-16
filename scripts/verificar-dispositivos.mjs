// VERIFICACIÓN DE DISPOSITIVOS (Guía 1.7) — los invariantes que importan.
//
//   node scripts/verificar-dispositivos.mjs
//
// Mide CÓDIGO y BASE: 5 acciones, RLS/roles por referencia, agente local, ruta
// M47, permisos y columnas de canales. El índice/trigger/RLS se verifican con
// el SQL de docs/bd-1.7.md §4; aquí se miden los contratos que el código expone.
//
// ⚠️ `process.exitCode`, NO `process.exit()`: con un socket de fetch todavía abierto, Node
//    revienta al salir (lección 0.9).
import fs from "node:fs"
import path from "node:path"

const RAIZ = (() => {
  const candidatas = []
  let d = import.meta.dirname
  for (let i = 0; i < 8; i++) {
    if (fs.existsSync(path.join(d, "GUIAS")) && fs.existsSync(path.join(d, "package.json"))) candidatas.push(d)
    const p = path.dirname(d)
    if (p === d) break
    d = p
  }
  if (!candidatas.length) throw new Error("No encontre la raiz del proyecto")
  return candidatas[candidatas.length - 1]
})()

/** Mide CÓDIGO, no prosa: un comentario que explique una regla no es una comprobación. */
const sinComentarios = (texto) =>
  texto.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^[ \t]*\/\/.*$/gm, "")

const leer = (rel) => fs.readFileSync(path.join(RAIZ, rel), "utf8")
const codigo = (rel) => sinComentarios(leer(rel))

let ok = 0
let mal = 0
const check = (nombre, esperado, obtenido) => {
  const bien = String(esperado) === String(obtenido)
  console.log(`  ${bien ? "OK   " : "FALLO"} ${nombre.padEnd(56)} ${obtenido}`)
  if (bien) ok++
  else mal++
}

console.log("\n=== VERIFICACIÓN DE DISPOSITIVOS (1.7) ===\n")

const tipos = codigo("src/types/dispositivos.ts")
const validaciones = codigo("src/lib/validaciones/dispositivos.ts")
const acciones = codigo("src/lib/actions/dispositivos.ts")
const columnas = codigo("src/components/dispositivos/columnas-dispositivos.tsx")
const pantalla = codigo("src/components/dispositivos/pantalla-dispositivos.tsx")
const modal = codigo("src/components/dispositivos/modal-dispositivo.tsx")
const configuracion = codigo("src/components/dispositivos/modal-configuracion.tsx")
const manual = codigo("src/components/dispositivos/manual-vinculacion.tsx")
const page = codigo("src/app/dashboard/dispositivos/page.tsx")
const toolbar = codigo("src/config/toolbar-config.ts")
const espacios = codigo("src/config/espacios.ts")

// 1. Vocabulario y validaciones.
check("tipo HIKVISION_ISAPI", "si", /TIPO_HIKVISION_ISAPI/.test(tipos) ? "si" : "no")
check(
  "cuatro estados derivados",
  4,
  ["en_linea", "sin_latido", "inactivo", "archivado"].filter((estado) =>
    new RegExp(`"${estado}"`).test(tipos),
  ).length,
)
check(
  "configuración y umbral de latido",
  "si",
  /ConfiguracionIngesta/.test(tipos) && /UMBRAL_LATIDO_MS/.test(tipos) ? "si" : "no",
)
check(
  "cuatro schemas de escritura",
  4,
  [
    "crearDispositivoSchema",
    "editarDispositivoSchema",
    "accionDispositivoSchema",
    "cambiarEstadoDispositivoSchema",
  ].filter((schema) => new RegExp(schema).test(validaciones)).length,
)
check("el NS se normaliza a mayúsculas", "si", /toUpperCase\(\)/.test(validaciones) ? "si" : "no")
const bloqueEditar = /export const editarDispositivoSchema = z\.object\(\{([\s\S]*?)\}\)/.exec(validaciones)?.[1] ?? ""
check("la edición omite identificador", "no", /identificador/.test(bloqueEditar) ? "si" : "no")

// 2. Acciones.
check(
  "las acciones exigen crear/editar",
  "si",
  /tienePermiso\([^)]*"crear"/.test(acciones) && /tienePermiso\([^)]*"editar"/.test(acciones) ? "si" : "no",
)
check(
  "el token se genera y se hashea",
  "si",
  /generarToken\(/.test(acciones) && /hashToken\(/.test(acciones) ? "si" : "no",
)
check("solo se guarda token_hash", "si", /token_hash:\s*hashToken\(token\)/.test(acciones) ? "si" : "no")
const camposCanal = /const CAMPOS_CANAL = "([^"]*)"/.exec(acciones)?.[1] ?? ""
check("CAMPOS_CANAL no lee token_hash", "no", /token_hash/.test(camposCanal) ? "si" : "no")
check("no hay borrado físico", "no", /\.delete\(/.test(acciones) ? "si" : "no")
check(
  "crear inserta en canales",
  "si",
  /export async function crearDispositivo[\s\S]*?\.from\("canales"\)[\s\S]*?\.insert\(/.test(acciones) ? "si" : "no",
)
check(
  "editar consulta historial",
  "si",
  /export async function actualizarDispositivo[\s\S]*?tieneHistorial\(/.test(acciones) ? "si" : "no",
)
check(
  "rotar solo cambia token_hash",
  "si",
  /export async function rotarTokenDispositivo[\s\S]*?\.update\(\{\s*token_hash:/.test(acciones) ? "si" : "no",
)
check(
  "activar/desactivar cambia es_activo",
  "si",
  /export async function cambiarEstadoDispositivo[\s\S]*?\.update\(\{\s*es_activo:/.test(acciones) ? "si" : "no",
)
check(
  "archivar es lógico",
  "si",
  /export async function archivarDispositivo[\s\S]*?es_archivado:\s*true,[\s\S]*?archivado_en:[\s\S]*?es_activo:\s*false/.test(acciones)
    ? "si"
    : "no",
)

// 3. Acciones de fila y pantalla.
check("columnas usan crearColumnaAcciones", "si", /crearColumnaAcciones/.test(columnas) ? "si" : "no")
check(
  "acciones Ver/Editar/Rotar/Activar/Desactivar/Archivar",
  "si",
  ["Ver detalle", "Editar", "Rotar token", "Activar", "Desactivar", "Archivar"].every((etiqueta) =>
    columnas.includes(`"${etiqueta}"`),
  )
    ? "si"
    : "no",
)
check("sin menú ⋮", "no", /⋮/.test(columnas) ? "si" : "no")
check("pantalla con useRegistrarAcciones", "si", /useRegistrarAcciones/.test(pantalla) ? "si" : "no")
check(
  "pantalla con alta/edición/detalle/configuración",
  "si",
  ["ModalDispositivo", "ModalDetalleDispositivo", "ModalConfiguracion"].every((nombre) =>
    pantalla.includes(nombre),
  )
    ? "si"
    : "no",
)
check(
  "pantalla con ConfirmDialog y acciones de vida",
  "si",
  /ConfirmDialog/.test(pantalla) && /archivarDispositivo/.test(pantalla) ? "si" : "no",
)
check(
  "modal con Manual y edición con historial",
  "si",
  /ManualVinculacion/.test(modal) && /editarDispositivoSchema/.test(modal) && /tiene_historial/.test(modal)
    ? "si"
    : "no",
)
check("configuración sin QR", "no", /qrcode|react-qr|canvas/i.test(configuracion) ? "si" : "no")
check("manual sin enlace de descarga", "no", /href=/.test(manual) ? "si" : "no")
check(
  "página real y delgada",
  "si",
  /cargarPantallaDispositivos\(/.test(page) && !/PlaceholderModule/.test(page) && !/useState|useEffect/.test(page)
    ? "si"
    : "no",
)
check(
  "barra declara Nuevo dispositivo",
  "si",
  /"\/dashboard\/dispositivos"[\s\S]*?label:\s*"Nuevo dispositivo"/.test(toolbar) ? "si" : "no",
)
check("barra vieja retirada", "no", /"\/dashboard\/canales"\s*:/.test(toolbar) ? "si" : "no")
check("espacio conserva clave canales", "si", /canales:\s*"equipo"/.test(espacios) ? "si" : "no")
check("descripción visible de la pantalla", "si", /canales:\s*"Relojes checadores"/.test(espacios) ? "si" : "no")

// 4. Agente.
const archivosAgente = [
  "servidor.mjs",
  "isapi.mjs",
  "xml.mjs",
  "public/index.html",
  "public/app.js",
  "public/estilos.css",
  "iniciar.cmd",
  "empaquetar.ps1",
  "README.md",
]
const faltanAgente = archivosAgente.filter(
  (archivo) => !fs.existsSync(path.join(RAIZ, "herramientas/agente-reloj", archivo)),
)
check("archivos del agente", "si", faltanAgente.length === 0 ? "si" : "no")
const servidor = codigo("herramientas/agente-reloj/servidor.mjs")
const isapi = codigo("herramientas/agente-reloj/isapi.mjs")
const app = codigo("herramientas/agente-reloj/public/app.js")
const xml = codigo("herramientas/agente-reloj/xml.mjs")
check("agente escucha en 127.0.0.1", "si", /127\.0\.0\.1/.test(servidor) ? "si" : "no")
check("agente no usa Supabase", "no", /createClient|@supabase\//.test(servidor) ? "si" : "no")
check("agente no escribe la hora", "no", /"PUT"\s*,\s*"\/ISAPI\/System\/time"/.test(isapi) ? "si" : "no")
check("agente no lee UserInfo/padrón", "no", /UserInfo/.test(isapi) ? "si" : "no")
check("portal sin storage ni nube", "no", /localStorage|sessionStorage|indexedDB|supabase/i.test(app) ? "si" : "no")
check(
  "XML conserva slots",
  "si",
  /construirHttpHosts/.test(xml) && /elegirSlot/.test(xml) && /slot\.bruto/.test(xml) ? "si" : "no",
)

// 5. La base.
const env = Object.fromEntries(
  fs
    .readFileSync(path.join(RAIZ, ".env.local"), "utf8")
    .split(/\r?\n/)
    .filter((l) => /^\s*[A-Z0-9_]+\s*=/.test(l))
    .map((l) => {
      const i = l.indexOf("=")
      return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, "")]
    }),
)
const URL_BASE = env.NEXT_PUBLIC_SUPABASE_URL.replace(/\/$/, "")
const llave = env.SUPABASE_SERVICE_ROLE_KEY
const cabeceras = { apikey: llave, Authorization: `Bearer ${llave}` }
const rest = (ruta) => fetch(`${URL_BASE}/rest/v1/${ruta}`, { headers: cabeceras })

const fila = await (await rest("submodulos?select=id,clave,href,nombre,estado_desarrollo&clave=eq.canales")).json()
const submodulo = Array.isArray(fila) ? fila[0] : null
check("la ruta de Dispositivos existe", "si", submodulo ? "si" : "no")
check("la ruta apunta a /dashboard/dispositivos", "/dashboard/dispositivos", submodulo?.href ?? "—")
check("el nombre visible es Dispositivos", "Dispositivos", submodulo?.nombre ?? "—")
check("la ruta está disponible (M47)", "disponible", submodulo?.estado_desarrollo ?? "—")

const vieja = await (await rest("submodulos?select=id&href=eq.%2Fdashboard%2Fcanales")).json()
check("la ruta vieja /dashboard/canales no está en el catálogo", 0, Array.isArray(vieja) ? vieja.length : "—")

if (submodulo?.id) {
  const permisos = await (await rest(`permisos_acciones?select=id&id_submodulo=eq.${submodulo.id}`)).json()
  check("permisos_acciones de Dispositivos (6)", 6, Array.isArray(permisos) ? permisos.length : "—")
  const nav = await (await rest(`permisos_navegacion?select=id&id_submodulo=eq.${submodulo.id}`)).json()
  check("permisos_navegacion de Dispositivos (2)", 2, Array.isArray(nav) ? nav.length : "—")
}

const canales = await rest(
  "canales?select=id,nombre,tipo,identificador,id_centro,token_hash,es_activo,ultima_sincronizacion,es_archivado,archivado_en,created_at,updated_at,ultimo_latido_en,id_empresa&limit=0",
)
check("canales conserva sus 14 columnas", 200, canales.status)

console.log(`\n${mal === 0 ? "DISPOSITIVOS: " + ok + " OK" : "DISPOSITIVOS: " + ok + " OK, " + mal + " FALLO"}\n`)
process.exitCode = mal === 0 ? 0 : 1

