import { ChevronDown } from "lucide-react"
import { iconoDeEspacio } from "@/config/icon-map"
import { cn } from "@/lib/utils"
import { NavItem } from "./nav-item"
import type { NavGrupo } from "@/types/shell"

/**
 * Un grupo del menú: un espacio de trabajo con sus pantallas.
 *
 * El acordeón es controlado a propósito: `abierto` y `onAlternar` llegan por
 * props. Así el estado plegado vive en un solo lugar (sidebar-store) y este
 * componente se puede pintar con datos inventados.
 */
export function NavGroup({
  grupo,
  abierto,
  onAlternar,
  rutaActiva,
  onNavegar,
}: {
  grupo: NavGrupo
  abierto: boolean
  onAlternar: () => void
  rutaActiva: string
  onNavegar?: () => void
}) {
  const Icono = iconoDeEspacio(grupo.clave)
  const idLista = `grupo-${grupo.id}`

  return (
    <li>
      <button
        type="button"
        onClick={onAlternar}
        aria-expanded={abierto}
        aria-controls={idLista}
        className={cn(
          "flex h-9 w-full items-center gap-2.5 rounded-md px-2.5",
          "text-[11px] font-semibold uppercase tracking-wide text-muted-foreground",
          "transition-colors hover:bg-hover-background hover:text-foreground",
        )}
      >
        <Icono aria-hidden className="h-3.5 w-3.5 shrink-0" />
        <span className="flex-1 truncate text-left">{grupo.nombre}</span>
        <ChevronDown
          aria-hidden
          className={cn("h-3.5 w-3.5 transition-transform", abierto && "rotate-180")}
        />
      </button>

      {abierto && (
        <ul id={idLista} className="mt-0.5 space-y-0.5 pl-2">
          {grupo.items.map((item) => (
            <li key={item.href}>
              <NavItem item={item} activo={item.href === rutaActiva} onNavegar={onNavegar} />
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}
