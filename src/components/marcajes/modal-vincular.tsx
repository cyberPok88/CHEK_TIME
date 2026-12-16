"use client"

import { useEffect, useMemo, useState } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { listarEmpleados } from "@/lib/actions/empleados"
import { vincularHuerfanas } from "@/lib/actions/marcajes"
import { normalizarNumero, type HuerfanaBandeja } from "@/types/marcajes"
import type { EmpleadoLista } from "@/types/empleados"

/**
 * VINCULAR RETROACTIVAMENTE (o ASIGNAR a un empleado existente).
 *
 * ⭐ La misma pieza sirve a los dos grupos de la bandeja:
 *    - `vincular`: el número ya está en el padrón; el empleado que coincide viene
 *      preseleccionado y RN-5 obliga a confirmar que es esa persona.
 *    - `asignar`: el número NO está en el padrón (p. ej. dos números de la misma
 *      persona); se busca al empleado y se advierte que el equipo seguirá mandando el
 *      número viejo.
 *
 * ⚠️ RN-5 no vive sólo aquí: el servidor (`vincularHuerfanas`) rechaza la operación si
 *    el número ya existe y no llega `confirmado`. La UI pregunta; la base comprueba.
 *
 * ⚠️ La búsqueda usa `listarEmpleados()` de la 1.1: no se duplica el catálogo ni se
 *    consulta la tabla desde el cliente.
 */
export function ModalVincular({
  huerfana,
  modo,
  onCerrar,
  onGuardado,
}: {
  huerfana: HuerfanaBandeja
  modo: "vincular" | "asignar"
  onCerrar: () => void
  onGuardado: (aviso: string) => void
}) {
  const [empleados, setEmpleados] = useState<EmpleadoLista[] | null>(null)
  const [errorCarga, setErrorCarga] = useState<string | null>(null)
  const [busqueda, setBusqueda] = useState("")
  const [idEmpleado, setIdEmpleado] = useState<string | null>(huerfana.empleado_existente?.id ?? null)
  const [confirmado, setConfirmado] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let vigente = true

    void (async () => {
      const resultado = await listarEmpleados()
      if (!vigente) return
      if (!resultado.ok) {
        setErrorCarga(resultado.error)
        return
      }

      setEmpleados(resultado.data)
      const coincidencia = resultado.data.find(
        (empleado) =>
          normalizarNumero(empleado.numero_empleado) ===
          normalizarNumero(huerfana.empleado_dispositivo),
      )
      setIdEmpleado((actual) => actual ?? coincidencia?.id ?? null)
    })()

    return () => {
      vigente = false
    }
  }, [huerfana.empleado_dispositivo])

  useEffect(() => {
    const alTeclear = (evento: KeyboardEvent) => {
      if (evento.key === "Escape" && !guardando) onCerrar()
    }
    document.addEventListener("keydown", alTeclear)
    return () => document.removeEventListener("keydown", alTeclear)
  }, [guardando, onCerrar])

  const existeEnPadron = useMemo(() => {
    const lista = empleados ?? []
    return (
      lista.find(
        (empleado) =>
          normalizarNumero(empleado.numero_empleado) ===
          normalizarNumero(huerfana.empleado_dispositivo),
      ) ?? null
    )
  }, [empleados, huerfana.empleado_dispositivo])

  const hayNumeroEnPadron = Boolean(existeEnPadron) || Boolean(huerfana.empleado_existente)

  const visibles = useMemo(() => {
    const texto = busqueda.trim().toLowerCase()
    if (!texto) return empleados ?? []
    return (empleados ?? []).filter((empleado) =>
      `${empleado.nombre_completo} ${empleado.numero_empleado}`.toLowerCase().includes(texto),
    )
  }, [empleados, busqueda])

  const seleccionado = (empleados ?? []).find((empleado) => empleado.id === idEmpleado) ?? null
  const numeroDistinto =
    seleccionado !== null &&
    normalizarNumero(seleccionado.numero_empleado) !== normalizarNumero(huerfana.empleado_dispositivo)

  const guardar = async () => {
    if (!idEmpleado) {
      setError("Elige a quién asignar las checadas.")
      return
    }
    if (hayNumeroEnPadron && !confirmado) {
      setError("Confirma que el número ya está en el padrón y que es esa persona.")
      return
    }

    setGuardando(true)
    setError(null)
    const resultado = await vincularHuerfanas({
      numero: huerfana.empleado_dispositivo,
      idEmpleado,
      origen: "asignar",
      confirmado,
    })
    setGuardando(false)

    if (!resultado.ok) {
      setError(resultado.error)
      return
    }
    onGuardado(resultado.aviso)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-foreground/40 p-4 sm:items-center"
      onClick={() => {
        if (!guardando) onCerrar()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="vincular-titulo"
        className="w-full max-w-lg rounded-lg border border-border bg-surface-raised p-5 shadow-xl"
        onClick={(evento) => evento.stopPropagation()}
      >
        <h2 id="vincular-titulo" className="text-sm font-semibold">
          {modo === "vincular" ? "Vincular retroactivamente" : "Asignar checadas a un empleado"}
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Checadas del número{" "}
          <span className="font-mono font-semibold text-foreground">{huerfana.empleado_dispositivo}</span>:{" "}
          {huerfana.checadas} sin ligar · {huerfana.total} en total. Al confirmar se ligan{" "}
          <b className="text-foreground">todas</b> las checadas previas del número y se materializan
          sus marcajes en una transacción (RN-6).
        </p>

        <div className="mt-4">
          <label htmlFor="vincular-busqueda" className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Buscar empleado
          </label>
          <Input
            id="vincular-busqueda"
            value={busqueda}
            onChange={(evento) => setBusqueda(evento.target.value)}
            placeholder="Nombre, apellidos o número…"
            className="mt-1"
          />
        </div>

        {errorCarga ? (
          <p className="mt-3 rounded-md border border-destructive/40 bg-destructive-bg px-3 py-2 text-xs text-destructive">
            {errorCarga}
          </p>
        ) : empleados === null ? (
          <p className="mt-3 text-xs text-muted-foreground">Cargando empleados…</p>
        ) : (
          <div
            role="radiogroup"
            aria-label="Empleado"
            className="mt-3 max-h-52 divide-y divide-border overflow-y-auto rounded-md border border-border bg-surface"
          >
            {visibles.length === 0 ? (
              <p className="px-3 py-3 text-xs text-muted-foreground">Ningún empleado coincide.</p>
            ) : (
              visibles.map((empleado) => {
                const activo = empleado.id === idEmpleado
                return (
                  <button
                    key={empleado.id}
                    type="button"
                    role="radio"
                    aria-checked={activo}
                    onClick={() => setIdEmpleado(empleado.id)}
                    className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors ${
                      activo ? "bg-primary-bg text-foreground" : "hover:bg-hover-background"
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{empleado.nombre_completo}</span>
                      <span className="block truncate font-mono text-[11px] text-muted-foreground">
                        {empleado.numero_empleado} · {empleado.centro_nombre}
                      </span>
                    </span>
                    <span className="shrink-0 text-[11px] text-muted-foreground">
                      {activo ? "Seleccionado" : "Elegir"}
                    </span>
                  </button>
                )
              })
            )}
          </div>
        )}

        {hayNumeroEnPadron && (
          <label className="mt-3 flex items-start gap-2 rounded-md border border-warning/40 bg-warning-bg/40 p-2.5 text-[11.5px] leading-snug text-foreground">
            <input
              type="checkbox"
              checked={confirmado}
              onChange={(evento) => setConfirmado(evento.target.checked)}
              className="mt-0.5 h-3.5 w-3.5 accent-[hsl(var(--primary))]"
            />
            <span>
              El número <b className="font-mono">{huerfana.empleado_dispositivo}</b> ya está en el
              padrón{existeEnPadron ? ` (${existeEnPadron.nombre_completo})` : ""}. Confirmo que es
              esa persona y que quiero vincular sus checadas previas.
            </span>
          </label>
        )}

        {numeroDistinto && seleccionado && (
          <p className="mt-3 rounded-md border border-warning/40 bg-warning-bg/40 px-3 py-2 text-[11.5px] leading-snug text-foreground">
            {seleccionado.nombre_completo} tiene el número{" "}
            <span className="font-mono font-semibold">{seleccionado.numero_empleado}</span>. Las
            checadas del número{" "}
            <span className="font-mono font-semibold">{huerfana.empleado_dispositivo}</span> quedarán
            ligadas a su expediente, pero el equipo seguirá mandando el número viejo.
          </p>
        )}

        {error && (
          <p className="mt-3 rounded-md border border-destructive/40 bg-destructive-bg px-3 py-2 text-xs text-destructive">
            {error}
          </p>
        )}

        <div className="mt-5 flex items-center justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={onCerrar} disabled={guardando}>
            Cancelar
          </Button>
          <Button
            size="sm"
            onClick={() => void guardar()}
            disabled={
              guardando ||
              empleados === null ||
              !idEmpleado ||
              (hayNumeroEnPadron && !confirmado)
            }
          >
            {guardando
              ? "Vinculando…"
              : modo === "vincular"
                ? "Vincular retroactivamente"
                : "Asignar checadas"}
          </Button>
        </div>
      </div>
    </div>
  )
}
