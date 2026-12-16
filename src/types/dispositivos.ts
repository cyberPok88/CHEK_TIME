import type { TonoPildora } from "@/components/data-table/celdas/pildora"
import type { CentroOpcion } from "@/types/usuarios"

/**
 * TIPOS DE DISPOSITIVOS (Guía 1.7).
 *
 * ⚠️ No existe una columna `estado`: se deriva de es_archivado, es_activo y
 *    ultimo_latido_en. El umbral de 2 min es el mismo de la 1.3.
 *
 * ⚠️ `token_hash` no entra en la lista: la app no lee tokens. La URL con token
 *    solo viaja en la respuesta de crear/rotar (una vez).
 */

export const TIPO_HIKVISION_ISAPI = "HIKVISION_ISAPI" as const

export type EstadoDispositivo = "en_linea" | "sin_latido" | "inactivo" | "archivado"

export const ETIQUETA_ESTADO_DISPOSITIVO: Record<EstadoDispositivo, string> = {
  en_linea: "En línea",
  sin_latido: "Sin latido",
  inactivo: "Inactivo",
  archivado: "Archivado",
}

export const TONO_ESTADO_DISPOSITIVO: Record<EstadoDispositivo, TonoPildora> = {
  en_linea: "exito",
  sin_latido: "aviso",
  inactivo: "neutro",
  archivado: "peligro",
}

export type EstadoFiltroDispositivo =
  | "vigentes"
  | "en_linea"
  | "sin_latido"
  | "inactivo"
  | "archivado"
  | "todos"

export const ESTADOS_FILTRO_DISPOSITIVOS: readonly { valor: EstadoFiltroDispositivo; etiqueta: string }[] = [
  { valor: "vigentes", etiqueta: "Vigentes (no archivados)" },
  { valor: "en_linea", etiqueta: "En línea" },
  { valor: "sin_latido", etiqueta: "Sin latido" },
  { valor: "inactivo", etiqueta: "Inactivos" },
  { valor: "archivado", etiqueta: "Archivados" },
  { valor: "todos", etiqueta: "Todos" },
]

/** La fila de la lista: datos del canal + centro resuelto + estado de servidor. */
export type DispositivoLista = {
  id: string
  nombre: string
  id_centro: string
  centro_nombre: string
  identificador: string
  es_activo: boolean
  es_archivado: boolean
  archivado_en: string | null
  ultimo_latido_en: string | null
  ultima_sincronizacion: string | null
  created_at: string
  estado: EstadoDispositivo
  /** Existe en evento_reloj o marcajes: bloquea el Centro en edición. */
  tiene_historial: boolean
}

export type PermisosDispositivos = {
  ver: boolean
  crear: boolean
  editar: boolean
}

export type DatosPantallaDispositivos = {
  dispositivos: DispositivoLista[]
  centros: CentroOpcion[]
  permisos: PermisosDispositivos
}

export type FiltrosDispositivos = {
  busqueda: string
  centro: string
  estado: EstadoFiltroDispositivo
}

export const FILTROS_DISPOSITIVOS_INICIALES: FiltrosDispositivos = {
  busqueda: "",
  centro: "",
  estado: "vigentes",
}

/** Lo que devuelven crear/rotar: se muestra una vez y no se persiste en la UI. */
export type ConfiguracionIngesta = {
  url: string
  ns: string
  nombre: string
  centro_nombre: string
}

export type ResultadoDispositivos<T> = { ok: true; data: T } | { ok: false; error: string }

/** Lo que devuelven editar/activar-desactivar/archivar. */
export type ResultadoEscrituraDispositivo = { ok: true; aviso: string } | { ok: false; error: string }

/** Mismo umbral de la 1.3: el reloj late cada 30 s; 2 min = 4 latidos perdidos. */
export const UMBRAL_LATIDO_MS = 2 * 60 * 1000
