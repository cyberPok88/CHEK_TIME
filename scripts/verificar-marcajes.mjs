// VERIFICACIÓN DE MARCAJES (Guía 1.3) — los invariantes que nadie mira.
//
//   node scripts/verificar-marcajes.mjs
//
// Mide el CÓDIGO y la BASE: que la bandeja use las RPC transaccionales, que RN-5 se
// compruebe en el servidor, que el patrón se confirme, que la ruta esté promovida y que
// los eventos sin número NO tengan estado ni vista (M31).
//
// ⚠️ `process.exitCode`, NO `process.exit()`: con un socket de fetch todavía abierto, Node
//    revienta al salir y devuelve 0xC0000409 en vez del código real (lección 0.9).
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

console.log("\n=== VERIFICACIÓN DE MARCAJES (1.3) ===\n")

const tipos = codigo("src/types/marcajes.ts")
const acciones = codigo("src/lib/actions/marcajes.ts")
const validaciones = codigo("src/lib/validaciones/marcajes.ts")
const filtros = codigo("src/components/marcajes/filtros-marcajes.tsx")
const columnas = codigo("src/components/marcajes/columnas-marcajes.tsx")
const pantalla = codigo("src/components/marcajes/pantalla-marcajes.tsx")
const pagina = codigo("src/app/dashboard/marcajes/page.tsx")
const toolbar = codigo("src/config/toolbar-config.ts")

// 1. Los cuatro tipos de marcaje existen.
check(
  "los cuatro tipos de marcaje",
  4,
  ["ENTRADA", "SALIDA_COMER", "REGRESO_COMER", "SALIDA"].filter((tipo) =>
    new RegExp(`"${tipo}"`).test(tipos),
  ).length,
)

// 2. Cuatro estados y NINGUNO de acceso (solo checadas, M31).
check(
  "los cuatro estados de evento",
  4,
  ["sin_identificar", "asignada", "alta_creada", "ignorada"].filter((estado) =>
    new RegExp(`"${estado}"`).test(tipos),
  ).length,
)
check("sin estado acceso", "no", /"acceso"/.test(tipos) ? "si" : "no")

// 3. La vinculación y el ignorar pasan por RPC (no por UPDATE directo del cliente).
check("vincular usa fn_vincular_huerfanas", "si", /fn_vincular_huerfanas/.test(acciones) ? "si" : "no")
check("ignorar usa fn_ignorar_huerfanas", "si", /fn_ignorar_huerfanas/.test(acciones) ? "si" : "no")

// 4. RN-5: si el número ya está en el padrón, el servidor exige confirmación.
check(
  "RN-5 se comprueba en el servidor",
  "si",
  /existente\.data\s*&&\s*!datos\.confirmado/.test(acciones) ? "si" : "no",
)

// 5. El patrón se guarda en `patrones_marcaje` y se confirma con select(id).
check(
  "el patrón se confirma con select(id)",
  "si",
  /from\("patrones_marcaje"\)[\s\S]*?\.select\("id"\)/.test(acciones) ? "si" : "no",
)
check(
  "el patrón solo admite 2..12 (zod)",
  "si",
  /PUNTOS_PATRON\.includes/.test(validaciones) ? "si" : "no",
)

// 6. La conciliación solo lee: no escribe en `empleados`.
const inicioConciliar = acciones.indexOf("export async function conciliarPadron")
const finConciliar = acciones.indexOf("\nexport ", inicioConciliar + 10)
const conciliar = inicioConciliar >= 0 ? acciones.slice(inicioConciliar, finConciliar > 0 ? finConciliar : undefined) : ""
check(
  "conciliar sólo reporta (sin insert/update/delete)",
  "no",
  /\.(insert|update|delete)\(/.test(conciliar) ? "si" : "no",
)

// 7. La paginación del historial es del servidor.
check("listarMarcajes pagina con range()", "si", /\.range\(/.test(acciones) ? "si" : "no")
check(
  "la pantalla pide páginas a listarMarcajes",
  "si",
  /listarMarcajes\(/.test(pantalla) && /POR_PAGINA_MARCAJES/.test(pantalla) ? "si" : "no",
)

// 8. El latido: umbral de 2 minutos y `ultima_sincronizacion` intacta.
check(
  "el latido usa el umbral de 2 min",
  "si",
  /UMBRAL_LATIDO_MS\s*=\s*2\s*\*\s*60\s*\*\s*1000/.test(acciones) ? "si" : "no",
)
check(
  "el latido no toca ultima_sincronizacion",
  "no",
  /ultima_sincronizacion\s*:/.test(acciones) && /\.update\(\{\s*ultima_sincronizacion/.test(acciones)
    ? "si"
    : "no",
)

// 9. La vigencia excedida es DERIVADA de empleados.estado = 'baja'.
check(
  "excede_vigencia derivado de la baja",
  "si",
  /excede_vigencia:\s*empleado\?\.estado\s*===\s*"baja"/.test(acciones) ? "si" : "no",
)

// 10. La pantalla enciende los DOS botones de la barra por su id.
check(
  "la pantalla registra Conciliar y Patrón",
  "si",
  /useRegistrarAcciones/.test(pantalla) && /id:\s*"conciliar"/.test(pantalla) && /id:\s*"patron"/.test(pantalla)
    ? "si"
    : "no",
)

// 11. La barra de Marcajes no ofrece crear/exportar (M-D1/M18).
const inicioBarra = toolbar.indexOf('"/dashboard/marcajes"')
const finBarra = toolbar.indexOf("\n  ],", inicioBarra)
const barraMarcajes = inicioBarra >= 0 ? toolbar.slice(inicioBarra, finBarra > 0 ? finBarra : undefined) : ""
check(
  "la barra de Marcajes no ofrece crear ni exportar",
  "no",
  /accion:\s*"(crear|exportar)"/.test(barraMarcajes) ? "si" : "no",
)
check(
  "la barra de Marcajes declara Conciliar y Patrón",
  "si",
  /id:\s*"conciliar"/.test(barraMarcajes) && /id:\s*"patron"/.test(barraMarcajes) ? "si" : "no",
)

// 12. Regla 1: la página sólo carga y monta; no es placeholder.
check("la página no es placeholder", "no", /PlaceholderModule/.test(pagina) ? "si" : "no")
check("la página llama a cargarPantallaMarcajes", "si", /cargarPantallaMarcajes\(/.test(pagina) ? "si" : "no")

// 13. La bandeja reusa Huerfana de la 1.1 y no duplica el tipo.
check(
  "reusa Huerfana de la 1.1",
  "si",
  /import\s*\{[^}]*type Huerfana[^}]*\}\s*from\s*"@\/types\/empleados"/.test(tipos) ? "si" : "no",
)

// 14. No hay bitácora ni eventos de acceso en el código de la 1.3.
const dirComponentes = path.join(RAIZ, "src/components/marcajes")
const archivos = fs.readdirSync(dirComponentes).map((nombre) => path.join(dirComponentes, nombre))
const codigo1_3 = [acciones, tipos, ...archivos.map((archivo) => sinComentarios(fs.readFileSync(archivo, "utf8")))].join("\n")
check(
  "sin v_eventos_acceso / fn_ingesta_acceso en el código",
  "no",
  /v_eventos_acceso|fn_ingesta_acceso/.test(codigo1_3) ? "si" : "no",
)
check("sin bitácora en el código", "no", /bitacora/i.test(codigo1_3) ? "si" : "no")

// 15. Filtros: rango de fechas y el switch de baja existen.
check(
  "filtros con rango de fechas y switch de baja",
  "si",
  /RangoFechas/.test(filtros) && /FiltroSwitch/.test(filtros) ? "si" : "no",
)
check(
  "la columna de aviso pinta excede_vigencia",
  "si",
  /excede_vigencia/.test(columnas) ? "si" : "no",
)

// 16. El patrón por defecto es 4 (M5).
check("patrón por defecto 4", "si", /PUNTOS_PATRON_DEFECTO\s*=\s*4/.test(tipos) ? "si" : "no")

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

const rutaRes = await rest("submodulos?select=id,href,estado_desarrollo&href=eq.%2Fdashboard%2Fmarcajes")
const rutas = await rutaRes.json()
const fila = Array.isArray(rutas) ? rutas[0] : null
check("la ruta existe en el catálogo", "si", fila ? "si" : "no")
check("la ruta está disponible", "disponible", fila?.estado_desarrollo ?? "—")

if (fila?.id) {
  const permisosRes = await rest(`permisos_acciones?select=id&id_submodulo=eq.${fila.id}`)
  const permisos = await permisosRes.json()
  check("permisos de marcajes (12 + 3 editar)", 15, Array.isArray(permisos) ? permisos.length : "—")
}

check("tabla patrones_marcaje existe", 200, (await rest("patrones_marcaje?select=id&limit=0")).status)
check("canales.ultimo_latido_en existe", 200, (await rest("canales?select=ultimo_latido_en&limit=0")).status)
check("v_huerfanas existe", 200, (await rest("v_huerfanas?select=empleado_dispositivo&limit=0")).status)
check("v_eventos_acceso NO existe", 404, (await rest("v_eventos_acceso?select=id&limit=0")).status)

const rpcAcceso = await fetch(`${URL_BASE}/rest/v1/rpc/fn_ingesta_acceso`, {
  method: "POST",
  headers: { ...cabeceras, "Content-Type": "application/json" },
  body: "{}",
})
check("fn_ingesta_acceso NO existe", 404, rpcAcceso.status)

// 17. M42/M-D4: la ventana del turno existe (llamada con un empleado real y una fecha
// sin programación: responde 200 y vacío; la existencia de la RPC es lo que se mide).
const empleadoRes = await rest("empleados?select=id,id_empresa&limit=1")
const empleados = await empleadoRes.json()
const empleado = Array.isArray(empleados) ? empleados[0] : null
const rpcTurno = await fetch(`${URL_BASE}/rest/v1/rpc/fn_ventana_turno_empleado`, {
  method: "POST",
  headers: { ...cabeceras, "Content-Type": "application/json" },
  body: JSON.stringify({
    p_id_empleado: empleado?.id,
    p_id_empresa: empleado?.id_empresa,
    p_fecha: "2026-12-16",
  }),
})
check("fn_ventana_turno_empleado existe (M42/T-D1)", 200, rpcTurno.status)

console.log(`\n${mal === 0 ? "MARCAJES: " + ok + " OK" : "MARCAJES: " + ok + " OK, " + mal + " FALLO"}\n`)
process.exitCode = mal === 0 ? 0 : 1
