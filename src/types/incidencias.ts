import { formatInTimeZone, fromZonedTime } from "date-fns-tz"
import { es } from "date-fns/locale"

import { hoyEnMexico } from "@/types/empleados"

/**
 * TIPOS DE INCIDENCIAS Y CORRECCIONES (Guía 1.4).
 *
 * ⚠️ `incidencias` guarda EXCEPCIONES (vacaciones, permiso, incapacidad, falta
 *    justificada, cambio de turno); no es la salida calculada del motor.
 *
 * ⚠️ La corrección mínima de 1.4 es DOCUMENTAL: se registra, se aprueba o se
 *    rechaza y se audita; NO modifica `marcajes` ni el motor. `aplicada_en` y la
 *    doble firma quedan para V2.
 *
 * ⚠️ Las fechas de calendario viajan como ISO corto (`YYYY-MM-DD`). Las horas
 *    viajan en UTC (`timestamptz`) y se capturan/pintan en la zona del centro.
 */

// ── Vocabulario cerrado (espejo de los CHECK de la base) ──────────────────────

export type TipoIncidencia =
  | "VACACIONES"
  | "PERMISO"
  | "INCAPACIDAD"
  | "FALTA_JUSTIFICADA"
  | "CAMBIO_TURNO"

export type EstadoIncidencia = "registrada" | "aprobada" | "rechazada"

export type TipoCorreccion = "AGREGAR_MARCAJE" | "CORREGIR_HORA" | "ANULAR_MARCAJE"

export type EstadoCorreccion = "solicitada" | "aprobada" | "rechazada"

export type AccionResolucion = "aprobar" | "rechazar"

export const TIPOS_INCIDENCIA: readonly { valor: TipoIncidencia; etiqueta: string }[] = [
  { valor: "VACACIONES", etiqueta: "Vacaciones" },
  { valor: "PERMISO", etiqueta: "Permiso" },
  { valor: "INCAPACIDAD", etiqueta: "Incapacidad" },
  { valor: "FALTA_JUSTIFICADA", etiqueta: "Falta justificada" },
  { valor: "CAMBIO_TURNO", etiqueta: "Cambio de turno" },
]

export const ETIQUETA_TIPO_INCIDENCIA: Record<TipoIncidencia, string> = {
  VACACIONES: "Vacaciones",
  PERMISO: "Permiso",
  INCAPACIDAD: "Incapacidad",
  FALTA_JUSTIFICADA: "Falta justificada",
  CAMBIO_TURNO: "Cambio de turno",
}

export const ESTADOS_INCIDENCIA: readonly { valor: EstadoIncidencia; etiqueta: string }[] = [
  { valor: "registrada", etiqueta: "Registrada" },
  { valor: "aprobada", etiqueta: "Aprobada" },
  { valor: "rechazada", etiqueta: "Rechazada" },
]

export const ETIQUETA_ESTADO_INCIDENCIA: Record<EstadoIncidencia, string> = {
  registrada: "Registrada",
  aprobada: "Aprobada",
  rechazada: "Rechazada",
}

export const TIPOS_CORRECCION: readonly { valor: TipoCorreccion; etiqueta: string }[] = [
  { valor: "AGREGAR_MARCAJE", etiqueta: "Agregar marcaje" },
  { valor: "CORREGIR_HORA", etiqueta: "Corregir hora" },
  { valor: "ANULAR_MARCAJE", etiqueta: "Anular marcaje" },
]

export const ETIQUETA_TIPO_CORRECCION: Record<TipoCorreccion, string> = {
  AGREGAR_MARCAJE: "Agregar marcaje",
  CORREGIR_HORA: "Corregir hora",
  ANULAR_MARCAJE: "Anular marcaje",
}

export const ESTADOS_CORRECCION: readonly { valor: EstadoCorreccion; etiqueta: string }[] = [
  { valor: "solicitada", etiqueta: "Solicitada" },
  { valor: "aprobada", etiqueta: "Aprobada" },
  { valor: "rechazada", etiqueta: "Rechazada" },
]

export const ETIQUETA_ESTADO_CORRECCION: Record<EstadoCorreccion, string> = {
  solicitada: "Solicitada",
  aprobada: "Aprobada",
  rechazada: "Rechazada",
}

/** Los 3 tipos que 1.5 consume como excepción de día completo. */
export const TIPOS_CON_GOCE: readonly TipoIncidencia[] = ["VACACIONES", "PERMISO", "INCAPACIDAD"]

export function esTipoConGoce(tipo: TipoIncidencia): boolean {
  return TIPOS_CON_GOCE.includes(tipo)
}

// ── Filas que la pantalla pinta ───────────────────────────────────────────────

export type EmpleadoOpcion = {
  id: string
  numero_empleado: string
  nombre_completo: string
  id_centro: string
  zona_horaria: string
  estado: "activo" | "suspendido" | "baja"
}

export type MotivoOpcion = {
  id: string
  clave: string
  nombre: string
  es_archivado: boolean
}

export type IncidenciaFila = {
  id: string
  id_empleado: string
  numero_empleado: string
  empleado: string
  tipo: TipoIncidencia
  fecha_inicio: string
  fecha_fin: string
  dia_completo: boolean
  motivo: string
  id_motivo: string | null
  motivo_catalogo: string | null
  con_goce: boolean
  estado: EstadoIncidencia
  id_autoriza: string | null
  resuelta_por: string | null
  documento_ruta: string | null
  created_at: string
  updated_at: string
  zona_horaria: string
}

export type CorreccionFila = {
  id: string
  id_empleado: string
  numero_empleado: string
  empleado: string
  fecha: string
  id_marcaje: string | null
  marcaje_tipo: string | null
  marcaje_ocurrido_en: string | null
  tipo: TipoCorreccion
  valor_propuesto: string | null
  motivo: string
  id_motivo: string | null
  motivo_catalogo: string | null
  solicitado_por: string
  solicitante: string
  aprobado_por: string | null
  resolutor: string | null
  segunda_firma_por: string | null
  afecta_horas_extra: boolean
  estado: EstadoCorreccion
  aplicada_en: string | null
  created_at: string
  updated_at: string
  zona_horaria: string
}

/** Lo que devuelve la RPC de excepciones para 1.5. */
export type ExcepcionPeriodo = {
  id_incidencia: string
  fecha: string
  tipo: "VACACIONES" | "PERMISO" | "INCAPACIDAD"
  con_goce: boolean
  justificada: boolean
}

// ── Filtros y paginación ──────────────────────────────────────────────────────

export const POR_PAGINA_INCIDENCIAS = 25

export type FiltrosIncidencias = {
  busqueda: string
  tipo: TipoIncidencia | ""
  estado: EstadoIncidencia | ""
  /** `YYYY-MM-DD`; vacío = sin límite. */
  desde: string
  hasta: string
  pagina: number
}

export type FiltrosCorrecciones = {
  busqueda: string
  tipo: TipoCorreccion | ""
  estado: EstadoCorreccion | ""
  desde: string
  hasta: string
  pagina: number
}

export function filtrosIncidenciasIniciales(): FiltrosIncidencias {
  return { busqueda: "", tipo: "", estado: "", desde: "", hasta: "", pagina: 1 }
}

export function filtrosCorreccionesIniciales(): FiltrosCorrecciones {
  return { busqueda: "", tipo: "", estado: "", desde: "", hasta: "", pagina: 1 }
}

// ── Permisos y resultados ─────────────────────────────────────────────────────

export type PermisosIncidencias = {
  ver: boolean
  crear: boolean
  editar: boolean
  aprobar: boolean
}

export type PermisosCorrecciones = {
  ver: boolean
  crear: boolean
  aprobar: boolean
}

export type DatosPantallaIncidencias = {
  incidencias: IncidenciaFila[]
  total: number
  empleados: EmpleadoOpcion[]
  motivos: MotivoOpcion[]
  permisos: PermisosIncidencias
}

export type DatosPantallaCorrecciones = {
  correcciones: CorreccionFila[]
  total: number
  empleados: EmpleadoOpcion[]
  motivos: MotivoOpcion[]
  permisos: PermisosCorrecciones
}

export type ResultadoIncidencias<T> = { ok: true; data: T } | { ok: false; error: string }
export type ResultadoAccion = { ok: true; aviso: string } | { ok: false; error: string }

// ── Entradas de formulario ────────────────────────────────────────────────────

export type IncidenciaEntrada = {
  id_empleado: string
  tipo: TipoIncidencia
  fecha_inicio: string
  fecha_fin: string
  dia_completo: boolean
  motivo: string
  id_motivo: string | null
  con_goce: boolean
}

export type CorreccionEntrada = {
  id_empleado: string
  tipo: TipoCorreccion
  fecha: string
  id_marcaje: string | null
  /** `datetime-local` en la zona del centro; el servidor lo convierte a UTC. */
  valor_propuesto: string | null
  motivo: string
  id_motivo: string | null
}

// ── Presentación (una sola fuente) ───────────────────────────────────────────

const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]

function partesFecha(fecha: string): [number, number, number] | null {
  const [anio, mes, dia] = fecha.split("-").map(Number)
  if (!anio || !mes || !dia) return null
  return [anio, mes - 1, dia]
}

/** "2026-12-14" → "14 dic 2026". Usa UTC para no correr el día en México. */
export function formatearFechaCorta(fecha: string | null | undefined): string {
  if (!fecha) return "—"
  const partes = partesFecha(fecha)
  if (!partes) return fecha
  return `${partes[2]} ${MESES_CORTOS[partes[1]]} ${partes[0]}`
}

export function formatearRangoFechas(desde: string, hasta: string): string {
  if (!desde && !hasta) return "—"
  if (desde === hasta || !hasta) return formatearFechaCorta(desde)
  if (!desde) return formatearFechaCorta(hasta)
  return `${formatearFechaCorta(desde)} — ${formatearFechaCorta(hasta)}`
}

export function diasInclusivos(desde: string, hasta: string): number {
  const a = partesFecha(desde)
  const b = partesFecha(hasta)
  if (!a || !b) return 0
  const inicio = Date.UTC(a[0], a[1], a[2])
  const fin = Date.UTC(b[0], b[1], b[2])
  return Math.max(1, Math.floor((fin - inicio) / 86_400_000) + 1)
}

/** "15 dic 2026 · 15:21" en la zona del centro. */
export function fechaHoraCorta(iso: string | null | undefined, zona: string): string {
  if (!iso) return "—"
  const fecha = new Date(iso)
  if (Number.isNaN(fecha.getTime())) return "—"
  try {
    return formatInTimeZone(fecha, zona, "dd MMM yyyy · HH:mm", { locale: es }).replace(".", "")
  } catch {
    return fecha.toISOString().slice(0, 16).replace("T", " ")
  }
}

/** `datetime-local` en la zona del centro, para un input. */
export function fechaHoraLocal(iso: string | null | undefined, zona: string): string {
  if (!iso) return ""
  const fecha = new Date(iso)
  if (Number.isNaN(fecha.getTime())) return ""
  try {
    return formatInTimeZone(fecha, zona, "yyyy-MM-dd'T'HH:mm")
  } catch {
    return fecha.toISOString().slice(0, 16)
  }
}

/** Fecha calendario local de un timestamptz (para derivar `fecha` del marcaje). */
export function fechaLocalDeIso(iso: string | null | undefined, zona: string): string {
  if (!iso) return ""
  const fecha = new Date(iso)
  if (Number.isNaN(fecha.getTime())) return ""
  try {
    return formatInTimeZone(fecha, zona, "yyyy-MM-dd")
  } catch {
    return fecha.toISOString().slice(0, 10)
  }
}

/** Convierte un `datetime-local` de la zona del centro a UTC ISO. */
export function localAUtc(local: string, zona: string): string | null {
  if (!local) return null
  const fecha = fromZonedTime(local, zona)
  if (Number.isNaN(fecha.getTime())) return null
  return fecha.toISOString()
}

export function etiquetaTipoIncidencia(tipo: TipoIncidencia): string {
  return ETIQUETA_TIPO_INCIDENCIA[tipo] ?? tipo
}

export function etiquetaEstadoIncidencia(estado: EstadoIncidencia): string {
  return ETIQUETA_ESTADO_INCIDENCIA[estado] ?? estado
}

export function etiquetaTipoCorreccion(tipo: TipoCorreccion): string {
  return ETIQUETA_TIPO_CORRECCION[tipo] ?? tipo
}

export function etiquetaEstadoCorreccion(estado: EstadoCorreccion): string {
  return ETIQUETA_ESTADO_CORRECCION[estado] ?? estado
}

/** `hoyEnMexico` se usa en los valores por defecto de los formularios. */
export function hoyCorto(): string {
  return hoyEnMexico()
}
