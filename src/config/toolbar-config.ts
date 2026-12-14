import { Check, Download, Lock, Pencil, Plus, Send } from "lucide-react"
import type { ToolbarAction } from "@/types/shell"

/**
 * BARRA DE ACCIONES POR RUTA — el diccionario central del Shell.
 *
 * Cada botón declara su `accion` (una de las 8 claves de `acciones`), aunque en
 * la 0.6 se pinte deshabilitado: la 0.7 lo cruza contra `permisos_acciones` y
 * lo enciende sin tocar este archivo ni la barra.
 *
 * Las rutas son los 13 href del catálogo, carácter por carácter. Una clave que
 * no coincida no rompe el build: produce una barra vacía en esa pantalla.
 *
 * ⚠️ `borrar` no aparece en ninguna ruta: en este producto nada se borra —se
 *    archiva, se corrige o se cierra— y una acción que no existe en la
 *    operación no debe existir en la barra.
 *
 * ⚠️ `reportes` va vacío a propósito: la matriz de la 0.4 no concede `exportar`
 *    a ningún rol ahí. Cuando se siembre, se agrega aquí y la 0.7 lo muestra
 *    solo a quien lo tenga.
 */
export const TOOLBAR_POR_RUTA: Record<string, ToolbarAction[]> = {
  "/dashboard/configuracion": [
    { id: "editar", label: "Editar configuración", accion: "editar", variant: "default", icono: Pencil },
  ],
  "/dashboard/seguridad": [
    { id: "invitar", label: "Invitar usuario", accion: "invitar", variant: "default", icono: Send },
    // La etiqueta del catálogo es el RESPALDO de la pestaña por defecto (Usuarios), donde
    // `editar` cambia el rol de las cuentas seleccionadas. En la pestaña Roles, la pantalla
    // declara la suya («Nuevo rol»): el catálogo es por RUTA, y la ruta tiene tres pestañas.
    { id: "editar", label: "Cambiar rol", accion: "editar", variant: "outline", icono: Pencil },
  ],
  // ⚠️ `/dashboard/empleados` NO declara `crear` (14 Dic 2026): el alta dejó de ser un botón de
  // la barra — el proceso es **enrolar en el reloj** y confirmar el alta que la app **propone** al
  // detectar a quien falta en el padrón (superficie 7). Conserva `editar`, que actúa sobre la
  // ficha abierta. La única excepción es el padrón vacío (arranque), y vive en la pantalla.
  "/dashboard/empleados": [
    { id: "editar", label: "Editar", accion: "editar", variant: "outline", icono: Pencil },
  ],
  "/dashboard/turnos": [
    { id: "crear", label: "Nuevo turno", accion: "crear", variant: "default", icono: Plus },
    { id: "editar", label: "Editar", accion: "editar", variant: "outline", icono: Pencil },
  ],
  "/dashboard/marcajes": [
    { id: "crear", label: "Registrar marcaje", accion: "crear", variant: "default", icono: Plus },
    { id: "exportar", label: "Exportar", accion: "exportar", variant: "outline", icono: Download },
  ],
  "/dashboard/canales": [
    { id: "crear", label: "Nuevo canal", accion: "crear", variant: "default", icono: Plus },
    { id: "editar", label: "Editar", accion: "editar", variant: "outline", icono: Pencil },
  ],
  "/dashboard/incidencias": [
    { id: "crear", label: "Registrar incidencia", accion: "crear", variant: "default", icono: Plus },
    { id: "editar", label: "Editar", accion: "editar", variant: "outline", icono: Pencil },
    { id: "aprobar", label: "Aprobar", accion: "aprobar", variant: "secondary", icono: Check },
  ],
  "/dashboard/correcciones": [
    { id: "crear", label: "Solicitar corrección", accion: "crear", variant: "default", icono: Plus },
    { id: "aprobar", label: "Aprobar", accion: "aprobar", variant: "secondary", icono: Check },
  ],
  "/dashboard/cortes": [
    { id: "cerrar", label: "Cerrar periodo", accion: "cerrar", variant: "default", icono: Lock },
    { id: "exportar", label: "Exportar", accion: "exportar", variant: "outline", icono: Download },
  ],
  "/dashboard/acuerdos": [
    { id: "crear", label: "Nuevo acuerdo", accion: "crear", variant: "default", icono: Plus },
  ],
  "/dashboard/auditoria": [
    { id: "exportar", label: "Exportar auditoría", accion: "exportar", variant: "outline", icono: Download },
  ],
  "/dashboard/exportaciones": [
    { id: "crear", label: "Generar exportación", accion: "crear", variant: "default", icono: Plus },
    { id: "exportar", label: "Descargar", accion: "exportar", variant: "outline", icono: Download },
  ],
  // La 0.4 no concede `exportar` en reportes a ningún rol: la barra va vacía.
  "/dashboard/reportes": [],
  // Guía 1.0 — el hub de catálogos. La etiqueta de `crear` es el RESPALDO: cada
  // catálogo declara la suya («Nuevo centro», «Nuevo motivo»…) porque la ruta tiene
  // siete, y el catálogo de la barra es por RUTA, no por catálogo. Mismo criterio
  // que la pestaña Roles de la 0.10.
  "/dashboard/catalogos": [
    { id: "crear", label: "Nuevo", accion: "crear", variant: "default", icono: Plus },
    { id: "exportar", label: "Exportar", accion: "exportar", variant: "outline", icono: Download },
  ],
}

/** Las acciones de una ruta. Sin entrada → arreglo vacío, nunca `undefined`. */
export function accionesDeRuta(href: string): ToolbarAction[] {
  return TOOLBAR_POR_RUTA[href] ?? []
}
