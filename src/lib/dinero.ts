import Decimal from "decimal.js"

/**
 * Aritmetica exacta de dinero.
 *
 * Precision 20 y redondeo HALF_UP declarados aqui, en un solo lugar. Un
 * importe calculado con punto flotante produce diferencias de un centavo que
 * nadie puede explicar despues.
 */
Decimal.set({ precision: 20, rounding: Decimal.ROUND_HALF_UP })

export { Decimal }

export const CERO = new Decimal(0)

/** Convierte un valor de entrada a Decimal sin pasar por float. */
export function aDecimal(valor: string | number | Decimal): Decimal {
  return valor instanceof Decimal ? valor : new Decimal(valor)
}

/** 12345 centavos -> 123.45 */
export function centavosADecimal(centavos: number): Decimal {
  return new Decimal(centavos).dividedBy(100)
}

/** 123.45 -> 12345 centavos (redondeado a entero) */
export function decimalACentavos(valor: string | number | Decimal): number {
  return aDecimal(valor).times(100).toDecimalPlaces(0).toNumber()
}

export function sumar(...valores: Array<string | number | Decimal>): Decimal {
  return valores.reduce<Decimal>((acc, v) => acc.plus(aDecimal(v)), new Decimal(0))
}

export function multiplicar(a: string | number | Decimal, b: string | number | Decimal): Decimal {
  return aDecimal(a).times(aDecimal(b))
}

/** Redondeo a dos decimales con la politica declarada arriba. */
export function redondear2(valor: string | number | Decimal): Decimal {
  return aDecimal(valor).toDecimalPlaces(2)
}

/** 0.1 + 0.2 === 0.30000000000000004 en float; aqui es exactamente 0.3 */
export function esIgual(a: string | number | Decimal, b: string | number | Decimal): boolean {
  return aDecimal(a).equals(aDecimal(b))
}