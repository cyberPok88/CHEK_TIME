"use client"

import type { ComponentType } from "react"
import Link from "next/link"
import { ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"

/**
 * NAVEGACIÓN AGRUPADA Y COLAPSABLE (Kit 0.8 · promovida desde la Guía 1.0).
 *
 * ⭐ Una pieza para dos consumidores: el **menú secundario del hub de catálogos** (hoy)
 *    y el **sidebar del Shell** (declarado). Por eso vive en `components/ui/` y la guía
 *    la **importa**, no la reescribe.
 *
 * ⭐ Los grupos vienen **PLEGADOS por defecto** (`abiertos` arranca vacío en quien la
 *    usa). Con catorce pantallas abiertas de golpe no se encuentra nada.
 *
 * ⭐ Y tiene **dos tonos**, porque un menú de sección no puede verse igual que el global:
 *    si se parecen, el usuario no sabe en qué nivel está.
 *
 *    · `base`    — sobrio y compacto: el menú de siempre.
 *    · `seccion` — el de un módulo con muchos submódulos: grupo más grande, ítem más
 *                  grande, **barra de acento** a la izquierda y el activo **relleno**.
 *                  Se lee como «esto es el menú de ESTA sección», no como el de la app.
 *
 * ⚠️ El grupo es **controlado**: `abiertos` y `onAlternar` llegan por props. El estado
 *    plegado vive en el consumidor, así que esta pieza se puede pintar con datos
 *    inventados y no sorprende a nadie.
 *
 * ⚠️ Un ítem con `href` es **navegación** (`Link`); sin él es una **acción**
 *    (`button`). Los dos casos existen: el Shell navega a rutas y el hub cambia el
 *    catálogo activo sin salir de la página.
 */
export type IconoMenu = ComponentType<{ className?: string; "aria-hidden"?: boolean }>

export type ItemNavAgrupado = {
  clave: string
  nombre: string
  icono?: IconoMenu
  /** Si viene, el ítem navega. Sin `href`, ejecuta `onElegir`. */
  href?: string
  activo?: boolean
  /** El contador de la derecha (los catálogos del hub lo usan). */
  cuenta?: number
  onElegir?: () => void
}

export type GrupoNavAgrupado = {
  id: string
  nombre: string
  icono?: IconoMenu
  items: readonly ItemNavAgrupado[]
}

export type TonoNavAgrupado = "base" | "seccion"

/** Los dos rostros. Todo por tokens: la pieza no tiene colores literales. */
const TONO = {
  base: {
    grupo: "h-8 gap-2 px-2 text-[9.5px] tracking-[0.09em] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
    grupoIcono: "h-3.5 w-3.5 shrink-0",
    lista: "mt-0.5 pl-2",
    item: "gap-2 rounded-md px-2 py-1.5 text-[12.5px] border-l-[3px] border-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
    itemIcono: "h-3.5 w-3.5 shrink-0 opacity-70",
    activo: "bg-primary-bg font-semibold text-primary",
    cuenta: "bg-surface-2 text-muted-foreground",
    cuentaActiva: "bg-primary text-primary-fg",
  },
  seccion: {
    grupo: "h-9 gap-2.5 px-2 text-[11px] tracking-[0.08em] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
    grupoIcono: "h-4 w-4 shrink-0",
    lista: "mt-1 ml-3 space-y-0.5 border-l border-border pl-3",
    item: "gap-2.5 rounded-r-md px-2.5 py-2 text-[13.5px] border-l-[3px] -ml-3 pl-3 border-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
    itemIcono: "h-4 w-4 shrink-0 opacity-75",
    activo: "border-primary bg-primary font-semibold text-primary-fg shadow-sm",
    cuenta: "bg-surface text-muted-foreground",
    cuentaActiva: "bg-primary-fg/25 text-primary-fg",
  },
} satisfies Record<TonoNavAgrupado, Record<string, string>>

export function NavAgrupado({
  grupos,
  abiertos,
  onAlternar,
  etiqueta,
  tono = "base",
  className,
}: {
  grupos: readonly GrupoNavAgrupado[]
  abiertos: readonly string[]
  onAlternar: (idGrupo: string) => void
  /** El `aria-label` de la navegación. */
  etiqueta: string
  /** El rostro. `seccion` para un menú que pertenece a un módulo, no a la app. */
  tono?: TonoNavAgrupado
  className?: string
}) {
  const clases = TONO[tono]

  return (
    <nav aria-label={etiqueta} className={cn("space-y-1", className)}>
      {grupos.map((grupo) => {
        if (grupo.items.length === 0) return null

        const desplegado = abiertos.includes(grupo.id)
        const idLista = `nav-${grupo.id}`
        const IconoGrupo = grupo.icono
        const conActivo = grupo.items.some((item) => item.activo)

        return (
          <div key={grupo.id}>
            <button
              type="button"
              onClick={() => onAlternar(grupo.id)}
              aria-expanded={desplegado}
              aria-controls={idLista}
              className={cn(
                "flex w-full items-center rounded-md font-bold uppercase text-muted-foreground",
                "transition-colors hover:bg-hover-background hover:text-foreground",
                clases.grupo,
                // Con el grupo plegado, el usuario ve que ahí dentro está su pantalla.
                !desplegado && conActivo && "text-foreground",
              )}
            >
              {IconoGrupo && (
                <span
                  className={cn(
                    tono === "seccion" &&
                      cn(
                        "grid h-6 w-6 shrink-0 place-items-center rounded-md",
                        conActivo ? "bg-primary text-primary-fg" : "bg-surface-2 text-muted-foreground",
                      ),
                  )}
                >
                  <IconoGrupo aria-hidden className={clases.grupoIcono} />
                </span>
              )}
              <span className="flex-1 truncate text-left">{grupo.nombre}</span>
              <ChevronDown
                aria-hidden
                className={cn("h-3.5 w-3.5 shrink-0 transition-transform", desplegado && "rotate-180")}
              />
            </button>

            {desplegado && (
              <ul id={idLista} className={clases.lista}>
                {grupo.items.map((item) => {
                  const Icono = item.icono

                  const contenido = (
                    <>
                      {Icono && <Icono aria-hidden className={clases.itemIcono} />}
                      <span className="min-w-0 flex-1 truncate">{item.nombre}</span>
                      {item.cuenta !== undefined && (
                        <span
                          className={cn(
                            "rounded-full px-1.5 py-px text-[10.5px] font-semibold tabular-nums",
                            item.activo ? clases.cuentaActiva : clases.cuenta,
                          )}
                        >
                          {item.cuenta}
                        </span>
                      )}
                    </>
                  )

                  const clasesItem = cn(
                    "flex w-full items-center text-left transition-colors",
                    clases.item,
                    item.activo ? clases.activo : "text-foreground hover:bg-hover-background",
                  )

                  return (
                    <li key={item.clave}>
                      {item.href ? (
                        <Link
                          href={item.href}
                          aria-current={item.activo ? "page" : undefined}
                          className={clasesItem}
                        >
                          {contenido}
                        </Link>
                      ) : (
                        <button
                          type="button"
                          onClick={item.onElegir}
                          aria-current={item.activo ? "page" : undefined}
                          className={clasesItem}
                        >
                          {contenido}
                        </button>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        )
      })}
    </nav>
  )
}
