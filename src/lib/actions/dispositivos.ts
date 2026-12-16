"use server"

import { tienePermiso } from "@/lib/rbac"
import { crearClienteServidor } from "@/lib/supabase/server"
import { generarToken, hashToken } from "@/lib/invitaciones"
import {
  accionDispositivoSchema,
  cambiarEstadoDispositivoSchema,
  crearDispositivoSchema,
  editarDispositivoSchema,
  primerError,
} from "@/lib/validaciones/dispositivos"
import type { SesionCompleta } from "@/types/auth"
import type { CentroOpcion } from "@/types/usuarios"
import {
  TIPO_HIKVISION_ISAPI,
  UMBRAL_LATIDO_MS,
  type ConfiguracionIngesta,
  type DatosPantallaDispositivos,
  type DispositivoLista,
  type EstadoDispositivo,
  type PermisosDispositivos,
  type ResultadoDispositivos,
  type ResultadoEscrituraDispositivo,
} from "@/types/dispositivos"

/**
 * ACCIONES DE DISPOSITIVOS (Guía 1.7) — PARTES 1-4: LECTURA, ALTA, EDICIÓN Y CICLO DE VIDA.
 *
 * ⚠️ No se selecciona token_hash. El token en claro solo existe en la respuesta
 *    de crear/rotar (P2/P4).
 */

const RUTA = "/dashboard/dispositivos"

const CAMPOS_CANAL =
  "id, nombre, identificador, id_centro, es_activo, es_archivado, archivado_en, ultimo_latido_en, ultima_sincronizacion, created_at"

type ClienteServidor = Awaited<ReturnType<typeof crearClienteServidor>>

type FilaCanal = {
  id: string
  nombre: string
  identificador: string
  id_centro: string
  es_activo: boolean
  es_archivado: boolean
  archivado_en: string | null
  ultimo_latido_en: string | null
  ultima_sincronizacion: string | null
  created_at: string
}

type FilaCanalEdicion = {
  id: string
  id_centro: string
  es_archivado: boolean
}

type FilaCanalRotacion = {
  id: string
  nombre: string
  identificador: string
  id_centro: string
  es_archivado: boolean
}

type FilaCanalEstado = {
  id: string
  es_archivado: boolean
}

/** La sesión completa: empresa, permisos y quién. */
async function contexto(
  supabase: ClienteServidor,
): Promise<{ ok: true; sesion: SesionCompleta } | { ok: false; error: string }> {
  const { data, error } = await supabase.rpc("obtener_sesion_completa")

  if (error) {
    console.error("[dispositivos] sesión:", error.message)
    return { ok: false, error: error.message }
  }

  const sesion = (data as SesionCompleta | null) ?? null
  if (!sesion) return { ok: false, error: "No se pudo resolver tu sesión." }
  if (!sesion.empresa) {
    return { ok: false, error: "Sólo una cuenta con empresa puede ver Dispositivos." }
  }

  return { ok: true, sesion }
}

/** Estado derivado; el reloj no tiene columna de estado. */
function estadoDe(fila: FilaCanal, ahora: number): EstadoDispositivo {
  if (fila.es_archivado) return "archivado"
  if (!fila.es_activo) return "inactivo"
  if (!fila.ultimo_latido_en) return "sin_latido"

  const latido = new Date(fila.ultimo_latido_en).getTime()
  if (Number.isNaN(latido)) return "sin_latido"

  return ahora - latido <= UMBRAL_LATIDO_MS ? "en_linea" : "sin_latido"
}

/**
 * ¿Hay evento o marcaje de este canal? El Centro de trabajo se bloquea si sí
 * (R6). Los conteos son la única lectura por dispositivo; si fallan, se marca
 * sin historial y el update/trigger vuelven a validar.
 */
async function tieneHistorial(supabase: ClienteServidor, idCanal: string): Promise<boolean> {
  const [eventos, marcajes] = await Promise.all([
    supabase.from("evento_reloj").select("id", { count: "exact", head: true }).eq("id_canal", idCanal),
    supabase.from("marcajes").select("id", { count: "exact", head: true }).eq("id_canal", idCanal),
  ])

  const fallo = [eventos, marcajes].find((resultado) => resultado.error)
  if (fallo?.error) {
    console.error("[dispositivos] historial:", fallo.error.message)
    return false
  }

  return (eventos.count ?? 0) > 0 || (marcajes.count ?? 0) > 0
}

/** Los errores que pueden salir de las escrituras de este módulo. */
function mensajeDeError(error: { code?: string; message: string }): string {
  if (error.code === "23505" || error.message.includes("canales_hikvision_identificador_uidx")) {
    return "Ese NS ya está vinculado a otro reloj activo."
  }
  if (error.message.includes("CANAL_CON_HISTORIAL")) {
    return "El Centro de trabajo no se puede cambiar: el reloj ya tiene historial. Archívalo y crea un canal nuevo."
  }
  if (error.message.includes("IDENTIFICADOR_CANAL_INMUTABLE")) {
    return "El NS del reloj no se puede cambiar."
  }
  if (error.code === "42501" || error.message.toLowerCase().includes("row-level security")) {
    return "Tu rol no puede escribir en Dispositivos."
  }
  return "No se pudo guardar. Vuelve a intentar."
}

/** Dispositivos, centros y permisos de la pantalla, en una llamada. */
export async function cargarPantallaDispositivos(): Promise<ResultadoDispositivos<DatosPantallaDispositivos>> {
  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  const { sesion } = ctx
  if (!tienePermiso(sesion.permisos_acciones, RUTA, "ver")) {
    return { ok: false, error: "Tu rol no tiene acceso a Dispositivos." }
  }

  const permisos: PermisosDispositivos = {
    ver: true,
    crear: tienePermiso(sesion.permisos_acciones, RUTA, "crear"),
    editar: tienePermiso(sesion.permisos_acciones, RUTA, "editar"),
  }

  const [canalesRes, centrosRes] = await Promise.all([
    supabase.from("canales").select(CAMPOS_CANAL).eq("tipo", TIPO_HIKVISION_ISAPI).order("nombre"),
    supabase.from("centros_trabajo").select("id, nombre").order("nombre"),
  ])

  const fallo = [canalesRes, centrosRes].find((resultado) => resultado.error)
  if (fallo?.error) {
    console.error("[dispositivos] lectura:", fallo.error.message)
    return { ok: false, error: fallo.error.message }
  }

  const filas = (canalesRes.data ?? []) as FilaCanal[]
  const centros = (centrosRes.data ?? []) as CentroOpcion[]
  const centroPorId = new Map(centros.map((centro) => [centro.id, centro.nombre]))
  const ahora = Date.now()

  const dispositivos: DispositivoLista[] = await Promise.all(
    filas.map(async (fila) => ({
      id: fila.id,
      nombre: fila.nombre,
      id_centro: fila.id_centro,
      centro_nombre: centroPorId.get(fila.id_centro) ?? "—",
      identificador: fila.identificador,
      es_activo: fila.es_activo,
      es_archivado: fila.es_archivado,
      archivado_en: fila.archivado_en,
      ultimo_latido_en: fila.ultimo_latido_en,
      ultima_sincronizacion: fila.ultima_sincronizacion,
      created_at: fila.created_at,
      estado: estadoDe(fila, ahora),
      tiene_historial: await tieneHistorial(supabase, fila.id),
    })),
  )

  return { ok: true, data: { dispositivos, centros, permisos } }
}

/**
 * Alta de un dispositivo Hikvision.
 *
 * ⚠️ El NS se normaliza y la base decide la unicidad global (M46). El token se
 *    devuelve una vez; solo se guarda su hash.
 */
export async function crearDispositivo(entrada: unknown): Promise<ResultadoDispositivos<ConfiguracionIngesta>> {
  const parseo = crearDispositivoSchema.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }

  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "crear")) {
    return { ok: false, error: "Tu rol no puede agregar dispositivos." }
  }

  const empresaId = ctx.sesion.empresa?.id
  if (!empresaId) return { ok: false, error: "Tu cuenta no tiene empresa." }

  const datos = parseo.data
  const urlBase = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!urlBase) {
    return { ok: false, error: "Falta NEXT_PUBLIC_SUPABASE_URL; no se puede armar la URL de ingesta." }
  }

  const centroRes = await supabase
    .from("centros_trabajo")
    .select("nombre")
    .eq("id", datos.id_centro)
    .maybeSingle()

  if (centroRes.error) {
    console.error("[dispositivos] centro:", centroRes.error.message)
    return { ok: false, error: centroRes.error.message }
  }
  if (!centroRes.data) return { ok: false, error: "El Centro de trabajo no existe o no es de tu empresa." }

  const token = generarToken()
  const { data, error } = await supabase
    .from("canales")
    .insert({
      id_empresa: empresaId,
      nombre: datos.nombre,
      tipo: TIPO_HIKVISION_ISAPI,
      identificador: datos.identificador,
      id_centro: datos.id_centro,
      token_hash: hashToken(token),
      es_activo: true,
    })
    .select("id")

  if (error) {
    console.error("[dispositivos] crear:", error.message)
    return { ok: false, error: mensajeDeError(error) }
  }

  if (!data?.[0]) return { ok: false, error: "La base no guardó el alta: revisa tus permisos." }

  return {
    ok: true,
    data: {
      url: `${urlBase.replace(/\/$/, "")}/functions/v1/ingesta?token=${token}`,
      ns: datos.identificador,
      nombre: datos.nombre,
      centro_nombre: (centroRes.data as { nombre: string }).nombre,
    },
  }
}

/**
 * Editar nombre y Centro. El NS/tipo no viajan (M46); el Centro solo cambia si
 * el reloj no tiene historial. Un archivado es terminal (solo Ver).
 */
export async function actualizarDispositivo(entrada: unknown): Promise<ResultadoEscrituraDispositivo> {
  const parseo = editarDispositivoSchema.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }

  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "editar")) {
    return { ok: false, error: "Tu rol no puede editar dispositivos." }
  }

  const datos = parseo.data
  const actualRes = await supabase
    .from("canales")
    .select("id, id_centro, es_archivado")
    .eq("id", datos.id)
    .maybeSingle()

  if (actualRes.error) {
    console.error("[dispositivos] editar:", actualRes.error.message)
    return { ok: false, error: actualRes.error.message }
  }

  const actual = (actualRes.data as FilaCanalEdicion | null) ?? null
  if (!actual) return { ok: false, error: "El dispositivo no existe o no es de tu empresa." }
  if (actual.es_archivado) return { ok: false, error: "Un dispositivo archivado solo se puede ver." }

  if (datos.id_centro !== actual.id_centro && (await tieneHistorial(supabase, datos.id))) {
    return {
      ok: false,
      error: "El Centro de trabajo no se puede cambiar: el reloj ya tiene historial. Archívalo y crea un canal nuevo.",
    }
  }

  const { data, error } = await supabase
    .from("canales")
    .update({ nombre: datos.nombre, id_centro: datos.id_centro })
    .eq("id", datos.id)
    .select("id")

  if (error) {
    console.error("[dispositivos] editar:", error.message)
    return { ok: false, error: mensajeDeError(error) }
  }

  if (!data?.[0]) return { ok: false, error: "La base no guardó el cambio: revisa tus permisos." }

  return { ok: true, aviso: "Dispositivo actualizado." }
}

/**
 * Rotar el token. Invalida la URL anterior; devuelve la configuración nueva una
 * sola vez. No cambia estado ni Centro; un archivado no se rota.
 */
export async function rotarTokenDispositivo(entrada: unknown): Promise<ResultadoDispositivos<ConfiguracionIngesta>> {
  const parseo = accionDispositivoSchema.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }

  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "editar")) {
    return { ok: false, error: "Tu rol no puede rotar tokens de Dispositivos." }
  }

  const datos = parseo.data
  const actualRes = await supabase
    .from("canales")
    .select("id, nombre, identificador, id_centro, es_archivado")
    .eq("id", datos.id)
    .maybeSingle()

  if (actualRes.error) {
    console.error("[dispositivos] rotar:", actualRes.error.message)
    return { ok: false, error: actualRes.error.message }
  }

  const actual = (actualRes.data as FilaCanalRotacion | null) ?? null
  if (!actual) return { ok: false, error: "El dispositivo no existe o no es de tu empresa." }
  if (actual.es_archivado) return { ok: false, error: "Un dispositivo archivado no se puede rotar." }

  const urlBase = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!urlBase) {
    return { ok: false, error: "Falta NEXT_PUBLIC_SUPABASE_URL; no se puede armar la URL de ingesta." }
  }

  const centroRes = await supabase
    .from("centros_trabajo")
    .select("nombre")
    .eq("id", actual.id_centro)
    .maybeSingle()

  if (centroRes.error) {
    console.error("[dispositivos] centro:", centroRes.error.message)
    return { ok: false, error: centroRes.error.message }
  }
  if (!centroRes.data) return { ok: false, error: "El Centro de trabajo del dispositivo ya no existe." }

  const token = generarToken()
  const { data, error } = await supabase
    .from("canales")
    .update({ token_hash: hashToken(token) })
    .eq("id", datos.id)
    .select("id")

  if (error) {
    console.error("[dispositivos] rotar:", error.message)
    return { ok: false, error: mensajeDeError(error) }
  }

  if (!data?.[0]) return { ok: false, error: "La base no guardó el token nuevo: revisa tus permisos." }

  return {
    ok: true,
    data: {
      url: `${urlBase.replace(/\/$/, "")}/functions/v1/ingesta?token=${token}`,
      ns: actual.identificador,
      nombre: actual.nombre,
      centro_nombre: (centroRes.data as { nombre: string }).nombre,
    },
  }
}

/** Activar o desactivar. Un archivado es terminal y no se toca. */
export async function cambiarEstadoDispositivo(entrada: unknown): Promise<ResultadoEscrituraDispositivo> {
  const parseo = cambiarEstadoDispositivoSchema.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }

  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "editar")) {
    return { ok: false, error: "Tu rol no puede activar o desactivar Dispositivos." }
  }

  const datos = parseo.data
  const actualRes = await supabase.from("canales").select("id, es_archivado").eq("id", datos.id).maybeSingle()

  if (actualRes.error) {
    console.error("[dispositivos] estado:", actualRes.error.message)
    return { ok: false, error: actualRes.error.message }
  }

  const actual = (actualRes.data as FilaCanalEstado | null) ?? null
  if (!actual) return { ok: false, error: "El dispositivo no existe o no es de tu empresa." }
  if (actual.es_archivado) return { ok: false, error: "Un dispositivo archivado solo se puede ver." }

  const { data, error } = await supabase
    .from("canales")
    .update({ es_activo: datos.activo })
    .eq("id", datos.id)
    .select("id")

  if (error) {
    console.error("[dispositivos] estado:", error.message)
    return { ok: false, error: mensajeDeError(error) }
  }

  if (!data?.[0]) return { ok: false, error: "La base no guardó el estado: revisa tus permisos." }

  return { ok: true, aviso: datos.activo ? "Dispositivo activado." : "Dispositivo desactivado." }
}

/**
 * Archivar de forma lógica. No borra; no se desarchiva en 1.7. Deja el canal
 * inactivo para que tampoco acepte ingesta accidentalmente.
 */
export async function archivarDispositivo(entrada: unknown): Promise<ResultadoEscrituraDispositivo> {
  const parseo = accionDispositivoSchema.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }

  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "editar")) {
    return { ok: false, error: "Tu rol no puede archivar Dispositivos." }
  }

  const datos = parseo.data
  const actualRes = await supabase.from("canales").select("id, es_archivado").eq("id", datos.id).maybeSingle()

  if (actualRes.error) {
    console.error("[dispositivos] archivar:", actualRes.error.message)
    return { ok: false, error: actualRes.error.message }
  }

  const actual = (actualRes.data as FilaCanalEstado | null) ?? null
  if (!actual) return { ok: false, error: "El dispositivo no existe o no es de tu empresa." }
  if (actual.es_archivado) return { ok: false, error: "El dispositivo ya está archivado." }

  const { data, error } = await supabase
    .from("canales")
    .update({ es_archivado: true, archivado_en: new Date().toISOString(), es_activo: false })
    .eq("id", datos.id)
    .select("id")

  if (error) {
    console.error("[dispositivos] archivar:", error.message)
    return { ok: false, error: mensajeDeError(error) }
  }

  if (!data?.[0]) return { ok: false, error: "La base no guardó el archivo: revisa tus permisos." }

  return { ok: true, aviso: "Dispositivo archivado." }
}
