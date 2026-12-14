"use client"

import { useEffect, useMemo, useState } from "react"
import { Check, Copy, Mail, UserPlus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { ALCANCES, type AreaOpcion, type CentroOpcion, type EmpleadoOpcion, type EntradaInvitar, type RolOpcion } from "@/types/usuarios"
import { invitarUsuario } from "@/lib/actions/usuarios"
import type { AlcanceDatos } from "@/types/auth"

/**
 * ALTA = INVITACIÓN. Dos estados, un modal.
 *
 * ⚠️ El enlace se muestra UNA sola vez y no se puede recuperar: si se cierra, se
 *    regenera con «Reenviar». El token no se guarda en la base, sólo su hash.
 *
 * ⚠️ Las opciones imposibles se DESHABILITAN con su motivo, no se ocultan: quien busca
 *    «por área» y no la encuentra no sabría si es un fallo del producto.
 */
export function ModalInvitar({
  abierto,
  onCerrar,
  roles,
  centros,
  areas,
  empleados,
  onCreada,
}: {
  abierto: boolean
  onCerrar: () => void
  roles: RolOpcion[]
  centros: CentroOpcion[]
  areas: AreaOpcion[]
  empleados: EmpleadoOpcion[]
  onCreada: () => void
}) {
  const [paso, setPaso] = useState<"captura" | "enlace">("captura")
  const [email, setEmail] = useState("")
  const [idRol, setIdRol] = useState("")
  const [alcance, setAlcance] = useState<AlcanceDatos>("todos")
  const [idCentro, setIdCentro] = useState("")
  const [idArea, setIdArea] = useState("")
  const [idEmpleado, setIdEmpleado] = useState("")
  const [error, setError] = useState("")
  const [enlace, setEnlace] = useState("")
  const [cargando, setCargando] = useState(false)
  const [copiado, setCopiado] = useState(false)

  const rolElegido = useMemo(() => roles.find((rol) => rol.id === idRol), [roles, idRol])

  const sinAreas = areas.length === 0
  const sinEmpleados = empleados.length === 0
  const sinCentros = centros.length === 0

  // El rol propone su alcance; el usuario puede sobrescribirlo.
  useEffect(() => {
    if (rolElegido) setAlcance(rolElegido.alcance_datos)
  }, [rolElegido])

  useEffect(() => {
    if (!abierto) return
    const alTeclear = (evento: KeyboardEvent) => {
      if (evento.key === "Escape" && !cargando) onCerrar()
    }
    document.addEventListener("keydown", alTeclear)
    return () => document.removeEventListener("keydown", alTeclear)
  }, [abierto, cargando, onCerrar])

  const reiniciar = () => {
    setPaso("captura")
    setEmail("")
    setIdRol("")
    setAlcance("todos")
    setIdCentro("")
    setIdArea("")
    setIdEmpleado("")
    setError("")
    setEnlace("")
    setCopiado(false)
  }

  const cerrar = () => {
    onCerrar()
    reiniciar()
  }

  const generar = async () => {
    setError("")
    setCargando(true)

    const entrada: EntradaInvitar = {
      email,
      idRol,
      alcance,
      idCentro: alcance === "centro" ? idCentro : idCentro || null,
      idArea: alcance === "area" ? idArea : null,
      idEmpleado: alcance === "propios" ? idEmpleado : null,
    }

    const resultado = await invitarUsuario(entrada)
    setCargando(false)

    if (!resultado.ok) {
      setError(resultado.error)
      return
    }

    setEnlace(resultado.data.enlace)
    setPaso("enlace")
    onCreada()
  }

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(enlace)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 1800)
    } catch {
      setError("No se pudo copiar: selecciona el enlace y cópialo a mano.")
    }
  }

  if (!abierto) return null

  const claseCampo =
    "h-9 w-full rounded-md border border-border bg-surface px-2 text-sm text-foreground outline-none transition-colors focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/30"

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4"
      onClick={() => !cargando && cerrar()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="invitar-titulo"
        className="w-full max-w-md overflow-hidden rounded-lg border border-border bg-surface-raised shadow-xl"
        onClick={(evento) => evento.stopPropagation()}
      >
        <header className="border-b border-border px-4 py-3">
          <h2 id="invitar-titulo" className="text-sm font-semibold">
            {paso === "captura" ? "Invitar a una persona" : "Enlace de invitación"}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {paso === "captura"
              ? "Se genera un enlace de un solo uso. Tú lo mandas; la persona crea su contraseña."
              : "Se muestra una sola vez. Si lo pierdes, se regenera y el anterior deja de servir."}
          </p>
        </header>

        {paso === "captura" ? (
          <>
            <div className="grid gap-3 px-4 py-4">
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  Correo
                </span>
                <input
                  type="email"
                  value={email}
                  onChange={(evento) => setEmail(evento.target.value)}
                  placeholder="persona@empresa.mx"
                  className={claseCampo}
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  Rol
                </span>
                <select
                  value={idRol}
                  onChange={(evento) => setIdRol(evento.target.value)}
                  className={claseCampo}
                >
                  <option value="">Elige un rol…</option>
                  {roles.map((rol) => (
                    <option key={rol.id} value={rol.id}>
                      {rol.nombre}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  Alcance de datos
                </span>
                <select
                  value={alcance}
                  onChange={(evento) => setAlcance(evento.target.value as AlcanceDatos)}
                  className={claseCampo}
                >
                  {ALCANCES.map((opcion) => (
                    <option
                      key={opcion.valor}
                      value={opcion.valor}
                      disabled={
                        (opcion.valor === "area" && sinAreas) ||
                        (opcion.valor === "propios" && sinEmpleados) ||
                        (opcion.valor === "centro" && sinCentros)
                      }
                    >
                      {opcion.etiqueta}
                      {opcion.valor === "area" && sinAreas ? " — sin áreas registradas" : ""}
                      {opcion.valor === "propios" && sinEmpleados ? " — sin empleados registrados" : ""}
                      {opcion.valor === "centro" && sinCentros ? " — sin centros registrados" : ""}
                    </option>
                  ))}
                </select>
                <span className="text-[10.5px] text-muted-foreground">
                  {ALCANCES.find((opcion) => opcion.valor === alcance)?.descripcion}
                </span>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  Centro {alcance === "centro" && <span className="text-destructive">· requerido</span>}
                </span>
                <select
                  value={idCentro}
                  onChange={(evento) => setIdCentro(evento.target.value)}
                  className={claseCampo}
                >
                  <option value="">Sin centro</option>
                  {centros.map((centro) => (
                    <option key={centro.id} value={centro.id}>
                      {centro.nombre}
                    </option>
                  ))}
                </select>
              </label>

              {alcance === "area" && (
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                    Área <span className="text-destructive">· requerida</span>
                  </span>
                  <select
                    value={idArea}
                    onChange={(evento) => setIdArea(evento.target.value)}
                    className={claseCampo}
                  >
                    <option value="">Elige un área…</option>
                    {areas.map((area) => (
                      <option key={area.id} value={area.id}>
                        {area.nombre}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {alcance === "propios" && (
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                    Empleado <span className="text-destructive">· requerido</span>
                  </span>
                  <select
                    value={idEmpleado}
                    onChange={(evento) => setIdEmpleado(evento.target.value)}
                    className={claseCampo}
                  >
                    <option value="">Elige un empleado…</option>
                    {empleados.map((empleado) => (
                      <option key={empleado.id} value={empleado.id}>
                        {empleado.nombre}
                        {empleado.numero_empleado ? ` · ${empleado.numero_empleado}` : ""}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {error && <p className="text-xs text-destructive">{error}</p>}

              <p className="rounded-md border border-info/40 bg-info-bg px-3 py-2 text-[11px] text-info">
                El enlace vence en <strong>14 días</strong> y sirve una sola vez.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-border bg-surface-2 px-4 py-2.5">
              <Button variant="ghost" size="sm" onClick={cerrar} disabled={cargando}>
                Cancelar
              </Button>
              <Button variant="default" size="sm" onClick={generar} disabled={cargando}>
                {cargando ? <Spinner className="mr-1.5 h-3.5 w-3.5" /> : <UserPlus aria-hidden className="mr-1.5 h-3.5 w-3.5" />}
                Generar enlace
              </Button>
            </div>
          </>
        ) : (
          <>
            <div className="grid gap-3 px-4 py-4">
              <div className="flex items-center gap-2 rounded-md border border-dashed border-primary/50 bg-primary-bg px-2.5 py-2">
                <code className="min-w-0 flex-1 break-all text-[10.5px] text-foreground">{enlace}</code>
                <Button variant="outline" size="sm" onClick={copiar}>
                  {copiado ? <Check aria-hidden className="mr-1 h-3.5 w-3.5" /> : <Copy aria-hidden className="mr-1 h-3.5 w-3.5" />}
                  {copiado ? "Copiado" : "Copiar"}
                </Button>
              </div>

              <p className="rounded-md border border-info/40 bg-info-bg px-3 py-2 text-[11px] text-info">
                Mándalo a <strong>{email}</strong> antes de <strong>14 días</strong>. Al usarlo, la
                persona crea su contraseña y su cuenta queda ligada a este rol y alcance.
              </p>

              {error && <p className="text-xs text-destructive">{error}</p>}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-border bg-surface-2 px-4 py-2.5">
              <a
                href={`mailto:${email}?subject=${encodeURIComponent("Tu acceso a ChekTime")}&body=${encodeURIComponent(`Hola:\n\nTe invito a ChekTime. Abre este enlace para crear tu contraseña:\n\n${enlace}\n\nVence en 14 días.`)}`}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-xs font-medium text-foreground transition-colors hover:bg-hover-background"
              >
                <Mail aria-hidden className="h-3.5 w-3.5" />
                Abrir correo
              </a>
              <Button variant="default" size="sm" onClick={cerrar}>
                Listo
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
