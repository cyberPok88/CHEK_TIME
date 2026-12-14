import {
  Boxes,
  CalendarClock,
  CalendarRange,
  ChartColumn,
  CircleQuestionMark,
  ClipboardCheck,
  Clock,
  Download,
  Home,
  Radio,
  Scale,
  ScanLine,
  ScrollText,
  Settings,
  ShieldCheck,
  Signature,
  SlidersHorizontal,
  TriangleAlert,
  Users,
  type LucideIcon,
} from "lucide-react"

/**
 * DICCIONARIO DE ICONOS — de una clave de la base a un componente de Lucide.
 *
 * ⚠️ Son DOS diccionarios porque las claves viven en niveles distintos:
 *    `cumplimiento` es espacio y `seguridad` es pantalla. Con un solo mapa, el
 *    menú pintaría el icono del nivel equivocado y nadie lo notaría.
 *
 * ⚠️ `submodulos.icono` está NULL en las 13 filas (13 dic 2026), así que hoy no
 *    hay string de la base que traducir. Cuando una semilla pueble esa columna,
 *    su valor se registra aquí y se consulta ANTES de la clave: no se inventan
 *    nombres para llenar un mapa vacío.
 */

/** El fallback. Se ve, se nota y no rompe la pantalla. */
const ICONO_FALLBACK: LucideIcon = CircleQuestionMark

/** Las 13 pantallas del catálogo, más `inicio`, que es clave del Shell. */
const ICONOS_SUBMODULO: Record<string, LucideIcon> = {
  // Clave del SHELL, no del catálogo: el ítem Inicio (decisión №4 de la Parte 0).
  inicio: Home,
  configuracion: SlidersHorizontal,
  seguridad: ShieldCheck,
  empleados: Users,
  turnos: CalendarClock,
  marcajes: ScanLine,
  canales: Radio,
  incidencias: TriangleAlert,
  correcciones: ClipboardCheck,
  cortes: CalendarRange,
  acuerdos: Signature,
  auditoria: ScrollText,
  exportaciones: Download,
  reportes: ChartColumn,
}

/** Los 5 espacios de trabajo y el cajón de los no clasificados. */
const ICONOS_ESPACIO: Record<string, LucideIcon> = {
  jornada: Clock,
  equipo: Users,
  cumplimiento: Scale,
  analisis: ChartColumn,
  administracion: Settings,
  otros: Boxes,
}

/** Icono de un espacio. Clave desconocida → fallback, nunca un crash. */
export function iconoDeEspacio(clave: string): LucideIcon {
  return ICONOS_ESPACIO[clave] ?? ICONO_FALLBACK
}

/** Icono de una pantalla. Clave desconocida → el mismo fallback. */
export function iconoDeSubmodulo(clave: string): LucideIcon {
  return ICONOS_SUBMODULO[clave] ?? ICONO_FALLBACK
}
