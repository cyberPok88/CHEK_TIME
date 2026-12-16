// VERIFICACION FUNCIONAL DE LA GUIA 0.5
//
// Recorre las tres puertas del producto contra la base REAL:
//   1. el cliente nuevo: se registra y da de alta su empresa
//   2. el invitado:       entra a la empresa que lo invito, con su rol
//   3. el aislamiento:    cada uno ve solo su empresa
//
// Crea datos y los borra. Si falla a mitad, la limpieza corre igual.
//
// Uso:  node scripts/verificar-auth.mjs
//
// ⚠️ Supabase Auth limita los registros por hora. Si aparece 429, el script
//    crea el usuario por la API de admin: el RESTO del flujo es identico y lo
//    que se mide es el alta, no el rate limit.

import fs from "node:fs"
import { createHash } from "node:crypto"

const env = Object.fromEntries(
  fs
    .readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .filter((l) => /^\s*[A-Z0-9_]+\s*=/.test(l))
    .map((l) => {
      const i = l.indexOf("=")
      return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, "")]
    }),
)

const URL_BASE = env.NEXT_PUBLIC_SUPABASE_URL.replace(/\/$/, "")
const ANON = env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const SERVICIO = env.SUPABASE_SERVICE_ROLE_KEY

const marca = Date.now()
const correoAdmin = `vf.admin.${marca}@chektime.mx`
const correoInvitado = `vf.invitado.${marca}@chektime.mx`
const password = "Prueba.2026$"
const rfc = `VF${String(marca).slice(-8)}`.slice(0, 9) + "AB1"
const token = Array.from({ length: 48 }, (_, i) => "abcdefghijklmnopqrstuvwxyz0123456789"[i % 36]).join("")

let ok = 0
let mal = 0
const check = (nombre, esperado, obtenido) => {
  const bien = String(esperado) === String(obtenido)
  console.log(`  ${bien ? "OK   " : "FALLO"} ${nombre.padEnd(58)} ${obtenido}`)
  if (bien) ok++
  else mal++
}

async function pedir(ruta, opciones = {}) {
  const r = await fetch(`${URL_BASE}${ruta}`, opciones)
  const texto = await r.text()
  let json = null
  try {
    json = texto ? JSON.parse(texto) : null
  } catch {
    json = texto
  }
  return { status: r.status, json }
}

const admin = (extra = {}) => ({
  apikey: SERVICIO,
  Authorization: `Bearer ${SERVICIO}`,
  "Content-Type": "application/json",
  ...extra,
})
const como = (token) => ({
  apikey: ANON,
  Authorization: `Bearer ${token}`,
  "Content-Type": "application/json",
})

/** Crea una identidad y devuelve { id, token }. */
async function crearIdentidad(correo) {
  const signup = await pedir("/auth/v1/signup", {
    method: "POST",
    headers: como(ANON),
    body: JSON.stringify({ email: correo, password, data: { nombre_completo: "Verificación" } }),
  })

  if (signup.status === 200 && signup.json?.access_token) {
    return { id: signup.json.user.id, token: signup.json.access_token }
  }

  const creado = await pedir("/auth/v1/admin/users", {
    method: "POST",
    headers: admin(),
    body: JSON.stringify({
      email: correo,
      password,
      email_confirm: true,
      user_metadata: { nombre_completo: "Verificación" },
    }),
  })
  const id = creado.json?.id
  const sesion = await pedir("/auth/v1/token?grant_type=password", {
    method: "POST",
    headers: como(ANON),
    body: JSON.stringify({ email: correo, password }),
  })
  return { id, token: sesion.json?.access_token }
}

const rpc = (token, fn, cuerpo) =>
  pedir(`/rest/v1/rpc/${fn}`, { method: "POST", headers: como(token), body: JSON.stringify(cuerpo ?? {}) })

let idAdmin = null
let idInvitado = null
let idEmpresa = null
// ⚠️ La base puede tener empresas REALES: el script compara antes y despues en
// vez de asumir que empieza vacia. La primera version afirmaba "quedan 0" y
// fallo en cuanto el dueno del proyecto creo su empresa. Medido el 13 dic 2026.
let empresasAntes = 0

try {
  console.log("\n=== VERIFICACIÓN FUNCIONAL — GUÍA 0.5 ===\n")

  const foto = await pedir(`/rest/v1/empresas?select=id`, { headers: admin() })
  empresasAntes = Array.isArray(foto.json) ? foto.json.length : 0

  // ══ PUERTA 1 · EL CLIENTE NUEVO ══════════════════════════════════════════
  const a = await crearIdentidad(correoAdmin)
  idAdmin = a.id
  check("1. el cliente nuevo obtiene sesión", "si", a.token ? "si" : "no")

  const antes = await rpc(a.token, "obtener_sesion_completa")
  check("2. ⭐ todavía NO tiene perfil (estado S2)", "null", JSON.stringify(antes.json))

  const alta = await rpc(a.token, "fn_provisionar_empresa", {
    p_razon_social: "VERIFICACION SA DE CV",
    p_rfc: rfc,
    p_nombre_centro: "Matriz Verificación",
    p_zona_horaria: "America/Mexico_City",
  })
  idEmpresa = alta.json?.empresa_id
  check("3. ⭐ el alta responde", "si", idEmpresa ? "si" : "no")
  check("4. ⭐ crea 4 roles", 4, alta.json?.roles)
  // ⚠️ 148 = filas de la matriz de permisos medidas el 16 Dic 2026 tras M48
  // (M43: RH/supervisor ganan crear en correcciones y el trabajador pierde
  // editar; M48: /dashboard/cortes con crear/editar para admin/RH/superadmin,
  // supervisor ver y navegación del alta). Antes eran 142. El número se
  // actualiza con el valor MEDIDO, no con el esperado.
  check("5. ⭐ crea las filas de la matriz de permisos", 148, alta.json?.permisos)

  const despues = await rpc(a.token, "obtener_sesion_completa")
  const ses = despues.json
  check("6. ⭐ la sesión trae 15 pantallas", 15, ses?.permisos_navegacion?.length)
  check("7. el rol es Administrador", "Administrador", ses?.rol?.nombre)
  check("8. el centro es el pedido", "Matriz Verificación", ses?.centro?.nombre)

  const repetida = await rpc(a.token, "fn_provisionar_empresa", {
    p_razon_social: "OTRA SA",
    p_rfc: "OTR010101AB9",
  })
  check("9. ⭐ la segunda alta se rechaza", "error", repetida.json?.code ? "error" : "paso")

  const rfcUsado = await rpc(a.token, "fn_provisionar_empresa", {
    p_razon_social: "CLON SA",
    p_rfc: rfc,
  })
  check("10. ⭐ el RFC repetido se rechaza", "error", rfcUsado.json?.code ? "error" : "paso")

  // ══ PUERTA 2 · EL INVITADO ═══════════════════════════════════════════════
  const rolInvitado = await pedir(
    `/rest/v1/roles?id_empresa=eq.${idEmpresa}&clave=eq.trabajador&select=id`,
    { headers: admin() },
  )
  const idRolTrabajador = rolInvitado.json?.[0]?.id

  await pedir("/rest/v1/invitaciones", {
    method: "POST",
    headers: admin({ Prefer: "return=minimal" }),
    body: JSON.stringify({
      id_empresa: idEmpresa,
      email: correoInvitado,
      id_rol: idRolTrabajador,
      // El hash lo calcula el MISMO algoritmo que la funcion de la 0.4:
      // sha256 del token en hex. Sin esto, la consulta no encontraria nada.
      token_hash: createHash("sha256").update(token).digest("hex"),
      expira_en: new Date(Date.now() + 7 * 864e5).toISOString(),
      invitada_por: idAdmin,
    }),
  })

  const consultaAnon = await rpc(ANON, "fn_consultar_invitacion", { p_token: token })
  check("11. ⭐ anon puede consultar una invitación por token", "si", consultaAnon.json?.valida ? "si" : "no")
  check("12. ⭐ la invitación dice la empresa y el rol", "si",
    consultaAnon.json?.empresa === "VERIFICACION SA DE CV" && consultaAnon.json?.rol ? "si" : "no")
  check("13. el correo lo pone la invitación, no el usuario",
    correoInvitado, consultaAnon.json?.email)

  // El invitado se registra: el trigger crea el perfil con lo de la invitación.
  const b = await crearIdentidad(correoInvitado)
  idInvitado = b.id
  const sesInvitado = (await rpc(b.token, "obtener_sesion_completa")).json
  check("14. ⭐ el invitado queda con perfil", "si", sesInvitado?.usuario_id ? "si" : "no")
  check("15. ⭐ con el rol de la invitación", "Trabajador", sesInvitado?.rol?.nombre)
  check("16. ⭐ en la empresa que lo invitó",
    "VERIFICACION SA DE CV", sesInvitado?.empresa?.razon_social)
  check("17. ⭐ el trabajador ve solo 2 pantallas", 2, sesInvitado?.permisos_navegacion?.length)

  const usada = await rpc(ANON, "fn_consultar_invitacion", { p_token: token })
  check("18. ⭐ la invitación queda consumida", "USADA", usada.json?.motivo)

  const altaInvitado = await rpc(b.token, "fn_provisionar_empresa", {
    p_razon_social: "EMPRESA DEL INVITADO SA",
    p_rfc: "INV010101AB8",
  })
  check("19. ⭐ el invitado NO puede crear su propia empresa",
    "error", altaInvitado.json?.code ? "error" : "paso")

  // ══ PUERTA 3 · EL AISLAMIENTO ════════════════════════════════════════════
  const empresasAdmin = await pedir(`/rest/v1/empresas?select=id`, { headers: como(a.token) })
  check("20. ⭐ la RLS deja ver 1 empresa al admin", 1,
    Array.isArray(empresasAdmin.json) ? empresasAdmin.json.length : "error")

  const empresasAnon = await pedir(`/rest/v1/empresas?select=id`, { headers: como(ANON) })
  check("21. ⭐ anon no ve ninguna empresa", 0,
    Array.isArray(empresasAnon.json) ? empresasAnon.json.length : "error")
} finally {
  // ══ LIMPIEZA — deja el proyecto como estaba ══════════════════════════════
  console.log("\n  limpiando…")
  if (idEmpresa) {
    // La empresa de prueba nace con los motivos del sistema; el trigger
    // `tr_proteger_motivos` impide borrarlos directamente. Se marcan como no
    // sistema SOLO en la empresa desechable para que su borrado en cascada
    // pueda limpiar el alta de prueba (la protección sigue intacta para las
    // empresas reales y para cualquier borrado directo de motivos).
    await pedir(`/rest/v1/motivos_incidencia?id_empresa=eq.${idEmpresa}`, {
      method: "PATCH",
      headers: admin({ Prefer: "return=minimal" }),
      body: JSON.stringify({ es_sistema: false }),
    })
    await pedir(`/rest/v1/empresas?id=eq.${idEmpresa}`, { method: "DELETE", headers: admin() })
  }
  for (const id of [idInvitado, idAdmin]) {
    if (id) await pedir(`/auth/v1/admin/users/${id}`, { method: "DELETE", headers: admin() })
  }
  const quedan = await pedir(`/rest/v1/empresas?select=id`, { headers: admin() })
  check("22. la limpieza deja la base como estaba", empresasAntes,
    Array.isArray(quedan.json) ? quedan.json.length : "error")
}

console.log(`\n${mal === 0 ? "VERIFICACIÓN FUNCIONAL: " + ok + " OK" : "VERIFICACIÓN: " + ok + " OK, " + mal + " FALLO"}\n`)
process.exit(mal === 0 ? 0 : 1)