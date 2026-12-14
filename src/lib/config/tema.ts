// ============================================================================
// TEMA — LA ÚNICA FUENTE DE LOS DOS EJES
// ----------------------------------------------------------------------------
// Los dos ejes son ORTOGONALES y viven en lugares distintos a propósito:
//
//   data-paleta = "indigo" | (ausente = Petroleo)   <- QUE dirección visual
//   clase .dark = presente / ausente                <- COMO se lee
//
// El eje PALETA se escribe con un atributo propio. El eje MODO lo maneja
// next-themes con attribute="class", porque de esa clase dependen las
// utilidades dark: de Tailwind y los colores de los toasts.
// ⚠️ NO existe un data-modo: sería la misma verdad escrita dos veces.
// ============================================================================

/** Paleta activa. `petroleo` se aplica QUITANDO el atributo (es el :root). */
export type TemaValue = 'petroleo' | 'indigo'

/**
 * Modo de lectura, en los dos idiomas que hacen falta.
 *
 * `id` es el RÓTULO de la interfaz; `tema` es el VALOR que entiende
 * next-themes. Son distintos a propósito y el mapeo vive aquí para que
 * nadie lo reescriba a mano.
 */
export interface ModoOption {
  id: 'claro' | 'oscuro'
  tema: 'light' | 'dark'
  label: string
}

/**
 * Los dos modos, con su traducción a next-themes.
 *
 * 🔴 Este mapeo existe por un defecto medido: llamar setTheme('oscuro')
 *    guarda un valor que la librería no reconoce y NUNCA escribe la clase
 *    .dark. El botón se resalta y no pasa nada más.
 */
export const MODOS: ModoOption[] = [
  { id: 'claro', tema: 'light', label: 'Claro' },
  { id: 'oscuro', tema: 'dark', label: 'Oscuro' },
]

/** Modo de arranque cuando el usuario nunca eligió. Coincide con defaultTheme. */
export const MODO_DEFAULT = 'system' as const

/**
 * Traduce un `theme` de next-themes al rótulo de la interfaz.
 *
 * `theme` puede ser 'system', que no es un modo visible. Por eso el consumidor
 * debe preferir `resolvedTheme`: 'system' ES claro u oscuro según el sistema,
 * y el botón tiene que mostrar cuál quedó.
 */
export function modoDesdeTema(theme: string | undefined): 'claro' | 'oscuro' | undefined {
  return MODOS.find((m) => m.tema === theme)?.id
}

export interface PaletaOption {
  id: TemaValue
  label: string
  /** Valor de `data-paleta`. `null` = Petróleo: se quita el atributo. */
  dataPaleta: string | null
  /**
   * Color del punto de previsualización.
   *
   * ⚠️ EXCEPCIÓN DOCUMENTADA a la regla de no usar colores fijos: el punto debe
   * identificar SU paleta aunque esté inactiva, o sea aunque los tokens activos
   * sean los de otra. Un token haría que los dos puntos se vieran del color de
   * la paleta activa. Aquí el color es el dato, no la piel.
   */
  dotColor: string
}

/** Las 2 paletas, en el orden en que se muestran. */
export const PALETAS: PaletaOption[] = [
  { id: 'petroleo', label: 'Petróleo', dataPaleta: null,       dotColor: '#186D69' },
  { id: 'indigo',   label: 'Índigo',   dataPaleta: 'indigo',   dotColor: '#4B39C0' },
]

/** Paleta de arranque cuando no hay nada guardado. */
export const PALETA_DEFAULT: TemaValue = 'petroleo'

/**
 * Clave de almacenamiento del eje PALETA.
 *
 * ⚠️ Es DISTINTA de la clave que usa next-themes para el modo. Si compartieran
 *    clave, cambiar la paleta cambiaría el modo.
 */
export const CLAVE_PALETA = 'chektime-paleta'

/** Resuelve una opción por id. */
export function paletaPorId(id: string | null | undefined): PaletaOption | undefined {
  return PALETAS.find((p) => p.id === id)
}