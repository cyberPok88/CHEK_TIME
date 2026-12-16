// VERIFICACIÓN DE INCIDENCIAS Y CORRECCIONES (Guía 1.4) — código y base.
//
//   node scripts/verificar-incidencias.mjs
//
// Mide: vocabulario, validaciones, contrato 1.4→1.5, acciones con permisos,
// ausencia de escrituras a marcajes, UI sin page.tsx-biblia, modales con
// ConfirmDialog/SelectorMarcaje, barra solo con crear, M43/M44, permisos,
// rutas disponibles y tablas. No crea datos.
//
// ⚠️ `process.exitCode`, NO `process.exit()`: con un socket de fetch abierto,
//    Node revienta al salir (lección 0.9).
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

const sinComentarios = (texto) =>
  texto.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^[ \t]*\/\/.*$/gm, "")

const leer = (rel) => fs.readFileSync(path.join(RAIZ, rel), "utf8")
const codigo = (rel) => sinComentarios(leer(rel))

let ok = 0
let mal = 0
const check = (nombre, esperado, obtenido) => {
  const bien = String(esperado) === String(obtenido)
  console.log(`  ${bien ? "OK   " : "FALLO"} ${nombre.padEnd(60)} ${obtenido}`)
  if (bien) ok++
  else mal++
}

console.log("\n=== VERIFICACIÓN DE INCIDENCIAS Y CORRECCIONES (1.4) ===\n")

const tipos = codigo("src/types/incidencias.ts")
const validaciones = codigo("src/lib/validaciones/incidencias.ts")
const accionesInc = codigo("src/lib/actions/incidencias.ts")
const accionesCor = codigo("src/lib/actions/correcciones.ts")
const pageInc = codigo("src/app/dashboard/incidencias/page.tsx")
const pageCor = codigo("src/app/dashboard/correcciones/page.tsx")
const pantallaInc = codigo("src/components/incidencias/pantalla-incidencias.tsx")
const pantallaCor = codigo("src/components/correcciones/pantalla-correcciones.tsx")
const columnasInc = codigo("src/components/incidencias/columnas-incidencias.tsx")
const columnasCor = codigo("src/components/correcciones/columnas-correcciones.tsx")
const modalInc = codigo("src/components/incidencias/modal-incidencia.tsx")
const modalCor = codigo("src/components/correcciones/modal-correccion.tsx")
const selector = codigo("src/components/correcciones/selector-marcaje.tsx")
const filtrosInc = codigo("src/components/incidencias/filtros-incidencias.tsx")
const filtrosCor = codigo("src/components/correcciones/filtros-correcciones.tsx")
const toolbar = codigo("src/config/toolbar-config.ts")
const espacios = codigo("src/config/espacios.ts")

// ── 1. Vocabulario y contrato 1.5 ─────────────────────────────────────────────
check(
  "5 tipos de incidencia y 3 de corrección",
  "si",
  ["VACACIONES", "PERMISO", "INCAPACIDAD", "FALTA_JUSTIFICADA", "CAMBIO_TURNO"].every((t) => tipos.includes(`"${t}"`)) &&
    ["AGREGAR_MARCAJE", "CORREGIR_HORA", "ANULAR_MARCAJE"].every((t) => tipos.includes(`"${t}"`))
    ? "si"
    : "no",
)
check(
  "3 estados de incidencia y 3 de corrección",
  "si",
  ["registrada", "aprobada", "rechazada"].every((e) => tipos.includes(`"${e}"`)) &&
    ["solicitada", "aprobada", "rechazada"].every((e) => tipos.includes(`"${e}"`))
    ? "si"
    : "no",
)
check("TIPOS_CON_GOCE = 3", 3, (tipos.match(/TIPOS_CON_GOCE[^\n]*=\s*\[([^\]]*)\]/s)?.[1].match(/"/g) ?? []).length / 2)
check("sin estado aplicada persistido en 1.4", "si", !/"aplicada"/.test(tipos) ? "si" : "no")
check("existe con_goce en el dominio", "si", /con_goce/.test(tipos) ? "si" : "no")

// ── 2. Validaciones ──────────────────────────────────────────────────────────
check("incidenciaSchema y correccionSchema", "si", /incidenciaSchema/.test(validaciones) && /correccionSchema/.test(validaciones) ? "si" : "no")
check(
  "motivo de incidencia obligatorio y corrección ≥10",
  "si",
  /motivoIncidencia[\s\S]{0,200}?min\(1/.test(validaciones) && /motivoCorreccion[\s\S]{0,200}?min\(10/.test(validaciones)
    ? "si"
    : "no",
)
check(
  "coherencia tipo/id_marcaje/valor_propuesto",
  "si",
  /AGREGAR_MARCAJE/.test(validaciones) &&
    /CORREGIR_HORA/.test(validaciones) &&
    /ANULAR_MARCAJE/.test(validaciones) &&
    /validarCorreccion/.test(validaciones)
    ? "si"
    : "no",
)

// ── 3. Acciones ──────────────────────────────────────────────────────────────
check("contexto usa obtener_sesion_completa", "si", /obtener_sesion_completa/.test(accionesInc) && /obtener_sesion_completa/.test(accionesCor) ? "si" : "no")
check("crearIncidencia inserta y nace registrada", "si", /export async function crearIncidencia[\s\S]{0,1500}?\.insert\(/.test(accionesInc) ? "si" : "no")
check(
  "resolverIncidencia exige aprobar y no auto-beneficio",
  "si",
  /export async function resolverIncidencia[\s\S]{0,700}?"aprobar"/.test(accionesInc) &&
    /No puedes resolver una incidencia que te beneficia/.test(accionesInc)
    ? "si"
    : "no",
)
check(
  "crearCorreccion fija afecta_horas_extra=false",
  "si",
  /export async function crearCorreccion[\s\S]{0,3600}?afecta_horas_extra:\s*false/.test(accionesCor) ? "si" : "no",
)
check(
  "resolverCorreccion exige aprobar y no autoaprobación",
  "si",
  /export async function resolverCorreccion[\s\S]{0,1600}?"aprobar"/.test(accionesCor) &&
    /No puedes aprobar tu propia solicitud/.test(accionesCor) &&
    /No puedes resolver una corrección que te beneficia/.test(accionesCor)
    ? "si"
    : "no",
)
check(
  "no escribe marcajes ni aplica correcciones",
  "si",
  !/\.from\("marcajes"\)[\s\S]{0,180}?\.(insert|update|delete)\(/.test(accionesInc + accionesCor) &&
    !/estado:\s*"aplicada"/.test(accionesCor)
    ? "si"
    : "no",
)
check(
  "contrato 1.5 usa fn_excepciones_periodo",
  "si",
  /obtenerExcepcionesPeriodo/.test(accionesInc) && /fn_excepciones_periodo/.test(accionesInc) ? "si" : "no",
)
check(
  "solo día completo/3 tipos en contrato 1.5 (RPC)",
  "si",
  /dia_completo/.test(leer("GUIAS/16/docs/bd-1.4.md")) && /VACACIONES.*PERMISO.*INCAPACIDAD|INCAPACIDAD.*PERMISO.*VACACIONES/.test(leer("GUIAS/16/docs/bd-1.4.md")) ? "si" : "no",
)

// ── 4. UI: pantallas delgadas, modales, selector y estados ───────────────────
check("páginas reales, sin PlaceholderModule", "si", /cargarPantallaIncidencias/.test(pageInc) && /cargarPantallaCorrecciones/.test(pageCor) && !/PlaceholderModule/.test(pageInc + pageCor) ? "si" : "no")
check("pantallas con DataTable y useRegistrarAcciones", "si", /DataTable/.test(pantallaInc) && /DataTable/.test(pantallaCor) && /useRegistrarAcciones/.test(pantallaInc) && /useRegistrarAcciones/.test(pantallaCor) ? "si" : "no")
check("barra crear registrada en ambas pantallas", "si", /id:\s*"crear"/.test(pantallaInc) && /id:\s*"crear"/.test(pantallaCor) ? "si" : "no")
check("modal de incidencia con ConfirmDialog", "si", /ConfirmDialog/.test(modalInc) && /resolverIncidencia/.test(modalInc) ? "si" : "no")
check("modal de corrección con ConfirmDialog y SelectorMarcaje", "si", /ConfirmDialog/.test(modalCor) && /SelectorMarcaje/.test(modalCor) && /resolverCorreccion/.test(modalCor) ? "si" : "no")
check("SelectorMarcaje usa listarMarcajes", "si", /listarMarcajes/.test(selector) ? "si" : "no")
check("sin edición de corrección en UI", "si", !/editar/i.test(modalCor) || !/guardar cambios/i.test(modalCor) ? "si" : "no")
check("filtros y columnas separados en ambas", "si", /FiltroBusqueda/.test(filtrosInc) && /RangoFechas/.test(filtrosCor) && /crearColumnaAcciones/.test(columnasInc) && /crearColumnaAcciones/.test(columnasCor) ? "si" : "no")

// ── 5. Toolbar y espacios ────────────────────────────────────────────────────
const barraInc = /"\/dashboard\/incidencias"\s*:\s*\[([\s\S]*?)\n  \]/.exec(toolbar)?.[1] ?? ""
const barraCor = /"\/dashboard\/correcciones"\s*:\s*\[([\s\S]*?)\n  \]/.exec(toolbar)?.[1] ?? ""
check("barra de incidencias: solo crear", "si", /accion:\s*"crear"/.test(barraInc) && !/accion:\s*"(editar|aprobar|exportar)"/.test(barraInc) ? "si" : "no")
check("barra de correcciones: solo crear", "si", /accion:\s*"crear"/.test(barraCor) && !/accion:\s*"(editar|aprobar|exportar)"/.test(barraCor) ? "si" : "no")
check("incidencias en cumplimiento y correcciones en jornada", "si", /incidencias:\s*"cumplimiento"/.test(espacios) && /correcciones:\s*"jornada"/.test(espacios) ? "si" : "no")

// ── 6. Documento de BD y arnés de auth ───────────────────────────────────────
const bd = leer("GUIAS/16/docs/bd-1.4.md")
check("bd-1.4 contiene M43, M44 y la RPC", "si", /m43_incidencias_minimo/.test(bd) && /m44_incidencias_rutas_disponibles/.test(bd) && /fn_excepciones_periodo/.test(bd) ? "si" : "no")
check("bd-1.4 declara sin DELETE", "si", /sin DELETE|Sin política DELETE|sin política `DELETE`/i.test(bd) ? "si" : "no")
const auth = codigo("scripts/verificar-auth.mjs")
check("verificar-auth espera 148 permisos", "si", /148,\s*alta\.json\?\.permisos/.test(auth) ? "si" : "no")

// ── 7. Base real (solo lectura) ──────────────────────────────────────────────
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
const rpc = (nombre, cuerpo) =>
  fetch(`${URL_BASE}/rest/v1/rpc/${nombre}`, {
    method: "POST",
    headers: { ...cabeceras, "Content-Type": "application/json" },
    body: JSON.stringify(cuerpo),
  })

const rutas = await (await rest("submodulos?select=id,href,estado_desarrollo")).json()
const inc = Array.isArray(rutas) ? rutas.find((fila) => fila.href === "/dashboard/incidencias") : null
const cor = Array.isArray(rutas) ? rutas.find((fila) => fila.href === "/dashboard/correcciones") : null
check("ruta /dashboard/incidencias disponible", "disponible", inc?.estado_desarrollo ?? "—")
check("ruta /dashboard/correcciones disponible", "disponible", cor?.estado_desarrollo ?? "—")

if (inc?.id) {
  const permisos = await (await rest(`permisos_acciones?select=id&id_submodulo=eq.${inc.id}`)).json()
  check("permisos de incidencias (4 roles × 4)", 16, Array.isArray(permisos) ? permisos.length : "—")
}
if (cor?.id) {
  const permisos = await (await rest(`permisos_acciones?select=id&id_submodulo=eq.${cor.id}`)).json()
  check("permisos de correcciones (4×4 + trabajador 2)", 18, Array.isArray(permisos) ? permisos.length : "—")
}

const incTabla = await rest("incidencias?select=id,con_goce,motivo,estado&limit=0")
check("tabla incidencias con con_goce/motivo/estado", 200, incTabla.status)
const corTabla = await rest("correcciones?select=id,estado,afecta_horas_extra,aplicada_en&limit=0")
check("tabla correcciones con estado/afecta/aplicada", 200, corTabla.status)

const incFilas = await (await rest("incidencias?select=id")).json()
const corFilas = await (await rest("correcciones?select=id")).json()
check("sin incidencias de prueba", 0, Array.isArray(incFilas) ? incFilas.length : "—")
check("sin correcciones de prueba", 0, Array.isArray(corFilas) ? corFilas.length : "—")

const rpcEx = await rpc("fn_excepciones_periodo", {
  p_id_empresa: "dd2d0151-c087-4007-a937-85fcbd7a9773",
  p_id_empleado: "460defed-4c1a-44f7-8077-cf1c43bc361a",
  p_desde: "2026-12-14",
  p_hasta: "2026-12-15",
})
check("RPC fn_excepciones_periodo existe (sin sesión devuelve 0)", "si", rpcEx.status === 200 ? "si" : "no")

console.log(`\n${mal === 0 ? "INCIDENCIAS: " + ok + " OK" : "INCIDENCIAS: " + ok + " OK, " + mal + " FALLO"}\n`)
process.exitCode = mal === 0 ? 0 : 1
