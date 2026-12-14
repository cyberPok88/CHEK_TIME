"use client"

import { useEffect } from "react"
import { create } from "zustand"
import type { AccionClave, ToolbarVariant } from "@/types/shell"

/**
 * REGISTRO DE ACCIONES DE PÁGINA.
 *
 * El Toolbar vive en el layout y la pantalla en la página: son ramas distintas del
 * árbol, así que no pueden intercambiar props. Este store es el canal.
 *
 * ⚠️ Es un registro EFÍMERO de UI, no un store de datos: no guarda filas, ni filtros,
 *    ni selección. Solo "esta pantalla sabe hacer esto".
 *
 * ⚠️ Y desde el Anexo B (13 Dic 2026) la pantalla no sólo avisa QUÉ puede hacer: **declara
 *    su botón** — `label`, `variant` y `oculta`. El catálogo del servidor
 *    (`toolbar-config.ts`) sigue decidiendo qué acciones existen en la ruta y el RBAC
 *    cuáles permite; esto decide cómo se leen y cuáles se pintan. Sin `label`, la barra
 *    dice lo que dijo el catálogo; con él, dice lo que la pestaña hace de verdad.
 */
export type AccionDePagina = {
  /** La clave del catálogo (0.4): ver · crear · editar · borrar · exportar · aprobar · cerrar · invitar */
  id: AccionClave
  onEjecutar: () => void
  /**
   * La etiqueta REAL de esta pestaña. Manda sobre la del catálogo.
   *
   * ⚠️ Es lo que impide que un botón diga «Editar permisos» y cambie un rol: la misma
   *    clave (`editar`) significa cosas distintas en dos pestañas, y el catálogo es por
   *    ruta, no por pestaña.
   */
  label?: string
  /** La variante real de esta pestaña. Sin ella manda la del catálogo. */
  variant?: ToolbarVariant
  /**
   * No pintar el botón en esta pestaña.
   *
   * ⚠️ Se prefiere a dejarlo apagado: un botón gris que no aplica es ruido, y su motivo
   *    sólo se lee pasando el ratón. Lo que no aplica, no está.
   */
  oculta?: boolean
  /** El manejador existe pero hoy no aplica (p. ej. falta selección). */
  deshabilitada?: boolean
  /** Por qué está apagada. Lo escribe la pantalla, que sí conoce su estado. */
  pendiente?: string
}

type EstadoAccionesPagina = {
  acciones: Partial<Record<AccionClave, AccionDePagina>>
  registrar: (acciones: AccionDePagina[]) => void
  limpiar: () => void
}

export const useAccionesPagina = create<EstadoAccionesPagina>((set) => ({
  acciones: {},

  registrar: (acciones) =>
    set({
      acciones: Object.fromEntries(
        acciones.map((accion) => [accion.id, accion]),
      ) as Partial<Record<AccionClave, AccionDePagina>>,
    }),

  limpiar: () => set({ acciones: {} }),
}))

/**
 * La pantalla declara lo que sabe hacer.
 *
 * ⚠️ Se registra en CADA cambio del arreglo: un manejador que captura estado viejo es
 *    peor que ninguno.
 *
 * ⚠️ Y se limpia al desmontar: si no, al navegar los botones de la pantalla anterior
 *    seguirían encendidos sobre datos que ya no existen.
 *
 * ⚠️ El registro tiene UN dueño por pantalla: `registrar()` reemplaza el mapa entero y los
 *    efectos de React corren de hijo a padre, así que dos componentes registrando la misma
 *    clave se pisan y gana siempre el último en correr. Ver «¿Por qué?» de la Parte 3 de la 0.10.
 */
export function useRegistrarAcciones(acciones: AccionDePagina[]) {
  const registrar = useAccionesPagina((estado) => estado.registrar)
  const limpiar = useAccionesPagina((estado) => estado.limpiar)

  useEffect(() => {
    registrar(acciones)
  }, [acciones, registrar])

  useEffect(() => () => limpiar(), [limpiar])
}
