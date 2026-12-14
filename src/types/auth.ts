/**
 * CONTRATO DE LA SESION
 *
 * Cada campo de este archivo es una copia LITERAL de lo que devuelve
 * public.obtener_sesion_completa() (Guia 0.4, Parte 6).
 *
 * ⚠️ Los nombres NO se traducen ni se "mejoran": son el contrato con la base.
 * El JSON llega como unknown, asi que TypeScript NO protege de un nombre
 * equivocado. Un `nombre` contra un `nombre_completo` compila, pasa el build y
 * guarda undefined para siempre.
 *
 * Medido con un inquilino real el 12 dic 2026: 12 claves planas y 4 objetos.
 */

/**
 * Eje 3 del RBAC. Viene de usuarios.alcance_datos con respaldo en
 * roles.alcance_datos, y la base lo restringe a estos cuatro valores.
 */
export type AlcanceDatos = "todos" | "centro" | "area" | "propios"

/** El Superadmin tiene id_empresa NULL: para el, `empresa` llega null. */
export interface EmpresaSesion {
  id: string
  razon_social: string
  nombre_comercial: string | null
}

/** El rol NUNCA se decide leyendo el JWT: viene de usuarios.id_rol. */
export interface RolSesion {
  clave: string
  nombre: string
  nivel_jerarquico: number
  es_sistema: boolean
}

export interface CentroSesion {
  id: string
  clave: string
  nombre: string
}

export interface AreaSesion {
  id: string
  nombre: string
}

/**
 * Un permiso del eje 2: que accion se puede hacer en que pantalla.
 * `accion` es la clave del catalogo (ver, crear, editar, borrar, exportar,
 * aprobar, cerrar, invitar).
 */
export interface PermisoAccion {
  href: string
  accion: string
}

/**
 * La sesion completa. `obtener_sesion_completa()` devuelve null cuando no hay
 * perfil (usuario recien registrado, o cuenta sin fila en usuarios), asi que
 * el tipo util es `SesionCompleta | null`.
 */
export interface SesionCompleta {
  usuario_id: string
  /** Viene de usuarios.nombre_completo; la clave del JSON se llama `nombre`. */
  nombre: string
  email: string
  /** Ya combina es_activo y es_archivado: false si cualquiera de los dos lo es. */
  es_activo: boolean
  empleado_id: string | null
  alcance_datos: AlcanceDatos
  empresa: EmpresaSesion | null
  rol: RolSesion
  centro: CentroSesion | null
  area: AreaSesion | null
  /**
   * ⚠️ SOLO los href, ordenados. NI nombre NI icono: eso vive en la tabla
   * submodulos y lo resuelve el sidebar (Guia 0.6).
   */
  permisos_navegacion: string[]
  permisos_acciones: PermisoAccion[]
}

/**
 * Lo que devuelve fn_consultar_invitacion() (Guia 0.4, Parte 10 Bloque 4).
 * El invitado no tiene sesion: el TOKEN es su credencial.
 *
 * `motivo` es una union cerrada a proposito: los cuatro motivos los decide la
 * base, y una union hace que TypeScript avise si se olvida traducir uno.
 */
export interface InvitacionPublica {
  valida: boolean
  motivo?: "TOKEN_INVALIDO" | "NO_EXISTE" | "USADA" | "VENCIDA"
  email?: string
  empresa?: string
  comercial?: string | null
  rol?: string
  rol_clave?: string
  centro?: string | null
  expira_en?: string
}

export type ResultadoInvitacion =
  | { ok: true; invitacion: InvitacionPublica }
  | { ok: false; error: string }

/** A donde mandar al usuario despues de un alta. */
export type DestinoTrasAlta = "dashboard" | "onboarding" | "confirmar"

/**
 * Lo que devuelven las Server Actions. NUNCA lanzan: devuelven un resultado.
 *
 * Vive aqui y no en actions/auth.ts porque un archivo "use server" solo puede
 * exportar funciones async: un tipo exportado ahi lo borra el compilador, pero
 * el dia que alguien exporte una constante, el build falla con un mensaje que
 * no menciona el archivo.
 */
export type ResultadoAccion =
  | {
      ok: true
      mensaje?: string
      /** La sesion completa, o null si la cuenta todavia no tiene empresa. */
      sesion?: SesionCompleta | null
      /** A donde mandar al usuario. Solo lo devuelven el registro y el alta. */
      destino?: DestinoTrasAlta
    }
  | { ok: false; error: string; codigo?: string }