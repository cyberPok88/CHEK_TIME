import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { descripcionDe } from "@/config/espacios"
import { iconoDeSubmodulo } from "@/config/icon-map"
import { accesosRapidos, agruparPorEspacios, leerCatalogo } from "@/lib/shell/catalogo"
import { crearClienteServidor } from "@/lib/supabase/server"
import type { SesionCompleta } from "@/types/auth"

export const metadata: Metadata = { title: "Inicio" }

export default async function DashboardPage() {
  const cliente = await crearClienteServidor()

  const { data } = await cliente.rpc("obtener_sesion_completa")
  const sesion = (data as SesionCompleta | null) ?? null

  // Sin sesión, el proxy ya habría mandado al login. Sin perfil, toca el alta.
  if (!sesion) redirect("/onboarding")

  const filas = await leerCatalogo(cliente, sesion.permisos_navegacion)
  const grupos = agruparPorEspacios(filas)
  const accesos = accesosRapidos(grupos, 4)
  const disponibles = filas.filter((fila) => fila.estado_desarrollo === "disponible").length
  const avance = filas.length === 0 ? 0 : Math.round((disponibles / filas.length) * 100)
  const nombre = sesion.nombre.split(" ")[0]

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 px-6 py-10">
      <header className="space-y-1">
        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
          {sesion.empresa?.razon_social ?? "Plataforma"}
        </p>
        <h1 className="text-2xl font-semibold tracking-tight">Hola, {nombre}</h1>
        <p className="max-w-prose text-sm text-muted-foreground">
          Lo que haces seguido, a un clic. El menú completo está a la izquierda.
        </p>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {accesos.map((item) => {
          const Icono = iconoDeSubmodulo(item.clave)

          return (
            <Link
              key={item.href}
              href={item.href}
              className="flex flex-col gap-2 rounded-md border border-border bg-surface p-4 transition-colors hover:border-primary/50 hover:bg-hover-background"
            >
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-primary-bg text-primary">
                <Icono aria-hidden className="h-4 w-4" />
              </span>
              <span className="text-sm font-semibold tracking-tight">{item.nombre}</span>
              <span className="text-xs text-muted-foreground">{descripcionDe(item.clave)}</span>
            </Link>
          )
        })}
      </section>

      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
        <span className="font-medium text-foreground">{sesion.rol.nombre}</span>
        <span aria-hidden>·</span>
        <span>alcance {sesion.alcance_datos}</span>
        <span aria-hidden>·</span>
        <span>{sesion.centro?.nombre ?? "todos los centros"}</span>
        <span aria-hidden>·</span>
        <span>{filas.length} pantallas habilitadas</span>
      </p>

      <section className="space-y-2">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            En construcción
          </h2>
          <p className="text-xs text-muted-foreground">
            {disponibles} de {filas.length} listas
          </p>
        </div>

        <div className="h-1.5 overflow-hidden rounded-full bg-border">
          <div className="h-full rounded-full bg-success" style={{ width: `${avance}%` }} />
        </div>

        <p className="max-w-prose text-xs text-muted-foreground">
          Cada pantalla llega con la guía de su módulo. Aquí no hay cifras de negocio: lo que se
          ve es lo que la base dice de tu cuenta.
        </p>
      </section>
    </div>
  )
}
