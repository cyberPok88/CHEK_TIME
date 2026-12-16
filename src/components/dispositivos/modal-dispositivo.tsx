"use client"

import { useState, type FormEvent } from "react"

import { ManualVinculacion } from "@/components/dispositivos/manual-vinculacion"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { TiraPestanas, type PestanaSeccion } from "@/components/ui/tira-pestanas"
import { actualizarDispositivo, crearDispositivo } from "@/lib/actions/dispositivos"
import { crearDispositivoSchema, editarDispositivoSchema, primerError } from "@/lib/validaciones/dispositivos"
import type { ConfiguracionIngesta, DispositivoLista } from "@/types/dispositivos"
import type { CentroOpcion } from "@/types/usuarios"

const PESTANAS: PestanaSeccion[] = [
  { valor: "datos", etiqueta: "Datos" },
  { valor: "manual", etiqueta: "Manual" },
]

type PropsModal =
  | {
      modo: "crear"
      centros: CentroOpcion[]
      onCerrar: () => void
      onCreado: (configuracion: ConfiguracionIngesta) => void
    }
  | {
      modo: "editar"
      centros: CentroOpcion[]
      dispositivo: DispositivoLista
      onCerrar: () => void
      onGuardado: (aviso: string) => void
    }

/**
 * MODAL DE ALTA Y EDICIÓN (Guía 1.7).
 *
 * Crear: pestañas Datos/Manual y NS capturado.
 * Editar: una sola vista; NS deshabilitado; Centro bloqueado con historial.
 */
export function ModalDispositivo(props: PropsModal) {
  const { centros, onCerrar } = props
  const dispositivo = props.modo === "editar" ? props.dispositivo : null
  const creando = props.modo === "crear"
  const centroBloqueado = dispositivo?.tiene_historial ?? false

  const [pestana, setPestana] = useState<"datos" | "manual">("datos")
  const [nombre, setNombre] = useState(dispositivo?.nombre ?? "")
  const [idCentro, setIdCentro] = useState(dispositivo?.id_centro ?? centros[0]?.id ?? "")
  const [identificador, setIdentificador] = useState(dispositivo?.identificador ?? "")
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const guardar = async (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault()
    if (guardando) return

    setError(null)
    setGuardando(true)

    if (props.modo === "editar") {
      const parseo = editarDispositivoSchema.safeParse({
        id: props.dispositivo.id,
        nombre,
        id_centro: idCentro,
      })

      if (!parseo.success) {
        setGuardando(false)
        setError(primerError(parseo.error))
        return
      }

      const resultado = await actualizarDispositivo(parseo.data)
      setGuardando(false)

      if (!resultado.ok) {
        setError(resultado.error)
        return
      }

      props.onGuardado(resultado.aviso)
      return
    }

    const parseo = crearDispositivoSchema.safeParse({
      nombre,
      id_centro: idCentro,
      identificador,
    })

    if (!parseo.success) {
      setGuardando(false)
      setError(primerError(parseo.error))
      return
    }

    const resultado = await crearDispositivo(parseo.data)
    setGuardando(false)

    if (!resultado.ok) {
      setError(resultado.error)
      return
    }

    props.onCreado(resultado.data)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-foreground/55 p-4 backdrop-blur-[1.5px] sm:items-center"
      onClick={() => {
        if (!guardando) onCerrar()
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="dispositivo-titulo"
        onClick={(evento) => evento.stopPropagation()}
        onSubmit={guardar}
        className="my-4 max-h-[calc(100dvh-2rem)] w-full max-w-2xl overflow-y-auto rounded-lg border border-border bg-surface-overlay shadow-2xl"
      >
        <div aria-hidden className="h-[3px] bg-primary" />
        <header className="flex flex-col gap-1.5 border-b border-border px-5 py-2.5">
          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-primary" />
            Dispositivos
          </div>
          <div className="flex items-center gap-3">
            <Button type="button" variant="outline" size="sm" onClick={() => !guardando && onCerrar()} disabled={guardando}>
              ← Atrás
            </Button>
            <h2 id="dispositivo-titulo" className="text-base font-bold tracking-[-0.01em]">
              {creando ? "Agregar dispositivo" : `Editar ${dispositivo?.nombre ?? ""}`}
            </h2>
          </div>
        </header>

        {creando && (
          <TiraPestanas
            pestanas={PESTANAS}
            valor={pestana}
            onCambiar={(valor) => setPestana(valor as "datos" | "manual")}
            etiqueta="Secciones del alta de dispositivo"
          />
        )}

        <div className="grid gap-4 px-5 py-4">
          {creando && pestana === "manual" ? (
            <ManualVinculacion />
          ) : (
            <>
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] font-medium text-foreground">Nombre del dispositivo</span>
                <Input
                  value={nombre}
                  onChange={(evento) => setNombre(evento.target.value)}
                  maxLength={120}
                  autoFocus
                  placeholder="Reloj de la entrada"
                />
                <span className="text-[12px] text-muted-foreground">Nombre para identificarlo en la app.</span>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] font-medium text-foreground">Centro de trabajo</span>
                <select
                  value={idCentro}
                  onChange={(evento) => setIdCentro(evento.target.value)}
                  disabled={centroBloqueado}
                  className="h-9 rounded-md border border-border bg-surface px-3 text-sm text-foreground outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {idCentro === "" && <option value="" disabled>Elige un Centro de trabajo</option>}
                  {centros.map((centro) => (
                    <option key={centro.id} value={centro.id}>
                      {centro.nombre}
                    </option>
                  ))}
                </select>
                <span className="text-[12px] text-muted-foreground">
                  {centroBloqueado
                    ? "Bloqueado por historial: este reloj ya tiene eventos o checadas."
                    : "El Centro se puede cambiar mientras el reloj no tenga historial."}
                </span>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] font-medium text-foreground">Número de serie corto (NS)</span>
                {creando ? (
                  <Input
                    value={identificador}
                    onChange={(evento) => setIdentificador(evento.target.value.toUpperCase())}
                    maxLength={64}
                    className="font-mono uppercase"
                    placeholder="GQ8037770"
                  />
                ) : (
                  <Input value={dispositivo?.identificador ?? ""} disabled className="font-mono" />
                )}
                <span className="text-[12px] text-muted-foreground">
                  {creando
                    ? "Lo muestra el agente en el paso Identidad. Es el shortSerialNumber que viaja en los eventos; no es la serie completa."
                    : "El NS no se edita; es la identidad del reloj en la ingesta."}
                </span>
              </label>

              <p className="text-[12px] text-muted-foreground">
                Tipo fijo: <strong className="text-foreground">HIKVISION_ISAPI</strong>. Solo relojes Hikvision en esta versión.
              </p>

              {centroBloqueado && (
                <div className="rounded-md border border-warning/40 bg-warning-bg/40 px-3 py-2 text-[12.5px] text-muted-foreground">
                  <strong className="text-foreground">Centro de trabajo bloqueado:</strong> este reloj ya tiene
                  eventos o checadas. Para moverlo, archiva este dispositivo y crea uno nuevo con el mismo NS.
                </div>
              )}
            </>
          )}

          {error ? (
            <p role="alert" className="rounded-md border border-destructive/40 bg-destructive-bg px-3 py-2 text-[12.5px] text-destructive">
              {error}
            </p>
          ) : null}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-border bg-muted/30 px-5 py-3">
          {creando && pestana === "manual" ? (
            <>
              <Button type="button" variant="outline" size="sm" onClick={() => !guardando && onCerrar()}>
                Cerrar
              </Button>
              <Button type="button" size="sm" onClick={() => setPestana("datos")}>
                Volver a Datos
              </Button>
            </>
          ) : (
            <>
              <Button type="button" variant="outline" size="sm" onClick={() => !guardando && onCerrar()} disabled={guardando}>
                Cancelar
              </Button>
              <Button type="submit" size="sm" disabled={guardando}>
                {guardando
                  ? creando
                    ? "Agregando…"
                    : "Guardando…"
                  : creando
                    ? "Agregar dispositivo"
                    : "Guardar cambios"}
              </Button>
            </>
          )}
        </div>
      </form>
    </div>
  )
}
