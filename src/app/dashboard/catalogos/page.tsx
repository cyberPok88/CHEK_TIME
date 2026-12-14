import type { Metadata } from "next"
import Link from "next/link"
import { PantallaCatalogos } from "@/components/catalogos/pantalla-catalogos"
import { listarCatalogos } from "@/lib/actions/catalogos"

export const metadata: Metadata = { title: "Catálogos" }

/**
 * EL HUB DE CATÁLOGOS (Guía 1.0).
 *
 * ⚠️ Es un Server Component: lee los siete catálogos en la acción y entrega datos
 *    ya resueltos. La página NO decide, NO consulta y NO guarda estado: eso es
 *    `PantallaCatalogos`. Así no hay un `page.tsx`-biblia.
 *
 * ⚠️ Si la lectura falla, se dice QUÉ falló. Redirigir a «sin acceso» ante
 *    cualquier error convertiría un fallo en una mentira.
 */
export default async function CatalogosPage({
  searchParams,
}: {
  // En Next 16 searchParams es una promesa.
  searchParams: Promise<{ catalogo?: string }>
}) {
  const { catalogo } = await searchParams
  const resultado = await listarCatalogos()

  if (!resultado.ok) {
    return (
      <main className="mx-auto max-w-lg space-y-3 py-10 text-center">
        <h1 className="text-lg font-semibold">No se pudieron abrir los catálogos</h1>
        <p role="alert" className="text-sm text-muted-foreground">
          {resultado.error}
        </p>
        <Link href="/dashboard" className="text-sm text-primary underline">
          Volver al inicio
        </Link>
      </main>
    )
  }

  return (
    <main className="space-y-4">
      <PantallaCatalogos
        datos={resultado.datos}
        conteos={resultado.conteos}
        permisos={resultado.permisos}
        catalogoInicial={catalogo ?? null}
      />
    </main>
  )
}
