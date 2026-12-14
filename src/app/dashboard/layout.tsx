import type { ReactNode } from "react"
import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { HidratarSesion } from "@/components/auth/hidratar-sesion"
import { ScriptPaleta } from "@/components/shell/script-paleta"
import { Sidebar } from "@/components/shell/sidebar"
import { Toaster } from "@/components/shell/toaster"
import { Toolbar } from "@/components/shell/toolbar"
import { Topbar } from "@/components/shell/topbar"
import { accionesDeRuta } from "@/config/toolbar-config"
import { agruparPorEspacios, leerCatalogo } from "@/lib/shell/catalogo"
import { esRutaSinGuard, puedeVer, tienePermiso } from "@/lib/rbac"
import { crearClienteServidor } from "@/lib/supabase/server"
import type { SesionCompleta } from "@/types/auth"

/**
 * LAYOUT PRIVADO — CAPAS 2 y 3 de seguridad.
 *
 *   1. ¿el usuario EXISTE?        -> getUser() valida contra el servidor
 *   2. ¿tiene EMPRESA?            -> sin perfil, al alta
 *   3. ¿está ACTIVO?              -> desactivado, al login con motivo
 *   4. ¿puede ABRIR esta ruta?    -> si no, al sumidero (Guía 0.7)
 *
 * ⚠️ La guarda 4 va ANTES de leer el catálogo: un rechazo no necesita 13 filas.
 *    Y va antes de `{children}`: si fuera después, la página prohibida ya se
 *    habría ejecutado y el control no serviría de nada.
 *
 * ⚠️ Las acciones del Toolbar se filtran AQUÍ, en el servidor: al navegador
 *    sólo viajan los botones que el rol tiene. Filtrarlas en el cliente
 *    obligaría a mandarle la lista completa y la lógica.
 *
 * ⚠️ El Toaster se monta AQUÍ y no en el layout raíz: ese lo declara la Guía 0.1
 *    con `$content` y tocarlo rompería su fidelidad.
 */
export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const cliente = await crearClienteServidor()

  const {
    data: { user },
  } = await cliente.auth.getUser()

  if (!user) redirect("/login")

  const { data } = await cliente.rpc("obtener_sesion_completa")
  const sesion = (data as SesionCompleta | null) ?? null

  if (!sesion) redirect("/onboarding")

  if (!sesion.es_activo) redirect("/login?motivo=inactivo")

  // ── Guarda 4: la ruta que el proxy dejó en la cabecera ────────────────────
  // Sin cabecera no se puede decidir. Mandar al inicio falla RUIDOSO a
  // propósito: si el proxy dejara de escribirla, toda pantalla caería en Inicio
  // y se notaría en el primer clic en vez de dejar pasar en silencio.
  const ruta = (await headers()).get("x-pathname")

  if (!ruta) redirect("/dashboard")

  if (!esRutaSinGuard(ruta) && !puedeVer(sesion, ruta)) {
    redirect("/dashboard/sin-acceso")
  }

  const acciones = accionesDeRuta(ruta).filter((accion) =>
    tienePermiso(sesion.permisos_acciones, ruta, accion.accion),
  )

  const filas = await leerCatalogo(cliente, sesion.permisos_navegacion)
  const grupos = agruparPorEspacios(filas)

  return (
    <>
      <ScriptPaleta />
      <HidratarSesion sesion={sesion} />
      <Toaster />

      <div className="flex min-h-dvh bg-background">
        <Sidebar grupos={grupos} totalPantallas={filas.length} />

        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar
            empresa={sesion.empresa}
            nombre={sesion.nombre}
            rol={sesion.rol.nombre}
            grupos={grupos}
          />
          <Toolbar acciones={acciones} />
          <main className="min-w-0 flex-1">{children}</main>
        </div>
      </div>
    </>
  )
}
