"use client"

import { useEffect, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { crearRol, duplicarRol } from "@/lib/actions/roles"
import { primerError, rolCrearSchema } from "@/lib/validaciones/roles"
import { ALCANCES } from "@/types/usuarios"
import type { RolLista } from "@/types/roles"
import type { AlcanceDatos } from "@/types/auth"
import { cn } from "@/lib/utils"

/**
 * EL ALTA Y EL DUPLICADO DE UN ROL — los cuatro campos, en un solo modal.
 *
 * ⚠️ La CLAVE sólo se pide aquí: después es inmutable (llave del índice único y del lookup
 *    de `fn_permisos_rol` / `guardar_permisos_rol`).
 *
 * ⚠️ `es_sistema` y `es_editable` NO se pintan (R4): un rol propio nace editable siempre, y
 *    un interruptor para blindarlo sería una promesa que la base no cumple.
 *
 * ⚠️ El modal NO escribe la matriz y NO la recibe. El duplicado lo resuelve la action: copiar
 *    104 casillas por props sería un segundo camino de escritura en el cliente (R2).
 */

/** La etiqueta de los cuatro campos: la del alta de la 0.9, a 11 px y en mayúsculas. */
const ETIQUETA = "text-[11px] font-medium uppercase tracking-wide text-muted-foreground"

/** El campo del sistema para `<select>` y `<textarea>`: las clases del `Input`, sin sus dos props. */
const CLASE_CAMPO =
  "w-full rounded-md border border-border bg-surface px-3 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"

/** La ayuda de cada campo, a 10.5 px: el mismo tamaño en los tres. */
const AYUDA = "text-[10.5px] text-muted-foreground"

/**
 * La clave que se PROPONE desde el nombre: «Gerencia Comercial» → «gerencia_comercial».
 *
 * Descompone en NFD para separar la tilde de la vocal y borra los diacríticos antes de
 * reemplazar: sin ese paso, «Gerência» perdería la e y «Comercial» quedaría pegada.
 */
function comoClave(nombre: string): string {
  return nombre
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 50)
}

export function ModalRol({
  abierto,
  origen,
  onCerrar,
  onCreado,
}: {
  abierto: boolean
  /** El rol que se duplica. `null` = alta normal. */
  origen: RolLista | null
  onCerrar: () => void
  /** Se llama SÓLO si la base aceptó el alta o el duplicado. El refresco es del contenedor. */
  onCreado: () => void
}) {
  const [nombre, setNombre] = useState("")
  const [clave, setClave] = useState("")
  /** Si la persona escribió la clave a mano, la propuesta desde el nombre se apaga. */
  const [claveTocada, setClaveTocada] = useState(false)
  const [descripcion, setDescripcion] = useState("")
  const [alcance, setAlcance] = useState<AlcanceDatos>("todos")
  const [error, setError] = useState("")
  const [guardando, setGuardando] = useState(false)

  const duplicando = origen !== null

  // La clave del origen como dependencia, no el objeto: el rol cambia de identidad en cada
  // refresco de la lista, y reiniciar el formulario a media captura sería peor que no hacerlo.
  const claveOrigen = origen?.clave ?? ""

  // Escape es el tercer camino de salida (el velo y Cancelar se descubren) y el único que no
  // se ve. No cierra mientras guarda: perderías de vista un alta que la base sí aceptó.
  useEffect(() => {
    if (!abierto) return

    const alTeclear = (evento: KeyboardEvent) => {
      if (evento.key === "Escape" && !guardando) onCerrar()
    }

    document.addEventListener("keydown", alTeclear)
    return () => document.removeEventListener("keydown", alTeclear)
  }, [abierto, guardando, onCerrar])

  // Cada apertura nace limpia —o precargada, si se duplica—. Se reinicia al abrir y no al
  // cerrar: el modal que se cierra con error y se vuelve a abrir no debe recordar el intento.
  useEffect(() => {
    if (!abierto) return

    setClaveTocada(false)
    setError("")

    if (origen) {
      setNombre(`${origen.nombre} (copia)`)
      setClave(`${origen.clave}_copia`.slice(0, 50))
      setDescripcion(origen.descripcion ?? "")
      setAlcance(origen.alcance_datos)
      return
    }

    setNombre("")
    setClave("")
    setDescripcion("")
    setAlcance("todos")
  }, [abierto, claveOrigen])

  const guardar = async (evento: React.FormEvent<HTMLFormElement>) => {
    evento.preventDefault()
    if (guardando) return

    const parseo = rolCrearSchema.safeParse({
      nombre,
      clave,
      descripcion,
      alcance_datos: alcance,
    })

    if (!parseo.success) {
      setError(primerError(parseo.error))
      return
    }

    setError("")
    setGuardando(true)
    // Los dos modos comparten formulario y validación; sólo cambia la action.
    const resultado = origen
      ? await duplicarRol(origen.clave, parseo.data)
      : await crearRol(parseo.data)
    setGuardando(false)

    if (!resultado.ok) {
      setError(resultado.error)
      return
    }

    toast.success(
      origen
        ? `Rol «${resultado.data.nombre}» duplicado`
        : `Rol «${resultado.data.nombre}» creado`,
    )
    onCreado()
  }

  if (!abierto) return null

  const restantes = 500 - descripcion.length

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4"
      onClick={() => !guardando && onCerrar()}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="rol-titulo"
        className="w-full max-w-md overflow-hidden rounded-lg border border-border bg-surface-raised shadow-xl"
        onClick={(evento) => evento.stopPropagation()}
        onSubmit={guardar}
      >
        <header className="border-b border-border px-4 py-3">
          <h2 id="rol-titulo" className="text-sm font-semibold">
            {duplicando ? "Duplicar rol" : "Nuevo rol"}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {duplicando
              ? `Nace con los permisos de «${origen?.nombre ?? ""}» y editable desde el primer día. La clave es nueva.`
              : "El rol nace sin permisos: aquí se define qué es y sobre qué datos. Las pantallas se encienden después, en su panel."}
          </p>
        </header>

        <div className="grid gap-3 px-4 py-4">
          <label className="flex flex-col gap-1">
            <span className={ETIQUETA}>Nombre</span>
            <Input
              value={nombre}
              maxLength={80}
              placeholder="Gerencia Comercial"
              onChange={(evento) => {
                const siguiente = evento.target.value
                setNombre(siguiente)
                // Sólo mientras la clave no se haya tocado a mano.
                if (!claveTocada) setClave(comoClave(siguiente))
              }}
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className={ETIQUETA}>Clave</span>
            <Input
              value={clave}
              maxLength={50}
              placeholder="gerencia_comercial"
              aria-describedby="rol-clave-ayuda"
              className="font-mono text-[13px]"
              onChange={(evento) => {
                setClaveTocada(true)
                setClave(evento.target.value)
              }}
            />
            <span id="rol-clave-ayuda" className={AYUDA}>
              Minúsculas, números, guion y guion bajo. No se puede cambiar después: es la llave
              del rol.
            </span>
          </label>

          <label className="flex flex-col gap-1">
            <span className={ETIQUETA}>Para qué sirve</span>
            <textarea
              value={descripcion}
              rows={3}
              maxLength={500}
              placeholder="Qué decide esta persona y qué no ve."
              aria-describedby="rol-descripcion-ayuda"
              className={cn(CLASE_CAMPO, "min-h-[72px] py-2")}
              onChange={(evento) => setDescripcion(evento.target.value)}
            />
            <span id="rol-descripcion-ayuda" className={AYUDA}>
              Obligatoria: es la frase que explica el rol en la lista y en su panel. Quedan{" "}
              {restantes} caracteres.
            </span>
          </label>

          <label className="flex flex-col gap-1">
            <span className={ETIQUETA}>Alcance de datos</span>
            <select
              value={alcance}
              aria-describedby="rol-alcance-ayuda"
              className={cn(CLASE_CAMPO, "h-9")}
              onChange={(evento) => setAlcance(evento.target.value as AlcanceDatos)}
            >
              {ALCANCES.map((opcion) => (
                <option key={opcion.valor} value={opcion.valor}>
                  {opcion.etiqueta}
                </option>
              ))}
            </select>
            <span id="rol-alcance-ayuda" className={AYUDA}>
              {ALCANCES.find((opcion) => opcion.valor === alcance)?.descripcion} Lo heredan las
              cuentas del rol; una cuenta puede forzar otro alcance en su ficha.
            </span>
          </label>

          {error !== "" && (
            <p
              role="alert"
              className="rounded-md border border-destructive/40 bg-destructive-bg px-3 py-2 text-[11.5px] text-destructive"
            >
              {error}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-border bg-surface-2 px-4 py-2.5">
          <Button type="button" variant="ghost" size="sm" onClick={onCerrar} disabled={guardando}>
            Cancelar
          </Button>
          <Button type="submit" variant="default" size="sm" disabled={guardando}>
            {guardando && <Spinner className="h-3.5 w-3.5" />}
            {duplicando ? "Duplicar rol" : "Crear rol"}
          </Button>
        </div>
      </form>
    </div>
  )
}
