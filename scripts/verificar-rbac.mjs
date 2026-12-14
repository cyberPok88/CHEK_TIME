// VERIFICACIÓN DEL RBAC — la matriz y el guard.
//
//   node scripts/verificar-rbac.mjs          matriz: ninguna acción sin dueño
//   node scripts/verificar-rbac.mjs --e2e    guard: usuario temporal + servidor
//
// El modo --e2e necesita `npm run dev` en el 3000 y limpia siempre lo que crea.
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

const APP = "http://127.0.0.1:3000"
const E2E = process.argv.includes("--e2e")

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
const SERVICIO = env.SUPABASE_SERVICE_ROLE_KEY
const REF = new URL(URL_BASE).host.split(".")[0]
const admin = { apikey: SERVICIO, Authorization: `Bearer ${SERVICIO}`, "Content-Type": "application/json" }

let ok = 0
let mal = 0
const check = (nombre, esperado, obtenido) => {
  const bien = String(esperado) === String(obtenido)
  console.log(`  ${bien ? "OK   " : "FALLO"} ${nombre.padEnd(54)} ${obtenido}`)
  if (bien) ok++
  else mal++
}

const rest = async (ruta, opciones = {}) => {
  const r = await fetch(`${URL_BASE}/rest/v1/${ruta}`, { headers: admin, ...opciones })
  const texto = await r.text()
  let json = null
  try {
    json = texto ? JSON.parse(texto) : null
  } catch {
    json = texto
  }
  return { status: r.status, json }
}

// El diccionario del Toolbar, leido del archivo real: nada de listas en el script.
const fuente = fs.readFileSync(path.join(RAIZ, "src/config/toolbar-config.ts"), "utf8")
const declarado = []
// ⚠️ Cierra en el PRIMER `]`, no en "\n  ]". Con la forma anterior, una ruta con el
//    arreglo VACÍO (`"/dashboard/reportes": []`) no cerraba y se tragaba el bloque de
//    la ruta siguiente: sus acciones se atribuían a `reportes` y aparecían huérfanas.
//    Un parser de código ajeno tiene que aceptar el caso vacío.
for (const m of fuente.matchAll(/"(\/dashboard\/[a-z]+)":\s*\[([\s\S]*?)\]/g)) {
  for (const a of m[2].matchAll(/accion: "(\w+)"/g)) declarado.push({ href: m[1], accion: a[1] })
}

console.log("\n=== VERIFICACIÓN DEL RBAC ===\n")

// ── MODO MATRIZ ─────────────────────────────────────────────────────────────
const filas = await rest("permisos_acciones?select=id_rol,acciones(clave),submodulos(href)")
const acciones = new Set((filas.json ?? []).map((f) => `${f.submodulos?.href}|${f.acciones?.clave}`))

const huerfanas = declarado.filter((d) => !acciones.has(`${d.href}|${d.accion}`))
check("acciones declaradas en el Toolbar", declarado.length, declarado.length)
check("acciones declaradas SIN dueño", 0, huerfanas.length)
if (huerfanas.length) console.log("    " + huerfanas.map((h) => `${h.href} → ${h.accion}`).join("\n    "))

const roles = await rest("roles?select=id,clave,id_empresa")
const acc = await rest("permisos_acciones?select=id_rol,acciones(clave),submodulos(href)")

const mixto = new Map()
for (const a of acc.json ?? []) {
  const clave = `${a.submodulos?.href}|${a.acciones?.clave}`
  for (const r of roles.json ?? []) {
    if (r.id === a.id_rol) {
      if (!mixto.has(r.clave)) mixto.set(r.clave, new Set())
      mixto.get(r.clave).add(clave)
    }
  }
}

const rutas = [...new Set(declarado.map((d) => d.href))]
const sinBoton = rutas.filter((href) => {
  const delRuta = declarado.filter((d) => d.href === href)
  return delRuta.length > 0 && !delRuta.some((d) => mixto.get("administrador")?.has(`${d.href}|${d.accion}`))
})
check("rutas del administrador con la barra vacía", 0, sinBoton.length)
if (sinBoton.length) console.log("    " + sinBoton.join("\n    "))

// ── MODO E2E ────────────────────────────────────────────────────────────────
if (E2E) {
  console.log("\n  modo e2e: usuario trabajador temporal\n")

  const empresas = await rest("empresas?select=id&limit=1")
  const empresa = empresas.json?.[0]
  const rolesEmp = await rest(`roles?select=id&id_empresa=eq.${empresa.id}&clave=eq.trabajador`)
  const centros = await rest(`centros_trabajo?select=id&id_empresa=eq.${empresa.id}&limit=1`)

  const correo = `vf.rbac.${Date.now()}@chektime.mx`
  const password = "Prueba.2026$"
  let idUsuario = null

  try {
    const creado = await fetch(`${URL_BASE}/auth/v1/admin/users`, {
      method: "POST",
      headers: admin,
      body: JSON.stringify({ email: correo, password, email_confirm: true, user_metadata: { nombre_completo: "Verificación RBAC" } }),
    }).then((r) => r.json())
    idUsuario = creado.id
    if (!idUsuario) throw new Error("no se creo el usuario: " + JSON.stringify(creado))

    const perfil = await rest("usuarios", {
      method: "POST",
      headers: { ...admin, Prefer: "return=representation" },
      body: JSON.stringify({
        id: idUsuario,
        id_empresa: empresa.id,
        id_rol: rolesEmp.json?.[0]?.id,
        ...(centros.json?.[0] ? { id_centro: centros.json[0].id } : {}),
        nombre_completo: "Verificación RBAC",
        email: correo,
      }),
    })
    if (perfil.status !== 201) throw new Error("perfil: " + JSON.stringify(perfil.json))

    const sesion = await fetch(`${URL_BASE}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { apikey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ email: correo, password }),
    }).then((r) => r.json())
    if (!sesion.access_token) throw new Error("no hubo sesion: " + JSON.stringify(sesion))

    const galleta = `sb-${REF}-auth-token=base64-${Buffer.from(JSON.stringify(sesion), "utf8").toString("base64url")}`
    const pedir = async (ruta) => {
      const r = await fetch(APP + ruta, { headers: { cookie: galleta }, redirect: "manual" })
      return { status: r.status, destino: r.headers.get("location") ?? "", html: await r.text() }
    }

    const empleados = await pedir("/dashboard/empleados")
    check("/dashboard/empleados (ajena) -> 307", 307, empleados.status)
    check("... y va al sumidero", "si", empleados.destino.includes("/dashboard/sin-acceso") ? "si" : empleados.destino)

    const marcajes = await pedir("/dashboard/marcajes")
    check("/dashboard/marcajes (suya) -> 200", 200, marcajes.status)
    check("... muestra 'Registrar marcaje'", "si", marcajes.html.includes("Registrar marcaje") ? "si" : "no")
    check("... NO muestra 'Exportar'", "no", marcajes.html.includes("Exportar") ? "si" : "no")

    const home = await pedir("/dashboard")
    check("/dashboard (excepcion) -> 200", 200, home.status)

    const sumidero = await pedir("/dashboard/sin-acceso")
    check("/dashboard/sin-acceso no se niega a si misma -> 200", 200, sumidero.status)
  } finally {
    console.log("\n  limpiando…")
    if (idUsuario) {
      await rest(`usuarios?id=eq.${idUsuario}`, { method: "DELETE" })
      await fetch(`${URL_BASE}/auth/v1/admin/users/${idUsuario}`, { method: "DELETE", headers: admin })
    }
    const quedan = await rest(`usuarios?email=eq.${encodeURIComponent(correo)}&select=id`)
    check("la limpieza no deja perfil", 0, Array.isArray(quedan.json) ? quedan.json.length : "error")
  }
}

console.log(`\n${mal === 0 ? "RBAC: " + ok + " OK" : "RBAC: " + ok + " OK, " + mal + " FALLO"}\n`)
process.exit(mal === 0 ? 0 : 1)
