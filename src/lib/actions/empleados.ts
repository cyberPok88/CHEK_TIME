"use server"

import { tienePermiso } from "@/lib/rbac"
import { crearClienteServidor } from "@/lib/supabase/server"
import { invitarUsuario } from "@/lib/actions/usuarios"
import {
  archivarEmpleadoSchema,
  archivarVigenciaSchema,
  cambiarEstadoSchema,
  cerrarVigenciaSchema,
  contratoSchema,
  crearCuentaSchema,
  editarEmpleadoSchema,
  empleadoSchema,
  primerError,
  salarioSchema,
  vincularEmpleadoSchema,
} from "@/lib/validaciones/empleados"
import {
  contratoDeHoy,
  estadoDe,
  nombreCompleto,
  type AreaConCentro,
  type ContratoEmpleado,
  type CuentaEmpleado,
  type CuentaLibre,
  type DatosPantallaEmpleados,
  type EmpleadoFicha,
  type EmpleadoLista,
  type Huerfana,
  type PermisosEmpleados,
  type ReglaJornadaVigente,
  type ResultadoEmpleados,
  type SalarioEmpleado,
} from "@/types/empleados"
import type { SesionCompleta } from "@/types/auth"
import type { CentroOpcion, RolOpcion } from "@/types/usuarios"

/**
 * ACCIONES DEL PADRÓN (Guía 1.1) — PARTE 1: LAS LECTURAS.
 *
 * ⭐ UNA lectura compuesta. La pantalla necesita el padrón, sus contratos, sus
 *    salarios, sus cuentas y los tres catálogos del alta; pedirlos en cinco viajes
 *    deja cinco estados de carga y cinco oportunidades de pintar algo viejo.
 *
 * ⚠️ `usuarios` y `empleados` tienen DOS llaves foráneas entre sí (la compuesta y la
 *    simple). Cualquier `select` anidado entre ellas responde
 *    `PGRST200: more than one relationship`. Por eso aquí TODO es plano y el cruce se
 *    hace en memoria — es la misma decisión 3 de la Guía 0.9.
 *
 * ⚠️ Ninguna acción lanza: un `throw` dentro de una Server Action llega al cliente
 *    como un error de serialización genérico y en el log no queda nada útil.
 */

const RUTA = "/dashboard/empleados"
/** La ruta cuyo `editar` exige la base para tocar `usuarios.id_empleado` (E1). */
const RUTA_SEGURIDAD = "/dashboard/seguridad"

const CAMPOS_EMPLEADO =
  "id, numero_empleado, nombre, apellido_paterno, apellido_materno, curp, rfc, nss, fecha_ingreso, fecha_baja, id_centro, id_area, estado, es_archivado, created_at"

const CAMPOS_CONTRATO =
  "id, id_empleado, jornada_declarada_min, dias_laborables, tipo_jornada, vigente_desde, vigente_hasta, es_archivado"

const CAMPOS_SALARIO =
  "id, id_empleado, importe_centavos, periodicidad, moneda, confidencial, vigente_desde, vigente_hasta, es_archivado"

type ClienteServidor = Awaited<ReturnType<typeof crearClienteServidor>>

/** Una fila de contrato con su dueño, para poder agrupar. */
type FilaContrato = ContratoEmpleado & { id_empleado: string }
type FilaSalario = SalarioEmpleado & { id_empleado: string }

type FilaEmpleado = {
  id: string
  numero_empleado: string
  nombre: string
  apellido_paterno: string
  apellido_materno: string | null
  curp: string | null
  rfc: string | null
  nss: string | null
  fecha_ingreso: string
  fecha_baja: string | null
  id_centro: string
  id_area: string | null
  estado: "activo" | "suspendido" | "baja"
  es_archivado: boolean
  created_at: string
}

/** La sesión completa: empresa, permisos y quién. */
async function contexto(
  supabase: ClienteServidor,
): Promise<{ ok: true; sesion: SesionCompleta } | { ok: false; error: string }> {
  const { data, error } = await supabase.rpc("obtener_sesion_completa")

  if (error) {
    console.error("[empleados] sesión:", error.message)
    return { ok: false, error: error.message }
  }

  const sesion = (data as SesionCompleta | null) ?? null
  if (!sesion) return { ok: false, error: "No se pudo resolver tu sesión." }
  if (!sesion.empresa) {
    return { ok: false, error: "Sólo una cuenta con empresa puede ver el padrón." }
  }

  return { ok: true, sesion }
}

/** Agrupa por dueño sin perder el orden en que llegó. */
function agrupar<T extends { id_empleado: string }>(filas: T[]): Record<string, Omit<T, "id_empleado">[]> {
  const mapa: Record<string, Omit<T, "id_empleado">[]> = {}
  for (const fila of filas) {
    const { id_empleado, ...resto } = fila
    ;(mapa[id_empleado] ??= []).push(resto)
  }
  return mapa
}

// ── LECTURA ───────────────────────────────────────────────────────────────────

/**
 * Todo lo que la pantalla necesita, en una llamada.
 *
 * Los permisos viajan en la respuesta para que la pantalla apague botones **sin otra
 * llamada** y sepa distinguir «no hay» de «no puedes».
 */
export async function cargarPantallaEmpleados(): Promise<ResultadoEmpleados<DatosPantallaEmpleados>> {
  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  const { sesion } = ctx
  if (!tienePermiso(sesion.permisos_acciones, RUTA, "ver")) {
    return { ok: false, error: "Tu rol no tiene acceso al padrón." }
  }

  const permisos: PermisosEmpleados = {
    ver: true,
    crear: tienePermiso(sesion.permisos_acciones, RUTA, "crear"),
    editar: tienePermiso(sesion.permisos_acciones, RUTA, "editar"),
    ligarCuenta: tienePermiso(sesion.permisos_acciones, RUTA_SEGURIDAD, "editar"),
  }

  const [empleadosRes, centrosRes, areasRes, reglasRes, contratosRes, salariosRes, cuentasRes, rolesRes, huerfanasRes, propuesta] =
    await Promise.all([
      supabase.from("empleados").select(CAMPOS_EMPLEADO).order("numero_empleado"),
      supabase.from("centros_trabajo").select("id, nombre").order("nombre"),
      supabase.from("areas").select("id, id_centro, nombre").order("nombre"),
      supabase
        .from("reglas_jornada")
        .select("vigente_desde, vigente_hasta, jornada_max_diurna_min, jornada_max_nocturna_min, jornada_max_diaria_min")
        .order("vigente_desde"),
      supabase.from("contratos").select(CAMPOS_CONTRATO),
      // ⚠️ Con la RLS de M20 esta consulta devuelve 0 filas y NINGÚN error para quien
      //    no puede editar el padrón. Es el comportamiento correcto, no un fallo.
      supabase.from("salarios").select(CAMPOS_SALARIO),
      supabase
        .from("usuarios")
        .select("id, email, id_empleado, id_rol, es_activo, es_archivado"),
      supabase
        .from("roles")
        .select("id, nombre, clave, alcance_datos, nivel_jerarquico, es_editable")
        .order("nivel_jerarquico"),
      // Superficie 7 (canon): las checadas de números que no están en el padrón. La vista es
      // `security_invoker`, así que la RLS la acota a la empresa.
      supabase
        .from("v_huerfanas")
        .select("empleado_dispositivo, nombre_dispositivo, checadas, primera, ultima, ultimo_evento_id")
        .order("ultima", { ascending: false }),
      supabase.rpc("fn_siguiente_numero_empleado"),
    ])

  const fallo = [empleadosRes, centrosRes, areasRes, reglasRes, contratosRes, salariosRes, cuentasRes, rolesRes, huerfanasRes].find(
    (resultado) => resultado.error,
  )
  if (fallo?.error) {
    console.error("[empleados] lectura:", fallo.error.message)
    return { ok: false, error: fallo.error.message }
  }

  const centros = (centrosRes.data ?? []) as CentroOpcion[]
  const areas = (areasRes.data ?? []) as AreaConCentro[]
  const reglas = (reglasRes.data ?? []) as ReglaJornadaVigente[]
  const filasRoles = (rolesRes.data ?? []) as RolOpcion[]

  const centroPorId = new Map(centros.map((centro) => [centro.id, centro.nombre]))
  const areaPorId = new Map(areas.map((area) => [area.id, area.nombre]))
  const rolPorId = new Map(filasRoles.map((rol) => [rol.id, rol.nombre]))

  const contratos = agrupar((contratosRes.data ?? []) as FilaContrato[])
  const salarios = agrupar((salariosRes.data ?? []) as FilaSalario[])

  const cuentas: Record<string, CuentaEmpleado> = {}
  const cuentasLibres: CuentaLibre[] = []
  for (const fila of (cuentasRes.data ?? []) as {
    id: string
    email: string
    id_empleado: string | null
    id_rol: string
    es_activo: boolean
    es_archivado: boolean
  }[]) {
    const rolNombre = rolPorId.get(fila.id_rol) ?? "Sin rol"

    if (!fila.id_empleado) {
      // Sin persona ligada: es candidata a «ligar» desde la pestaña Cuenta (E1).
      cuentasLibres.push({ id_usuario: fila.id, email: fila.email, rol_nombre: rolNombre })
      continue
    }

    cuentas[fila.id_empleado] = {
      id_usuario: fila.id,
      email: fila.email,
      rol_nombre: rolNombre,
      es_activo: fila.es_activo,
      es_archivado: fila.es_archivado,
    }
  }

  const empleados: EmpleadoFicha[] = ((empleadosRes.data ?? []) as FilaEmpleado[]).map((fila) => {
    const historial = (contratos[fila.id] ?? []) as ContratoEmpleado[]
    const vigente = contratoDeHoy(historial)

    return {
      id: fila.id,
      numero_empleado: fila.numero_empleado,
      nombre: fila.nombre,
      apellido_paterno: fila.apellido_paterno,
      apellido_materno: fila.apellido_materno,
      nombre_completo: nombreCompleto(fila),
      id_centro: fila.id_centro,
      centro_nombre: centroPorId.get(fila.id_centro) ?? "—",
      id_area: fila.id_area,
      area_nombre: fila.id_area ? (areaPorId.get(fila.id_area) ?? null) : null,
      fecha_ingreso: fila.fecha_ingreso,
      estado: estadoDe(fila),
      es_archivado: fila.es_archivado,
      contrato_vigente: vigente,
      jornada_vigente_min: vigente?.jornada_declarada_min ?? null,
      tiene_cuenta: Boolean(cuentas[fila.id]),
      curp: fila.curp,
      rfc: fila.rfc,
      nss: fila.nss,
      fecha_baja: fila.fecha_baja,
      created_at: fila.created_at,
    }
  })

  const propuestaError = propuesta.error
  if (propuestaError) {
    // Sin propuesta se sigue: RH puede teclear el número.
    console.error("[empleados] propuesta de número:", propuestaError.message)
  }

  return {
    ok: true,
    data: {
      empleados,
      centros,
      areas,
      reglas,
      contratos,
      salarios,
      cuentas,
      roles: filasRoles,
      cuentas_libres: cuentasLibres,
      huerfanas: (huerfanasRes.data ?? []) as Huerfana[],
      permisos,
      propuesta_numero: propuestaError ? "" : ((propuesta.data as string | null) ?? ""),
      ve_importes: permisos.editar,
    },
  }
}

/**
 * El padrón plano, para otras guías (1.2 turnos · 1.3 marcajes · 1.4 incidencias · 1.6 acuerdos).
 *
 * Devuelve sólo lo que un selector o un cruce necesita: nada de expediente.
 */
export async function listarEmpleados(): Promise<ResultadoEmpleados<EmpleadoLista[]>> {
  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "ver")) {
    return { ok: false, error: "Tu rol no tiene acceso al padrón." }
  }

  const [empleadosRes, centrosRes, contratosRes] = await Promise.all([
    supabase.from("empleados").select(CAMPOS_EMPLEADO).order("numero_empleado"),
    supabase.from("centros_trabajo").select("id, nombre"),
    supabase.from("contratos").select(CAMPOS_CONTRATO),
  ])

  const fallo = [empleadosRes, centrosRes, contratosRes].find((resultado) => resultado.error)
  if (fallo?.error) {
    console.error("[empleados] listar:", fallo.error.message)
    return { ok: false, error: fallo.error.message }
  }

  const centroPorId = new Map(
    ((centrosRes.data ?? []) as CentroOpcion[]).map((centro) => [centro.id, centro.nombre]),
  )
  const contratos = agrupar((contratosRes.data ?? []) as FilaContrato[])

  const filas: EmpleadoLista[] = ((empleadosRes.data ?? []) as FilaEmpleado[]).map((fila) => {
    const vigente = contratoDeHoy((contratos[fila.id] ?? []) as ContratoEmpleado[])

    return {
      id: fila.id,
      numero_empleado: fila.numero_empleado,
      nombre: fila.nombre,
      apellido_paterno: fila.apellido_paterno,
      apellido_materno: fila.apellido_materno,
      nombre_completo: nombreCompleto(fila),
      id_centro: fila.id_centro,
      centro_nombre: centroPorId.get(fila.id_centro) ?? "—",
      id_area: fila.id_area,
      area_nombre: null,
      fecha_ingreso: fila.fecha_ingreso,
      estado: estadoDe(fila),
      es_archivado: fila.es_archivado,
      curp: fila.curp,
      contrato_vigente: vigente,
      jornada_vigente_min: vigente?.jornada_declarada_min ?? null,
      tiene_cuenta: false,
    }
  })

  return { ok: true, data: filas }
}

/**
 * Resuelve el número que manda el reloj.
 *
 * ⚠️ La normalización es la MISMA que la de `fn_ingesta_lector`: `upper(btrim())`. Sin
 *    eso, un `"junior"` tecleado en el equipo nunca encuentra a su empleado y la
 *    checada queda huérfana para siempre. **1.3** lo consume desde la bandeja.
 */
export async function obtenerEmpleadoPorNumero(
  numero: string,
): Promise<ResultadoEmpleados<EmpleadoLista | null>> {
  const normalizado = numero.trim().toUpperCase()
  if (!normalizado) return { ok: false, error: "Escribe un número de empleado." }

  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  const { data, error } = await supabase
    .from("empleados")
    .select(CAMPOS_EMPLEADO)
    .eq("numero_empleado", normalizado)
    .limit(1)
    .maybeSingle()

  if (error) {
    console.error("[empleados] por número:", error.message)
    return { ok: false, error: error.message }
  }

  if (!data) return { ok: true, data: null }

  const fila = data as FilaEmpleado
  return {
    ok: true,
    data: {
      id: fila.id,
      numero_empleado: fila.numero_empleado,
      nombre: fila.nombre,
      apellido_paterno: fila.apellido_paterno,
      apellido_materno: fila.apellido_materno,
      nombre_completo: nombreCompleto(fila),
      id_centro: fila.id_centro,
      centro_nombre: "—",
      id_area: fila.id_area,
      area_nombre: null,
      fecha_ingreso: fila.fecha_ingreso,
      estado: estadoDe(fila),
      es_archivado: fila.es_archivado,
      curp: fila.curp,
      contrato_vigente: null,
      jornada_vigente_min: null,
      tiene_cuenta: false,
    },
  }
}

/** Los catálogos que el alta necesita: centros y sus áreas. */
export async function listarCentrosYAreas(): Promise<
  ResultadoEmpleados<{ centros: CentroOpcion[]; areas: AreaConCentro[] }>
> {
  const supabase = await crearClienteServidor()

  const [centrosRes, areasRes] = await Promise.all([
    supabase.from("centros_trabajo").select("id, nombre").order("nombre"),
    supabase.from("areas").select("id, id_centro, nombre").order("nombre"),
  ])

  const fallo = [centrosRes, areasRes].find((resultado) => resultado.error)
  if (fallo?.error) {
    console.error("[empleados] catálogos:", fallo.error.message)
    return { ok: false, error: fallo.error.message }
  }

  return {
    ok: true,
    data: {
      centros: (centrosRes.data ?? []) as CentroOpcion[],
      areas: (areasRes.data ?? []) as AreaConCentro[],
    },
  }
}

/**
 * El siguiente número que la app PROPONE.
 *
 * ⚠️ `fn_siguiente_numero_empleado()` es `SECURITY DEFINER` y acota por empresa: con la
 *    lectura directa, un RH de alcance «área» vería menos filas y propondría un número
 *    ya usado. Lo que devuelve es una **propuesta**: RH puede teclear otro (M7).
 */
export async function siguienteNumeroEmpleado(): Promise<ResultadoEmpleados<string>> {
  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  const { data, error } = await supabase.rpc("fn_siguiente_numero_empleado")

  if (error) {
    console.error("[empleados] propuesta:", error.message)
    return {
      ok: false,
      error: "No se pudo proponer un número. Escribe el que use la empresa.",
    }
  }

  return { ok: true, data: (data as string | null) ?? "" }
}

/**
 * El contrato que cubre una fecha. **1.5** lo consume al calcular.
 * Sin fecha, hoy. `null` = no hay contrato: no se puede calcular la jornada.
 */
export async function contratoVigente(
  idEmpleado: string,
  fecha?: string,
): Promise<ResultadoEmpleados<ContratoEmpleado | null>> {
  return vigenciaDe("contratos", CAMPOS_CONTRATO, idEmpleado, fecha)
}

/** El salario que cubre una fecha. **1.5** lo consume al costear. */
export async function salarioVigente(
  idEmpleado: string,
  fecha?: string,
): Promise<ResultadoEmpleados<SalarioEmpleado | null>> {
  return vigenciaDe("salarios", CAMPOS_SALARIO, idEmpleado, fecha)
}

/**
 * Una sola implementación para las dos hijas: comparten la forma del rango.
 * ⚠️ El salario responde `null` sin error cuando la RLS lo cierra (M20): «no puedes
 *    verlo» y «no hay» llegan iguales a quien no puede editar el padrón.
 */
async function vigenciaDe<T>(
  tabla: "contratos" | "salarios",
  campos: string,
  idEmpleado: string,
  fecha?: string,
): Promise<ResultadoEmpleados<T | null>> {
  const supabase = await crearClienteServidor()
  const dia = fecha ?? new Date().toISOString().slice(0, 10)

  const { data, error } = await supabase
    .from(tabla)
    .select(campos)
    .eq("id_empleado", idEmpleado)
    .eq("es_archivado", false)
    .lte("vigente_desde", dia)
    .or(`vigente_hasta.is.null,vigente_hasta.gte.${dia}`)
    .order("vigente_desde", { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error) {
    console.error(`[empleados] ${tabla}:`, error.message)
    return { ok: false, error: error.message }
  }

  return { ok: true, data: (data as T | null) ?? null }
}

// ── ESCRITURAS ────────────────────────────────────────────────────────────────

type ResultadoGuardado = { ok: true; aviso: string } | { ok: false; error: string }

/**
 * Los errores de la base, traducidos a la frase que ve RH.
 *
 * ⭐ La base habla en inglés en dos casos medidos: el formato (`23514`) y la vigencia
 *    solapada (`23P01`). Sin esta tabla, la pantalla mostraría
 *    «new row for relation "empleados" violates check constraint…».
 *
 * ⚠️ Cada `CHECK` tiene SU frase: «alguno de los datos no cumple el formato» obliga a
 *    adivinar cuál. Se distinguen por el nombre de la constraint, que es estable.
 */
function mensajeDeError(error: { code?: string; message: string }): string {
  const mensaje = error.message.toLowerCase()

  if (error.code === "42501" || mensaje.includes("row-level security")) {
    return "Tu rol no puede escribir en el padrón."
  }

  if (error.code === "23505") {
    if (mensaje.includes("curp")) {
      return "Esa CURP ya está registrada en otro empleado de tu empresa."
    }
    return "Ya hay un empleado con ese número en tu empresa. Elige otro."
  }

  if (error.code === "23503") {
    return "Ese centro o esa área no pertenecen a tu empresa."
  }

  if (error.code === "23514") {
    // ⭐ Los mensajes de M19/M22 ya vienen redactados para RH, con las dos cifras y el año:
    //    «La jornada declarada es de 2880 min (48.00 h) y excede el máximo legal de 2760 min
    //    (46.00 h) para una jornada diurna en 2027». Reemplazarlos por un genérico sería
    //    tirar el único texto que explica el porqué.
    if (mensaje.includes("jornada declarada")) return error.message
    if (mensaje.includes("numero_formato")) {
      return "El número admite mayúsculas, números, punto, guion y guion bajo; sin espacios ni acentos."
    }
    if (mensaje.includes("numero_normalizado")) {
      return "El número va en mayúsculas y sin espacios."
    }
    if (mensaje.includes("curp")) return "La CURP no tiene el formato oficial de 18 posiciones."
    if (mensaje.includes("rfc")) return "El RFC debe tener 12 o 13 posiciones."
    if (mensaje.includes("nss")) return "El NSS son 11 dígitos."
    if (mensaje.includes("fechas")) return "La fecha de baja no puede ser anterior al ingreso."
    if (mensaje.includes("estado")) return "Ese estado no existe para un empleado."
    return "Alguno de los datos no cumple el formato que la base exige."
  }

  if (error.code === "23P01") {
    return "Ese rango se traslapa con una vigencia existente: ciérrala primero."
  }

  return "No se pudo guardar. Vuelve a intentar."
}

/**
 * Dar de alta a una persona.
 *
 * ⭐ Nace **activo** y sin contrato. El estado no se captura: se cambia después, por
 *    acciones (y la baja es terminal, así que no puede nacer dado de baja).
 *
 * ⚠️ `numero_empleado` es la llave con la que el reloj reconoce a la persona: se valida
 *    con el MISMO regex que el `CHECK` de la base (M18) y, si se repite, se dice cuál es
 *    el problema y no sólo que falló.
 */
export async function crearEmpleado(
  entrada: unknown,
): Promise<ResultadoEmpleados<{ id: string; numero_empleado: string }>> {
  const parseo = empleadoSchema.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }

  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "crear")) {
    return { ok: false, error: "Tu rol no puede dar de alta empleados." }
  }

  const empresaId = ctx.sesion.empresa?.id
  if (!empresaId) return { ok: false, error: "Tu cuenta no tiene empresa." }

  const datos = parseo.data

  const { data, error } = await supabase
    .from("empleados")
    .insert({
      id_empresa: empresaId,
      numero_empleado: datos.numero_empleado,
      nombre: datos.nombre,
      apellido_paterno: datos.apellido_paterno,
      apellido_materno: datos.apellido_materno ?? null,
      curp: datos.curp ?? null,
      rfc: datos.rfc ?? null,
      nss: datos.nss ?? null,
      fecha_ingreso: datos.fecha_ingreso,
      id_centro: datos.id_centro,
      id_area: datos.id_area ?? null,
      estado: "activo",
    })
    .select("id")

  if (error) {
    console.error("[empleados] crear:", error.message)
    return { ok: false, error: mensajeDeError(error) }
  }

  // ⚠️ Un INSERT bloqueado por RLS SÍ lanza 42501; el que calla es el UPDATE. Aun así
  //    se comprueba: una respuesta sin filas no es un alta.
  const fila = data?.[0]
  if (!fila) return { ok: false, error: "La base no guardó el alta: revisa tus permisos." }

  return { ok: true, data: { id: fila.id, numero_empleado: datos.numero_empleado } }
}

/**
 * Corregir los datos de una persona.
 *
 * ⚠️ El número **no viaja**: `editarEmpleadoSchema` lo omite y `tr_proteger_numero_empleado`
 *    (M18) lo rechazaría con 42501. Si está mal, la salida es archivar esta ficha y dar de
 *    alta la correcta — así el historial no se muda de persona.
 */
export async function editarEmpleado(entrada: unknown): Promise<ResultadoGuardado> {
  const parseo = editarEmpleadoSchema.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }

  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "editar")) {
    return { ok: false, error: "Tu rol no puede editar el padrón." }
  }

  const datos = parseo.data

  const { data, error } = await supabase
    .from("empleados")
    .update({
      nombre: datos.nombre,
      apellido_paterno: datos.apellido_paterno,
      apellido_materno: datos.apellido_materno ?? null,
      curp: datos.curp ?? null,
      rfc: datos.rfc ?? null,
      nss: datos.nss ?? null,
      fecha_ingreso: datos.fecha_ingreso,
      id_centro: datos.id_centro,
      id_area: datos.id_area ?? null,
    })
    .eq("id", datos.id)
    .select("id")

  if (error) {
    console.error("[empleados] editar:", error.message)
    return { ok: false, error: mensajeDeError(error) }
  }

  // ⭐ LA LECCIÓN QUE GOBIERNA TODA ESCRITURA DE ESTE MÓDULO: con RLS, un UPDATE que no
  //    coincide con ninguna fila devuelve CERO filas y NINGÚN error. Sin esta comprobación
  //    la pantalla diría «guardado» y la base no habría cambiado nada.
  if (!data || data.length === 0) {
    return { ok: false, error: "La base no guardó el cambio: revisa tus permisos." }
  }

  return { ok: true, aviso: "Datos del empleado actualizados." }
}

// ── VIGENCIAS: CONTRATOS Y SALARIOS ──────────────────────────────────────────

/**
 * Las dos hijas comparten el 100 % de la mecánica: un rango de fechas, un traslape que la
 * base rechaza y un histórico que no se edita. Sólo cambian la tabla y los campos.
 */
const TABLA_VIGENCIA = { contrato: "contratos", salario: "salarios" } as const

/**
 * Capturar un contrato o un salario NUEVO.
 *
 * ⭐ La regla del traslape NO se reimplementa aquí: la impone el `EXCLUDE` de la base
 *    (`contratos_vigencia_excl` / `salarios_vigencia_excl`). Duplicar «¿se cruza con el
 *    vigente?» en TypeScript daría dos verdades y una carrera entre las dos.
 *
 * ⚠️ Tampoco se valida aquí el tope legal: lo dicta `tr_validar_jornada_contrato` leyendo
 *    `reglas_jornada` por el año de `vigente_desde`, y su mensaje se propaga tal cual.
 */
export async function guardarVigencia(entrada: unknown): Promise<ResultadoGuardado> {
  const tipo = (entrada as { tipo?: string } | null)?.tipo
  if (tipo !== "contrato" && tipo !== "salario") {
    return { ok: false, error: "Ese tipo de vigencia no existe." }
  }

  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "editar")) {
    return { ok: false, error: "Tu rol no puede editar el padrón." }
  }

  const empresaId = ctx.sesion.empresa?.id
  if (!empresaId) return { ok: false, error: "Tu cuenta no tiene empresa." }

  if (tipo === "contrato") {
    const parseo = contratoSchema.safeParse(entrada)
    if (!parseo.success) return { ok: false, error: primerError(parseo.error) }
    const datos = parseo.data

    const { data, error } = await supabase
      .from("contratos")
      .insert({
        id_empresa: empresaId,
        id_empleado: datos.id_empleado,
        jornada_declarada_min: datos.jornada_declarada_min,
        dias_laborables: datos.dias_laborables,
        tipo_jornada: datos.tipo_jornada,
        vigente_desde: datos.vigente_desde,
        vigente_hasta: datos.vigente_hasta ?? null,
      })
      .select("id")

    if (error) {
      console.error("[empleados] contrato:", error.message)
      return { ok: false, error: mensajeDeError(error) }
    }
    if (!data?.[0]) return { ok: false, error: "La base no guardó el contrato: revisa tus permisos." }

    return { ok: true, aviso: "Contrato capturado." }
  }

  const parseo = salarioSchema.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }
  const datos = parseo.data

  const { data, error } = await supabase
    .from("salarios")
    .insert({
      id_empresa: empresaId,
      id_empleado: datos.id_empleado,
      importe_centavos: datos.importe_centavos,
      periodicidad: datos.periodicidad,
      confidencial: datos.confidencial,
      vigente_desde: datos.vigente_desde,
      vigente_hasta: datos.vigente_hasta ?? null,
    })
    .select("id")

  if (error) {
    console.error("[empleados] salario:", error.message)
    return { ok: false, error: mensajeDeError(error) }
  }
  if (!data?.[0]) return { ok: false, error: "La base no guardó el salario: revisa tus permisos." }

  return { ok: true, aviso: "Salario capturado." }
}

/**
 * Cerrar una vigencia: se le pone fecha de fin.
 *
 * ⚠️ NO se edita el importe ni las horas de una vigencia que ya corrió: es evidencia de lo
 *    que se usó para calcular. Un cambio de sueldo se cierra y se abre, y así queda el rastro.
 */
export async function cerrarVigencia(entrada: unknown): Promise<ResultadoGuardado> {
  const parseo = cerrarVigenciaSchema.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }

  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "editar")) {
    return { ok: false, error: "Tu rol no puede editar el padrón." }
  }

  const { data, error } = await supabase
    .from(TABLA_VIGENCIA[parseo.data.tipo])
    .update({ vigente_hasta: parseo.data.vigente_hasta })
    .eq("id", parseo.data.id)
    .select("id")

  if (error) {
    console.error("[empleados] cerrar vigencia:", error.message)
    return { ok: false, error: mensajeDeError(error) }
  }

  if (!data || data.length === 0) {
    return { ok: false, error: "La base no guardó el cierre: revisa tus permisos." }
  }

  return { ok: true, aviso: "Vigencia cerrada." }
}

/**
 * Archivar una vigencia la saca del histórico vivo y **libera su rango**: el `EXCLUDE` de la
 * base filtra `WHERE (NOT es_archivado)`, así que sin esto un contrato capturado por error
 * bloquearía ese rango para siempre.
 */
export async function archivarVigencia(entrada: unknown): Promise<ResultadoGuardado> {
  const parseo = archivarVigenciaSchema.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }

  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "editar")) {
    return { ok: false, error: "Tu rol no puede editar el padrón." }
  }

  const { data, error } = await supabase
    .from(TABLA_VIGENCIA[parseo.data.tipo])
    .update({
      es_archivado: parseo.data.archivar,
      archivado_en: parseo.data.archivar ? new Date().toISOString() : null,
    })
    .eq("id", parseo.data.id)
    .select("id")

  if (error) {
    console.error("[empleados] archivar vigencia:", error.message)
    return { ok: false, error: mensajeDeError(error) }
  }

  if (!data || data.length === 0) {
    return { ok: false, error: "La base no guardó el cambio: revisa tus permisos." }
  }

  return {
    ok: true,
    aviso: parseo.data.archivar ? "Vigencia archivada." : "Vigencia restaurada.",
  }
}

// ── CICLO DE VIDA ────────────────────────────────────────────────────────────

/**
 * Suspender, reactivar o dar de baja.
 *
 * ⭐ LA BAJA ES TERMINAL y la decide la base (`tr_validar_estado_empleado`): aquí no se
 *    reimplementa la máquina de estados. El trigger también **sella `fecha_baja`** cuando
 *    la baja llega sin fecha, así que la acción no la inventa.
 *
 * ⚠️ Un `UPDATE` bloqueado por RLS devuelve 0 filas SIN error: se confirma con `.select("id")`.
 */
export async function cambiarEstadoEmpleado(entrada: unknown): Promise<ResultadoGuardado> {
  const parseo = cambiarEstadoSchema.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }

  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "editar")) {
    return { ok: false, error: "Tu rol no puede editar el padrón." }
  }

  const { data, error } = await supabase
    .from("empleados")
    .update({ estado: parseo.data.estado })
    .eq("id", parseo.data.id)
    .select("id")

  if (error) {
    const mensaje = error.message.toLowerCase()
    if (error.code === "23514" && mensaje.includes("transicion")) {
      return {
        ok: false,
        error: "La baja es definitiva: un reingreso se captura como un alta nueva, no como un cambio de estado.",
      }
    }
    console.error("[empleados] estado:", error.message)
    return { ok: false, error: mensajeDeError(error) }
  }

  if (!data || data.length === 0) {
    return { ok: false, error: "La base no guardó el cambio: revisa tus permisos." }
  }

  const etiqueta = {
    activo: "reactivado",
    suspendido: "suspendido",
    baja: "dado de baja",
  }[parseo.data.estado]

  return { ok: true, aviso: `Empleado ${etiqueta}.` }
}

/**
 * Archivar o desarchivar la ficha.
 *
 * ⚠️ Archivar NO es dar de baja: saca la ficha de las listas y **del reloj** — sus checadas
 *    dejan de resolver y se vuelven huérfanas (`fn_ingesta_lector` filtra `not es_archivado`).
 *    La baja, en cambio, conserva el número y sigue resolviendo, que es lo que pide el caso
 *    «dado de baja que sigue marcando».
 */
export async function archivarEmpleado(entrada: unknown): Promise<ResultadoGuardado> {
  const parseo = archivarEmpleadoSchema.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }

  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "editar")) {
    return { ok: false, error: "Tu rol no puede editar el padrón." }
  }

  const { data, error } = await supabase
    .from("empleados")
    .update({
      es_archivado: parseo.data.archivar,
      // La base exige que la marca y la fecha concuerden (`empleados_archivado_check`).
      archivado_en: parseo.data.archivar ? new Date().toISOString() : null,
    })
    .eq("id", parseo.data.id)
    .select("id")

  if (error) {
    console.error("[empleados] archivar:", error.message)
    return { ok: false, error: mensajeDeError(error) }
  }

  if (!data || data.length === 0) {
    return { ok: false, error: "La base no guardó el cambio: revisa tus permisos." }
  }

  return {
    ok: true,
    aviso: parseo.data.archivar ? "Ficha archivada." : "Ficha restaurada.",
  }
}

// ── CUENTA DEL EMPLEADO (E1) ─────────────────────────────────────────────────

/**
 * Ligar (o desligar) una cuenta que ya existe.
 *
 * 🔴 ESTA ES LA PUERTA QUE LA BASE NO DEJA CRUZAR A RH. `fn_proteger_columnas_usuario`
 *    protege `usuarios.id_empleado` y exige `editar` en `/dashboard/seguridad`, que la matriz
 *    sólo da a administrador y superadmin. MEDIDO: sin ese permiso el `UPDATE` devuelve
 *    **0 filas y ningún error** — por eso la acción comprueba el permiso **antes** y devuelve
 *    una frase, en vez de dejar que la pantalla diga «guardado» sobre nada.
 *
 * ⚠️ Ligar cambia lo que la cuenta PUEDE VER: con alcance «propios», `puede_ver_empleado()`
 *    resuelve por `usuarios.id_empleado`. No es una columna decorativa.
 */
export async function vincularEmpleado(entrada: unknown): Promise<ResultadoGuardado> {
  const parseo = vincularEmpleadoSchema.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }

  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA_SEGURIDAD, "editar")) {
    return {
      ok: false,
      error: "Sólo un administrador puede ligar cuentas con personas: la base lo exige.",
    }
  }

  const { data, error } = await supabase
    .from("usuarios")
    .update({ id_empleado: parseo.data.id_empleado ?? null })
    .eq("id", parseo.data.id_usuario)
    .select("id")

  if (error) {
    console.error("[empleados] vincular:", error.message)
    if (error.code === "42501") {
      return { ok: false, error: "Sólo un administrador puede ligar cuentas con personas." }
    }
    return { ok: false, error: mensajeDeError(error) }
  }

  if (!data || data.length === 0) {
    return { ok: false, error: "La base no guardó la liga: revisa tus permisos." }
  }

  return {
    ok: true,
    aviso: parseo.data.id_empleado ? "Cuenta ligada a la persona." : "Cuenta desligada.",
  }
}

/**
 * Crear la cuenta desde la ficha del empleado.
 *
 * ⭐ NO crea la cuenta: **emite la invitación** con el `idEmpleado` ya puesto, y el perfil
 *    nace ligado por `fn_crear_perfil_usuario` (contrato de la 0.9). Esa es la mitad útil de
 *    E1: quien da de alta a la persona no tiene que volver a buscarla en otra pantalla.
 *
 * ⚠️ Devuelve el **enlace** para copiar: la invitación es la prueba del buzón y el envío
 *    automático sigue pendiente (E7 de `conexiones.md` de la 0.9).
 */
export async function crearCuentaEmpleado(
  entrada: unknown,
): Promise<ResultadoEmpleados<{ enlace: string }>> {
  const parseo = crearCuentaSchema.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }

  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA_SEGURIDAD, "editar")) {
    return {
      ok: false,
      error: "Sólo un administrador puede crear cuentas: la base lo exige.",
    }
  }

  const datos = parseo.data

  // Se reusa el contrato del módulo de usuarios: emitir una invitación es SU trabajo, no el
  // del padrón. Aquí sólo se le pasa el empleado ya elegido.
  const resultado = await invitarUsuario({
    email: datos.email,
    idRol: datos.id_rol,
    alcance: datos.alcance,
    idCentro: datos.id_centro ?? null,
    idArea: datos.id_area ?? null,
    idEmpleado: datos.id_empleado,
  })

  if (!resultado.ok) return { ok: false, error: resultado.error }

  return { ok: true, data: { enlace: resultado.data.enlace } }
}
