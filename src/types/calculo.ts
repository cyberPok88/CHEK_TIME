import { hoyEnMexico } from "@/types/empleados"

/**
 * TIPOS DE CÁLCULO Y CORTES (Guía 1.5).
 *
 * ⚠️ `cortes.estado` es `abierto`/`cerrado`/`anulado`; «calculado» es una fase del
 *    preview dentro de `abierto`, no un estado persistido.
 *
 * ⚠️ Las fechas viajan como ISO corto (`YYYY-MM-DD`). El día de la semana se calcula
 *    con `Date.UTC` para que Mexico/Mexico_City no corra la fecha.
 */

// ── Vocabulario cerrado (espejo de los CHECK de la base) ──────────────────────

export type EstadoCorte = "abierto" | "cerrado" | "anulado"

export const ESTADOS_CORTE: readonly { valor: EstadoCorte; etiqueta: string }[] = [
  { valor: "abierto", etiqueta: "Abierto" },
  { valor: "cerrado", etiqueta: "Cerrado" },
  { valor: "anulado", etiqueta: "Anulado" },
]

export const ETIQUETA_ESTADO_CORTE: Record<EstadoCorte, string> = {
  abierto: "Abierto",
  cerrado: "Cerrado",
  anulado: "Anulado",
}

export type EstadoDia =
  | "LABORADO"
  | "FALTA"
  | "DESCANSO"
  | "FESTIVO"
  | "VACACIONES"
  | "PERMISO"
  | "INCAPACIDAD"
  | "SIN_PROGRAMACION"

export const ESTADOS_DIA: readonly { valor: EstadoDia; etiqueta: string }[] = [
  { valor: "LABORADO", etiqueta: "Laborado" },
  { valor: "FALTA", etiqueta: "Falta" },
  { valor: "DESCANSO", etiqueta: "Descanso" },
  { valor: "FESTIVO", etiqueta: "Festivo" },
  { valor: "VACACIONES", etiqueta: "Vacaciones" },
  { valor: "PERMISO", etiqueta: "Permiso" },
  { valor: "INCAPACIDAD", etiqueta: "Incapacidad" },
  { valor: "SIN_PROGRAMACION", etiqueta: "Sin programación" },
]

export const ETIQUETA_ESTADO_DIA: Record<EstadoDia, string> = {
  LABORADO: "Laborado",
  FALTA: "Falta",
  DESCANSO: "Descanso",
  FESTIVO: "Festivo",
  VACACIONES: "Vacaciones",
  PERMISO: "Permiso",
  INCAPACIDAD: "Incapacidad",
  SIN_PROGRAMACION: "Sin programación",
}

export type ConceptoPercepcion =
  | "SUELDO"
  | "HORA_EXTRA_DOBLE"
  | "HORA_EXTRA_TRIPLE"
  | "PRIMA_DOMINICAL"
  | "DESCUENTO_RETARDO"
  | "DESCUENTO_FALTA"
  | "TNT"

export const CONCEPTOS_PERCEPCION: readonly { valor: ConceptoPercepcion; etiqueta: string }[] = [
  { valor: "SUELDO", etiqueta: "Sueldo" },
  { valor: "HORA_EXTRA_DOBLE", etiqueta: "Hora extra doble" },
  { valor: "HORA_EXTRA_TRIPLE", etiqueta: "Hora extra triple" },
  { valor: "PRIMA_DOMINICAL", etiqueta: "Prima dominical" },
  { valor: "DESCUENTO_RETARDO", etiqueta: "Descuento por retardo" },
  { valor: "DESCUENTO_FALTA", etiqueta: "Descuento por falta" },
  { valor: "TNT", etiqueta: "TNT" },
]

export const ETIQUETA_CONCEPTO: Record<ConceptoPercepcion, string> = {
  SUELDO: "Sueldo",
  HORA_EXTRA_DOBLE: "Hora extra doble",
  HORA_EXTRA_TRIPLE: "Hora extra triple",
  PRIMA_DOMINICAL: "Prima dominical",
  DESCUENTO_RETARDO: "Descuento por retardo",
  DESCUENTO_FALTA: "Descuento por falta",
  TNT: "TNT",
}

export type DescuentoDesde = "inicio_programado" | "umbral"
export type TratamientoFestivo = "no_laborable" | "laborable" | "descanso_obligatorio"

export const DESCUENTO_DESDE: readonly { valor: DescuentoDesde; etiqueta: string }[] = [
  { valor: "inicio_programado", etiqueta: "Desde el inicio programado" },
  { valor: "umbral", etiqueta: "Desde el umbral de tolerancia" },
]

export const TRATAMIENTO_FESTIVO: readonly { valor: TratamientoFestivo; etiqueta: string }[] = [
  { valor: "no_laborable", etiqueta: "No laborable" },
  { valor: "laborable", etiqueta: "Laborable" },
  { valor: "descanso_obligatorio", etiqueta: "Descanso obligatorio" },
]

// ── Filas de la base ─────────────────────────────────────────────────────────

export type CorteLista = {
  id: string
  id_empresa: string
  periodo_inicio: string
  periodo_fin: string
  estado: EstadoCorte
  folio: string | null
  cerrado_en: string | null
  cerrado_por: string | null
  huella: string | null
  huella_previo: string | null
  created_at: string
}

export type CorteDetalleFila = {
  id: string
  id_empresa: string
  id_corte: string
  id_empleado: string
  empleado: string
  numero_empleado: string
  fecha: string
  id_patron: string | null
  id_regla_calculo: string | null
  jornada_declarada_min: number
  minutos_ordinarios: number
  minutos_extra: number
  minutos_retardo: number
  es_falta: boolean
  estado_dia: EstadoDia
}

export type PercepcionFila = {
  id: string
  id_empresa: string
  id_corte: string
  id_empleado: string
  empleado: string
  numero_empleado: string
  concepto: ConceptoPercepcion
  importe_centavos: number
  minutos_base: number
  factor: number
}

export type RemanenteFila = {
  id: string
  id_empresa: string
  id_empleado: string
  empleado: string
  numero_empleado: string
  minutos: number
  motivo: string
  id_corte_origen: string
  id_corte_aplicado: string | null
  aplicado_en: string | null
}

export type ReglaCalculo = {
  id: string
  id_empresa: string
  id_centro: string | null
  centro_nombre: string | null
  version: number
  vigente_desde: string
  vigente_hasta: string | null
  es_activa: boolean
  descuento_desde: DescuentoDesde
  tnt_habilitado: boolean
  tnt_minutos_umbral: number | null
  tnt_factor: number | null
  redondeo_minutos: number
  tolerancia_entrada_min: number | null
  tolerancia_salida_min: number | null
  minutos_comida: number | null
  tratamiento_festivo: TratamientoFestivo
}

export type CorteExpediente = {
  corte: CorteLista
  detalle: CorteDetalleFila[]
  percepciones: PercepcionFila[]
  remanentes: RemanenteFila[]
}

export type PreviewCorte = {
  corte: CorteLista
  detalle: CorteDetalleFila[]
  percepciones: PercepcionFila[]
  regla: ReglaCalculo | null
  limitaciones: string[]
}

export type CorteGuardado = {
  detalle: {
    id_empleado: string
    fecha: string
    id_patron: string | null
    id_regla_calculo: string | null
    jornada_declarada_min: number
    minutos_ordinarios: number
    minutos_extra: number
    minutos_retardo: number
    es_falta: boolean
    estado_dia: EstadoDia
  }[]
  percepciones: {
    id_empleado: string
    concepto: ConceptoPercepcion
    importe_centavos: number
    minutos_base: number
    factor: number
  }[]
}

// ── Filtros, permisos y periodo sugerido ─────────────────────────────────────

export type FiltrosCortes = {
  periodo_inicio: string
  periodo_fin: string
  estado: EstadoCorte | "todos"
}

export const FILTROS_CORTES_INICIALES: FiltrosCortes = {
  periodo_inicio: "",
  periodo_fin: "",
  estado: "todos",
}

export type FiltrosReglas = {
  id_centro: string
  version: string
  es_activa: "todas" | "activas" | "inactivas"
}

export const FILTROS_REGLAS_INICIALES: FiltrosReglas = {
  id_centro: "",
  version: "",
  es_activa: "activas",
}

export type FiltrosPercepciones = {
  id_empleado: string
  concepto: ConceptoPercepcion | "todos"
  periodo_inicio: string
  periodo_fin: string
}

export const FILTROS_PERCEPCIONES_INICIALES: FiltrosPercepciones = {
  id_empleado: "",
  concepto: "todos",
  periodo_inicio: "",
  periodo_fin: "",
}

export type PermisosCalculo = {
  ver: boolean
  crear: boolean
  editar: boolean
  cerrar: boolean
  exportar: boolean
}

export type PeriodoSugerido = {
  inicio: string
  fin: string
  periodo_nomina: string
}

export type PestanaCalculo = "cortes" | "reglas" | "percepciones"

export const PESTANAS_CALCULO: readonly { valor: PestanaCalculo; etiqueta: string }[] = [
  { valor: "cortes", etiqueta: "Cortes" },
  { valor: "reglas", etiqueta: "Reglas" },
  { valor: "percepciones", etiqueta: "Percepciones y remanentes" },
]

export type DatosPantallaCortes = {
  pestana: PestanaCalculo
  cortes: CorteLista[]
  reglas: ReglaCalculo[]
  percepciones: PercepcionFila[]
  remanentes: RemanenteFila[]
  permisos: PermisosCalculo
  periodoSugerido: PeriodoSugerido
  empleados: { id: string; numero_empleado: string; nombre: string; id_centro: string }[]
  centros: { id: string; nombre: string }[]
  totalCortes: number
}

export type ResultadoCalculo<T> = { ok: true; data: T } | { ok: false; error: string }
export type ResultadoAccion = { ok: true; aviso: string } | { ok: false; error: string }

// ── Helpers puros ────────────────────────────────────────────────────────────

/** Lunes–domingo de la semana que contiene `fecha` (ISO corto), en UTC. */
export function rangoSemana(fecha: string): { inicio: string; fin: string } {
  const base = new Date(`${fecha}T00:00:00Z`)
  if (Number.isNaN(base.getTime())) {
    const hoy = hoyEnMexico()
    return rangoSemana(hoy)
  }
  const dia = base.getUTCDay()
  const offsetLunes = dia === 0 ? -6 : 1 - dia
  const inicio = new Date(base.getTime() + offsetLunes * 86400000)
  const fin = new Date(inicio.getTime() + 6 * 86400000)
  return { inicio: inicio.toISOString().slice(0, 10), fin: fin.toISOString().slice(0, 10) }
}

/** Días ISO cortos de un periodo inclusivo. */
export function diasDelPeriodo(inicio: string, fin: string): string[] {
  const dias: string[] = []
  const cursor = new Date(`${inicio}T00:00:00Z`)
  const limite = new Date(`${fin}T00:00:00Z`)
  if (Number.isNaN(cursor.getTime()) || Number.isNaN(limite.getTime())) return dias
  while (cursor.getTime() <= limite.getTime()) {
    dias.push(cursor.toISOString().slice(0, 10))
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }
  return dias
}

/** Propuesta de periodo según `periodo_nomina` (semanal/catorcenal/quincenal/mensual). */
export function periodoSugerido(periodoNomina: string, hoy: string = hoyEnMexico()): PeriodoSugerido {
  if (periodoNomina === "semanal") {
    const { inicio, fin } = rangoSemana(hoy)
    return { inicio, fin, periodo_nomina: periodoNomina }
  }
  const base = new Date(`${hoy}T00:00:00Z`)
  if (periodoNomina === "mensual") {
    const inicio = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), 1))
    const fin = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + 1, 0))
    return { inicio: inicio.toISOString().slice(0, 10), fin: fin.toISOString().slice(0, 10), periodo_nomina: periodoNomina }
  }
  if (periodoNomina === "quincenal") {
    const dia = base.getUTCDate()
    const inicio = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), dia <= 15 ? 1 : 16))
    const fin = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), dia <= 15 ? 15 : new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + 1, 0)).getUTCDate()))
    return { inicio: inicio.toISOString().slice(0, 10), fin: fin.toISOString().slice(0, 10), periodo_nomina: periodoNomina }
  }
  const { inicio: lunes } = rangoSemana(hoy)
  const inicio = new Date(`${lunes}T00:00:00Z`)
  const fin = new Date(inicio.getTime() + 13 * 86400000)
  return { inicio: inicio.toISOString().slice(0, 10), fin: fin.toISOString().slice(0, 10), periodo_nomina: "catorcenal" }
}

export function etiquetaEstadoCorte(estado: EstadoCorte): string {
  return ETIQUETA_ESTADO_CORTE[estado] ?? estado
}

export function etiquetaEstadoDia(estado: EstadoDia): string {
  return ETIQUETA_ESTADO_DIA[estado] ?? estado
}

export function etiquetaConcepto(concepto: ConceptoPercepcion): string {
  return ETIQUETA_CONCEPTO[concepto] ?? concepto
}

export function importePesos(centavos: number): string {
  return new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(centavos / 100)
}

export function esDiaFestivoEmpleado(festivo: { id_centro: string | null } | null, idCentro: string): boolean {
  if (!festivo) return false
  return festivo.id_centro === null || festivo.id_centro === idCentro
}
