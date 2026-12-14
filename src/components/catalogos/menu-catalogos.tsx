"use client"

import * as React from "react"
import { Building2, CalendarDays, Clock, Layers, MapPin, Scale, SlidersHorizontal, Tags } from "lucide-react"
import { NavAgrupado, type GrupoNavAgrupado, type IconoMenu } from "@/components/ui/nav-agrupado"
import { CATALOGOS } from "@/components/catalogos/catalogos-config"
import { GRUPOS, type ClaveCatalogo, type Conteos } from "@/types/catalogos"

/**
 * EL MENÚ DE LA SECCIÓN (Guía 1.0).
 *
 * ⭐ Los tres grupos y sus catálogos con **icono y contador**. La navegación la pinta
 *    `NavAgrupado` —la pieza del kit— en su tono **`seccion`**: no es el menú de la
 *    app, es el de ESTA pantalla, y se nota.
 *
 * ⭐ La cabecera («CATÁLOGOS · 7 en 3 grupos») es lo que explica por qué hay un menú
 *    lateral aquí: el módulo tiene siete catálogos y sin él serían una lista larga.
 *
 * ⚠️ Los grupos nacen **PLEGADOS**. Con los siete abiertos, el menú se lee como una
 *    lista y no como tres grupos.
 *
 * ⚠️ Los iconos son **presentación** y viven aquí, no en el registro: un catálogo es un
 *    dato (clave, grupo, columnas, campos) y el dibujo de su icono cambia sin tocar la
 *    config. Un catálogo sin icono cae al respaldo y no rompe nada.
 */

const ICONO_GRUPO: Record<string, IconoMenu> = {
  empresa: Building2,
  estructura: MapPin,
  tiempo: Clock,
}

const ICONO_CATALOGO: Record<ClaveCatalogo, IconoMenu> = {
  empresa: Building2,
  parametros: SlidersHorizontal,
  centros: MapPin,
  areas: Layers,
  festivos: CalendarDays,
  motivos: Tags,
  reglas: Scale,
}

export function MenuCatalogos({
  activo,
  conteos,
  onElegir,
}: {
  activo: ClaveCatalogo
  conteos: Conteos
  onElegir: (clave: ClaveCatalogo) => void
}) {
  // Todos plegados al entrar. El usuario abre el grupo que necesita.
  const [abiertos, setAbiertos] = React.useState<string[]>([])

  const alternar = (idGrupo: string) =>
    setAbiertos((previo) =>
      previo.includes(idGrupo) ? previo.filter((id) => id !== idGrupo) : [...previo, idGrupo],
    )

  const grupos = React.useMemo<GrupoNavAgrupado[]>(
    () =>
      GRUPOS.map((grupo) => ({
        id: grupo.clave,
        nombre: grupo.etiqueta,
        icono: ICONO_GRUPO[grupo.clave],
        items: CATALOGOS.filter((config) => config.grupo === grupo.clave).map((config) => ({
          clave: config.clave,
          nombre: config.nombre,
          icono: ICONO_CATALOGO[config.clave],
          activo: config.clave === activo,
          cuenta: conteos[config.clave],
          onElegir: () => onElegir(config.clave),
        })),
      })),
    [activo, conteos, onElegir],
  )

  return (
    <div className="space-y-3">
      {/* La cabecera: por qué existe este menú. */}
      <div className="space-y-1 rounded-lg bg-primary-bg px-3 py-2.5">
        <p className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-primary">Sección</p>
        <p className="text-[13.5px] font-bold leading-tight text-foreground">Catálogos</p>
      </div>

      <NavAgrupado
        grupos={grupos}
        abiertos={abiertos}
        onAlternar={alternar}
        etiqueta="Catálogos de la sección"
        tono="seccion"
      />
    </div>
  )
}
