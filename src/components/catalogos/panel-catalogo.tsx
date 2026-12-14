"use client"

import { DataTable } from "@/components/data-table/data-table"
import { FormularioCatalogo } from "@/components/catalogos/formulario-catalogo"
import { crearColumnasCatalogo } from "@/components/catalogos/columnas-catalogo"
import type { ConfigCatalogo, OpcionCampo, RegistroCatalogo } from "@/types/catalogos"

/**
 * EL PANEL DE UN CATÁLOGO (Guía 1.0).
 *
 * ⭐ Tres modos y ninguno decide por el nombre del catálogo: `tabla`, `formulario` y
 *    `lectura` vienen de la config. El panel no sabe si pinta festivos o parámetros.
 *
 * ⚠️ En modo `formulario` (Identidad y Parámetros) NO hay tabla ni modal: es un
 *    registro único y se edita en el sitio.
 */

export function PanelCatalogo({
  config,
  filas,
  registro,
  opciones,
  permisos,
  onEditar,
  onArchivar,
  onBorrar,
  onGuardado,
}: {
  config: ConfigCatalogo
  filas: RegistroCatalogo[]
  registro?: RegistroCatalogo | null
  opciones?: Record<string, readonly OpcionCampo[]>
  permisos: { editar: boolean; borrar: boolean }
  onEditar: (fila: RegistroCatalogo) => void
  onArchivar: (fila: RegistroCatalogo) => void
  onBorrar: (fila: RegistroCatalogo) => void
  onGuardado: (aviso: string) => void
}) {
  const columnas = crearColumnasCatalogo({
    config,
    puedeEditar: permisos.editar,
    puedeBorrar: permisos.borrar,
    onEditar,
    onArchivar,
    onBorrar,
  })

  return (
    <section className="space-y-4">
      <header className="space-y-1">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h1 className="text-[19px] font-bold tracking-[-0.01em]">{config.nombre}</h1>
          {config.cita && (
            <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
              {config.cita}
            </span>
          )}
        </div>
        <p className="max-w-[70ch] text-xs leading-relaxed text-muted-foreground">{config.descripcion}</p>
      </header>

      {config.aviso && (
        <div className="flex items-start gap-2 rounded-md border border-warning/40 bg-warning-bg px-3 py-2 text-[11.5px] leading-relaxed text-warning">
          <span aria-hidden>⚠</span>
          <p>{config.aviso}</p>
        </div>
      )}

      {config.modo === "formulario" ? (
        <div className="max-w-xl rounded-lg border border-border bg-surface p-4">
          <FormularioCatalogo
            config={config}
            valores={registro ?? undefined}
            id={registro?.id ? String(registro.id) : null}
            opciones={opciones}
            onHecho={onGuardado}
          />
        </div>
      ) : (
        <div className="-mx-1 rounded-lg border border-border bg-surface">
          <DataTable<RegistroCatalogo>
            columnas={columnas}
            filas={filas}
            obtenerId={(fila) => String(fila.id)}
            onFilaClic={config.modo === "tabla" ? onEditar : undefined}
            vacio={{
              titulo: `Todavía no hay ${config.nombre.toLowerCase()}`,
              descripcion:
                config.modo === "lectura"
                  ? "Los datos los siembra el sistema; aquí sólo se consultan."
                  : "Agrega el primero con el botón de la barra.",
            }}
          />
        </div>
      )}
    </section>
  )
}
