import type { PermisoAccion, SesionCompleta } from "@/types/auth"
import type { AccionClave } from "@/types/shell"

/**
 * Las rutas que el guard NO evalúa. Son contratos del sistema, no configuración:
 *
 *   /dashboard            la portada. NO está en `submodulos`, así que
 *                         `puedeVer()` sería false y el guard negaría el inicio
 *                         a todo el mundo.
 *   /dashboard/sin-acceso el sumidero. Si se evaluara a sí mismo se negaría y
 *                         produciría un bucle infinito de redirecciones.
 *
 * ⚠️ Exactas y sin barra final: una entrada con "/" de más no exime nada.
 */
export const RUTAS_SIN_GUARD: readonly string[] = ["/dashboard", "/dashboard/sin-acceso"]

/** ¿Esta ruta está exenta del guard? */
export function esRutaSinGuard(ruta: string): boolean {
  return RUTAS_SIN_GUARD.includes(ruta)
}

/**
 * ¿El rol puede abrir esta pantalla?
 *
 * Se compara contra `permisos_navegacion`, que es lo que la RPC devolvió ya
 * filtrado por rol: si el `href` no está ahí, la base decidió que este rol no
 * la ve — aunque la escriba a mano.
 *
 * ⚠️ Una SUB-RUTA hereda el permiso de su pantalla: `/dashboard/marcajes/nuevo`
 *    pasa si `/dashboard/marcajes` está concedida. Sin eso, cada CRUD tendría
 *    que sembrar una fila por cada pantalla que invente, y el día que se olvide
 *    queda abierta.
 */
export function puedeVer(
  sesion: Pick<SesionCompleta, "permisos_navegacion">,
  ruta: string,
): boolean {
  return sesion.permisos_navegacion.some(
    (href) => ruta === href || ruta.startsWith(`${href}/`),
  )
}

/**
 * ¿El rol puede hacer esta acción en esta pantalla?
 *
 * `permisos_acciones` ya trae el `href` desnormalizado, así que el cruce es
 * directo: no hay que resolver el submódulo.
 */
export function tienePermiso(
  permisos: readonly PermisoAccion[],
  href: string,
  accion: AccionClave,
): boolean {
  return permisos.some((permiso) => permiso.href === href && permiso.accion === accion)
}
