import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { PantallaSeguridad } from "@/components/seguridad/pantalla-seguridad"
import { cargarPantallaRoles } from "@/lib/actions/roles"
import { cargarPantallaUsuarios } from "@/lib/actions/usuarios"
import { crearClienteServidor } from "@/lib/supabase/server"

export const metadata: Metadata = { title: "Usuarios y permisos" }

/**
 * SEGURIDAD — página de SERVIDOR.
 *
 * ⚠️ Dos lecturas en PARALELO y un componente con estado. Cero lógica de UI aquí.
 *
 * ⚠️ El `usuarioId` se resuelve en el servidor y viaja a la lectura de cuentas: así la
 *    pantalla sabe cuál es TU fila en el primer render. Si se leyera del store del cliente,
 *    durante un instante las acciones de tu propia cuenta estarían encendidas.
 *
 * ⚠️ La lectura de roles NO recibe el id: resuelve identidad y permisos con
 *    `obtener_sesion_completa()` dentro de la action. Una sola verdad sobre quién mira.
 */
function PanelDeError({ mensaje }: { mensaje: string }) {
  return (
    <div className="mx-auto w-full max-w-xl px-6 py-16">
      <h1 className="text-lg font-semibold">No se pudo cargar la pantalla</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        La base respondió: <span className="font-mono text-xs">{mensaje}</span>
      </p>
      <p className="mt-3 text-xs text-muted-foreground">
        Si el mensaje habla de permisos, revisa tu rol en{" "}
        <Link href="/dashboard/seguridad" className="underline">
          esta misma pantalla
        </Link>{" "}
        o pídele a otro administrador que lo revise.
      </p>
    </div>
  )
}

export default async function SeguridadPage() {
  const supabase = await crearClienteServidor()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect("/login")

  const [usuarios, roles] = await Promise.all([
    cargarPantallaUsuarios(user.id),
    cargarPantallaRoles(),
  ])

  if (!usuarios.ok) return <PanelDeError mensaje={usuarios.error} />
  if (!roles.ok) return <PanelDeError mensaje={roles.error} />

  return <PantallaSeguridad datosUsuarios={usuarios.data} datosRoles={roles.data} />
}
