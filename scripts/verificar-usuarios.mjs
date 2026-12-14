// VERIFICACIÓN DEL MÓDULO USUARIOS (Guía 0.9).
//
//   node scripts/verificar-usuarios.mjs
//
// Mide lo que se puede medir sin abrir el navegador: que la pantalla sea real, que las
// acciones existan, que la regla del alcance esté puesta y que la ruta esté promovida.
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
 * Sin esto, un comentario que explica `.select("id")` cuenta como una mutación — y el
 * número sale 4 donde hay 3. Es el mismo defecto de arnés que ya costó dos corridas.
 */
const sinComentarios = (texto) =>
  texto.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^[ \t]*\/\/.*$/gm, "")

console.log("\n=== VERIFICACIÓN DEL MÓDULO USUARIOS ===\n")

// 1. La pantalla ya no es un placeholder.
const pagina = leer("src/app/dashboard/seguridad/page.tsx")
check("la página dejó de ser un placeholder", "no", /PlaceholderModule/.test(pagina) ? "si" : "no")
check("la página es de servidor (sin 'use client')", "no", /["']use client["']/.test(pagina) ? "si" : "no")

// 2. Las acciones del plan existen.
const acciones = leer("src/lib/actions/usuarios.ts")
const esperadas = [
  "cargarPantallaUsuarios",
  "contarUsuariosPorRol",
  "invitarUsuario",
  "reenviarInvitacion",
  "revocarInvitacion",
  "cambiarEstadoUsuario",
  "archivarUsuario",
  "cambiarRolUsuario",
]
const faltantes = esperadas.filter((nombre) => !new RegExp(`export async function ${nombre}\\b`).test(acciones))
check("Server Actions declaradas", esperadas.length, esperadas.length - faltantes.length)
if (faltantes.length) console.log("    faltan: " + faltantes.join(", "))

// 3. La empresa sale de la sesión, nunca del formulario.
check(
  "id_empresa tomada de la sesión",
  "si",
  /id_empresa:\s*sesion\.empresa\.id/.test(acciones) ? "si" : "no",
)
check(
  "id_empresa NO llega por parámetro",
  "no",
  /(entrada|parseo\.data|input)\.id_empresa/.test(acciones) ? "si" : "no",
)

// 4. Nadie se opera a sí mismo (y en lote se filtra antes de escribir).
check("la cuenta propia se excluye", "si", /id !== user\.id/.test(acciones) ? "si" : "no")

// 5. Las mutaciones comprueban que la base cambió algo.
check(
  "mutaciones con control de filas",
  3,
  (sinComentarios(acciones).match(/\.select\("id"\)/g) ?? []).length,
)

// 6. La regla del alcance está en el esquema (3 campos dependientes).
const validaciones = leer("src/lib/validaciones/usuarios.ts")
check("la validación exige el campo del alcance", 3, (validaciones.match(/necesita un/g) ?? []).length)

// 7. El token no se guarda: sólo su hash.
const invitaciones = leer("src/lib/invitaciones.ts")
check("se hashea con sha256", "si", /createHash\("sha256"\)/.test(invitaciones) ? "si" : "no")
check("no se guarda el token en claro", "no", /token\s*:/.test(acciones) ? "si" : "no")

// 8. La pantalla registra sus acciones en la barra.
//    ⚠️ El archivo se llamó `pantalla-usuarios.tsx` hasta la 0.10: el renombre a
//    `pantalla-seguridad.tsx` (A1) dejaba este `leer()` en ENOENT y el arnés entero caía.
check(
  "la pantalla enciende la barra (0.8 P5)",
  "si",
  /useRegistrarAcciones/.test(leer("src/components/seguridad/pantalla-seguridad.tsx")) ? "si" : "no",
)

// 9. La ruta está promovida en la base.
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
const r = await fetch(
  `${URL_BASE}/rest/v1/submodulos?select=href,estado_desarrollo&href=eq.%2Fdashboard%2Fseguridad`,
  { headers: { apikey: llave, Authorization: `Bearer ${llave}` } },
)
const filas = await r.json()
const fila = Array.isArray(filas) ? filas[0] : null

check("la ruta existe en el catálogo", "si", fila ? "si" : "no")
check("la ruta está disponible", "disponible", fila?.estado_desarrollo ?? "—")

console.log(`\n${mal === 0 ? "USUARIOS: " + ok + " OK" : "USUARIOS: " + ok + " OK, " + mal + " FALLO"}\n`)
// NO usar process.exit(): con un socket de fetch todavia abierto, Node revienta al
// salir con una asercion de libuv y devuelve 0xC0000409 en vez del codigo real. El
// gate reportaba "13 OK" y aun asi fallaba. `exitCode` deja que Node cierre solo.
process.exitCode = mal === 0 ? 0 : 1
