"use client"

import { useState } from "react"
import { toast } from "sonner"

import { DataTable } from "@/components/data-table/data-table"
import { Pildora } from "@/components/data-table/celdas/pildora"
import { FiltroBusqueda } from "@/components/data-table/filtros/filtro-busqueda"
import { FiltrosBar } from "@/components/data-table/filtros-bar"
import { Button } from "@/components/ui/button"
import { ModalEmpleado } from "@/components/empleados/modal-empleado"
import { PanelChecadasNumero } from "@/components/marcajes/panel-checadas-numero"
import { ModalIgnorar } from "@/components/marcajes/modal-ignorar"
import { ModalVincular } from "@/components/marcajes/modal-vincular"
import { vincularHuerfanas } from "@/lib/actions/marcajes"
import {
  POR_PAGINA_MARCAJES,
  fechaHora,
  normalizarNumero,
  type HuerfanaBandeja,
  type PermisosMarcajes,
} from "@/types/marcajes"
import type { AreaConCentro } from "@/types/empleados"
import type { CentroOpcion } from "@/types/usuarios"
import type { ColumnaTabla } from "@/types/table"

/**
 * LA BANDEJA — checadas del reloj que todavía no tienen a quién pertenecer.
 *
 * Dos grupos que NO se mezclan (como la superficie 7 de la 1.1):
 *   - **Ya identificadas**: el número ya está en el padrón; hay que confirmar (RN-5) y
 *     vincular retroactivamente todas sus checadas (RN-6). La asignación es la
 *     excepción para un número viejo de una persona que ya tiene otro.
 *   - **Pendientes**: el número no está en el padrón; se asigna, se da de alta con el
 *     número del reloj (reusa `ModalEmpleado` de la 1.1) o se ignora.
 *
 * ⚠️ Con `editar` la RLS devuelve las huérfanas; sin `editar` la vista viene vacía y esta
 *    pantalla lo dice con su motivo en vez de fingir «no hay nada».
 */
type ModalBandeja =
  | { tipo: "vincular" | "asignar" | "ignorar" | "alta"; huerfana: HuerfanaBandeja }
  | null

export function BandejaHuerfanas({
  huerfanas,
  centros,
  areas,
  propuestaNumero,
  permisos,
  onRefrescar,
}: {
  huerfanas: HuerfanaBandeja[]
  centros: CentroOpcion[]
  areas: AreaConCentro[]
  propuestaNumero: string
  permisos: PermisosMarcajes
  onRefrescar: (aviso: string) => void
}) {
  const [busqueda, setBusqueda] = useState("")
  const [paginaIdentificadas, setPaginaIdentificadas] = useState(1)
  const [paginaPendientes, setPaginaPendientes] = useState(1)
  const [panel, setPanel] = useState<HuerfanaBandeja | null>(null)
  const [modal, setModal] = useState<ModalBandeja>(null)

  const texto = busqueda.trim().toLowerCase()
  const coincide = (fila: HuerfanaBandeja) =>
    !texto ||
    `${fila.empleado_dispositivo} ${fila.nombre_dispositivo ?? ""}`.toLowerCase().includes(texto)

  const identificadas = huerfanas.filter((fila) => fila.empleado_existente !== null)
  const pendientes = huerfanas.filter((fila) => fila.empleado_existente === null)
  const identificadasFiltradas = identificadas.filter(coincide)
  const pendientesFiltradas = pendientes.filter(coincide)

  if (!permisos.editar) {
    return (
      <div className="rounded-lg border border-border bg-surface-2/40 px-4 py-5">
        <h3 className="text-[13.5px] font-semibold text-foreground">Tu rol no opera la bandeja</h3>
        <p className="mt-1 max-w-prose text-[12px] leading-snug text-muted-foreground">
          Las checadas sin identificar no tienen dueño; sólo quien puede <code>editar</code>{" "}
          Marcajes —administrador, RH o superadmin— puede verlas, vincularlas o ignorarlas. Si
          conoces un número que falta, pide a RH que lo confirme.
        </p>
      </div>
    )
  }

  const sinLigar = huerfanas.reduce((total, fila) => total + fila.checadas, 0)
  const asignadasPendientes = huerfanas.reduce(
    (total, fila) => total + Math.max(0, fila.total - fila.checadas),
    0,
  )

  const abrirModal = (tipo: Exclude<ModalBandeja, null>["tipo"], huerfana: HuerfanaBandeja) => {
    setPanel(null)
    setModal({ tipo, huerfana })
  }

  const cerrarAlta = async (aviso: string) => {
    if (!modal || modal.tipo !== "alta") return
    const huerfana = modal.huerfana
    setModal(null)

    const creado = /Empleado (\S+) dado de alta/.exec(aviso)?.[1] ?? null
    if (creado && normalizarNumero(creado) !== normalizarNumero(huerfana.empleado_dispositivo)) {
      toast.error(
        `El alta se creó con el número ${creado}; las checadas del número ${huerfana.empleado_dispositivo} siguen sin ligar.`,
      )
      onRefrescar("")
      return
    }

    const resultado = await vincularHuerfanas({
      numero: huerfana.empleado_dispositivo,
      origen: "alta",
      confirmado: true,
    })
    if (!resultado.ok) {
      toast.error(resultado.error)
      onRefrescar(aviso)
      return
    }
    onRefrescar(`${aviso} ${resultado.aviso}`)
  }

  const columnas = (grupo: "identificadas" | "pendientes"): ColumnaTabla<HuerfanaBandeja>[] => [
    {
      id: "numero",
      accessorFn: (fila) => fila.empleado_dispositivo,
      header: "Número",
      cell: ({ row }) => (
        <span className="font-mono text-[13px] font-semibold tabular-nums">
          {row.original.empleado_dispositivo}
        </span>
      ),
    },
    {
      id: "nombre",
      accessorFn: (fila) => fila.nombre_dispositivo ?? "",
      header: "Nombre en el reloj",
      cell: ({ row }) => (
        <span className="flex flex-wrap items-center gap-1.5">
          <span className="text-muted-foreground">{row.original.nombre_dispositivo ?? "—"}</span>
          {grupo === "pendientes" && <Pildora tono="aviso">Empleado nuevo</Pildora>}
        </span>
      ),
    },
    {
      id: "checadas",
      accessorFn: (fila) => fila.total,
      header: () => <span className="block text-right">Checadas</span>,
      cell: ({ row }) => (
        <span className="flex flex-wrap items-center justify-end gap-1.5">
          <Pildora tono="neutro">{row.original.checadas} sin ligar</Pildora>
          {row.original.total > row.original.checadas && (
            <span className="text-[11px] text-muted-foreground">
              · {row.original.total} en total
            </span>
          )}
        </span>
      ),
    },
    {
      id: "primera",
      accessorFn: (fila) => fila.primera,
      header: "Primera",
      cell: ({ row }) => (
        <span className="whitespace-nowrap font-mono text-[11.5px] tabular-nums text-muted-foreground">
          {fechaHora(row.original.primera)}
        </span>
      ),
    },
    {
      id: "ultima",
      accessorFn: (fila) => fila.ultima,
      header: "Última",
      cell: ({ row }) => (
        <span className="whitespace-nowrap font-mono text-[11.5px] tabular-nums text-muted-foreground">
          {fechaHora(row.original.ultima)}
        </span>
      ),
    },
    {
      id: "acciones",
      enableSorting: false,
      header: () => <span className="sr-only">Acciones</span>,
      cell: ({ row }) => {
        const fila = row.original
        const motivoSinEditar = permisos.editar ? undefined : "Tu rol no opera la bandeja de Marcajes"

        return (
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            {grupo === "identificadas" ? (
              <Button
                size="sm"
                onClick={(evento) => {
                  evento.stopPropagation()
                  abrirModal("vincular", fila)
                }}
                title={permisos.editar ? "Vincular retroactivamente las checadas previas de este número" : motivoSinEditar}
              >
                Vincular retroactivamente
              </Button>
            ) : (
              <>
                <Button
                  size="sm"
                  onClick={(evento) => {
                    evento.stopPropagation()
                    abrirModal("alta", fila)
                  }}
                  disabled={!permisos.crear_empleado}
                  title={
                    permisos.crear_empleado
                      ? "Empleado nuevo detectado: dar de alta con el número que manda el reloj"
                      : "Tu rol no da de alta empleados"
                  }
                >
                  Dar de alta empleado
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={(evento) => {
                    evento.stopPropagation()
                    abrirModal("asignar", fila)
                  }}
                  title={permisos.editar ? "Asignar el número a un empleado existente" : motivoSinEditar}
                >
                  Asignar
                </Button>
              </>
            )}
            <Button
              size="sm"
              variant="outline"
              onClick={(evento) => {
                evento.stopPropagation()
                abrirModal("ignorar", fila)
              }}
              title={permisos.editar ? "Ignorar las checadas sin identificar de este número" : motivoSinEditar}
            >
              Ignorar
            </Button>
          </div>
        )
      },
    },
  ]

  const totalPaginas = (filas: HuerfanaBandeja[]) =>
    Math.max(1, Math.ceil(filas.length / POR_PAGINA_MARCAJES))
  const paginaDe = (pagina: number, filas: HuerfanaBandeja[]) =>
    Math.min(Math.max(1, pagina), totalPaginas(filas))
  const porPagina = (filas: HuerfanaBandeja[], pagina: number) => {
    const actual = paginaDe(pagina, filas)
    return filas.slice((actual - 1) * POR_PAGINA_MARCAJES, actual * POR_PAGINA_MARCAJES)
  }

  const paginaId = paginaDe(paginaIdentificadas, identificadasFiltradas)
  const paginaPen = paginaDe(paginaPendientes, pendientesFiltradas)

  return (
    <div className="flex flex-col gap-4">
      <FiltrosBar activos={texto ? 1 : 0} onLimpiar={() => setBusqueda("")}>
        <FiltroBusqueda
          valor={busqueda}
          onCambiar={(valor) => {
            setBusqueda(valor)
            setPaginaIdentificadas(1)
            setPaginaPendientes(1)
          }}
          placeholder="Número o nombre del reloj…"
        />
        <p className="ml-auto text-[11px] text-muted-foreground">
          {huerfanas.length} {huerfanas.length === 1 ? "número" : "números"} · {sinLigar}{" "}
          checada{sinLigar === 1 ? "" : "s"} sin identificar · {asignadasPendientes} asignada
          {asignadasPendientes === 1 ? "" : "s"} pendiente{asignadasPendientes === 1 ? "" : "s"}
        </p>
      </FiltrosBar>

      <section aria-label="Empleados nuevos detectados (no identificados)" className="flex flex-col gap-2">
        <header className="flex flex-wrap items-baseline gap-2">
          <h3 className="text-[13.5px] font-semibold text-foreground">
            No identificados <span className="font-mono text-[11px] text-muted-foreground">{pendientes.length}</span>
          </h3>
          <p className="text-[11.5px] text-muted-foreground">
            Empleado nuevo que ya checó: el número no está en el padrón. Dale de alta con el número del
            reloj, asígnalo a alguien existente o ignóralo.
          </p>
        </header>
        <DataTable
          columnas={columnas("pendientes")}
          filas={porPagina(pendientesFiltradas, paginaPen)}
          obtenerId={(fila) => fila.empleado_dispositivo}
          onFilaClic={(fila) => setPanel(fila)}
          paginacion={{
            pagina: paginaPen,
            porPagina: POR_PAGINA_MARCAJES,
            total: pendientesFiltradas.length,
            onCambiar: setPaginaPendientes,
          }}
          vacio={
            texto
              ? { titulo: "Ningún número no identificado coincide", descripcion: "Prueba con otro número o con el nombre tecleado en el reloj." }
              : {
                  titulo: "Sin empleados nuevos detectados",
                  descripcion:
                    "Todos los números que checaron ya están en el padrón. Si alguien nuevo marca, aparecerá aquí como no identificado para darle de alta con el número del equipo.",
                }
          }
        />
      </section>

      <section aria-label="Números ya identificados en el padrón" className="flex flex-col gap-2">
        <header className="flex flex-wrap items-baseline gap-2">
          <h3 className="text-[13.5px] font-semibold text-foreground">
            Ya identificadas <span className="font-mono text-[11px] text-muted-foreground">{identificadas.length}</span>
          </h3>
          <p className="text-[11.5px] text-muted-foreground">
            El número ya está en el padrón: confirma (RN-5) y vincula sus checadas previas.
          </p>
        </header>
        <DataTable
          columnas={columnas("identificadas")}
          filas={porPagina(identificadasFiltradas, paginaId)}
          obtenerId={(fila) => fila.empleado_dispositivo}
          onFilaClic={(fila) => setPanel(fila)}
          paginacion={{
            pagina: paginaId,
            porPagina: POR_PAGINA_MARCAJES,
            total: identificadasFiltradas.length,
            onCambiar: setPaginaIdentificadas,
          }}
          vacio={
            texto
              ? { titulo: "Ningún número identificado coincide", descripcion: "Prueba con otro número o con el nombre tecleado en el reloj." }
              : {
                  titulo: "Sin números identificados pendientes",
                  descripcion:
                    "Cuando un número del reloj ya esté en el padrón y tenga checadas sin ligar, aparecerá aquí para vincularlas.",
                }
          }
        />
      </section>

      {panel && <PanelChecadasNumero huerfana={panel} onCerrar={() => setPanel(null)} />}

      {modal && (modal.tipo === "vincular" || modal.tipo === "asignar") && (
        <ModalVincular
          key={`${modal.tipo}-${modal.huerfana.empleado_dispositivo}`}
          huerfana={modal.huerfana}
          modo={modal.tipo}
          onCerrar={() => setModal(null)}
          onGuardado={(aviso) => {
            setModal(null)
            onRefrescar(aviso)
          }}
        />
      )}

      {modal?.tipo === "ignorar" && (
        <ModalIgnorar
          key={`ignorar-${modal.huerfana.empleado_dispositivo}`}
          huerfana={modal.huerfana}
          onCerrar={() => setModal(null)}
          onGuardado={(aviso) => {
            setModal(null)
            onRefrescar(aviso)
          }}
        />
      )}

      {modal?.tipo === "alta" && (
        <ModalEmpleado
          key={`alta-${modal.huerfana.empleado_dispositivo}`}
          modo="crear"
          empleado={null}
          centros={centros}
          areas={areas}
          propuestaNumero={propuestaNumero}
          sugerencia={{
            numero: modal.huerfana.empleado_dispositivo,
            nombre: modal.huerfana.nombre_dispositivo ?? "",
          }}
          onCerrar={() => setModal(null)}
          onGuardado={(aviso) => void cerrarAlta(aviso)}
        />
      )}
    </div>
  )
}
