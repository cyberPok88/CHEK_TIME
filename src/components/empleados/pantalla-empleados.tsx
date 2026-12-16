"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { DataTable } from "@/components/data-table/data-table"
import { ConfirmDialog } from "@/components/data-table/confirm-dialog"
import { Button } from "@/components/ui/button"
import { crearColumnasEmpleados } from "@/components/empleados/columnas-empleados"
import { FichaEmpleado } from "@/components/empleados/ficha-empleado"
import { FiltrosEmpleados } from "@/components/empleados/filtros-empleados"
import { ModalEmpleado } from "@/components/empleados/modal-empleado"
import { ModalVigencia } from "@/components/empleados/modal-vigencia"
import { PanelHuerfanas } from "@/components/empleados/panel-huerfanas"
import type { AccionVigencia } from "@/components/empleados/lista-vigencias"
import { archivarEmpleado, archivarVigencia, cambiarEstadoEmpleado } from "@/lib/actions/empleados"
import { vincularHuerfanas } from "@/lib/actions/marcajes"
import { useRegistrarAcciones } from "@/lib/stores/acciones-pagina-store"
import {
  FILTROS_EMPLEADO_VACIOS,
  type ContratoEmpleado,
  type DatosPantallaEmpleados,
  type EmpleadoLista,
  type EstadoLaboral,
  type FiltrosEmpleado,
  type SalarioEmpleado,
  type TipoVigencia,
} from "@/types/empleados"

/**
 * LA PANTALLA DEL PADRÓN — orquesta, no pinta.
 *
 * ⚠️ Regla 1 de la anatomía: aquí no hay formularios ni celdas. La tabla, los filtros, la ficha,
 *    los dos modales y la confirmación viven en su propio archivo; esta pantalla guarda el
 *    **estado de pantalla** y decide quién se abre.
 *
 * ⭐ La paginación es EN CLIENTE (plan T1): el padrón del piloto tiene decenas de personas y el
 *    `DataTable` migra a servidor sin tocarse el día que deje de caber.
 *
 * ⚠️ Toda mutación termina en `router.refresh()`: el servidor relee bajo RLS y la pantalla nunca
 *    pinta un estado que la base no confirmó.
 */

const POR_PAGINA = 25

/** Lo que hay que confirmar antes de ejecutar. */
type Pendiente =
  | { tipo: "baja"; empleado: EmpleadoLista }
  | { tipo: "archivar"; empleado: EmpleadoLista }
  | { tipo: "vigencia"; tipoVigencia: TipoVigencia; fila: ContratoEmpleado | SalarioEmpleado }
  | null

export function PantallaEmpleados({ datos }: { datos: DatosPantallaEmpleados }) {
  const router = useRouter()

  const [filtros, setFiltros] = useState<FiltrosEmpleado>(FILTROS_EMPLEADO_VACIOS)
  const [pagina, setPagina] = useState(1)
  const [abierto, setAbierto] = useState<string | null>(null)
  const [modal, setModal] = useState<"crear" | "editar" | null>(null)
  /** Cuando el alta nace de una checada sin identificar, el número lo manda el reloj. */
  const [sugerencia, setSugerencia] = useState<{ numero: string; nombre: string } | null>(null)
  const [vigencia, setVigencia] = useState<{
    tipo: TipoVigencia
    modo: "crear" | "cerrar"
    fila: ContratoEmpleado | SalarioEmpleado | null
  } | null>(null)
  const [pendiente, setPendiente] = useState<Pendiente>(null)
  const [ejecutando, setEjecutando] = useState(false)

  const empleadoAbierto = datos.empleados.find((fila) => fila.id === abierto) ?? null
  const empleadoEditado = modal === "editar" ? empleadoAbierto : null

  const filtrados = useMemo(() => {
    const texto = filtros.busqueda.trim().toLowerCase()

    return datos.empleados.filter((fila) => {
      if (texto) {
        const heno = `${fila.nombre_completo} ${fila.numero_empleado}`.toLowerCase()
        if (!heno.includes(texto)) return false
      }
      if (filtros.centro && fila.id_centro !== filtros.centro) return false
      if (filtros.area && fila.id_area !== filtros.area) return false
      if (filtros.estado && fila.estado !== filtros.estado) return false
      return true
    })
  }, [datos.empleados, filtros])

  const activos = (filtros.busqueda ? 1 : 0) + (filtros.centro ? 1 : 0) + (filtros.area ? 1 : 0) + (filtros.estado ? 1 : 0)
  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA))
  const paginaActual = Math.min(pagina, totalPaginas)
  const visibles = filtrados.slice((paginaActual - 1) * POR_PAGINA, paginaActual * POR_PAGINA)

  const refrescar = (aviso: string) => {
    toast.success(aviso)
    router.refresh()
  }

  const columnas = crearColumnasEmpleados({
    onVerFicha: (empleado) => setAbierto(empleado.id),
    onEditar: (empleado) => {
      setAbierto(empleado.id)
      setModal("editar")
    },
    onCambiarEstado: (empleado, estado) => {
      if (estado === "baja") {
        setPendiente({ tipo: "baja", empleado })
        return
      }
      ejecutarCambioEstado(empleado, estado)
    },
    onArchivar: (empleado) => setPendiente({ tipo: "archivar", empleado }),
    puedeEditar: datos.permisos.editar,
  })

  // La barra del Shell la enciende la pantalla (0.8 P5).
  //
  // ⚠️ **NO se registra «Nuevo empleado»** (decisión del dueño, 14 Dic 2026): el alta normal ya
  //    no es un botón de la barra — el proceso es **enrolar en el reloj y confirmar el alta** que
  //    la superficie 7 propone. La barra conserva «Editar», que sólo tiene sentido con una ficha
  //    abierta: se OCULTA, no se apaga — un botón gris que no aplica es ruido.
  useRegistrarAcciones([
    {
      id: "editar",
      label: "Editar datos",
      variant: "outline",
      oculta: !empleadoAbierto || !datos.permisos.editar,
      onEjecutar: () => setModal("editar"),
    },
  ])

  const ejecutarCambioEstado = async (empleado: EmpleadoLista, estado: EstadoLaboral) => {
    setEjecutando(true)
    const resultado = await cambiarEstadoEmpleado({ id: empleado.id, estado })
    setEjecutando(false)
    setPendiente(null)

    if (!resultado.ok) {
      toast.error(resultado.error)
      return
    }

    refrescar(resultado.aviso)
  }

  const ejecutarArchivar = async (empleado: EmpleadoLista) => {
    setEjecutando(true)
    const resultado = await archivarEmpleado({ id: empleado.id, archivar: !empleado.es_archivado })
    setEjecutando(false)
    setPendiente(null)

    if (!resultado.ok) {
      toast.error(resultado.error)
      return
    }

    refrescar(resultado.aviso)
  }

  const ejecutarArchivarVigencia = async (
    tipoVigencia: TipoVigencia,
    fila: ContratoEmpleado | SalarioEmpleado,
  ) => {
    setEjecutando(true)
    const resultado = await archivarVigencia({
      tipo: tipoVigencia,
      id: fila.id,
      archivar: !fila.es_archivado,
    })
    setEjecutando(false)
    setPendiente(null)

    if (!resultado.ok) {
      toast.error(resultado.error)
      return
    }

    refrescar(resultado.aviso)
  }

  const accionVigencia = (
    tipoVigencia: TipoVigencia,
    accion: AccionVigencia,
    fila: ContratoEmpleado | SalarioEmpleado,
  ) => {
    if (accion === "cerrar") {
      setVigencia({ tipo: tipoVigencia, modo: "cerrar", fila })
      return
    }

    if (accion === "archivar") {
      setPendiente({ tipo: "vigencia", tipoVigencia, fila })
      return
    }

    // Restaurar no destruye nada: no pide confirmación.
    void ejecutarArchivarVigencia(tipoVigencia, fila)
  }

  return (
    // ⚠️ El Shell monta `<main className="min-w-0 flex-1">` SIN padding (0.6): cada pantalla
    //    decide el suyo. Sin este `px`, la tabla y el aviso quedaban pegados al sidebar.
    <div className="flex flex-col gap-4 px-4 pb-6 sm:px-6">
      {/* El alta tiene UN lugar: la superficie 7 (personas del reloj sin padrón). No hay botón
          «Nuevo empleado» en la barra porque el proceso no es manual: se enrola en el equipo y la
          app propone el alta. La ÚNICA excepción es el padrón vacío — el arranque, donde todavía
          no hay nada que detectar— y se resuelve aquí, no en la barra. */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[19px] font-bold tracking-[-0.02em]">Empleados</h1>
          <p className="text-[12.5px] text-muted-foreground">
            {datos.empleados.length === 0
              ? "El padrón está vacío. Cuando alguien marque en el reloj aparecerá aquí para darlo de alta; si aún no hay equipo, puedes empezar a mano."
              : `${datos.empleados.length} ${datos.empleados.length === 1 ? "persona" : "personas"} en el padrón · ${datos.empleados.filter((fila) => fila.jornada_vigente_min === null && fila.estado !== "baja").length} sin contrato vigente`}
          </p>
        </div>
        {datos.empleados.length === 0 && datos.permisos.crear && (
          <Button variant="outline" size="sm" onClick={() => setModal("crear")}>
            Dar de alta la primera persona
          </Button>
        )}
      </div>

      <FiltrosEmpleados
        filtros={filtros}
        onCambiar={(siguientes) => {
          setFiltros(siguientes)
          setPagina(1)
        }}
        centros={datos.centros}
        areas={datos.areas}
        activos={activos}
      />

      {/* Superficie 7 (canon): el reloj ya manda checadas de gente que no está en el padrón.
          La app lo dice y propone el alta con el número del equipo. El alta que nace aquí
          liga lo ya marcado y materializa sus marcajes (vincularHuerfanas, 1.3 · RN-6). */}
      <PanelHuerfanas
        huerfanas={datos.huerfanas}
        numerosEnPadron={datos.empleados.map((fila) => fila.numero_empleado)}
        puedeCrear={datos.permisos.crear}
        onDarDeAlta={(numero, nombre) => {
          setSugerencia({ numero, nombre })
          setModal("crear")
        }}
      />

      <DataTable
        columnas={columnas}
        filas={visibles}
        obtenerId={(fila) => fila.id}
        onFilaClic={(fila) => setAbierto(fila.id)}
        paginacion={{
          pagina: paginaActual,
          porPagina: POR_PAGINA,
          total: filtrados.length,
          onCambiar: setPagina,
        }}
        vacio={
          datos.empleados.length === 0
            ? {
                titulo: "El padrón está vacío",
                descripcion: "Da de alta a la primera persona para poder programarle turno y calcularle la jornada.",
              }
            : {
                titulo: "Ningún empleado coincide",
                descripcion: "Prueba con otro texto o quita alguno de los filtros.",
              }
        }
      />

      {empleadoAbierto && (
        <FichaEmpleado
          key={empleadoAbierto.id}
          empleado={empleadoAbierto}
          contratos={datos.contratos[empleadoAbierto.id] ?? []}
          salarios={datos.salarios[empleadoAbierto.id] ?? []}
          cuenta={datos.cuentas[empleadoAbierto.id] ?? null}
          cuentasLibres={datos.cuentas_libres}
          roles={datos.roles}
          permisos={datos.permisos}
          veImportes={datos.ve_importes}
          onCerrar={() => setAbierto(null)}
          onEditar={() => setModal("editar")}
          onNuevaVigencia={(tipo) => setVigencia({ tipo, modo: "crear", fila: null })}
          onAccionVigencia={accionVigencia}
          onCuentaCambiada={refrescar}
        />
      )}

      {modal && (
        <ModalEmpleado
          key={`${modal}-${empleadoEditado?.id ?? sugerencia?.numero ?? "nuevo"}`}
          modo={modal}
          empleado={empleadoEditado}
          centros={datos.centros}
          areas={datos.areas}
          propuestaNumero={datos.propuesta_numero}
          sugerencia={sugerencia}
          onCerrar={() => {
            setModal(null)
            setSugerencia(null)
          }}
          onGuardado={(aviso) => {
            const numero = sugerencia?.numero ?? null
            setModal(null)
            setSugerencia(null)
            // 1.3 (RN-6): el alta que nace de una checada huérfana liga TODAS las checadas
            // previas del número y materializa sus marcajes en la misma transacción.
            if (!numero) {
              refrescar(aviso)
              return
            }
            void (async () => {
              const vinculacion = await vincularHuerfanas({
                numero,
                origen: "alta",
                confirmado: true,
              })
              if (!vinculacion.ok) {
                toast.error(vinculacion.error)
                refrescar(aviso)
                return
              }
              refrescar(`${aviso} ${vinculacion.aviso}`)
            })()
          }}
        />
      )}

      {vigencia && (
        <ModalVigencia
          key={`${vigencia.tipo}-${vigencia.modo}-${vigencia.fila?.id ?? "nueva"}`}
          tipo={vigencia.tipo}
          modo={vigencia.modo}
          empleado={empleadoAbierto ?? { nombre_completo: "", numero_empleado: "" }}
          reglas={datos.reglas}
          vigencia={vigencia.fila}
          onCerrar={() => setVigencia(null)}
          onGuardado={(aviso) => {
            setVigencia(null)
            refrescar(aviso)
          }}
        />
      )}

      <ConfirmDialog
        abierto={pendiente !== null}
        peligroso
        cargando={ejecutando}
        titulo={
          pendiente?.tipo === "baja"
            ? `¿Dar de baja a ${pendiente.empleado.nombre_completo}?`
            : pendiente?.tipo === "archivar"
              ? `¿Archivar la ficha de ${pendiente.empleado.nombre_completo}?`
              : "¿Archivar esta vigencia?"
        }
        descripcion={
          pendiente?.tipo === "baja"
            ? "La baja es definitiva y sella la fecha de hoy. Un reingreso se captura como un alta nueva."
            : pendiente?.tipo === "archivar"
              ? "Sale de las listas y del reloj: sus checadas quedarán sin identificar. La baja es otra cosa."
              : "Libera el rango para capturar otra vigencia. El dato no se borra."
        }
        textoConfirmar={
          pendiente?.tipo === "baja"
            ? "Dar de baja"
            : pendiente?.tipo === "archivar"
              ? "Archivar"
              : "Archivar vigencia"
        }
        onConfirmar={() => {
          if (pendiente?.tipo === "baja") {
            void ejecutarCambioEstado(pendiente.empleado, "baja")
            return
          }
          if (pendiente?.tipo === "archivar") {
            void ejecutarArchivar(pendiente.empleado)
            return
          }
          if (pendiente?.tipo === "vigencia") {
            void ejecutarArchivarVigencia(pendiente.tipoVigencia, pendiente.fila)
          }
        }}
        onCancelar={() => {
          if (!ejecutando) setPendiente(null)
        }}
      />
    </div>
  )
}
