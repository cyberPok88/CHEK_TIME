/**
 * Formato de presentacion. Locale es-MX, zona horaria configurable.
 *
 * Ninguna funcion de este modulo decide la zona: la recibe. CONTEXTO §4 exige
 * zona por centro de trabajo, y una zona fija aqui produciria turnos corridos
 * en cuanto entre un cliente de otra region.
 */

export const ZONA_POR_DEFECTO = "America/Mexico_City"
export const LOCALE = "es-MX"

/** 1234567 centavos -> "$12,345.67" */
export function formatearMoneda(
  centavos: number,
  moneda: string = "MXN",
  locale: string = LOCALE,
): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: moneda,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(centavos / 100)
}

function aFecha(valor: Date | string | number): Date {
  return valor instanceof Date ? valor : new Date(valor)
}

/** "2027-01-04T15:00:00Z" -> "04/01/2027" (en la zona indicada) */
export function formatearFecha(
  valor: Date | string | number,
  zona: string = ZONA_POR_DEFECTO,
  locale: string = LOCALE,
): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone: zona,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(aFecha(valor))
}

/** -> "04/01/2027 09:00" */
export function formatearFechaHora(
  valor: Date | string | number,
  zona: string = ZONA_POR_DEFECTO,
  locale: string = LOCALE,
): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone: zona,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(aFecha(valor))
}

/** Minutos enteros -> "7h 20m". Recibe MINUTOS, nunca horas decimales (D7). */
export function formatearDuracion(minutos: number): string {
  const signo = minutos < 0 ? "-" : ""
  const abs = Math.abs(Math.round(minutos))
  const horas = Math.floor(abs / 60)
  const resto = abs % 60
  if (horas === 0) return signo + resto + "m"
  if (resto === 0) return signo + horas + "h"
  return signo + horas + "h " + resto + "m"
}

/** 0.8734 -> "87.3%" */
export function formatearPorcentaje(valor: number, decimales: number = 1): string {
  return new Intl.NumberFormat(LOCALE, {
    style: "percent",
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  }).format(valor)
}

/**
 * Folio con relleno a seis digitos: "FOLIO-2027-000142".
 *
 * El relleno no es cosmetico: los folios se dictan por telefono y se comparan
 * a ojo. Con ancho fijo, el orden alfabetico coincide con el numerico.
 */
export function formatearFolio(prefijo: string, numero: number, anio: number): string {
  return prefijo.toUpperCase() + "-" + anio + "-" + String(numero).padStart(6, "0")
}