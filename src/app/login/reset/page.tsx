import type { Metadata } from "next"
import Link from "next/link"
import { PantallaAuth } from "@/components/auth/pantalla-auth"
import { ResetForm } from "@/components/auth/reset-form"
import { crearClienteServidor } from "@/lib/supabase/server"

export const metadata: Metadata = { title: "Elige tu contraseña" }

/**
 * FIJAR LA CONTRASEÑA NUEVA.
 *
 * ⚠️ La sesión la dejó el enlace (es temporal). Si NO hay sesión, esta página no
 *    pinta el formulario: sin identidad no se cambia la contraseña de nadie. Se
 *    manda a pedir otro enlace, que es lo único honesto que se puede ofrecer.
 */
export default async function ResetPage() {
  const supabase = await crearClienteServidor()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return (
      <PantallaAuth
        titulo="El enlace ya no sirve"
        descripcion="Los enlaces de recuperación caducan en una hora y se usan una sola vez."
        pie={
          <Link href="/login/recuperar" className="text-sm text-primary underline">
            Pedir un enlace nuevo
          </Link>
        }
      >
        <p className="text-sm text-muted-foreground">
          No abrimos el formulario porque este navegador ya no tiene la sesión que creó el enlace.
          Pide uno nuevo y ábrelo en el mismo navegador donde lo vas a usar.
        </p>
      </PantallaAuth>
    )
  }

  return (
    <PantallaAuth
      titulo="Elige tu contraseña nueva"
      descripcion={`Para ${user.email ?? "tu cuenta"}. En cuanto la guardes, entras a tu panel.`}
      pie={
        <Link href="/login" className="text-sm text-muted-foreground underline">
          Cancelar y volver a entrar
        </Link>
      }
    >
      <ResetForm />
    </PantallaAuth>
  )
}
