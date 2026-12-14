import { EstadoBadge } from "./estado-badge"
import type { EstadoDesarrollo } from "@/types/shell"

const MENSAJE: Record<EstadoDesarrollo, string> = {
  planificado:
    "Esta pantalla está en el catálogo y todavía no se construye. Llega con la guía de su módulo.",
  en_desarrollo:
    "Esta pantalla está en desarrollo. Su CRUD aún no está disponible para operar.",
  disponible: "Esta pantalla está disponible.",
}

/**
 * Plantilla de las pantallas sin CRUD.
 *
 * Declara el vacío en vez de disimularlo: qué es, de qué módulo, en qué ruta y
 * en qué estado. No hay datos de ejemplo a propósito.
 */
export function PlaceholderModule({
  nombre,
  modulo,
  href,
  estado,
}: {
  nombre: string
  modulo: string
  href: string
  estado: EstadoDesarrollo
}) {
  return (
    <section className="mx-auto w-full max-w-3xl space-y-6 px-6 py-10">
      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            {modulo}
          </p>
          <EstadoBadge estado={estado} compacto />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">{nombre}</h1>
        <p className="max-w-prose text-sm text-muted-foreground">{MENSAJE[estado]}</p>
      </header>

      <dl className="grid gap-3 rounded-md border border-border bg-surface p-4 sm:grid-cols-2">
        <div className="space-y-1">
          <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">Ruta</dt>
          <dd className="break-all font-mono text-xs text-foreground">{href}</dd>
        </div>
        <div className="space-y-1">
          <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">
            Estado en el catálogo
          </dt>
          <dd className="font-mono text-xs text-foreground">{estado}</dd>
        </div>
      </dl>

      <p className="max-w-prose text-xs text-muted-foreground">
        El menú es el mapa de avance: cuando esta pantalla tenga su CRUD, su fila en
        <span className="font-mono"> submodulos </span>
        pasa a
        <span className="font-mono"> disponible </span>
        y el chip lo dice sin tocar una línea de código.
      </p>
    </section>
  )
}
