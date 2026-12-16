"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { ConfirmDialog } from "@/components/data-table/confirm-dialog"
import { DataTable } from "@/components/data-table/data-table"
import { FiltrosDispositivos } from "@/components/dispositivos/filtros-dispositivos"
import { ModalConfiguracion } from "@/components/dispositivos/modal-configuracion"
import { ModalDetalleDispositivo } from "@/components/dispositivos/modal-detalle-dispositivo"
import { ModalDispositivo } from "@/components/dispositivos/modal-dispositivo"
import { crearColumnasDispositivos } from "@/components/dispositivos/columnas-dispositivos"
import { archivarDispositivo, cambiarEstadoDispositivo, rotarTokenDispositivo } from "@/lib/actions/dispositivos"
import { useRegistrarAcciones } from "@/lib/stores/acciones-pagina-store"
import {
  FILTROS_DISPOSITIVOS_INICIALES,
  type ConfiguracionIngesta,
  type DatosPantallaDispositivos,
  type DispositivoLista,
  type FiltrosDispositivos as FiltrosDispositivosTipo,
} from "@/types/dispositivos"

const POR_PAGINA = 15

type ModalAbierto =
  | { modo: "crear" }
  | { modo: "editar"; dispositivo: DispositivoLista }
  | null

type Pendiente =
  | { tipo: "rotar"; dispositivo: DispositivoLista }
  | { tipo: "activar"; dispositivo: DispositivoLista }
  | { tipo: "desactivar"; dispositivo: DispositivoLista }
  | { tipo: "archivar"; dispositivo: DispositivoLista }
  | null

function confirmacionDe(pendiente: Pendiente): {
  titulo: string
  descripcion: string
  textoConfirmar: string
  peligroso: boolean
} | null {
  if (!pendiente) return null
  const nombre = pendiente.dispositivo.nombre

  switch (pendiente.tipo) {
    case "rotar":
      return {
        titulo: `¿Rotar el token de ${nombre}?`,
        descripcion: "El token actual deja de funcionar; el reloj tendrá que configurarse de nuevo con la URL nueva.",
        textoConfirmar: "Rotar token",
        peligroso: false,
      }
    case "activar":
      return {
        titulo: `¿Activar ${nombre}?`,
        descripcion: "Volverá a aceptar checadas.",
        textoConfirmar: "Activar",
        peligroso: false,
      }
    case "desactivar":
      return {
        titulo: `¿Desactivar ${nombre}?`,
        descripcion: "Dejará de aceptar checadas hasta que lo actives de nuevo.",
        textoConfirmar: "Desactivar",
        peligroso: false,
      }
    case "archivar":
      return {
        titulo: `¿Archivar ${nombre}?`,
        descripcion: "No se borra; deja de aparecer por defecto y no se puede desarchivar en esta versión.",
        textoConfirmar: "Archivar",
        peligroso: true,
      }
    default:
      return null
  }
}

/**
 * PANTALLA DE DISPOSITIVOS (Guía 1.7) — versión final de la app.
 *
 * Filtros/paginación cliente, alta/edición/detalle, rotar/activar-desactivar/
 * archivar con ConfirmDialog y acción de barra crear.
 */
export function PantallaDispositivos({ datos }: { datos: DatosPantallaDispositivos }) {
  const router = useRouter()
  const [filtros, setFiltros] = useState<FiltrosDispositivosTipo>(FILTROS_DISPOSITIVOS_INICIALES)
  const [pagina, setPagina] = useState(1)
  const [modal, setModal] = useState<ModalAbierto>(null)
  const [detalle, setDetalle] = useState<DispositivoLista | null>(null)
  const [configuracion, setConfiguracion] = useState<ConfiguracionIngesta | null>(null)
  const [pendiente, setPendiente] = useState<Pendiente>(null)
  const [ejecutando, setEjecutando] = useState(false)

  const filtrados = useMemo(() => {
    const texto = filtros.busqueda.trim().toLowerCase()

    return datos.dispositivos.filter((fila) => {
      if (texto && !`${fila.nombre} ${fila.identificador}`.toLowerCase().includes(texto)) return false
      if (filtros.centro && fila.id_centro !== filtros.centro) return false

      switch (filtros.estado) {
        case "vigentes":
          return !fila.es_archivado
        case "en_linea":
          return fila.estado === "en_linea"
        case "sin_latido":
          return fila.estado === "sin_latido"
        case "inactivo":
          return fila.estado === "inactivo"
        case "archivado":
          return fila.estado === "archivado"
        case "todos":
          return true
        default:
          return false
      }
    })
  }, [datos.dispositivos, filtros])

  const activos =
    (filtros.busqueda ? 1 : 0) + (filtros.centro ? 1 : 0) + (filtros.estado !== "vigentes" ? 1 : 0)
  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA))
  const paginaActual = Math.min(pagina, totalPaginas)
  const visibles = filtrados.slice((paginaActual - 1) * POR_PAGINA, paginaActual * POR_PAGINA)
  const vigentes = datos.dispositivos.filter((fila) => !fila.es_archivado).length
  const confirmacion = confirmacionDe(pendiente)

  const columnas = crearColumnasDispositivos({
    onVer: (fila) => setDetalle(fila),
    onEditar: (fila) => setModal({ modo: "editar", dispositivo: fila }),
    onRotar: (fila) => setPendiente({ tipo: "rotar", dispositivo: fila }),
    onCambiarActivo: (fila) => setPendiente({ tipo: fila.es_activo ? "desactivar" : "activar", dispositivo: fila }),
    onArchivar: (fila) => setPendiente({ tipo: "archivar", dispositivo: fila }),
    puedeEditar: datos.permisos.editar,
  })

  useRegistrarAcciones(
    datos.permisos.crear
      ? [
          {
            id: "crear",
            label: "Nuevo dispositivo",
            variant: "default" as const,
            onEjecutar: () => setModal({ modo: "crear" }),
          },
        ]
      : [],
  )

  const ejecutarPendiente = async () => {
    if (!pendiente || ejecutando) return
    setEjecutando(true)

    if (pendiente.tipo === "rotar") {
      const resultado = await rotarTokenDispositivo({ id: pendiente.dispositivo.id })
      setEjecutando(false)
      setPendiente(null)

      if (!resultado.ok) {
        toast.error(resultado.error)
        return
      }

      setConfiguracion(resultado.data)
      toast.success("Token rotado. La URL anterior ya no funciona.")
      router.refresh()
      return
    }

    if (pendiente.tipo === "activar" || pendiente.tipo === "desactivar") {
      const resultado = await cambiarEstadoDispositivo({
        id: pendiente.dispositivo.id,
        activo: pendiente.tipo === "activar",
      })
      setEjecutando(false)
      setPendiente(null)

      if (!resultado.ok) {
        toast.error(resultado.error)
        return
      }

      toast.success(resultado.aviso)
      router.refresh()
      return
    }

    const resultado = await archivarDispositivo({ id: pendiente.dispositivo.id })
    setEjecutando(false)
    setPendiente(null)

    if (!resultado.ok) {
      toast.error(resultado.error)
      return
    }

    toast.success(resultado.aviso)
    router.refresh()
  }

  return (
    <div className="flex flex-col gap-4 px-4 pb-6 sm:px-6">
      <div>
        <h1 className="text-[19px] font-bold tracking-[-0.02em]">Dispositivos</h1>
        <p className="text-[12.5px] text-muted-foreground">
          {datos.dispositivos.length} {datos.dispositivos.length === 1 ? "dispositivo" : "dispositivos"} ·{" "}
          {vigentes} {vigentes === 1 ? "vigente" : "vigentes"}
        </p>
      </div>

      <FiltrosDispositivos
        filtros={filtros}
        onCambiar={(siguientes) => {
          setFiltros(siguientes)
          setPagina(1)
        }}
        centros={datos.centros}
        activos={activos}
      />

      <DataTable
        columnas={columnas}
        filas={visibles}
        obtenerId={(fila) => fila.id}
        paginacion={{
          pagina: paginaActual,
          porPagina: POR_PAGINA,
          total: filtrados.length,
          onCambiar: setPagina,
        }}
        vacio={
          datos.dispositivos.length === 0
            ? {
                titulo: "No hay dispositivos registrados.",
                descripcion: "Agrega el primer reloj Hikvision con «Nuevo dispositivo».",
              }
            : {
                titulo: "Ningún dispositivo coincide.",
                descripcion: "Prueba con otro texto o quita alguno de los filtros.",
              }
        }
      />

      {modal?.modo === "crear" && (
        <ModalDispositivo
          key="alta-dispositivo"
          modo="crear"
          centros={datos.centros}
          onCerrar={() => setModal(null)}
          onCreado={(config) => {
            setModal(null)
            setConfiguracion(config)
            router.refresh()
          }}
        />
      )}

      {modal?.modo === "editar" && (
        <ModalDispositivo
          key={`editar-${modal.dispositivo.id}`}
          modo="editar"
          dispositivo={modal.dispositivo}
          centros={datos.centros}
          onCerrar={() => setModal(null)}
          onGuardado={(aviso) => {
            setModal(null)
            toast.success(aviso)
            router.refresh()
          }}
        />
      )}

      {detalle && (
        <ModalDetalleDispositivo
          key={`detalle-${detalle.id}`}
          dispositivo={detalle}
          onCerrar={() => setDetalle(null)}
        />
      )}

      {configuracion && (
        <ModalConfiguracion
          key={`config-${configuracion.ns}`}
          configuracion={configuracion}
          onCerrar={() => setConfiguracion(null)}
        />
      )}

      {pendiente && confirmacion && (
        <ConfirmDialog
          abierto
          titulo={confirmacion.titulo}
          descripcion={confirmacion.descripcion}
          textoConfirmar={confirmacion.textoConfirmar}
          peligroso={confirmacion.peligroso}
          cargando={ejecutando}
          onConfirmar={() => {
            void ejecutarPendiente()
          }}
          onCancelar={() => {
            if (!ejecutando) setPendiente(null)
          }}
        />
      )}
    </div>
  )
}
