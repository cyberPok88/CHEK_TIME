"use client"

import { useEffect, useState } from "react"

import { listarMarcajes } from "@/lib/actions/marcajes"
import { fechaHoraCorta } from "@/types/incidencias"
import { ETIQUETA_TIPO, filtrosMarcajeIniciales, type MarcajeFila } from "@/types/marcajes"

const SELECT =
  "h-9 w-full rounded-md border border-border bg-surface px-2 text-[12.5px] text-foreground outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/30 disabled:opacity-60"

/**
 * Selector de un marcaje real del empleado.
 *
 * ⚠️ Usa el contrato de 1.3 `listarMarcajes`; no toca `marcajes` ni escribe.
 * ⚠️ `listarMarcajes` busca por nombre/número de empleado; se filtra otra vez
 *    por `id_empleado` para no mezclar números que se parezcan («1» y «10»).
 */
export function SelectorMarcaje({
  idEmpleado,
  numeroEmpleado,
  zonaHoraria,
  valor,
  disabled = false,
  onCambiar,
}: {
  idEmpleado: string
  numeroEmpleado: string
  zonaHoraria: string
  valor: string
  disabled?: boolean
  onCambiar: (marcaje: MarcajeFila | null) => void
}) {
  const [filas, setFilas] = useState<MarcajeFila[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const conEmpleado = Boolean(idEmpleado) && Boolean(numeroEmpleado) && !disabled
  const cargandoVisible = cargando && conEmpleado

  useEffect(() => {
    if (!idEmpleado || !numeroEmpleado || disabled) return

    let vigente = true
    const filtros = {
      ...filtrosMarcajeIniciales(),
      busqueda: numeroEmpleado,
      desde: "",
      hasta: "",
      pagina: 1,
    }

    void listarMarcajes(filtros, 1).then((resultado) => {
      if (!vigente) return
      setCargando(false)
      if (!resultado.ok) {
        setError(resultado.error)
        setFilas([])
        return
      }
      setFilas(resultado.data.filas.filter((fila) => fila.id_empleado === idEmpleado))
    })

    return () => {
      vigente = false
    }
  }, [idEmpleado, numeroEmpleado, disabled])

  return (
    <div className="flex flex-col gap-1">
      <select
        className={SELECT}
        value={valor}
        disabled={disabled || cargandoVisible}
        onChange={(evento) => {
          const marcaje = filas.find((fila) => fila.id === evento.target.value) ?? null
          onCambiar(marcaje)
        }}
      >
        <option value="">
          {cargandoVisible ? "Cargando marcajes…" : filas.length === 0 ? "Sin marcajes disponibles" : "Elige un marcaje…"}
        </option>
        {filas.map((fila) => (
          <option key={fila.id} value={fila.id}>
            {ETIQUETA_TIPO[fila.tipo]} · {fechaHoraCorta(fila.ocurrido_en, zonaHoraria)}
          </option>
        ))}
      </select>
      {error ? (
        <p className="text-[11.5px] text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}
