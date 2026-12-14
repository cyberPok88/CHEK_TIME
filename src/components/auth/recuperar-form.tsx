"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { solicitarRecuperacionAction } from "@/lib/actions/acceso"

/**
 * PEDIR EL ENLACE — formulario.
 *
 * ⚠️ Después de enviar, la pantalla NO dice si el correo tiene cuenta: muestra el
 *    mismo aviso siempre. Es lo que impide usar este formulario como buscador de
 *    usuarios de la empresa.
 */
export function RecuperarForm({ avisoInicial }: { avisoInicial: string | null }) {
  const [error, setError] = React.useState<string | null>(avisoInicial)
  const [aviso, setAviso] = React.useState<string | null>(null)
  const [enviando, setEnviando] = React.useState(false)

  async function alEnviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setError(null)
    setEnviando(true)

    const datos = new FormData(evento.currentTarget)
    const resultado = await solicitarRecuperacionAction({ email: datos.get("email") })

    setEnviando(false)

    if (!resultado.ok) {
      setError(resultado.error)
      return
    }

    setAviso(resultado.aviso)
  }

  return (
    <form onSubmit={alEnviar} className="space-y-4" noValidate>
      <div className="space-y-1.5">
        <Label htmlFor="email">Correo de tu cuenta</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="ana@tuempresa.mx"
          required
        />
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {aviso && (
        <p role="status" className="rounded-md border border-info/40 bg-info-bg px-3 py-2 text-xs text-info">
          {aviso}
        </p>
      )}

      <Button type="submit" className="w-full" disabled={enviando}>
        {enviando ? "Enviando…" : "Enviar enlace"}
      </Button>
    </form>
  )
}
