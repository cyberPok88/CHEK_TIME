import type { AreaOpcion, CentroOpcion, RolOpcion } from "@/types/usuarios"

/**
 * TIPOS DEL PADRÓN (Guía 1.1).
 *
 * ⚠️ El estado del empleado NO es un booleano: son TRES estados con una
 *    transición irreversible (`baja`), más un eje ortogonal (`es_archivado`).
 *    Mezclarlos deja a una persona marcando con su número y sin aparecer en la
 *    pantalla. Por eso `EstadoEmpleado` los suma en un solo vocabulario visible
 *    y `estadoDe()` es la única función que decide cuál se pinta.
 *
 * ⚠️ Las fechas viajan como ISO corto (`YYYY-MM-DD`) y se formatean SIN pasar por
 *    `Date`: `new Date("2026-01-15")` es medianoche UTC y en America/Mexico_City
 *    se pinta el día anterior. Ese error de un día en una fecha de ingreso es una
 *    diferencia de antigüedad en una liquidación.
 */

// ── Vocabulario cerrado (espejo de los CHECK de la base) ──────────────────────

/** Los tres estados de la relación laboral + el archivado, ya resueltos. */
export type EstadoEmpleado = "activo" | "suspendido" | "baja" | "archivado"

/** El estado tal como vive en la columna (sin el eje de archivado). */
export type EstadoLaboral = "activo" | "suspendido" | "baja"

export type TipoJornada = "diurna" | "nocturna" | "mixta"

export type Periodicidad = "hora" | "dia" | "semana" | "quincena" | "mes"

export type TipoVigencia = "contrato" | "salario"

// ── Las hijas ────────────────────────────────────────────────────────────────

export type ContratoEmpleado = {
  id: string
  jornada_declarada_min: number
  dias_laborables: number[]
  tipo_jornada: TipoJornada
  vigente_desde: string
  vigente_hasta: string | null
  es_archivado: boolean
}

export type SalarioEmpleado = {
  id: string
  importe_centavos: number
  periodicidad: Periodicidad
  moneda: string
  confidencial: boolean
  vigente_desde: string
  vigente_hasta: string | null
  es_archivado: boolean
}

/** La cuenta del sistema ligada a la persona, si existe. */
export type CuentaEmpleado = {
  id_usuario: string
  email: string
  rol_nombre: string
  es_activo: boolean
  es_archivado: boolean
}

/** Una cuenta de la empresa SIN persona ligada: candidata a vincularse. */
export type CuentaLibre = {
  id_usuario: string
  email: string
  rol_nombre: string
}

/**
 * Una checada de un número que NO está en el padrón — la fila de `v_huerfanas`.
 *
 * ⚠️ Es **evidencia que existe antes que su dueño**: el evento se guarda con
 *    `id_empleado` NULL y se agrupa por número. Darla de alta y ligarla es la 1.3.
 */
export type Huerfana = {
  empleado_dispositivo: string
  /** El nombre que se tecleó EN EL RELOJ. Puede venir vacío o en minúsculas. */
  nombre_dispositivo: string | null
  checadas: number
  primera: string
  ultima: string
  ultimo_evento_id: string
}

// ── Las filas ────────────────────────────────────────────────────────────────

/** Lo que pinta la lista. */
export type EmpleadoLista = {
  id: string
  numero_empleado: string
  nombre: string
  apellido_paterno: string
  apellido_materno: string | null
  /** Derivado: «María Fernanda Ruiz Salas». */
  nombre_completo: string
  id_centro: string
  centro_nombre: string
  id_area: string | null
  area_nombre: string | null
  fecha_ingreso: string
  estado: EstadoEmpleado
  es_archivado: boolean
  /** La CURP se pinta en la lista: «sin CURP» es una tarea pendiente de RH. */
  curp: string | null
  /** El contrato que cubre HOY, o null. Es la columna que delata el hueco. */
  contrato_vigente: ContratoEmpleado | null
  /** Derivada del contrato vigente: null = no hay jornada declarada. */
  jornada_vigente_min: number | null
  tiene_cuenta: boolean
}

/** Lo que pinta la ficha: la lista + el resto del expediente. */
export type EmpleadoFicha = EmpleadoLista & {
  rfc: string | null
  nss: string | null
  fecha_baja: string | null
  created_at: string
}

/** Un área con su centro: el select del alta filtra por centro. */
export type AreaConCentro = AreaOpcion & { id_centro: string }

/** La jornada máxima legal de un año, para mostrarla junto al campo. */
export type ReglaJornadaVigente = {
  vigente_desde: string
  vigente_hasta: string | null
  jornada_max_diurna_min: number
  jornada_max_nocturna_min: number
  jornada_max_diaria_min: number
}

// ── La lectura compuesta ─────────────────────────────────────────────────────

export type PermisosEmpleados = {
  ver: boolean
  crear: boolean
  editar: boolean
  /**
   * ⚠️ NO es «editar el padrón»: es `editar` en `/dashboard/seguridad`, que es lo que
   *    exige `fn_proteger_columnas_usuario` para tocar `usuarios.id_empleado`. Sólo lo
   *    tienen administrador y superadmin; RH ve el botón apagado con su motivo.
   */
  ligarCuenta: boolean
}

/** Todo lo que la pantalla necesita, en una sola lectura. */
export type DatosPantallaEmpleados = {
  empleados: EmpleadoFicha[]
  centros: CentroOpcion[]
  areas: AreaConCentro[]
  reglas: ReglaJornadaVigente[]
  /** Histórico completo por empleado: la ficha lo pinta sin otra llamada. */
  contratos: Record<string, ContratoEmpleado[]>
  salarios: Record<string, SalarioEmpleado[]>
  cuentas: Record<string, CuentaEmpleado>
  /** Para el alta de cuenta (E1): los roles de la empresa, ya filtrados por la RLS. */
  roles: RolOpcion[]
  /** Cuentas de la empresa sin persona ligada: candidatas a «ligar». */
  cuentas_libres: CuentaLibre[]
  /**
   * Checadas de números que **no están en el padrón** — la superficie 7 del módulo.
   *
   * ⚠️ **Es canon** (decisión del dueño, 14 Dic): detectar a quien falta y proponer su alta es
   *    trabajo del padrón. El evento ya está en `evento_reloj`; lo que queda para la 1.3 es la
   *    **vinculación retroactiva** de lo ya marcado y la materialización de los `marcajes`.
   */
  huerfanas: Huerfana[]
  permisos: PermisosEmpleados
  /** Lo que la app propone al dar de alta. Se puede teclear otro. */
  propuesta_numero: string
  /** Para la píldora de la pestaña Salario: ¿el rol puede ver importes? */
  ve_importes: boolean
}

/** Los filtros de la lista. */
export type FiltrosEmpleado = {
  busqueda: string
  centro: string
  area: string
  estado: string
}

export const FILTROS_EMPLEADO_VACIOS: FiltrosEmpleado = {
  busqueda: "",
  centro: "",
  area: "",
  estado: "",
}

/**
 * El resultado de una LECTURA. `ResultadoAccion` (0.5) no transporta datos.
 * Se declara aquí y no se importa de otro dominio: un tipo compartido entre
 * módulos acopla dos CRUDs por un detalle de forma.
 */
export type ResultadoEmpleados<T> =
  | { ok: true; data: T }
  | { ok: false; error: string }

// ── Etiquetas y opciones ─────────────────────────────────────────────────────

export const ETIQUETA_ESTADO: Record<EstadoEmpleado, string> = {
  activo: "Activo",
  suspendido: "Suspendido",
  baja: "Baja",
  archivado: "Archivado",
}

export const ETIQUETA_TIPO_JORNADA: Record<TipoJornada, string> = {
  diurna: "Diurna",
  nocturna: "Nocturna",
  mixta: "Mixta",
}

export const ETIQUETA_PERIODICIDAD: Record<Periodicidad, string> = {
  hora: "Por hora",
  dia: "Por día",
  semana: "Semanal",
  quincena: "Quincenal",
  mes: "Mensual",
}

export const TIPOS_JORNADA: readonly { valor: TipoJornada; etiqueta: string }[] = [
  { valor: "diurna", etiqueta: "Diurna" },
  { valor: "nocturna", etiqueta: "Nocturna" },
  { valor: "mixta", etiqueta: "Mixta" },
]

export const PERIODICIDADES: readonly { valor: Periodicidad; etiqueta: string }[] = [
  { valor: "hora", etiqueta: "Por hora" },
  { valor: "dia", etiqueta: "Por día" },
  { valor: "semana", etiqueta: "Semanal" },
  { valor: "quincena", etiqueta: "Quincenal" },
  { valor: "mes", etiqueta: "Mensual" },
]

/**
 * Los días del contrato: `0` domingo … `6` sábado, como el `smallint[]` de la base.
 * ⚠️ NO confundir con `DIAS_SEMANA` de los catálogos, que numera 1..7: son dos
 *    convenciones distintas y mezclarlas corre los días un lugar.
 */
export const DIAS_LABORABLES: readonly { valor: number; etiqueta: string; corta: string }[] = [
  { valor: 1, etiqueta: "Lunes", corta: "Lun" },
  { valor: 2, etiqueta: "Martes", corta: "Mar" },
  { valor: 3, etiqueta: "Miércoles", corta: "Mié" },
  { valor: 4, etiqueta: "Jueves", corta: "Jue" },
  { valor: 5, etiqueta: "Viernes", corta: "Vie" },
  { valor: 6, etiqueta: "Sábado", corta: "Sáb" },
  { valor: 0, etiqueta: "Domingo", corta: "Dom" },
]

// ── Derivaciones (una sola fuente) ───────────────────────────────────────────

export function nombreCompleto(empleado: {
  nombre: string
  apellido_paterno: string
  apellido_materno: string | null
}): string {
  return [empleado.nombre, empleado.apellido_paterno, empleado.apellido_materno]
    .filter((parte): parte is string => Boolean(parte && parte.trim()))
    .join(" ")
}

/** Archivado gana a cualquier estado laboral: es el que saca de las listas. */
export function estadoDe(empleado: { estado: EstadoLaboral; es_archivado: boolean }): EstadoEmpleado {
  return empleado.es_archivado ? "archivado" : empleado.estado
}

/** 2640 -> "44 h" · 2670 -> "44 h 30 m". */
export function etiquetaJornada(minutos: number): string {
  const horas = Math.floor(minutos / 60)
  const resto = minutos % 60
  if (resto === 0) return `${horas} h`
  return `${horas} h ${resto} m`
}

/** "2026-01-15" -> "15 ene 2026". Sin `Date`: no hay zona que corra el día. */
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]

export function fechaCorta(iso: string | null): string {
  if (!iso) return "—"
  const [anio, mes, dia] = iso.slice(0, 10).split("-")
  const indice = Number(mes) - 1
  if (!anio || !dia || Number.isNaN(indice) || !MESES[indice]) return "—"
  return `${Number(dia)} ${MESES[indice]} ${anio}`
}

/** Los días laborables de un contrato, en texto: "L-V" o "Lun, Mié, Vie". */
export function etiquetaDias(dias: number[]): string {
  const unicos = [...new Set(dias)].sort((a, b) => a - b)
  const cortas = unicos.map((dia) => DIAS_LABORABLES.find((d) => d.valor === dia)?.corta ?? "?")
  const consecutivos = unicos.every((dia, indice) => indice === 0 || dia === unicos[indice - 1] + 1)

  if (consecutivos && unicos.length >= 3) return `${cortas[0]}-${cortas[cortas.length - 1]}`
  return cortas.join(", ")
}

/** ¿Este contrato cubre la fecha indicada? */
export function cubre(contrato: { vigente_desde: string; vigente_hasta: string | null }, fecha: string): boolean {
  return contrato.vigente_desde <= fecha && (contrato.vigente_hasta === null || contrato.vigente_hasta >= fecha)
}

/** La fecha de hoy en la zona del producto, como ISO corto. */
export function hoyEnMexico(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Mexico_City",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())
}

/** El contrato que cubre hoy, si hay más de uno en la lista. */
export function contratoDeHoy(
  contratos: ContratoEmpleado[],
  fecha: string = hoyEnMexico(),
): ContratoEmpleado | null {
  const vigentes = contratos.filter(
    (contrato) => !contrato.es_archivado && cubre(contrato, fecha),
  )
  if (vigentes.length === 0) return null
  return vigentes.reduce((ultimo, actual) =>
    actual.vigente_desde > ultimo.vigente_desde ? actual : ultimo,
  )
}
