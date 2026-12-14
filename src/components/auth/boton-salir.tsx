"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { cerrarSesionAction } from "@/lib/actions/auth"
import { useAuthStoreBase } from "@/lib/stores/auth-store"

export function BotonSalir() {
  const [saliendo, setSaliendo] = React.useState(false)

  async function alSalir() {
    setSaliendo(true)
    await cerrarSesionAction()
    // ⚠️ Vaciar el store es parte de salir: la cookie se borra en el servidor,
    // pero el nombre y el menu seguirian en localStorage y en memoria.
    useAuthStoreBase.getState().limpiar()
    // Navegacion dura: la cookie acaba de borrarse y el siguiente request tiene
    // que salir sin ella.
    window.location.assign("/login")
  }

  return (
    <Button variant="outline" size="sm" onClick={alSalir} disabled={saliendo}>
      {saliendo ? "Saliendo…" : "Cerrar sesión"}
    </Button>
  )
}