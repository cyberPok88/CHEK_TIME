"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { PasswordRequirements } from "@/components/auth/password-requirements"
import { restablecerPasswordAction } from "@/lib/actions/acceso"

/**
 * FIJAR LA CONTRASEÑA NUEVA — formulario.
 *
 * ⚠️ El checklist es el MISMO componente y la MISMA fuente que el registro
 *    (estadoContrasena): si hubiera dos listas, una diría verde y el servidor
 *    rechazaría.
 *
 * ⚠️ Al terminar se va a /dashboard y no al login: el enlace ya demostró que este
 *    navegador es dueño del buzón y la sesión quedó válida. Pedir la contraseña dos
 *    veces en el mismo minuto sobra.
 */
export function ResetForm() {
  const [password, setPassword] = React.useState("")
  const [error, setError] = React.useState<string | null>(null)
  const [aviso, setAviso] = React.useState<string | null>(null)
  const [enviando, setEnviando] = React.useState(false)

  async function alEnviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setError(null)
    setEnviando(true)

    const resultado = await restablecerPasswordAction({ password })
    setEnviando(false)

    if (!resultado.ok) {
      setError(resultado.error)
      return
    }

    setAviso(resultado.aviso)
    window.location.assign("/dashboard")
  }

  return (
    <form onSubmit={alEnviar} className="space-y-4" noValidate>
      <div className="space-y-1.5">
        <Label htmlFor="password">Contraseña nueva</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(evento) => setPassword(evento.target.value)}
          required
        />
        <PasswordRequirements valor={password} />
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {aviso && (
        <p role="status" className="text-sm text-success">
          {aviso}
        </p>
      )}

      <Button type="submit" className="w-full" disabled={enviando}>
        {enviando ? "Guardando…" : "Guardar contraseña"}
      </Button>
    </form>
  )
}
