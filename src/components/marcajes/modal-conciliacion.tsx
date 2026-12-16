"use client"

import { useEffect, useState } from "react"
import { Upload } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { conciliarPadron } from "@/lib/actions/marcajes"
import type { ConciliacionPadron } from "@/types/marcajes"

/**
 * CONCILIACIÓN DE PADRÓN — subir el JSON del equipo y comparar.
 *
 * ⭐ Sólo reporta: no da de alta ni escribe en `empleados`. El alta sigue siendo de la
 *    1.1 (R11) y la bandeja de Marcajes es la que vincula las checadas.
 *
 * ⚠️ La herramienta de campo `leer.mjs padron()` pide UNA sola página (maxResults 30, sin
 *    paginar). El reporte avisa si `total !== usuarios.length`: sin ese aviso, un equipo de
 *    40 personas parecería de 30.
 */
export function ModalConciliacion({ onCerrar }: { onCerrar: () => void }) {
  const [nombreArchivo, setNombreArchivo] = useState<string | null>(null)
  const [leyendo, setLeyendo] = useState(false)
  const [reporte, setReporte] = useState<ConciliacionPadron | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const alTeclear = (evento: KeyboardEvent) => {
      if (evento.key === "Escape" && !leyendo) onCerrar()
    }
    document.addEventListener("keydown", alTeclear)
    return () => document.removeEventListener("keydown", alTeclear)
  }, [leyendo, onCerrar])

  const alElegir = async (evento: React.ChangeEvent<HTMLInputElement>) => {
    const input = evento.currentTarget
    const archivo = input.files?.[0]
    if (!archivo) return

    setNombreArchivo(archivo.name)
    setReporte(null)
    setError(null)
    setLeyendo(true)

    try {
      const texto = await archivo.text()
      const resultado = await conciliarPadron(texto)
      if (!resultado.ok) setError(resultado.error)
      else setReporte(resultado.data)
    } catch {
      setError("No se pudo leer el archivo.")
    } finally {
      setLeyendo(false)
      input.value = ""
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-foreground/40 p-4 sm:items-center"
      onClick={() => {
        if (!leyendo) onCerrar()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="conciliacion-titulo"
        className="max-h-[calc(100dvh-2rem)] w-full max-w-2xl overflow-y-auto rounded-lg border border-border bg-surface-raised p-5 shadow-xl"
        onClick={(evento) => evento.stopPropagation()}
      >
        <h2 id="conciliacion-titulo" className="text-sm font-semibold">
          Conciliar padrón contra el equipo
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Sube el JSON que exporta <span className="font-mono">scripts/reloj-isapi/leer.mjs padron</span>.
          Se compara contra los empleados de tu empresa: quién está en el equipo y no en la app,
          quién sobra y quién tiene otro nombre. <b className="text-foreground">Sólo reporta</b>: no
          da de alta ni cambia el padrón.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border bg-surface px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-hover-background">
            <Upload aria-hidden className="h-3.5 w-3.5" />
            Elegir archivo JSON
            <input
              type="file"
              accept=".json,application/json"
              className="sr-only"
              onChange={(evento) => void alElegir(evento)}
              disabled={leyendo}
            />
          </label>
          {leyendo && <Spinner className="h-3.5 w-3.5" />}
          {nombreArchivo && (
            <span className="truncate font-mono text-[11px] text-muted-foreground">
              {nombreArchivo}
            </span>
          )}
        </div>

        {error && (
          <p className="mt-3 rounded-md border border-destructive/40 bg-destructive-bg px-3 py-2 text-xs text-destructive">
            {error}
          </p>
        )}

        {reporte && (
          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              <Contador etiqueta="En el equipo" valor={reporte.en_equipo} />
              <Contador etiqueta="En la app" valor={reporte.en_app} />
              <Contador etiqueta="Faltan" valor={reporte.faltan.length} />
              <Contador etiqueta="Sobran" valor={reporte.sobran.length} />
              <Contador etiqueta="Nombres distintos" valor={reporte.nombres_distintos.length} />
            </div>

            {!reporte.completo && (
              <p className="rounded-md border border-warning/40 bg-warning-bg/40 px-3 py-2 text-[11.5px] leading-snug text-foreground">
                El archivo dice <b>total {reporte.total_archivo}</b> pero trae{" "}
                <b>{reporte.total_usuarios}</b> usuarios. La herramienta de campo pide una sola
                página (maxResults 30, sin paginar), así que el reporte puede estar incompleto.
              </p>
            )}

            <Lista titulo="En el equipo y no en la app">
              {reporte.faltan.length === 0 ? (
                <p className="text-[11.5px] text-muted-foreground">Ninguno.</p>
              ) : (
                reporte.faltan.map((fila) => (
                  <p key={fila.empleado} className="text-[11.5px] text-foreground">
                    <span className="font-mono">{fila.empleado}</span> · {fila.nombre ?? "—"}
                  </p>
                ))
              )}
            </Lista>

            <Lista titulo="En la app y no en el equipo">
              {reporte.sobran.length === 0 ? (
                <p className="text-[11.5px] text-muted-foreground">Ninguno.</p>
              ) : (
                reporte.sobran.map((fila) => (
                  <p key={fila.id} className="text-[11.5px] text-foreground">
                    <span className="font-mono">{fila.numero_empleado}</span> · {fila.nombre_completo}
                  </p>
                ))
              )}
            </Lista>

            <Lista titulo="Mismo número, nombre distinto">
              {reporte.nombres_distintos.length === 0 ? (
                <p className="text-[11.5px] text-muted-foreground">Ninguno.</p>
              ) : (
                reporte.nombres_distintos.map((fila) => (
                  <p key={fila.empleado} className="text-[11.5px] text-foreground">
                    <span className="font-mono">{fila.empleado}</span> · reloj:{" "}
                    {fila.nombre_reloj ?? "—"} · app: {fila.nombre_app}
                  </p>
                ))
              )}
            </Lista>
          </div>
        )}

        <div className="mt-5 flex items-center justify-end">
          <Button variant="ghost" size="sm" onClick={onCerrar} disabled={leyendo}>
            Cerrar
          </Button>
        </div>
      </div>
    </div>
  )
}

function Contador({ etiqueta, valor }: { etiqueta: string; valor: number }) {
  return (
    <div className="rounded-md border border-border bg-surface px-2.5 py-2">
      <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{etiqueta}</div>
      <div className="mt-0.5 font-mono text-base font-semibold tabular-nums text-foreground">{valor}</div>
    </div>
  )
}

function Lista({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{titulo}</h3>
      <div className="mt-1 max-h-32 space-y-0.5 overflow-y-auto rounded-md border border-border bg-surface p-2.5">
        {children}
      </div>
    </div>
  )
}
