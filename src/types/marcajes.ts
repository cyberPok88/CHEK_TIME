import { hoyEnMexico, type AreaConCentro, type Huerfana } from "@/types/empleados"
import type { CentroOpcion } from "@/types/usuarios"

/**
 * TIPOS DE MARCAJES (Guía 1.3).
 *
 * ⚠️ El reloj NO informa si una checada fue entrada o salida: lo que guarda es un número,
 *    una hora y un evento. El `tipo` se DERIVA con el patrón de N puntos (M5); por eso el
 *    vocabulario cerrado es el de la base (`marcajes_tipo_check`), no el del equipo.
 *
 * ⚠️ Los estados son CUATRO: `sin_identificar`, `asignada`, `alta_creada`, `ignorada`.
 *    Los eventos sin número se descartan (M31): no hay estado `acceso` ni bitácora.
 *
 * ⚠️ Las horas viajan en UTC (`timestamptz`) y se pintan en la zona del centro
 *    (`America/Mexico_City`). `fechaHora()` usa Intl con la zona explícita: nunca `Date`
 *    sobre una fecha sin hora, que en México devuelve el día anterior.
 */

// ── Vocabulario cerrado (espejo de los CHECK de la base) ──────────────────────

export type TipoMarcaje = "ENTRADA" | "SALIDA_COMER" | "REGRESO_COMER" | "SALIDA"

export type EstadoEvento = "sin_identificar" | "asignada" | "alta_creada" | "ignorada"

/** Ámbito del patrón: la empresa (default) o una sucursal (override). */
export type AmbitoPatron = "empresa" | "sucursal"

export const TIPOS_MARCAJE: readonly { valor: TipoMarcaje; etiqueta: string }[] = [
  { valor: "ENTRADA", etiqueta: "Entrada" },
  { valor: "SALIDA_COMER", etiqueta: "Salida a comer" },
  { valor: "REGRESO_COMER", etiqueta: "Regreso de comer" },
  { valor: "SALIDA", etiqueta: "Salida" },
]

export const ETIQUETA_TIPO: Record<TipoMarcaje, string> = {
  ENTRADA: "Entrada",
  SALIDA_COMER: "Salida a comer",
  REGRESO_COMER: "Regreso de comer",
  SALIDA: "Salida",
}

export const ETIQUETA_ESTADO_EVENTO: Record<EstadoEvento, string> = {
  sin_identificar: "Sin identificar",
  asignada: "Asignada",
  alta_creada: "Alta creada",
  ignorada: "Ignorada",
}

/** Los puntos que admite el CHECK de `patrones_marcaje.puntos`. */
export const PUNTOS_PATRON: readonly number[] = [2, 4, 6, 8, 10, 12]

/** M5: el caso feliz de 4 checadas; editable por empresa o sucursal. */
export const PUNTOS_PATRON_DEFECTO = 4

/** El número que se teclea en la pantalla del equipo, normalizado como lo hace la RPC. */
export function normalizarNumero(numero: string): string {
  return numero.trim().toUpperCase()
}

// ── Las filas de la base ─────────────────────────────────────────────────────

/** Un `marcaje` tal como vive en la base (append-only). */
export type Marcaje = {
  id: string
  id_empresa: string
  id_empleado: string
  ocurrido_en: string
  tipo: TipoMarcaje
  id_canal: string
  marca_dispositivo: string | null
  recibido_en: string
  huella: string
  huella_previo: string | null
}

/** Un `evento_reloj`: la evidencia original de la checada. */
export type EventoReloj = {
  id: string
  id_canal: string
  empleado_dispositivo: string
  nombre_dispositivo: string | null
  ocurrido_en: string
  tipo: string | null
  recibido_en: string
  crudo: unknown
  estado: EstadoEvento
  id_empleado: string | null
  id_marcaje: string | null
  decidido_en: string | null
  decidido_por: string | null
  motivo: string | null
  clave: string
}

/** La fila del historial: el marcaje + el empleado, la sucursal y el canal resueltos. */
export type MarcajeFila = {
  id: string
  id_empleado: string
  numero_empleado: string
  empleado: string
  id_centro: string
  centro_nombre: string
  id_canal: string
  canal_nombre: string
  ocurrido_en: string
  tipo: TipoMarcaje
  /** Derivado de `empleados.estado = 'baja'` (M15): no hay columna `excede_vigencia`. */
  excede_vigencia: boolean
}

/** La evidencia que se pinta en el detalle del marcaje. */
export type EvidenciaMarcaje = {
  id: string
  clave: string
  estado: EstadoEvento
  empleado_dispositivo: string
  nombre_dispositivo: string | null
  ocurrido_en: string
  recibido_en: string
  tipo: string | null
  crudo: unknown
  decidido_en: string | null
  decidido_por: string | null
  motivo: string | null
}

/** El marcaje + su evidencia, para el panel lateral. */
export type DetalleMarcaje = MarcajeFila & {
  marca_dispositivo: string | null
  recibido_en: string
  huella: string
  huella_previo: string | null
  evidencia: EvidenciaMarcaje | null
}

// ── La bandeja ───────────────────────────────────────────────────────────────

/** Una checada del número, para el panel lateral de la bandeja. */
export type ChecadaNumero = {
  id: string
  ocurrido_en: string
  nombre_dispositivo: string | null
  estado: EstadoEvento
  id_marcaje: string | null
  motivo: string | null
}

/** La fila de la bandeja: la huérfana + su total + las checadas + el empleado que le toca. */
export type HuerfanaBandeja = Huerfana & {
  /** Todas las checadas del número (sin las ignoradas). `checadas` de `v_huerfanas` es "sin ligar". */
  total: number
  eventos: ChecadaNumero[]
  /** El empleado del padrón cuyo número coincide, si ya existe (grupo «Ya identificadas»). */
  empleado_existente: { id: string; nombre_completo: string; numero_empleado: string } | null
}

// ── El canal y el patrón ─────────────────────────────────────────────────────

export type EstadoCanal = {
  id: string
  nombre: string
  ultima_sincronizacion: string | null
  ultimo_latido_en: string | null
  /** Calculado en el servidor: último latido dentro del umbral de 2 minutos. */
  en_linea: boolean
}

export type PatronMarcaje = {
  ambito: AmbitoPatron
  id_centro: string | null
  puntos: number
}

export type PatronVigente = {
  /** Valor de la empresa (o 4 si no hay fila). */
  empresa: number
  /** Overrides por sucursal (id_centro → puntos). */
  overrides: { id_centro: string; puntos: number }[]
}

// ── Filtros y lectura ────────────────────────────────────────────────────────

export type FiltrosMarcaje = {
  busqueda: string
  /** `YYYY-MM-DD` en la zona del centro. Vacío = sin límite. */
  desde: string
  hasta: string
  tipos: TipoMarcaje[]
  id_centro: string
  id_canal: string
  solo_baja: boolean
}

export const FILTROS_MARCAJE_VACIOS: FiltrosMarcaje = {
  busqueda: "",
  desde: "",
  hasta: "",
  tipos: [],
  id_centro: "",
  id_canal: "",
  solo_baja: false,
}

export const POR_PAGINA_MARCAJES = 25

/** La cuenta atrás de días sobre una fecha calendario, sin `Date` local. */
function restarDias(iso: string, dias: number): string {
  const [anio, mes, dia] = iso.split("-").map(Number)
  if (!anio || !mes || !dia) return iso
  return new Date(Date.UTC(anio, mes - 1, dia) - dias * 86_400_000).toISOString().slice(0, 10)
}

/** D3: el historial abre con los últimos 7 días (hoy y los 6 anteriores). */
export function filtrosMarcajeIniciales(): FiltrosMarcaje {
  const hasta = hoyEnMexico()
  return { ...FILTROS_MARCAJE_VACIOS, desde: restarDias(hasta, 6), hasta }
}

export type PermisosMarcajes = {
  ver: boolean
  /** `editar` en /dashboard/marcajes: operar la bandeja, el patrón y la conciliación. */
  editar: boolean
  /** `crear` en /dashboard/empleados: el alta desde la bandeja reusa la 1.1. */
  crear_empleado: boolean
}

/** Todo lo que la pantalla necesita, en una sola lectura compuesta. */
export type DatosPantallaMarcajes = {
  marcajes: MarcajeFila[]
  total_marcajes: number
  huerfanas: HuerfanaBandeja[]
  canal: EstadoCanal | null
  /** Todos los canales de la empresa, para el filtro del historial. */
  canales: { id: string; nombre: string }[]
  patron: PatronVigente
  centros: CentroOpcion[]
  areas: AreaConCentro[]
  permisos: PermisosMarcajes
  /** El número que la app propone para un alta (se puede teclear otro). */
  propuesta_numero: string
}

export type ResultadoMarcajes<T> = { ok: true; data: T } | { ok: false; error: string }

/** Lo que devuelven las escrituras: siempre un aviso legible o el error traducido. */
export type ResultadoEscritura = { ok: true; aviso: string } | { ok: false; error: string }

// ── Conciliación de padrón ───────────────────────────────────────────────────

export type UsuarioPadron = {
  empleado: string
  nombre: string | null
  valido?: boolean
  desde?: string | null
  hasta?: string | null
  huellas?: number
  tarjetas?: number
  tipo?: string | null
}

export type ConciliacionPadron = {
  total_archivo: number
  total_usuarios: number
  /** `total === usuarios.length`: si no, el archivo vino incompleto (la herramienta no pagina). */
  completo: boolean
  en_equipo: number
  en_app: number
  faltan: { empleado: string; nombre: string | null }[]
  sobran: { id: string; numero_empleado: string; nombre_completo: string }[]
  nombres_distintos: { empleado: string; nombre_reloj: string | null; nombre_app: string }[]
}

// ── Presentación (una sola fuente) ───────────────────────────────────────────

const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]

/** "2026-12-14T17:22:41Z" -> "14 dic 2026 · 11:22:41" en America/Mexico_City. */
export function fechaHora(iso: string | null | undefined): string {
  if (!iso) return "—"
  const fecha = new Date(iso)
  if (Number.isNaN(fecha.getTime())) return "—"

  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Mexico_City",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(fecha)

  const valor = (tipo: string) => partes.find((parte) => parte.type === tipo)?.value ?? ""
  const anio = valor("year")
  const mes = valor("month")
  const dia = valor("day")
  const indice = Number(mes) - 1
  if (!anio || !dia || Number.isNaN(indice) || !MESES_CORTOS[indice]) return "—"

  return `${Number(dia)} ${MESES_CORTOS[indice]} ${anio} · ${valor("hour")}:${valor("minute")}:${valor("second")}`
}
