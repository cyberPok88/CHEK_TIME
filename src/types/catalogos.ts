/**
 * TIPOS DEL HUB DE CATÁLOGOS (Guía 1.0).
 *
 * ⭐ La idea del módulo cabe en este archivo: los siete catálogos NO son siete
 *    pantallas, son DATOS. `ConfigCatalogo` describe qué columnas se pintan, qué
 *    campos se capturan y qué se puede hacer; la tabla, el formulario y las
 *    acciones leen esa config y no saben de qué catálogo se trata.
 *
 * ⚠️ Los tipos de fila se declaran con `type` y no con `interface` a propósito:
 *    sólo un type alias es asignable a `RegistroCatalogo`, que es lo que reciben
 *    la tabla y el formulario genéricos.
 */

// ── El registro ────────────────────────────────────────────────────────────────

export type ClaveCatalogo =
  | "empresa"
  | "parametros"
  | "centros"
  | "areas"
  | "festivos"
  | "motivos"
  | "reglas"

export type GrupoCatalogo = "empresa" | "estructura" | "tiempo"

/** Cómo se opera el catálogo: tabla, formulario único o sólo lectura. */
export type ModoCatalogo = "tabla" | "formulario" | "lectura"

export type TipoCampo = "texto" | "numero" | "fecha" | "select" | "switch" | "casillas"

export type OpcionCampo = { valor: string; etiqueta: string }

export type CampoConfig = {
  nombre: string
  etiqueta: string
  tipo: TipoCampo
  requerido?: boolean
  /** Texto de ayuda debajo del campo. */
  ayuda?: string
  opciones?: readonly OpcionCampo[]
  /** No se puede cambiar después de crear (clave, RFC, centro del área). */
  soloAlta?: boolean
  min?: number
  max?: number
}

export type TipoColumna = "texto" | "fecha" | "siNo" | "pildora" | "lista" | "numero"

export type ColumnaConfig = {
  campo: string
  etiqueta: string
  tipo?: TipoColumna
  ancho?: string
  alineacion?: "izq" | "der"
}

export type ConfigCatalogo = {
  clave: ClaveCatalogo
  nombre: string
  grupo: GrupoCatalogo
  modo: ModoCatalogo
  /** La tabla de la base sobre la que escribe la acción. */
  tabla: "empresas" | "parametros_empresa" | "centros_trabajo" | "areas" | "dias_festivos" | "motivos_incidencia" | "reglas_jornada"
  descripcion: string
  /** La norma o el porqué, junto al título. */
  cita?: string
  aviso?: string
  /** Conteo que se pinta al lado del nombre en el menú. */
  cuenta: "empresa" | "parametros" | "centros" | "areas" | "festivos" | "motivos" | "reglas"
  columnas: readonly ColumnaConfig[]
  campos: readonly CampoConfig[]
  permiteCrear: boolean
  permiteEditar: boolean
  permiteArchivar: boolean
  permiteBorrar: boolean
  /** Un solo registro: el panel pinta el formulario directo, sin tabla ni modal. */
  filaUnica?: boolean
  /** La acción de la barra del Shell (contrato de la 0.10). */
  accionPrincipal?: { etiqueta: string; variant?: "default" | "outline" }
}

/** La forma que consumen la tabla y el formulario: ninguna clave fija. */
export type RegistroCatalogo = Record<string, unknown>

// ── Las filas, tal como las devuelve la lectura ────────────────────────────────
// Los campos derivados (`centro_nombre`) se calculan en la acción: la tabla
// genérica no puede hacer joins.

export type Empresa = {
  id: string
  razon_social: string
  nombre_comercial: string | null
  rfc: string
  zona_horaria_default: string
  es_archivada: boolean
}

export type Parametros = {
  id: string
  periodo_nomina: string
  dia_inicio_semana: number
  tolerancia_entrada_min: number
  tolerancia_salida_min: number
  minutos_comida: number
  conservacion_anios: number
  requiere_doble_firma_horas_extra: boolean
}

export type Centro = {
  id: string
  clave: string
  nombre: string
  zona_horaria: string
  /** Derivado en la lectura: la tabla genérica no sabe nada de zonas IANA. */
  zona_etiqueta: string
  direccion: string | null
  es_activo: boolean
  es_archivado: boolean
  /** Derivado: "Activo" | "Archivado", para la píldora. */
  estado: string
}

export type Area = {
  id: string
  id_centro: string
  centro_nombre: string
  nombre: string
  es_archivado: boolean
  estado: string
}

export type Festivo = {
  id: string
  fecha: string
  nombre: string
  es_oficial: boolean
  id_centro: string | null
  centro_nombre: string
}

export type MotivoIncidencia = {
  id: string
  clave: string
  nombre: string
  aplica_a: string[]
  requiere_documento: boolean
  afecta_horas_extra: boolean
  es_sistema: boolean
  es_archivado: boolean
  estado: string
}

export type ReglaJornada = {
  id: string
  vigente_desde: string
  vigente_hasta: string | null
  jornada_max_diurna_min: number
  jornada_max_nocturna_min: number
  jornada_max_diaria_min: number
  extra_max_semana_min: number
  dias_descanso: number
  fundamento: string
}

/** Todo lo que la página lee de una vez. */
export type DatosCatalogos = {
  empresa: Empresa | null
  parametros: Parametros | null
  centros: Centro[]
  areas: Area[]
  festivos: Festivo[]
  motivos: MotivoIncidencia[]
  reglas: ReglaJornada[]
}

/** Lo que el menú pinta al lado de cada catálogo. */
export type Conteos = Record<ClaveCatalogo, number>

// ── Etiquetas fijas del dominio ───────────────────────────────────────────────

export const GRUPOS: readonly { clave: GrupoCatalogo; etiqueta: string }[] = [
  { clave: "empresa", etiqueta: "La empresa" },
  { clave: "estructura", etiqueta: "Su estructura" },
  { clave: "tiempo", etiqueta: "El tiempo y sus reglas" },
]

/** Los cuatro usos de un motivo. Son las claves del CHECK de la tabla. */
export const APLICA_A: readonly OpcionCampo[] = [
  { valor: "retardo", etiqueta: "Retardo" },
  { valor: "falta", etiqueta: "Falta" },
  { valor: "salida_anticipada", etiqueta: "Salida anticipada" },
  { valor: "horas_extra", etiqueta: "Horas extra" },
]

export const PERIODOS_NOMINA: readonly OpcionCampo[] = [
  { valor: "semanal", etiqueta: "Semanal" },
  { valor: "catorcenal", etiqueta: "Catorcenal" },
  { valor: "quincenal", etiqueta: "Quincenal" },
  { valor: "mensual", etiqueta: "Mensual" },
]

export const DIAS_SEMANA: readonly OpcionCampo[] = [
  { valor: "1", etiqueta: "Lunes" },
  { valor: "2", etiqueta: "Martes" },
  { valor: "3", etiqueta: "Miércoles" },
  { valor: "4", etiqueta: "Jueves" },
  { valor: "5", etiqueta: "Viernes" },
  { valor: "6", etiqueta: "Sábado" },
  { valor: "7", etiqueta: "Domingo" },
]

/** El nombre legible de una clave de `APLICA_A`. */
export function etiquetaAplicaA(valor: string): string {
  return APLICA_A.find((opcion) => opcion.valor === valor)?.etiqueta ?? valor
}
