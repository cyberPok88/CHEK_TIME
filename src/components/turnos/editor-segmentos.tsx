"use client"

import { Plus, Trash2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  TIPOS_SEGMENTO,
  type TipoSegmento,
} from "@/types/turnos"

/**
 * Editor de segmentos de un patrón. Dumb: las filas viven en `ModalPatron` y llegan
 * por props; aquí solo se capturan y se ordenan las acciones.
 *
 * ⚠️ El `inicio_minuto` es un offset dentro del ciclo. En un patrón diario se captura
 *    como HH:MM; en uno semanal se agrega el día de la semana (0 = lunes). El servidor
 *    recibe siempre el offset en minutos.
 */
export type SegmentoForm = {
  tipo: TipoSegmento
  inicio_minuto: number
  duracion_minutos: number
}

const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"] as const

function dosDigitos(valor: number): string {
  return String(valor).padStart(2, "0")
}

function horaDe(inicioMinuto: number): string {
  const minutoDelDia = ((inicioMinuto % 1440) + 1440) % 1440
  return `${dosDigitos(Math.floor(minutoDelDia / 60))}:${dosDigitos(minutoDelDia % 60)}`
}

function horasDe(minutos: number): string {
  return `${Math.floor(minutos / 60)} h ${dosDigitos(minutos % 60)} min`
}

export function EditorSegmentos({
  segmentos,
  onCambiar,
  cicloMinutos,
  soloLectura,
}: {
  segmentos: SegmentoForm[]
  onCambiar: (segmentos: SegmentoForm[]) => void
  cicloMinutos: number
  soloLectura: boolean
}) {
  const semanal = cicloMinutos === 10080

  const cambiar = (indice: number, cambios: Partial<SegmentoForm>) => {
    onCambiar(segmentos.map((segmento, i) => (i === indice ? { ...segmento, ...cambios } : segmento)))
  }

  const cambiarHora = (indice: number, valor: string) => {
    const [horas, minutos] = valor.split(":").map(Number)
    if (Number.isNaN(horas) || Number.isNaN(minutos)) return
    const dia = semanal ? Math.floor(segmentos[indice].inicio_minuto / 1440) : 0
    cambiar(indice, { inicio_minuto: dia * 1440 + horas * 60 + minutos })
  }

  const cambiarDia = (indice: number, dia: number) => {
    const minutoDelDia = segmentos[indice].inicio_minuto % 1440
    cambiar(indice, { inicio_minuto: dia * 1440 + minutoDelDia })
  }

  const agregar = () => {
    onCambiar([...segmentos, { tipo: "JORNADA", inicio_minuto: 0, duracion_minutos: 60 }])
  }

  const quitar = (indice: number) => {
    onCambiar(segmentos.filter((_, i) => i !== indice))
  }

  const jornada = segmentos
    .filter((segmento) => segmento.tipo === "JORNADA")
    .reduce((total, segmento) => total + segmento.duracion_minutos, 0)
  const comida = segmentos
    .filter((segmento) => segmento.tipo === "DESCANSO_NO_PAGADO")
    .reduce((total, segmento) => total + segmento.duracion_minutos, 0)

  const columnas = semanal
    ? "grid-cols-[28px_minmax(0,1fr)_92px_92px_92px_72px]"
    : "grid-cols-[28px_minmax(0,1fr)_92px_92px_72px]"

  return (
    <div className="space-y-2">
      <div className={`hidden gap-2 px-1 sm:grid ${columnas}`}>
        <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">#</span>
        <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Tipo</span>
        {semanal && (
          <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Día</span>
        )}
        <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Inicio</span>
        <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Duración</span>
        <span />
      </div>

      {segmentos.map((segmento, indice) => {
        const dia = Math.floor(segmento.inicio_minuto / 1440)
        return (
          <div
            key={indice}
            className={`grid items-center gap-2 rounded-md border border-border bg-surface p-2 ${columnas}`}
          >
            <span className="text-center font-mono text-[11px] font-semibold text-muted-foreground">
              {indice + 1}
            </span>

            <select
              value={segmento.tipo}
              onChange={(evento) => cambiar(indice, { tipo: evento.target.value as TipoSegmento })}
              disabled={soloLectura}
              aria-label={`Tipo del segmento ${indice + 1}`}
              className="h-9 w-full rounded-md border border-border bg-surface px-2 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
            >
              {TIPOS_SEGMENTO.map((opcion) => (
                <option key={opcion.valor} value={opcion.valor}>
                  {opcion.etiqueta}
                </option>
              ))}
            </select>

            {semanal && (
              <select
                value={dia}
                onChange={(evento) => cambiarDia(indice, Number(evento.target.value))}
                disabled={soloLectura}
                aria-label={`Día del segmento ${indice + 1}`}
                className="h-9 w-full rounded-md border border-border bg-surface px-2 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
              >
                {DIAS.map((nombre, numero) => (
                  <option key={nombre} value={numero}>
                    {nombre}
                  </option>
                ))}
              </select>
            )}

            <Input
              type="time"
              value={horaDe(segmento.inicio_minuto)}
              onChange={(evento) => cambiarHora(indice, evento.target.value)}
              disabled={soloLectura}
              aria-label={`Inicio del segmento ${indice + 1}`}
            />

            <Input
              type="number"
              min={1}
              value={segmento.duracion_minutos}
              onChange={(evento) =>
                cambiar(indice, { duracion_minutos: Math.max(0, Number(evento.target.value)) })
              }
              disabled={soloLectura}
              aria-label={`Duración del segmento ${indice + 1} en minutos`}
            />

            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => quitar(indice)}
              disabled={soloLectura || segmentos.length <= 1}
              aria-label={`Quitar segmento ${indice + 1}`}
              title="Quitar segmento"
            >
              <Trash2 aria-hidden className="h-3.5 w-3.5" />
            </Button>
          </div>
        )
      })}

      {!soloLectura && (
        <Button type="button" variant="outline" size="sm" onClick={agregar}>
          <Plus aria-hidden className="h-3.5 w-3.5" />
          Agregar segmento
        </Button>
      )}

      <div className="flex flex-wrap gap-3 rounded-md border border-border bg-surface-2/60 px-3 py-2 text-xs text-muted-foreground">
        <span>
          Jornada <b className="text-foreground tabular-nums">{horasDe(jornada)}</b>
        </span>
        <span>
          Comida <b className="text-foreground tabular-nums">{horasDe(comida)}</b>
        </span>
        <span>
          Ciclo <b className="text-foreground">{semanal ? "semanal (7 días)" : "diario (24 h)"}</b>
        </span>
      </div>

      <p className="text-[11px] leading-snug text-muted-foreground">
        Sin traslapes · al menos una JORNADA · duración &gt; 0 · todos los tramos dentro del ciclo. El
        orden se asigna solo al guardar.
      </p>
    </div>
  )
}
