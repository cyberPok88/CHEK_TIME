"use client"

import { useEffect, useState } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { cerrarVigencia, guardarVigencia } from "@/lib/actions/empleados"
import { decimalACentavos } from "@/lib/dinero"
import { contratoSchema, primerError, salarioSchema } from "@/lib/validaciones/empleados"
import {
  DIAS_LABORABLES,
  PERIODICIDADES,
  TIPOS_JORNADA,
  etiquetaJornada,
  hoyEnMexico,
  type ContratoEmpleado,
  type ReglaJornadaVigente,
  type SalarioEmpleado,
  type TipoJornada,
  type TipoVigencia,
} from "@/types/empleados"
import { cn } from "@/lib/utils"

/**
 * EL SUB-MODAL DE VIGENCIA — contrato o salario, en un solo componente.
 *
 * ⚠️ Las dos hijas comparten la mecánica entera (un rango de fechas, un traslape que la
 *    base rechaza, un histórico que no se edita): separarlas en dos archivos gemelos las
 *    desincroniza a la primera corrección.
 *
 * ⭐ EL TOPE LEGAL SE PINTA, NO SE VALIDA AQUÍ. El máximo del año y del tipo de jornada sale
 *    de `reglas_jornada` y quien lo impone es `tr_validar_jornada_contrato` (M19). La
 *    pantalla lo **muestra** para que nadie tenga que adivinar por qué la base rechazó.
 *
 * ⚠️ SE MONTA SÓLO ABIERTO, con `key` del tipo y del registro: el estado nace con
 *    `useState(() => …)` y no se reinicia en un efecto (la lección de `set-state-in-effect`).
 */

const ETIQUETA = "font-mono text-[10.5px] uppercase tracking-[0.09em] text-muted-foreground"
const AYUDA = "text-[11.5px] text-muted-foreground"

const CLASE_CAMPO =
  "w-full rounded-md border border-border bg-surface px-3 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"

/** "44" o "44:00" o "44:30" → minutos. `null` si no se entiende. */
function aMinutos(texto: string): number | null {
  const limpio = texto.trim().replace(",", ".")
  if (limpio === "") return null

  if (!limpio.includes(":")) {
    const horas = Number(limpio)
    if (!Number.isFinite(horas) || horas <= 0) return null
    return Math.round(horas * 60)
  }

  const [horas, minutos] = limpio.split(":")
  const h = Number(horas)
  const m = Number(minutos)
  if (!Number.isFinite(h) || !Number.isFinite(m) || m < 0 || m > 59) return null
  return h * 60 + m
}

/** 2640 → "44:00". */
function aHHMM(minutos: number): string {
  const horas = Math.floor(minutos / 60)
  const resto = minutos % 60
  return `${String(horas).padStart(2, "0")}:${String(resto).padStart(2, "0")}`
}

/** La regla de jornada que cubre una fecha, o la más reciente. */
function reglaDe(reglas: ReglaJornadaVigente[], fecha: string): ReglaJornadaVigente | null {
  const cubre = reglas.find(
    (regla) =>
      fecha >= regla.vigente_desde && (regla.vigente_hasta === null || fecha <= regla.vigente_hasta),
  )
  if (cubre) return cubre
  return reglas.length > 0 ? reglas[reglas.length - 1] : null
}

export function ModalVigencia({
  tipo,
  modo,
  empleado,
  reglas,
  vigencia,
  onCerrar,
  onGuardado,
}: {
  tipo: TipoVigencia
  modo: "crear" | "cerrar"
  /** Nombre y número para el encabezado: la vigencia es de una persona concreta. */
  empleado: { nombre_completo: string; numero_empleado: string }
  reglas: ReglaJornadaVigente[]
  /** La fila que se cierra. `null` al capturar una nueva. */
  vigencia: ContratoEmpleado | SalarioEmpleado | null
  onCerrar: () => void
  onGuardado: (aviso: string) => void
}) {
  const [jornadaTexto, setJornadaTexto] = useState(() =>
    vigencia && "jornada_declarada_min" in vigencia ? aHHMM(vigencia.jornada_declarada_min) : "44:00",
  )
  const [tipoJornada, setTipoJornada] = useState<TipoJornada>(() =>
    vigencia && "tipo_jornada" in vigencia ? vigencia.tipo_jornada : "diurna",
  )
  const [dias, setDias] = useState<number[]>(() =>
    vigencia && "dias_laborables" in vigencia ? vigencia.dias_laborables : [1, 2, 3, 4, 5],
  )
  const [importe, setImporte] = useState(() =>
    vigencia && "importe_centavos" in vigencia ? (vigencia.importe_centavos / 100).toFixed(2) : "",
  )
  const [periodicidad, setPeriodicidad] = useState<"hora" | "dia" | "semana" | "quincena" | "mes">(
    () => (vigencia && "periodicidad" in vigencia ? vigencia.periodicidad : "quincena"),
  )
  const [confidencial, setConfidencial] = useState(() =>
    vigencia && "confidencial" in vigencia ? vigencia.confidencial : true,
  )
  const [desde, setDesde] = useState(() => vigencia?.vigente_desde ?? hoyEnMexico())
  const [hasta, setHasta] = useState("")
  const [error, setError] = useState("")
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    const alTeclear = (evento: KeyboardEvent) => {
      if (evento.key === "Escape" && !guardando) onCerrar()
    }

    document.addEventListener("keydown", alTeclear)
    return () => document.removeEventListener("keydown", alTeclear)
  }, [guardando, onCerrar])

  const regla = reglaDe(reglas, desde)
  const topeDelAnio =
    tipo === "contrato" && regla
      ? tipoJornada === "nocturna"
        ? regla.jornada_max_nocturna_min
        : regla.jornada_max_diurna_min
      : null

  const alternarDia = (dia: number) => {
    setDias((actuales) =>
      actuales.includes(dia) ? actuales.filter((valor) => valor !== dia) : [...actuales, dia],
    )
  }

  const guardar = async (evento: React.FormEvent<HTMLFormElement>) => {
    evento.preventDefault()
    if (guardando) return

    if (modo === "cerrar") {
      const parseo = { tipo, id: vigencia?.id ?? "", vigente_hasta: hasta }
      setGuardando(true)
      const resultado = await cerrarVigencia(parseo)
      setGuardando(false)

      if (!resultado.ok) {
        setError(resultado.error)
        return
      }
      onGuardado(resultado.aviso)
      return
    }

    if (tipo === "contrato") {
      const minutos = aMinutos(jornadaTexto)
      const parseo = contratoSchema.safeParse({
        id_empleado: "",
        jornada_declarada_min: minutos,
        dias_laborables: dias,
        tipo_jornada: tipoJornada,
        vigente_desde: desde,
        vigente_hasta: hasta === "" ? null : hasta,
      })

      if (!parseo.success) {
        setError(primerError(parseo.error))
        return
      }
      if (topeDelAnio !== null && minutos !== null && minutos > topeDelAnio) {
        // Se avisa ANTES de la ida a la base, con las mismas dos cifras que ella usaría.
        setError(
          `La jornada declarada es de ${minutos} min (${etiquetaJornada(minutos)}) y el máximo legal de este año es de ${topeDelAnio} min (${etiquetaJornada(topeDelAnio)}).`,
        )
        return
      }

      setError("")
      setGuardando(true)
      const resultado = await guardarVigencia({ tipo, ...parseo.data })
      setGuardando(false)

      if (!resultado.ok) {
        setError(resultado.error)
        return
      }
      onGuardado(resultado.aviso)
      return
    }

    const parseo = salarioSchema.safeParse({
      id_empleado: "",
      importe_centavos: decimalACentavos(importe === "" ? "0" : importe),
      periodicidad,
      confidencial,
      vigente_desde: desde,
      vigente_hasta: hasta === "" ? null : hasta,
    })

    if (!parseo.success) {
      setError(primerError(parseo.error))
      return
    }

    setError("")
    setGuardando(true)
    const resultado = await guardarVigencia({ tipo, ...parseo.data })
    setGuardando(false)

    if (!resultado.ok) {
      setError(resultado.error)
      return
    }
    onGuardado(resultado.aviso)
  }

  const titulo =
    modo === "cerrar"
      ? `Cerrar ${tipo === "contrato" ? "contrato" : "salario"}`
      : tipo === "contrato"
        ? "Nuevo contrato"
        : "Nuevo salario"

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-foreground/55 p-4 backdrop-blur-[1.5px] sm:items-center"
      onClick={() => !guardando && onCerrar()}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="vigencia-titulo"
        onClick={(evento) => evento.stopPropagation()}
        onSubmit={guardar}
        className="my-4 w-full max-w-xl overflow-hidden rounded-lg border border-border bg-surface-overlay shadow-2xl"
      >
        <div aria-hidden className="h-[3px] bg-primary" />
        <header className="flex flex-col gap-2 border-b border-border px-5 py-3">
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
            <div>
              <h2 id="vigencia-titulo" className="text-base font-bold tracking-[-0.01em]">
                {titulo}
              </h2>
              <p className="text-[12.5px] text-muted-foreground">
                {empleado.nombre_completo} · número{" "}
                <span className="font-mono tabular-nums">{empleado.numero_empleado}</span>
              </p>
            </div>
          </div>
        </header>

        <div className="grid gap-4 px-5 py-4 sm:grid-cols-2">
          {modo === "cerrar" ? (
            <>
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <span className={ETIQUETA}>Vigencia actual</span>
                <p className="text-sm">
                  {vigencia?.vigente_desde} → {vigencia?.vigente_hasta ?? "hoy"}
                </p>
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="vigencia-hasta" className={ETIQUETA}>
                  Cierra el <span className="text-destructive">*</span>
                </label>
                <Input
                  id="vigencia-hasta"
                  type="date"
                  value={hasta}
                  onChange={(evento) => setHasta(evento.target.value)}
                />
                <span className={AYUDA}>Desde el día siguiente se puede capturar la nueva.</span>
              </div>
            </>
          ) : tipo === "contrato" ? (
            <>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="vigencia-tipo" className={ETIQUETA}>
                  Tipo de jornada <span className="text-destructive">*</span>
                </label>
                <select
                  id="vigencia-tipo"
                  value={tipoJornada}
                  onChange={(evento) => setTipoJornada(evento.target.value as TipoJornada)}
                  className={cn(CLASE_CAMPO, "h-9")}
                >
                  {TIPOS_JORNADA.map((opcion) => (
                    <option key={opcion.valor} value={opcion.valor}>
                      {opcion.etiqueta}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="vigencia-jornada" className={ETIQUETA}>
                  Jornada semanal <span className="text-destructive">*</span>
                </label>
                <Input
                  id="vigencia-jornada"
                  value={jornadaTexto}
                  onChange={(evento) => setJornadaTexto(evento.target.value)}
                  placeholder="44:00"
                  aria-describedby="vigencia-jornada-ayuda"
                  className="font-mono tabular-nums"
                />
                <span id="vigencia-jornada-ayuda" className={AYUDA}>
                  {regla
                    ? `Máximo ${regla.vigente_desde.slice(0, 4)}: diurna ${etiquetaJornada(regla.jornada_max_diurna_min)} · nocturna ${etiquetaJornada(regla.jornada_max_nocturna_min)}`
                    : "El máximo lo fija la ley por año."}
                </span>
              </div>

              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <span className={ETIQUETA}>Días laborables</span>
                <div className="flex flex-wrap gap-1.5">
                  {DIAS_LABORABLES.map((dia) => {
                    const activo = dias.includes(dia.valor)
                    return (
                      <button
                        key={dia.valor}
                        type="button"
                        aria-pressed={activo}
                        onClick={() => alternarDia(dia.valor)}
                        className={cn(
                          // La FORMA dice el papel: píldora de estado es redonda, control es
                          // el radio de la UI. Éste se pulsa, así que va `rounded-md`.
                          "rounded-md border px-2.5 py-1 text-[12.5px] font-semibold transition-colors",
                          activo
                            ? "border-primary bg-primary-bg text-primary"
                            : "border-border bg-surface text-muted-foreground hover:bg-hover-background",
                        )}
                      >
                        {dia.corta}
                      </button>
                    )
                  })}
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="vigencia-importe" className={ETIQUETA}>
                  Importe <span className="text-destructive">*</span>
                </label>
                <Input
                  id="vigencia-importe"
                  value={importe}
                  onChange={(evento) => setImporte(evento.target.value.replace(/[^0-9.]/g, ""))}
                  placeholder="12500.00"
                  inputMode="decimal"
                  aria-describedby="vigencia-importe-ayuda"
                  className="font-mono tabular-nums"
                />
                <span id="vigencia-importe-ayuda" className={AYUDA}>
                  En pesos. Se guarda en centavos enteros: nunca punto flotante.
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="vigencia-periodicidad" className={ETIQUETA}>
                  Periodicidad <span className="text-destructive">*</span>
                </label>
                <select
                  id="vigencia-periodicidad"
                  value={periodicidad}
                  onChange={(evento) =>
                    setPeriodicidad(evento.target.value as typeof periodicidad)
                  }
                  className={cn(CLASE_CAMPO, "h-9")}
                >
                  {PERIODICIDADES.map((opcion) => (
                    <option key={opcion.valor} value={opcion.valor}>
                      {opcion.etiqueta}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex items-start gap-2.5 sm:col-span-2">
                <input
                  type="checkbox"
                  checked={confidencial}
                  onChange={(evento) => setConfidencial(evento.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[hsl(var(--primary))]"
                />
                <span className="text-[12.5px]">
                  <b className="text-foreground">Confidencial</b>
                  <span className="block text-muted-foreground">
                    El importe no sale en las exportaciones. Es una marca del dato, no un permiso.
                  </span>
                </span>
              </label>
            </>
          )}

          {modo === "crear" && (
            <>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="vigencia-desde" className={ETIQUETA}>
                  Vigente desde <span className="text-destructive">*</span>
                </label>
                <Input
                  id="vigencia-desde"
                  type="date"
                  value={desde}
                  onChange={(evento) => setDesde(evento.target.value)}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="vigencia-hasta-crear" className={ETIQUETA}>
                  Vigente hasta
                </label>
                <Input
                  id="vigencia-hasta-crear"
                  type="date"
                  value={hasta}
                  onChange={(evento) => setHasta(evento.target.value)}
                  aria-describedby="vigencia-hasta-ayuda"
                />
                <span id="vigencia-hasta-ayuda" className={AYUDA}>
                  Vacío = vigente hoy.
                </span>
              </div>
            </>
          )}

          {error !== "" && (
            <p
              role="alert"
              className="rounded-md border border-destructive/40 bg-destructive-bg px-3 py-2 text-[12.5px] text-destructive sm:col-span-2"
            >
              {error}
            </p>
          )}
        </div>

        <footer className="flex items-center justify-end gap-2 border-t border-border bg-surface-overlay px-5 py-3">
          <Button type="button" variant="outline" onClick={onCerrar} disabled={guardando}>
            Cancelar
          </Button>
          <Button type="submit" size="lg" disabled={guardando}>
            {guardando && <Spinner className="mr-2 h-3.5 w-3.5" />}
            {guardando ? "Guardando…" : modo === "cerrar" ? "Cerrar vigencia" : "Guardar"}
          </Button>
        </footer>
      </form>
    </div>
  )
}
