import type { Metadata } from "next"
import Link from "next/link"
import { PantallaAuth } from "@/components/auth/pantalla-auth"
import { RegisterForm } from "@/components/auth/register-form"

export const metadata: Metadata = { title: "Crear cuenta" }

export default function RegistroPage() {
  return (
    <PantallaAuth
      titulo="Crea tu cuenta"
      descripcion="En un minuto tienes tu empresa dada de alta."
      pie={
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            ¿Ya tienes cuenta?{" "}
            <Link href="/login" className="text-primary underline-offset-4 hover:underline">
              Entra
            </Link>
          </p>
          <p className="text-xs text-muted-foreground">
            Si te invitó una empresa, abre el enlace de tu invitación: entrarás directo a ella en
            lugar de crear una nueva.
          </p>
        </div>
      }
    >
      <RegisterForm />
    </PantallaAuth>
  )
}