"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { ConfirmDialog } from "@/components/data-table/confirm-dialog"
import { DataTable } from "@/components/data-table/data-table"
import { crearColumnasPatrones } from "@/components/turnos/columnas-patrones"
import { FiltrosPatrones } from "@/components/turnos/filtros-patrones"
import { ModalPatron } from "@/components/turnos/modal-patron"
import {
  archivarPatronTurno,
  listarPatronesTurno,
  obtenerPatronTurno,
} from "@/lib/actions/turnos"
import { useRegistrarAcciones } from "@/lib/stores/acciones-pagina-store"
import {
  POR_PAGINA_PATRONES,
  filtrosPatronesIniciales,
  type DatosPantallaTurnos,
  type FiltrosPatrones as FiltrosPatronesTipo,
  type PatronTurnoDetalle,
  type PatronTurnoLista,
} from "@/types/turnos"

/**
 * Turnos y horarios: lista de patrones, filtros/paginación en cliente, CRUD por
 * `ModalPatron` y archivo lógico con confirmación.
 *
 * ⚠️ La barra del Shell tiene «Nuevo patrón»; la pantalla registra el handler con el
 *    mismo `id` del catálogo (`crear`). Si el rol no tiene `crear`, el layout ni
 *    siquiera pinta el botón.
 */
export function PantallaTurnos({ datos }: { datos: DatosPantallaTurnos }) {
  const router = useRouter()
  const [patrones, setPatrones] = useState<PatronTurnoLista[]>(datos.patrones)
  const [filtros, setFiltros] = useState<FiltrosPatronesTipo>(filtrosPatronesIniciales())
  const [pagina, setPagina] = useState(1)
  const [modal, setModal] = useState<{
    modo: "ver" | "crear" | "editar"
    detalle?: PatronTurnoDetalle
  } | null>(null)
  const [porArchivar, setPorArchivar] = useState<PatronTurnoLista | null>(null)
  const [archivando, setArchivando] = useState(false)
  const [cargando, setCargando] = useState(false)

  const recargar = async () => {
    setCargando(true)
    const resultado = await listarPatronesTurno()
    setCargando(false)
    if (!resultado.ok) {
      toast.error(resultado.error)
      return
    }
    setPatrones(resultado.data)
  }

  const refrescar = (aviso: string) => {
    if (aviso) toast.success(aviso)
    setModal(null)
    setPorArchivar(null)
    router.refresh()
    void recargar()
  }

  const abrir = async (modo: "ver" | "editar" | "crear", id?: string) => {
    if (modo === "crear") {
      setModal({ modo })
      return
    }
    if (!id) return
    const resultado = await obtenerPatronTurno(id)
    if (!resultado.ok) {
      toast.error(resultado.error)
      return
    }
    setModal({ modo, detalle: resultado.data })
  }

  useRegistrarAcciones([
    {
      id: "crear",
      label: "Nuevo turno",
      variant: "default",
      onEjecutar: () => void abrir("crear"),
    },
  ])

  const filtrados = useMemo(() => {
    const texto = filtros.texto.trim().toLowerCase()
    return patrones.filter((fila) => {
      if (texto && !`${fila.clave} ${fila.nombre}`.toLowerCase().includes(texto)) return false
      if (filtros.estado === "activos" && (fila.es_archivado || !fila.es_activo)) return false
      if (filtros.estado === "archivados" && !fila.es_archivado) return false
      if (filtros.ciclo === "diario" && fila.ciclo_minutos !== 1440) return false
      if (filtros.ciclo === "semanal" && fila.ciclo_minutos !== 10080) return false
      return true
    })
  }, [patrones, filtros])

  const total = filtrados.length
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA_PATRONES))
  const paginaActual = Math.min(pagina, paginas)
  const filas = filtrados.slice(
    (paginaActual - 1) * POR_PAGINA_PATRONES,
    paginaActual * POR_PAGINA_PATRONES,
  )

  const columnas = crearColumnasPatrones({
    permisos: datos.permisos,
    onVer: (fila) => void abrir("ver", fila.id),
    onEditar: (fila) => void abrir("editar", fila.id),
    onArchivar: (fila) => setPorArchivar(fila),
  })

  const confirmarArchivo = async () => {
    if (!porArchivar) return
    setArchivando(true)
    const resultado = await archivarPatronTurno(porArchivar.id)
    setArchivando(false)
    if (!resultado.ok) {
      toast.error(resultado.error)
      return
    }
    refrescar(resultado.aviso)
  }

  const activos = patrones.filter((fila) => fila.es_activo && !fila.es_archivado).length

  return (
    <div className="flex flex-col gap-4 px-4 pb-6 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[19px] font-bold tracking-[-0.02em]">Turnos y horarios</h1>
          <p className="text-[12.5px] text-muted-foreground">
            {patrones.length} turno{patrones.length === 1 ? "" : "s"} · {activos} activo
            {activos === 1 ? "" : "s"} · {filtrados.length} visible
            {filtrados.length === 1 ? "" : "s"} con los filtros
          </p>
        </div>
      </div>

      <div className="flex flex-col">
        <FiltrosPatrones
          filtros={filtros}
          onCambiar={(nuevos) => {
            setFiltros(nuevos)
            setPagina(1)
          }}
        />

        <DataTable
          columnas={columnas}
          filas={filas}
          obtenerId={(fila) => fila.id}
          cargando={cargando}
          onFilaClic={(fila) => void abrir("ver", fila.id)}
          paginacion={{
            pagina: paginaActual,
            porPagina: POR_PAGINA_PATRONES,
            total,
            onCambiar: setPagina,
          }}
          vacio={
            patrones.length === 0
              ? {
                  titulo: "Todavía no hay turnos",
                  descripcion:
                    "Crea el primer turno con «Nuevo turno». Un turno diario o semanal es el molde que después se asigna a las personas por día.",
                }
              : {
                  titulo: "Ningún turno coincide",
                  descripcion:
                    "Prueba con otro texto, otro estado o quita el filtro de ciclo. Por defecto la lista abre en «Activos».",
                }
          }
        />
      </div>

      {modal && (
        <ModalPatron
          modo={modal.modo}
          detalle={modal.detalle}
          onCerrar={() => setModal(null)}
          onGuardado={(aviso) => refrescar(aviso)}
        />
      )}

      <ConfirmDialog
        abierto={Boolean(porArchivar)}
        titulo={porArchivar ? `¿Archivar «${porArchivar.nombre}»?` : "¿Archivar el turno?"}
        descripcion={
          porArchivar
            ? `El turno ${porArchivar.clave} deja de ofrecerse para nuevas asignaciones. La programación ya capturada y los cortes existentes se conservan. Esta acción no se deshace en esta versión.`
            : "El turno deja de ofrecerse para nuevas asignaciones."
        }
        textoConfirmar="Archivar"
        cargando={archivando}
        onConfirmar={() => void confirmarArchivo()}
        onCancelar={() => {
          if (!archivando) setPorArchivar(null)
        }}
      />
    </div>
  )
}
