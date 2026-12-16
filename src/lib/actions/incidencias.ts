"use server"

import { revalidatePath } from "next/cache"

import { tienePermiso } from "@/lib/rbac"
import { crearClienteServidor } from "@/lib/supabase/server"
import {
  filtrosIncidenciasSchema,
  incidenciaEdicionSchema,
  incidenciaSchema,
  primerError,
  resolverIncidenciaSchema,
} from "@/lib/validaciones/incidencias"
import {
  POR_PAGINA_INCIDENCIAS,
  TIPOS_CON_GOCE,
  filtrosIncidenciasIniciales,
  type DatosPantallaIncidencias,
  type EmpleadoOpcion,
  type ExcepcionPeriodo,
  type FiltrosIncidencias,
  type IncidenciaFila,
  type PermisosIncidencias,
  type ResultadoAccion,
  type ResultadoIncidencias,
} from "@/types/incidencias"
import type { SesionCompleta } from "@/types/auth"

/**
 * ACCIONES DE INCIDENCIAS (Guía 1.4).
 *
 * ⚠️ La 1.4 es el mínimo auditable: registra, aprueba/rechaza y audita; no
 *    modifica `marcajes` ni el motor. La RLS y los triggers de M43 son el
 *    segundo candado: el Server Action no puede saltarse el alcance ni la
 *    inmutabilidad.
 *
 * ⚠️ `listarEmpleados()` de la 1.1 exige `ver` en /dashboard/empleados. El
 *    trabajador no tiene esa ruta, pero `empleados_select` sí le permite leer su
 *    propio registro. Por eso aquí se lee `empleados` bajo RLS.
 */

const RUTA = "/dashboard/incidencias"
const CAMPOS_EMPLEADO = "id, numero_empleado, nombre, apellido_paterno, apellido_materno, id_centro, estado"
const CAMPOS_INCIDENCIA =
  "id, id_empleado, tipo, fecha_inicio, fecha_fin, dia_completo, motivo, id_autoriza, documento_ruta, estado, created_at, updated_at, id_motivo, con_goce"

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
type FilaIncidencia = Omit<IncidenciaFila, "empleado" | "numero_empleado" | "motivo_catalogo" | "resuelta_por" | "zona_horaria">

type Base = {
  empleados: EmpleadoOpcion[]
  usuarios: Map<string, string>
  motivos: { id: string; clave: string; nombre: string; es_archivado: boolean }[]
  zonas: Map<string, string>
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
    console.error("[incidencias] sesión:", error.message)
    return { ok: false, error: "No se pudo resolver tu sesión." }
  }
  const sesion = (data as SesionCompleta | null) ?? null
  if (!sesion) return { ok: false, error: "No se pudo resolver tu sesión." }
  if (!sesion.empresa) return { ok: false, error: "Sólo una cuenta con empresa puede ver Incidencias." }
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
    console.error("[incidencias] base:", fallo.error.message)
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
      zonas,
    },
  }
}

async function consultarIncidencias(
  supabase: ClienteServidor,
  base: Base,
  filtros: FiltrosIncidencias,
): Promise<ResultadoIncidencias<{ filas: IncidenciaFila[]; total: number }>> {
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
    .from("incidencias")
    .select(CAMPOS_INCIDENCIA, { count: "exact" })

  if (ids) consulta = consulta.in("id_empleado", ids)
  if (filtros.tipo) consulta = consulta.eq("tipo", filtros.tipo)
  if (filtros.estado) consulta = consulta.eq("estado", filtros.estado)
  if (filtros.desde) consulta = consulta.gte("fecha_fin", filtros.desde)
  if (filtros.hasta) consulta = consulta.lte("fecha_inicio", filtros.hasta)

  const inicio = (filtros.pagina - 1) * POR_PAGINA_INCIDENCIAS
  const { data, error, count } = await consulta
    .order("fecha_inicio", { ascending: false })
    .order("id", { ascending: false })
    .range(inicio, inicio + POR_PAGINA_INCIDENCIAS - 1)

  if (error) {
    console.error("[incidencias] listar:", error.message)
    return { ok: false, error: "No se pudo leer la bandeja de incidencias." }
  }

  const empleadosPorId = new Map(base.empleados.map((empleado) => [empleado.id, empleado]))
  const motivosPorId = new Map(base.motivos.map((motivo) => [motivo.id, motivo.nombre]))

  const filas: IncidenciaFila[] = ((data ?? []) as FilaIncidencia[]).map((fila) => {
    const empleado = empleadosPorId.get(fila.id_empleado)
    return {
      ...fila,
      numero_empleado: empleado?.numero_empleado ?? "—",
      empleado: empleado?.nombre_completo ?? "—",
      motivo_catalogo: fila.id_motivo ? (motivosPorId.get(fila.id_motivo) ?? null) : null,
      resuelta_por: fila.id_autoriza ? (base.usuarios.get(fila.id_autoriza) ?? null) : null,
      zona_horaria: empleado?.zona_horaria ?? "America/Mexico_City",
    }
  })

  return { ok: true, data: { filas, total: count ?? 0 } }
}

export async function cargarPantallaIncidencias(): Promise<ResultadoIncidencias<DatosPantallaIncidencias>> {
  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx
  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "ver")) {
    return { ok: false, error: "Tu rol no tiene acceso a Incidencias." }
  }

  const baseRes = await cargarBase(supabase)
  if (!baseRes.ok) return baseRes

  const primera = await consultarIncidencias(supabase, baseRes.base, filtrosIncidenciasIniciales())
  if (!primera.ok) return primera

  const permisos: PermisosIncidencias = {
    ver: true,
    crear: tienePermiso(ctx.sesion.permisos_acciones, RUTA, "crear"),
    editar: tienePermiso(ctx.sesion.permisos_acciones, RUTA, "editar"),
    aprobar: tienePermiso(ctx.sesion.permisos_acciones, RUTA, "aprobar"),
  }

  return {
    ok: true,
    data: {
      incidencias: primera.data.filas,
      total: primera.data.total,
      empleados: baseRes.base.empleados,
      motivos: baseRes.base.motivos,
      permisos,
    },
  }
}

export async function listarIncidencias(
  filtros: unknown,
  pagina: number,
): Promise<ResultadoIncidencias<{ filas: IncidenciaFila[]; total: number }>> {
  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx
  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "ver")) {
    return { ok: false, error: "Tu rol no tiene acceso a Incidencias." }
  }

  const entrada = typeof filtros === "object" && filtros !== null ? filtros : {}
  const parseo = filtrosIncidenciasSchema.safeParse({ ...entrada, pagina })
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }

  const baseRes = await cargarBase(supabase)
  if (!baseRes.ok) return baseRes

  return consultarIncidencias(supabase, baseRes.base, parseo.data)
}

export async function crearIncidencia(entrada: unknown): Promise<ResultadoAccion> {
  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx
  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "crear")) {
    return { ok: false, error: "Tu rol no puede registrar incidencias." }
  }

  const parseo = incidenciaSchema.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }
  const datos = parseo.data

  const empleadoRes = await supabase.from("empleados").select("id").eq("id", datos.id_empleado).maybeSingle()
  if (empleadoRes.error) return { ok: false, error: traducir(empleadoRes.error) }
  if (!empleadoRes.data) return { ok: false, error: "El empleado no está dentro de tu alcance." }

  const { error } = await supabase
    .from("incidencias")
    .insert({
      id_empresa: ctx.idEmpresa,
      id_empleado: datos.id_empleado,
      tipo: datos.tipo,
      fecha_inicio: datos.fecha_inicio,
      fecha_fin: datos.fecha_fin,
      dia_completo: datos.dia_completo,
      motivo: datos.motivo,
      id_motivo: datos.id_motivo,
      con_goce: TIPOS_CON_GOCE.includes(datos.tipo) ? datos.con_goce : false,
    })
    .select("id")

  if (error) return { ok: false, error: traducir(error) }

  revalidatePath(RUTA)
  return { ok: true, aviso: "Incidencia registrada." }
}

export async function actualizarIncidencia(entrada: unknown): Promise<ResultadoAccion> {
  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx
  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "editar")) {
    return { ok: false, error: "Tu rol no puede editar incidencias." }
  }

  const parseo = incidenciaEdicionSchema.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }
  const datos = parseo.data

  const actualRes = await supabase.from("incidencias").select("id, estado").eq("id", datos.id).maybeSingle()
  if (actualRes.error) return { ok: false, error: traducir(actualRes.error) }
  if (!actualRes.data) return { ok: false, error: "La incidencia no existe o no está en tu alcance." }
  if ((actualRes.data as { estado: string }).estado !== "registrada") {
    return { ok: false, error: "Solo se edita mientras la incidencia está registrada." }
  }

  const { error } = await supabase
    .from("incidencias")
    .update({
      id_empleado: datos.id_empleado,
      tipo: datos.tipo,
      fecha_inicio: datos.fecha_inicio,
      fecha_fin: datos.fecha_fin,
      dia_completo: datos.dia_completo,
      motivo: datos.motivo,
      id_motivo: datos.id_motivo,
      con_goce: TIPOS_CON_GOCE.includes(datos.tipo) ? datos.con_goce : false,
    })
    .eq("id", datos.id)
    .eq("estado", "registrada")
    .select("id")

  if (error) return { ok: false, error: traducir(error) }

  revalidatePath(RUTA)
  return { ok: true, aviso: "Incidencia actualizada." }
}

export async function resolverIncidencia(entrada: unknown): Promise<ResultadoAccion> {
  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx
  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "aprobar")) {
    return { ok: false, error: "Tu rol no puede resolver incidencias." }
  }

  const parseo = resolverIncidenciaSchema.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }
  const { id, accion } = parseo.data

  const actualRes = await supabase
    .from("incidencias")
    .select("id, estado, id_empleado")
    .eq("id", id)
    .maybeSingle()
  if (actualRes.error) return { ok: false, error: traducir(actualRes.error) }
  if (!actualRes.data) return { ok: false, error: "La incidencia no existe o no está en tu alcance." }
  const actual = actualRes.data as { id: string; estado: string; id_empleado: string }
  if (actual.estado !== "registrada") return { ok: false, error: "La incidencia ya fue resuelta." }
  if (ctx.sesion.empleado_id && ctx.sesion.empleado_id === actual.id_empleado) {
    return { ok: false, error: "No puedes resolver una incidencia que te beneficia." }
  }

  const { data, error } = await supabase
    .from("incidencias")
    .update({
      estado: accion === "aprobar" ? "aprobada" : "rechazada",
      id_autoriza: ctx.sesion.usuario_id,
    })
    .eq("id", id)
    .eq("estado", "registrada")
    .select("id")

  if (error) return { ok: false, error: traducir(error) }
  if (!data || data.length === 0) return { ok: false, error: "La incidencia ya fue resuelta o no está en tu alcance." }

  revalidatePath(RUTA)
  return { ok: true, aviso: accion === "aprobar" ? "Incidencia aprobada." : "Incidencia rechazada." }
}

/**
 * Contrato de lectura para 1.5. Devuelve las excepciones aprobadas, de día
 * completo, de los 3 tipos, expandidas por fecha. `justificada` es true por
 * definición; `con_goce` es informativo y no genera pago.
 */
export async function obtenerExcepcionesPeriodo(
  idEmpresa: string,
  idEmpleado: string,
  desde: string,
  hasta: string,
): Promise<ResultadoIncidencias<ExcepcionPeriodo[]>> {
  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx
  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "ver")) {
    return { ok: false, error: "Tu rol no tiene acceso a Incidencias." }
  }
  if (idEmpresa !== ctx.idEmpresa) return { ok: false, error: "La empresa no coincide con tu sesión." }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(desde) || !/^\d{4}-\d{2}-\d{2}$/.test(hasta)) {
    return { ok: false, error: "Rango de fechas inválido." }
  }
  if (hasta < desde) return { ok: false, error: "La fecha final no puede ser anterior a la inicial." }

  const { data, error } = await supabase.rpc("fn_excepciones_periodo", {
    p_id_empresa: idEmpresa,
    p_id_empleado: idEmpleado,
    p_desde: desde,
    p_hasta: hasta,
  })
  if (error) return { ok: false, error: traducir(error) }

  return { ok: true, data: (data ?? []) as ExcepcionPeriodo[] }
}
