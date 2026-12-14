"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Spinner } from "@/components/ui/spinner"
import { cambiarCorreoAction } from "@/lib/actions/acceso"

/**
 * CAMBIAR EL CORREO DE UNA CUENTA (Guía 0.11 · E3).
 *
 * ⚠️ Vive en la ficha y lo usa un ADMINISTRADOR: el correo es la identidad con la que la
 *    persona entra, y el login (pantalla pública) nunca lo cambia.
 *
 * ⚠️ El correo vive en dos sitios (auth + el espejo `usuarios.email`). El aviso de la
 *    action dice cuál falló si uno falla; aquí sólo se pinta.
 */
export function CambiarCorreoForm({
  id,
  emailActual,
  onCambiado,
}: {
  id: string
  emailActual: string
  /** Se llama SÓLO si la base aceptó el cambio. El refresco es de la ficha. */
  onCambiado: () => void
}) {
  const [email, setEmail] = React.useState(emailActual)
  const [error, setError] = React.useState<string | null>(null)
  const [aviso, setAviso] = React.useState<string | null>(null)
  const [guardando, setGuardando] = React.useState(false)

  async function alEnviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setError(null)
    setAviso(null)
    setGuardando(true)

    const resultado = await cambiarCorreoAction({ id, email })
    setGuardando(false)

    if (!resultado.ok) {
      setError(resultado.error)
      return
    }

    setAviso(resultado.aviso)
    onCambiado()
  }

  return (
    <form onSubmit={alEnviar} className="mt-3 space-y-2" noValidate>
      <Label htmlFor={`correo-${id}`} className="text-[11px] uppercase tracking-wide text-muted-foreground">
        Correo nuevo
      </Label>

      <Input
        id={`correo-${id}`}
        name="email"
        type="email"
        autoComplete="off"
        value={email}
        onChange={(evento) => setEmail(evento.target.value)}
        placeholder="nueva.direccion@tuempresa.mx"
        required
      />

      <p className="text-[10.5px] text-muted-foreground">
        Se aplica en el acto: la persona entra con él desde su siguiente inicio de sesión. El buzón
        anterior deja de servir para entrar.
      </p>

      {error && (
        <p role="alert" className="text-[11.5px] text-destructive">
          {error}
        </p>
      )}

      {aviso && (
        <p role="status" className="text-[11.5px] text-success">
          {aviso}
        </p>
      )}

      <Button type="submit" size="sm" variant="default" disabled={guardando || email === emailActual}>
        {guardando && <Spinner className="h-3.5 w-3.5" />}
        Guardar correo
      </Button>
    </form>
  )
}
