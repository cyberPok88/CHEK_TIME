"use client"

import { useEffect, useState } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { crearEmpleado, editarEmpleado } from "@/lib/actions/empleados"
import { empleadoSchema, primerError } from "@/lib/validaciones/empleados"
import {
  hoyEnMexico,
  type AreaConCentro,
  type EmpleadoFicha,
} from "@/types/empleados"
import type { CentroOpcion } from "@/types/usuarios"
import { cn } from "@/lib/utils"

/**
 * ALTA Y EDICIÓN DEL EMPLEADO — un formulario, dos modos.
 *
 * ⚠️ SE MONTA SÓLO CUANDO ESTÁ ABIERTO, con `key` del modo y del registro. El estado nace
 *    con `useState(() => …)` y no se reinicia con un efecto: reiniciar dentro de un
 *    `useEffect` es lo que el linter del proyecto marca (`set-state-in-effect`) y además
 *    hace que el modal recuerde el intento anterior al reabrirse.
 *
 * ⚠️ EL NÚMERO SÓLO SE CAPTURA EN EL ALTA. En edición se pinta con candado: `M18` lo
 *    blinda en la base (`42501`) y la salida documentada es archivar esta ficha y dar de
 *    alta la correcta, para que el historial no se mude de persona.
 *
 * 📐 Densidad de ESCRITORIO: campos de 36 px (`h-9`), acción dominante de 40 (`size="lg"`).
 *    RH opera con ratón; la escalera táctil de 52/56 es de un puesto de dedo.
 */

const ETIQUETA = "font-mono text-[10.5px] uppercase tracking-[0.09em] text-muted-foreground"
const AYUDA = "text-[11.5px] text-muted-foreground"

const CLASE_CAMPO =
  "w-full rounded-md border border-border bg-surface px-3 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"

/** Un bloque de campo: etiqueta + control + ayuda. Se repite diez veces igual. */
function Campo({
  id,
  etiqueta,
  ayuda,
  requerido,
  children,
}: {
  id: string
  etiqueta: string
  ayuda?: string
  requerido?: boolean
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={ETIQUETA}>
        {etiqueta}
        {requerido && <span className="ml-1 text-destructive">*</span>}
      </label>
      {children}
      {ayuda && (
        <span id={`${id}-ayuda`} className={AYUDA}>
          {ayuda}
        </span>
      )}
    </div>
  )
}

export function ModalEmpleado({
  modo,
  empleado,
  centros,
  areas,
  propuestaNumero,
  sugerencia,
  onCerrar,
  onGuardado,
}: {
  modo: "crear" | "editar"
  /** El registro que se edita. `null` en el alta. */
  empleado: EmpleadoFicha | null
  centros: CentroOpcion[]
  areas: AreaConCentro[]
  /** Lo que la app propone como siguiente número. RH puede teclear otro. */
  propuestaNumero: string
  /**
   * ⚠️ Cuando el alta nace de una checada huérfana, el número **manda el equipo** (spec 07 §5.2):
   *    si la app propusiera otro, todas las marcadas de esa persona seguirían sin identificar.
   *    Sólo aplica en el alta: en la edición el número está blindado.
   */
  sugerencia?: { numero: string; nombre: string } | null
  onCerrar: () => void
  onGuardado: (aviso: string) => void
}) {
  const [numero, setNumero] = useState(
    () => empleado?.numero_empleado ?? sugerencia?.numero ?? propuestaNumero,
  )
  const [nombre, setNombre] = useState(() => empleado?.nombre ?? sugerencia?.nombre ?? "")
  const [apellidoPaterno, setApellidoPaterno] = useState(() => empleado?.apellido_paterno ?? "")
  const [apellidoMaterno, setApellidoMaterno] = useState(() => empleado?.apellido_materno ?? "")
  const [curp, setCurp] = useState(() => empleado?.curp ?? "")
  const [rfc, setRfc] = useState(() => empleado?.rfc ?? "")
  const [nss, setNss] = useState(() => empleado?.nss ?? "")
  const [fechaIngreso, setFechaIngreso] = useState(
    () => empleado?.fecha_ingreso ?? hoyEnMexico(),
  )
  const [idCentro, setIdCentro] = useState(() => empleado?.id_centro ?? centros[0]?.id ?? "")
  const [idArea, setIdArea] = useState(() => empleado?.id_area ?? "")
  const [error, setError] = useState("")
  const [guardando, setGuardando] = useState(false)

  // Escape es la salida que no se ve. No cierra mientras guarda: se perdería de vista un
  // alta que la base sí aceptó.
  useEffect(() => {
    const alTeclear = (evento: KeyboardEvent) => {
      if (evento.key === "Escape" && !guardando) onCerrar()
    }

    document.addEventListener("keydown", alTeclear)
    return () => document.removeEventListener("keydown", alTeclear)
  }, [guardando, onCerrar])

  const areasDelCentro = areas.filter((area) => area.id_centro === idCentro)

  const guardar = async (evento: React.FormEvent<HTMLFormElement>) => {
    evento.preventDefault()
    if (guardando) return

    const entrada = {
      ...(modo === "crear" ? { numero_empleado: numero } : { id: empleado?.id }),
      nombre,
      apellido_paterno: apellidoPaterno,
      apellido_materno: apellidoMaterno,
      curp,
      rfc,
      nss,
      fecha_ingreso: fechaIngreso,
      id_centro: idCentro,
      id_area: idArea === "" ? null : idArea,
    }

    const parseo = empleadoSchema
      .omit(modo === "editar" ? { numero_empleado: true } : {})
      .safeParse(entrada)

    if (!parseo.success) {
      setError(primerError(parseo.error))
      return
    }

    setError("")
    setGuardando(true)

    if (modo === "crear") {
      const resultado = await crearEmpleado(entrada)
      setGuardando(false)

      if (!resultado.ok) {
        setError(resultado.error)
        return
      }

      onGuardado(`Empleado ${resultado.data.numero_empleado} dado de alta.`)
      return
    }

    const resultado = await editarEmpleado(entrada)
    setGuardando(false)

    if (!resultado.ok) {
      setError(resultado.error)
      return
    }

    onGuardado(resultado.aviso)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-foreground/55 p-4 backdrop-blur-[1.5px] sm:items-center"
      onClick={() => !guardando && onCerrar()}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="empleado-titulo"
        onClick={(evento) => evento.stopPropagation()}
        onSubmit={guardar}
        className="my-4 max-h-[calc(100dvh-2rem)] w-full max-w-xl overflow-y-auto rounded-lg border border-border bg-surface-overlay shadow-2xl"
      >
        {/* La barra de acento y el eyebrow dicen de qué módulo es el modal aunque la
            página de fondo sea otra. */}
        <div aria-hidden className="h-[3px] bg-primary" />
        <header className="flex flex-col gap-1.5 border-b border-border px-5 py-2.5">
          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-primary" />
            Personal
          </div>
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => !guardando && onCerrar()}
              disabled={guardando}
            >
              ← Atrás
            </Button>
            <h2 id="empleado-titulo" className="text-base font-bold tracking-[-0.01em]">
              {modo === "crear" ? "Nuevo empleado" : `Editar a ${empleado?.nombre_completo ?? ""}`}
            </h2>
          </div>
        </header>

        <div className="grid gap-3 px-5 py-3 sm:grid-cols-2">
          <Campo
            id="empleado-numero"
            etiqueta="Número de empleado"
            requerido
            ayuda={
              modo === "crear"
                ? "Propuesto por la app. Es el que se teclea en el reloj: mayúsculas, sin espacios."
                : undefined
            }
          >
            {modo === "crear" ? (
              <Input
                id="empleado-numero"
                value={numero}
                onChange={(evento) => setNumero(evento.target.value.toUpperCase())}
                maxLength={32}
                autoFocus
                aria-describedby="empleado-numero-ayuda"
                className="font-mono tabular-nums"
              />
            ) : (
              <div className="flex h-9 items-center gap-2 rounded-md border border-dashed border-border bg-surface-2 px-3 font-mono text-sm tabular-nums text-muted-foreground">
                <span aria-hidden>🔒</span>
                {empleado?.numero_empleado}
                <span className="ml-auto text-[10.5px]">no cambia</span>
              </div>
            )}
          </Campo>

          <Campo
            id="empleado-ingreso"
            etiqueta="Fecha de ingreso"
            requerido
            ayuda="No puede ser futura."
          >
            <Input
              id="empleado-ingreso"
              type="date"
              value={fechaIngreso}
              onChange={(evento) => setFechaIngreso(evento.target.value)}
              aria-describedby="empleado-ingreso-ayuda"
            />
          </Campo>

          <Campo id="empleado-nombre" etiqueta="Nombre" requerido>
            <Input
              id="empleado-nombre"
              value={nombre}
              onChange={(evento) => setNombre(evento.target.value)}
              maxLength={120}
              placeholder="María Fernanda"
            />
          </Campo>

          <Campo id="empleado-paterno" etiqueta="Apellido paterno" requerido>
            <Input
              id="empleado-paterno"
              value={apellidoPaterno}
              onChange={(evento) => setApellidoPaterno(evento.target.value)}
              maxLength={120}
              placeholder="Ruiz"
            />
          </Campo>

          <Campo id="empleado-materno" etiqueta="Apellido materno">
            <Input
              id="empleado-materno"
              value={apellidoMaterno}
              onChange={(evento) => setApellidoMaterno(evento.target.value)}
              maxLength={120}
              placeholder="Salas"
            />
          </Campo>

          <Campo id="empleado-curp" etiqueta="CURP" ayuda="18 posiciones. Opcional al dar de alta.">
            <Input
              id="empleado-curp"
              value={curp}
              onChange={(evento) => setCurp(evento.target.value.toUpperCase())}
              maxLength={18}
              aria-describedby="empleado-curp-ayuda"
              className="font-mono uppercase"
              placeholder="RUSM900101MDFZLR04"
            />
          </Campo>

          <Campo id="empleado-rfc" etiqueta="RFC">
            <Input
              id="empleado-rfc"
              value={rfc}
              onChange={(evento) => setRfc(evento.target.value.toUpperCase())}
              maxLength={13}
              className="font-mono uppercase"
              placeholder="RUSM900101AB1"
            />
          </Campo>

          <Campo id="empleado-nss" etiqueta="NSS" ayuda="11 dígitos.">
            <Input
              id="empleado-nss"
              value={nss}
              onChange={(evento) => setNss(evento.target.value.replace(/\D/g, ""))}
              maxLength={11}
              aria-describedby="empleado-nss-ayuda"
              className="font-mono tabular-nums"
              placeholder="12345678901"
            />
          </Campo>

          <Campo id="empleado-centro" etiqueta="Centro de trabajo" requerido>
            <select
              id="empleado-centro"
              value={idCentro}
              onChange={(evento) => {
                setIdCentro(evento.target.value)
                // El área pertenece a un centro: conservarla deja un dato imposible.
                setIdArea("")
              }}
              className={cn(CLASE_CAMPO, "h-9")}
            >
              {centros.length === 0 && <option value="">Sin centros capturados</option>}
              {centros.map((centro) => (
                <option key={centro.id} value={centro.id}>
                  {centro.nombre}
                </option>
              ))}
            </select>
          </Campo>

          <Campo
            id="empleado-area"
            etiqueta="Área"
            ayuda={
              areasDelCentro.length === 0
                ? "Este centro no tiene áreas: se crean en Catálogos."
                : "Opcional. Define el alcance «su área» del RBAC."
            }
          >
            <select
              id="empleado-area"
              value={idArea}
              onChange={(evento) => setIdArea(evento.target.value)}
              disabled={areasDelCentro.length === 0}
              aria-describedby="empleado-area-ayuda"
              className={cn(CLASE_CAMPO, "h-9", areasDelCentro.length === 0 && "opacity-60")}
            >
              <option value="">Sin área</option>
              {areasDelCentro.map((area) => (
                <option key={area.id} value={area.id}>
                  {area.nombre}
                </option>
              ))}
            </select>
          </Campo>

          <div className="sm:col-span-2">
            <p className="rounded-md border border-border bg-surface-2 px-3 py-2 text-[11.5px] text-muted-foreground">
              El empleado nace <b className="text-foreground">activo</b> y <b className="text-foreground">sin
              contrato</b>: la jornada declarada y el salario se capturan en su ficha. Suspenderlo o darlo
              de baja también es después — la baja es definitiva.
            </p>
          </div>

          {error !== "" && (
            <p
              role="alert"
              className="rounded-md border border-destructive/40 bg-destructive-bg px-3 py-2 text-[12.5px] text-destructive sm:col-span-2"
            >
              {error}
            </p>
          )}
        </div>

        <footer className="flex items-center justify-end gap-2 border-t border-border bg-surface-overlay px-5 py-2.5">
          <Button type="button" variant="outline" onClick={onCerrar} disabled={guardando}>
            Cancelar
          </Button>
          <Button type="submit" size="lg" disabled={guardando}>
            {guardando && <Spinner className="mr-2 h-3.5 w-3.5" />}
            {guardando
              ? "Guardando…"
              : modo === "crear"
                ? "Crear empleado"
                : "Guardar cambios"}
          </Button>
        </footer>
      </form>
    </div>
  )
}
