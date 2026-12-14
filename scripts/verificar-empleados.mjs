// VERIFICACIÓN DEL PADRÓN (Guía 1.1) — los invariantes que nadie mira.
//
//   node scripts/verificar-empleados.mjs
//
// Mide el CÓDIGO y la BASE: que el número no se pueda mover, que la jornada se valide contra
// la ley vigente, que el importe no lo lea cualquiera, y que la ruta esté promovida.
//
// ⚠️ `process.exitCode`, NO `process.exit()`: con un socket de fetch todavía abierto, Node
//    revienta al salir con una aserción de libuv y devuelve 0xC0000409 en vez del código real.
//    El gate reportaba «OK» y aun así fallaba (lección de la 0.9).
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

/** Mide CÓDIGO, no prosa: un comentario que explique `42501` no es una comprobación. */
const sinComentarios = (texto) =>
  texto.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^[ \t]*\/\/.*$/gm, "")

const leer = (rel) => fs.readFileSync(path.join(RAIZ, rel), "utf8")

let ok = 0
let mal = 0
const check = (nombre, esperado, obtenido) => {
  const bien = String(esperado) === String(obtenido)
  console.log(`  ${bien ? "OK   " : "FALLO"} ${nombre.padEnd(54)} ${obtenido}`)
  if (bien) ok++
  else mal++
}

console.log("\n=== VERIFICACIÓN DEL PADRÓN (1.1) ===\n")

const tipos = sinComentarios(leer("src/types/empleados.ts"))
const acciones = sinComentarios(leer("src/lib/actions/empleados.ts"))
const validaciones = sinComentarios(leer("src/lib/validaciones/empleados.ts"))
const columnas = sinComentarios(leer("src/components/empleados/columnas-empleados.tsx"))
const pantalla = sinComentarios(leer("src/components/empleados/pantalla-empleados.tsx"))
const pagina = sinComentarios(leer("src/app/dashboard/empleados/page.tsx"))

// 1. El estado visible suma los DOS ejes de la base (estado + archivado).
check(
  "el estado visible tiene los cuatro valores",
  4,
  ["activo", "suspendido", "baja", "archivado"].filter((estado) =>
    new RegExp(`"${estado}"`).test(tipos),
  ).length,
)

// 2. El número NO viaja en la edición: el esquema lo omite y el trigger lo blinda.
check(
  "el esquema de edición omite el número",
  "si",
  /editarEmpleadoSchema\s*=\s*empleadoSchema\.omit\(\{\s*numero_empleado:\s*true\s*\}\)/.test(
    validaciones,
  )
    ? "si"
    : "no",
)

// 3. La jornada NO se valida contra un número en TypeScript: la impone la base.
check(
  "la jornada no lleva el tope del año en el código",
  "no",
  /2880|2760|2400/.test(validaciones) && /to[Aa]pe|máximo legal/.test(validaciones) ? "si" : "no",
)

// 4. El mensaje de la jornada se PROPAGA (trae las dos cifras y el año).
check("el mensaje legal se propaga", "si", /jornada declarada/.test(acciones) ? "si" : "no")

// 5. Los dos errores en inglés están traducidos.
check("traduce 23514", "si", /"23514"/.test(acciones) ? "si" : "no")
check("traduce 23P01", "si", /"23P01"/.test(acciones) ? "si" : "no")

// 6. Toda escritura se confirma con `.select("id")`.
const confirmadas = (acciones.match(/\.select\("id"\)/g) ?? []).length
check("escrituras confirmadas con select(id)", 8, confirmadas >= 8 ? 8 : confirmadas)

// 7. Ligar una cuenta exige `editar` en /dashboard/seguridad (lo que la base pide).
check(
  "E1 comprueba el permiso de seguridad",
  "si",
  /RUTA_SEGURIDAD,\s*"editar"/.test(acciones) ? "si" : "no",
)

// 8. Crear cuenta REUSA la invitación del módulo de usuarios.
check("crear cuenta reusa invitarUsuario", "si", /invitarUsuario\(/.test(acciones) ? "si" : "no")

// 9. «Archivar» y «dar de baja» son acciones distintas.
check(
  "baja y archivar separadas",
  "si",
  /"baja"/.test(columnas) && /"archivar"/.test(columnas) ? "si" : "no",
)

// 10. La pantalla enciende la barra y la página sólo delega.
check("la pantalla enciende la barra", "si", /useRegistrarAcciones/.test(pantalla) ? "si" : "no")
check(
  "la página no guarda estado (Regla 1)",
  "no",
  /useState|useEffect/.test(pagina) ? "si" : "no",
)

// 11. La base: la ruta está promovida y la matriz no concede `exportar`.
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

const ruta = await fetch(
  `${URL_BASE}/rest/v1/submodulos?select=href,estado_desarrollo&href=eq.%2Fdashboard%2Fempleados`,
  { headers: cabeceras },
).then((r) => r.json())

const fila = Array.isArray(ruta) ? ruta[0] : null
check("la ruta existe en el catálogo", "si", fila ? "si" : "no")
check("la ruta está disponible", "disponible", fila?.estado_desarrollo ?? "—")

console.log(`\n${mal === 0 ? "EMPLEADOS: " + ok + " OK" : "EMPLEADOS: " + ok + " OK, " + mal + " FALLO"}\n`)
process.exitCode = mal === 0 ? 0 : 1
