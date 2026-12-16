"use client"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ETIQUETA_CONCEPTO, type ConceptoPercepcion, type FiltrosPercepciones as FiltrosPercepcionesTipo } from "@/types/calculo"

const CONCEPTOS = Object.keys(ETIQUETA_CONCEPTO) as ConceptoPercepcion[]

export function FiltrosPercepciones({
  filtros,
  empleados,
  onCambiar,
  onAplicar,
  onLimpiar,
  cargando,
}: {
  filtros: FiltrosPercepcionesTipo
  empleados: { id: string; numero_empleado: string; nombre: string }[]
  onCambiar: (filtros: FiltrosPercepcionesTipo) => void
  onAplicar: () => void
  onLimpiar: () => void
  cargando: boolean
}) {
  return (
    <div className="flex flex-wrap items-end gap-2 rounded-lg border border-border bg-card p-3">
      <label className="flex flex-col gap-1 text-[11px] text-muted-foreground">
        Empleado
        <select
          className="h-9 max-w-[220px] rounded-md border border-border bg-background px-2 text-[12.5px]"
          value={filtros.id_empleado}
          onChange={(evento) => onCambiar({ ...filtros, id_empleado: evento.target.value })}
        >
          <option value="">Todos</option>
          {empleados.map((empleado) => (
            <option key={empleado.id} value={empleado.id}>
              {empleado.numero_empleado} · {empleado.nombre}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-[11px] text-muted-foreground">
        Concepto
        <select
          className="h-9 rounded-md border border-border bg-background px-2 text-[12.5px]"
          value={filtros.concepto}
          onChange={(evento) => onCambiar({ ...filtros, concepto: evento.target.value as FiltrosPercepcionesTipo["concepto"] })}
        >
          <option value="todos">Todos</option>
          {CONCEPTOS.map((concepto) => (
            <option key={concepto} value={concepto}>{ETIQUETA_CONCEPTO[concepto]}</option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-[11px] text-muted-foreground">
        Periodo desde
        <Input
          type="date"
          value={filtros.periodo_inicio}
          onChange={(evento) => onCambiar({ ...filtros, periodo_inicio: evento.target.value })}
          className="h-9 w-40"
        />
      </label>
      <label className="flex flex-col gap-1 text-[11px] text-muted-foreground">
        Periodo hasta
        <Input
          type="date"
          value={filtros.periodo_fin}
          onChange={(evento) => onCambiar({ ...filtros, periodo_fin: evento.target.value })}
          className="h-9 w-40"
        />
      </label>
      <Button variant="outline" size="sm" onClick={onAplicar} disabled={cargando}>{cargando ? "Buscando…" : "Aplicar"}</Button>
      <Button variant="ghost" size="sm" onClick={onLimpiar} disabled={cargando}>Limpiar</Button>
    </div>
  )
}
