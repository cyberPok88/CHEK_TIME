// VERIFICACIÓN DEL KIT — los invariantes que nadie mira.
//
//   node scripts/verificar-kit.mjs
//
// Sin consumidores no se puede probar el render. Esto mide lo otro: que el kit
// siga siendo genérico, que no tenga colores literales y que el barrel esté
// completo.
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

const KIT = path.join(RAIZ, "src/components/data-table")
const TIPOS = path.join(RAIZ, "src/types/table.ts")
const BARREL = path.join(KIT, "index.ts")

let ok = 0
let mal = 0
const check = (nombre, esperado, obtenido) => {
  const bien = String(esperado) === String(obtenido)
  console.log(`  ${bien ? "OK   " : "FALLO"} ${nombre.padEnd(52)} ${obtenido}`)
  if (bien) ok++
  else mal++
}

const archivos = (() => {
  const salida = []
  const recorrer = (dir) => {
    for (const entrada of fs.readdirSync(dir, { withFileTypes: true })) {
      const completo = path.join(dir, entrada.name)
      if (entrada.isDirectory()) recorrer(completo)
      else if (/\.(ts|tsx)$/.test(entrada.name) && entrada.name !== "index.ts") salida.push(completo)
    }
  }
  recorrer(KIT)
  return salida
})()

console.log("\n=== VERIFICACIÓN DEL KIT ===\n")

check("archivos del kit (sin barrel)", 16, archivos.length)

/**
 * Mide CÓDIGO, no prosa.
 *
 * Sin esto, un comentario que explica `marcajes.id` en un tipo genérico hace
 * fallar la verificación y el fallo sería FALSO — el mismo error de arnés que ya
 * costó dos corridas en este proyecto (un `grep` sobre prosa reportando lo que
 * un comentario decía que NO existía).
 */
const sinComentarios = (texto) =>
  texto.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^[ \t]*\/\/.*$/gm, "")

// 1. Genérico: el kit no conoce el dominio.
const dominios = /empleados|marcajes|incidencias|correcciones|acuerdos|exportaciones|id_empresa|corte_id/i
const conDominio = archivos.filter((f) =>
  dominios.test(sinComentarios(fs.readFileSync(f, "utf8"))),
)
check("archivos del kit que mencionan un dominio", 0, conDominio.length)
if (conDominio.length) console.log("    " + conDominio.map((f) => path.basename(f)).join(", "))

// 2. Sin colores literales. Se incluye hsl() y oklch() en código: los tokens del
//    proyecto son componentes descompuestos y usarlos como función de color
//    (p. ej. hsl(var(--primary))) pinta un color ajeno — el acento blanco que
//    tuvo la tira de pestañas el 14 Dic 2026.
const literales = archivos.filter((f) =>
  /#[0-9a-fA-F]{3,6}\b|\brgb\(|\bhsl\(|\boklch\(/.test(sinComentarios(fs.readFileSync(f, "utf8"))),
)
check("archivos con colores literales", 0, literales.length)
if (literales.length) console.log("    " + literales.map((f) => path.basename(f)).join(", "))

// 3. Sin router, stores, Supabase ni localStorage.
const acoplados = archivos.filter((f) =>
  /useRouter|next\/navigation|@\/lib\/stores|supabase|localStorage/.test(
    sinComentarios(fs.readFileSync(f, "utf8")),
  ),
)
check("archivos acoplados a router, store o BD", 0, acoplados.length)
if (acoplados.length) console.log("    " + acoplados.map((f) => path.basename(f)).join(", "))

// 4. El barrel está completo: cada archivo del kit se exporta, y cada export existe.
const barrel = fs.readFileSync(BARREL, "utf8")
const exportados = new Set()
for (const m of barrel.matchAll(/export\s+(?:type\s+)?\{([^}]+)\}\s+from\s+"(\.\/[^"]+)"/g)) {
  const destino = path.join(KIT, m[2])
  const archivo = fs.existsSync(`${destino}.tsx`) ? `${destino}.tsx` : `${destino}.ts`

  if (!fs.existsSync(archivo)) {
    console.log(`  FALLO el barrel apunta a un archivo inexistente      ${m[2]}`)
    mal++
    continue
  }

  const contenido = fs.readFileSync(archivo, "utf8")
  for (const bruto of m[1].split(",")) {
    const nombre = bruto.replace(/\btype\b/, "").trim()
    if (!nombre) continue
    exportados.add(path.basename(archivo))

    const declarado = new RegExp(
      `export\\s+(?:async\\s+)?(?:function|const|type)\\s+${nombre}\\b`,
    ).test(contenido)

    if (!declarado) {
      console.log(`  FALLO el barrel exporta algo que no existe           ${nombre} en ${m[2]}`)
      mal++
    }
  }
}

const sinExportar = archivos
  .filter((f) => path.basename(f) !== "estilos-tabla.ts")
  .filter((f) => !exportados.has(path.basename(f)))
check("archivos del kit que no salen en el barrel", 0, sinExportar.length)
if (sinExportar.length) console.log("    " + sinExportar.map((f) => path.basename(f)).join(", "))

// 5. El contrato sigue sin dominios.
const tipos = sinComentarios(fs.readFileSync(TIPOS, "utf8"))
check("el contrato menciona un dominio", 0, dominios.test(tipos) ? 1 : 0)

// 6. ⭐ LA PIEZA PROMOVIDA (Guía 1.0 → kit): la navegación agrupada.
//    Se promovió por decisión del dueño (13 Dic 2026) para que el hub de catálogos la
//    IMPORTE en lugar de reescribirla. Se le exigen los mismos invariantes que a la
//    familia: genérica, sin colores literales y sin acoplarse a router ni a stores.
const PROMOVIDA = path.join(RAIZ, "src/components/ui/nav-agrupado.tsx")
if (!fs.existsSync(PROMOVIDA)) {
  console.log("  FALLO falta la pieza promovida                       ui/nav-agrupado.tsx")
  mal++
} else {
  const promovida = sinComentarios(fs.readFileSync(PROMOVIDA, "utf8"))
  check("la pieza promovida existe", "si", "si")
  check("la pieza promovida no menciona un dominio", 0, dominios.test(promovida) ? 1 : 0)
  check(
    "la pieza promovida sin colores literales",
    0,
    /#[0-9a-fA-F]{3,6}\b|\brgb\(|\bhsl\(|\boklch\(/.test(promovida) ? 1 : 0,
  )
  check(
    "la pieza promovida sin router ni stores",
    0,
    /useRouter|next\/navigation|@\/lib\/stores|supabase|localStorage/.test(promovida) ? 1 : 0,
  )
  // El grupo es CONTROLADO: el estado plegado vive en quien la usa, no aquí.
  check("la pieza promovida no guarda el estado del grupo", 0, /useState|useSidebar/.test(promovida) ? 1 : 0)

}

// 7. ⭐ LA SEGUNDA PIEZA PROMOVIDA (Guía 1.1 → kit): la tira de pestañas.
//    Nació en el módulo de seguridad (0.10) y la ficha del padrón es su SEGUNDO consumidor
//    real; se movió aquí para que los dos la importen en vez de copiarla. Se le exigen los
//    mismos invariantes que a la primera, más la semántica de pestañas: sin ella es una
//    tira de botones que se ve como pestañas pero no se anuncia como tal.
const PESTANAS = path.join(RAIZ, "src/components/ui/tira-pestanas.tsx")
if (!fs.existsSync(PESTANAS)) {
  console.log("  FALLO falta la pieza promovida                       ui/tira-pestanas.tsx")
  mal++
} else {
  const pestanas = sinComentarios(fs.readFileSync(PESTANAS, "utf8"))
  check("la tira de pestañas existe", "si", "si")
  check("la tira no menciona un dominio", 0, dominios.test(pestanas) ? 1 : 0)
  check(
    "la tira sin colores literales",
    0,
    /#[0-9a-fA-F]{3,6}\b|\brgb\(|\bhsl\(|\boklch\(/.test(pestanas) ? 1 : 0,
  )
  check(
    "la tira sin router ni stores",
    0,
    /useRouter|next\/navigation|@\/lib\/stores|supabase|localStorage/.test(pestanas) ? 1 : 0,
  )
  // CONTROLADA: la pestaña activa la decide quien la usa.
  check("la tira no guarda la pestaña activa", 0, /useState/.test(pestanas) ? 1 : 0)
  check(
    "la tira declara la semántica de pestañas",
    "si",
    /role="tablist"/.test(pestanas) && /aria-selected/.test(pestanas) && /role="tab"/.test(pestanas)
      ? "si"
      : "no",
  )
  // El conteo es información visual: el lector anuncia la sección, no «Roles 5».
  check("la tira esconde el conteo al lector", "si", /aria-hidden/.test(pestanas) ? "si" : "no")
}

console.log(`\n${mal === 0 ? "KIT: " + ok + " OK" : "KIT: " + ok + " OK, " + mal + " FALLO"}\n`)
process.exit(mal === 0 ? 0 : 1)
