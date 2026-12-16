"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { ConfirmDialog } from "@/components/data-table/confirm-dialog"
import { DataTable } from "@/components/data-table/data-table"
import { Button } from "@/components/ui/button"
import { TiraPestanas, type PestanaSeccion } from "@/components/ui/tira-pestanas"
import { crearColumnasCortes } from "@/components/calculo/columnas-cortes"
import { FiltrosCortes } from "@/components/calculo/filtros-cortes"
import { FiltrosPercepciones } from "@/components/calculo/filtros-percepciones"
import { FiltrosReglas } from "@/components/calculo/filtros-reglas"
import { ModalAbrirCorte } from "@/components/calculo/modal-abrir-corte"
import { ModalDetalleCorte } from "@/components/calculo/modal-detalle-corte"
import { ModalRegla } from "@/components/calculo/modal-regla"
import { TablaPercepciones } from "@/components/calculo/tabla-percepciones"
import { TablaReglas } from "@/components/calculo/tabla-reglas"
import { TablaRemanentes } from "@/components/calculo/tabla-remanentes"
import { anularCorte, cambiarEstadoRegla, cerrarCorte, listarCortes, listarPercepciones, listarReglasCalculo, listarRemanentes } from "@/lib/actions/calculo"
import { useRegistrarAcciones } from "@/lib/stores/acciones-pagina-store"
import {
  FILTROS_CORTES_INICIALES,
  FILTROS_PERCEPCIONES_INICIALES,
  FILTROS_REGLAS_INICIALES,
  PESTANAS_CALCULO,
  type CorteLista,
  type DatosPantallaCortes,
  type FiltrosCortes as FiltrosCortesTipo,
  type FiltrosPercepciones as FiltrosPercepcionesTipo,
  type FiltrosReglas as FiltrosReglasTipo,
  type PercepcionFila,
  type PestanaCalculo,
  type PreviewCorte,
  type ReglaCalculo,
  type RemanenteFila,
} from "@/types/calculo"

const POR_PAGINA = 15

type ReglaModal = { modo: "ver" | "versionar" | "crear"; regla: ReglaCalculo | null }

export function PantallaCortes({ datos }: { datos: DatosPantallaCortes }) {
  const router = useRouter()
  const [cortes, setCortes] = useState<CorteLista[]>(datos.cortes)
  const [filtros, setFiltros] = useState<FiltrosCortesTipo>(FILTROS_CORTES_INICIALES)
  const [pagina, setPagina] = useState(1)
  const [cargando, setCargando] = useState(false)
  const [modalAbrir, setModalAbrir] = useState(false)
  const [cortePreview, setCortePreview] = useState<CorteLista | null>(null)
  const [corteVer, setCorteVer] = useState<CorteLista | null>(null)
  const [porCerrar, setPorCerrar] = useState<PreviewCorte | null>(null)
  const [porAnular, setPorAnular] = useState<CorteLista | null>(null)
  const [procesando, setProcesando] = useState(false)
  const [reglas, setReglas] = useState<ReglaCalculo[]>(datos.reglas)
  const [filtrosRegla, setFiltrosRegla] = useState<FiltrosReglasTipo>(FILTROS_REGLAS_INICIALES)
  const [cargandoReglas, setCargandoReglas] = useState(false)
  const [reglaModal, setReglaModal] = useState<ReglaModal | null>(null)
  const [percepciones, setPercepciones] = useState<PercepcionFila[]>(datos.percepciones)
  const [remanentes, setRemanentes] = useState<RemanenteFila[]>(datos.remanentes)
  const [filtrosPercepcion, setFiltrosPercepcion] = useState<FiltrosPercepcionesTipo>(FILTROS_PERCEPCIONES_INICIALES)
  const [cargandoPercepciones, setCargandoPercepciones] = useState(false)

  const pestanas: PestanaSeccion[] = useMemo(
    () => PESTANAS_CALCULO.filter((p) => (p.valor !== "reglas" && p.valor !== "percepciones") || datos.permisos.crear).map((p) => ({ valor: p.valor, etiqueta: p.etiqueta })),
    [datos.permisos.crear],
  )
  const pestana = datos.pestana as PestanaCalculo
  const pestanaVisible: PestanaCalculo = (pestana === "reglas" || pestana === "percepciones") && !datos.permisos.crear ? "cortes" : pestana

  const irAPestana = (id: string) => {
    if ((id === "reglas" || id === "percepciones") && !datos.permisos.crear) return
    const destino = PESTANAS_CALCULO.some((p) => p.valor === id) ? id : "cortes"
    router.replace(`/dashboard/cortes?pestana=${destino}`)
  }

  useRegistrarAcciones(
    datos.permisos.crear
      ? [{ id: "abrir", label: "Abrir corte", variant: "default", onEjecutar: () => setModalAbrir(true) }]
      : [],
  )

  const recargar = async (filtrosUsados: FiltrosCortesTipo = filtros) => {
    const resultado = await listarCortes(filtrosUsados)
    if (!resultado.ok) { toast.error(resultado.error); return }
    setCortes(resultado.data)
    setPagina(1)
  }

  const aplicar = async () => {
    setCargando(true)
    await recargar(filtros)
    setCargando(false)
  }

  const limpiar = async () => {
    setFiltros(FILTROS_CORTES_INICIALES)
    setCargando(true)
    await recargar(FILTROS_CORTES_INICIALES)
    setCargando(false)
  }

  const recargarReglas = async (filtrosUsados: FiltrosReglasTipo = filtrosRegla) => {
    const resultado = await listarReglasCalculo(filtrosUsados)
    if (!resultado.ok) { toast.error(resultado.error); return }
    setReglas(resultado.data)
  }

  const aplicarReglas = async () => {
    setCargandoReglas(true)
    await recargarReglas(filtrosRegla)
    setCargandoReglas(false)
  }

  const limpiarReglas = async () => {
    setFiltrosRegla(FILTROS_REGLAS_INICIALES)
    setCargandoReglas(true)
    await recargarReglas(FILTROS_REGLAS_INICIALES)
    setCargandoReglas(false)
  }

  const cambiarEstadoReglaFila = async (regla: ReglaCalculo) => {
    const resultado = await cambiarEstadoRegla({ id: regla.id })
    if (!resultado.ok) { toast.error(resultado.error); return }
    toast.success(resultado.aviso)
    void recargarReglas()
  }

  const recargarGlobal = async (filtrosUsados: FiltrosPercepcionesTipo = filtrosPercepcion) => {
    const [perRes, remRes] = await Promise.all([listarPercepciones(filtrosUsados), listarRemanentes(filtrosUsados)])
    if (!perRes.ok) { toast.error(perRes.error); return }
    if (!remRes.ok) { toast.error(remRes.error); return }
    setPercepciones(perRes.data)
    setRemanentes(remRes.data)
  }

  const aplicarPercepciones = async () => {
    setCargandoPercepciones(true)
    await recargarGlobal(filtrosPercepcion)
    setCargandoPercepciones(false)
  }

  const limpiarPercepciones = async () => {
    setFiltrosPercepcion(FILTROS_PERCEPCIONES_INICIALES)
    setCargandoPercepciones(true)
    await recargarGlobal(FILTROS_PERCEPCIONES_INICIALES)
    setCargandoPercepciones(false)
  }

  const alAbrir = (aviso: string) => {
    setModalAbrir(false)
    toast.success(aviso)
    router.refresh()
    void recargar()
  }

  const cerrarModales = () => {
    setCortePreview(null)
    setCorteVer(null)
  }

  const confirmarCerrar = async () => {
    if (!porCerrar) return
    setProcesando(true)
    const resultado = await cerrarCorte({ id: porCerrar.corte.id, detalle: porCerrar.detalle, percepciones: porCerrar.percepciones })
    setProcesando(false)
    if (!resultado.ok) { toast.error(resultado.error); return }
    setPorCerrar(null)
    setCortePreview(null)
    toast.success(resultado.aviso)
    router.refresh()
    void recargar()
  }

  const confirmarAnular = async () => {
    if (!porAnular) return
    setProcesando(true)
    const resultado = await anularCorte({ id: porAnular.id, motivo: "Anulación de corte" })
    setProcesando(false)
    if (!resultado.ok) { toast.error(resultado.error); return }
    setPorAnular(null)
    setCorteVer(null)
    toast.success(resultado.aviso)
    router.refresh()
    void recargar()
  }

  const total = cortes.length
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA))
  const paginaActual = Math.min(pagina, paginas)
  const filas = cortes.slice((paginaActual - 1) * POR_PAGINA, paginaActual * POR_PAGINA)
  const columnas = crearColumnasCortes({
    onVer: (fila) => setCorteVer(fila),
    onCalcular: datos.permisos.crear ? (fila) => setCortePreview(fila) : undefined,
    onAnular: datos.permisos.cerrar ? (fila) => setPorAnular(fila) : undefined,
  })

  return (
    <div className="flex flex-col gap-4 px-4 pb-6 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[19px] font-bold tracking-[-0.02em]">Cálculo y cortes</h1>
          <p className="text-[12.5px] text-muted-foreground">{datos.totalCortes} corte{datos.totalCortes === 1 ? "" : "s"} · periodicidad {datos.periodoSugerido.periodo_nomina} · {cortes.length} visible{cortes.length === 1 ? "" : "s"} con los filtros</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" disabled title="Exportar es de la 1.6">Exportar</Button>
          {datos.permisos.crear ? <Button size="sm" onClick={() => setModalAbrir(true)}>Abrir corte</Button> : null}
        </div>
      </div>

      <TiraPestanas pestanas={pestanas} valor={pestanaVisible} onCambiar={irAPestana} etiqueta="Secciones de Cálculo y cortes" />

      {pestanaVisible === "cortes" ? (
        <div className="flex flex-col gap-3">
          <FiltrosCortes filtros={filtros} onCambiar={setFiltros} onAplicar={() => void aplicar()} onLimpiar={() => void limpiar()} cargando={cargando} />
          <div className="overflow-hidden rounded-lg border border-border bg-card">
            <DataTable
              columnas={columnas}
              filas={filas}
              obtenerId={(fila) => fila.id}
              cargando={cargando}
              paginacion={{ pagina: paginaActual, porPagina: POR_PAGINA, total, onCambiar: setPagina }}
              vacio={{
                titulo: total === 0 ? "No hay cortes para mostrar" : "Ningún corte coincide",
                descripcion: total === 0
                  ? "Abre el primer corte con «Abrir corte». El corte abierto es un preview; el cierre es inmutable."
                  : "Prueba con otro periodo o estado; el listado completo sigue disponible.",
              }}
            />
          </div>
          <p className="text-[11.5px] text-muted-foreground">El corte <strong>abierto</strong> es un preview; el cierre es inmutable y genera folio/huella. Los cortes <strong>cerrado</strong>/<strong>anulado</strong> se consultan con «Ver expediente» en solo lectura.</p>
        </div>
      ) : pestanaVisible === "reglas" ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <p className="max-w-3xl text-[12px] text-muted-foreground">Las reglas son versionadas por empresa/centro y su vigencia no se traslapa. Editar una versión publicada no se permite: se crea una nueva versión; el único update es <strong>es_activa</strong>.</p>
            {datos.permisos.crear ? <Button size="sm" onClick={() => setReglaModal({ modo: "crear", regla: null })}>Nueva regla</Button> : null}
          </div>
          <FiltrosReglas filtros={filtrosRegla} centros={datos.centros} onCambiar={setFiltrosRegla} onAplicar={() => void aplicarReglas()} onLimpiar={() => void limpiarReglas()} cargando={cargandoReglas} />
          <div className="overflow-hidden rounded-lg border border-border bg-card">
            <TablaReglas
              filas={reglas}
              onVer={(regla) => setReglaModal({ modo: "ver", regla })}
              onVersionar={datos.permisos.crear ? (regla) => setReglaModal({ modo: "versionar", regla }) : undefined}
              onCambiarEstado={datos.permisos.editar ? (regla) => void cambiarEstadoReglaFila(regla) : undefined}
            />
          </div>
          <p className="text-[11.5px] text-muted-foreground">La primera regla vigente desbloquea el preview de los cortes abiertos. C2/C7 siguen en la 1.0; esta tabla solo guarda los parámetros de cálculo de la 1.5.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="max-w-3xl text-[12px] text-muted-foreground">Resultado del motor al cerrar cortes. Solo lectura: sin alta/edición/baja manual. El periodo filtra por el corte del que salen las percepciones y por el corte origen de los remanentes.</p>
          <FiltrosPercepciones
            filtros={filtrosPercepcion}
            empleados={datos.empleados}
            onCambiar={setFiltrosPercepcion}
            onAplicar={() => void aplicarPercepciones()}
            onLimpiar={() => void limpiarPercepciones()}
            cargando={cargandoPercepciones}
          />
          <section className="flex flex-col gap-2">
            <h2 className="text-[13px] font-semibold">Percepciones <span className="ml-1 text-[11px] font-medium text-muted-foreground">{percepciones.length}</span></h2>
            <div className="overflow-hidden rounded-lg border border-border bg-card">
              <TablaPercepciones filas={percepciones} />
            </div>
          </section>
          <section className="flex flex-col gap-2">
            <h2 className="text-[13px] font-semibold">Remanentes <span className="ml-1 text-[11px] font-medium text-muted-foreground">{remanentes.length}</span></h2>
            <div className="overflow-hidden rounded-lg border border-border bg-card">
              <TablaRemanentes filas={remanentes} />
            </div>
          </section>
        </div>
      )}

      {modalAbrir ? <ModalAbrirCorte periodoSugerido={datos.periodoSugerido} onCerrar={() => setModalAbrir(false)} onAbierto={alAbrir} /> : null}
      {cortePreview || corteVer ? (
        <ModalDetalleCorte
          corte={(cortePreview ?? corteVer) as CorteLista}
          onCerrar={cerrarModales}
          onCerrarCorte={(preview) => setPorCerrar(preview)}
        />
      ) : null}
      {reglaModal ? (
        <ModalRegla
          modo={reglaModal.modo}
          regla={reglaModal.regla}
          reglas={reglas}
          centros={datos.centros}
          onCerrar={() => setReglaModal(null)}
          onGuardada={() => { setReglaModal(null); void recargarReglas() }}
          onCambioEstado={() => { setReglaModal(null); void recargarReglas() }}
        />
      ) : null}

      <ConfirmDialog
        abierto={Boolean(porCerrar)}
        titulo={porCerrar ? `¿Cerrar el corte ${porCerrar.corte.periodo_inicio} → ${porCerrar.corte.periodo_fin}?` : "¿Cerrar el corte?"}
        descripcion={porCerrar ? "Se persistirán el detalle y las percepciones, y se generarán folio y huella. El corte cerrado ya no se recalcula; para corregir se anula." : "El corte quedará cerrado."}
        textoConfirmar="Cerrar periodo"
        cargando={procesando}
        onConfirmar={() => void confirmarCerrar()}
        onCancelar={() => { if (!procesando) setPorCerrar(null) }}
      />
      <ConfirmDialog
        abierto={Boolean(porAnular)}
        titulo={porAnular ? `¿Anular el corte ${porAnular.folio ?? ""}?` : "¿Anular el corte?"}
        descripcion={porAnular ? "El corte pasa a anulado; no se reabre ni se reescribe su detalle. Se generan remanentes para el siguiente periodo." : "El corte quedará anulado."}
        textoConfirmar="Anular corte"
        cargando={procesando}
        onConfirmar={() => void confirmarAnular()}
        onCancelar={() => { if (!procesando) setPorAnular(null) }}
      />
    </div>
  )
}
