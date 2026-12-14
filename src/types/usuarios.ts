import type { AlcanceDatos } from "@/types/auth"

/**
 * CONTRATO DEL MÓDULO USUARIOS (Guía 0.9).
 *
 * ⚠️ `alcance_datos` es el eje 3 del RBAC y NO es decorativo: `puede_ver_empleado()`
 *    resuelve `coalesce(usuarios.alcance_datos, roles.alcance_datos)` y sin el campo
 *    que el alcance exige, la cuenta ve CERO filas.
 */

/** Estado visible de una cuenta. Archivado gana a inactivo. */
export type EstadoUsuario = "activo" | "inactivo" | "archivado"

/** Estado visible de una invitación, derivado de `usada_en` y `expira_en`. */
export type EstadoInvitacion = "vigente" | "usada" | "vencida"

export interface RolOpcion {
  id: string
  nombre: string
  clave: string
  alcance_datos: AlcanceDatos
  nivel_jerarquico: number
  es_editable: boolean
}

export interface CentroOpcion {
  id: string
  nombre: string
}

export interface AreaOpcion {
  id: string
  nombre: string
}

export interface EmpleadoOpcion {
  id: string
  nombre: string
  numero_empleado: string | null
}

/** Una fila de la pestaña «Usuarios». */
export interface UsuarioLista {
  id: string
  nombre_completo: string
  email: string
  rol_id: string
  rol_nombre: string
  rol_clave: string
  alcance_datos: AlcanceDatos
  centro_id: string | null
  centro_nombre: string | null
  area_id: string | null
  area_nombre: string | null
  empleado_id: string | null
  es_activo: boolean
  es_archivado: boolean
  created_at: string
  ultimo_acceso: string | null
  estado: EstadoUsuario
  /** La cuenta de quien está mirando: nunca se opera a sí misma. */
  es_cuenta_propia: boolean
}

/** Una fila de la pestaña «Invitaciones». */
export interface InvitacionLista {
  id: string
  email: string
  rol_nombre: string
  alcance_datos: AlcanceDatos | null
  centro_nombre: string | null
  expira_en: string
  usada_en: string | null
  created_at: string
  estado: EstadoInvitacion
}

export interface FiltrosUsuario {
  busqueda: string
  rol: string
  estado: string
  centro: string
}

export const FILTROS_VACIOS: FiltrosUsuario = {
  busqueda: "",
  rol: "",
  estado: "",
  centro: "",
}

/** Todo lo que la pantalla necesita, en una sola lectura. */
export interface DatosPantallaUsuarios {
  usuarios: UsuarioLista[]
  invitaciones: InvitacionLista[]
  roles: RolOpcion[]
  centros: CentroOpcion[]
  areas: AreaOpcion[]
  empleados: EmpleadoOpcion[]
}

export interface EntradaInvitar {
  email: string
  idRol: string
  alcance: AlcanceDatos
  idCentro?: string | null
  idArea?: string | null
  idEmpleado?: string | null
}

/**
 * El resultado de una LECTURA. `ResultadoAccion` (0.5) no transporta datos: sirve
 * para mutaciones. Cada uno hace lo suyo.
 */
export type ResultadoDatos<T> =
  | { ok: true; data: T }
  | { ok: false; error: string }

export const ALCANCES: { valor: AlcanceDatos; etiqueta: string; descripcion: string }[] = [
  { valor: "todos", etiqueta: "Toda la empresa", descripcion: "Ve a todo el personal." },
  { valor: "centro", etiqueta: "Su centro", descripcion: "Sólo el personal de su centro." },
  { valor: "area", etiqueta: "Su área", descripcion: "Sólo el personal de su área." },
  { valor: "propios", etiqueta: "Solo lo propio", descripcion: "Sólo su ficha y sus marcajes." },
]

export const ETIQUETA_ALCANCE: Record<AlcanceDatos, string> = {
  todos: "Toda la empresa",
  centro: "Su centro",
  area: "Su área",
  propios: "Solo lo propio",
}

export const ETIQUETA_ESTADO: Record<EstadoUsuario, string> = {
  activo: "Activo",
  inactivo: "Inactivo",
  archivado: "Archivado",
}

export const ETIQUETA_ESTADO_INVITACION: Record<EstadoInvitacion, string> = {
  vigente: "Vigente",
  usada: "Usada",
  vencida: "Vencida",
}

/** Días de vigencia del enlace. Fijo a propósito (decisión del plan §4.1). */
export const DIAS_VIGENCIA_INVITACION = 14
