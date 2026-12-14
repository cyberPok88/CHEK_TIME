import type { Metadata } from "next"
import Link from "next/link"
import { headers } from "next/headers"
import { ShieldX } from "lucide-react"
import { BotonSalir } from "@/components/auth/boton-salir"
import { crearClienteServidor } from "@/lib/supabase/server"
import type { SesionCompleta } from "@/types/auth"

export const metadata: Metadata = { title: "Sin acceso" }

/**
 * PÁGINA SUMIDERO — el destino del guard de la 0.7.
 *
 * ⚠️ NO lleva guard, y es a propósito: si lo tuviera, el guard la evaluaría a
 *    sí misma (su href no está en `permisos_navegacion`) y la mandaría a sí
 *    misma. Bucle infinito de redirecciones.
 *
 * Se renderiza DENTRO del Shell: menú, barra y rol siguen visibles, porque el
 * rechazo de una pantalla no debe parecer la caída del sistema.
 */
export default async function SinAccesoPage() {
  const cliente = await crearClienteServidor()

  const { data } = await cliente.rpc("obtener_sesion_completa")
  const sesion = (data as SesionCompleta | null) ?? null

  // La cabecera la escribe el proxy (Parte 1). Si no llegara, se dice.
  const ruta = (await headers()).get("x-pathname")

  return (
    <div className="mx-auto w-full max-w-xl px-6 py-16">
      <div className="flex flex-col items-start gap-3">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-destructive-bg text-destructive">
          <ShieldX aria-hidden className="h-5 w-5" />
        </span>

        <h1 className="text-2xl font-semibold tracking-tight">Esta pantalla no es de tu rol</h1>

        <p className="max-w-prose text-sm text-muted-foreground">
          Tu sesión es válida, pero tu rol no tiene permiso para abrir esta pantalla. No es un
          error del sistema y no hace falta que vuelvas a entrar.
        </p>

        <dl className="mt-2 w-full space-y-2 rounded-md border border-border bg-surface p-4">
          <div className="flex flex-wrap items-baseline gap-x-3">
            <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">
              Intentaste abrir
            </dt>
            <dd className="break-all font-mono text-xs text-foreground">
              {ruta ?? "una ruta que el servidor no pudo identificar"}
            </dd>
          </div>
          <div className="flex flex-wrap items-baseline gap-x-3">
            <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">Tu rol</dt>
            <dd className="text-xs text-foreground">
              {sesion?.rol.nombre ?? "sin rol"}
              {sesion?.alcance_datos ? ` · alcance ${sesion.alcance_datos}` : ""}
            </dd>
          </div>
        </dl>

        <div className="mt-2 flex flex-wrap items-center gap-3">
          <Link
            href="/dashboard"
            className="inline-flex items-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-fg transition-colors hover:bg-primary/90"
          >
            Ir al inicio
          </Link>
          <BotonSalir />
        </div>

        <p className="mt-2 max-w-prose text-xs text-muted-foreground">
          Si crees que deberías tener acceso, pídeselo a quien administra los permisos de tu
          empresa: los permisos se ajustan por rol, no por persona.
        </p>
      </div>
    </div>
  )
}
