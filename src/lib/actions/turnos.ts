"use server"

import { tienePermiso } from "@/lib/rbac"
import { crearClienteServidor } from "@/lib/supabase/server"
import {
  actualizarPatronSchema,
  asignarProgramacionSchema,
  desasignarProgramacionSchema,
  editarProgramacionSchema,
  filtrosProgramacionSchema,
  idTurnoSchema,
  patronConSegmentosSchema,
  primerError,
} from "@/lib/validaciones/turnos"
import { hoyEnMexico, nombreCompleto, type AreaConCentro } from "@/types/empleados"
import type { SesionCompleta } from "@/types/auth"
import type { CentroOpcion } from "@/types/usuarios"
import {
  diasDeSemana,
  rangoSemana,
  type AsignacionProgramacion,
  type DatosPantallaProgramacion,
  type DatosPantallaTurnos,
  type EmpleadoProgramable,
  type FestivoC5,
  type FiltrosProgramacion,
  type PatronTurno,
  type PatronTurnoDetalle,
  type PatronTurnoLista,
  type PatronTurnoOpcion,
  type PermisosProgramacion,
  type PermisosTurnos,
  type ProgramacionSemana,
  type ResultadoEscritura,
  type ResultadoTurnos,
  type SegmentoPatron,
  type TiempoEsperadoDia,
} from "@/types/turnos"

/**
 * ACCIONES DE TURNOS Y PROGRAMACIÓN (Guía 1.2).
 *
 * ⭐ Esta parte (P1) sólo lee. Las escrituras de patrones viven en P3 y las de
 *    programación en P5; ambas reemplazan este archivo con la versión completa.
 *
 * ⚠️ Toda lectura corre bajo RLS (M33/M34): el supervisor ve su alcance y el
 *    trabajador no entra; el RH/admin/superadmin ven todo el tenant.
 */

const RUTA_TURNOS = "/dashboard/turnos"
const RUTA_PROGRAMACION = "/dashboard/programacion"

const CAMPOS_EMPLEADO =
  "id, numero_empleado, nombre, apellido_paterno, apellido_materno, id_centro, id_area"
const CAMPOS_ASIGNACION = "id, id_empleado, fecha, id_patron, nota, id_supervisor"

type ClienteServidor = Awaited<ReturnType<typeof crearClienteServidor>>

type FilaPatron = {
  id: string
  clave: string
  nombre: string
  ciclo_minutos: number
  ancla: string
  es_activo: boolean
  es_archivado: boolean
  patron_segmentos?: { count: number }[] | null
}

type FilaEmpleado = {
  id: string
  numero_empleado: string
  nombre: string
  apellido_paterno: string
  apellido_materno: string | null
  id_centro: string
  id_area: string | null
}

type BaseProgramacion = {
  empleados: EmpleadoProgramable[]
  centros: CentroOpcion[]
  areas: AreaConCentro[]
}

type FilaAsignacion = {
  id: string
  id_empleado: string
  fecha: string
  id_patron: string
  nota: string | null
  id_supervisor: string | null
}

/** La sesión completa: empresa y permisos. */
async function contexto(
  supabase: ClienteServidor,
): Promise<{ ok: true; sesion: SesionCompleta } | { ok: false; error: string }> {
  const { data, error } = await supabase.rpc("obtener_sesion_completa")

  if (error) {
    console.error("[turnos] sesión:", error.message)
    return { ok: false, error: error.message }
  }

  const sesion = (data as SesionCompleta | null) ?? null
  if (!sesion) return { ok: false, error: "No se pudo resolver tu sesión." }
  if (!sesion.empresa) {
    return { ok: false, error: "Sólo una cuenta con empresa puede ver Turnos y programación." }
  }

  return { ok: true, sesion }
}

function permisosTurnos(sesion: SesionCompleta): PermisosTurnos {
  return {
    ver: true,
    crear: tienePermiso(sesion.permisos_acciones, RUTA_TURNOS, "crear"),
    editar: tienePermiso(sesion.permisos_acciones, RUTA_TURNOS, "editar"),
    borrar: tienePermiso(sesion.permisos_acciones, RUTA_TURNOS, "borrar"),
  }
}

function permisosProgramacion(sesion: SesionCompleta): PermisosProgramacion {
  return {
    ver: true,
    crear: tienePermiso(sesion.permisos_acciones, RUTA_PROGRAMACION, "crear"),
    editar: tienePermiso(sesion.permisos_acciones, RUTA_PROGRAMACION, "editar"),
    borrar: tienePermiso(sesion.permisos_acciones, RUTA_PROGRAMACION, "borrar"),
  }
}

async function leerPatrones(
  supabase: ClienteServidor,
): Promise<ResultadoTurnos<PatronTurnoLista[]>> {
  const { data, error } = await supabase
    .from("patrones_turno")
    .select("id, clave, nombre, ciclo_minutos, ancla, es_activo, es_archivado, patron_segmentos(count)")
    .order("nombre", { ascending: true })

  if (error) {
    console.error("[turnos] patrones:", error.message)
    return { ok: false, error: error.message }
  }

  const filas = (data ?? []) as FilaPatron[]
  return {
    ok: true,
    data: filas.map((fila) => ({
      id: fila.id,
      clave: fila.clave,
      nombre: fila.nombre,
      ciclo_minutos: fila.ciclo_minutos,
      ancla: fila.ancla,
      es_activo: fila.es_activo,
      es_archivado: fila.es_archivado,
      segmentos_count: fila.patron_segmentos?.[0]?.count ?? 0,
    })),
  }
}

async function leerPatron(
  supabase: ClienteServidor,
  id: string,
): Promise<ResultadoTurnos<PatronTurnoDetalle>> {
  const { data, error } = await supabase
    .from("patrones_turno")
    .select(
      "id, id_empresa, clave, nombre, ciclo_minutos, ancla, es_activo, es_archivado, archivado_en, created_at, updated_at",
    )
    .eq("id", id)
    .maybeSingle()

  if (error) {
    console.error("[turnos] turno:", error.message)
    return { ok: false, error: "No se pudo leer el turno." }
  }
  if (!data) return { ok: false, error: "Ese turno no existe o tu rol no puede verlo." }

  const { data: segmentos, error: errorSegmentos } = await supabase
    .from("patron_segmentos")
    .select("id, id_empresa, id_patron, orden, tipo, inicio_minuto, duracion_minutos")
    .eq("id_patron", id)
    .order("orden", { ascending: true })

  if (errorSegmentos) {
    console.error("[turnos] segmentos:", errorSegmentos.message)
    return { ok: false, error: "No se pudieron leer los segmentos del turno." }
  }

  return {
    ok: true,
    data: {
      patron: data as PatronTurno,
      segmentos: (segmentos ?? []) as SegmentoPatron[],
    },
  }
}

async function leerPatronesActivos(
  supabase: ClienteServidor,
): Promise<ResultadoTurnos<PatronTurnoOpcion[]>> {
  const { data, error } = await supabase
    .from("patrones_turno")
    .select("id, clave, nombre, ciclo_minutos")
    .eq("es_activo", true)
    .eq("es_archivado", false)
    .order("nombre", { ascending: true })

  if (error) {
    console.error("[programacion] patrones activos:", error.message)
    return { ok: false, error: error.message }
  }

  return { ok: true, data: (data ?? []) as PatronTurnoOpcion[] }
}

async function leerBaseProgramacion(
  supabase: ClienteServidor,
): Promise<ResultadoTurnos<BaseProgramacion>> {
  const [empleadosRes, centrosRes, areasRes] = await Promise.all([
    supabase
      .from("empleados")
      .select(CAMPOS_EMPLEADO)
      .eq("es_archivado", false)
      .neq("estado", "baja")
      .order("numero_empleado", { ascending: true }),
    supabase.from("centros_trabajo").select("id, nombre").order("nombre", { ascending: true }),
    supabase.from("areas").select("id, nombre, id_centro").order("nombre", { ascending: true }),
  ])

  const fallo = [empleadosRes, centrosRes, areasRes].find((resultado) => resultado.error)
  if (fallo?.error) {
    console.error("[programacion] base:", fallo.error.message)
    return { ok: false, error: fallo.error.message }
  }

  const centros = (centrosRes.data ?? []) as CentroOpcion[]
  const areas = (areasRes.data ?? []) as AreaConCentro[]
  const centroPorId = new Map(centros.map((centro) => [centro.id, centro.nombre]))
  const areaPorId = new Map(areas.map((area) => [area.id, area.nombre]))

  const empleados: EmpleadoProgramable[] = ((empleadosRes.data ?? []) as FilaEmpleado[]).map((fila) => ({
    id: fila.id,
    numero_empleado: fila.numero_empleado,
    nombre_completo: nombreCompleto(fila),
    id_centro: fila.id_centro,
    centro_nombre: centroPorId.get(fila.id_centro) ?? "—",
    id_area: fila.id_area,
    area_nombre: fila.id_area ? (areaPorId.get(fila.id_area) ?? null) : null,
  }))

  return { ok: true, data: { empleados, centros, areas } }
}

async function leerSemana(
  supabase: ClienteServidor,
  base: BaseProgramacion,
  filtros: FiltrosProgramacion,
): Promise<ResultadoTurnos<ProgramacionSemana>> {
  let empleados = base.empleados
  if (filtros.idCentro) empleados = empleados.filter((empleado) => empleado.id_centro === filtros.idCentro)
  if (filtros.idArea) empleados = empleados.filter((empleado) => empleado.id_area === filtros.idArea)
  if (filtros.idEmpleado) empleados = empleados.filter((empleado) => empleado.id === filtros.idEmpleado)

  const ids = empleados.map((empleado) => empleado.id)

  const festivosRes = await supabase
    .from("dias_festivos")
    .select("id, id_centro, fecha, nombre, es_oficial")
    .gte("fecha", filtros.inicio)
    .lte("fecha", filtros.fin)
    .order("fecha", { ascending: true })

  if (festivosRes.error) {
    console.error("[programacion] festivos:", festivosRes.error.message)
    return { ok: false, error: festivosRes.error.message }
  }
  const festivos = (festivosRes.data ?? []) as FestivoC5[]

  let programacion: AsignacionProgramacion[] = []
  if (ids.length > 0) {
    let consulta = supabase
      .from("programacion")
      .select(CAMPOS_ASIGNACION)
      .in("id_empleado", ids)
      .gte("fecha", filtros.inicio)
      .lte("fecha", filtros.fin)
      .order("fecha", { ascending: true })
      .order("id_empleado", { ascending: true })

    if (filtros.idPatron) consulta = consulta.eq("id_patron", filtros.idPatron)

    const { data, error } = await consulta
    if (error) {
      console.error("[programacion] semana:", error.message)
      return { ok: false, error: error.message }
    }
    programacion = (data ?? []) as FilaAsignacion[]
  }

  const semana = { inicio: filtros.inicio, fin: filtros.fin }
  return {
    ok: true,
    data: {
      semana,
      dias: diasDeSemana(semana, festivos),
      empleados,
      programacion,
      festivos,
    },
  }
}

/** Todo lo que la pantalla de patrones necesita, en una sola lectura compuesta. */
export async function cargarPantallaTurnos(): Promise<ResultadoTurnos<DatosPantallaTurnos>> {
  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA_TURNOS, "ver")) {
    return { ok: false, error: "Tu rol no tiene acceso a Turnos." }
  }

  const patronesRes = await leerPatrones(supabase)
  if (!patronesRes.ok) return patronesRes

  return {
    ok: true,
    data: { patrones: patronesRes.data, permisos: permisosTurnos(ctx.sesion) },
  }
}

/** Recarga de todos los patrones (los filtros y la paginación van en cliente). */
export async function listarPatronesTurno(): Promise<ResultadoTurnos<PatronTurnoLista[]>> {
  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA_TURNOS, "ver")) {
    return { ok: false, error: "Tu rol no tiene acceso a Turnos." }
  }

  return leerPatrones(supabase)
}

/** Patrón + segmentos para el detalle/edición. */
export async function obtenerPatronTurno(id: unknown): Promise<ResultadoTurnos<PatronTurnoDetalle>> {
  const idRes = idTurnoSchema.safeParse(id)
  if (!idRes.success) return { ok: false, error: "Turno inválido." }

  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA_TURNOS, "ver")) {
    return { ok: false, error: "Tu rol no tiene acceso a Turnos." }
  }

  return leerPatron(supabase, idRes.data)
}

/** Patrones activos para el select de asignación. */
export async function listarPatronesActivos(): Promise<ResultadoTurnos<PatronTurnoOpcion[]>> {
  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA_PROGRAMACION, "ver")) {
    return { ok: false, error: "Tu rol no tiene acceso a la programación semanal." }
  }

  return leerPatronesActivos(supabase)
}

/** Todo lo que la pantalla de programación necesita, en una sola lectura compuesta. */
export async function cargarPantallaProgramacion(): Promise<ResultadoTurnos<DatosPantallaProgramacion>> {
  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA_PROGRAMACION, "ver")) {
    return { ok: false, error: "Tu rol no tiene acceso a la programación semanal." }
  }

  const baseRes = await leerBaseProgramacion(supabase)
  if (!baseRes.ok) return baseRes

  const patronesRes = await leerPatronesActivos(supabase)
  if (!patronesRes.ok) return patronesRes

  const parametrosRes = await supabase
    .from("parametros_empresa")
    .select("dia_inicio_semana")
    .maybeSingle()

  if (parametrosRes.error) {
    console.error("[programacion] parámetros:", parametrosRes.error.message)
    return { ok: false, error: parametrosRes.error.message }
  }

  const parametros = parametrosRes.data as { dia_inicio_semana?: number } | null
  const diaInicio = typeof parametros?.dia_inicio_semana === "number" ? parametros.dia_inicio_semana : 1
  const semana = rangoSemana(hoyEnMexico(), diaInicio)
  const filtros: FiltrosProgramacion = {
    inicio: semana.inicio,
    fin: semana.fin,
    idCentro: "",
    idArea: "",
    idEmpleado: "",
    idPatron: "",
  }

  const semanaRes = await leerSemana(supabase, baseRes.data, filtros)
  if (!semanaRes.ok) return semanaRes

  return {
    ok: true,
    data: {
      ...semanaRes.data,
      centros: baseRes.data.centros,
      areas: baseRes.data.areas,
      patrones: patronesRes.data,
      permisos: permisosProgramacion(ctx.sesion),
    },
  }
}

/** Una semana de programación por filtros (lunes–domingo; carga en servidor). */
export async function listarProgramacionSemana(
  filtros: unknown,
): Promise<ResultadoTurnos<ProgramacionSemana>> {
  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA_PROGRAMACION, "ver")) {
    return { ok: false, error: "Tu rol no tiene acceso a la programación semanal." }
  }

  const entrada = typeof filtros === "object" && filtros !== null ? filtros : {}
  const parseo = filtrosProgramacionSchema.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }

  const baseRes = await leerBaseProgramacion(supabase)
  if (!baseRes.ok) return baseRes

  const filtrosValidos: FiltrosProgramacion = parseo.data
  return leerSemana(supabase, baseRes.data, filtrosValidos)
}

/** Empleados activos y visibles para el grid y el select de asignación. */
export async function listarEmpleadosProgramables(): Promise<ResultadoTurnos<EmpleadoProgramable[]>> {
  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA_PROGRAMACION, "ver")) {
    return { ok: false, error: "Tu rol no tiene acceso a la programación semanal." }
  }

  const baseRes = await leerBaseProgramacion(supabase)
  if (!baseRes.ok) return baseRes

  return { ok: true, data: baseRes.data.empleados }
}

/** Traduce los errores propios de la RPC y de la base a un texto usable. */
function mensajePatron(error: { code?: string; message: string }): string {
  if (error.code === "23505") return "Ya existe un turno con esa clave."
  if (error.code === "23P01") return "Los segmentos no pueden traslaparse."
  if (error.message.includes("JORNADA_OBLIGATORIA")) return "Agrega al menos una JORNADA."
  if (error.message.includes("SEGMENTO_FUERA_DEL_CICLO")) {
    return "Un segmento sale del ciclo del turno."
  }
  if (error.message.includes("SEGMENTOS_OBLIGATORIOS")) return "Agrega al menos un segmento."
  if (error.message.includes("PATRON_NO_ENCONTRADO")) {
    return "Ese turno ya no existe o no es de tu empresa."
  }
  if (error.message.includes("SIN_PERMISO") || error.code === "42501") {
    return "Tu rol no puede guardar patrones de turno."
  }
  return error.message
}

/** Arma el JSON de segmentos que espera `fn_guardar_patron_turno` (sin campos de UI). */
function segmentosParaRpc(
  segmentos: { tipo: string; inicio_minuto: number; duracion_minutos: number }[],
): { tipo: string; inicio_minuto: number; duracion_minutos: number }[] {
  return segmentos.map((segmento) => ({
    tipo: segmento.tipo,
    inicio_minuto: segmento.inicio_minuto,
    duracion_minutos: segmento.duracion_minutos,
  }))
}

/** Alta de patrón + segmentos: una sola transacción en la base (R12). */
export async function crearPatronTurno(entrada: unknown): Promise<ResultadoEscritura> {
  const parseo = patronConSegmentosSchema.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }

  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA_TURNOS, "crear")) {
    return { ok: false, error: "Tu rol no puede crear patrones de turno." }
  }

  const ancla = new Date(parseo.data.ancla)
  if (Number.isNaN(ancla.getTime())) {
    return { ok: false, error: "La fecha y hora de ancla no es válida." }
  }

  const { error } = await supabase.rpc("fn_guardar_patron_turno", {
    p_id: null,
    p_clave: parseo.data.clave,
    p_nombre: parseo.data.nombre,
    p_ciclo_minutos: parseo.data.ciclo_minutos,
    p_ancla: ancla.toISOString(),
    p_es_activo: parseo.data.es_activo,
    p_segmentos: segmentosParaRpc(parseo.data.segmentos),
  })

  if (error) {
    console.error("[turnos] crear:", error.message)
    return { ok: false, error: mensajePatron(error) }
  }

  return { ok: true, aviso: "Turno creado." }
}

/** Edición de patrón + segmentos: la RPC reemplaza los segmentos en la misma transacción. */
export async function actualizarPatronTurno(entrada: unknown): Promise<ResultadoEscritura> {
  const parseo = actualizarPatronSchema.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }

  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA_TURNOS, "editar")) {
    return { ok: false, error: "Tu rol no puede editar patrones de turno." }
  }

  const ancla = new Date(parseo.data.ancla)
  if (Number.isNaN(ancla.getTime())) {
    return { ok: false, error: "La fecha y hora de ancla no es válida." }
  }

  const { error } = await supabase.rpc("fn_guardar_patron_turno", {
    p_id: parseo.data.id,
    p_clave: parseo.data.clave,
    p_nombre: parseo.data.nombre,
    p_ciclo_minutos: parseo.data.ciclo_minutos,
    p_ancla: ancla.toISOString(),
    p_es_activo: parseo.data.es_activo,
    p_segmentos: segmentosParaRpc(parseo.data.segmentos),
  })

  if (error) {
    console.error("[turnos] actualizar:", error.message)
    return { ok: false, error: mensajePatron(error) }
  }

  return { ok: true, aviso: "Turno actualizado." }
}

/** Archivo lógico: deja de ofrecerse; la programación y los cortes se conservan. */
export async function archivarPatronTurno(id: unknown): Promise<ResultadoEscritura> {
  const idRes = idTurnoSchema.safeParse(id)
  if (!idRes.success) return { ok: false, error: "Turno inválido." }

  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA_TURNOS, "borrar")) {
    return { ok: false, error: "Tu rol no puede archivar patrones de turno." }
  }

  const { data, error } = await supabase
    .from("patrones_turno")
    .update({ es_archivado: true, archivado_en: new Date().toISOString() })
    .eq("id", idRes.data)
    .select("id")
    .maybeSingle()

  if (error) {
    console.error("[turnos] archivar:", error.message)
    return { ok: false, error: error.message }
  }
  if (!data) {
    return { ok: false, error: "Ese turno no existe o tu rol no puede archivarlo." }
  }

  return { ok: true, aviso: "Turno archivado." }
}

/** Asigna un patrón activo a un empleado/día; el supervisor sale de la sesión. */
export async function asignarProgramacion(entrada: unknown): Promise<ResultadoEscritura> {
  const parseo = asignarProgramacionSchema.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }

  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA_PROGRAMACION, "crear")) {
    return { ok: false, error: "Tu rol no puede asignar patrones." }
  }

  const empresaId = ctx.sesion.empresa?.id
  if (!empresaId) return { ok: false, error: "Tu cuenta no tiene empresa." }

  const datos = parseo.data

  const { data: empleado, error: empleadoError } = await supabase
    .from("empleados")
    .select("id, es_archivado, estado")
    .eq("id", datos.id_empleado)
    .maybeSingle()

  if (empleadoError) {
    console.error("[programacion] empleado:", empleadoError.message)
    return { ok: false, error: "No se pudo comprobar el empleado." }
  }
  const filaEmpleado = empleado as { id: string; es_archivado: boolean; estado: string } | null
  if (!filaEmpleado || filaEmpleado.es_archivado || filaEmpleado.estado === "baja") {
    return { ok: false, error: "Ese empleado no está disponible para asignarle un turno." }
  }

  const { data: patron, error: patronError } = await supabase
    .from("patrones_turno")
    .select("id")
    .eq("id", datos.id_patron)
    .eq("es_activo", true)
    .eq("es_archivado", false)
    .maybeSingle()

  if (patronError) {
    console.error("[programacion] turno:", patronError.message)
    return { ok: false, error: "No se pudo comprobar el turno." }
  }
  if (!patron) return { ok: false, error: "Elige un turno activo." }

  const { data, error } = await supabase
    .from("programacion")
    .insert({
      id_empresa: empresaId,
      id_empleado: datos.id_empleado,
      fecha: datos.fecha,
      id_patron: datos.id_patron,
      nota: datos.nota || null,
      id_supervisor: ctx.sesion.usuario_id,
    })
    .select("id")
    .maybeSingle()

  if (error) {
    console.error("[programacion] asignar:", error.message)
    if (error.code === "23505") {
      return { ok: false, error: "Ese empleado ya tiene una asignación en esa fecha." }
    }
    if (error.code === "42501") {
      return { ok: false, error: "No tienes permiso o el empleado está fuera de tu alcance." }
    }
    return { ok: false, error: error.message }
  }
  if (!data) return { ok: false, error: "La base no guardó la asignación." }

  return { ok: true, aviso: "Turno asignado." }
}

/** Cambia patrón/nota de una asignación existente; empleado y fecha no se mueven. */
export async function editarProgramacion(entrada: unknown): Promise<ResultadoEscritura> {
  const parseo = editarProgramacionSchema.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }

  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA_PROGRAMACION, "editar")) {
    return { ok: false, error: "Tu rol no puede editar asignaciones." }
  }

  const datos = parseo.data

  const { data: patron, error: patronError } = await supabase
    .from("patrones_turno")
    .select("id")
    .eq("id", datos.id_patron)
    .eq("es_activo", true)
    .eq("es_archivado", false)
    .maybeSingle()

  if (patronError) {
    console.error("[programacion] turno:", patronError.message)
    return { ok: false, error: "No se pudo comprobar el turno." }
  }
  if (!patron) return { ok: false, error: "Elige un turno activo." }

  const { data, error } = await supabase
    .from("programacion")
    .update({
      id_patron: datos.id_patron,
      nota: datos.nota || null,
      id_supervisor: ctx.sesion.usuario_id,
    })
    .eq("id", datos.id)
    .select("id")
    .maybeSingle()

  if (error) {
    console.error("[programacion] editar:", error.message)
    if (error.code === "42501") {
      return { ok: false, error: "No tienes permiso o la asignación está fuera de tu alcance." }
    }
    return { ok: false, error: error.message }
  }
  if (!data) {
    return { ok: false, error: "Esa asignación no existe o tu rol no puede editarla." }
  }

  return { ok: true, aviso: "Asignación actualizada." }
}

/** Quita la asignación de un empleado/día (la programación de otros días no se toca). */
export async function desasignarProgramacion(entrada: unknown): Promise<ResultadoEscritura> {
  const parseo = desasignarProgramacionSchema.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }

  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA_PROGRAMACION, "borrar")) {
    return { ok: false, error: "Tu rol no puede desasignar patrones." }
  }

  const { data, error } = await supabase
    .from("programacion")
    .delete()
    .eq("id", parseo.data.id)
    .select("id")
    .maybeSingle()

  if (error) {
    console.error("[programacion] desasignar:", error.message)
    if (error.code === "42501") {
      return { ok: false, error: "No tienes permiso o la asignación está fuera de tu alcance." }
    }
    return { ok: false, error: error.message }
  }
  if (!data) {
    return { ok: false, error: "Esa asignación no existe o tu rol no puede quitarla." }
  }

  return { ok: true, aviso: "Asignación eliminada." }
}

/**
 * CONTRA LO QUE DEBE CALCULAR 1.5: devuelve la programación de un empleado/día, su patrón
 * con segmentos y el festivo C5 aplicable (centro → empresa). No calcula tiempos ni
 * tolerancias; eso es de la 1.5.
 */
export async function obtenerTiempoEsperado(
  empleadoId: unknown,
  fecha: unknown,
): Promise<ResultadoTurnos<TiempoEsperadoDia>> {
  const empleadoRes = idTurnoSchema.safeParse(empleadoId)
  if (!empleadoRes.success) return { ok: false, error: "Empleado inválido." }
  if (typeof fecha !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    return { ok: false, error: "Fecha inválida." }
  }

  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA_PROGRAMACION, "ver")) {
    return { ok: false, error: "Tu rol no tiene acceso a la programación semanal." }
  }

  const { data: asignacion, error } = await supabase
    .from("programacion")
    .select(CAMPOS_ASIGNACION)
    .eq("id_empleado", empleadoRes.data)
    .eq("fecha", fecha)
    .maybeSingle()

  if (error) {
    console.error("[programacion] tiempo esperado:", error.message)
    return { ok: false, error: error.message }
  }

  const filaAsignacion = (asignacion as FilaAsignacion | null) ?? null
  let patron: PatronTurnoDetalle | null = null
  if (filaAsignacion) {
    const patronRes = await leerPatron(supabase, filaAsignacion.id_patron)
    if (patronRes.ok) patron = patronRes.data
    else console.error("[programacion] tiempo esperado / turno:", patronRes.error)
  }

  const { data: empleado, error: empleadoError } = await supabase
    .from("empleados")
    .select("id_centro")
    .eq("id", empleadoRes.data)
    .maybeSingle()

  if (empleadoError) {
    console.error("[programacion] tiempo esperado / empleado:", empleadoError.message)
    return { ok: false, error: empleadoError.message }
  }
  const idCentro = (empleado as { id_centro?: string } | null)?.id_centro ?? null

  const { data: festivos, error: festivosError } = await supabase
    .from("dias_festivos")
    .select("id, id_centro, fecha, nombre, es_oficial")
    .eq("fecha", fecha)

  if (festivosError) {
    console.error("[programacion] tiempo esperado / festivos:", festivosError.message)
    return { ok: false, error: festivosError.message }
  }

  const lista = (festivos ?? []) as FestivoC5[]
  const festivo =
    lista.find((candidato) => candidato.id_centro === idCentro) ??
    lista.find((candidato) => candidato.id_centro === null) ??
    null

  return {
    ok: true,
    data: { programacion: filaAsignacion, patron, festivo },
  }
}
