"use client"

import { useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { DataTable } from "@/components/data-table/data-table"
import { TiraPestanas, type PestanaSeccion } from "@/components/ui/tira-pestanas"
import { BandejaHuerfanas } from "@/components/marcajes/bandeja-huerfanas"
import { FiltrosMarcajes } from "@/components/marcajes/filtros-marcajes"
import { FichaMarcaje } from "@/components/marcajes/ficha-marcaje"
import { ModalConciliacion } from "@/components/marcajes/modal-conciliacion"
import { ModalPatron } from "@/components/marcajes/modal-patron"
import { EstadoEquipo } from "@/components/marcajes/estado-equipo"
import { crearColumnasMarcajes } from "@/components/marcajes/columnas-marcajes"
import { listarMarcajes, obtenerDetalleMarcaje } from "@/lib/actions/marcajes"
import { useRegistrarAcciones } from "@/lib/stores/acciones-pagina-store"
import {
  POR_PAGINA_MARCAJES,
  filtrosMarcajeIniciales,
  type DatosPantallaMarcajes,
  type DetalleMarcaje,
  type FiltrosMarcaje,
} from "@/types/marcajes"

/**
 * LA PANTALLA DE MARCAJES — orquesta, no pinta (Regla 1 de la anatomía).
 *
 * Dos pestañas: **Historial** (marcajes materializados, paginación en servidor) y
 * **Sin identificar** (la bandeja de huérfanas). El estado del equipo vive en la
 * cabecera (D4) y la barra del Shell enciende «Conciliar padrón», «Patrón de marcaje» y
 * «Actualizar» (este último a petición, 1.5× el tamaño de la barra; V2: M-D13).
 *
 * ⚠️ La paginación del historial es del SERVIDOR: los cambios de filtro o página
 *    llaman `listarMarcajes`; `cargarPantallaMarcajes` no se re-ejecuta (T1/E13).
 *
 * ⚠️ Toda mutación termina en `onRefrescar`: toast + `router.refresh()` + recarga de la
 *    página visible. El estado local del historial no se queda con datos viejos.
 */
const POR_DEFECTO = filtrosMarcajeIniciales()

export function PantallaMarcajes({
  datos,
  pestanaInicial,
}: {
  datos: DatosPantallaMarcajes
  pestanaInicial: "historial" | "sin-identificar"
}) {
  const router = useRouter()

  const [pestana, setPestana] = useState<"historial" | "sin-identificar">(pestanaInicial)
  const [filtros, setFiltros] = useState<FiltrosMarcaje>(POR_DEFECTO)
  const [pagina, setPagina] = useState(1)
  const [filas, setFilas] = useState(datos.marcajes)
  const [total, setTotal] = useState(datos.total_marcajes)
  const [cargando, setCargando] = useState(false)
  const [detalle, setDetalle] = useState<DetalleMarcaje | null>(null)
  const [modal, setModal] = useState<"patron" | "conciliacion" | null>(null)
  const solicitud = useRef(0)

  const cargarLista = async (nuevosFiltros: FiltrosMarcaje, nuevaPagina: number) => {
    const id = ++solicitud.current
    setCargando(true)
    const resultado = await listarMarcajes(nuevosFiltros, nuevaPagina)
    if (id !== solicitud.current) return
    setCargando(false)
    if (!resultado.ok) {
      toast.error(resultado.error)
      return
    }
    setFilas(resultado.data.filas)
    setTotal(resultado.data.total)
  }

  const aplicarFiltros = (nuevos: FiltrosMarcaje) => {
    setFiltros(nuevos)
    setPagina(1)
    void cargarLista(nuevos, 1)
  }

  const cambiarPagina = (nueva: number) => {
    setPagina(nueva)
    void cargarLista(filtros, nueva)
  }

  const refrescar = (aviso: string) => {
    if (aviso) toast.success(aviso)
    router.refresh()
    void cargarLista(filtros, pagina)
  }

  const abrirDetalle = async (id: string) => {
    const resultado = await obtenerDetalleMarcaje(id)
    if (!resultado.ok) {
      toast.error(resultado.error)
      return
    }
    setDetalle(resultado.data)
  }

  const cambiarPestana = (valor: string) => {
    setPestana(valor === "sin-identificar" ? "sin-identificar" : "historial")
  }

  // La barra del Shell: tres botones; los dos de escritura comparten `editar` (RBAC)
  // pero la pantalla los distingue por SU id de botón (el store se indexa por id, no
  // por acción). «Actualizar» es de lectura (`accion: ver`): lo puede usar cualquiera
  // que vea la pantalla; su tamaño de 1.5× y su icono `refrescar` los declara aquí.
  useRegistrarAcciones([
    {
      id: "actualizar",
      label: "Actualizar",
      variant: "outline",
      icono: "refrescar",
      tamano: "grande",
      aviso: true,
      deshabilitada: cargando,
      pendiente: "Cargando datos…",
      onEjecutar: () => refrescar(""),
    },
    {
      id: "conciliar",
      label: "Conciliar padrón",
      variant: "default",
      onEjecutar: () => setModal("conciliacion"),
    },
    {
      id: "patron",
      label: `Patrón de marcaje · ${datos.patron.empresa} pts`,
      variant: "outline",
      onEjecutar: () => setModal("patron"),
    },
  ])

  const pestanas: PestanaSeccion[] = [
    { valor: "historial", etiqueta: "Historial" },
    { valor: "sin-identificar", etiqueta: "Sin identificar", cuenta: datos.huerfanas.length },
  ]

  const activos =
    (filtros.busqueda ? 1 : 0) +
    (filtros.tipos.length > 0 ? 1 : 0) +
    (filtros.id_centro ? 1 : 0) +
    (filtros.id_canal ? 1 : 0) +
    (filtros.solo_baja ? 1 : 0) +
    (filtros.desde !== POR_DEFECTO.desde || filtros.hasta !== POR_DEFECTO.hasta ? 1 : 0)

  const columnas = crearColumnasMarcajes({
    onVerDetalle: (fila) => void abrirDetalle(fila.id),
  })

  return (
    <div className="flex flex-col gap-4 px-4 pb-6 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[19px] font-bold tracking-[-0.02em]">Marcajes</h1>
          <p className="text-[12.5px] text-muted-foreground">
            {total} marcaje{total === 1 ? "" : "s"} en el periodo ·{" "}
            {datos.huerfanas.length} número{datos.huerfanas.length === 1 ? "" : "s"} con checadas sin
            ligar
          </p>
        </div>
        <EstadoEquipo canal={datos.canal} />
      </div>

      <div className="flex flex-col">
        <TiraPestanas
          pestanas={pestanas}
          valor={pestana}
          onCambiar={cambiarPestana}
          etiqueta="Secciones de Marcajes"
        />

        <div
          role="tabpanel"
          id={`panel-${pestana}`}
          aria-labelledby={`pestana-${pestana}`}
          className="flex flex-col gap-4 rounded-b-lg border border-t-0 border-border bg-background p-3 sm:p-4"
        >
          {pestana === "historial" ? (
            <>
              <FiltrosMarcajes
                filtros={filtros}
                onCambiar={aplicarFiltros}
                centros={datos.centros}
                canales={datos.canales}
                activos={activos}
              />
              <DataTable
                columnas={columnas}
                filas={filas}
                obtenerId={(fila) => fila.id}
                cargando={cargando}
                onFilaClic={(fila) => void abrirDetalle(fila.id)}
                paginacion={{
                  pagina,
                  porPagina: POR_PAGINA_MARCAJES,
                  total,
                  onCambiar: cambiarPagina,
                }}
                vacio={
                  total === 0
                    ? {
                        titulo: "No hay marcajes en este periodo",
                        descripcion:
                          "Ajusta el rango o quita filtros. Los marcajes se materializan al vincular las checadas del reloj; las checadas anteriores siguen en la bandeja Sin identificar.",
                      }
                    : {
                        titulo: "Ningún marcaje coincide",
                        descripcion: "Prueba con otro texto, otro tipo o quita alguno de los filtros.",
                      }
                }
              />
            </>
          ) : (
            <BandejaHuerfanas
              huerfanas={datos.huerfanas}
              centros={datos.centros}
              areas={datos.areas}
              propuestaNumero={datos.propuesta_numero}
              permisos={datos.permisos}
              onRefrescar={refrescar}
            />
          )}
        </div>
      </div>

      {detalle && <FichaMarcaje detalle={detalle} onCerrar={() => setDetalle(null)} />}

      {modal === "patron" && (
        <ModalPatron
          patron={datos.patron}
          centros={datos.centros}
          onCerrar={() => setModal(null)}
          onGuardado={(aviso) => {
            setModal(null)
            refrescar(aviso)
          }}
        />
      )}

      {modal === "conciliacion" && <ModalConciliacion onCerrar={() => setModal(null)} />}
    </div>
  )
}
