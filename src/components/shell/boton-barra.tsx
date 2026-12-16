"use client"

import {
  Check,
  Download,
  Eye,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  UserPlus,
  type LucideIcon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { useAccionesPagina } from "@/lib/stores/acciones-pagina-store"
import type { AccionClave, ToolbarVariant } from "@/types/shell"

/**
 * LAS DOS HOJAS CLIENTE DE LA BARRA.
 *
 * ⚠️ El icono se resuelve AQUÍ, de la clave, y no se recibe por props: un componente
 *    de React no es serializable y no cruza del servidor al cliente. Pasarlo hacía que
 *    la ruta respondiera 500 (medido: /dashboard/marcajes).
 *
 * ⚠️ Y la ETIQUETA y la VARIANTE también se resuelven aquí: la pantalla puede declararlas
 *    por pestaña (`label`, `variant`) y mandan sobre el catálogo del servidor. El catálogo
 *    sigue decidiendo qué acciones existen en la ruta y el RBAC cuáles permite; esto decide
 *    cómo se leen. Sin esto, un botón decía «Editar permisos» y cambiaba un rol.
 *
 * ⚠️ `oculta` no pinta el botón. Un botón apagado que no aplica a la pestaña es ruido con
 *    el motivo escondido en un `title` que nadie pasa el ratón a leer.
 */
const ICONOS: Record<AccionClave, LucideIcon> = {
  ver: Eye,
  crear: Plus,
  editar: Pencil,
  borrar: Trash2,
  exportar: Download,
  aprobar: Check,
  cerrar: Lock,
  invitar: UserPlus,
}

export function BotonBarra({
  id,
  accion,
  label,
  variant,
}: {
  /** El id del botón en `toolbar-config.ts`: el store se indexa por este, no por la acción. */
  id: string
  accion: AccionClave
  /** La del catálogo: es el respaldo mientras la pantalla no registra la suya. */
  label: string
  variant: ToolbarVariant
}) {
  const registrada = useAccionesPagina((estado) => estado.acciones[id])

  // Lo que la pantalla declaró manda. `??` y no `||`: una etiqueta vacía es un error de la
  // pantalla, no una invitación a usar la del catálogo en silencio.
  const texto = registrada?.label ?? label
  // El icono de la acción es el respaldo; la pantalla puede sustituirlo por una clave
  // serializable (`icono: "refrescar"`). Un componente de React no cruza del servidor.
  const Icono = registrada?.icono === "refrescar" ? RefreshCw : (ICONOS[accion] ?? Plus)
  const grande = registrada?.tamano === "grande"
  const aviso = Boolean(registrada?.aviso)

  if (registrada?.oculta) return null

  const viva = Boolean(registrada) && !registrada?.deshabilitada
  const motivo = registrada
    ? (registrada.pendiente ?? "no disponible todavía")
    : "tu rol puede hacerlo; la pantalla aún no lo habilita"

  return (
    <Button
      variant={registrada?.variant ?? variant}
      size="sm"
      className={cn(
        grande && "h-12 px-5 text-lg",
        aviso && "border-warning/40 bg-warning-bg text-warning hover:bg-warning-bg/70",
      )}
      disabled={!viva}
      onClick={registrada?.onEjecutar}
      title={viva ? texto : `${texto} — ${motivo}`}
    >
      <Icono aria-hidden className={grande ? "h-5 w-5" : "h-3.5 w-3.5"} />
      {texto}
    </Button>
  )
}

/**
 * Cuántas de las acciones declaradas están vivas.
 *
 * ⚠️ Cuenta las VISIBLES, no las del catálogo: si la pestaña esconde dos botones, «1 de 2
 *    habilitadas» sería un reproche por botones que no están. Mientras la pantalla no
 *    registra nada (antes de hidratar) se usa el total del servidor, que es lo que el HTML
 *    trae pintado.
 */
export function ContadorBarra({ total }: { total: number }) {
  const registradas = useAccionesPagina((estado) => estado.acciones)

  const visibles = Object.values(registradas).filter((accion) => accion && !accion.oculta)
  const habilitadas = visibles.filter((accion) => accion && !accion.deshabilitada).length
  const cuenta = visibles.length === 0 ? total : visibles.length

  return (
    <p className="ml-auto text-[11px] text-muted-foreground">
      {habilitadas >= cuenta ? "Acciones de esta pantalla" : `${habilitadas} de ${cuenta} habilitadas`}
    </p>
  )
}
