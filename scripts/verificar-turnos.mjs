// VERIFICACIÓN DE TURNOS Y PROGRAMACIÓN (Guía 1.2) — los invariantes que importan.
//
//   node scripts/verificar-turnos.mjs
//
// Mide el CÓDIGO y la BASE: guardado atómico patrón + segmentos, asignación por
// empleado/día con supervisor de sesión, solo patrones activos, desasignar con
// confirmación, contrato de tiempo esperado sin cálculo, promoción de rutas M35 y
// permisos de ambos submódulos.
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

console.log("\n=== VERIFICACIÓN DE TURNOS Y PROGRAMACIÓN (1.2) ===\n")

const tipos = codigo("src/types/turnos.ts")
const validaciones = codigo("src/lib/validaciones/turnos.ts")
const acciones = codigo("src/lib/actions/turnos.ts")
const toolbar = codigo("src/config/toolbar-config.ts")
const filtrosPatrones = codigo("src/components/turnos/filtros-patrones.tsx")
const columnas = codigo("src/components/turnos/columnas-patrones.tsx")
const pantallaTurnos = codigo("src/components/turnos/pantalla-turnos.tsx")
const editor = codigo("src/components/turnos/editor-segmentos.tsx")
const modalPatron = codigo("src/components/turnos/modal-patron.tsx")
const filtrosProgramacion = codigo("src/components/turnos/filtros-programacion.tsx")
const rejilla = codigo("src/components/turnos/rejilla-programacion.tsx")
const pantallaProgramacion = codigo("src/components/turnos/pantalla-programacion.tsx")
const modalAsignacion = codigo("src/components/turnos/modal-asignacion.tsx")
const pageTurnos = codigo("src/app/dashboard/turnos/page.tsx")
const pageProgramacion = codigo("src/app/dashboard/programacion/page.tsx")
const espacios = codigo("src/config/espacios.ts")

// 1. El vocabulario cerrado del dominio.
check(
  "los tres tipos de segmento",
  3,
  ["JORNADA", "DESCANSO_NO_PAGADO", "DESCANSO_ENTRE_JORNADAS"].filter((tipo) =>
    new RegExp(`"${tipo}"`).test(tipos),
  ).length,
)
check(
  "ciclos diario y semanal (1440/10080)",
  "si",
  /1440/.test(tipos) && /10080/.test(tipos) ? "si" : "no",
)
check(
  "filtro de patrones abre en Activos (D4)",
  "si",
  /filtrosPatronesIniciales[\s\S]*?estado:\s*"activos"/.test(tipos) ? "si" : "no",
)
check("contrato TiempoEsperadoDia", "si", /TiempoEsperadoDia/.test(tipos) ? "si" : "no")

// 2. Validación: la base y el formulario comparten las reglas del conjunto.
check(
  "patrón con al menos una JORNADA",
  "si",
  /patronConSegmentosSchema/.test(validaciones) && /JORNADA/.test(validaciones) ? "si" : "no",
)
check(
  "segmentos sin traslape y dentro del ciclo",
  "si",
  /no pueden traslaparse/.test(validaciones) && /sale del ciclo/.test(validaciones) ? "si" : "no",
)
check(
  "clave normalizada a minúsculas",
  "si",
  /clave:[\s\S]*?\.transform\(\(valor\) => valor\.toLowerCase\(\)\)/.test(validaciones)
    ? "si"
    : "no",
)

// 3. Escritura atómica y asignación por empleado/día.
check(
  "guardado atómico vía fn_guardar_patron_turno",
  "si",
  /fn_guardar_patron_turno/.test(acciones) ? "si" : "no",
)
check(
  "asignación fija id_supervisor con la sesión",
  "si",
  /id_supervisor:\s*ctx\.sesion\.usuario_id/.test(acciones) ? "si" : "no",
)
check(
  "solo patrones activos y no archivados",
  "si",
  /\.from\("patrones_turno"\)[\s\S]*?\.eq\("es_activo", true\)[\s\S]*?\.eq\("es_archivado", false\)/.test(
    acciones,
  )
    ? "si"
    : "no",
)
check(
  "programación con id_empresa de la sesión",
  "si",
  /\.from\("programacion"\)[\s\S]*?\.insert\(\{[\s\S]*?id_empresa: empresaId/.test(acciones)
    ? "si"
    : "no",
)
check(
  "desasignar usa delete",
  "si",
  /desasignarProgramacion[\s\S]*?\.from\("programacion"\)[\s\S]*?\.delete\(\)/.test(acciones)
    ? "si"
    : "no",
)
check(
  "archivo lógico (es_archivado)",
  "si",
  /archivarPatronTurno[\s\S]*?es_archivado: true/.test(acciones) ? "si" : "no",
)
check(
  "contrato obtenerTiempoEsperado sin cálculo",
  "si",
  /obtenerTiempoEsperado/.test(acciones) &&
    /programacion: filaAsignacion, patron, festivo/.test(acciones)
    ? "si"
    : "no",
)

// 4. Patrones: modal de 2 pestañas, editor en minutos, archivo confirmado.
check(
  "pantalla de turnos registra crear",
  "si",
  /useRegistrarAcciones/.test(pantallaTurnos) && /id:\s*"crear"/.test(pantallaTurnos)
    ? "si"
    : "no",
)
check(
  "ModalPatron con 2 pestañas",
  "si",
  /TiraPestanas/.test(modalPatron) && /Segmentos/.test(modalPatron) ? "si" : "no",
)
check(
  "editor de segmentos en minutos",
  "si",
  /inicio_minuto/.test(editor) && /duracion_minutos/.test(editor) ? "si" : "no",
)
check(
  "archivo con ConfirmDialog",
  "si",
  /ConfirmDialog/.test(pantallaTurnos) && /archivarPatronTurno/.test(pantallaTurnos)
    ? "si"
    : "no",
)
check("columnas con acciones por fila", "si", /crearColumnaAcciones/.test(columnas) ? "si" : "no")

// 5. Barras de ambas rutas (el id es el del catálogo, no la acción RBAC).
const barraTurnos = /"\/dashboard\/turnos"\s*:\s*\[([\s\S]*?)\n  \]/.exec(toolbar)?.[1] ?? ""
check(
  "turnos declara Nuevo turno",
  "si",
  /label:\s*"Nuevo turno"/.test(barraTurnos) ? "si" : "no",
)
check(
  "turnos no ofrece editar en la barra",
  "si",
  !/accion:\s*"editar"/.test(barraTurnos) ? "si" : "no",
)
const barraProgramacion =
  /"\/dashboard\/programacion"\s*:\s*\[([\s\S]*?)\n  \]/.exec(toolbar)?.[1] ?? ""
check(
  "programación declara Asignar turno",
  "si",
  /label:\s*"Asignar turno"/.test(barraProgramacion) ? "si" : "no",
)

// 6. Programación: rejilla con festivos, celda → modal, desasignar confirmado.
check(
  "pantalla de programación registra crear",
  "si",
  /useRegistrarAcciones/.test(pantallaProgramacion) && /id:\s*"crear"/.test(pantallaProgramacion)
    ? "si"
    : "no",
)
check(
  "rejilla muestra festivos C5",
  "si",
  /Festivo/.test(rejilla) && /festivos/.test(rejilla) ? "si" : "no",
)
check(
  "la celda abre ModalAsignacion",
  "si",
  /onCelda/.test(rejilla) && /ModalAsignacion/.test(pantallaProgramacion) ? "si" : "no",
)
check(
  "ModalAsignacion no captura id_supervisor",
  "si",
  !/id_supervisor\s*:/.test(modalAsignacion) ? "si" : "no",
)
check(
  "desasignar pide confirmación",
  "si",
  /ConfirmDialog/.test(modalAsignacion) && /desasignarProgramacion/.test(modalAsignacion)
    ? "si"
    : "no",
)
check(
  "filtros de programación navegan la semana",
  "si",
  /moverSemana/.test(filtrosProgramacion) && /semanaActual/.test(filtrosProgramacion)
    ? "si"
    : "no",
)

// 7. Páginas delgadas, sin placeholder.
check(
  "página de turnos llama cargarPantallaTurnos",
  "si",
  /cargarPantallaTurnos\(/.test(pageTurnos) && !/PlaceholderModule/.test(pageTurnos) ? "si" : "no",
)
check(
  "página de programación llama cargarPantallaProgramacion",
  "si",
  /cargarPantallaProgramacion\(/.test(pageProgramacion) && !/PlaceholderModule/.test(pageProgramacion)
    ? "si"
    : "no",
)
check(
  "programación mapeada al espacio equipo",
  "si",
  /programacion:\s*"equipo"/.test(espacios) ? "si" : "no",
)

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

const turnosRes = await rest("submodulos?select=id,href,estado_desarrollo&href=eq.%2Fdashboard%2Fturnos")
const turnos = await turnosRes.json()
const filaTurnos = Array.isArray(turnos) ? turnos[0] : null
check("la ruta de turnos existe", "si", filaTurnos ? "si" : "no")
check("la ruta de turnos está disponible", "disponible", filaTurnos?.estado_desarrollo ?? "—")
if (filaTurnos?.id) {
  const permisosTurnos = await (await rest(`permisos_acciones?select=id&id_submodulo=eq.${filaTurnos.id}`)).json()
  check(
    "permisos de turnos (10 + 3 borrar)",
    13,
    Array.isArray(permisosTurnos) ? permisosTurnos.length : "—",
  )
}

const progRes = await rest("submodulos?select=id,href,estado_desarrollo&href=eq.%2Fdashboard%2Fprogramacion")
const prog = await progRes.json()
const filaProg = Array.isArray(prog) ? prog[0] : null
check("la ruta de programación existe", "si", filaProg ? "si" : "no")
check("la ruta de programación está disponible", "disponible", filaProg?.estado_desarrollo ?? "—")
if (filaProg?.id) {
  const permisosProg = await (await rest(`permisos_acciones?select=id&id_submodulo=eq.${filaProg.id}`)).json()
  check(
    "permisos de programación (4 roles × 4)",
    16,
    Array.isArray(permisosProg) ? permisosProg.length : "—",
  )
}

check("tabla patrones_turno existe", 200, (await rest("patrones_turno?select=id&limit=0")).status)
check("tabla patron_segmentos existe", 200, (await rest("patron_segmentos?select=id&limit=0")).status)
check("tabla programacion existe", 200, (await rest("programacion?select=id,id_supervisor&limit=0")).status)
check("tabla dias_festivos existe", 200, (await rest("dias_festivos?select=id&limit=0")).status)

const festivosRes = await rest("dias_festivos?select=id")
const festivos = await festivosRes.json()
check("festivos C5 (14)", 14, Array.isArray(festivos) ? festivos.length : "—")

const rpc = await fetch(`${URL_BASE}/rest/v1/rpc/fn_guardar_patron_turno`, {
  method: "POST",
  headers: { ...cabeceras, "Content-Type": "application/json" },
  body: JSON.stringify({
    p_id: null,
    p_clave: "verificacion-turnos",
    p_nombre: "Verificación (no escribe)",
    p_ciclo_minutos: 1440,
    p_ancla: new Date().toISOString(),
    p_es_activo: true,
    p_segmentos: [{ tipo: "JORNADA", inicio_minuto: 0, duracion_minutos: 60 }],
  }),
})
const rpcTexto = await rpc.text()
// Service role no tiene `sub`: `obtener_empresa_usuario()` devuelve null y la RPC
// responde 403/42501 SIN_SESION antes de tocar una fila. Si la función no existiera,
// PostgREST daría 404 y el mensaje no sería SIN_SESION.
check(
  "RPC fn_guardar_patron_turno existe",
  "si",
  (rpc.status === 400 || rpc.status === 403) && /SIN_SESION/.test(rpcTexto) ? "si" : "no",
)

console.log(`\n${mal === 0 ? "TURNOS: " + ok + " OK" : "TURNOS: " + ok + " OK, " + mal + " FALLO"}\n`)
process.exitCode = mal === 0 ? 0 : 1
