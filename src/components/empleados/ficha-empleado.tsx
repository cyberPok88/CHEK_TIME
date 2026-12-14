"use client"

import { useEffect } from "react"
import { useState } from "react"

import { Pildora, type TonoPildora } from "@/components/data-table/celdas/pildora"
import { Button } from "@/components/ui/button"
import { TiraPestanas, type PestanaSeccion } from "@/components/ui/tira-pestanas"
import { ListaVigencias, type AccionVigencia } from "@/components/empleados/lista-vigencias"
import { PanelCuenta } from "@/components/empleados/panel-cuenta"
import {
  ETIQUETA_ESTADO,
  contratoDeHoy,
  fechaCorta,
  hoyEnMexico,
  type ContratoEmpleado,
  type CuentaEmpleado,
  type CuentaLibre,
  type EmpleadoFicha,
  type EstadoEmpleado,
  type PermisosEmpleados,
  type SalarioEmpleado,
  type TipoVigencia,
} from "@/types/empleados"
import type { RolOpcion } from "@/types/usuarios"
import { cn } from "@/lib/utils"

/**
 * LA FICHA DEL EMPLEADO — un panel lateral con sus secciones.
 *
 * ⚠️ Es un PANEL y no una ruta (M2): el expediente se lee sobre la lista, sin perder el
 *    lugar. `?empleado=<id>` la abre desde fuera.
 *
 * ⭐ La píldora de estado usa CUATRO tonos distintos: `baja` (terminal) y `archivado`
 *    (corrección de captura) no pueden verse igual — significan cosas opuestas.
 *
 * ⚠️ La pestaña **Salario** se muestra aunque el rol no pueda ver importes: ocultarla haría
 *    creer que la persona no tiene salario. Se pinta el vacío **con su motivo** (M4).
 */

const TONO: Record<EstadoEmpleado, TonoPildora> = {
  activo: "exito",
  suspendido: "aviso",
  baja: "peligro",
  archivado: "neutro",
}

export function FichaEmpleado({
  empleado,
  contratos,
  salarios,
  cuenta,
  cuentasLibres,
  roles,
  permisos,
  veImportes,
  onCerrar,
  onEditar,
  onNuevaVigencia,
  onAccionVigencia,
  onCuentaCambiada,
}: {
  empleado: EmpleadoFicha
  contratos: ContratoEmpleado[]
  salarios: SalarioEmpleado[]
  /** La cuenta del sistema ligada, si existe. */
  cuenta: CuentaEmpleado | null
  /** Cuentas de la empresa sin persona ligada: candidatas en la pestaña Cuenta. */
  cuentasLibres: CuentaLibre[]
  roles: RolOpcion[]
  permisos: PermisosEmpleados
  /** ¿El rol puede ver importes? Sin esto, «no hay» y «no puedes verlo» se confunden. */
  veImportes: boolean
  onCerrar: () => void
  onEditar: () => void
  onNuevaVigencia: (tipo: TipoVigencia) => void
  onAccionVigencia: (
    tipo: TipoVigencia,
    accion: AccionVigencia,
    fila: ContratoEmpleado | SalarioEmpleado,
  ) => void
  /** La pestaña Cuenta avisa para que el contenedor relea bajo RLS. */
  onCuentaCambiada: (aviso: string) => void
}) {
  const [pestana, setPestana] = useState("datos")

  useEffect(() => {
    const alTeclear = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") onCerrar()
    }

    document.addEventListener("keydown", alTeclear)
    return () => document.removeEventListener("keydown", alTeclear)
  }, [onCerrar])

  const vigente = contratoDeHoy(contratos)
  const salarioVigente = salarios.find(
    (fila) =>
      !fila.es_archivado &&
      fila.vigente_desde <= hoyEnMexico() &&
      (fila.vigente_hasta === null || fila.vigente_hasta >= hoyEnMexico()),
  )

  const secciones: PestanaSeccion[] = [
    { valor: "datos", etiqueta: "Datos" },
    { valor: "contrato", etiqueta: "Contrato", cuenta: contratos.length },
    { valor: "salario", etiqueta: "Salario", cuenta: salarios.length },
    { valor: "cuenta", etiqueta: "Cuenta" },
  ]

  const motivoEditar = permisos.editar ? undefined : "Tu rol no edita el padrón"

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-foreground/55 backdrop-blur-[1.5px]"
      onClick={onCerrar}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="ficha-titulo"
        onClick={(evento) => evento.stopPropagation()}
        className="flex h-full w-full max-w-[520px] flex-col border-l border-border bg-surface-overlay shadow-2xl"
      >
        <header className="flex flex-col gap-1.5 border-b border-border px-4 py-3">
          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-primary" />
            Personal
          </div>
          <div className="flex items-center gap-2">
            <h2 id="ficha-titulo" className="text-base font-bold tracking-[-0.01em]">
              {empleado.nombre_completo}
            </h2>
            <Pildora tono={TONO[empleado.estado]}>{ETIQUETA_ESTADO[empleado.estado]}</Pildora>
            <span className="ml-auto">
              <Button variant="ghost" size="sm" onClick={onCerrar} aria-label="Cerrar la ficha">
                ✕
              </Button>
            </span>
          </div>
          <p className="text-[12.5px] text-muted-foreground">
            Número <span className="font-mono tabular-nums">{empleado.numero_empleado}</span> ·{" "}
            {empleado.centro_nombre}
            {empleado.area_nombre ? ` · ${empleado.area_nombre}` : ""} · ingreso{" "}
            {fechaCorta(empleado.fecha_ingreso)}
          </p>
        </header>

        <TiraPestanas
          pestanas={secciones}
          valor={pestana}
          onCambiar={setPestana}
          etiqueta={`Secciones de ${empleado.nombre_completo}`}
          className="px-1"
        />

        <div className="flex-1 overflow-y-auto px-4 py-4">
          {pestana === "datos" && (
            <div className="flex flex-col gap-4">
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
                <Dato etiqueta="Nombre" valor={empleado.nombre} />
                <Dato etiqueta="Apellidos" valor={`${empleado.apellido_paterno}${empleado.apellido_materno ? ` ${empleado.apellido_materno}` : ""}`} />
                <Dato etiqueta="CURP" valor={empleado.curp ?? "—"} mono />
                <Dato etiqueta="RFC" valor={empleado.rfc ?? "—"} mono />
                <Dato etiqueta="NSS" valor={empleado.nss ?? "—"} mono />
                <Dato etiqueta="Fecha de ingreso" valor={fechaCorta(empleado.fecha_ingreso)} />
                <Dato etiqueta="Centro" valor={empleado.centro_nombre} />
                <Dato etiqueta="Área" valor={empleado.area_nombre ?? "Sin área"} />
                {empleado.fecha_baja && (
                  <Dato etiqueta="Fecha de baja" valor={fechaCorta(empleado.fecha_baja)} />
                )}
              </dl>

              <div className="flex flex-col gap-1.5">
                <span className="font-mono text-[10.5px] uppercase tracking-[0.09em] text-muted-foreground">
                  Número de empleado
                </span>
                <div className="flex h-9 max-w-[200px] items-center gap-2 rounded-md border border-dashed border-border bg-surface-2 px-3 font-mono text-sm tabular-nums text-muted-foreground">
                  <span aria-hidden>🔒</span>
                  {empleado.numero_empleado}
                </div>
                <span className="text-[11.5px] text-muted-foreground">
                  No cambia: es la llave con la que el reloj la reconoce.
                </span>
              </div>
            </div>
          )}

          {pestana === "contrato" && (
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <p className="text-[12px] text-muted-foreground">
                  {vigente
                    ? "La jornada declarada es la base del cálculo."
                    : "Sin contrato vigente: su jornada no se puede calcular."}
                </p>
                <span className="ml-auto">
                  <Button
                    size="sm"
                    onClick={() => onNuevaVigencia("contrato")}
                    disabled={!permisos.editar}
                    title={motivoEditar ?? "Capturar una jornada con vigencia"}
                  >
                    + Nuevo contrato
                  </Button>
                </span>
              </div>
              <ListaVigencias
                tipo="contrato"
                vigente={vigente}
                historico={contratos.filter((fila) => fila.id !== vigente?.id)}
                puedeEditar={permisos.editar}
                onAccion={(accion, fila) => onAccionVigencia("contrato", accion, fila)}
              />
            </div>
          )}

          {pestana === "salario" && (
            <div className="flex flex-col gap-3">
              {veImportes ? (
                <>
                  <div className="flex items-center gap-2">
                    <p className="text-[12px] text-muted-foreground">
                      {salarioVigente
                        ? "El importe viaja a las exportaciones sólo si no es confidencial."
                        : "Sin salario vigente."}
                    </p>
                    <span className="ml-auto">
                      <Button
                        size="sm"
                        onClick={() => onNuevaVigencia("salario")}
                        disabled={!permisos.editar}
                        title={motivoEditar ?? "Capturar un salario con vigencia"}
                      >
                        + Nuevo salario
                      </Button>
                    </span>
                  </div>
                  <ListaVigencias
                    tipo="salario"
                    vigente={salarioVigente ?? null}
                    historico={salarios.filter((fila) => fila.id !== salarioVigente?.id)}
                    puedeEditar={permisos.editar}
                    onAccion={(accion, fila) => onAccionVigencia("salario", accion, fila)}
                  />
                </>
              ) : (
                <div className="flex min-h-[120px] flex-col items-center justify-center gap-1.5 rounded-md border border-dashed border-border bg-surface px-4 py-6 text-center">
                  <span aria-hidden className="text-lg">
                    🔒
                  </span>
                  <p className="text-[13px] text-muted-foreground">
                    Tu rol no puede ver importes.
                  </p>
                  <p className="text-[11.5px] text-muted-foreground/80">
                    Pídeselo a un administrador. Que no veas el importe no significa que no exista.
                  </p>
                </div>
              )}
            </div>
          )}

          {pestana === "cuenta" && (
            <PanelCuenta
              empleado={empleado}
              cuenta={cuenta}
              cuentasLibres={cuentasLibres}
              roles={roles}
              puedeLigar={permisos.ligarCuenta}
              onCambio={onCuentaCambiada}
            />
          )}
        </div>

        <footer className="flex items-center justify-end gap-2 border-t border-border px-4 py-3">
          <Button variant="outline" onClick={onCerrar}>
            Cerrar
          </Button>
          <Button
            size="lg"
            onClick={onEditar}
            disabled={!permisos.editar}
            title={motivoEditar}
          >
            Editar datos
          </Button>
        </footer>
      </aside>
    </div>
  )
}

/** Un par etiqueta/valor de la rejilla de datos. */
function Dato({ etiqueta, valor, mono }: { etiqueta: string; valor: string; mono?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className="font-mono text-[10.5px] uppercase tracking-[0.09em] text-muted-foreground">
        {etiqueta}
      </span>
      <span className={cn("truncate text-sm", mono && "font-mono tabular-nums")}>{valor}</span>
    </div>
  )
}
