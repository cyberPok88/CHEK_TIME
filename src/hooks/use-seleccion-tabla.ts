"use client"

import { useState } from "react"
import { alternarSeleccion } from "@/lib/tabla"
import type { ModoSeleccion, SeleccionTabla } from "@/types/table"

/**
 * Estado de selección de una tabla, listo para pasarle al DataTable.
 *
 * ⚠️ La tabla NO lo usa internamente: la selección es un dato controlado. Este
 *    hook existe para que la página no escriba el useState ni las operaciones.
 *
 * ⚠️ «Todos» son las filas VISIBLES: con paginación de servidor no hay más en
 *    memoria, y prometer «las 340» sería mentir.
 */
export function useSeleccionTabla<T>({
  filas,
  obtenerId,
  modo = "multiple",
}: {
  filas: T[]
  obtenerId: (fila: T) => string
  modo?: ModoSeleccion
}) {
  const [ids, setIds] = useState<string[]>([])

  const idsVisibles = filas.map(obtenerId)
  const seleccionados = idsVisibles.filter((id) => ids.includes(id)).length
  const todos = idsVisibles.length > 0 && seleccionados === idsVisibles.length
  const algunos = seleccionados > 0 && !todos

  const alternarUno = (id: string) => {
    setIds((previos) => alternarSeleccion(previos, id, modo))
  }

  const alternarTodos = () => {
    setIds((previos) =>
      todos
        ? previos.filter((id) => !idsVisibles.includes(id))
        : [...new Set([...previos, ...idsVisibles])],
    )
  }

  const limpiar = () => setIds([])

  const seleccion: SeleccionTabla = { modo, ids, onCambiar: setIds }

  return { seleccion, ids, todos, algunos, alternarUno, alternarTodos, limpiar }
}
