// ═══════════════════════════════════════════════════════════════════════════
// FIDELIDAD — cada $content de GUIAS/ contra el archivo real
// ---------------------------------------------------------------------------
// La app es regenerable desde las guias. Si un archivo se edito a mano y la
// guia dice otra cosa, la reconstruccion produce algo distinto al proyecto
// que hoy funciona. Este verificador lo detecta.
// ═══════════════════════════════════════════════════════════════════════════
import fs from 'node:fs'
import path from 'node:path'

// La raiz se BUSCA, no se calcula con '..': un arnes copiado un nivel arriba
// resolveria a otra carpeta y seguiria dando verde midiendo otro arbol.
const RAIZ = (() => {
    const candidatas = []
    let d = import.meta.dirname
    for (let i = 0; i < 8; i++) {
        if (fs.existsSync(path.join(d, 'GUIAS')) && fs.existsSync(path.join(d, 'package.json'))) candidatas.push(d)
        const p = path.dirname(d)
        if (p === d) break
        d = p
    }
    if (!candidatas.length) throw new Error('No encontre la raiz del proyecto (GUIAS/ + package.json)')
    return candidatas[candidatas.length - 1]
})()

// GUIAS/SOLO_BASE es material de referencia de OTRO proyecto: sus $content
// apuntan a archivos que aqui no existen. Medirlos inunda el reporte con
// centenares de SIN_ARCHIVO y esconde las divergencias reales.
const IGNORAR = [path.join(RAIZ, 'GUIAS', 'SOLO_BASE')]

// Archivos de SECRETOS: la guia los crea con los valores vacios y el operador
// los llena con las llaves del proyecto. Por definicion no pueden reproducir su
// plantilla, asi que medirlos deja un DIFERENTE permanente que no señala ningun
// defecto — y un rojo permanente entrena a ignorar el reporte entero (el mismo
// defecto que se corrigio en la Guia 0.2 con las declaraciones SUPERADO).
const SECRETOS = ['.env.local', '.env', '.env.production.local', '.env.development.local']

const normalizar = (t) => t.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').split('\n').map((l) => l.trimEnd()).join('\n').trim()

function archivosMd(dir) {
    const out = []
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name)
        if (IGNORAR.some((x) => p.startsWith(x))) continue
        if (e.isDirectory()) out.push(...archivosMd(p))
        else if (e.name.endsWith('.md')) out.push(p)
    }
    return out
}

// Anclado al inicio de linea. La prosa de las guias menciona `$content = @'…'@`
// en linea; sin el ancla, el parser toma ese texto como una asignacion real y
// se traga la prosa siguiente dentro del contenido extraido.
const RE_ASIGNACION = /^[ \t]*\$(\w+)\s*=\s*@'[\s\S]*?\n'@/gm

const hallazgos = []
const destinos = new Map()
let revisar = 0

for (const md of archivosMd(path.join(RAIZ, 'GUIAS'))) {
    const texto = fs.readFileSync(md, 'utf8')

    for (const m of texto.matchAll(RE_ASIGNACION)) {
        const variable = m[1]
        const contenido = /@'\n?([\s\S]*?)\n'@/.exec(m[0])?.[1] ?? ''
        const escapada = variable.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

        // El destino se busca DESPUES de la asignacion. Buscarlo en todo el
        // archivo hacia que cada bloque posterior apuntara al primer archivo
        // escrito en la guia, y el reporte entero quedaba mal emparejado.
        const resto = texto.slice(m.index)
        const destino = new RegExp(
            `(?:Set-Content\\s+-Path\\s+"([^"]+)"\\s+-Value\\s+\\$${escapada})|(?:WriteAllText\\("\\$PWD\\\\?([^"]+)"\\s*,\\s*\\$${escapada})`,
        ).exec(resto)

        if (!destino) { revisar++; continue }

        const rutaRel = (destino[1] ?? destino[2] ?? '').replace(/\\/g, '/')

        // Un destino se compara UNA sola vez, contra su ULTIMA grabacion.
        //
        // Las guias son historia: cuando una guia posterior EXTIENDE un archivo
        // creado por una anterior (Guia 0.2 Bloque 12 sobre el page.tsx de la
        // Guia 0.1), la declaracion vieja deja de reproducir el archivo — y no
        // debe. Comparando las dos, el arnes marcaba DIFERENTE para siempre: un
        // rojo permanente que no señala ningun defecto y que entrena a ignorar
        // el reporte. Las declaraciones anteriores se informan como SUPERADO.
        const previo = destinos.get(rutaRel)
        destinos.set(rutaRel, { contenido, previas: previo ? previo.previas + 1 : 0 })
    }
}

let ok = 0, dif = 0, sin = 0, secretos = 0

for (const [rutaRel, { contenido, previas }] of destinos) {
    // Un archivo de secretos se cuenta aparte y no se compara: ver SECRETOS.
    if (SECRETOS.includes(path.basename(rutaRel))) { secretos++; continue }

    const archivo = path.join(RAIZ, rutaRel)

    if (!fs.existsSync(archivo)) { sin++; hallazgos.push(`SIN_ARCHIVO  ${rutaRel}`); continue }

    const real = normalizar(fs.readFileSync(archivo, 'utf8'))
    if (real === normalizar(contenido)) { ok++ }
    else { dif++; hallazgos.push(`DIFERENTE    ${rutaRel}`) }

    if (previas > 0) hallazgos.push(`SUPERADO     ${rutaRel} (${previas + 1} declaraciones; manda la ultima)`)
}

console.log(`\n=== FIDELIDAD — raiz medida: ${RAIZ} ===`)
console.log(`  identicos .......... ${ok}`)
console.log(`  DIFERENTES ......... ${dif}`)
console.log(`  sin archivo ........ ${sin}`)
console.log(`  secretos (no medidos) ${secretos}`)
console.log(`  sin destino claro .. ${revisar}`)
if (hallazgos.length) { console.log(''); for (const h of hallazgos) console.log('  ' + h) }
console.log('')
process.exit(dif > 0 ? 1 : 0)
