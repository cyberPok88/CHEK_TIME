import { Download, Pencil, Plus, RefreshCw, Send } from "lucide-react"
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
  ],
  "/dashboard/programacion": [
    { id: "crear", label: "Asignar turno", accion: "crear", variant: "default", icono: Plus },
  ],
  "/dashboard/marcajes": [
    // 1.3: dos botones que comparten `editar` en el RBAC, con id propio para que la
    // pantalla pueda darles manejadores distintos (el store de acciones se indexa por id).
    // Se quitaron «Registrar marcaje» (kiosco/PWA diferidos, M-D1) y «Exportar» (M18).
    { id: "conciliar", label: "Conciliar padrón", accion: "editar", variant: "default", icono: Pencil },
    { id: "patron", label: "Patrón de marcaje", accion: "editar", variant: "outline", icono: Pencil },
    { id: "actualizar", label: "Actualizar", accion: "ver", variant: "outline", icono: RefreshCw },
  ],
  // 1.7 — la clave del submódulo sigue siendo `canales`; la ruta visible es Dispositivos.
  // La barra solo declara el alta; editar/rotar/activar/archivar viven en la fila.
  "/dashboard/dispositivos": [
    { id: "crear", label: "Nuevo dispositivo", accion: "crear", variant: "default", icono: Plus },
  ],
  // 1.4: la barra solo declara la alta. Editar/Resolver son acciones de fila y
  // del modal (misma decisión que la 1.5 con Abrir corte).
  "/dashboard/incidencias": [
    { id: "crear", label: "Registrar incidencia", accion: "crear", variant: "default", icono: Plus },
  ],
  "/dashboard/correcciones": [
    { id: "crear", label: "Solicitar corrección", accion: "crear", variant: "default", icono: Plus },
  ],
  "/dashboard/cortes": [
    // 1.5: la barra solo declara «Abrir corte» (crear); el cierre y la anulación
    // son acciones de fila/modal, no de la barra, y «Exportar» sigue en la 1.6.
    { id: "abrir", label: "Abrir corte", accion: "crear", variant: "default", icono: Plus },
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
