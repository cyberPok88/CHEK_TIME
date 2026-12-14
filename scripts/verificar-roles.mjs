// VERIFICACIÓN DEL MÓDULO ROLES (Guía 0.10).
//
//   node scripts/verificar-roles.mjs
//
// Mide lo que se puede medir sin abrir el navegador: que las 8 acciones existan, que la matriz
// entre por UNA sola puerta, que «blindado» se decida en UN solo sitio, que la barra tenga UN
// dueño y que el catálogo que el editor necesita siga en la base.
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

/**
 * Mide CÓDIGO, no prosa.
 *
 * Sin esto, un comentario que explica `guardar_permisos_rol` cuenta como una llamada — y el
 * número sale 4 donde hay 3. Es el mismo defecto de arnés que ya costó dos corridas.
 */
const sinComentarios = (texto) =>
  texto.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^[ \t]*\/\/.*$/gm, "")

console.log("\n=== VERIFICACIÓN DEL MÓDULO ROLES ===\n")

const acciones = sinComentarios(leer("src/lib/actions/roles.ts"))
const panel = sinComentarios(leer("src/components/seguridad/panel-permisos.tsx"))
const pestana = sinComentarios(leer("src/components/seguridad/panel-roles.tsx"))
const pantalla = sinComentarios(leer("src/components/seguridad/pantalla-seguridad.tsx"))
const modal = sinComentarios(leer("src/components/seguridad/modal-rol.tsx"))
const casilla = sinComentarios(leer("src/components/seguridad/casilla.tsx"))
const validaciones = sinComentarios(leer("src/lib/validaciones/roles.ts"))

// 1. Las 8 acciones del módulo.
const esperadas = [
  "listarRoles",
  "cargarPantallaRoles",
  "obtenerMatrizRol",
  "crearRol",
  "guardarPermisosRol",
  "restablecerPermisosRol",
  "duplicarRol",
  "eliminarRol",
]
const faltantes = esperadas.filter((nombre) => !new RegExp(`export async function ${nombre}\\b`).test(acciones))
check("Server Actions declaradas", esperadas.length, esperadas.length - faltantes.length)
if (faltantes.length) console.log("    faltan: " + faltantes.join(", "))

// 2. La matriz entra por UNA sola RPC (R2): guardar, restablecer y duplicar.
check("la matriz entra por una sola RPC", 3, (acciones.match(/rpc\("guardar_permisos_rol"/g) ?? []).length)

// 3. La semilla no vive en TypeScript (R3).
check("la semilla se pide a la base", 1, (acciones.match(/rpc\("fn_matriz_permisos"/g) ?? []).length)

// 4. Una sola lectura de matriz por rol, para el panel y el duplicado.
check("la matriz de un rol se lee por la RPC (M10)", 2, (acciones.match(/rpc\("fn_permisos_rol"/g) ?? []).length)

// 5. El inquilino sale de la sesión, nunca del formulario (D9).
check("id_empresa tomada de la sesión", "si", /id_empresa:\s*sesion\.empresa\.id/.test(acciones) ? "si" : "no")
check("id_empresa NO llega por parámetro", "no", /(parseo\.data|entrada)\.id_empresa/.test(acciones) ? "si" : "no")

// 6. Un rol propio nace editable (D11) y el clon reusa el alta.
check("el alta nace propia y editable", 1, (acciones.match(/es_sistema:\s*false/g) ?? []).length)
check("duplicar no reimplementa el alta", "si", /await crearRol\(parseo\.data\)/.test(acciones) ? "si" : "no")

// 7. Un solo INSERT y un solo DELETE: el resto lo hacen las FK.
check("un solo INSERT en roles", 1, (acciones.match(/\.insert\(/g) ?? []).length)
check("un solo DELETE en roles", 1, (acciones.match(/\.delete\(\)/g) ?? []).length)
check("el DELETE comprueba filas", "si", /\.delete\(\)[\s\S]{0,240}?\.select\("id"\)/.test(acciones) ? "si" : "no")

// 8. El borrado cuenta antes (R6) y no toca la matriz (CASCADE).
check("el borrado cuenta las cuentas", "si", /cuentas > 0/.test(acciones) ? "si" : "no")
check("el borrado no toca la matriz", "no", /from\("permisos_(acciones|navegacion)"\)/.test(acciones) ? "si" : "no")
check("el borrado rechaza los blindados", "si", /esRolBlindado\(fuente\.data\)/.test(acciones) ? "si" : "no")

// 9. El predicado de blindado es UNO en todo src/.
const fuentes = []
const andar = (dir) => {
  for (const entrada of fs.readdirSync(path.join(RAIZ, dir), { withFileTypes: true })) {
    const rel = path.join(dir, entrada.name)
    if (entrada.isDirectory()) andar(rel)
    else if (/\.tsx?$/.test(entrada.name)) fuentes.push(leer(rel))
  }
}
andar("src")
check("esRolBlindado se declara una sola vez", 1, (fuentes.join("\n").match(/export function esRolBlindado/g) ?? []).length)

// 10. La barra del Shell tiene un solo dueño (hallazgo de la Parte 3).
check("la pantalla enciende la barra", 1, (pantalla.match(/useRegistrarAcciones\(/g) ?? []).length)
check("la pestaña NO registra la barra", 0, (pestana.match(/useRegistrarAcciones/g) ?? []).length)

// 11. No quedan enchufes vacíos ni una segunda instancia del modal.
check("la pestaña no tiene enchufes vacíos", 0, (pestana.match(/\(\) => \{\}/g) ?? []).length)
check("el modal se monta una sola vez", 1, (pantalla.match(/<ModalRol/g) ?? []).length)
check("el modal sirve a los dos modos", "si", /duplicarRol\(/.test(modal) && /crearRol\(/.test(modal) ? "si" : "no")

// 11b. Los botones de la barra se DECLARAN por pestaña (Anexo B): etiqueta propia y, donde no
//      aplica, `oculta` — nunca dos entradas para la misma acción ni botones grises sin motivo.
check("la pantalla declara la etiqueta de sus botones", "si", /label: "Nuevo rol"/.test(pantalla) ? "si" : "no")
check("la pantalla oculta lo que no aplica", 2, (pantalla.match(/oculta: /g) ?? []).length)

// 11c. Las tres tablas hablan la MISMA gramática de fila: la columna del kit, no una propia.
const columnasRoles = sinComentarios(leer("src/components/seguridad/columnas-roles.tsx"))
const columnasUsuarios = sinComentarios(leer("src/components/seguridad/columnas-usuarios.tsx"))
check(
  "Roles usa la columna de acciones del kit",
  "si",
  /crearColumnaAcciones/.test(columnasRoles) && !/function AccionesFila/.test(columnasRoles) ? "si" : "no",
)
check("la fila propia dice POR QUÉ no se opera", "si", /motivo/.test(columnasUsuarios) ? "si" : "no")

// 12. El panel no habla con Supabase y su estado sucio es uno.
check("el panel no habla con Supabase", "no", /from\("/.test(panel) ? "si" : "no")
check("el estado sucio es el texto del pie", "si", /const hayCambios = detalle !== ""/.test(panel) ? "si" : "no")

// 13. La casilla sigue siendo una y no conoce el estado sucio.
check("una casilla para las 104 celdas", 1, (casilla.match(/type="checkbox"/g) ?? []).length)
check("la casilla no conoce el estado sucio", 0, (casilla.match(/sucia|cambiada|sucio/g) ?? []).length)

// 14. La clave se normaliza en un solo cuerpo (espejo de roles_clave_normalizada_check).
check("la clave se normaliza una vez", 1, (validaciones.match(/^\s*\.toLowerCase\(\)/gm) ?? []).length)

// 15. Ni un console.log en el módulo (sólo console.error en las actions).
const modulo = [
  "src/lib/actions/roles.ts",
  "src/lib/validaciones/roles.ts",
  "src/components/seguridad/panel-permisos.tsx",
  "src/components/seguridad/panel-roles.tsx",
  "src/components/seguridad/pantalla-seguridad.tsx",
  "src/components/seguridad/modal-rol.tsx",
  "src/components/seguridad/casilla.tsx",
]
check("ni un console.log en el módulo", 0, modulo.filter((rel) => /console\.log/.test(leer(rel))).length)

// 16. El catálogo de la base: 13 rutas y 8 acciones son el contrato del editor.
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

const contar = async (tabla) => {
  const respuesta = await fetch(`${URL_BASE}/rest/v1/${tabla}?select=*`, {
    method: "HEAD",
    headers: {
      apikey: llave,
      Authorization: `Bearer ${llave}`,
      Prefer: "count=exact",
    },
  })
  const rango = respuesta.headers.get("content-range") ?? "0-0/0"
  return Number(rango.split("/")[1] ?? 0)
}

// ⚠️ Esta aserción era `13 rutas` (número fijo) y la Guía 1.0 añadió la ruta 14
//    del hub de catálogos: el gate fallaba por CRECER, no por romperse. Se mide la
//    INVARIANTE, que es lo que importa: el editor no puede mostrar menos rutas de
//    las que la matriz de permisos conoce, y ninguna ruta queda sin catalogar.
const rutas = await contar("submodulos")
const catalogoAcciones = await contar("acciones")
const roles = await contar("roles")
const matriz = await contar("permisos_acciones")

check("el catálogo de rutas no se encogió", "si", rutas >= 13 ? "si" : "no")
// Cada href que la matriz reparte tiene que existir en `submodulos`, o el rol
// tendría permiso sobre una ruta que no puede ver.
const hrefsMatriz = new Set()
const respuestaMatriz = await fetch(`${URL_BASE}/rest/v1/rpc/fn_matriz_permisos`, {
  method: "POST",
  headers: {
    apikey: llave,
    Authorization: `Bearer ${llave}`,
    "Content-Type": "application/json",
    Prefer: "params=single-object",
  },
  body: JSON.stringify({ p_rol: "administrador" }),
})
const filasMatriz = respuestaMatriz.ok ? await respuestaMatriz.json() : []
for (const fila of Array.isArray(filasMatriz) ? filasMatriz : []) hrefsMatriz.add(fila.href)

const hrefsCatalogo = new Set()
const respuestaRutas = await fetch(`${URL_BASE}/rest/v1/submodulos?select=href`, {
  headers: { apikey: llave, Authorization: `Bearer ${llave}` },
})
const filasRutas = respuestaRutas.ok ? await respuestaRutas.json() : []
for (const fila of Array.isArray(filasRutas) ? filasRutas : []) hrefsCatalogo.add(fila.href)

const huerfanas = [...hrefsMatriz].filter((href) => !hrefsCatalogo.has(href))
check(
  "toda ruta de la matriz está catalogada",
  "0",
  hrefsMatriz.size > 0 ? String(huerfanas.length) : "no se pudo medir",
)
if (huerfanas.length > 0) console.log(`    huérfanas: ${huerfanas.join(", ")}`)
check("8 acciones en el catálogo", 8, catalogoAcciones)
check("los roles sembrados siguen ahí", "si", roles >= 5 ? "si" : "no")
check("la matriz tiene filas", "si", matriz > 0 ? "si" : "no")

console.log(`\n${mal === 0 ? "ROLES: " + ok + " OK" : "ROLES: " + ok + " OK, " + mal + " FALLO"}\n`)
// NO usar process.exit(): con un socket de fetch todavia abierto, Node revienta al
// salir con una asercion de libuv y devuelve un codigo que no es el real.
process.exitCode = mal === 0 ? 0 : 1
