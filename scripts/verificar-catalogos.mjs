// VERIFICACIÓN DEL HUB DE CATÁLOGOS (Guía 1.0).
//
//   node scripts/verificar-catalogos.mjs
//
// Mide dos cosas: que el hub sea GENÉRICO (que no exista un componente por catálogo)
// y que la base tenga lo que la pantalla promete (8 motivos, 14 festivos, la ruta
// promovida y la matriz de los cuatro roles).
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

let ok = 0
let mal = 0
const check = (nombre, esperado, obtenido) => {
  const bien = String(esperado) === String(obtenido)
  console.log(`  ${bien ? "OK   " : "FALLO"} ${nombre.padEnd(56)} ${obtenido}`)
  if (bien) ok++
  else mal++
}

const leer = (rel) => fs.readFileSync(path.join(RAIZ, rel), "utf8")
const existe = (rel) => fs.existsSync(path.join(RAIZ, rel))

/** Mide CÓDIGO, no prosa: los archivos explican lo que hacen. */
const sinComentarios = (texto) =>
  texto.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^[ \t]*\/\/.*$/gm, "")

console.log("\n=== VERIFICACIÓN DEL HUB DE CATÁLOGOS ===\n")

// ── 1. El registro: siete catálogos, tres grupos, tres modos ─────────────────────
const config = sinComentarios(leer("src/components/catalogos/catalogos-config.ts"))
check("catálogos en el registro", 7, (config.match(/^    clave: "/gm) ?? []).length)
check("grupos representados", 3, (config.match(/grupo: "(empresa|estructura|tiempo)"/g) ?? []).length > 0
  ? new Set((config.match(/grupo: "(\w+)"/g) ?? [])).size
  : 0)
check("modos representados", 3, new Set((config.match(/modo: "(\w+)"/g) ?? [])).size)

// ── 2. Las validaciones: seis esquemas y `reglas` sin esquema ────────────────────
const validaciones = sinComentarios(leer("src/lib/validaciones/catalogos.ts"))
check("esquemas Zod", 6, (validaciones.match(/^  \w+: esquema/gm) ?? []).length)
check("reglas NO tiene esquema", "no", /^  reglas: esquema/m.test(validaciones) ? "si" : "no")

// ── 3. 🔴 La regla del módulo: no hay un componente por catálogo ─────────────────
const porCatalogo = fs
  .readdirSync(path.join(RAIZ, "src/components/catalogos"))
  .filter((nombre) => /^(formulario|modal|columnas|panel|menu)-(centro|area|festivo|motivo|empresa|parametro)/.test(nombre))
check("componentes por catálogo", 0, porCatalogo.length)

// ── 4. Las piezas del hub ────────────────────────────────────────────────────────
const piezas = [
  "src/components/catalogos/catalogos-config.ts",
  "src/components/catalogos/columnas-catalogo.tsx",
  "src/components/catalogos/formulario-catalogo.tsx",
  "src/components/catalogos/modal-catalogo.tsx",
  "src/components/catalogos/menu-catalogos.tsx",
  "src/components/catalogos/panel-catalogo.tsx",
  "src/components/catalogos/pantalla-catalogos.tsx",
  "src/app/dashboard/catalogos/page.tsx",
  "src/lib/actions/catalogos.ts",
  "src/lib/config/zonas.ts",
]
check("piezas del hub presentes", piezas.length, piezas.filter(existe).length)

// ── 5. El harness no conoce catálogos y no decide por ellos ──────────────────────
const harness = ["columnas-catalogo.tsx", "formulario-catalogo.tsx", "modal-catalogo.tsx", "panel-catalogo.tsx"]
  .map((archivo) => sinComentarios(leer(`src/components/catalogos/${archivo}`)))
  .join("\n")
const nombra = ["centros", "areas", "festivos", "motivos", "parametros", "empresa", "reglas"].filter((clave) =>
  new RegExp(`"${clave}"`).test(harness),
)
check("el harness no nombra catálogos", "0", nombra.length)

// ── 6. Un solo dueño de la barra y navegación de verdad ─────────────────────────
const pantalla = sinComentarios(leer("src/components/catalogos/pantalla-catalogos.tsx"))
const menu = sinComentarios(leer("src/components/catalogos/menu-catalogos.tsx"))
const nav = sinComentarios(leer("src/components/ui/nav-agrupado.tsx"))
check("un solo dueño de la barra", 1, (pantalla.match(/useRegistrarAcciones\(/g) ?? []).length)
// La navegación se delega en `NavAgrupado`: el `aria-current` vive ahí, no en el menú.
check("el menú delega en NavAgrupado", "si", /<NavAgrupado/.test(menu) ? "si" : "no")
check("la navegación usa aria-current", "si", /aria-current/.test(nav) ? "si" : "no")
check("el CSV se arma con la config", "si", /config\.columnas\.map/.test(pantalla) ? "si" : "no")

// ── 7. La pantalla es real y la ruta tiene barra ─────────────────────────────────
const pagina = sinComentarios(leer("src/app/dashboard/catalogos/page.tsx"))
check("la página no es un placeholder", "si", /PlaceholderModule/.test(pagina) ? "no" : "si")
check("la ruta está en el catálogo de la barra", "si",
  /"\/dashboard\/catalogos"/.test(leer("src/config/toolbar-config.ts")) ? "si" : "no")

// ── 8. La fecha no salta de día por la zona ─────────────────────────────────────
const columnas = sinComentarios(leer("src/components/catalogos/columnas-catalogo.tsx"))
check("la fecha se construye en local", "si", /new Date\(anio, mes - 1, dia\)/.test(columnas) ? "si" : "no")

// ── 9. Las zonas horarias tienen UNA fuente ─────────────────────────────────────
const alta = sinComentarios(leer("src/components/auth/onboarding-form.tsx"))
const zonas = sinComentarios(leer("src/lib/config/zonas.ts"))
check("zonas IANA en la config", 7, (zonas.match(/valor: "America\//g) ?? []).length)
check("el alta ya no define su propia lista", "no", /const ZONAS = \[/.test(alta) ? "si" : "no")

// ── 10. Lo que la base tiene que tener (medido, no creído) ──────────────────────
const env = Object.fromEntries(
  fs
    .readFileSync(path.join(RAIZ, ".env.local"), "utf8")
    .split(/\r?\n/)
    .filter((linea) => /^\s*[A-Z0-9_]+\s*=/.test(linea))
    .map((linea) => {
      const i = linea.indexOf("=")
      return [linea.slice(0, i).trim(), linea.slice(i + 1).trim().replace(/^["']|["']$/g, "")]
    }),
)

const URL_BASE = env.NEXT_PUBLIC_SUPABASE_URL.replace(/\/$/, "")
const llave = env.SUPABASE_SERVICE_ROLE_KEY

const rest = async (ruta) => {
  const respuesta = await fetch(`${URL_BASE}/rest/v1/${ruta}`, {
    headers: { apikey: llave, Authorization: `Bearer ${llave}`, Prefer: "count=exact" },
  })
  if (!respuesta.ok) throw new Error(`${ruta}: ${respuesta.status}`)
  return { filas: await respuesta.json(), total: Number(respuesta.headers.get("content-range")?.split("/")[1] ?? 0) }
}

try {
  const ruta = await rest("submodulos?select=estado_desarrollo&href=eq./dashboard/catalogos")
  check("la ruta está promovida", "disponible", ruta.filas[0]?.estado_desarrollo ?? "no existe")

  const motivos = await rest("motivos_incidencia?select=es_sistema")
  check("motivos sembrados", 8, motivos.filas.length)
  check("motivos del sistema (con candado)", 5, motivos.filas.filter((fila) => fila.es_sistema).length)

  const festivos = await rest("dias_festivos?select=fecha&es_oficial=is.true")
  check("festivos oficiales sembrados", 14, festivos.filas.length)

  const parametros = await rest("parametros_empresa?select=minutos_comida")
  check("minutos_comida sin hueco", "si", parametros.filas.every((fila) => fila.minutos_comida !== null) ? "si" : "no")

  const reglas = await rest("reglas_jornada?select=id")
  check("reglas de jornada (sólo lectura)", 5, reglas.filas.length)

  const matriz = await fetch(`${URL_BASE}/rest/v1/rpc/fn_matriz_permisos`, {
    method: "POST",
    headers: {
      apikey: llave,
      Authorization: `Bearer ${llave}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ p_rol: "administrador" }),
  })
  const filas = matriz.ok ? await matriz.json() : []
  const deLaRuta = Array.isArray(filas) ? filas.filter((fila) => fila.href === "/dashboard/catalogos") : []
  check("la matriz trae la ruta (restablecer no la borra)", 5, deLaRuta.length)
} catch (error) {
  console.log(`  FALLO no se pudo medir la base                     ${error.message}`)
  mal++
}

console.log(`\n${mal === 0 ? "CATALOGOS: " + ok + " OK" : "CATALOGOS: " + ok + " OK, " + mal + " FALLO"}\n`)
// NO usar process.exit(): con un socket abierto, Node revienta al salir.
process.exitCode = mal === 0 ? 0 : 1
