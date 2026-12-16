"use client"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { FiltrosReglas as FiltrosReglasTipo } from "@/types/calculo"

export function FiltrosReglas({
  filtros,
  centros,
  onCambiar,
  onAplicar,
  onLimpiar,
  cargando,
}: {
  filtros: FiltrosReglasTipo
  centros: { id: string; nombre: string }[]
  onCambiar: (filtros: FiltrosReglasTipo) => void
  onAplicar: () => void
  onLimpiar: () => void
  cargando: boolean
}) {
  return (
    <div className="flex flex-wrap items-end gap-2 rounded-lg border border-border bg-card p-3">
      <label className="flex flex-col gap-1 text-[11px] text-muted-foreground">
        Centro
        <select
          className="h-9 rounded-md border border-border bg-background px-2 text-[12.5px]"
          value={filtros.id_centro}
          onChange={(evento) => onCambiar({ ...filtros, id_centro: evento.target.value })}
        >
          <option value="">Todos</option>
          {centros.map((centro) => (
            <option key={centro.id} value={centro.id}>{centro.nombre}</option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-[11px] text-muted-foreground">
        Versión
        <Input
          type="number"
          min={1}
          value={filtros.version}
          onChange={(evento) => onCambiar({ ...filtros, version: evento.target.value })}
          className="h-9 w-24"
          placeholder="Todas"
        />
      </label>
      <label className="flex flex-col gap-1 text-[11px] text-muted-foreground">
        Estado
        <select
          className="h-9 rounded-md border border-border bg-background px-2 text-[12.5px]"
          value={filtros.es_activa}
          onChange={(evento) => onCambiar({ ...filtros, es_activa: evento.target.value as FiltrosReglasTipo["es_activa"] })}
        >
          <option value="todas">Todas</option>
          <option value="activas">Activas</option>
          <option value="inactivas">Inactivas</option>
        </select>
      </label>
      <Button variant="outline" size="sm" onClick={onAplicar} disabled={cargando}>{cargando ? "Buscando…" : "Aplicar"}</Button>
      <Button variant="ghost" size="sm" onClick={onLimpiar} disabled={cargando}>Limpiar</Button>
    </div>
  )
}
