"use client"

import { useEffect, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { cambiarRolUsuario } from "@/lib/actions/usuarios"
import type { RolOpcion, UsuarioLista } from "@/types/usuarios"

/**
 * CAMBIO DE ROL — individual o en lote.
 *
 * ⚠️ No toca el alcance: el alcance depende del rol y de los datos de la empresa (un
 *    rol `area` exige un área). Cambiar los dos a la vez podría dejar la cuenta sin el
 *    campo que necesita y volverla ciega.
 */
export function ModalCambiarRol({
  abierto,
  usuarios,
  roles,
  onCerrar,
  onCambio,
}: {
  abierto: boolean
  usuarios: UsuarioLista[]
  roles: RolOpcion[]
  onCerrar: () => void
  onCambio: () => void
}) {
  const [idRol, setIdRol] = useState("")
  const [cargando, setCargando] = useState(false)

  useEffect(() => {
    if (!abierto) return
    const alTeclear = (evento: KeyboardEvent) => {
      if (evento.key === "Escape" && !cargando) onCerrar()
    }
    document.addEventListener("keydown", alTeclear)
    return () => document.removeEventListener("keydown", alTeclear)
  }, [abierto, cargando, onCerrar])

  useEffect(() => {
    if (abierto) setIdRol("")
  }, [abierto])

  if (!abierto) return null

  const varias = usuarios.length > 1
  const propio = usuarios.some((usuario) => usuario.es_cuenta_propia)

  const guardar = async () => {
    setCargando(true)
    const resultado = await cambiarRolUsuario({ ids: usuarios.map((u) => u.id), idRol })
    setCargando(false)

    if (!resultado.ok) {
      toast.error(resultado.error)
      return
    }

    toast.success(varias ? `Rol cambiado en ${usuarios.length} cuentas` : "Rol actualizado")
    onCambio()
    onCerrar()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4"
      onClick={() => !cargando && onCerrar()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cambiar-rol-titulo"
        className="w-full max-w-sm rounded-lg border border-border bg-surface-raised p-5 shadow-xl"
        onClick={(evento) => evento.stopPropagation()}
      >
        <h2 id="cambiar-rol-titulo" className="text-sm font-semibold">
          {varias ? `Cambiar el rol de ${usuarios.length} cuentas` : "Cambiar el rol"}
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          {varias
            ? "Todas quedarán con el rol que elijas."
            : usuarios[0]?.nombre_completo ?? "Selecciona una cuenta"}
        </p>

        {propio && (
          <p className="mt-2 rounded-md border border-warning/40 bg-warning-bg px-2.5 py-1.5 text-[11px] text-warning">
            Tu propia cuenta no se puede cambiar: se omitirá.
          </p>
        )}

        <label className="mt-3 flex flex-col gap-1">
          <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Rol nuevo
          </span>
          <select
            value={idRol}
            onChange={(evento) => setIdRol(evento.target.value)}
            className="h-9 w-full rounded-md border border-border bg-surface px-2 text-sm text-foreground outline-none transition-colors focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/30"
          >
            <option value="">Elige un rol…</option>
            {roles.map((rol) => (
              <option key={rol.id} value={rol.id}>
                {rol.nombre}
              </option>
            ))}
          </select>
        </label>

        <p className="mt-2 text-[10.5px] text-muted-foreground">
          El alcance de datos no cambia aquí: se ajusta al invitar o en la ficha.
        </p>

        <div className="mt-4 flex items-center justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={onCerrar} disabled={cargando}>
            Cancelar
          </Button>
          <Button variant="default" size="sm" onClick={guardar} disabled={cargando || !idRol}>
            {cargando && <Spinner className="mr-1.5 h-3.5 w-3.5" />}
            Guardar
          </Button>
        </div>
      </div>
    </div>
  )
}
