"use client"

import { usePathname } from "next/navigation"
import { Building2, Menu } from "lucide-react"
import { Apariencia } from "./apariencia"
import { Avatar } from "./avatar"
import { BotonSalir } from "@/components/auth/boton-salir"
import { useSidebar } from "@/lib/stores/sidebar-store"
import type { EmpresaSesion } from "@/types/auth"
import type { NavGrupo } from "@/types/shell"

export function Topbar({
  empresa,
  nombre,
  rol,
  grupos,
}: {
  empresa: EmpresaSesion | null
  nombre: string
  rol: string
  grupos: NavGrupo[]
}) {
  const ruta = usePathname()
  const abrirDrawer = useSidebar((estado) => estado.abrirDrawer)

  const item = grupos.flatMap((grupo) => grupo.items).find((pantalla) => pantalla.href === ruta)
  const grupo = grupos.find((modulo) => modulo.items.some((pantalla) => pantalla.href === ruta))

  const titulo = ruta === "/dashboard" ? "Inicio" : (item?.nombre ?? "Panel")
  const contexto = grupo?.nombre ?? "ChekTime"
  const cliente = empresa?.nombre_comercial ?? empresa?.razon_social ?? "Plataforma"

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border bg-surface px-3 sm:px-4">
      <button
        type="button"
        onClick={abrirDrawer}
        aria-label="Abrir menú"
        className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-hover-background hover:text-foreground md:hidden"
      >
        <Menu aria-hidden className="h-4 w-4" />
      </button>

      <div className="min-w-0 flex-1">
        <p className="truncate text-[11px] uppercase tracking-wide text-muted-foreground">
          {contexto}
        </p>
        <h1 className="truncate text-sm font-semibold tracking-tight">{titulo}</h1>
      </div>

      <span
        className="hidden max-w-[16rem] items-center gap-1.5 rounded-full border border-border bg-surface-2 px-2.5 py-1 text-xs text-muted-foreground lg:inline-flex"
        title={cliente}
      >
        <Building2 aria-hidden className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">{cliente}</span>
      </span>

      <Apariencia />

      <div className="flex items-center gap-2">
        <Avatar nombre={nombre} />
        <div className="hidden sm:block">
          <p className="max-w-[12rem] truncate text-xs font-medium">{nombre}</p>
          <p className="text-[11px] text-muted-foreground">{rol}</p>
        </div>
      </div>

      <BotonSalir />
    </header>
  )
}
