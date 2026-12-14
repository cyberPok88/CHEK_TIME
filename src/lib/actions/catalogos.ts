"use server"

import { catalogo } from "@/components/catalogos/catalogos-config"
import { tienePermiso } from "@/lib/rbac"
import { crearClienteServidor } from "@/lib/supabase/server"
import { etiquetaZona } from "@/lib/config/zonas"
import { ESQUEMAS, primerError, type CatalogoEscribible } from "@/lib/validaciones/catalogos"
import {
  type Centro,
  type Conteos,
  type DatosCatalogos,
  type MotivoIncidencia,
} from "@/types/catalogos"
import type { SesionCompleta } from "@/types/auth"

/**
 * ACCIONES DEL HUB DE CATÁLOGOS (Guía 1.0).
 *
 * ⭐ UNA action escribe los seis catálogos: la config dice la tabla, el mapa
 *    `ESQUEMAS` da la validación y los `soloAlta` dicen qué no se toca al editar.
 *    Aquí no hay un `switch` de siete ramas.
 *
 * ⚠️ LA LECCIÓN QUE GOBIERNA ESTE ARCHIVO: con RLS, un UPDATE que no coincide con
 *    ninguna fila devuelve **cero filas y ningún error**. Por eso toda escritura
 *    se confirma con `.select("id")`: sin eso, la pantalla diría «guardado» y la
 *    base no habría cambiado nada. Medido: el supervisor edita los parámetros y
 *    obtiene 0 filas en silencio.
 *
 * ⚠️ Ninguna lanza: un throw en una Server Action llega como error de
 *    serialización genérico y en el log no queda nada útil.
 */

type ClienteServidor = Awaited<ReturnType<typeof crearClienteServidor>>

const RUTA = "/dashboard/catalogos"

export type ResultadoCarga =
  | {
      ok: true
      datos: DatosCatalogos
      conteos: Conteos
      /** Lo que la pantalla necesita para apagar botones sin otra llamada. */
      permisos: { editar: boolean; borrar: boolean }
    }
  | { ok: false; error: string }

export type ResultadoGuardado = { ok: true; aviso: string } | { ok: false; error: string }

/** La sesión completa: empresa, permisos y quién. */
async function contexto(
  supabase: ClienteServidor,
): Promise<{ ok: true; sesion: SesionCompleta } | { ok: false; error: string }> {
  const { data, error } = await supabase.rpc("obtener_sesion_completa")

  if (error) {
    console.error("[catalogos] sesión:", error.message)
    return { ok: false, error: error.message }
  }

  const sesion = (data as SesionCompleta | null) ?? null
  if (!sesion) return { ok: false, error: "No se pudo resolver tu sesión." }
  if (!sesion.empresa) return { ok: false, error: "Sólo una cuenta con empresa puede ver los catálogos." }

  return { ok: true, sesion }
}

/** `Activo` / `Archivado`, lo que pinta la píldora. */
const estadoDe = (archivado: boolean) => (archivado ? "Archivado" : "Activo")

// ── LECTURA ───────────────────────────────────────────────────────────────────

export async function listarCatalogos(): Promise<ResultadoCarga> {
  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "ver")) {
    return { ok: false, error: "Tu rol no tiene acceso a los catálogos." }
  }

  // Los centros primero: áreas y festivos necesitan su nombre, y la tabla genérica
  // no puede hacer joins.
  const centrosRes = await supabase
    .from("centros_trabajo")
    .select("id, clave, nombre, zona_horaria, direccion, es_activo, es_archivado")
    .order("clave")

  if (centrosRes.error) {
    console.error("[catalogos] centros:", centrosRes.error.message)
    return { ok: false, error: "No se pudieron leer los centros." }
  }

  const centros: Centro[] = (centrosRes.data ?? []).map((fila) => ({
    ...(fila as Omit<Centro, "zona_etiqueta" | "estado">),
    zona_etiqueta: etiquetaZona(fila.zona_horaria),
    estado: estadoDe(fila.es_archivado),
  }))

  const nombreCentro = new Map(centros.map((centro) => [centro.id, centro.nombre]))

  const [empresaRes, parametrosRes, areasRes, festivosRes, motivosRes, reglasRes] = await Promise.all([
    supabase
      .from("empresas")
      .select("id, razon_social, nombre_comercial, rfc, zona_horaria_default, es_archivada")
      .maybeSingle(),
    supabase
      .from("parametros_empresa")
      .select(
        "id, periodo_nomina, dia_inicio_semana, tolerancia_entrada_min, tolerancia_salida_min, minutos_comida, conservacion_anios, requiere_doble_firma_horas_extra",
      )
      .maybeSingle(),
    supabase
      .from("areas")
      .select("id, id_centro, nombre, es_archivado")
      .order("nombre"),
    supabase
      .from("dias_festivos")
      .select("id, fecha, nombre, es_oficial, id_centro")
      .order("fecha", { ascending: false }),
    supabase
      .from("motivos_incidencia")
      .select("id, clave, nombre, aplica_a, requiere_documento, afecta_horas_extra, es_sistema, es_archivado")
      .order("es_sistema", { ascending: false })
      .order("nombre"),
    supabase
      .from("reglas_jornada")
      .select(
        "id, vigente_desde, vigente_hasta, jornada_max_diurna_min, jornada_max_nocturna_min, jornada_max_diaria_min, extra_max_semana_min, dias_descanso, fundamento",
      )
      .order("vigente_desde"),
  ])

  const errores = [
    empresaRes.error,
    parametrosRes.error,
    areasRes.error,
    festivosRes.error,
    motivosRes.error,
    reglasRes.error,
  ].filter(Boolean)

  if (errores.length > 0) {
    console.error("[catalogos] lectura:", errores.map((e) => e?.message).join(" · "))
    return { ok: false, error: "No se pudieron leer todos los catálogos." }
  }

  const datos: DatosCatalogos = {
    empresa: empresaRes.data ?? null,
    parametros: parametrosRes.data ?? null,
    centros,
    areas: (areasRes.data ?? []).map((fila) => ({
      ...(fila as { id: string; id_centro: string; nombre: string; es_archivado: boolean }),
      centro_nombre: nombreCentro.get(fila.id_centro) ?? "—",
      estado: estadoDe(fila.es_archivado),
    })),
    festivos: (festivosRes.data ?? []).map((fila) => ({
      ...(fila as { id: string; fecha: string; nombre: string; es_oficial: boolean; id_centro: string | null }),
      centro_nombre: fila.id_centro ? (nombreCentro.get(fila.id_centro) ?? "—") : "Toda la empresa",
    })),
    motivos: (motivosRes.data ?? []).map((fila) => ({
      ...(fila as Omit<MotivoIncidencia, "estado">),
      estado: estadoDe(fila.es_archivado),
    })),
    reglas: reglasRes.data ?? [],
  }

  const conteos: Conteos = {
    empresa: datos.empresa ? 1 : 0,
    // El conteo de parámetros es el número de ajustes que el panel ofrece, no filas.
    parametros: datos.parametros ? 7 : 0,
    centros: datos.centros.length,
    areas: datos.areas.length,
    festivos: datos.festivos.length,
    motivos: datos.motivos.length,
    reglas: datos.reglas.length,
  }

  return {
    ok: true,
    datos,
    conteos,
    permisos: {
      editar: tienePermiso(ctx.sesion.permisos_acciones, RUTA, "editar"),
      borrar: tienePermiso(ctx.sesion.permisos_acciones, RUTA, "borrar"),
    },
  }
}

// ── ESCRITURA ─────────────────────────────────────────────────────────────────

/** Los campos que la clave `soloAlta` marca no viajan en una edición. */
function sinSoloAlta(
  config: { campos: readonly { nombre: string; soloAlta?: boolean }[] },
  datos: Record<string, unknown>,
): Record<string, unknown> {
  const bloqueados = config.campos.filter((campo) => campo.soloAlta).map((campo) => campo.nombre)
  return Object.fromEntries(Object.entries(datos).filter(([nombre]) => !bloqueados.includes(nombre)))
}

export async function guardarCatalogo(
  clave: string,
  id: string | null,
  entrada: unknown,
): Promise<ResultadoGuardado> {
  const config = catalogo(clave)
  if (!config) return { ok: false, error: "Ese catálogo no existe." }
  if (!config.permiteEditar) return { ok: false, error: "Este catálogo es de sólo lectura." }

  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "editar")) {
    return { ok: false, error: "Tu rol no puede editar catálogos." }
  }

  const esquema = ESQUEMAS[clave as CatalogoEscribible]
  const parseo = esquema.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }

  const datos = parseo.data as Record<string, unknown>
  const empresaId = ctx.sesion.empresa?.id ?? null
  if (!empresaId) return { ok: false, error: "Tu cuenta no tiene empresa." }

  let error: { message: string } | null = null
  let filas: { id: string }[] | null = null

  if (clave === "empresa") {
    const res = await supabase
      .from("empresas")
      .update({
        razon_social: datos.razon_social,
        nombre_comercial: datos.nombre_comercial,
        rfc: datos.rfc,
        zona_horaria_default: datos.zona_horaria_default,
      })
      .eq("id", empresaId)
      .select("id")
    error = res.error
    filas = res.data
  } else if (clave === "parametros") {
    const res = await supabase
      .from("parametros_empresa")
      .update(datos)
      .eq("id_empresa", empresaId)
      .select("id")
    error = res.error
    filas = res.data
  } else if (clave === "motivos") {
    const res = id
      ? await supabase
          .from("motivos_incidencia")
          .update(sinSoloAlta(config, datos))
          .eq("id", id)
          .select("id")
      : await supabase
          .from("motivos_incidencia")
          .insert({ ...datos, id_empresa: empresaId })
          .select("id")
    error = res.error
    filas = res.data
  } else if (clave === "festivos") {
    const res = id
      ? await supabase.from("dias_festivos").update(datos).eq("id", id).select("id")
      : await supabase.from("dias_festivos").insert({ ...datos, id_empresa: empresaId }).select("id")
    error = res.error
    filas = res.data
  } else if (clave === "areas") {
    const res = id
      ? await supabase.from("areas").update(sinSoloAlta(config, datos)).eq("id", id).select("id")
      : await supabase.from("areas").insert({ ...datos, id_empresa: empresaId }).select("id")
    error = res.error
    filas = res.data
  } else if (clave === "centros") {
    const res = id
      ? await supabase.from("centros_trabajo").update(sinSoloAlta(config, datos)).eq("id", id).select("id")
      : await supabase.from("centros_trabajo").insert({ ...datos, id_empresa: empresaId }).select("id")
    error = res.error
    filas = res.data
  }

  if (error) {
    console.error(`[catalogos] guardar ${clave}:`, error.message)
    const mensaje = error.message.toLowerCase()
    if (mensaje.includes("duplicate") || mensaje.includes("llave duplicada") || mensaje.includes("unique")) {
      return { ok: false, error: "Ya existe uno con esa clave o ese nombre. Revisa y vuelve a intentar." }
    }
    if (mensaje.includes("row-level security")) {
      return { ok: false, error: "Tu rol no puede escribir en este catálogo." }
    }
    return { ok: false, error: "No se pudo guardar. Vuelve a intentar." }
  }

  // ⚠️ 0 filas y sin error = RLS filtró. Sin esta comprobación la pantalla mentiría.
  if (!filas || filas.length === 0) {
    return { ok: false, error: "La base no guardó el cambio: revisa tus permisos." }
  }

  return { ok: true, aviso: id ? "Cambios guardados." : "Se agregó al catálogo." }
}

export async function archivarCatalogo(
  clave: string,
  id: string,
  archivar: boolean,
): Promise<ResultadoGuardado> {
  const config = catalogo(clave)
  if (!config) return { ok: false, error: "Ese catálogo no existe." }
  if (!config.permiteArchivar) return { ok: false, error: "Este catálogo no se archiva." }

  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "editar")) {
    return { ok: false, error: "Tu rol no puede editar catálogos." }
  }

  if (archivar && (clave === "centros" || clave === "areas")) {
    // ¿Quién lo usa? Un centro con gente activa no se archiva: dejaría a esas
    // personas sin centro y su alcance de datos quedaría vacío.
    const columna = clave === "centros" ? "id_centro" : "id_area"
    const uso = await supabase
      .from("empleados")
      .select("id", { count: "exact", head: true })
      .eq(columna, id)
      .eq("es_archivado", false)

    const cuantos = uso.count ?? 0
    if (uso.error) return { ok: false, error: "No se pudo comprobar quién lo usa." }
    if (cuantos > 0) {
      return {
        ok: false,
        error: `${cuantos === 1 ? "Lo usa 1 empleado" : `Lo usan ${cuantos} empleados`}. Muévelos antes de archivarlo.`,
      }
    }
  }

  if (archivar && clave === "centros") {
    // Tampoco el último centro activo: la empresa quedaría sin centro.
    const otros = await supabase
      .from("centros_trabajo")
      .select("id", { count: "exact", head: true })
      .eq("es_archivado", false)
      .neq("id", id)

    if ((otros.count ?? 0) === 0) {
      return { ok: false, error: "No puedes archivar el único centro activo: crea otro primero." }
    }
  }

  const { data, error } = await supabase
    .from(config.tabla)
    .update({ es_archivado: archivar, archivado_en: archivar ? new Date().toISOString() : null })
    .eq("id", id)
    .select("id")

  if (error) {
    console.error(`[catalogos] archivar ${clave}:`, error.message)
    return { ok: false, error: "No se pudo archivar. Vuelve a intentar." }
  }

  if (!data || data.length === 0) {
    return { ok: false, error: "La base no guardó el cambio: revisa tus permisos." }
  }

  return { ok: true, aviso: archivar ? "Se archivó." : "Se reactivó." }
}

export async function borrarCatalogo(clave: string, id: string): Promise<ResultadoGuardado> {
  const config = catalogo(clave)
  if (!config) return { ok: false, error: "Ese catálogo no existe." }
  if (!config.permiteBorrar) return { ok: false, error: "Este catálogo no se borra: se archiva." }

  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "borrar")) {
    return { ok: false, error: "Tu rol no puede borrar en los catálogos." }
  }

  const { data, error } = await supabase.from(config.tabla).delete().eq("id", id).select("id")

  if (error) {
    console.error(`[catalogos] borrar ${clave}:`, error.message)
    // El trigger de la base protege los motivos del sistema con 42501.
    if (error.code === "42501" || error.message.toLowerCase().includes("motivos del sistema")) {
      return { ok: false, error: "Los motivos del sistema no se borran: archívalos." }
    }
    return { ok: false, error: "No se pudo borrar. Vuelve a intentar." }
  }

  if (!data || data.length === 0) {
    return { ok: false, error: "La base no borró nada: revisa tus permisos." }
  }

  return { ok: true, aviso: "Se borró." }
}
