"use client"

import { useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { DataTable } from "@/components/data-table/data-table"
import { FiltrosIncidencias } from "@/components/incidencias/filtros-incidencias"
import { crearColumnasIncidencias } from "@/components/incidencias/columnas-incidencias"
import { ModalIncidencia } from "@/components/incidencias/modal-incidencia"
import { listarIncidencias } from "@/lib/actions/incidencias"
import { useRegistrarAcciones } from "@/lib/stores/acciones-pagina-store"
import {
  POR_PAGINA_INCIDENCIAS,
  filtrosIncidenciasIniciales,
  type DatosPantallaIncidencias,
  type FiltrosIncidencias as FiltrosIncidenciasTipo,
  type IncidenciaFila,
} from "@/types/incidencias"

type Modal =
  | { modo: "crear" }
  | { modo: "editar"; fila: IncidenciaFila }
  | { modo: "ver"; fila: IncidenciaFila }

/**
 * La pantalla de incidencias orquesta; no pinta celdas ni formularios.
 *
 * ⚠️ La paginación es del SERVIDOR: filtros y página llaman `listarIncidencias`.
 * ⚠️ El botón de la barra es `crear`; Editar/Resolver viven en la fila y en el
 *    modal, no se duplican en la Toolbar.
 */
export function PantallaIncidencias({ datos }: { datos: DatosPantallaIncidencias }) {
  const router = useRouter()
  const [filtros, setFiltros] = useState<FiltrosIncidenciasTipo>(filtrosIncidenciasIniciales())
  const [pagina, setPagina] = useState(1)
  const [filas, setFilas] = useState(datos.incidencias)
  const [total, setTotal] = useState(datos.total)
  const [cargando, setCargando] = useState(false)
  const [modal, setModal] = useState<Modal | null>(null)
  const solicitud = useRef(0)

  const cargarLista = async (nuevosFiltros: FiltrosIncidenciasTipo, nuevaPagina: number) => {
    const id = ++solicitud.current
    setCargando(true)
    const resultado = await listarIncidencias(nuevosFiltros, nuevaPagina)
    if (id !== solicitud.current) return
    setCargando(false)
    if (!resultado.ok) {
      toast.error(resultado.error)
      return
    }
    setFilas(resultado.data.filas)
    setTotal(resultado.data.total)
  }

  const aplicarFiltros = (nuevos: FiltrosIncidenciasTipo) => {
    setFiltros(nuevos)
    setPagina(1)
    void cargarLista(nuevos, 1)
  }

  const cambiarPagina = (nueva: number) => {
    setPagina(nueva)
    void cargarLista(filtros, nueva)
  }

  useRegistrarAcciones(
    datos.permisos.crear
      ? [{ id: "crear", label: "Registrar incidencia", variant: "default", onEjecutar: () => setModal({ modo: "crear" }) }]
      : [],
  )

  const activos =
    (filtros.busqueda ? 1 : 0) +
    (filtros.tipo ? 1 : 0) +
    (filtros.estado ? 1 : 0) +
    (filtros.desde ? 1 : 0) +
    (filtros.hasta ? 1 : 0)

  const columnas = crearColumnasIncidencias({
    onVer: (fila) => setModal({ modo: "ver", fila }),
    onEditar: (fila) => setModal({ modo: "editar", fila }),
    onResolver: (fila) => setModal({ modo: "ver", fila }),
    permisos: datos.permisos,
  })

  const alGuardar = () => {
    setModal(null)
    router.refresh()
    void cargarLista(filtros, pagina)
  }

  return (
    <div className="flex flex-col gap-4 px-4 pb-6 sm:px-6">
      <div>
        <h1 className="text-[19px] font-bold tracking-[-0.02em]">Incidencias</h1>
        <p className="text-[12.5px] text-muted-foreground">
          {total} incidencia{total === 1 ? "" : "s"} · excepciones auditables; no modifican marcajes.
        </p>
      </div>

      <div className="flex flex-col rounded-lg border border-border bg-background p-3 sm:p-4">
        <FiltrosIncidencias filtros={filtros} onCambiar={aplicarFiltros} activos={activos} />
        <DataTable
          columnas={columnas}
          filas={filas}
          obtenerId={(fila) => fila.id}
          cargando={cargando}
          onFilaClic={(fila) => setModal({ modo: "ver", fila })}
          paginacion={{
            pagina,
            porPagina: POR_PAGINA_INCIDENCIAS,
            total,
            onCambiar: cambiarPagina,
          }}
          vacio={
            activos === 0
              ? {
                  titulo: "No hay incidencias registradas",
                  descripcion:
                    "Registra una vacación, un permiso, una incapacidad, una falta justificada o un cambio de turno. La aprobación es un paso posterior.",
                }
              : {
                  titulo: "Ninguna incidencia coincide",
                  descripcion: "Prueba con otro texto, otro tipo/estado o quita alguno de los filtros.",
                }
          }
        />
      </div>

      {modal ? (
        <ModalIncidencia
          modo={modal.modo}
          incidencia={modal.modo === "crear" ? null : modal.fila}
          empleados={datos.empleados}
          motivos={datos.motivos}
          permisos={datos.permisos}
          onCerrar={() => setModal(null)}
          onGuardada={alGuardar}
        />
      ) : null}
    </div>
  )
}
