"use client"

import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { PanelLeftClose, X } from "lucide-react"
import { iconoDeEspacio } from "@/config/icon-map"
import { NavGroup } from "./nav/nav-group"
import { NavItem } from "./nav/nav-item"
import { menuSecundarioDe } from "@/config/sidebar-config"
import { useSidebar } from "@/lib/stores/sidebar-store"
import { cn } from "@/lib/utils"
import type { NavGrupo } from "@/types/shell"

/**
 * La única ruta del menú que NO viene del catálogo.
 *
 * `/dashboard` existe desde la 0.5, no tiene fila en `submodulos` y no concede
 * nada: el acceso lo decide el layout en el servidor. Sembrarla sería SQL, y la
 * 0.6 no emite SQL (decisión 1).
 */
const INICIO = { clave: "inicio", nombre: "Inicio", href: "/dashboard", estado: "disponible" as const }

/** Contrato de clases de la Parte 2: scroll discreto y transición con reduced-motion. */
const CLASES_SCROLL =
  "[scrollbar-width:thin] [scrollbar-color:oklch(var(--border))_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-border"
const CLASES_TRANSICION =
  "transition-[width,transform,opacity] duration-150 ease-out motion-reduce:transition-none"

export function Sidebar({ grupos, totalPantallas }: { grupos: NavGrupo[]; totalPantallas: number }) {
  const ruta = usePathname()
  const plegado = useSidebar((estado) => estado.isCollapsed)
  const abiertos = useSidebar((estado) => estado.gruposAbiertos)
  const movilAbierto = useSidebar((estado) => estado.isMobileOpen)
  const alternarColapso = useSidebar((estado) => estado.alternarColapso)
  const alternarGrupo = useSidebar((estado) => estado.alternarGrupo)
  const cerrarDrawer = useSidebar((estado) => estado.cerrarDrawer)

  // Cuando el usuario abre el rail a mano en una pantalla que lo contrae sola.
  // Se guarda CON la ruta: al navegar, `abiertoAMano` deja de coincidir y el rail
  // vuelve a decidir por su regla — sin un efecto que reinicie estado, que es como
  // se cuela el lint de `set-state-in-effect`.
  const [abiertoEn, setAbiertoEn] = React.useState<string | null>(null)
  const abiertoAMano = abiertoEn === ruta

  // El rail es de escritorio: con el drawer abierto en móvil siempre hay nombres.
  //
  // ⚠️ Una ruta con menú propio (el hub de catálogos) CONTRAE el rail, pero **no lo
  //    bloquea**: el usuario puede abrirlo, y esa decisión manda mientras siga en la
  //    pantalla. Al salir se olvida y el rail vuelve a su preferencia guardada.
  const forzadoPorRuta = menuSecundarioDe(ruta) !== null && !abiertoAMano
  const colapsado = (plegado || forzadoPorRuta) && !movilAbierto

  /**
   * Abrir el rail SIEMPRE se puede, por dos motivos que hay que quitar a la vez:
   * la preferencia guardada (`plegado`) y la ruta que lo contrae. Si sólo se quitara
   * uno, quien tenía el rail plegado de antes no podría abrirlo ni dentro de
   * catálogos — un caso límite que este arreglo tenía y el fingerprint no veía.
   */
  const expandir = () => {
    setAbiertoEn(ruta)
    if (plegado) alternarColapso()
  }

  /** El botón del encabezado: alterna, y si está contraído por la ruta, lo abre. */
  const alternarRail = () => (colapsado ? expandir() : alternarColapso())

  /** En el rail, un grupo abre el menú y despliega ese grupo. */
  const abrirGrupoEnRail = (idGrupo: string) => {
    expandir()
    if (!abiertos.includes(idGrupo)) alternarGrupo(idGrupo)
  }

  return (
    <>
      {movilAbierto && (
        <div
          aria-hidden
          onClick={cerrarDrawer}
          className="fixed inset-0 z-40 bg-black/50 md:hidden"
        />
      )}

      <aside
        className={cn(
          "z-50 flex shrink-0 flex-col border-r border-border bg-surface-2",
          "fixed inset-y-0 left-0 md:sticky md:top-0 md:h-dvh",
          CLASES_TRANSICION,
          colapsado ? "w-60 md:w-16" : "w-60",
          movilAbierto ? "translate-x-0" : "-translate-x-full md:translate-x-0",
        )}
      >
        <div className="flex h-14 items-center gap-2 border-b border-border px-3">
          {colapsado ? (
            /*
             * En el rail el reloj es la marca Y el botón que expande: en 64 px no
             * caben el wordmark + un botón de panel. El reloj solo se ve aquí.
             */
            <button
              type="button"
              onClick={alternarRail}
              aria-label="Expandir el menú"
              title="Expandir el menú"
              className="mx-auto flex h-9 w-9 items-center justify-center rounded-md text-foreground hover:bg-hover-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Image
                src="/img/RELOJICON.png"
                alt=""
                width={2000}
                height={2000}
                sizes="36px"
                className="h-9 w-auto dark:invert"
              />
            </button>
          ) : (
            <>
              <Link
                href="/dashboard"
                onClick={cerrarDrawer}
                className="flex min-w-0 items-center gap-2 text-foreground"
              >
                <span className="text-2xl font-bold leading-none tracking-tight">ChekTime</span>
                <Image
                  src="/img/RELOJICON.png"
                  alt=""
                  width={2000}
                  height={2000}
                  sizes="36px"
                  className="h-9 w-auto shrink-0 dark:invert"
                />
              </Link>

              <button
                type="button"
                onClick={alternarRail}
                aria-label="Plegar el menú"
                title="Plegar el menú"
                className="ml-auto hidden h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-hover-background hover:text-foreground md:flex"
              >
                <PanelLeftClose aria-hidden className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={cerrarDrawer}
                aria-label="Cerrar el menú"
                className="ml-auto flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-hover-background md:hidden"
              >
                <X aria-hidden className="h-4 w-4" />
              </button>
            </>
          )}
        </div>

        <nav className={cn("flex-1 overflow-y-auto p-2", CLASES_SCROLL)}>
          <ul className="space-y-0.5">
            <li>
              <NavItem
                item={INICIO}
                activo={ruta === INICIO.href}
                colapsado={colapsado}
                onNavegar={cerrarDrawer}
              />
            </li>

            {colapsado
              ? grupos.map((grupo) => {
                  // En el rail se ve UN icono por grupo, no sus pantallas. Antes se
                  // aplanaban los ítems y el rail mostraba las catorce de golpe: un
                  // rail con nombres no es un rail, es el menú encogido.
                  const Icono = iconoDeEspacio(grupo.clave)
                  const activo = grupo.items.some((item) => item.href === ruta)

                  return (
                    <li key={grupo.id}>
                      <button
                        type="button"
                        onClick={() => abrirGrupoEnRail(grupo.id)}
                        aria-label={grupo.nombre}
                        title={grupo.nombre}
                        aria-current={activo ? "page" : undefined}
                        className={cn(
                          "flex h-10 w-full items-center justify-center rounded-md transition-colors",
                          activo
                            ? "bg-primary-bg text-primary"
                            : "text-muted-foreground hover:bg-hover-background hover:text-foreground",
                        )}
                      >
                        <Icono aria-hidden className="h-4 w-4" />
                      </button>
                    </li>
                  )
                })
              : grupos.map((grupo) => (
                  <NavGroup
                    key={grupo.id}
                    grupo={grupo}
                    abierto={abiertos.includes(grupo.id)}
                    onAlternar={() => alternarGrupo(grupo.id)}
                    rutaActiva={ruta}
                    onNavegar={cerrarDrawer}
                  />
                ))}
          </ul>
        </nav>

        {!colapsado && (
          <p className="border-t border-border px-3 py-2 text-[11px] text-muted-foreground">
            {grupos.length} {grupos.length === 1 ? "espacio" : "espacios"} · {totalPantallas}{" "}
            pantallas
          </p>
        )}
      </aside>
    </>
  )
}
