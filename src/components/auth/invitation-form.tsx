"use client"

import * as React from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { PasswordRequirements } from "@/components/auth/password-requirements"
import { aceptarInvitacionAction } from "@/lib/actions/auth"
import { estadoContrasena } from "@/lib/validaciones/auth"
import type { InvitacionPublica } from "@/types/auth"

export function InvitationForm({ token, invitacion }: { token: string; invitacion: InvitacionPublica }) {
  const [error, setError] = React.useState<string | null>(null)
  const [aviso, setAviso] = React.useState<string | null>(null)
  const [enviando, setEnviando] = React.useState(false)
  const [password, setPassword] = React.useState("")

  const completa = estadoContrasena(password).every((r) => r.cumple)

  async function alEnviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setError(null)
    setAviso(null)
    setEnviando(true)

    const datos = new FormData(evento.currentTarget)
    const resultado = await aceptarInvitacionAction({
      token,
      nombreCompleto: datos.get("nombreCompleto"),
      password: datos.get("password"),
    })

    if (!resultado.ok) {
      setError(resultado.error)
      setEnviando(false)
      return
    }

    if (resultado.destino === "confirmar") {
      setAviso("Te mandamos un correo para confirmar tu cuenta. Ábrelo y vuelve.")
      setEnviando(false)
      return
    }

    window.location.assign("/dashboard")
  }

  /**
   * ⚠️ Cuando "Confirm email" esta activo, el registro NO devuelve sesion: la
   * cuenta existe pero el usuario no puede pasar de aqui. Ese estado necesita
   * PANTALLA PROPIA: en la primera version era un parrafo verde pequeño debajo
   * del formulario y el usuario creyo que "no paso nada" — volvio a pulsar y
   * choco con el rate limit. Medido con un usuario real, 13 dic 2026.
   */
  if (aviso) {
    return (
      <div className="space-y-4 rounded-md border border-warning bg-warning-bg p-5">
        <h2 className="text-base font-semibold text-warning">Revisa tu correo</h2>
        <p className="text-sm text-muted-foreground">aviso</p>
        <div className="flex flex-col gap-3">
          <Link
            href="/login"
            className="text-center text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            Ya lo confirmé: iniciar sesión
          </Link>
          <Button type="button" variant="outline" className="w-full" onClick={() => setAviso(null)}>
            Usar otro correo
          </Button>
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={alEnviar} className="space-y-4" noValidate>
      {/*
        El correo NO es un campo: es un dato. Se muestra para que la persona
        confirme que la invitacion es suya, y no se puede editar porque es la
        llave con la que el trigger encuentra la invitacion.
      */}
      <div className="space-y-1.5">
        <Label>Correo invitado</Label>
        <p className="rounded-md border border-border bg-surface px-3 py-2 font-mono text-sm">
          {invitacion.email}
        </p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="nombreCompleto">Tu nombre completo</Label>
        <Input id="nombreCompleto" name="nombreCompleto" autoComplete="name" required />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="password">Crea tu contraseña</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        <PasswordRequirements valor={password} />
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <Button type="submit" className="w-full" disabled={enviando || !completa}>
        {enviando ? "Entrando…" : `Unirme a ${invitacion.empresa}`}
      </Button>
    </form>
  )
}