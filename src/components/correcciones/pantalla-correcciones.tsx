"use client"

import { useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { DataTable } from "@/components/data-table/data-table"
import { FiltrosCorrecciones } from "@/components/correcciones/filtros-correcciones"
import { crearColumnasCorrecciones } from "@/components/correcciones/columnas-correcciones"
import { ModalCorreccion } from "@/components/correcciones/modal-correccion"
import { listarCorrecciones } from "@/lib/actions/correcciones"
import { useRegistrarAcciones } from "@/lib/stores/acciones-pagina-store"
import {
  POR_PAGINA_INCIDENCIAS,
  filtrosCorreccionesIniciales,
  type CorreccionFila,
  type DatosPantallaCorrecciones,
  type FiltrosCorrecciones as FiltrosCorreccionesTipo,
} from "@/types/incidencias"

type Modal = { modo: "crear" } | { modo: "ver"; fila: CorreccionFila }

/**
 * La pantalla de correcciones orquesta; no pinta celdas ni formularios.
 *
 * ⚠️ La paginación es del SERVIDOR. El trabajador solo ve sus filas por RLS;
 *    la UI no filtra por su cuenta.
 * ⚠️ La barra solo expone `crear`; aprobar/rechazar vive en la fila y en el
 *    modal. La solicitud no tiene edición.
 */
export function PantallaCorrecciones({ datos }: { datos: DatosPantallaCorrecciones }) {
  const router = useRouter()
  const [filtros, setFiltros] = useState<FiltrosCorreccionesTipo>(filtrosCorreccionesIniciales())
  const [pagina, setPagina] = useState(1)
  const [filas, setFilas] = useState(datos.correcciones)
  const [total, setTotal] = useState(datos.total)
  const [cargando, setCargando] = useState(false)
  const [modal, setModal] = useState<Modal | null>(null)
  const solicitud = useRef(0)

  const cargarLista = async (nuevosFiltros: FiltrosCorreccionesTipo, nuevaPagina: number) => {
    const id = ++solicitud.current
    setCargando(true)
    const resultado = await listarCorrecciones(nuevosFiltros, nuevaPagina)
    if (id !== solicitud.current) return
    setCargando(false)
    if (!resultado.ok) {
      toast.error(resultado.error)
      return
    }
    setFilas(resultado.data.filas)
    setTotal(resultado.data.total)
  }

  const aplicarFiltros = (nuevos: FiltrosCorreccionesTipo) => {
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
      ? [{ id: "crear", label: "Solicitar corrección", variant: "default", onEjecutar: () => setModal({ modo: "crear" }) }]
      : [],
  )

  const activos =
    (filtros.busqueda ? 1 : 0) +
    (filtros.tipo ? 1 : 0) +
    (filtros.estado ? 1 : 0) +
    (filtros.desde ? 1 : 0) +
    (filtros.hasta ? 1 : 0)

  const columnas = crearColumnasCorrecciones({
    onVer: (fila) => setModal({ modo: "ver", fila }),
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
        <h1 className="text-[19px] font-bold tracking-[-0.02em]">Correcciones</h1>
        <p className="text-[12.5px] text-muted-foreground">
          {total} {total === 1 ? "corrección" : "correcciones"} · solicitud auditable; no modifican marcajes.
        </p>
      </div>

      <div className="flex flex-col rounded-lg border border-border bg-background p-3 sm:p-4">
        <FiltrosCorrecciones filtros={filtros} onCambiar={aplicarFiltros} activos={activos} />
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
                  titulo: "No hay correcciones registradas",
                  descripcion:
                    "Solicita una corrección de una checada. El trabajador ve solo las suyas; la aprobación no aplica al marcaje en esta versión.",
                }
              : {
                  titulo: "Ninguna corrección coincide",
                  descripcion: "Prueba con otro texto, otro tipo/estado o quita alguno de los filtros.",
                }
          }
        />
      </div>

      {modal ? (
        <ModalCorreccion
          modo={modal.modo}
          correccion={modal.modo === "crear" ? null : modal.fila}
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
