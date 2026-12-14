import type { Metadata } from "next"
import Link from "next/link"
import { InvitationForm } from "@/components/auth/invitation-form"
import { PantallaAuth } from "@/components/auth/pantalla-auth"
import { consultarInvitacionAction } from "@/lib/actions/auth"

export const metadata: Metadata = { title: "Tu invitación" }

export default async function InvitacionPage({
  params,
}: {
  // En Next 16 los params son una promesa.
  params: Promise<{ token: string }>
}) {
  const { token } = await params
  const consulta = await consultarInvitacionAction(token)

  if (!consulta.ok) {
    return (
      <PantallaAuth
        titulo="Esta invitación no sirve"
        descripcion={consulta.error}
        pie={
          <p className="text-sm text-muted-foreground">
            ¿Ya tienes cuenta?{" "}
            <Link href="/login" className="text-primary underline-offset-4 hover:underline">
              Entra
            </Link>
          </p>
        }
      >
        <p className="text-sm text-muted-foreground">
          Pide una invitación nueva a quien te la envió: las invitaciones caducan y solo sirven una
          vez.
        </p>
      </PantallaAuth>
    )
  }

  const { invitacion } = consulta

  return (
    <PantallaAuth
      titulo={`Te invitaron a ${invitacion.empresa}`}
      descripcion={`Entrarás como ${invitacion.rol}${
        invitacion.centro ? ` en ${invitacion.centro}` : ""
      }.`}
      pie={
        <p className="text-sm text-muted-foreground">
          ¿No eres tú?{" "}
          <Link href="/login" className="text-primary underline-offset-4 hover:underline">
            Entra con tu cuenta
          </Link>
        </p>
      }
    >
      <InvitationForm token={token} invitacion={invitacion} />
    </PantallaAuth>
  )
}