"use client"

import * as React from "react"
import { useAuthStoreBase } from "@/lib/stores/auth-store"
import type { SesionCompleta } from "@/types/auth"

/**
 * HIDRATA EL STORE CON LA SESION QUE YA LEYO EL SERVIDOR.
 *
 * El alternativa clasica es que el cliente llame a rehidratarSesionAction al
 * montar: una peticion mas, y un parpadeo de "cargando" en cada navegacion. Aqui
 * el layout es un Server Component y ya tiene la sesion: se la pasa como prop y
 * el store solo la guarda.
 *
 * Se usa getState() y no un selector: no queremos re-renderizar este componente
 * cuando cambie el store. Solo escribirlo una vez.
 */
export function HidratarSesion({ sesion }: { sesion: SesionCompleta }) {
  React.useEffect(() => {
    useAuthStoreBase.getState().setSesion(sesion)
  }, [sesion])

  return null
}