// VERIFICACIÓN DE CÁLCULO Y CORTES (Guía 1.5) — los invariantes que importan.
//
//   node scripts/verificar-calculo.mjs
//
// Mide CÓDIGO y BASE: estados del corte (sin «calculado»), regla versionada,
// snapshot y TNT, preview sin escritura, RPC de abrir/cerrar/anular con
// SECURITY DEFINER, ventana de turno (no solo el día), filtros de periodo,
// 2 pestañas de regla, 4 del expediente, RBAC de Reglas/Percepciones,
// promoción M41 y permisos del submódulo.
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
  console.log(`  ${bien ? "OK   " : "FALLO"} ${nombre.padEnd(58)} ${obtenido}`)
  if (bien) ok++
  else mal++
}

console.log("\n=== VERIFICACIÓN DE CÁLCULO Y CORTES (1.5) ===\n")

const tipos = codigo("src/types/calculo.ts")
const validaciones = codigo("src/lib/validaciones/calculo.ts")
const acciones = codigo("src/lib/actions/calculo.ts")
const page = codigo("src/app/dashboard/cortes/page.tsx")
const pantalla = codigo("src/components/calculo/pantalla-cortes.tsx")
const columnas = codigo("src/components/calculo/columnas-cortes.tsx")
const modalAbrir = codigo("src/components/calculo/modal-abrir-corte.tsx")
const modalDetalle = codigo("src/components/calculo/modal-detalle-corte.tsx")
const modalRegla = codigo("src/components/calculo/modal-regla.tsx")
const tablaDetalle = codigo("src/components/calculo/tabla-detalle-corte.tsx")
const tablaPercepciones = codigo("src/components/calculo/tabla-percepciones.tsx")
const tablaRemanentes = codigo("src/components/calculo/tabla-remanentes.tsx")
const tablaReglas = codigo("src/components/calculo/tabla-reglas.tsx")
const filtrosCortes = codigo("src/components/calculo/filtros-cortes.tsx")
const filtrosReglas = codigo("src/components/calculo/filtros-reglas.tsx")
const filtrosPercepciones = codigo("src/components/calculo/filtros-percepciones.tsx")
const toolbar = codigo("src/config/toolbar-config.ts")
const espacios = codigo("src/config/espacios.ts")

const componentes = [
  pantalla,
  columnas,
  modalAbrir,
  modalDetalle,
  modalRegla,
  tablaDetalle,
  tablaPercepciones,
  tablaRemanentes,
  tablaReglas,
  filtrosCortes,
  filtrosReglas,
  filtrosPercepciones,
].join("\n")

// 1. El vocabulario del dominio: el flujo real, sin «calculado» persistido.
check(
  "estados abierto/cerrado/anulado (sin calculado)",
  "si",
  ["abierto", "cerrado", "anulado"].every((estado) => new RegExp(`"${estado}"`).test(tipos)) &&
    !/"calculado"/.test(tipos)
    ? "si"
    : "no",
)
check(
  "TNT en conceptos y validación",
  "si",
  /"TNT"/.test(tipos) && /"TNT"/.test(validaciones) ? "si" : "no",
)
check("CorteExpediente y PreviewCorte", "si", /CorteExpediente/.test(tipos) && /PreviewCorte/.test(tipos) ? "si" : "no")
check(
  "filtro de reglas con versión",
  "si",
  /FiltrosReglas[\s\S]{0,200}?version:\s*string/.test(tipos) &&
    /filtrosReglasSchema[\s\S]{0,300}?version:/.test(validaciones)
    ? "si"
    : "no",
)

// 2. Contrato de sesión y RPC de escritura.
check("contexto usa obtener_sesion_completa", "si", /obtener_sesion_completa/.test(acciones) ? "si" : "no")
check("abrirCorte usa fn_abrir_corte", "si", /fn_abrir_corte/.test(acciones) ? "si" : "no")
check("cerrarCorte usa fn_cerrar_corte", "si", /fn_cerrar_corte/.test(acciones) ? "si" : "no")
check("anularCorte usa fn_anular_corte", "si", /fn_anular_corte/.test(acciones) ? "si" : "no")
check(
  "previsualizarCorte no escribe",
  "si",
  !/export async function previsualizarCorte[\s\S]*?\.(insert|update|delete)\(/.test(acciones) ? "si" : "no",
)
check(
  "sin escrituras directas a cortes/detalle/percepciones/remanentes",
  "si",
  !/\.from\("(?:cortes|corte_detalle|percepciones|remanentes)"\)[\s\S]{0,160}?\.(?:insert|update|delete)\(/.test(
    acciones,
  )
    ? "si"
    : "no",
)

// 3. Reglas: nueva versión inmutable, único update es_activa, lectura con crear.
check(
  "crearReglaCalculo inserta una versión",
  "si",
  /export async function crearReglaCalculo[\s\S]{0,1200}?\.insert\(/.test(acciones) ? "si" : "no",
)
check(
  "cambiarEstadoRegla solo actualiza es_activa",
  "si",
  /export async function cambiarEstadoRegla[\s\S]{0,1200}?\.update\(\{\s*es_activa:/.test(acciones)
    ? "si"
    : "no",
)
check(
  "listar/obtener reglas exigen crear",
  "si",
  /export async function listarReglasCalculo[\s\S]{0,600}?tienePermiso\([^)]*"crear"\)/.test(acciones) &&
    /export async function obtenerReglaCalculo[\s\S]{0,600}?tienePermiso\([^)]*"crear"\)/.test(acciones)
    ? "si"
    : "no",
)

// 4. Resultados globales: filtros de periodo contra cortes.
check(
  "listarPercepciones filtra por periodo del corte",
  "si",
  /export async function listarPercepciones[\s\S]{0,1800}?periodo_inicio[\s\S]{0,1800}?\.in\("id_corte", idsCorte\)/.test(
    acciones,
  )
    ? "si"
    : "no",
)
check(
  "listarRemanentes filtra por periodo del corte origen",
  "si",
  /export async function listarRemanentes[\s\S]{0,1800}?periodo_inicio[\s\S]{0,1800}?\.in\("id_corte_origen", idsCorte\)/.test(
    acciones,
  )
    ? "si"
    : "no",
)

// 5. Expediente, preview, cierre y anulación en la UI.
check(
  "ModalDetalleCorte con 4 pestañas",
  "si",
  ["Resumen", "Detalle", "Percepciones", "Remanentes"].every((nombre) => modalDetalle.includes(`"${nombre}"`))
    ? "si"
    : "no",
)
check(
  "ModalDetalleCorte carga preview y ver",
  "si",
  /previsualizarCorte/.test(modalDetalle) && /obtenerDetalleCorte/.test(modalDetalle) ? "si" : "no",
)
check("ModalAbrirCorte llama abrirCorte", "si", /abrirCorte/.test(modalAbrir) ? "si" : "no")
check(
  "ModalRegla con 2 pestañas (Vigencia/Cálculo)",
  "si",
  /"Vigencia"/.test(modalRegla) &&
    /"Cálculo"/.test(modalRegla) &&
    /crearReglaCalculo/.test(modalRegla) &&
    /cambiarEstadoRegla/.test(modalRegla)
    ? "si"
    : "no",
)
check("TablaReglas con acciones por fila", "si", /crearColumnaAcciones/.test(tablaReglas) ? "si" : "no")
check(
  "TablaDetalle/Percepciones/Remanentes son DataTable",
  "si",
  [tablaDetalle, tablaPercepciones, tablaRemanentes].every((tabla) => /DataTable/.test(tabla)) ? "si" : "no",
)

// 6. Pantalla: 3 pestañas, acciones por permiso y confirmaciones.
check(
  "Pantalla con 3 pestañas y acciones por permiso",
  "si",
  /TiraPestanas/.test(pantalla) &&
    /useRegistrarAcciones/.test(pantalla) &&
    /id:\s*"abrir"/.test(pantalla) &&
    /datos\.permisos\.crear/.test(pantalla)
    ? "si"
    : "no",
)
check(
  "Pantalla oculta Reglas/Percepciones sin crear",
  "si",
  /\(p\.valor !== "reglas" && p\.valor !== "percepciones"\) \|\| datos\.permisos\.crear/.test(pantalla)
    ? "si"
    : "no",
)
check(
  "Pantalla con ConfirmDialog de cerrar/anular",
  "si",
  /ConfirmDialog/.test(pantalla) && /cerrarCorte/.test(pantalla) && /anularCorte/.test(pantalla) ? "si" : "no",
)
check("página de cortes real, sin placeholder", "si", /cargarPantallaCortes\(/.test(page) && !/PlaceholderModule/.test(page) ? "si" : "no")
check("cortes mapeada al espacio cumplimiento", "si", /cortes:\s*"cumplimiento"/.test(espacios) ? "si" : "no")

// 7. Barra: solo «Abrir corte»; el cierre y la anulación no son de barra.
const barraCortes = /"\/dashboard\/cortes"\s*:\s*\[([\s\S]*?)\n  \]/.exec(toolbar)?.[1] ?? ""
check("cortes declara Abrir corte", "si", /label:\s*"Abrir corte"/.test(barraCortes) ? "si" : "no")
check(
  "cortes no ofrece cerrar ni exportar en la barra",
  "si",
  !/accion:\s*"(cerrar|exportar)"/.test(barraCortes) ? "si" : "no",
)
check("UI de cálculo no dice «patrón»", "si", !/patrón/i.test(componentes) ? "si" : "no")

// ── La base ───────────────────────────────────────────────────────────────────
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

const cortesRes = await rest("submodulos?select=id,href,estado_desarrollo&href=eq.%2Fdashboard%2Fcortes")
const cortes = await cortesRes.json()
const filaCortes = Array.isArray(cortes) ? cortes[0] : null
check("la ruta de cortes existe", "si", filaCortes ? "si" : "no")
check("la ruta de cortes está disponible (M41)", "disponible", filaCortes?.estado_desarrollo ?? "—")
if (filaCortes?.id) {
  const permisos = await (await rest(`permisos_acciones?select=id&id_submodulo=eq.${filaCortes.id}`)).json()
  check("permisos de cortes (3 roles × 5 + supervisor ver)", 16, Array.isArray(permisos) ? permisos.length : "—")
}

check(
  "tabla reglas_calculo con sus 16 campos",
  200,
  (
    await rest(
      "reglas_calculo?select=id,id_empresa,id_centro,version,vigente_desde,vigente_hasta,es_activa,descuento_desde,tnt_habilitado,tnt_minutos_umbral,tnt_factor,redondeo_minutos,tolerancia_entrada_min,tolerancia_salida_min,minutos_comida,tratamiento_festivo&limit=0",
    )
  ).status,
)
check("tabla cortes con folio/huella", 200, (await rest("cortes?select=id,folio,huella,huella_previo&limit=0")).status)
check("corte_detalle con id_regla_calculo", 200, (await rest("corte_detalle?select=id,id_regla_calculo&limit=0")).status)
check("percepciones con concepto (TNT)", 200, (await rest("percepciones?select=id,concepto&limit=0")).status)
check("tabla remanentes", 200, (await rest("remanentes?select=id,id_corte_origen&limit=0")).status)

const sinSesion = async (nombre, cuerpo) => {
  const respuesta = await rpc(nombre, cuerpo)
  const texto = await respuesta.text()
  check(
    `RPC ${nombre} existe y rechaza sin permiso`,
    "si",
    (respuesta.status === 400 || respuesta.status === 403) && /SIN_PERMISO/.test(texto) ? "si" : "no",
  )
}

await sinSesion("fn_abrir_corte", { p_periodo_inicio: "2026-12-21", p_periodo_fin: "2026-12-27" })
await sinSesion("fn_cerrar_corte", {
  p_corte_id: "00000000-0000-0000-0000-000000000000",
  p_detalle: [],
  p_percepciones: [],
})
await sinSesion("fn_anular_corte", {
  p_corte_id: "00000000-0000-0000-0000-000000000000",
  p_motivo: "verificación",
})

console.log(`\n${mal === 0 ? "CÁLCULO: " + ok + " OK" : "CÁLCULO: " + ok + " OK, " + mal + " FALLO"}\n`)
process.exitCode = mal === 0 ? 0 : 1
