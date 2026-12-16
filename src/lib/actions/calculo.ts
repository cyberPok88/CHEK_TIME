"use server"

import { revalidatePath } from "next/cache"

import { tienePermiso } from "@/lib/rbac"
import { crearClienteServidor } from "@/lib/supabase/server"
import {
  abrirCorteSchema,
  corteIdSchema,
  filtrosCortesSchema,
  filtrosPercepcionesSchema,
  filtrosReglasSchema,
  guardadoCorteSchema,
  motivoAnulacionSchema,
  primerError,
  reglaCalculoSchema,
  reglaIdSchema,
} from "@/lib/validaciones/calculo"
import { obtenerTiempoEsperado } from "@/lib/actions/turnos"
import { obtenerExcepcionesPeriodo } from "@/lib/actions/incidencias"
import { diasDelPeriodo, periodoSugerido } from "@/types/calculo"
import { hoyEnMexico } from "@/types/empleados"
import type { ExcepcionPeriodo } from "@/types/incidencias"
import type { SesionCompleta } from "@/types/auth"
import type { TiempoEsperadoDia, PatronTurnoDetalle } from "@/types/turnos"
import type {
  ConceptoPercepcion,
  CorteDetalleFila,
  CorteExpediente,
  CorteLista,
  DatosPantallaCortes,
  EstadoDia,
  FiltrosCortes,
  PercepcionFila,
  PeriodoSugerido,
  PreviewCorte,
  ReglaCalculo,
  RemanenteFila,
  ResultadoAccion,
  ResultadoCalculo,
} from "@/types/calculo"

const RUTA = "/dashboard/cortes"
const PRIORIDAD_EXCEPCION: Record<ExcepcionPeriodo["tipo"], number> = {
  INCAPACIDAD: 3,
  VACACIONES: 2,
  PERMISO: 1,
}
const CAMPOS_CORTE = "id, id_empresa, periodo_inicio, periodo_fin, estado, folio, cerrado_en, cerrado_por, huella, huella_previo, created_at"
const CAMPOS_EMPLEADO = "id, numero_empleado, nombre, apellido_paterno, apellido_materno, id_centro"
const CENTAVOS_POR_MINUTO_PREVIEW = 100

type ClienteServidor = Awaited<ReturnType<typeof crearClienteServidor>>

async function contexto(
  supabase: ClienteServidor,
): Promise<{ ok: true; sesion: SesionCompleta; idEmpresa: string } | { ok: false; error: string }> {
  const { data, error } = await supabase.rpc("obtener_sesion_completa")
  if (error) {
    console.error("[cálculo] sesión:", error.message)
    return { ok: false, error: error.message }
  }
  const sesion = (data as SesionCompleta | null) ?? null
  if (!sesion) return { ok: false, error: "No se pudo resolver tu sesión." }
  if (!sesion.empresa) {
    return { ok: false, error: "Sólo una cuenta con empresa puede ver Cálculo y cortes." }
  }
  return { ok: true, sesion, idEmpresa: sesion.empresa.id }
}

type FilaEmpleado = { id: string; numero_empleado: string; nombre: string; apellido_paterno: string; apellido_materno: string | null; id_centro: string }
type FilaCorte = CorteLista
type FilaDetalle = Omit<CorteDetalleFila, "empleado" | "numero_empleado">
type FilaPercepcion = Omit<PercepcionFila, "empleado" | "numero_empleado">
type FilaRemanente = Omit<RemanenteFila, "empleado" | "numero_empleado">
type FilaRegla = Omit<ReglaCalculo, "centro_nombre">
type FilaMarcaje = { tipo: string; ocurrido_en: string }

function nombreEmpleado(e: FilaEmpleado | undefined): string {
  if (!e) return "—"
  return [e.nombre, e.apellido_paterno, e.apellido_materno].filter(Boolean).join(" ")
}

function rangoDia(fecha: string): { desde: string; hasta: string } {
  return { desde: `${fecha}T00:00:00-06:00`, hasta: `${fecha}T23:59:59-06:00` }
}

function minutosEntre(inicio: Date, fin: Date): number {
  return Math.max(0, Math.round((fin.getTime() - inicio.getTime()) / 60000))
}

function ventanaTurno(fecha: string, patron: PatronTurnoDetalle): { inicio: Date; fin: Date; jornadaMin: number; comidaMin: number } | null {
  const segmentos = [...patron.segmentos].sort((a, b) => a.inicio_minuto - b.inicio_minuto)
  const laborables = segmentos.filter((s) => s.tipo === "JORNADA")
  if (laborables.length === 0) return null
  const comida = segmentos.filter((s) => s.tipo === "DESCANSO_NO_PAGADO").reduce((total, s) => total + s.duracion_minutos, 0)
  const jornada = laborables.reduce((total, s) => total + s.duracion_minutos, 0)
  const ancla = new Date(patron.patron.ancla)
  if (Number.isNaN(ancla.getTime())) return null
  // El ancla es un timestamptz; la hora del ciclo se interpreta en la zona del centro.
  // El proyecto opera en America/Mexico_City (UTC-6); la fecha de la programación pone el día.
  const anclaLocal = new Date(ancla.getTime() - 6 * 60 * 60000)
  const hora = anclaLocal.getUTCHours()
  const minuto = anclaLocal.getUTCMinutes()
  const base = new Date(`${fecha}T00:00:00-06:00`).getTime() + (hora * 60 + minuto) * 60000
  const inicio = new Date(base + laborables[0].inicio_minuto * 60000)
  const ultimo = laborables[laborables.length - 1]
  const fin = new Date(base + (ultimo.inicio_minuto + ultimo.duracion_minutos) * 60000)
  return { inicio, fin, jornadaMin: jornada, comidaMin: comida }
}

function resolverRegla(reglas: FilaRegla[], idCentro: string, fecha: string): FilaRegla | null {
  const vigentes = reglas.filter((r) => r.vigente_desde <= fecha && (r.vigente_hasta === null || r.vigente_hasta >= fecha))
  const delCentro = vigentes.filter((r) => r.id_centro === idCentro).sort((a, b) => b.version - a.version)[0]
  if (delCentro) return delCentro
  return vigentes.filter((r) => r.id_centro === null).sort((a, b) => b.version - a.version)[0] ?? null
}

function redondear(minutos: number, redondeo: number): number {
  if (!redondeo || redondeo <= 0) return minutos
  return Math.ceil(minutos / redondeo) * redondeo
}

function percepcion(concepto: ConceptoPercepcion, minutosBase: number, factor: number, idEmpleado: string, idEmpresa: string, idCorte: string): FilaPercepcion | null {
  if (minutosBase <= 0 || factor <= 0) return null
  const importe = Math.round(minutosBase * factor * CENTAVOS_POR_MINUTO_PREVIEW)
  if (importe === 0) return null
  return { id: crypto.randomUUID(), id_empresa: idEmpresa, id_corte: idCorte, id_empleado: idEmpleado, concepto, importe_centavos: importe, minutos_base: minutosBase, factor }
}

export async function cargarPantallaCortes(pestana: unknown = "cortes"): Promise<ResultadoCalculo<DatosPantallaCortes>> {
  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx
  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "ver")) return { ok: false, error: "Tu rol no tiene acceso a Cálculo y cortes." }
  const pestanaValida = pestana === "reglas" || pestana === "percepciones" ? pestana : "cortes"
  const [cortesRes, reglasRes, percepcionesRes, remanentesRes, periodosRes, empleadosRes, centrosRes] = await Promise.all([
    supabase.from("cortes").select(CAMPOS_CORTE).order("periodo_inicio", { ascending: false }).limit(200),
    supabase.from("reglas_calculo").select("*").order("version", { ascending: false }).limit(200),
    supabase.from("percepciones").select("id, id_empresa, id_corte, id_empleado, concepto, importe_centavos, minutos_base, factor").order("id", { ascending: false }).limit(200),
    supabase.from("remanentes").select("id, id_empresa, id_empleado, minutos, motivo, id_corte_origen, id_corte_aplicado, aplicado_en").order("id", { ascending: false }).limit(200),
    supabase.from("parametros_empresa").select("periodo_nomina").eq("id_empresa", ctx.idEmpresa).maybeSingle(),
    supabase.from("empleados").select(CAMPOS_EMPLEADO).eq("estado", "activo").order("nombre"),
    supabase.from("centros_trabajo").select("id, nombre").order("nombre"),
  ])
  for (const r of [cortesRes, reglasRes, percepcionesRes, remanentesRes, periodosRes, empleadosRes, centrosRes]) if (r.error) return { ok: false, error: r.error.message }
  const empleados = (empleadosRes.data ?? []) as FilaEmpleado[]
  const porId = new Map(empleados.map((e) => [e.id, e]))
  const reglas = (reglasRes.data ?? []) as FilaRegla[]
  const centros = (centrosRes.data ?? []) as { id: string; nombre: string }[]
  const nombreCentro = new Map(centros.map((c) => [c.id, c.nombre]))
  const periodoNomina = (periodosRes.data as { periodo_nomina?: string } | null)?.periodo_nomina ?? "semanal"
  return {
    ok: true,
    data: {
      pestana: pestanaValida,
      cortes: (cortesRes.data ?? []) as FilaCorte[],
      reglas: reglas.map((r) => ({ ...r, centro_nombre: r.id_centro ? nombreCentro.get(r.id_centro) ?? null : null })),
      percepciones: ((percepcionesRes.data ?? []) as FilaPercepcion[]).map((p) => ({ ...p, empleado: nombreEmpleado(porId.get(p.id_empleado)), numero_empleado: porId.get(p.id_empleado)?.numero_empleado ?? "—" })),
      remanentes: ((remanentesRes.data ?? []) as FilaRemanente[]).map((r) => ({ ...r, empleado: nombreEmpleado(porId.get(r.id_empleado)), numero_empleado: porId.get(r.id_empleado)?.numero_empleado ?? "—" })),
      permisos: {
        ver: tienePermiso(ctx.sesion.permisos_acciones, RUTA, "ver"),
        crear: tienePermiso(ctx.sesion.permisos_acciones, RUTA, "crear"),
        editar: tienePermiso(ctx.sesion.permisos_acciones, RUTA, "editar"),
        cerrar: tienePermiso(ctx.sesion.permisos_acciones, RUTA, "cerrar"),
        exportar: tienePermiso(ctx.sesion.permisos_acciones, RUTA, "exportar"),
      },
      periodoSugerido: periodoSugerido(periodoNomina, hoyEnMexico()) as PeriodoSugerido,
      empleados: empleados.map((e) => ({ id: e.id, numero_empleado: e.numero_empleado, nombre: nombreEmpleado(e), id_centro: e.id_centro })),
      centros,
      totalCortes: (cortesRes.data ?? []).length,
    },
  }
}

export async function listarCortes(filtros: unknown): Promise<ResultadoCalculo<CorteLista[]>> {
  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx
  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "ver")) return { ok: false, error: "Tu rol no tiene acceso a Cálculo y cortes." }
  const parseo = filtrosCortesSchema.safeParse(filtros)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }
  const f = parseo.data as FiltrosCortes
  let consulta = supabase.from("cortes").select(CAMPOS_CORTE).order("periodo_inicio", { ascending: false }).limit(200)
  if (f.estado !== "todos") consulta = consulta.eq("estado", f.estado)
  if (f.periodo_inicio) consulta = consulta.gte("periodo_fin", f.periodo_inicio)
  if (f.periodo_fin) consulta = consulta.lte("periodo_inicio", f.periodo_fin)
  const { data, error } = await consulta
  if (error) return { ok: false, error: error.message }
  return { ok: true, data: (data ?? []) as CorteLista[] }
}

export async function abrirCorte(entrada: unknown): Promise<ResultadoAccion> {
  const parseo = abrirCorteSchema.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }
  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx
  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "crear")) return { ok: false, error: "Tu rol no puede abrir cortes." }
  const { data, error } = await supabase.rpc("fn_abrir_corte", {
    p_periodo_inicio: parseo.data.periodo_inicio,
    p_periodo_fin: parseo.data.periodo_fin,
  })
  if (error) {
    if (error.code === "23P01") return { ok: false, error: "Ya existe un corte en ese periodo (o que lo traslapa). Revisa el listado." }
    if (error.code === "42501") return { ok: false, error: "Tu rol no puede abrir cortes." }
    return { ok: false, error: error.message }
  }
  if (!data) return { ok: false, error: "No se pudo abrir el corte." }
  revalidatePath(RUTA)
  return { ok: true, aviso: "Corte abierto. Ya puedes calcular y cerrar el periodo." }
}

export async function cerrarCorte(entrada: unknown): Promise<ResultadoAccion> {
  const idRes = corteIdSchema.safeParse(entrada)
  if (!idRes.success) return { ok: false, error: primerError(idRes.error) }
  const guardado = guardadoCorteSchema.safeParse(entrada)
  if (!guardado.success) return { ok: false, error: primerError(guardado.error) }
  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx
  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "cerrar")) return { ok: false, error: "Tu rol no puede cerrar cortes." }
  const { data, error } = await supabase.rpc("fn_cerrar_corte", {
    p_corte_id: idRes.data.id,
    p_detalle: guardado.data.detalle,
    p_percepciones: guardado.data.percepciones,
  })
  if (error) {
    if (error.code === "42501") return { ok: false, error: "Tu rol no puede cerrar cortes." }
    return { ok: false, error: error.message }
  }
  if (!data) return { ok: false, error: "No se pudo cerrar el corte." }
  revalidatePath(RUTA)
  return { ok: true, aviso: "Corte cerrado. Folio, huella y detalle quedaron sellados." }
}

export async function anularCorte(entrada: unknown): Promise<ResultadoAccion> {
  const idRes = corteIdSchema.safeParse(entrada)
  if (!idRes.success) return { ok: false, error: primerError(idRes.error) }
  const motivo = motivoAnulacionSchema.safeParse(entrada)
  if (!motivo.success) return { ok: false, error: primerError(motivo.error) }
  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx
  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "cerrar")) return { ok: false, error: "Tu rol no puede anular cortes." }
  const { data, error } = await supabase.rpc("fn_anular_corte", {
    p_corte_id: idRes.data.id,
    p_motivo: motivo.data.motivo,
  })
  if (error) {
    if (error.code === "42501") return { ok: false, error: "Tu rol no puede anular cortes." }
    return { ok: false, error: error.message }
  }
  if (!data) return { ok: false, error: "No se pudo anular el corte." }
  revalidatePath(RUTA)
  return { ok: true, aviso: "Corte anulado. Se generaron remanentes para el siguiente periodo." }
}

export async function obtenerDetalleCorte(id: unknown): Promise<ResultadoCalculo<CorteExpediente>> {
  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx
  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "ver")) return { ok: false, error: "Tu rol no tiene acceso a Cálculo y cortes." }
  if (typeof id !== "string") return { ok: false, error: "Corte inválido." }
  const { data: corte, error } = await supabase.from("cortes").select(CAMPOS_CORTE).eq("id", id).maybeSingle()
  if (error) return { ok: false, error: error.message }
  if (!corte) return { ok: false, error: "Corte no encontrado." }
  const [det, per, rem, emp] = await Promise.all([
    supabase.from("corte_detalle").select("id, id_empresa, id_corte, id_empleado, fecha, id_patron, id_regla_calculo, jornada_declarada_min, minutos_ordinarios, minutos_extra, minutos_retardo, es_falta, estado_dia").eq("id_corte", id).order("fecha").order("id_empleado"),
    supabase.from("percepciones").select("id, id_empresa, id_corte, id_empleado, concepto, importe_centavos, minutos_base, factor").eq("id_corte", id).order("id"),
    supabase.from("remanentes").select("id, id_empresa, id_empleado, minutos, motivo, id_corte_origen, id_corte_aplicado, aplicado_en").eq("id_corte_origen", id).order("id"),
    supabase.from("empleados").select(CAMPOS_EMPLEADO).eq("estado", "activo"),
  ])
  for (const r of [det, per, rem, emp]) if (r.error) return { ok: false, error: r.error.message }
  const porId = new Map(((emp.data ?? []) as FilaEmpleado[]).map((e) => [e.id, e]))
  const completar = <T extends { id_empleado: string }>(fila: T) => ({ ...fila, empleado: nombreEmpleado(porId.get(fila.id_empleado)), numero_empleado: porId.get(fila.id_empleado)?.numero_empleado ?? "—" })
  return {
    ok: true,
    data: {
      corte: corte as CorteLista,
      detalle: ((det.data ?? []) as FilaDetalle[]).map(completar),
      percepciones: ((per.data ?? []) as FilaPercepcion[]).map(completar),
      remanentes: ((rem.data ?? []) as FilaRemanente[]).map(completar),
    },
  }
}

export async function listarReglasCalculo(filtros: unknown = {}): Promise<ResultadoCalculo<ReglaCalculo[]>> {
  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx
  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "crear")) return { ok: false, error: "Tu rol no puede ver reglas de cálculo." }
  const parseo = filtrosReglasSchema.safeParse(filtros)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }
  const f = parseo.data
  let consulta = supabase.from("reglas_calculo").select("*").order("version", { ascending: false }).limit(200)
  if (f.id_centro) consulta = consulta.eq("id_centro", f.id_centro)
  if (f.version) consulta = consulta.eq("version", Number(f.version))
  if (f.es_activa === "activas") consulta = consulta.eq("es_activa", true)
  if (f.es_activa === "inactivas") consulta = consulta.eq("es_activa", false)
  const { data, error } = await consulta
  if (error) return { ok: false, error: error.message }
  return { ok: true, data: (data ?? []) as unknown as ReglaCalculo[] }
}

export async function obtenerReglaCalculo(id: unknown): Promise<ResultadoCalculo<ReglaCalculo>> {
  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx
  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "crear")) return { ok: false, error: "Tu rol no puede ver reglas de cálculo." }
  if (typeof id !== "string") return { ok: false, error: "Regla inválida." }
  const { data, error } = await supabase.from("reglas_calculo").select("*").eq("id", id).maybeSingle()
  if (error) return { ok: false, error: error.message }
  if (!data) return { ok: false, error: "Regla no encontrada." }
  return { ok: true, data: data as unknown as ReglaCalculo }
}

export async function crearReglaCalculo(entrada: unknown): Promise<ResultadoAccion> {
  const parseo = reglaCalculoSchema.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }
  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx
  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "crear")) return { ok: false, error: "Tu rol no puede crear reglas de cálculo." }
  const r = parseo.data
  const { data, error } = await supabase
    .from("reglas_calculo")
    .insert({
      id_empresa: ctx.idEmpresa,
      id_centro: r.id_centro ?? null,
      version: r.version,
      vigente_desde: r.vigente_desde,
      vigente_hasta: r.vigente_hasta ?? null,
      es_activa: r.es_activa,
      descuento_desde: r.descuento_desde,
      tnt_habilitado: r.tnt_habilitado,
      tnt_minutos_umbral: r.tnt_habilitado ? r.tnt_minutos_umbral ?? null : null,
      tnt_factor: r.tnt_habilitado ? r.tnt_factor ?? null : null,
      redondeo_minutos: r.redondeo_minutos,
      tolerancia_entrada_min: r.tolerancia_entrada_min ?? null,
      tolerancia_salida_min: r.tolerancia_salida_min ?? null,
      minutos_comida: r.minutos_comida ?? null,
      tratamiento_festivo: r.tratamiento_festivo,
    })
    .select("id, version")
    .maybeSingle()
  if (error) {
    if (error.code === "23P01") {
      return { ok: false, error: "La vigencia se traslapa con otra versión de la misma empresa/centro. Ajusta las fechas o la versión base." }
    }
    if (error.code === "23505") {
      return { ok: false, error: "Ya existe esa versión para el ámbito; recarga y usa la siguiente." }
    }
    if (error.code === "42501") return { ok: false, error: "Tu rol no puede crear reglas de cálculo." }
    return { ok: false, error: error.message }
  }
  if (!data) return { ok: false, error: "No se pudo crear la regla." }
  revalidatePath(RUTA)
  return { ok: true, aviso: `Regla v${r.version} creada. Ya está disponible para los cortes de su vigencia.` }
}

export async function cambiarEstadoRegla(entrada: unknown): Promise<ResultadoAccion> {
  const parseo = reglaIdSchema.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }
  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx
  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "editar")) return { ok: false, error: "Tu rol no puede activar/desactivar reglas." }
  const { data: actual, error: lecturaError } = await supabase.from("reglas_calculo").select("id, es_activa").eq("id", parseo.data.id).maybeSingle()
  if (lecturaError) return { ok: false, error: lecturaError.message }
  if (!actual) return { ok: false, error: "Regla no encontrada." }
  const estabaActiva = (actual as { es_activa: boolean }).es_activa
  const { error } = await supabase.from("reglas_calculo").update({ es_activa: !estabaActiva }).eq("id", parseo.data.id)
  if (error) {
    if (error.code === "42501") return { ok: false, error: "Tu rol no puede activar/desactivar reglas." }
    return { ok: false, error: error.message }
  }
  revalidatePath(RUTA)
  return { ok: true, aviso: estabaActiva ? "Regla desactivada." : "Regla activada." }
}

export async function listarPercepciones(filtros: unknown = {}): Promise<ResultadoCalculo<PercepcionFila[]>> {
  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx
  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "crear")) return { ok: false, error: "Tu rol no puede ver percepciones." }
  const parseo = filtrosPercepcionesSchema.safeParse(filtros)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }
  const f = parseo.data
  let idsCorte: string[] | null = null
  if (f.periodo_inicio || f.periodo_fin) {
    let cortesConsulta = supabase.from("cortes").select("id").limit(500)
    if (f.periodo_inicio) cortesConsulta = cortesConsulta.gte("periodo_fin", f.periodo_inicio)
    if (f.periodo_fin) cortesConsulta = cortesConsulta.lte("periodo_inicio", f.periodo_fin)
    const { data: cortesData, error: cortesError } = await cortesConsulta
    if (cortesError) return { ok: false, error: cortesError.message }
    idsCorte = ((cortesData ?? []) as { id: string }[]).map((corte) => corte.id)
    if (idsCorte.length === 0) return { ok: true, data: [] }
  }
  let consulta = supabase.from("percepciones").select("id, id_empresa, id_corte, id_empleado, concepto, importe_centavos, minutos_base, factor").order("id", { ascending: false }).limit(200)
  if (f.id_empleado) consulta = consulta.eq("id_empleado", f.id_empleado)
  if (f.concepto !== "todos") consulta = consulta.eq("concepto", f.concepto)
  if (idsCorte) consulta = consulta.in("id_corte", idsCorte)
  const [datosRes, empleadosRes] = await Promise.all([
    consulta,
    supabase.from("empleados").select(CAMPOS_EMPLEADO),
  ])
  if (datosRes.error) return { ok: false, error: datosRes.error.message }
  if (empleadosRes.error) return { ok: false, error: empleadosRes.error.message }
  const porId = new Map(((empleadosRes.data ?? []) as FilaEmpleado[]).map((e) => [e.id, e]))
  return {
    ok: true,
    data: ((datosRes.data ?? []) as FilaPercepcion[]).map((p) => ({
      ...p,
      empleado: nombreEmpleado(porId.get(p.id_empleado)),
      numero_empleado: porId.get(p.id_empleado)?.numero_empleado ?? "—",
    })),
  }
}

export async function listarRemanentes(filtros: unknown = {}): Promise<ResultadoCalculo<RemanenteFila[]>> {
  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx
  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "crear")) return { ok: false, error: "Tu rol no puede ver remanentes." }
  const parseo = filtrosPercepcionesSchema.safeParse(filtros)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }
  const f = parseo.data
  let idsCorte: string[] | null = null
  if (f.periodo_inicio || f.periodo_fin) {
    let cortesConsulta = supabase.from("cortes").select("id").limit(500)
    if (f.periodo_inicio) cortesConsulta = cortesConsulta.gte("periodo_fin", f.periodo_inicio)
    if (f.periodo_fin) cortesConsulta = cortesConsulta.lte("periodo_inicio", f.periodo_fin)
    const { data: cortesData, error: cortesError } = await cortesConsulta
    if (cortesError) return { ok: false, error: cortesError.message }
    idsCorte = ((cortesData ?? []) as { id: string }[]).map((corte) => corte.id)
    if (idsCorte.length === 0) return { ok: true, data: [] }
  }
  let consulta = supabase.from("remanentes").select("id, id_empresa, id_empleado, minutos, motivo, id_corte_origen, id_corte_aplicado, aplicado_en").order("id", { ascending: false }).limit(200)
  if (f.id_empleado) consulta = consulta.eq("id_empleado", f.id_empleado)
  if (idsCorte) consulta = consulta.in("id_corte_origen", idsCorte)
  const [datosRes, empleadosRes] = await Promise.all([
    consulta,
    supabase.from("empleados").select(CAMPOS_EMPLEADO),
  ])
  if (datosRes.error) return { ok: false, error: datosRes.error.message }
  if (empleadosRes.error) return { ok: false, error: empleadosRes.error.message }
  const porId = new Map(((empleadosRes.data ?? []) as FilaEmpleado[]).map((e) => [e.id, e]))
  return {
    ok: true,
    data: ((datosRes.data ?? []) as FilaRemanente[]).map((r) => ({
      ...r,
      empleado: nombreEmpleado(porId.get(r.id_empleado)),
      numero_empleado: porId.get(r.id_empleado)?.numero_empleado ?? "—",
    })),
  }
}

export async function previsualizarCorte(id: unknown): Promise<ResultadoCalculo<PreviewCorte>> {
  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx
  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "crear")) return { ok: false, error: "Tu rol no puede calcular cortes." }
  if (typeof id !== "string") return { ok: false, error: "Corte inválido." }
  const { data: corte, error: corteError } = await supabase.from("cortes").select(CAMPOS_CORTE).eq("id", id).maybeSingle()
  if (corteError) return { ok: false, error: corteError.message }
  if (!corte) return { ok: false, error: "Corte no encontrado." }
  const filaCorte = corte as CorteLista
  if (filaCorte.estado !== "abierto") return { ok: false, error: "Solo se puede previsualizar un corte abierto." }
  const [empleadosRes, reglasRes, c2Res] = await Promise.all([
    supabase.from("empleados").select(CAMPOS_EMPLEADO).eq("estado", "activo").order("nombre"),
    supabase.from("reglas_calculo").select("*").eq("es_activa", true).limit(500),
    supabase.from("parametros_empresa").select("tolerancia_entrada_min, tolerancia_salida_min, minutos_comida").eq("id_empresa", ctx.idEmpresa).maybeSingle(),
  ])
  for (const r of [empleadosRes, reglasRes, c2Res]) if (r.error) return { ok: false, error: r.error.message }
  const empleados = (empleadosRes.data ?? []) as FilaEmpleado[]
  const reglas = (reglasRes.data ?? []) as FilaRegla[]
  const c2 = c2Res.data as { tolerancia_entrada_min: number; tolerancia_salida_min: number; minutos_comida: number | null } | null
  const dias = diasDelPeriodo(filaCorte.periodo_inicio, filaCorte.periodo_fin)
  const detalle: FilaDetalle[] = []
  const percepciones: FilaPercepcion[] = []
  const limitaciones = new Set<string>()
  const excepcionesPorEmpleado = new Map<string, Map<string, ExcepcionPeriodo["tipo"]>>()
  for (const empleado of empleados) {
    const excepcionesRes = await obtenerExcepcionesPeriodo(
      ctx.idEmpresa,
      empleado.id,
      filaCorte.periodo_inicio,
      filaCorte.periodo_fin,
    )
    if (!excepcionesRes.ok) return { ok: false, error: excepcionesRes.error }
    const porFecha = new Map<string, ExcepcionPeriodo["tipo"]>()
    for (const excepcion of excepcionesRes.data) {
      const previa = porFecha.get(excepcion.fecha)
      if (!previa || PRIORIDAD_EXCEPCION[excepcion.tipo] > PRIORIDAD_EXCEPCION[previa]) {
        porFecha.set(excepcion.fecha, excepcion.tipo)
      }
    }
    excepcionesPorEmpleado.set(empleado.id, porFecha)
  }
  let reglaUsada: FilaRegla | null = null
  for (const empleado of empleados) {
    for (const fecha of dias) {
      const tiempo = await obtenerTiempoEsperado(empleado.id, fecha)
      if (!tiempo.ok) { limitaciones.add("No se pudo leer el tiempo esperado de la 1.2 para todos los días."); continue }
      const esperado: TiempoEsperadoDia = tiempo.data
      const regla = resolverRegla(reglas, empleado.id_centro, fecha)
      if (!regla) return { ok: false, error: "No hay regla de cálculo vigente para la empresa/centro en el periodo." }
      reglaUsada = regla
      const esFestivo = Boolean(esperado.festivo && (esperado.festivo.id_centro === null || esperado.festivo.id_centro === empleado.id_centro))
      const patron = esperado.patron
      const ventana = patron ? ventanaTurno(fecha, patron) : null
      let estadoDia: EstadoDia = "SIN_PROGRAMACION"
      if (esFestivo) estadoDia = regla.tratamiento_festivo === "no_laborable" ? "FESTIVO" : regla.tratamiento_festivo === "descanso_obligatorio" ? "DESCANSO" : "LABORADO"
      else if (patron && ventana) estadoDia = "LABORADO"
      const excepcion = excepcionesPorEmpleado.get(empleado.id)?.get(fecha)
      if (excepcion) estadoDia = excepcion
      let marcasDia: FilaMarcaje[] = []
      if (!excepcion) {
        const { desde, hasta } = ventana
          ? { desde: ventana.inicio.toISOString(), hasta: ventana.fin.toISOString() }
          : rangoDia(fecha)
        const { data: marcas, error: marcasError } = await supabase.from("marcajes").select("tipo, ocurrido_en").eq("id_empleado", empleado.id).gte("ocurrido_en", desde).lte("ocurrido_en", hasta).order("ocurrido_en", { ascending: true })
        if (marcasError) return { ok: false, error: marcasError.message }
        marcasDia = (marcas ?? []) as FilaMarcaje[]
      }
      const entrada = marcasDia.find((m) => m.tipo === "ENTRADA")
      const salida = [...marcasDia].reverse().find((m) => m.tipo === "SALIDA")
      if (estadoDia === "LABORADO" && !entrada) { estadoDia = "FALTA" }
      const esFalta = estadoDia === "FALTA"
      const jornadaDeclarada = ventana?.jornadaMin ?? 0
      const comida = regla.minutos_comida ?? c2?.minutos_comida ?? ventana?.comidaMin ?? 0
      let retardo = 0, ordinarios = 0, extra = 0
      if (entrada && salida && ventana && estadoDia === "LABORADO") {
        const inicio = new Date(entrada.ocurrido_en)
        const fin = new Date(salida.ocurrido_en)
        const umbralEntrada = new Date(ventana.inicio.getTime() + (regla.tolerancia_entrada_min ?? c2?.tolerancia_entrada_min ?? 10) * 60000)
        if (inicio.getTime() > umbralEntrada.getTime()) {
          const baseRetardo = regla.descuento_desde === "umbral" ? umbralEntrada : ventana.inicio
          retardo = redondear(minutosEntre(baseRetardo, inicio), regla.redondeo_minutos)
        }
        const trabajados = Math.max(0, minutosEntre(inicio, fin) - comida)
        ordinarios = Math.min(trabajados, jornadaDeclarada)
        extra = Math.max(0, trabajados - jornadaDeclarada)
      }
      detalle.push({ id: crypto.randomUUID(), id_empresa: ctx.idEmpresa, id_corte: filaCorte.id, id_empleado: empleado.id, fecha, id_patron: patron?.patron.id ?? null, id_regla_calculo: regla.id, jornada_declarada_min: jornadaDeclarada, minutos_ordinarios: ordinarios, minutos_extra: extra, minutos_retardo: retardo, es_falta: esFalta, estado_dia: estadoDia })
      if (ordinarios > 0) { const p = percepcion("SUELDO", ordinarios, 1, empleado.id, ctx.idEmpresa, filaCorte.id); if (p) percepciones.push(p) }
      if (extra > 0) { const p = percepcion("HORA_EXTRA_DOBLE", extra, 2, empleado.id, ctx.idEmpresa, filaCorte.id); if (p) percepciones.push(p) }
      if (esFalta && jornadaDeclarada > 0) { const p = percepcion("DESCUENTO_FALTA", jornadaDeclarada, 1, empleado.id, ctx.idEmpresa, filaCorte.id); if (p) percepciones.push(p) }
      if (retardo > 0) {
        const usaTnt = regla.tnt_habilitado && regla.tnt_minutos_umbral !== null && retardo >= regla.tnt_minutos_umbral
        const p = usaTnt ? percepcion("TNT", retardo, regla.tnt_factor ?? 1, empleado.id, ctx.idEmpresa, filaCorte.id) : percepcion("DESCUENTO_RETARDO", retardo, 1, empleado.id, ctx.idEmpresa, filaCorte.id)
        if (p) percepciones.push(p)
      }
      if (new Date(`${fecha}T00:00:00Z`).getUTCDay() === 0 && estadoDia === "LABORADO" && ordinarios > 0) {
        const p = percepcion("PRIMA_DOMINICAL", ordinarios, 1, empleado.id, ctx.idEmpresa, filaCorte.id)
        if (p) percepciones.push(p)
      }
    }
  }
  return {
    ok: true,
    data: {
      corte: filaCorte,
      detalle: detalle.map((d) => ({ ...d, empleado: nombreEmpleado(empleados.find((e) => e.id === d.id_empleado)), numero_empleado: empleados.find((e) => e.id === d.id_empleado)?.numero_empleado ?? "—" })),
      percepciones: percepciones.map((p) => ({ ...p, empleado: nombreEmpleado(empleados.find((e) => e.id === p.id_empleado)), numero_empleado: empleados.find((e) => e.id === p.id_empleado)?.numero_empleado ?? "—" })),
      regla: reglaUsada ? { ...reglaUsada, centro_nombre: null } : null,
      limitaciones: [...limitaciones],
    },
  }
}
