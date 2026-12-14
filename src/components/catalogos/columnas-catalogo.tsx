"use client"

import { Archive, ArchiveRestore, Pencil, Trash2 } from "lucide-react"
import { Pildora } from "@/components/data-table/celdas/pildora"
import { crearColumnaAcciones } from "@/components/data-table/columnas/crear-columna-acciones"
import { etiquetaAplicaA, type ColumnaConfig, type ConfigCatalogo, type RegistroCatalogo } from "@/types/catalogos"
import type { ColumnaTabla } from "@/types/table"

/**
 * LAS COLUMNAS DEL HUB, A PARTIR DE LA CONFIG (Guía 1.0).
 *
 * ⭐ Esta función no sabe si está pintando centros, áreas, festivos o motivos: lee
 *    `config.columnas` y decide por el `tipo` de cada una. Es lo que hace genérica
 *    a la tabla — y lo que impide que aparezca un `switch` por catálogo.
 *
 * ⚠️ Las acciones de fila son las del KIT y llevan `motivo`: un botón apagado dice
 *    POR QUÉ. Es el contrato que dejó el Anexo B de la 0.10.
 */

const FECHA = new Intl.DateTimeFormat("es-MX", { day: "2-digit", month: "short", year: "numeric" })

function comoFecha(valor: unknown): string {
  if (typeof valor !== "string" || valor === "") return "—"
  // Las fechas de la base llegan como AAAA-MM-DD: se pintan sin saltar de día por zona.
  const [anio, mes, dia] = valor.slice(0, 10).split("-").map(Number)
  if (!anio || !mes || !dia) return valor
  const fecha = new Date(anio, mes - 1, dia)
  return Number.isNaN(fecha.getTime()) ? valor : FECHA.format(fecha)
}

function celda(columna: ColumnaConfig, fila: RegistroCatalogo) {
  const valor = fila[columna.campo]

  if (columna.tipo === "fecha") return comoFecha(valor)

  if (columna.tipo === "siNo") {
    if (valor === null || valor === undefined) return "—"
    return valor ? "Sí" : "No"
  }

  if (columna.tipo === "pildora") {
    const texto = typeof valor === "string" ? valor : String(valor ?? "—")
    return <Pildora tono={texto === "Archivado" ? "neutro" : "exito"}>{texto}</Pildora>
  }

  if (columna.tipo === "lista") {
    const lista = Array.isArray(valor) ? valor : []
    if (lista.length === 0) return "—"
    return (
      <span className="flex flex-wrap gap-1">
        {lista.map((item) => (
          <Pildora key={String(item)} tono="info">
            {etiquetaAplicaA(String(item))}
          </Pildora>
        ))}
      </span>
    )
  }

  if (columna.tipo === "numero") {
    if (valor === null || valor === undefined) return "—"
    return <span className="tabular-nums">{typeof valor === "number" ? valor : String(valor)}</span>
  }

  if (valor === null || valor === undefined || valor === "") return "—"

  const texto = String(valor)

  // La clave se lee como clave: monoespaciada y tenue.
  if (columna.campo === "clave") {
    return <span className="font-mono text-[11px] text-muted-foreground">{texto}</span>
  }

  return <span className="truncate" title={texto}>{texto}</span>
}

export function crearColumnasCatalogo({
  config,
  puedeEditar,
  puedeBorrar,
  onEditar,
  onArchivar,
  onBorrar,
}: {
  config: ConfigCatalogo
  puedeEditar: boolean
  puedeBorrar: boolean
  onEditar: (fila: RegistroCatalogo) => void
  onArchivar: (fila: RegistroCatalogo) => void
  onBorrar: (fila: RegistroCatalogo) => void
}): ColumnaTabla<RegistroCatalogo>[] {
  const columnas: ColumnaTabla<RegistroCatalogo>[] = config.columnas.map((columna) => ({
    id: columna.campo,
    accessorFn: (fila) => fila[columna.campo],
    header: columna.etiqueta,
    size: columna.ancho ? Number.parseInt(columna.ancho, 10) * 8 : undefined,
    cell: ({ row }) =>
      columna.alineacion === "der" ? (
        <div className="text-right">{celda(columna, row.original)}</div>
      ) : (
        celda(columna, row.original)
      ),
  }))

  const conAcciones =
    config.permiteEditar || config.permiteArchivar || config.permiteBorrar

  if (!conAcciones || config.modo === "lectura") return columnas

  columnas.push(
    crearColumnaAcciones<RegistroCatalogo>({
      obtenerAcciones: (fila) => {
        const archivado = fila.estado === "Archivado"
        const delSistema = Boolean(fila.es_sistema)
        const acciones = []

        if (config.permiteEditar) {
          acciones.push({
            id: "editar",
            etiqueta: "Editar",
            icono: Pencil,
            deshabilitada: !puedeEditar || archivado,
            motivo: !puedeEditar
              ? "Tu rol no tiene el permiso de edición en esta pantalla"
              : archivado
                ? "Está archivado: reactívalo para editarlo"
                : undefined,
            onEjecutar: () => onEditar(fila),
          })
        }

        if (config.permiteArchivar) {
          acciones.push({
            id: "archivar",
            etiqueta: archivado ? "Reactivar" : "Archivar",
            icono: archivado ? ArchiveRestore : Archive,
            deshabilitada: !puedeEditar,
            motivo: !puedeEditar ? "Tu rol no tiene el permiso de edición en esta pantalla" : undefined,
            onEjecutar: () => onArchivar(fila),
          })
        }

        if (config.permiteBorrar) {
          acciones.push({
            id: "borrar",
            etiqueta: "Borrar",
            icono: Trash2,
            peligrosa: true,
            deshabilitada: !puedeBorrar || delSistema,
            motivo: !puedeBorrar
              ? "Tu rol no tiene el permiso de borrado en esta pantalla"
              : delSistema
                ? "Los motivos del sistema no se borran: archívalos"
                : undefined,
            onEjecutar: () => onBorrar(fila),
          })
        }

        return acciones
      },
    }),
  )

  return columnas
}
