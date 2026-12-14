"use client"

import { create } from "zustand"
import { persist, createJSONStorage } from "zustand/middleware"
import { useSyncExternalStore } from "react"

/**
 * ESTADO DEL SIDEBAR — tres cosas, y una de ellas NO se guarda.
 *
 *   isCollapsed     el rail de iconos de escritorio. Se recuerda.
 *   gruposAbiertos  los módulos que el usuario DESPLEGÓ. Se recuerda. Es la lista
 *                   de lo ABIERTO: por defecto **todo está plegado** y el usuario
 *                   abre el que necesita.
 *   isMobileOpen    el drawer. NO se guarda: persistirlo lo abriría solo al
 *                   recargar en un teléfono, tapando la pantalla pedida.
 *
 * ⚠️ Hasta la Guía 1.0 esto guardaba `gruposCerrados` —la lista de lo cerrado, con
 *    valor inicial `[]`—. Con esa forma **todos los grupos nacían abiertos**: al
 *    iniciar sesión el menú mostraba las catorce pantallas de golpe y no se
 *    encontraba nada. Lo reportó el dueño el 13 Dic 2026 y la forma se invirtió.
 *
 * ⚠️ `version: 2` no es decorativo: quien tenía guardado `gruposCerrados: []`
 *    significa lo CONTRARIO de `gruposAbiertos: []`. Sin subir la versión, esa
 *    preferencia se leería con el significado nuevo y el menú quedaría al revés para
 *    quien ya había entrado. La migración reinicia la preferencia una vez.
 */
interface SidebarState {
  isCollapsed: boolean
  gruposAbiertos: string[]
  isMobileOpen: boolean
  alternarColapso: () => void
  alternarGrupo: (idModulo: string) => void
  abrirDrawer: () => void
  cerrarDrawer: () => void
}

export const useSidebarStoreBase = create<SidebarState>()(
  persist(
    (set) => ({
      isCollapsed: false,
      gruposAbiertos: [],
      isMobileOpen: false,

      alternarColapso: () => set((estado) => ({ isCollapsed: !estado.isCollapsed })),

      alternarGrupo: (idModulo) =>
        set((estado) => ({
          gruposAbiertos: estado.gruposAbiertos.includes(idModulo)
            ? estado.gruposAbiertos.filter((id) => id !== idModulo)
            : [...estado.gruposAbiertos, idModulo],
        })),

      abrirDrawer: () => set({ isMobileOpen: true }),
      cerrarDrawer: () => set({ isMobileOpen: false }),
    }),
    {
      name: "chektime-shell",
      storage: createJSONStorage(() => localStorage),
      version: 2,

      // Solo lo que el usuario eligió. El drawer es de un gesto, no preferencia.
      partialize: (estado) => ({
        isCollapsed: estado.isCollapsed,
        gruposAbiertos: estado.gruposAbiertos,
      }),

      /**
       * De `gruposCerrados` (v1) a `gruposAbiertos` (v2) no hay traducción posible
       * sin conocer los grupos: se reinicia. Es una vez, y deja el menú como debe
       * estar —todo plegado— en vez de adivinar.
       */
      migrate: () => ({ isCollapsed: false, gruposAbiertos: [] }) as unknown as SidebarState,
    },
  ),
)

/**
 * Hook SSR-safe — el que usan los componentes.
 *
 * Mismo patrón que `useAuth` de la 0.5: el servidor lee getInitialState() y el
 * cliente el estado persistido. Sin esto, quien dejó el rail plegado provoca un
 * hydration mismatch en cada carga, y solo a él.
 */
export function useSidebar<T>(selector: (estado: SidebarState) => T): T {
  return useSyncExternalStore(
    useSidebarStoreBase.subscribe,
    () => selector(useSidebarStoreBase.getState()),
    () => selector(useSidebarStoreBase.getInitialState()),
  )
}
