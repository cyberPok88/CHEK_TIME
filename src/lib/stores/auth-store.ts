"use client"

import { create } from "zustand"
import { persist, createJSONStorage } from "zustand/middleware"
import { useSyncExternalStore } from "react"
import type { SesionCompleta } from "@/types/auth"

/**
 * STORE DE AUTENTICACION
 *
 * Persiste en localStorage bajo "chektime-auth". En el arbol SSR usar SIEMPRE
 * useAuth(selector) o sus atajos; useAuthStoreBase solo en manejadores de
 * eventos, donde ya no hay hidratacion de por medio.
 */
interface AuthState {
  sesion: SesionCompleta | null
  /** Verdadero mientras se rehidrata: la UI muestra spinner en vez de "sin sesion". */
  cargando: boolean
  setSesion: (sesion: SesionCompleta) => void
  limpiar: () => void
  setCargando: (cargando: boolean) => void
}

export const useAuthStoreBase = create<AuthState>()(
  persist(
    (set) => ({
      sesion: null,
      cargando: true,

      /**
       * Hidrata el store despues del login o de una rehidratacion.
       *
       * Guarda defensiva: una sesion sin los campos del contrato NO se escribe.
       * Un store nunca se "medio autentica" — quedaria una pantalla a medias
       * que ademas no se puede depurar, porque el estado parece valido.
       * Para cerrar sesion se usa limpiar(), no setSesion(null).
       */
      setSesion: (sesion) => {
        if (!sesion?.usuario_id || !Array.isArray(sesion.permisos_navegacion)) {
          return
        }
        set({ sesion, cargando: false })
      },

      /** Cierra sesion. `cargando` en false para que el login no muestre spinner. */
      limpiar: () => set({ sesion: null, cargando: false }),

      setCargando: (cargando) => set({ cargando }),
    }),
    {
      name: "chektime-auth",
      storage: createJSONStorage(() => localStorage),

      // Version del formato persistido. Subir SOLO si cambia la forma del
      // estado guardado: al subirla, migrate() convierte lo viejo a lo nuevo.
      version: 1,

      /**
       * migrate: se invoca cuando lo guardado tiene otra version o esta
       * corrupto. La sesion REAL vive en la cookie y en la base: el AuthWrapper
       * la rehidrata con obtener_sesion_completa(). Limpiar un estado
       * persistido invalido no pierde nada, solo fuerza esa rehidratacion.
       * Sin migrate, Zustand avisa "couldn't be migrated" en consola.
       */
      migrate: (persistido) => {
        const p = persistido as { sesion?: SesionCompleta | null } | undefined
        const sesion = p && typeof p === "object" && "sesion" in p ? p.sesion : null
        return { sesion: sesion ?? null }
      },

      /**
       * isLoading NO se persiste: es volatil. Si se guardara en true (app
       * congelada en el login), al reabrir quedaria un spinner eterno.
       */
      partialize: (estado) => ({ sesion: estado.sesion }),
    },
  ),
)

/**
 * HOOK SSR-SAFE — el que hay que usar en los componentes.
 *
 * Zustand con persist guarda en localStorage, que no existe en el servidor.
 * Sin esto el servidor renderiza el store vacio y el cliente lo hidrata con
 * datos: hydration mismatch. useSyncExternalStore declara los DOS snapshots,
 * getState() para el cliente y getInitialState() para el servidor, y React
 * resuelve sin avisos.
 */
export function useAuth<T>(selector: (estado: AuthState) => T): T {
  return useSyncExternalStore(
    useAuthStoreBase.subscribe,
    () => selector(useAuthStoreBase.getState()),
    () => selector(useAuthStoreBase.getInitialState()),
  )
}

export const useSesion = () => useAuth((e) => e.sesion)
export const useHrefs = () => useAuth((e) => e.sesion?.permisos_navegacion ?? [])
export const usePermisos = () => useAuth((e) => e.sesion?.permisos_acciones ?? [])