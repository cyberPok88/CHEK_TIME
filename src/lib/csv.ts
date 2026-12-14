import Papa from "papaparse"

/**
 * CSV canonico del proyecto.
 *
 * El BOM inicial es lo que permite que Excel en Windows lea los acentos. Sin
 * el, 'Categoria' con acento se muestra como 'CategorÃ­a'.
 */
export interface ResultadoCsv<T> {
  filas: T[]
  errores: string[]
}

/**
 * Parsea CSV a objetos.
 *
 * Los valores NO se convierten a numero: dynamicTyping destruye identificadores
 * con ceros a la izquierda ("0012" -> 12). La conversion la hace quien conoce
 * la columna.
 */
export function parsearCsv<T = Record<string, string>>(texto: string): ResultadoCsv<T> {
  const resultado = Papa.parse<T>(texto.replace(/^\uFEFF/, ""), {
    header: true,
    skipEmptyLines: "greedy",
    dynamicTyping: false,
    transformHeader: (encabezado) => encabezado.trim(),
  })

  return {
    filas: resultado.data,
    errores: resultado.errors.map((e) => e.message + " (fila " + e.row + ")"),
  }
}

export interface OpcionesCsv {
  /** Antepone BOM para que Excel en Windows lea UTF-8. Por defecto: si. */
  conBom?: boolean
  /** Separador. Por defecto la coma; Excel en es-MX usa punto y coma. */
  delimitador?: string
}

/** Serializa objetos a CSV. Las columnas son las claves del primer objeto. */
export function serializarCsv(
  filas: Array<Record<string, unknown>>,
  opciones: OpcionesCsv = {},
): string {
  const { conBom = true, delimitador = "," } = opciones

  if (filas.length === 0) return conBom ? "\uFEFF" : ""

  const columnas = Object.keys(filas[0])
  const csv = Papa.unparse(
    { fields: columnas, data: filas.map((f) => columnas.map((c) => f[c] ?? "")) },
    { delimiter: delimitador, quotes: true, newline: "\r\n" },
  )

  return conBom ? "\uFEFF" + csv : csv
}

/**
 * Dispara la descarga en el navegador.
 *
 * Solo navegador: usa Blob y URL.createObjectURL, que no existen en el
 * servidor. Se aísla aqui para que el resto del modulo sea isomorfo.
 */
export function descargarCsv(nombreArchivo: string, contenido: string): void {
  if (typeof window === "undefined") {
    throw new Error("descargarCsv solo puede ejecutarse en el navegador.")
  }

  const blob = new Blob([contenido], { type: "text/csv;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const enlace = document.createElement("a")
  enlace.href = url
  enlace.download = nombreArchivo.endsWith(".csv") ? nombreArchivo : nombreArchivo + ".csv"
  enlace.click()
  URL.revokeObjectURL(url)
}