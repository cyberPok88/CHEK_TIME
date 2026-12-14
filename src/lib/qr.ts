import QRCode from "qrcode"

/**
 * Generacion de codigos QR.
 *
 * Solo genera: la lectura la hace el dispositivo (camara del kiosco o del
 * navegador). Empaquetar un lector aqui duplicaria el trabajo.
 */
export interface OpcionesQr {
  /** Pixeles por lado. 256 basta para una credencial y para un pie de folio. */
  tamano?: number
  /** Nivel de correccion de error: L, M, Q, H. */
  nivel?: "L" | "M" | "Q" | "H"
}

export async function generarQrDataUrl(
  texto: string,
  opciones: OpcionesQr = {},
): Promise<string> {
  const { tamano = 256, nivel = "M" } = opciones

  if (!texto.trim()) {
    throw new Error("El contenido del QR no puede estar vacio.")
  }

  // Nivel M por defecto: H tolera mas dano pero mete ~30% mas modulos, y en una
  // credencial de 3 cm el codigo queda ilegible para la camara del kiosco.
  return QRCode.toDataURL(texto, {
    width: tamano,
    errorCorrectionLevel: nivel,
    margin: 1,
  })
}