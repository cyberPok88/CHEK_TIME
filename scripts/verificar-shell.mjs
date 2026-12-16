// VERIFICACIÓN DEL SHELL — el catálogo contra el sistema de archivos.
//
// Lee las 13 pantallas de `submodulos` y comprueba, una por una:
//   1. que exista src/app{ href }/page.tsx
//   2. que la página declare SU href
//   3. que el nombre visible coincida con el del catálogo
//   4. que el estado declarado coincida con `estado_desarrollo`
//   5. que su clave tenga ESPACIO asignado en src/config/espacios.ts
//
// Uso: node scripts/verificar-shell.mjs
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

let ok = 0
let mal = 0
const check = (nombre, esperado, obtenido) => {
  const bien = String(esperado) === String(obtenido)
  console.log(`  ${bien ? "OK   " : "FALLO"} ${nombre.padEnd(52)} ${obtenido}`)
  if (bien) ok++
  else mal++
}

const respuesta = await fetch(
  `${URL_BASE}/rest/v1/submodulos?select=clave,href,nombre,estado_desarrollo&order=href`,
  { headers: { apikey: SERVICIO, Authorization: `Bearer ${SERVICIO}` } },
)

if (!respuesta.ok) {
  console.error(`No se pudo leer el catálogo: HTTP ${respuesta.status}`)
  process.exit(1)
}

const filas = await respuesta.json()

// El mapa de espacios: cada clave del catálogo tiene que estar declarada ahí, o
// la pantalla cae en «Otros» y el menú pierde su jerarquía sin avisar.
const mapaEspacios = fs.readFileSync(path.join(RAIZ, "src/config/espacios.ts"), "utf8")
const bloqueEspacios = /ESPACIO_POR_CLAVE[^=]*=\s*\{([\s\S]*?)\n\}/.exec(mapaEspacios)?.[1] ?? ""
const conEspacio = new Set([...bloqueEspacios.matchAll(/^\s*([a-z_]+):/gm)].map((m) => m[1]))

console.log("\n=== VERIFICACIÓN DEL SHELL — catálogo contra archivos ===\n")

// ⚠️ Era `13 pantallas` (número fijo): la Guía 1.0 añadió la 14 y el gate fallaba
//    por CRECER, no por romperse. Se mide lo que importa —que el catálogo no se haya
//    encogido— y el bucle de abajo sigue comprobando cada fila, una por una.
check("el catálogo no se encogió", "si", filas.length >= 13 ? "si" : "no")

// ── LA BARRA ──────────────────────────────────────────────────────────────────
// `toolbar-config.ts` (0.6) es la ÚNICA pieza que decide qué botones tiene una ruta.
// Si el catálogo de la BD crece y la barra no, la pantalla existe, el sidebar la
// muestra… y al entrar no hay un solo botón. Nadie se entera: no hay error, no hay
// pantalla rota. Este gate lo convierte en rojo.
//
// Se compara POR RUTA, no por igualdad de conjuntos: la barra puede declarar rutas que
// no son submodulos (el hub de Catálogos, 1.0) y eso está bien. Lo que no puede pasar
// es lo contrario: una ruta del catálogo sin barra.
// Se quitan los comentarios de línea ANTES de buscar: una ruta comentada no existe en
// el objeto, y el primer intento de este check se conformaba con ella (medido: al
// comentar `/dashboard/reportes` el gate seguía en verde).
const toolbar = fs
  .readFileSync(path.join(RAIZ, "src/config/toolbar-config.ts"), "utf8")
  .replace(/^[ \t]*\/\/.*$/gm, "")
const sinBarra = []
const declaradaEnBarra = (href) =>
  new RegExp(`"${href.replace(/[.*+?^${}()|[\]\\]/g, "\\<!-- BLOQUE 4 Y 5 SE ANEXAN EN EL MISMO ARCHIVO -->")}"\\s*:`).test(toolbar)

// 1.3: la barra de Marcajes declara sus dos botones (comparten `editar` en el RBAC, con
// id propio para que la pantalla les dé manejadores distintos) y ya no ofrece crear/exportar.
const barraMarcajes =
  /"\/dashboard\/marcajes"\s*:\s*\[([\s\S]*?)\n  \]/.exec(toolbar)?.[1] ?? ""
check(
  "marcajes declara Conciliar padrón",
  "si",
  /label:\s*"Conciliar padrón"/.test(barraMarcajes) ? "si" : "no",
)
check(
  "marcajes no ofrece crear ni exportar",
  "si",
  !/accion:\s*"(crear|exportar)"/.test(barraMarcajes) ? "si" : "no",
)

// 1.2: la barra de Turnos ofrece «Nuevo turno» (sin «Editar»: la edición es por fila) y
// la de Programación ofrece «Asignar turno». La barra es por ruta; los botones con id
// `crear` los enciende cada pantalla al registrar su manejador.
const barraTurnos =
  /"\/dashboard\/turnos"\s*:\s*\[([\s\S]*?)\n  \]/.exec(toolbar)?.[1] ?? ""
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

// 1.5: la barra de Cálculo y cortes solo declara «Abrir corte»; el cierre y la
// anulación viven en la fila/modal, y «Exportar» sigue en la 1.6.
const barraCortes =
  /"\/dashboard\/cortes"\s*:\s*\[([\s\S]*?)\n  \]/.exec(toolbar)?.[1] ?? ""
check(
  "cortes declara Abrir corte",
  "si",
  /label:\s*"Abrir corte"/.test(barraCortes) ? "si" : "no",
)
check(
  "cortes no ofrece cerrar ni exportar en la barra",
  "si",
  !/accion:\s*"(cerrar|exportar)"/.test(barraCortes) ? "si" : "no",
)


// 1.7: Dispositivos reemplaza a Canales. La barra solo declara el alta; la
// página placeholder vieja ya no existe.
const barraDispositivos =
  /"\/dashboard\/dispositivos"\s*:\s*\[([\s\S]*?)\n  \]/.exec(toolbar)?.[1] ?? ""
check(
  "dispositivos declara Nuevo dispositivo",
  "si",
  /label:\s*"Nuevo dispositivo"/.test(barraDispositivos) ? "si" : "no",
)
check(
  "dispositivos no ofrece editar en la barra",
  "si",
  !/accion:\s*"editar"/.test(barraDispositivos) ? "si" : "no",
)
check(
  "la barra de canales ya no existe",
  "si",
  !/"\/dashboard\/canales"\s*:/.test(toolbar) ? "si" : "no",
)
check(
  "la página vieja /dashboard/canales ya no existe",
  "no",
  fs.existsSync(path.join(RAIZ, "src/app/dashboard/canales/page.tsx")) ? "si" : "no",
)

for (const fila of filas) {
  const archivo = path.join(RAIZ, "src/app", fila.href, "page.tsx")

  if (!fs.existsSync(archivo)) {
    check(`existe ${fila.href}`, "si", "no")
    continue
  }

  const texto = fs.readFileSync(archivo, "utf8")
  // Una ruta PROMOVIDA ya no es un placeholder: no declara nombre ni estado, porque
  // esos props existen para detectar que un placeholder se desvió del catálogo. Lo que
  // se comprueba entonces es lo contrario: que sea una pantalla real.
  const promovida = fila.estado_desarrollo === "disponible"

  if (promovida) {
    check(
      `${fila.href} es una pantalla real`,
      "si",
      texto.includes("PlaceholderModule") ? "no" : "si",
    )
  } else {
    check(`${fila.href} declara su href`, "si", texto.includes(`href="${fila.href}"`) ? "si" : "no")
    check(`${fila.href} declara su nombre`, "si", texto.includes(`nombre="${fila.nombre}"`) ? "si" : "no")
    check(
      `${fila.href} declara su estado`,
      "si",
      texto.includes(`estado="${fila.estado_desarrollo}"`) ? "si" : "no",
    )
  }
  check(
    `${fila.href} tiene espacio`,
    "si",
    conEspacio.has(fila.clave) ? "si" : "no",
  )

  const enBarra = declaradaEnBarra(fila.href)
  if (!enBarra) sinBarra.push(fila.href)
  check(`${fila.href} declara su barra`, "si", enBarra ? "si" : "no")
}

check("ninguna ruta del catálogo se quedó sin barra", "0", String(sinBarra.length))

// El home no es un placeholder y no está en el catálogo: es la excepción declarada.
const home = path.join(RAIZ, "src/app/dashboard/page.tsx")
check("existe el home /dashboard", "si", fs.existsSync(home) ? "si" : "no")
check(
  "el home NO es un placeholder",
  "si",
  fs.existsSync(home) && !fs.readFileSync(home, "utf8").includes("PlaceholderModule") ? "si" : "no",
)

// Los stores serializados no pueden llevar Set: JSON.stringify lo convierte en {}.
const tienda = path.join(RAIZ, "src/lib/stores/sidebar-store.ts")
check(
  "sidebar-store no usa Set",
  "si",
  fs.existsSync(tienda) && !fs.readFileSync(tienda, "utf8").includes("new Set(") ? "si" : "no",
)

// El tema tiene un dueño: PALETAS se declara una sola vez en todo src/.
const duenos = []
const recorrer = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) recorrer(p)
    else if (/\.(ts|tsx)$/.test(e.name)) {
      if (/export const PALETAS\b/.test(fs.readFileSync(p, "utf8"))) duenos.push(path.relative(RAIZ, p))
    }
  }
}
recorrer(path.join(RAIZ, "src"))
check("PALETAS se declara en un solo archivo", "1", duenos.length)

console.log(`\n${mal === 0 ? "SHELL: " + ok + " OK" : "SHELL: " + ok + " OK, " + mal + " FALLO"}\n`)
process.exit(mal === 0 ? 0 : 1)

