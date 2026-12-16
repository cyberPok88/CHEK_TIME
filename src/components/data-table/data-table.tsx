"use client"

import { useMemo } from "react"
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type CellContext,
  type HeaderContext,
} from "@tanstack/react-table"
import { ChevronDown, ChevronUp, ChevronsUpDown } from "lucide-react"
import { Pagination } from "@/components/data-table/pagination"
import { TableSkeleton } from "@/components/data-table/table-skeleton"
import { TABLA } from "@/components/data-table/estilos-tabla"
import { siguienteOrden, totalDePaginas } from "@/lib/tabla"
import { cn } from "@/lib/utils"
import { ORDEN_INICIAL, type DataTableProps } from "@/types/table"

/**
 * LA TABLA DEL PRODUCTO — 12 listas, un componente.
 *
 * ⚠️ Controlada: no guarda página, orden ni selección. Por eso la paginación
 *    puede ser del servidor y por eso se puede probar con datos inventados.
 *
 * ⚠️ TanStack se usa por su MODELO DE COLUMNAS, no por su paginación ni su
 *    orden: esos son del servidor. Si se activaran sus modelos, ordenaría y
 *    cortaría en memoria sobre las 25 filas que tiene y diría «34 de 340» sin
 *    serlo.
 *
 * Los tres defectos clásicos de esta pieza:
 *   1. Ordenar sin `onOrden` -> el encabezado se ve clicable y no pasa nada.
 *   2. Cambiar de página sin `cargando` -> se ven las filas anteriores.
 *   3. Tocar una acción de la fila -> también dispara el clic de la fila.
 */
export function DataTable<T>({
  columnas,
  filas,
  obtenerId,
  cargando = false,
  orden,
  onOrden,
  paginacion,
  seleccion,
  columnasVisibles,
  vacio,
  onFilaClic,
  className,
}: DataTableProps<T>) {
  const columnasEfectivas = useMemo(
    () =>
      columnasVisibles
        ? columnas.filter((columna) => !columna.id || columnasVisibles.includes(columna.id))
        : columnas,
    [columnas, columnasVisibles],
  )

  const tabla = useReactTable({
    data: filas,
    columns: columnasEfectivas,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (fila) => obtenerId(fila),
    manualSorting: true,
  })

  const idsVisibles = filas.map(obtenerId)
  const todosSeleccionados =
    idsVisibles.length > 0 && idsVisibles.every((id) => seleccion?.ids.includes(id))
  const numeroColumnas = columnasEfectivas.length + (seleccion ? 1 : 0)

  const alternarTodos = () => {
    if (!seleccion) return
    seleccion.onCambiar(
      todosSeleccionados
        ? seleccion.ids.filter((id) => !idsVisibles.includes(id))
        : [...new Set([...seleccion.ids, ...idsVisibles])],
    )
  }

  return (
    <div className={cn(TABLA.contenedor, className)}>
      <div className={TABLA.scroll}>
        <table className={TABLA.tabla} aria-busy={cargando}>
          <thead className={TABLA.encabezado}>
            {tabla.getHeaderGroups().map((grupo) => (
              <tr key={grupo.id}>
                {seleccion && (
                  <th scope="col" className={cn(TABLA.th, "w-9 pr-0")}>
                    <input
                      type="checkbox"
                      className={TABLA.casilla}
                      checked={todosSeleccionados}
                      onChange={alternarTodos}
                      aria-label="Seleccionar toda la página"
                    />
                  </th>
                )}

                {grupo.headers.map((header) => {
                  const columna = header.column
                  const ordenable = Boolean(onOrden) && columna.columnDef.enableSorting !== false
                  const activa = orden?.columna === columna.id
                  const direccion = activa ? orden?.direccion : undefined

                  const Icono =
                    direccion === "asc" ? ChevronUp : direccion === "desc" ? ChevronDown : ChevronsUpDown

                  return (
                    <th
                      key={header.id}
                      scope="col"
                      aria-sort={
                        activa ? (direccion === "asc" ? "ascending" : "descending") : "none"
                      }
                      className={cn(TABLA.th, ordenable && TABLA.thOrdenable, activa && TABLA.thActivo)}
                      tabIndex={ordenable ? 0 : undefined}
                      onClick={
                        ordenable
                          ? () => onOrden?.(siguienteOrden(orden ?? ORDEN_INICIAL, columna.id))
                          : undefined
                      }
                      onKeyDown={
                        ordenable
                          ? (evento) => {
                              if (evento.key === "Enter" || evento.key === " ") {
                                evento.preventDefault()
                                onOrden?.(siguienteOrden(orden ?? ORDEN_INICIAL, columna.id))
                              }
                            }
                          : undefined
                      }
                    >
                      {header.isPlaceholder ? null : (
                        <>
                          {flexRender(columna.columnDef.header, header.getContext() as HeaderContext<T, unknown>)}
                          {ordenable && (
                            <Icono
                              aria-hidden
                              className={cn(TABLA.thOrden, "h-3 w-3", activa ? "opacity-90" : "opacity-40")}
                            />
                          )}
                        </>
                      )}
                    </th>
                  )
                })}
              </tr>
            ))}
          </thead>

          <tbody>
            {cargando && (
              <TableSkeleton columnas={columnasEfectivas.length} conSeleccion={Boolean(seleccion)} />
            )}

            {!cargando && filas.length === 0 && (
              <tr>
                <td colSpan={numeroColumnas} className={TABLA.celdaVacia}>
                  <p className={TABLA.vacioTitulo}>{vacio.titulo}</p>
                  <p className={TABLA.vacioDescripcion}>{vacio.descripcion}</p>
                </td>
              </tr>
            )}

            {!cargando &&
              tabla.getRowModel().rows.map((fila) => {
                const seleccionada = Boolean(seleccion?.ids.includes(fila.id))

                return (
                  <tr
                    key={fila.id}
                    className={cn(
                      TABLA.fila,
                      onFilaClic && TABLA.filaClicable,
                      seleccionada && TABLA.filaSeleccionada,
                    )}
                    tabIndex={onFilaClic ? 0 : undefined}
                    onClick={
                      onFilaClic
                        ? (evento) => {
                            const objetivo = evento.target as HTMLElement
                            if (objetivo.closest("button, a, input, select, label")) return
                            onFilaClic(fila.original)
                          }
                        : undefined
                    }
                    onKeyDown={
                      onFilaClic
                        ? (evento) => {
                            if (evento.target !== evento.currentTarget) return
                            if (evento.key === "Enter" || evento.key === " ") {
                              evento.preventDefault()
                              onFilaClic(fila.original)
                            }
                          }
                        : undefined
                    }
                  >
                    {seleccion && (
                      <td className="px-3" onClick={(evento) => evento.stopPropagation()}>
                        <input
                          type={seleccion.modo === "simple" ? "radio" : "checkbox"}
                          className={TABLA.casilla}
                          checked={seleccionada}
                          onChange={() => {
                            seleccion.onCambiar(
                              seleccion.modo === "simple"
                                ? [fila.id]
                                : seleccion.ids.includes(fila.id)
                                  ? seleccion.ids.filter((id) => id !== fila.id)
                                  : [...seleccion.ids, fila.id],
                            )
                          }}
                          aria-label="Seleccionar fila"
                        />
                      </td>
                    )}

                    {fila.getVisibleCells().map((celda) => (
                      <td key={celda.id} className={TABLA.td}>
                        {flexRender(celda.column.columnDef.cell, celda.getContext() as CellContext<T, unknown>)}
                      </td>
                    ))}
                  </tr>
                )
              })}
          </tbody>
        </table>
      </div>

      {paginacion && !cargando && <Pagination paginacion={paginacion} />}

      {/* Sin paginación el total no se conoce aquí: lo dice la página. */}
      {!paginacion && !cargando && filas.length > 0 && (
        <div className={TABLA.pie}>
          <p className={TABLA.pieTexto}>
            {filas.length} {filas.length === 1 ? "registro" : "registros"}
          </p>
          <span className="text-[11px] text-muted-foreground">
            {totalDePaginas(filas.length, filas.length)} página
          </span>
        </div>
      )}
    </div>
  )
}
