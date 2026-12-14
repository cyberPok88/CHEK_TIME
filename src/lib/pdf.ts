/**
 * Generacion de PDF vectorial.
 *
 * pdf-lib se importa DENTRO de la funcion: su peso solo se paga cuando alguien
 * genera un documento, no cuando una pagina menciona el modulo.
 */
export interface OpcionesPdf {
  titulo: string
  subtitulo?: string
  lineas: string[]
  /** Folio y huella. Se imprimen al pie, en monoespaciada. */
  folio?: string
  huella?: string
  /** Nombre de la empresa o del centro, para el membrete. */
  emisor?: string
}

const A4_ANCHO = 595.28
const A4_ALTO = 841.89
const MARGEN = 50

/** Corta el texto al ancho disponible usando la metrica real de la fuente. */
function partirLinea(
  texto: string,
  ancho: number,
  medir: (t: string) => number,
): string[] {
  if (medir(texto) <= ancho) return [texto]

  const palabras = texto.split(" ")
  const renglones: string[] = []
  let actual = ""

  for (const palabra of palabras) {
    const candidato = actual.length === 0 ? palabra : actual + " " + palabra
    if (medir(candidato) <= ancho) {
      actual = candidato
    } else {
      if (actual.length > 0) renglones.push(actual)
      actual = palabra
    }
  }
  if (actual.length > 0) renglones.push(actual)

  return renglones
}

export async function generarPdf(opciones: OpcionesPdf): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib")

  const documento = await PDFDocument.create()
  const pagina = documento.addPage([A4_ANCHO, A4_ALTO])

  const negrita = await documento.embedFont(StandardFonts.HelveticaBold)
  const normal = await documento.embedFont(StandardFonts.Helvetica)
  const mono = await documento.embedFont(StandardFonts.Courier)

  const anchoUtil = A4_ANCHO - MARGEN * 2
  let y = A4_ALTO - MARGEN

  if (opciones.emisor) {
    pagina.drawText(opciones.emisor, {
      x: MARGEN,
      y,
      size: 9,
      font: normal,
      color: rgb(0.35, 0.4, 0.45),
    })
    y -= 30
  }

  pagina.drawText(opciones.titulo, { x: MARGEN, y, size: 18, font: negrita })
  y -= 24

  if (opciones.subtitulo) {
    pagina.drawText(opciones.subtitulo, {
      x: MARGEN,
      y,
      size: 10,
      font: normal,
      color: rgb(0.35, 0.4, 0.45),
    })
    y -= 28
  } else {
    y -= 8
  }

  for (const linea of opciones.lineas) {
    for (const renglon of partirLinea(linea, anchoUtil, (t) => normal.widthOfTextAtSize(t, 10))) {
      if (y < MARGEN + 40) break
      pagina.drawText(renglon, { x: MARGEN, y, size: 10, font: normal })
      y -= 15
    }
    if (y < MARGEN + 40) break
  }

  // Pie: folio y huella en una sola linea monoespaciada, para dictarla.
  const pie = [opciones.folio, opciones.huella].filter(Boolean).join("  ")
  if (pie.length > 0) {
    pagina.drawText(pie, {
      x: MARGEN,
      y: MARGEN - 10,
      size: 7,
      font: mono,
      color: rgb(0.4, 0.45, 0.5),
    })
  }

  return documento.save()
}

/** Uint8Array -> data URL, para descargar sin backend. */
export function pdfADataUrl(bytes: Uint8Array): string {
  let binario = ""
  for (const byte of bytes) binario += String.fromCharCode(byte)
  return "data:application/pdf;base64," + btoa(binario)
}