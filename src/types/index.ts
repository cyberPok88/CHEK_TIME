/**
 * Tipos base compartidos en toda la aplicación.
 *
 * Los tipos de dominio (sesión, empleados, marcajes) se agregan en archivos
 * separados a partir de la Guía 0.4, cuando exista la base de datos real.
 */

/** Respuesta genérica de una Server Action. */
export interface ApiResponse<T> {
  datos: T | null
  error: string | null
  exito: boolean
}

/** Estado de carga de cualquier operación asíncrona. */
export type LoadingState = 'idle' | 'loading' | 'success' | 'error'

/** Parámetros de paginación para listas y tablas. */
export interface PaginationParams {
  pagina: number
  porPagina: number
  total?: number
}