"use client"

import * as React from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { PasswordRequirements } from "@/components/auth/password-requirements"
import { registrarseAction } from "@/lib/actions/auth"
import { estadoContrasena } from "@/lib/validaciones/auth"

/**
 * ALTA DE CUENTA.
 *
 * El formulario NO decide a donde ir: lo decide el servidor, que es el unico
 * que sabe si el correo tenia una invitacion (y ya entro a una empresa) o si
 * es un cliente nuevo (y tiene que crear la suya).
 */
export function RegisterForm() {
  const [error, setError] = React.useState<string | null>(null)
  const [aviso, setAviso] = React.useState<string | null>(null)
  const [enviando, setEnviando] = React.useState(false)
  const [password, setPassword] = React.useState("")

  // El boton se apaga mientras falten requisitos: es cortesia, no seguridad.
  // La validacion de verdad la hace registrarseAction con el mismo esquema.
  const completa = estadoContrasena(password).every((r) => r.cumple)

  async function alEnviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setError(null)
    setAviso(null)
    setEnviando(true)

    const datos = new FormData(evento.currentTarget)
    const resultado = await registrarseAction({
      nombreCompleto: datos.get("nombreCompleto"),
      email: datos.get("email"),
      password: datos.get("password"),
    })

    if (!resultado.ok) {
      setError(resultado.error)
      setEnviando(false)
      return
    }

    // "Confirm email" activo: la cuenta existe pero no hay sesion todavia.
    if (resultado.destino === "confirmar") {
      setAviso("Te mandamos un correo para confirmar tu cuenta. Ábrelo y vuelve.")
      setEnviando(false)
      return
    }

    // Navegacion DURA: la cookie la acaba de escribir la Server Action y una
    // navegacion del router podria servirse de cache y salir sin ella.
    window.location.assign(
      resultado.destino === "dashboard" ? "/dashboard" : "/onboarding",
    )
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
      <div className="space-y-1.5">
        <Label htmlFor="nombreCompleto">Nombre completo</Label>
        <Input
          id="nombreCompleto"
          name="nombreCompleto"
          autoComplete="name"
          placeholder="Ana García"
          required
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="email">Correo</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="ana@tuempresa.mx"
          required
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="password">Contraseña</Label>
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
        {enviando ? "Creando tu cuenta…" : "Crear mi cuenta"}
      </Button>
    </form>
  )
}