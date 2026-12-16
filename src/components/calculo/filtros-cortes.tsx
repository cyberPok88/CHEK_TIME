"use client"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ESTADOS_CORTE, type FiltrosCortes as FiltrosCortesTipo } from "@/types/calculo"

export function FiltrosCortes({
  filtros,
  onCambiar,
  onAplicar,
  onLimpiar,
  cargando,
}: {
  filtros: FiltrosCortesTipo
  onCambiar: (filtros: FiltrosCortesTipo) => void
  onAplicar: () => void
  onLimpiar: () => void
  cargando?: boolean
}) {
  return (
    <div className="flex flex-wrap items-end gap-2">
      <label className="flex flex-col gap-1 text-[11px] font-medium text-muted-foreground">
        Periodo desde
        <Input type="date" className="h-9 w-[150px]" value={filtros.periodo_inicio} onChange={(e) => onCambiar({ ...filtros, periodo_inicio: e.target.value })} />
      </label>
      <label className="flex flex-col gap-1 text-[11px] font-medium text-muted-foreground">
        Periodo hasta
        <Input type="date" className="h-9 w-[150px]" value={filtros.periodo_fin} onChange={(e) => onCambiar({ ...filtros, periodo_fin: e.target.value })} />
      </label>
      <label className="flex flex-col gap-1 text-[11px] font-medium text-muted-foreground">
        Estado
        <select className="h-9 rounded-md border border-border bg-background px-2 text-[13px]" value={filtros.estado} onChange={(e) => onCambiar({ ...filtros, estado: e.target.value as FiltrosCortesTipo["estado"] })}>
          <option value="todos">Todos</option>
          {ESTADOS_CORTE.map((estado) => (
            <option key={estado.valor} value={estado.valor}>{estado.etiqueta}</option>
          ))}
        </select>
      </label>
      <Button variant="outline" size="sm" onClick={onAplicar} disabled={cargando}>{cargando ? "Buscando…" : "Aplicar"}</Button>
      <Button variant="ghost" size="sm" onClick={onLimpiar} disabled={cargando}>Limpiar</Button>
    </div>
  )
}
