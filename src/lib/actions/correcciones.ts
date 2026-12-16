"use server"

import { revalidatePath } from "next/cache"

import { tienePermiso } from "@/lib/rbac"
import { crearClienteServidor } from "@/lib/supabase/server"
import {
  correccionSchema,
  filtrosCorreccionesSchema,
  primerError,
  resolverCorreccionSchema,
} from "@/lib/validaciones/incidencias"
import {
  POR_PAGINA_INCIDENCIAS,
  fechaLocalDeIso,
  filtrosCorreccionesIniciales,
  localAUtc,
  type CorreccionFila,
  type DatosPantallaCorrecciones,
  type EmpleadoOpcion,
  type FiltrosCorrecciones,
  type PermisosCorrecciones,
  type ResultadoAccion,
  type ResultadoIncidencias,
} from "@/types/incidencias"
import type { SesionCompleta } from "@/types/auth"

/**
 * ACCIONES DE CORRECCIONES (Guía 1.4).
 *
 * ⚠️ La corrección mínima es documental/auditable. No escribe `marcajes`, no
 *    activa doble firma ni acuse y no llega a `aplicada`; eso es V2.
 *
 * ⚠️ La RLS exige `crear` para insertar y `aprobar` para actualizar. El
 *    contenido es inmutable por `tr_correcciones_inmutables`; si está mal, se
 *    rechaza y se crea otra. El trabajador solo ve/solicita lo propio.
 */

const RUTA = "/dashboard/correcciones"
const CAMPOS_EMPLEADO = "id, numero_empleado, nombre, apellido_paterno, apellido_materno, id_centro, estado"
const CAMPOS_CORRECCION =
  "id, id_empleado, fecha, id_marcaje, tipo, valor_propuesto, motivo, id_motivo, solicitado_por, aprobado_por, segunda_firma_por, afecta_horas_extra, estado, aplicada_en, created_at, updated_at"

type ClienteServidor = Awaited<ReturnType<typeof crearClienteServidor>>

type FilaEmpleado = {
  id: string
  numero_empleado: string
  nombre: string
  apellido_paterno: string
  apellido_materno: string | null
  id_centro: string
  estado: EmpleadoOpcion["estado"]
}

type FilaUsuario = { id: string; nombre_completo: string }
type FilaMotivo = { id: string; clave: string; nombre: string; es_archivado: boolean }
type FilaMarcaje = { id: string; id_empleado: string; tipo: string; ocurrido_en: string }
type FilaCorreccion = Omit<
  CorreccionFila,
  "empleado" | "numero_empleado" | "motivo_catalogo" | "solicitante" | "resolutor" | "marcaje_tipo" | "marcaje_ocurrido_en" | "zona_horaria"
>

type Base = {
  empleados: EmpleadoOpcion[]
  usuarios: Map<string, string>
  motivos: FilaMotivo[]
}

function nombreEmpleado(empleado: FilaEmpleado | undefined): string {
  if (!empleado) return "—"
  return [empleado.nombre, empleado.apellido_paterno, empleado.apellido_materno].filter(Boolean).join(" ")
}

async function contexto(supabase: ClienteServidor): Promise<
  { ok: true; sesion: SesionCompleta; idEmpresa: string } | { ok: false; error: string }
> {
  const { data, error } = await supabase.rpc("obtener_sesion_completa")
  if (error) {
    console.error("[correcciones] sesión:", error.message)
    return { ok: false, error: "No se pudo resolver tu sesión." }
  }
  const sesion = (data as SesionCompleta | null) ?? null
  if (!sesion) return { ok: false, error: "No se pudo resolver tu sesión." }
  if (!sesion.empresa) return { ok: false, error: "Sólo una cuenta con empresa puede ver Correcciones." }
  return { ok: true, sesion, idEmpresa: sesion.empresa.id }
}

function traducir(error: { code?: string; message?: string } | null): string {
  if (!error) return "No se pudo completar la operación."
  const mensaje = error.message ?? ""
  if (error.code === "42501" || /row-level security|permission denied/i.test(mensaje)) {
    return "Tu rol no puede realizar esa acción."
  }
  if (error.code === "23502") return "Falta un dato obligatorio."
  if (error.code === "23514") return "Revisa los datos: la base rechazó el registro."
  if (error.code === "23503") return "El registro relacionado no existe o no está en tu alcance."
  return mensaje || "No se pudo completar la operación."
}

async function cargarBase(
  supabase: ClienteServidor,
): Promise<{ ok: true; base: Base } | { ok: false; error: string }> {
  const [empleadosRes, centrosRes, usuariosRes, motivosRes] = await Promise.all([
    supabase.from("empleados").select(CAMPOS_EMPLEADO).order("numero_empleado"),
    supabase.from("centros_trabajo").select("id, zona_horaria"),
    supabase.from("usuarios").select("id, nombre_completo"),
    supabase.from("motivos_incidencia").select("id, clave, nombre, es_archivado").order("nombre"),
  ])

  const fallo = [empleadosRes, centrosRes, usuariosRes, motivosRes].find((resultado) => resultado.error)
  if (fallo?.error) {
    console.error("[correcciones] base:", fallo.error.message)
    return { ok: false, error: "No se pudieron leer los datos de la pantalla." }
  }

  const zonas = new Map(
    ((centrosRes.data ?? []) as { id: string; zona_horaria: string }[]).map((centro) => [
      centro.id,
      centro.zona_horaria || "America/Mexico_City",
    ]),
  )

  const empleados: EmpleadoOpcion[] = ((empleadosRes.data ?? []) as FilaEmpleado[]).map((fila) => ({
    id: fila.id,
    numero_empleado: fila.numero_empleado,
    nombre_completo: nombreEmpleado(fila),
    id_centro: fila.id_centro,
    zona_horaria: zonas.get(fila.id_centro) ?? "America/Mexico_City",
    estado: fila.estado,
  }))

  return {
    ok: true,
    base: {
      empleados,
      usuarios: new Map(((usuariosRes.data ?? []) as FilaUsuario[]).map((u) => [u.id, u.nombre_completo])),
      motivos: (motivosRes.data ?? []) as FilaMotivo[],
    },
  }
}

async function consultarCorrecciones(
  supabase: ClienteServidor,
  base: Base,
  filtros: FiltrosCorrecciones,
): Promise<ResultadoIncidencias<{ filas: CorreccionFila[]; total: number }>> {
  const texto = filtros.busqueda.trim().toLowerCase()
  let ids: string[] | undefined
  if (texto) {
    const filtrados = base.empleados.filter((empleado) =>
      `${empleado.nombre_completo} ${empleado.numero_empleado}`.toLowerCase().includes(texto),
    )
    if (filtrados.length === 0) return { ok: true, data: { filas: [], total: 0 } }
    ids = filtrados.map((empleado) => empleado.id)
  }

  let consulta = supabase
    .from("correcciones")
    .select(CAMPOS_CORRECCION, { count: "exact" })

  if (ids) consulta = consulta.in("id_empleado", ids)
  if (filtros.tipo) consulta = consulta.eq("tipo", filtros.tipo)
  if (filtros.estado) consulta = consulta.eq("estado", filtros.estado)
  if (filtros.desde) consulta = consulta.gte("fecha", filtros.desde)
  if (filtros.hasta) consulta = consulta.lte("fecha", filtros.hasta)

  const inicio = (filtros.pagina - 1) * POR_PAGINA_INCIDENCIAS
  const { data, error, count } = await consulta
    .order("fecha", { ascending: false })
    .order("created_at", { ascending: false })
    .range(inicio, inicio + POR_PAGINA_INCIDENCIAS - 1)

  if (error) {
    console.error("[correcciones] listar:", error.message)
    return { ok: false, error: "No se pudo leer la bandeja de correcciones." }
  }

  const filasRaw = (data ?? []) as FilaCorreccion[]
  const empleadosPorId = new Map(base.empleados.map((empleado) => [empleado.id, empleado]))
  const motivosPorId = new Map(base.motivos.map((motivo) => [motivo.id, motivo.nombre]))

  const marcajeIds = [...new Set(filasRaw.map((fila) => fila.id_marcaje).filter((id): id is string => Boolean(id)))]
  let marcajesPorId = new Map<string, FilaMarcaje>()
  if (marcajeIds.length > 0) {
    const marcajesRes = await supabase.from("marcajes").select("id, id_empleado, tipo, ocurrido_en").in("id", marcajeIds)
    if (marcajesRes.error) {
      console.error("[correcciones] marcajes:", marcajesRes.error.message)
      return { ok: false, error: "No se pudieron leer los marcajes de las correcciones." }
    }
    marcajesPorId = new Map(((marcajesRes.data ?? []) as FilaMarcaje[]).map((marcaje) => [marcaje.id, marcaje]))
  }

  const filas: CorreccionFila[] = filasRaw.map((fila) => {
    const empleado = empleadosPorId.get(fila.id_empleado)
    const marcaje = fila.id_marcaje ? marcajesPorId.get(fila.id_marcaje) : null
    return {
      ...fila,
      numero_empleado: empleado?.numero_empleado ?? "—",
      empleado: empleado?.nombre_completo ?? "—",
      motivo_catalogo: fila.id_motivo ? (motivosPorId.get(fila.id_motivo) ?? null) : null,
      solicitante: base.usuarios.get(fila.solicitado_por) ?? "—",
      resolutor: fila.aprobado_por ? (base.usuarios.get(fila.aprobado_por) ?? null) : null,
      marcaje_tipo: marcaje?.tipo ?? null,
      marcaje_ocurrido_en: marcaje?.ocurrido_en ?? null,
      zona_horaria: empleado?.zona_horaria ?? "America/Mexico_City",
    }
  })

  return { ok: true, data: { filas, total: count ?? 0 } }
}

export async function cargarPantallaCorrecciones(): Promise<ResultadoIncidencias<DatosPantallaCorrecciones>> {
  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx
  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "ver")) {
    return { ok: false, error: "Tu rol no tiene acceso a Correcciones." }
  }

  const baseRes = await cargarBase(supabase)
  if (!baseRes.ok) return baseRes

  const primera = await consultarCorrecciones(supabase, baseRes.base, filtrosCorreccionesIniciales())
  if (!primera.ok) return primera

  const permisos: PermisosCorrecciones = {
    ver: true,
    crear: tienePermiso(ctx.sesion.permisos_acciones, RUTA, "crear"),
    aprobar: tienePermiso(ctx.sesion.permisos_acciones, RUTA, "aprobar"),
  }

  return {
    ok: true,
    data: {
      correcciones: primera.data.filas,
      total: primera.data.total,
      empleados: baseRes.base.empleados,
      motivos: baseRes.base.motivos,
      permisos,
    },
  }
}

export async function listarCorrecciones(
  filtros: unknown,
  pagina: number,
): Promise<ResultadoIncidencias<{ filas: CorreccionFila[]; total: number }>> {
  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx
  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "ver")) {
    return { ok: false, error: "Tu rol no tiene acceso a Correcciones." }
  }

  const entrada = typeof filtros === "object" && filtros !== null ? filtros : {}
  const parseo = filtrosCorreccionesSchema.safeParse({ ...entrada, pagina })
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }

  const baseRes = await cargarBase(supabase)
  if (!baseRes.ok) return baseRes

  return consultarCorrecciones(supabase, baseRes.base, parseo.data)
}

export async function crearCorreccion(entrada: unknown): Promise<ResultadoAccion> {
  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx
  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "crear")) {
    return { ok: false, error: "Tu rol no puede solicitar correcciones." }
  }

  const parseo = correccionSchema.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }
  const datos = parseo.data

  if (ctx.sesion.alcance_datos === "propios" && ctx.sesion.empleado_id !== datos.id_empleado) {
    return { ok: false, error: "Solo puedes solicitar correcciones sobre tus propias checadas." }
  }

  const empleadoRes = await supabase.from("empleados").select("id, id_centro").eq("id", datos.id_empleado).maybeSingle()
  if (empleadoRes.error) return { ok: false, error: traducir(empleadoRes.error) }
  if (!empleadoRes.data) return { ok: false, error: "El empleado no está dentro de tu alcance." }
  const empleado = empleadoRes.data as { id: string; id_centro: string }

  const centroRes = await supabase
    .from("centros_trabajo")
    .select("zona_horaria")
    .eq("id", empleado.id_centro)
    .maybeSingle()
  if (centroRes.error) return { ok: false, error: traducir(centroRes.error) }
  const zona = (centroRes.data as { zona_horaria?: string } | null)?.zona_horaria || "America/Mexico_City"

  if (datos.id_marcaje) {
    const marcajeRes = await supabase
      .from("marcajes")
      .select("id, id_empleado, tipo, ocurrido_en")
      .eq("id", datos.id_marcaje)
      .maybeSingle()
    if (marcajeRes.error) return { ok: false, error: traducir(marcajeRes.error) }
    if (!marcajeRes.data) return { ok: false, error: "El marcaje no existe o no está en tu alcance." }
    const marcaje = marcajeRes.data as FilaMarcaje
    if (marcaje.id_empleado !== datos.id_empleado) {
      return { ok: false, error: "El marcaje no pertenece al empleado." }
    }
    if (datos.fecha !== fechaLocalDeIso(marcaje.ocurrido_en, zona)) {
      return { ok: false, error: "La fecha de la corrección debe ser la del marcaje." }
    }
  }

  let valorIso: string | null = null
  if (datos.valor_propuesto) {
    valorIso = localAUtc(datos.valor_propuesto, zona)
    if (!valorIso) return { ok: false, error: "La hora propuesta no es válida." }
    if (fechaLocalDeIso(valorIso, zona) !== datos.fecha) {
      return { ok: false, error: "La fecha de la corrección debe coincidir con la hora propuesta." }
    }
  }

  const { error } = await supabase
    .from("correcciones")
    .insert({
      id_empresa: ctx.idEmpresa,
      id_empleado: datos.id_empleado,
      fecha: datos.fecha,
      id_marcaje: datos.id_marcaje,
      tipo: datos.tipo,
      valor_propuesto: valorIso,
      motivo: datos.motivo,
      id_motivo: datos.id_motivo,
      solicitado_por: ctx.sesion.usuario_id,
      afecta_horas_extra: false,
    })
    .select("id")

  if (error) return { ok: false, error: traducir(error) }

  revalidatePath(RUTA)
  return { ok: true, aviso: "Corrección solicitada." }
}

export async function resolverCorreccion(entrada: unknown): Promise<ResultadoAccion> {
  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx
  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "aprobar")) {
    return { ok: false, error: "Tu rol no puede resolver correcciones." }
  }

  const parseo = resolverCorreccionSchema.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }
  const { id, accion } = parseo.data

  const actualRes = await supabase
    .from("correcciones")
    .select("id, estado, id_empleado, solicitado_por, afecta_horas_extra")
    .eq("id", id)
    .maybeSingle()
  if (actualRes.error) return { ok: false, error: traducir(actualRes.error) }
  if (!actualRes.data) return { ok: false, error: "La corrección no existe o no está en tu alcance." }
  const actual = actualRes.data as {
    id: string
    estado: string
    id_empleado: string
    solicitado_por: string
    afecta_horas_extra: boolean
  }
  if (actual.estado !== "solicitada") return { ok: false, error: "La corrección ya fue resuelta." }
  if (actual.solicitado_por === ctx.sesion.usuario_id) {
    return { ok: false, error: "No puedes aprobar tu propia solicitud." }
  }
  if (ctx.sesion.empleado_id && ctx.sesion.empleado_id === actual.id_empleado) {
    return { ok: false, error: "No puedes resolver una corrección que te beneficia." }
  }
  if (actual.afecta_horas_extra) {
    return { ok: false, error: "Las correcciones que afectan horas extra requieren doble firma (V2)." }
  }

  const { data, error } = await supabase
    .from("correcciones")
    .update({
      estado: accion === "aprobar" ? "aprobada" : "rechazada",
      aprobado_por: ctx.sesion.usuario_id,
    })
    .eq("id", id)
    .eq("estado", "solicitada")
    .select("id")

  if (error) return { ok: false, error: traducir(error) }
  if (!data || data.length === 0) return { ok: false, error: "La corrección ya fue resuelta o no está en tu alcance." }

  revalidatePath(RUTA)
  return { ok: true, aviso: accion === "aprobar" ? "Corrección aprobada." : "Corrección rechazada." }
}
