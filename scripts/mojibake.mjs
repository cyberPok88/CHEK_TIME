// ═══════════════════════════════════════════════════════════════════════════
// MOJIBACKE — extintor de encoding
// ---------------------------------------------------------------------------
// Sintoma: 'Categoria' con acento se guarda como 'CategorÃ­a'.
// Causa: leer un archivo UTF-8 sin BOM como CP1252 y volver a escribirlo.
// Uso:  node scripts/mojibake.mjs          -> solo reporta
//       node scripts/mojibake.mjs --fix    -> repara
// ═══════════════════════════════════════════════════════════════════════════
import fs from 'node:fs'
import path from 'node:path'

const RAIZ = (() => {
    const candidatas = []
    let d = import.meta.dirname
    for (let i = 0; i < 8; i++) {
        if (fs.existsSync(path.join(d, 'GUIAS')) && fs.existsSync(path.join(d, 'package.json'))) candidatas.push(d)
        const p = path.dirname(d)
        if (p === d) break
        d = p
    }
    if (!candidatas.length) throw new Error('No encontre la raiz del proyecto')
    return candidatas[candidatas.length - 1]
})()

const ARREGLAR = process.argv.includes('--fix')
const PATRON = /Ã[\u0080-\u00BF]|â€[\u009C-\u00BF]|Â[\u00A0-\u00BF]/

function archivos(dir) {
    const out = []
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        if (e.name === 'node_modules' || e.name === '.next' || e.name === '_proto') continue
        const p = path.join(dir, e.name)
        if (e.isDirectory()) out.push(...archivos(p))
        else if (e.name.endsWith('.md')) out.push(p)
    }
    return out
}

let revisados = 0, roto = 0, reparado = 0

for (const f of archivos(RAIZ)) {
    revisados++
    const texto = fs.readFileSync(f, 'utf8')
    if (!PATRON.test(texto)) continue
    roto++
    const rel = path.relative(RAIZ, f)
    if (ARREGLAR) {
        // El texto ya esta decodificado como UTF-8: si aparecen las secuencias
        // tipicas de doble codificacion, se re-interpreta latin1 -> utf8.
        fs.writeFileSync(f, Buffer.from(texto, 'latin1').toString('utf8'), 'utf8')
        reparado++
        console.log(`  REPARADO   ${rel}`)
    } else {
        console.log(`  MOJIBAKE   ${rel}`)
    }
}

console.log(`\n=== MOJIBAKE — raiz medida: ${RAIZ} ===`)
console.log(`  archivos .md revisados ... ${revisados}`)
console.log(`  con mojibake ............. ${roto}`)
if (ARREGLAR) console.log(`  reparados ................ ${reparado}`)
if (roto > 0 && !ARREGLAR) console.log('\n  Ejecuta "npm run mojibake -- --fix" para repararlos.')
console.log('')