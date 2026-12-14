import type { Metadata } from "next"
import Link from "next/link"
import { LoginForm } from "@/components/auth/login-form"
import { PantallaAuth } from "@/components/auth/pantalla-auth"

export const metadata: Metadata = { title: "Entrar" }

const MOTIVOS: Record<string, string> = {
  inactivo: "Tu cuenta está desactivada. Habla con el administrador de tu empresa.",
  expirada: "Tu sesión expiró. Vuelve a entrar.",
  confirmacion:
    "No pudimos confirmar tu correo. Abre otra vez el enlace del correo, o regístrate de nuevo si ya caducó.",
}

export default async function LoginPage({
  searchParams,
}: {
  // En Next 16 searchParams es una promesa.
  searchParams: Promise<{ motivo?: string }>
}) {
  const { motivo } = await searchParams
  const aviso = motivo ? MOTIVOS[motivo] : undefined

  return (
    <PantallaAuth
      titulo="Entra a tu cuenta"
      descripcion="Cumple y registra tus jornadas."
      pie={
        <div className="space-y-2 text-sm text-muted-foreground">
          <p>
            <Link href="/login/recuperar" className="text-primary underline-offset-4 hover:underline">
              ¿Olvidaste tu contraseña?
            </Link>
          </p>
          <p>
            ¿Primera vez aquí?{" "}
            <Link href="/registro" className="text-primary underline-offset-4 hover:underline">
              Crea tu cuenta
            </Link>
          </p>
        </div>
      }
    >
      <div className="space-y-4">
        {aviso && (
          <p
            role="status"
            className="rounded-md border border-warning bg-warning-bg px-3 py-2 text-sm text-warning"
          >
            {aviso}
          </p>
        )}
        <LoginForm />
      </div>
    </PantallaAuth>
  )
}