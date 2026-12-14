import Link from "next/link"
import { iconoDeSubmodulo } from "@/config/icon-map"
import { cn } from "@/lib/utils"
import type { NavItem as ItemMenu } from "@/types/shell"

/**
 * Una fila del menú.
 *
 * Sin directiva 'use client': no tiene estado ni eventos propios. `onNavegar`
 * lo pasa el Sidebar para cerrar el drawer en móvil, y esa función ya vive en
 * un componente de cliente, así que el ítem se empaqueta con él.
 */
export function NavItem({
  item,
  activo,
  colapsado = false,
  onNavegar,
}: {
  item: ItemMenu
  activo: boolean
  colapsado?: boolean
  onNavegar?: () => void
}) {
  const Icono = iconoDeSubmodulo(item.clave)

  return (
    <Link
      href={item.href}
      onClick={onNavegar}
      title={colapsado ? item.nombre : undefined}
      aria-current={activo ? "page" : undefined}
      className={cn(
        "group relative flex items-center gap-2.5 rounded-md px-2.5 text-sm transition-colors",
        "h-11 md:h-[34px]",
        activo
          ? "bg-surface-raised font-medium text-primary"
          : "text-muted-foreground hover:bg-hover-background hover:text-foreground",
      )}
    >
      {activo && (
        <span
          aria-hidden
          className="absolute bottom-1.5 left-0 top-1.5 w-0.5 rounded-full bg-primary"
        />
      )}
      <Icono aria-hidden className="h-4 w-4 shrink-0" />
      {!colapsado && <span className="truncate">{item.nombre}</span>}
    </Link>
  )
}
