// VERIFICACIÓN DEL MÓDULO ACCESO Y RECUPERACIÓN (Guía 0.11).
//
//   node scripts/verificar-acceso.mjs
//
// Mide lo que se puede medir sin abrir el navegador: que el autoservicio NO pueda
// devolver enlaces, que el cambio de correo escriba los dos lados, que las dos
// entradas marquen `ultimo_acceso`, que las pantallas públicas cuelguen de /login y
// que el selector de tema del acceso siga montado (la 0.5 ya lo hizo).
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
  console.log(`  ${bien ? "OK   " : "FALLO"} ${nombre.padEnd(58)} ${obtenido}`)
  if (bien) ok++
  else mal++
}

const leer = (rel) => fs.readFileSync(path.join(RAIZ, rel), "utf8")

/**
 * Mide CÓDIGO, no prosa: los archivos EXPLICAN lo que hacen y un check en crudo
 * fallaría por su propia documentación.
 */
const sinComentarios = (texto) =>
  texto.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^[ \t]*\/\/.*$/gm, "")

console.log("\n=== VERIFICACIÓN DEL MÓDULO ACCESO Y RECUPERACIÓN ===\n")

const acciones = sinComentarios(leer("src/lib/actions/acceso.ts"))
const auth = sinComentarios(leer("src/lib/actions/auth.ts"))
const route = sinComentarios(leer("src/app/auth/confirmar/route.ts"))
const login = leer("src/app/login/page.tsx")
const pantallaAuth = leer("src/components/auth/pantalla-auth.tsx")
const ficha = sinComentarios(leer("src/components/seguridad/ficha-usuario.tsx"))
const validaciones = sinComentarios(leer("src/lib/validaciones/acceso.ts"))

// ── 1. Las cuatro acciones del flujo ──────────────────────────────────────────────────
const esperadas = [
  "solicitarRecuperacionAction",
  "restablecerPasswordAction",
  "cambiarCorreoAction",
  "generarEnlaceRecuperacionAction",
]
const faltantes = esperadas.filter((nombre) => !new RegExp(`export async function ${nombre}\\b`).test(acciones))
check("Server Actions del flujo declaradas", esperadas.length, esperadas.length - faltantes.length)
if (faltantes.length) console.log("    faltan: " + faltantes.join(", "))

// ── 2. 🔴 El autoservicio NO puede devolver enlaces ──────────────────────────────────
// `generateLink` existe una sola vez, y en la acción de administración. Se cuenta la
// LLAMADA (`.generateLink(`), no la palabra: el mensaje de error del log también la nombra
// y un check en crudo contaría dos.
check("generateLink se usa UNA vez", 1, (acciones.match(/\.generateLink\(/g) ?? []).length)
check(
  "la acción del enlace exige editar",
  "si",
  /generarEnlaceRecuperacionAction[\s\S]{0,900}?exigirEdicion/.test(acciones) ? "si" : "no",
)

// ── 3. Ninguna acción opera la cuenta propia ─────────────────────────────────────────
check(
  "las dos acciones de administración rechazan la cuenta propia",
  2,
  (acciones.match(/parseo\.data\.id === contexto\.sesion\.usuario_id/g) ?? []).length,
)

// ── 4. El correo se escribe en los DOS lados ─────────────────────────────────────────
check(
  "el correo se cambia en Auth y en el espejo",
  "si",
  /admin\.auth\.admin\.updateUserById/.test(acciones) && /update\(\{ email/.test(acciones) ? "si" : "no",
)

// ── 5. `ultimo_acceso` se marca en las DOS entradas ──────────────────────────────────
check(
  "registrarAcceso se declara una vez",
  1,
  (auth.match(/async function registrarAcceso/g) ?? []).length,
)
check(
  "las dos entradas marcan el acceso",
  2,
  (auth.match(/await registrarAcceso\(supabase\)/g) ?? []).length,
)

// ── 6. El handler enruta por `destino`, no por `type` ────────────────────────────────
check(
  "el handler enruta por destino",
  "si",
  /destino/.test(route) && !/get\("type"\)/.test(route) ? "si" : "no",
)
check(
  "el error de recuperación va a SU pantalla",
  "si",
  /RECUPERAR/.test(route) && /login\/recuperar\?error=enlace/.test(route) ? "si" : "no",
)

// ── 7. Las pantallas públicas cuelgan de /login ──────────────────────────────────────
const pantallas = ["src/app/login/recuperar/page.tsx", "src/app/login/reset/page.tsx"]
check(
  "las dos pantallas existen bajo /login",
  "si",
  pantallas.every((p) => fs.existsSync(path.join(RAIZ, p))) ? "si" : "no",
)

// ── 8. El acceso ofrece el camino ────────────────────────────────────────────────────
check("el login enlaza a recuperar", "si", /\/login\/recuperar/.test(login) ? "si" : "no")

// ── 9. La ficha muestra el último acceso y las dos acciones ──────────────────────────
check(
  "la ficha pinta el último acceso",
  "si",
  /Último acceso/.test(ficha) ? "si" : "no",
)
check(
  "la ficha monta el cambio de correo y el enlace",
  "si",
  /<CambiarCorreoForm/.test(ficha) && /generarEnlaceRecuperacionAction/.test(ficha) ? "si" : "no",
)

// ── 10. El selector de tema del acceso (lo hizo la 0.5: aquí se VERIFICA) ────────────
check("el acceso conserva el conmutador de tema", "si", /ThemeSwitcher/.test(pantallaAuth) ? "si" : "no")

// ── 11. La política de contraseña NO se duplica ──────────────────────────────────────
check(
  "la contraseña se valida con la fuente única",
  "si",
  /esquemaContrasena/.test(validaciones) ? "si" : "no",
)

// ── 12. El estado REAL del Auth (lo que hace posible o no el correo) ─────────────────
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
const anon = env.NEXT_PUBLIC_SUPABASE_ANON_KEY

try {
  const respuesta = await fetch(`${URL_BASE}/auth/v1/settings`, { headers: { apikey: anon } })
  const ajustes = await respuesta.json()
  check("el correo por email está habilitado", "si", ajustes?.external?.email ? "si" : "no")
  check("la confirmación de correo es real (A8)", "no", ajustes?.mailer_autoconfirm === false ? "no" : "si")
} catch (error) {
  console.log(`  FALLO no se pudo leer /auth/v1/settings            ${error.message}`)
  mal++
}

console.log(`\n${mal === 0 ? "ACCESO: " + ok + " OK" : "ACCESO: " + ok + " OK, " + mal + " FALLO"}\n`)
// NO usar process.exit(): con un socket abierto, Node revienta al salir con una
// aserción de libuv y devuelve un código que no es el real.
process.exitCode = mal === 0 ? 0 : 1
