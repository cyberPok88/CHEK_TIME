import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { OnboardingForm } from "@/components/auth/onboarding-form"
import { crearClienteServidor } from "@/lib/supabase/server"
import type { SesionCompleta } from "@/types/auth"

export const metadata: Metadata = { title: "Tu empresa" }

export default async function OnboardingPage() {
  const supabase = await crearClienteServidor()
  const { data } = await supabase.rpc("obtener_sesion_completa")
  const sesion = (data as SesionCompleta | null) ?? null

  /**
   * Guarda en el SERVIDOR, no en el cliente.
   *
   * Si ya tiene perfil no hay nada que hacer aqui, y la funcion del alta lo
   * rechazaria con "ya perteneces a una empresa" — un error que el usuario no
   * provoco. Se le lleva a su dashboard antes de que lo vea.
   *
   * El AuthWrapper (Parte 6) centralizara esta decision, pero la guarda se
   * queda: una guarda de cliente no es una guarda.
   */
  if (sesion) redirect("/dashboard")

  /**
   * El nombre se lee de getUser() y NO de obtener_sesion_completa(): aqui el
   * usuario TODAVIA no tiene perfil, asi que la funcion devuelve null. La
   * metadata de Auth si lo tiene, porque el registro se lo paso.
   */
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const nombre =
    (user?.user_metadata?.nombre_completo as string | undefined) ??
    user?.email?.split("@")[0] ??
    ""

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-8 px-6 py-12">
      <header className="space-y-2">
        <p className="text-sm font-medium text-primary">ChekTime</p>
        <h1 className="text-2xl font-semibold tracking-tight">
          {nombre ? `Bienvenido, ${nombre}` : "Bienvenido"}
        </h1>
        <p className="text-sm text-muted-foreground">
          Tu correo está confirmado y tu cuenta lista. Solo falta una cosa: crear tu espacio de
          trabajo.
        </p>
      </header>

      {/*
        Decir lo que viene ANTES de pedirlo. El formulario pide razon social y
        RFC —datos que la gente no tiene a mano— y sin saber para que son,
        parece un tramite. Con la lista delante, se entiende que son tres pasos
        cortos y que el resto viene despues.
      */}
      <ol className="space-y-2 rounded-md border border-border bg-surface p-4 text-sm text-muted-foreground">
        <li>
          <span className="font-semibold text-foreground">1.</span> Los datos de tu empresa
        </li>
        <li>
          <span className="font-semibold text-foreground">2.</span> Su primer centro de trabajo
        </li>
        <li>
          <span className="font-semibold text-foreground">3.</span> Ya dentro, invitas a tu equipo
          y conectas tu reloj
        </li>
      </ol>

      <OnboardingForm />
    </main>
  )
}