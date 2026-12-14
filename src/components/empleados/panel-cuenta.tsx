"use client"

import { useState } from "react"

import { Pildora } from "@/components/data-table/celdas/pildora"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { crearCuentaEmpleado, vincularEmpleado } from "@/lib/actions/empleados"
import { ALCANCES, type RolOpcion } from "@/types/usuarios"
import type { AlcanceDatos } from "@/types/auth"
import type { CuentaEmpleado, CuentaLibre, EmpleadoFicha } from "@/types/empleados"
import { cn } from "@/lib/utils"

/**
 * LA PESTAÑA CUENTA — el enchufe E1, en su única cara honesta.
 *
 * 🔴 SÓLO UN ADMINISTRADOR LIGA CUENTAS, y no es una decisión de la pantalla: la base lo
 *    exige (`fn_proteger_columnas_usuario` protege `usuarios.id_empleado` con `editar` en
 *    `/dashboard/seguridad`). A RH se le muestran los botones **apagados con su motivo** —
 *    un botón que siempre falla en silencio es peor que uno apagado que explica—.
 *
 * ⭐ Crear la cuenta es **emitir una invitación** con el `idEmpleado` ya puesto: el perfil
 *    nace ligado (`fn_crear_perfil_usuario`, contrato de la 0.9). El enlace se muestra **una
 *    vez** para copiarlo, porque la invitación es la prueba de que el buzón existe.
 *
 * ⚠️ Ligar cambia lo que la cuenta PUEDE VER: con alcance «propios», `puede_ver_empleado()`
 *    resuelve por `usuarios.id_empleado`. No es una columna decorativa.
 */

const ETIQUETA = "font-mono text-[10.5px] uppercase tracking-[0.09em] text-muted-foreground"
const AYUDA = "text-[11.5px] text-muted-foreground"

const CLASE_CAMPO =
  "w-full rounded-md border border-border bg-surface px-3 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"

export function PanelCuenta({
  empleado,
  cuenta,
  cuentasLibres,
  roles,
  puedeLigar,
  onCambio,
}: {
  empleado: EmpleadoFicha
  /** La cuenta ya ligada, si existe. */
  cuenta: CuentaEmpleado | null
  cuentasLibres: CuentaLibre[]
  roles: RolOpcion[]
  /** `editar` en /dashboard/seguridad: lo que la base exige para tocar `id_empleado`. */
  puedeLigar: boolean
  onCambio: (aviso: string) => void
}) {
  const [modo, setModo] = useState<"ver" | "crear" | "ligar">("ver")
  const [email, setEmail] = useState("")
  const [idRol, setIdRol] = useState(() => roles.find((rol) => rol.clave === "trabajador")?.id ?? "")
  const [alcance, setAlcance] = useState<AlcanceDatos>("propios")
  const [idUsuario, setIdUsuario] = useState("")
  const [enlace, setEnlace] = useState("")
  const [error, setError] = useState("")
  const [guardando, setGuardando] = useState(false)

  const motivo = puedeLigar
    ? undefined
    : "Sólo un administrador liga cuentas: la base lo exige."

  const crear = async () => {
    if (guardando) return
    setError("")
    setGuardando(true)

    const resultado = await crearCuentaEmpleado({
      id_empleado: empleado.id,
      email,
      id_rol: idRol,
      alcance,
    })

    setGuardando(false)

    if (!resultado.ok) {
      setError(resultado.error)
      return
    }

    // El enlace se queda en pantalla: cerrar el panel no puede perderlo.
    setEnlace(resultado.data.enlace)
    setModo("ver")
    onCambio("Invitación emitida: copia el enlace y mándalo a la persona.")
  }

  const ligar = async () => {
    if (guardando || !idUsuario) return
    setError("")
    setGuardando(true)

    const resultado = await vincularEmpleado({ id_usuario: idUsuario, id_empleado: empleado.id })

    setGuardando(false)

    if (!resultado.ok) {
      setError(resultado.error)
      return
    }

    setModo("ver")
    setIdUsuario("")
    onCambio(resultado.aviso)
  }

  const desligar = async () => {
    if (guardando || !cuenta) return
    setError("")
    setGuardando(true)

    const resultado = await vincularEmpleado({ id_usuario: cuenta.id_usuario, id_empleado: null })

    setGuardando(false)

    if (!resultado.ok) {
      setError(resultado.error)
      return
    }

    onCambio(resultado.aviso)
  }

  return (
    <div className="flex flex-col gap-3">
      {cuenta ? (
        <div className="overflow-hidden rounded-md border border-border">
          <div className="flex items-center gap-2 border-b border-border bg-surface-2 px-3 py-2">
            <span className="truncate text-[13px] font-semibold">{cuenta.email}</span>
            <Pildora tono={cuenta.es_archivado || !cuenta.es_activo ? "neutro" : "exito"}>
              {cuenta.es_archivado ? "Archivada" : cuenta.es_activo ? "Activa" : "Inactiva"}
            </Pildora>
            <span className="ml-auto text-[11.5px] text-muted-foreground">{cuenta.rol_nombre}</span>
          </div>
          <div className="flex items-center gap-2 px-3 py-2">
            <p className="text-[11.5px] text-muted-foreground">
              Con alcance «solo lo propio» esta cuenta ve únicamente su ficha y sus marcajes.
            </p>
            <span className="ml-auto">
              <Button
                size="sm"
                variant="outline"
                onClick={desligar}
                disabled={!puedeLigar || guardando}
                title={motivo ?? "Quitar la liga (la cuenta sigue existiendo)"}
              >
                Desligar
              </Button>
            </span>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-start gap-2 rounded-md border border-dashed border-border bg-surface px-3 py-3">
          <p className="text-[13px] text-muted-foreground">Sin cuenta ligada.</p>
          <div className="flex flex-wrap gap-1.5">
            <Button
              size="sm"
              onClick={() => setModo("crear")}
              disabled={!puedeLigar || modo === "crear"}
              title={motivo ?? "Invitar a la persona a crear su cuenta"}
            >
              Crear cuenta
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setModo("ligar")}
              disabled={!puedeLigar || modo === "ligar" || cuentasLibres.length === 0}
              title={
                motivo ??
                (cuentasLibres.length === 0
                  ? "No hay cuentas sin persona ligada en tu empresa"
                  : "Ligar una cuenta que ya existe")
              }
            >
              Ligar una cuenta existente
            </Button>
          </div>
          {!puedeLigar && <p className={cn(AYUDA, "text-muted-foreground")}>🔒 {motivo}</p>}
        </div>
      )}

      {modo === "crear" && (
        <div className="flex flex-col gap-3 rounded-md border border-border bg-surface px-3 py-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="cuenta-email" className={ETIQUETA}>
              Correo de la persona <span className="text-destructive">*</span>
            </label>
            <Input
              id="cuenta-email"
              type="email"
              value={email}
              onChange={(evento) => setEmail(evento.target.value)}
              placeholder="nombre@empresa.mx"
              aria-describedby="cuenta-email-ayuda"
            />
            <span id="cuenta-email-ayuda" className={AYUDA}>
              Ahí llega el enlace. La cuenta nace ligada a esta ficha.
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="cuenta-rol" className={ETIQUETA}>
                Rol <span className="text-destructive">*</span>
              </label>
              <select
                id="cuenta-rol"
                value={idRol}
                onChange={(evento) => setIdRol(evento.target.value)}
                className={cn(CLASE_CAMPO, "h-9")}
              >
                <option value="">Elige un rol</option>
                {roles.map((rol) => (
                  <option key={rol.id} value={rol.id}>
                    {rol.nombre}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="cuenta-alcance" className={ETIQUETA}>
                Alcance
              </label>
              <select
                id="cuenta-alcance"
                value={alcance}
                onChange={(evento) => setAlcance(evento.target.value as AlcanceDatos)}
                className={cn(CLASE_CAMPO, "h-9")}
              >
                {ALCANCES.map((opcion) => (
                  <option key={opcion.valor} value={opcion.valor}>
                    {opcion.etiqueta}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={() => setModo("ver")} disabled={guardando}>
              Cancelar
            </Button>
            <Button size="sm" onClick={crear} disabled={guardando || !email || !idRol}>
              {guardando && <Spinner className="mr-2 h-3.5 w-3.5" />}
              {guardando ? "Emitiendo…" : "Emitir invitación"}
            </Button>
          </div>
        </div>
      )}

      {modo === "ligar" && (
        <div className="flex flex-col gap-3 rounded-md border border-border bg-surface px-3 py-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="cuenta-ligar" className={ETIQUETA}>
              Cuenta sin persona ligada
            </label>
            <select
              id="cuenta-ligar"
              value={idUsuario}
              onChange={(evento) => setIdUsuario(evento.target.value)}
              className={cn(CLASE_CAMPO, "h-9")}
            >
              <option value="">Elige una cuenta</option>
              {cuentasLibres.map((libre) => (
                <option key={libre.id_usuario} value={libre.id_usuario}>
                  {libre.email} · {libre.rol_nombre}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={() => setModo("ver")} disabled={guardando}>
              Cancelar
            </Button>
            <Button size="sm" onClick={ligar} disabled={guardando || !idUsuario}>
              {guardando && <Spinner className="mr-2 h-3.5 w-3.5" />}
              {guardando ? "Ligando…" : "Ligar cuenta"}
            </Button>
          </div>
        </div>
      )}

      {enlace !== "" && (
        <div className="flex flex-col gap-1.5 rounded-md border border-border bg-surface-2 px-3 py-2">
          <span className={ETIQUETA}>Enlace de la invitación</span>
          <div className="flex gap-1.5">
            <Input readOnly value={enlace} className="font-mono text-[11.5px]" />
            <Button
              size="sm"
              variant="outline"
              onClick={() => navigator.clipboard.writeText(enlace)}
              title="Copiar el enlace"
            >
              Copiar
            </Button>
          </div>
          <span className={AYUDA}>
            Se muestra una vez. La persona lo abre y crea su cuenta; queda ligada a esta ficha.
          </span>
        </div>
      )}

      {error !== "" && (
        <p
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive-bg px-3 py-2 text-[12.5px] text-destructive"
        >
          {error}
        </p>
      )}
    </div>
  )
}
