import { hoyEnMexico, type AreaConCentro } from "@/types/empleados"
import type { CentroOpcion } from "@/types/usuarios"

/**
 * TIPOS DE TURNOS Y PROGRAMACIÓN (Guía 1.2).
 *
 * ⚠️ Un patrón es un ciclo anclado; los segmentos son offsets en minutos dentro de ese
 *    ciclo (no horas del día). El editor los pinta como HH:MM en el día, pero la base
 *    guarda `inicio_minuto`.
 *
 * ⚠️ La programación es por empleado y día (sin patrón base). El `id_supervisor` lo fija
 *    la Server Action con la sesión; no es un campo de captura.
 *
 * ⚠️ Las fechas viajan como ISO corto (`YYYY-MM-DD`), sin `Date` local: el día de la
 *    semana se calcula en UTC para que el centro no corra la fecha.
 */

// ── Vocabulario cerrado (espejo de los CHECK de la base) ──────────────────────

export type CicloPatron = 1440 | 10080 | 2880

export const CICLOS_PATRON: readonly { valor: 1440 | 10080; etiqueta: string }[] = [
  { valor: 1440, etiqueta: "Diario" },
  { valor: 10080, etiqueta: "Semanal" },
]

export const CICLO_ETIQUETA: Record<CicloPatron, string> = {
  1440: "Diario",
  10080: "Semanal",
  2880: "Cada 48 h (V2)",
}

export function etiquetaCiclo(valor: number): string {
  return CICLO_ETIQUETA[valor as CicloPatron] ?? `${valor} min`
}

export type TipoSegmento = "JORNADA" | "DESCANSO_NO_PAGADO" | "DESCANSO_ENTRE_JORNADAS"

export const TIPOS_SEGMENTO: readonly { valor: TipoSegmento; etiqueta: string }[] = [
  { valor: "JORNADA", etiqueta: "Jornada" },
  { valor: "DESCANSO_NO_PAGADO", etiqueta: "Comida (no pagada)" },
  { valor: "DESCANSO_ENTRE_JORNADAS", etiqueta: "Descanso entre jornadas" },
]

export const ETIQUETA_SEGMENTO: Record<TipoSegmento, string> = {
  JORNADA: "Jornada",
  DESCANSO_NO_PAGADO: "Comida (no pagada)",
  DESCANSO_ENTRE_JORNADAS: "Descanso entre jornadas",
}

// ── Patrones y segmentos ─────────────────────────────────────────────────────

export type PatronTurno = {
  id: string
  id_empresa: string
  clave: string
  nombre: string
  ciclo_minutos: number
  ancla: string
  es_activo: boolean
  es_archivado: boolean
  archivado_en: string | null
  created_at: string
  updated_at: string
}

export type SegmentoPatron = {
  id: string
  id_empresa: string
  id_patron: string
  orden: number
  tipo: TipoSegmento
  inicio_minuto: number
  duracion_minutos: number
}

export type PatronTurnoLista = {
  id: string
  clave: string
  nombre: string
  ciclo_minutos: number
  ancla: string
  es_activo: boolean
  es_archivado: boolean
  segmentos_count: number
}

export type PatronTurnoDetalle = {
  patron: PatronTurno
  segmentos: SegmentoPatron[]
}

export type PatronTurnoOpcion = {
  id: string
  clave: string
  nombre: string
  ciclo_minutos: number
}

export type EstadoFiltroPatron = "activos" | "todos" | "archivados"
export type FiltroCicloPatron = "todos" | "diario" | "semanal"

export type FiltrosPatrones = {
  texto: string
  estado: EstadoFiltroPatron
  ciclo: FiltroCicloPatron
}

export function filtrosPatronesIniciales(): FiltrosPatrones {
  return { texto: "", estado: "activos", ciclo: "todos" }
}

export const POR_PAGINA_PATRONES = 20

// ── Semana y programación ────────────────────────────────────────────────────

export type Semana = {
  /** Lunes (o el día de inicio configurado), ISO corto. */
  inicio: string
  /** Último día de la semana, ISO corto. */
  fin: string
}

export type DiaSemana = {
  fecha: string
  abreviatura: string
  numero: number
  etiqueta: string
  es_festivo: boolean
  festivo_nombre: string | null
  es_oficial: boolean | null
}

export type FestivoC5 = {
  id: string
  id_centro: string | null
  fecha: string
  nombre: string
  es_oficial: boolean
}

export type EmpleadoProgramable = {
  id: string
  numero_empleado: string
  nombre_completo: string
  id_centro: string
  centro_nombre: string
  id_area: string | null
  area_nombre: string | null
}

export type AsignacionProgramacion = {
  id: string
  id_empleado: string
  fecha: string
  id_patron: string
  nota: string | null
  id_supervisor: string | null
}

export type ProgramacionSemana = {
  semana: Semana
  dias: DiaSemana[]
  empleados: EmpleadoProgramable[]
  programacion: AsignacionProgramacion[]
  festivos: FestivoC5[]
}

export type FiltrosProgramacion = {
  inicio: string
  fin: string
  idCentro: string
  idArea: string
  idEmpleado: string
  idPatron: string
}

const ABREVIATURAS_DIA = ["DOM", "LUN", "MAR", "MIÉ", "JUE", "VIE", "SÁB"] as const

function isoCorto(fecha: Date): string {
  return fecha.toISOString().slice(0, 10)
}

/**
 * La semana que contiene la fecha, según `parametros_empresa.dia_inicio_semana`
 * (0 = domingo, 1 = lunes). Los cálculos se hacen en UTC: una fecha sin hora en
 * Mexico/México retrocedería un día.
 */
export function rangoSemana(fecha: string = hoyEnMexico(), diaInicio: number = 1): Semana {
  const [anio, mes, dia] = fecha.split("-").map(Number)
  if (!anio || !mes || !dia) return { inicio: fecha, fin: fecha }
  const inicioDia = Number.isInteger(diaInicio) && diaInicio >= 0 && diaInicio <= 6 ? diaInicio : 1
  const base = new Date(Date.UTC(anio, mes - 1, dia))
  const desplazamiento = (base.getUTCDay() - inicioDia + 7) % 7
  const inicio = new Date(base.getTime() - desplazamiento * 86_400_000)
  const fin = new Date(inicio.getTime() + 6 * 86_400_000)
  return { inicio: isoCorto(inicio), fin: isoCorto(fin) }
}

export function moverSemana(semana: Semana, delta: number): Semana {
  const [anio, mes, dia] = semana.inicio.split("-").map(Number)
  if (!anio || !mes || !dia) return semana
  const inicio = new Date(Date.UTC(anio, mes - 1, dia) + delta * 7 * 86_400_000)
  const fin = new Date(inicio.getTime() + 6 * 86_400_000)
  return { inicio: isoCorto(inicio), fin: isoCorto(fin) }
}

export function diasDeSemana(semana: Semana, festivos: FestivoC5[] = []): DiaSemana[] {
  const [anio, mes, dia] = semana.inicio.split("-").map(Number)
  if (!anio || !mes || !dia) return []
  const inicio = Date.UTC(anio, mes - 1, dia)
  const dias: DiaSemana[] = []
  for (let indice = 0; indice < 7; indice += 1) {
    const fecha = isoCorto(new Date(inicio + indice * 86_400_000))
    const diaSemana = new Date(`${fecha}T12:00:00Z`).getUTCDay()
    const abreviatura = ABREVIATURAS_DIA[diaSemana] ?? ""
    const numero = Number(fecha.slice(8, 10))
    const festivoEmpresa = festivos.find((festivo) => festivo.fecha === fecha && festivo.id_centro === null) ?? null
    dias.push({
      fecha,
      abreviatura,
      numero,
      etiqueta: `${abreviatura} ${numero}`,
      es_festivo: Boolean(festivoEmpresa),
      festivo_nombre: festivoEmpresa?.nombre ?? null,
      es_oficial: festivoEmpresa?.es_oficial ?? null,
    })
  }
  return dias
}

export function filtrosProgramacionIniciales(diaInicio: number = 1): FiltrosProgramacion {
  const semana = rangoSemana(hoyEnMexico(), diaInicio)
  return {
    inicio: semana.inicio,
    fin: semana.fin,
    idCentro: "",
    idArea: "",
    idEmpleado: "",
    idPatron: "",
  }
}

// ── Lecturas y permisos ──────────────────────────────────────────────────────

export type PermisosTurnos = {
  ver: boolean
  crear: boolean
  editar: boolean
  borrar: boolean
}

export type DatosPantallaTurnos = {
  patrones: PatronTurnoLista[]
  permisos: PermisosTurnos
}

export type PermisosProgramacion = {
  ver: boolean
  crear: boolean
  editar: boolean
  borrar: boolean
}

export type DatosPantallaProgramacion = ProgramacionSemana & {
  centros: CentroOpcion[]
  areas: AreaConCentro[]
  patrones: PatronTurnoOpcion[]
  permisos: PermisosProgramacion
}

/** El contrato de lectura que la 1.2 expone para 1.3 (M-D4), 1.4, 1.5 y 1.6. */
export type TiempoEsperadoDia = {
  programacion: AsignacionProgramacion | null
  patron: PatronTurnoDetalle | null
  festivo: FestivoC5 | null
}

export type ResultadoTurnos<T> = { ok: true; data: T } | { ok: false; error: string }
export type ResultadoEscritura = { ok: true; aviso: string } | { ok: false; error: string }
