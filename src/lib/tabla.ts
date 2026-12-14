import type { ModoSeleccion, OrdenTabla } from "@/types/table"

/**
 * LA ARITMÉTICA DE LA TABLA — sin React, sin base, sin estado.
 *
 * Es la parte del kit que se puede probar: `tests/tabla.test.ts` la cubre.
 * El defecto clásico aquí es el desfase de uno entre `pagina` (1-based, lo que
 * se lee) y `desde` (0-based, lo que pide `.range()` a PostgREST).
 */

/** Cuántas páginas hay. Siempre al menos 1: una tabla vacía tiene página 1. */
export function totalDePaginas(total: number, porPagina: number): number {
  if (porPagina <= 0) return 1
  return Math.max(1, Math.ceil(Math.max(total, 0) / porPagina))
}

/**
 * Qué pedirle a la base y qué página mostrar.
 *
 * `desde`/`hasta` son INCLUSIVOS y 0-based, que es justo lo que espera
 * `.range(desde, hasta)` de PostgREST — así el CRUD no vuelve a restar uno.
 */
export function rangoDePagina(
  pagina: number,
  porPagina: number,
  total: number,
): { pagina: number; desde: number; hasta: number } {
  const paginas = totalDePaginas(total, porPagina)
  const actual = Math.min(Math.max(1, Math.trunc(pagina) || 1), paginas)
  const desde = (actual - 1) * porPagina
  const hasta = Math.min(desde + porPagina - 1, Math.max(total - 1, desde))
  return { pagina: actual, desde, hasta }
}

/**
 * El ciclo del encabezado: asc -> desc -> ninguno.
 *
 * El tercer estado existe para poder volver al orden natural de la consulta
 * (`ORDER BY created_at DESC`). Sin él, el usuario queda atrapado en un orden
 * que no pidió y que además suele ser peor que el original.
 */
export function siguienteOrden(actual: OrdenTabla, columna: string): OrdenTabla {
  if (actual.columna !== columna) return { columna, direccion: "asc" }
  if (actual.direccion === "asc") return { columna, direccion: "desc" }
  return { columna: null, direccion: "asc" }
}

/**
 * Un clic en una fila. En modo simple, la seleccionada es la única; volver a
 * tocarla la deselecciona.
 */
export function alternarSeleccion(
  ids: readonly string[],
  id: string,
  modo: ModoSeleccion,
): string[] {
  const yaEsta = ids.includes(id)

  if (modo === "simple") return yaEsta ? [] : [id]

  return yaEsta ? ids.filter((existente) => existente !== id) : [...ids, id]
}

/**
 * Las páginas que se pintan: una ventana centrada en la actual, para que con
 * 200 páginas no salgan 200 botones. Nunca incluye 0 ni negativos.
 */
export function paginasVisibles(pagina: number, totalPaginas: number, maximo = 7): number[] {
  const total = Math.max(1, totalPaginas)
  const actual = Math.min(Math.max(1, pagina), total)
  const ancho = Math.min(Math.max(1, maximo), total)
  const mitad = Math.floor(ancho / 2)
  let inicio = actual - mitad

  if (inicio < 1) inicio = 1
  if (inicio + ancho - 1 > total) inicio = total - ancho + 1

  return Array.from({ length: ancho }, (_, indice) => inicio + indice)
}
