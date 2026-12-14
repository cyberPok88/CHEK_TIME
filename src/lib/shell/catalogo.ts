import { espacioDe, nombreDeEspacio, ordenDeEspacio } from "@/config/espacios"
import { crearClienteServidor } from "@/lib/supabase/server"
import type { FilaCatalogo, NavGrupo, NavItem } from "@/types/shell"

type Cliente = Awaited<ReturnType<typeof crearClienteServidor>>

/** La forma cruda que devuelve PostgREST con el embed `modulos`. */
interface FilaCruda {
  clave: string
  nombre: string
  href: string
  orden: number
  estado_desarrollo: FilaCatalogo["estado_desarrollo"]
  icono: string | null
  modulos: { id: string; clave: string; nombre: string; orden: number }
}

/**
 * Lee el catálogo acotado a los href que el rol puede navegar.
 *
 * ⚠️ El filtro es `.in("href", …)`: la autoridad sigue siendo la base. Quitarlo
 *    mostraría las 13 pantallas a cualquier rol.
 */
export async function leerCatalogo(cliente: Cliente, hrefs: string[]): Promise<FilaCatalogo[]> {
  if (hrefs.length === 0) return []

  const { data, error } = await cliente
    .from("submodulos")
    .select("clave, nombre, href, orden, estado_desarrollo, icono, modulos!inner(id, clave, nombre, orden)")
    .in("href", hrefs)
    .order("orden", { ascending: true })

  if (error) throw new Error(`No se pudo leer el catálogo de pantallas: ${error.message}`)

  return ((data ?? []) as unknown as FilaCruda[]).map((fila) => ({
    id_modulo: fila.modulos.id,
    modulo_clave: fila.modulos.clave,
    modulo_nombre: fila.modulos.nombre,
    modulo_orden: fila.modulos.orden,
    clave: fila.clave,
    nombre: fila.nombre,
    href: fila.href,
    orden: fila.orden,
    estado_desarrollo: fila.estado_desarrollo,
    icono: fila.icono,
  }))
}

/**
 * Agrupa las filas por ESPACIO de trabajo y conserva el orden del catálogo.
 *
 * ⚠️ El orden dentro del espacio se resuelve aquí: `order=orden.asc` de
 *    PostgREST ordena dentro de toda la tabla y las filas llegan intercaladas
 *    (medido contra la base el 13 dic 2026). Se ordena por `modulo_orden` y
 *    `orden`, que son los dos campos que la fila ya trae.
 *
 * ⚠️ Agrupar no filtra: una pantalla sin espacio asignado cae en «Otros», al
 *    final. El menú nunca esconde algo que el rol puede abrir.
 */
export function agruparPorEspacios(filas: FilaCatalogo[]): NavGrupo[] {
  const ordenadas = [...filas].sort(
    (a, b) => a.modulo_orden - b.modulo_orden || a.orden - b.orden,
  )

  const grupos = new Map<string, NavGrupo>()

  for (const fila of ordenadas) {
    const id = espacioDe(fila.clave)

    let grupo = grupos.get(id)
    if (!grupo) {
      grupo = { id, clave: id, nombre: nombreDeEspacio(id), items: [] }
      grupos.set(id, grupo)
    }

    grupo.items.push({
      clave: fila.clave,
      nombre: fila.nombre,
      href: fila.href,
      estado: fila.estado_desarrollo,
    })
  }

  return [...grupos.values()].sort((a, b) => ordenDeEspacio(a.clave) - ordenDeEspacio(b.clave))
}

/**
 * Los accesos del inicio: el primer destino de cada espacio, y si sobran
 * lugares se completan con lo demás que el rol puede abrir.
 *
 * Se deriva del menú, no de una lista curada: así un rol nuevo no necesita
 * configuración y un espacio vacío no deja un hueco.
 */
export function accesosRapidos(grupos: NavGrupo[], maximo = 4): NavItem[] {
  const primeros = grupos.map((grupo) => grupo.items[0]).filter(Boolean)
  const yaEstan = new Set(primeros.map((item) => item.href))
  const resto = grupos.flatMap((grupo) => grupo.items).filter((item) => !yaEstan.has(item.href))

  return [...primeros, ...resto].slice(0, maximo)
}
