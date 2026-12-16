"use server"

import { tienePermiso } from "@/lib/rbac"
import { crearClienteServidor } from "@/lib/supabase/server"
import { obtenerEmpleadoPorNumero } from "@/lib/actions/empleados"
import {
  filtrosMarcajeSchema,
  ignorarHuerfanaSchema,
  padronArchivoSchema,
  patronMarcajeSchema,
  primerError,
  vincularHuerfanaSchema,
} from "@/lib/validaciones/marcajes"
import {
  PUNTOS_PATRON_DEFECTO,
  POR_PAGINA_MARCAJES,
  filtrosMarcajeIniciales,
  normalizarNumero,
  type ConciliacionPadron,
  type DatosPantallaMarcajes,
  type DetalleMarcaje,
  type EstadoCanal,
  type HuerfanaBandeja,
  type FiltrosMarcaje,
  type MarcajeFila,
  type PermisosMarcajes,
  type ResultadoEscritura,
  type ResultadoMarcajes,
  type TipoMarcaje,
} from "@/types/marcajes"
import { nombreCompleto, type AreaConCentro } from "@/types/empleados"
import type { SesionCompleta } from "@/types/auth"
import type { CentroOpcion } from "@/types/usuarios"

/**
 * ACCIONES DE MARCAJES (Guía 1.3).
 *
 * ⭐ Las escrituras NO tocan `marcajes`: la vinculación retroactiva (RN-6) y la
 *    materialización de la evidencia viven en RPC `SECURITY DEFINER`
 *    (`fn_vincular_huerfanas`, `fn_ignorar_huerfanas`). Aquí sólo se valida, se
 *    comprueba el permiso y se traduce el resultado.
 *
 * ⚠️ El número se normaliza `upper(btrim())` igual que la ingesta y el padrón: si el
 *    número de una huérfana no coincide con el del empleado, el vínculo no sirve.
 *
 * ⚠️ Toda lectura corre bajo RLS: un supervisor ve sólo su alcance y un trabajador sólo
 *    lo propio; las huérfanas (sin dueño) sólo son visibles con `editar`.
 */

const RUTA = "/dashboard/marcajes"
const RUTA_EMPLEADOS = "/dashboard/empleados"

const CAMPOS_EMPLEADO =
  "id, numero_empleado, nombre, apellido_paterno, apellido_materno, id_centro, estado, es_archivado"
const CAMPOS_HUERFANA =
  "id_empresa, id_canal, empleado_dispositivo, nombre_dispositivo, checadas, primera, ultima, ultimo_evento_id"
const CAMPOS_CANAL =
  "id, nombre, ultima_sincronizacion, ultimo_latido_en, es_activo, es_archivado"

/** Umbral del latido: el equipo late cada 30 s; más de 2 min es «sin latido» (M12). */
const UMBRAL_LATIDO_MS = 2 * 60 * 1000

type ClienteServidor = Awaited<ReturnType<typeof crearClienteServidor>>

type FilaEmpleadoBase = {
  id: string
  numero_empleado: string
  nombre: string
  apellido_paterno: string
  apellido_materno: string | null
  id_centro: string
  estado: "activo" | "suspendido" | "baja"
  es_archivado: boolean
}

type EmpleadoBase = FilaEmpleadoBase & { nombre_completo: string }

type FilaHuerfana = {
  id_empresa: string
  id_canal: string
  empleado_dispositivo: string
  nombre_dispositivo: string | null
  checadas: number
  primera: string
  ultima: string
  ultimo_evento_id: string
}

type FilaCanal = {
  id: string
  nombre: string
  ultima_sincronizacion: string | null
  ultimo_latido_en: string | null
  es_activo: boolean
  es_archivado: boolean
}

type Base = {
  empleados: EmpleadoBase[]
  centros: CentroOpcion[]
  areas: AreaConCentro[]
  canales: { id: string; nombre: string }[]
  centrosPorId: Map<string, string>
  canalesPorId: Map<string, string>
}

type ChecadaRow = {
  id: string
  empleado_dispositivo: string
  ocurrido_en: string
  nombre_dispositivo: string | null
  estado: "sin_identificar" | "asignada" | "alta_creada" | "ignorada"
  id_marcaje: string | null
  motivo: string | null
}

/** La sesión completa: empresa y permisos. */
async function contexto(
  supabase: ClienteServidor,
): Promise<{ ok: true; sesion: SesionCompleta } | { ok: false; error: string }> {
  const { data, error } = await supabase.rpc("obtener_sesion_completa")

  if (error) {
    console.error("[marcajes] sesión:", error.message)
    return { ok: false, error: error.message }
  }

  const sesion = (data as SesionCompleta | null) ?? null
  if (!sesion) return { ok: false, error: "No se pudo resolver tu sesión." }
  if (!sesion.empresa) {
    return { ok: false, error: "Sólo una cuenta con empresa puede ver Marcajes." }
  }

  return { ok: true, sesion }
}

/** Los motivos de las RPC, en la frase que ve RH. */
function mensajeDeMotivo(motivo: string | null | undefined): string {
  switch (motivo) {
    case "SIN_PERMISO":
      return "Tu rol no opera la bandeja de Marcajes."
    case "EMPLEADO_NO_ENCONTRADO":
      return "Ese empleado ya no existe, está archivado o es de otra empresa."
    case "ORIGEN_INVALIDO":
      return "El origen de la vinculación no es válido."
    case "NUMERO_OBLIGATORIO":
      return "Falta el número que mandó el reloj."
    case "SIN_EMPRESA":
      return "Tu cuenta no tiene empresa."
    case "MOTIVO_OBLIGATORIO":
      return "Escribe el motivo (mínimo 3 caracteres)."
    case "MOTIVO_LARGO":
      return "El motivo admite 200 caracteres como máximo."
    case "CADENA_FUERA_DE_ORDEN":
      return "No se pudo materializar: hay marcajes más nuevos que las checadas pendientes. No se ligó nada."
    default:
      return "No se pudo completar la operación."
  }
}

/** Los errores técnicos que pueden salir de una RPC de este módulo. */
function mensajeDeError(error: { code?: string; message: string }): string {
  if (error.code === "42501" || error.message.toLowerCase().includes("row-level security")) {
    return "Tu rol no puede escribir en Marcajes."
  }
  if (error.code === "P0001" || error.message.includes("CADENA_FUERA_DE_ORDEN")) {
    return mensajeDeMotivo("CADENA_FUERA_DE_ORDEN")
  }
  return "No se pudo guardar. Vuelve a intentar."
}

// ── LECTURAS ──────────────────────────────────────────────────────────────────

/** Empleados, sucursales, áreas y nombres de canal: lo que cruza toda la pantalla. */
async function cargarBase(supabase: ClienteServidor): Promise<ResultadoMarcajes<Base>> {
  const [empleadosRes, centrosRes, areasRes, canalesRes] = await Promise.all([
    supabase.from("empleados").select(CAMPOS_EMPLEADO).order("numero_empleado"),
    supabase.from("centros_trabajo").select("id, nombre").order("nombre"),
    supabase.from("areas").select("id, id_centro, nombre").order("nombre"),
    supabase.from("canales").select("id, nombre").order("nombre"),
  ])

  const fallo = [empleadosRes, centrosRes, areasRes, canalesRes].find((resultado) => resultado.error)
  if (fallo?.error) {
    console.error("[marcajes] base:", fallo.error.message)
    return { ok: false, error: fallo.error.message }
  }

  const empleados: EmpleadoBase[] = ((empleadosRes.data ?? []) as FilaEmpleadoBase[]).map((fila) => ({
    ...fila,
    nombre_completo: nombreCompleto(fila),
  }))
  const centros = (centrosRes.data ?? []) as CentroOpcion[]
  const areas = (areasRes.data ?? []) as AreaConCentro[]
  const canales = (canalesRes.data ?? []) as { id: string; nombre: string }[]

  return {
    ok: true,
    data: {
      empleados,
      centros,
      areas,
      canales,
      centrosPorId: new Map(centros.map((centro) => [centro.id, centro.nombre])),
      canalesPorId: new Map(canales.map((canal) => [canal.id, canal.nombre])),
    },
  }
}

/**
 * Una página del historial. Los filtros que miran al EMPLEADO (texto, sucursal, baja) se
 * resuelven en memoria contra la base ya cargada; los del MARCAJE van a la consulta.
 */
async function consultarMarcajes(
  supabase: ClienteServidor,
  base: Base,
  filtros: FiltrosMarcaje,
  pagina: number,
): Promise<ResultadoMarcajes<{ filas: MarcajeFila[]; total: number }>> {
  const texto = filtros.busqueda.trim().toLowerCase()
  const filtraEmpleados = Boolean(texto || filtros.id_centro || filtros.solo_baja)
  let idsVisibles: string[] | null = null

  if (filtraEmpleados) {
    const filtrados = base.empleados.filter((empleado) => {
      if (texto && !`${empleado.nombre_completo} ${empleado.numero_empleado}`.toLowerCase().includes(texto)) {
        return false
      }
      if (filtros.id_centro && empleado.id_centro !== filtros.id_centro) return false
      if (filtros.solo_baja && empleado.estado !== "baja") return false
      return true
    })

    if (filtrados.length === 0) return { ok: true, data: { filas: [], total: 0 } }
    idsVisibles = filtrados.map((empleado) => empleado.id)
  }

  // México no tiene horario de verano desde 2022: el centro es UTC-6 todo el año. El
  // rango se ancla al día calendario del centro, no al UTC (T14).
  let consulta = supabase
    .from("marcajes")
    .select("id, id_empleado, ocurrido_en, tipo, id_canal", { count: "exact" })

  if (filtros.desde) consulta = consulta.gte("ocurrido_en", `${filtros.desde}T00:00:00-06:00`)
  if (filtros.hasta) consulta = consulta.lte("ocurrido_en", `${filtros.hasta}T23:59:59.999-06:00`)
  if (filtros.tipos.length > 0) consulta = consulta.in("tipo", filtros.tipos)
  if (filtros.id_canal) consulta = consulta.eq("id_canal", filtros.id_canal)
  if (idsVisibles && idsVisibles.length < base.empleados.length) {
    consulta = consulta.in("id_empleado", idsVisibles)
  }

  const inicio = (pagina - 1) * POR_PAGINA_MARCAJES
  const { data, error, count } = await consulta
    .order("ocurrido_en", { ascending: false })
    .range(inicio, inicio + POR_PAGINA_MARCAJES - 1)

  if (error) {
    console.error("[marcajes] listar:", error.message)
    return { ok: false, error: error.message }
  }

  const empleadosPorId = new Map(base.empleados.map((empleado) => [empleado.id, empleado]))
  const filas: MarcajeFila[] = ((data ?? []) as {
    id: string
    id_empleado: string
    ocurrido_en: string
    tipo: TipoMarcaje
    id_canal: string
  }[]).map((fila) => {
    const empleado = empleadosPorId.get(fila.id_empleado)

    return {
      id: fila.id,
      id_empleado: fila.id_empleado,
      numero_empleado: empleado?.numero_empleado ?? "—",
      empleado: empleado?.nombre_completo ?? "—",
      id_centro: empleado?.id_centro ?? "",
      centro_nombre: base.centrosPorId.get(empleado?.id_centro ?? "") ?? "—",
      id_canal: fila.id_canal,
      canal_nombre: base.canalesPorId.get(fila.id_canal) ?? "—",
      ocurrido_en: fila.ocurrido_en,
      tipo: fila.tipo,
      excede_vigencia: empleado?.estado === "baja",
    }
  })

  return { ok: true, data: { filas, total: count ?? 0 } }
}

/** Todo lo que la pantalla necesita, en una sola lectura compuesta. */
export async function cargarPantallaMarcajes(): Promise<ResultadoMarcajes<DatosPantallaMarcajes>> {
  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  const { sesion } = ctx
  if (!tienePermiso(sesion.permisos_acciones, RUTA, "ver")) {
    return { ok: false, error: "Tu rol no tiene acceso a Marcajes." }
  }

  const [baseRes, huerfanasRes, canalRes, patronRes, propuestaRes] = await Promise.all([
    cargarBase(supabase),
    supabase.from("v_huerfanas").select(CAMPOS_HUERFANA).order("ultima", { ascending: false }),
    supabase.from("canales").select(CAMPOS_CANAL).order("nombre"),
    supabase.from("patrones_marcaje").select("id_centro, puntos"),
    supabase.rpc("fn_siguiente_numero_empleado"),
  ])

  if (!baseRes.ok) return baseRes
  const base = baseRes.data

  const fallo = [huerfanasRes, canalRes, patronRes].find((resultado) => resultado.error)
  if (fallo?.error) {
    console.error("[marcajes] pantalla:", fallo.error.message)
    return { ok: false, error: fallo.error.message }
  }

  const filasHuerfana = (huerfanasRes.data ?? []) as FilaHuerfana[]
  const numeros = [...new Set(filasHuerfana.map((fila) => fila.empleado_dispositivo))]

  let eventos: ChecadaRow[] = []
  if (numeros.length > 0) {
    const { data, error } = await supabase
      .from("evento_reloj")
      .select("id, empleado_dispositivo, ocurrido_en, nombre_dispositivo, estado, id_marcaje, motivo")
      .in("empleado_dispositivo", numeros)
      .order("ocurrido_en", { ascending: false })

    if (error) {
      console.error("[marcajes] checadas de la bandeja:", error.message)
      return { ok: false, error: error.message }
    }
    eventos = (data ?? []) as ChecadaRow[]
  }

  const empleadosPorNumero = new Map(
    base.empleados.map((empleado) => [normalizarNumero(empleado.numero_empleado), empleado]),
  )

  const huerfanas: HuerfanaBandeja[] = filasHuerfana.map((fila) => {
    const propias = eventos
      .filter((evento) => evento.empleado_dispositivo === fila.empleado_dispositivo)
      .map((evento) => ({
        id: evento.id,
        ocurrido_en: evento.ocurrido_en,
        nombre_dispositivo: evento.nombre_dispositivo,
        estado: evento.estado,
        id_marcaje: evento.id_marcaje,
        motivo: evento.motivo,
      }))
    const empleado = empleadosPorNumero.get(normalizarNumero(fila.empleado_dispositivo))

    return {
      ...fila,
      total: propias.filter((evento) => evento.estado !== "ignorada").length,
      eventos: propias,
      empleado_existente: empleado
        ? {
            id: empleado.id,
            nombre_completo: empleado.nombre_completo,
            numero_empleado: empleado.numero_empleado,
          }
        : null,
    }
  })

  const canales = (canalRes.data ?? []) as FilaCanal[]
  const activo = canales.find((canal) => canal.es_activo && !canal.es_archivado) ?? null
  const canal: EstadoCanal | null = activo
    ? {
        id: activo.id,
        nombre: activo.nombre,
        ultima_sincronizacion: activo.ultima_sincronizacion,
        ultimo_latido_en: activo.ultimo_latido_en,
        en_linea:
          activo.ultimo_latido_en !== null &&
          Date.now() - new Date(activo.ultimo_latido_en).getTime() <= UMBRAL_LATIDO_MS,
      }
    : null

  const patrones = (patronRes.data ?? []) as { id_centro: string | null; puntos: number }[]
  const patron = {
    empresa: patrones.find((patronFila) => patronFila.id_centro === null)?.puntos ?? PUNTOS_PATRON_DEFECTO,
    overrides: patrones
      .filter((patronFila) => patronFila.id_centro !== null)
      .map((patronFila) => ({ id_centro: patronFila.id_centro as string, puntos: patronFila.puntos })),
  }

  const consulta = await consultarMarcajes(supabase, base, filtrosMarcajeIniciales(), 1)
  if (!consulta.ok) return consulta

  const permisos: PermisosMarcajes = {
    ver: true,
    editar: tienePermiso(sesion.permisos_acciones, RUTA, "editar"),
    crear_empleado: tienePermiso(sesion.permisos_acciones, RUTA_EMPLEADOS, "crear"),
  }

  return {
    ok: true,
    data: {
      marcajes: consulta.data.filas,
      total_marcajes: consulta.data.total,
      huerfanas,
      canal,
      canales: base.canales,
      patron,
      centros: base.centros,
      areas: base.areas,
      permisos,
      propuesta_numero: propuestaRes.error ? "" : ((propuestaRes.data as string | null) ?? ""),
    },
  }
}

/** Una página del historial (paginación en servidor). Contrato para 1.4 · 1.5 · 1.6. */
export async function listarMarcajes(
  filtros: unknown,
  pagina: number,
): Promise<ResultadoMarcajes<{ filas: MarcajeFila[]; total: number }>> {
  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "ver")) {
    return { ok: false, error: "Tu rol no tiene acceso a Marcajes." }
  }

  const entrada = typeof filtros === "object" && filtros !== null ? filtros : {}
  const parseo = filtrosMarcajeSchema.safeParse({ ...entrada, pagina })
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }

  const baseRes = await cargarBase(supabase)
  if (!baseRes.ok) return baseRes

  return consultarMarcajes(supabase, baseRes.data, parseo.data, parseo.data.pagina)
}

/** El marcaje + su evento origen: el valor probatorio del detalle (V8). */
export async function obtenerDetalleMarcaje(id: unknown): Promise<ResultadoMarcajes<DetalleMarcaje>> {
  if (typeof id !== "string" || id.length === 0) {
    return { ok: false, error: "Marcaje inválido." }
  }

  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "ver")) {
    return { ok: false, error: "Tu rol no tiene acceso a Marcajes." }
  }

  const { data, error } = await supabase
    .from("marcajes")
    .select(
      "id, id_empleado, ocurrido_en, tipo, id_canal, marca_dispositivo, recibido_en, huella, huella_previo",
    )
    .eq("id", id)
    .maybeSingle()

  if (error) {
    console.error("[marcajes] detalle:", error.message)
    return { ok: false, error: "No se pudo leer el marcaje." }
  }
  if (!data) return { ok: false, error: "Ese marcaje no existe o tu rol no puede verlo." }

  const fila = data as {
    id: string
    id_empleado: string
    ocurrido_en: string
    tipo: TipoMarcaje
    id_canal: string
    marca_dispositivo: string | null
    recibido_en: string
    huella: string
    huella_previo: string | null
  }

  const [empleadoRes, eventoRes] = await Promise.all([
    supabase
      .from("empleados")
      .select("numero_empleado, nombre, apellido_paterno, apellido_materno, id_centro, estado")
      .eq("id", fila.id_empleado)
      .maybeSingle(),
    supabase
      .from("evento_reloj")
      .select(
        "id, clave, estado, empleado_dispositivo, nombre_dispositivo, ocurrido_en, recibido_en, tipo, crudo, decidido_en, decidido_por, motivo",
      )
      .eq("id_marcaje", fila.id)
      .maybeSingle(),
  ])

  if (empleadoRes.error || eventoRes.error) {
    console.error("[marcajes] detalle:", empleadoRes.error?.message ?? eventoRes.error?.message)
    return { ok: false, error: "No se pudo leer la evidencia del marcaje." }
  }

  const empleado = empleadoRes.data as {
    numero_empleado: string
    nombre: string
    apellido_paterno: string
    apellido_materno: string | null
    id_centro: string
    estado: "activo" | "suspendido" | "baja"
  } | null

  const centroRes = empleado?.id_centro
    ? await supabase.from("centros_trabajo").select("nombre").eq("id", empleado.id_centro).maybeSingle()
    : { data: null }
  const canalRes = await supabase
    .from("canales")
    .select("nombre")
    .eq("id", fila.id_canal)
    .maybeSingle()

  const evidencia = eventoRes.data as {
    id: string
    clave: string
    estado: "sin_identificar" | "asignada" | "alta_creada" | "ignorada"
    empleado_dispositivo: string
    nombre_dispositivo: string | null
    ocurrido_en: string
    recibido_en: string
    tipo: string | null
    crudo: unknown
    decidido_en: string | null
    decidido_por: string | null
    motivo: string | null
  } | null

  return {
    ok: true,
    data: {
      id: fila.id,
      id_empleado: fila.id_empleado,
      numero_empleado: empleado?.numero_empleado ?? "—",
      empleado: empleado ? nombreCompleto(empleado) : "—",
      id_centro: empleado?.id_centro ?? "",
      centro_nombre: (centroRes.data as { nombre?: string } | null)?.nombre ?? "—",
      id_canal: fila.id_canal,
      canal_nombre: (canalRes.data as { nombre?: string } | null)?.nombre ?? "—",
      ocurrido_en: fila.ocurrido_en,
      tipo: fila.tipo,
      excede_vigencia: empleado?.estado === "baja",
      marca_dispositivo: fila.marca_dispositivo,
      recibido_en: fila.recibido_en,
      huella: fila.huella,
      huella_previo: fila.huella_previo,
      evidencia: evidencia
        ? {
            id: evidencia.id,
            clave: evidencia.clave,
            estado: evidencia.estado,
            empleado_dispositivo: evidencia.empleado_dispositivo,
            nombre_dispositivo: evidencia.nombre_dispositivo,
            ocurrido_en: evidencia.ocurrido_en,
            recibido_en: evidencia.recibido_en,
            tipo: evidencia.tipo,
            crudo: evidencia.crudo,
            decidido_en: evidencia.decidido_en,
            decidido_por: evidencia.decidido_por,
            motivo: evidencia.motivo,
          }
        : null,
    },
  }
}

// ── ESCRITURAS ────────────────────────────────────────────────────────────────

/**
 * Ligar las checadas previas de un número y materializar sus marcajes: **una tx**.
 *
 * RN-5: si el número YA está en el padrón, el servidor exige `confirmado`; la UI lo
 * pregunta, pero la comprobación de verdad vive aquí.
 * `origen = 'alta'` resuelve el empleado por número (el alta se crea con el número del
 * reloj); `origen = 'asignar'` usa el `idEmpleado` elegido.
 */
export async function vincularHuerfanas(entrada: unknown): Promise<ResultadoEscritura> {
  const parseo = vincularHuerfanaSchema.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }
  const datos = parseo.data

  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "editar")) {
    return { ok: false, error: "Tu rol no opera la bandeja de Marcajes." }
  }

  let idEmpleado = datos.idEmpleado ?? null

  if (datos.origen === "alta") {
    const empleado = await obtenerEmpleadoPorNumero(datos.numero)
    if (!empleado.ok) return { ok: false, error: empleado.error }
    if (!empleado.data) {
      return {
        ok: false,
        error: `No hay un empleado con el número ${datos.numero}. El alta debe usar el número que manda el reloj.`,
      }
    }
    idEmpleado = empleado.data.id
  } else {
    // RN-5: el número ya existe en el padrón → hace falta confirmar que es esa persona.
    const existente = await obtenerEmpleadoPorNumero(datos.numero)
    if (!existente.ok) return { ok: false, error: existente.error }
    if (existente.data && !datos.confirmado) {
      return {
        ok: false,
        error: `El número ${datos.numero} ya está en el padrón (${existente.data.nombre_completo}). Confirma la vinculación.`,
      }
    }
  }

  if (!idEmpleado) return { ok: false, error: "Elige a quién asignar las checadas." }

  const { data, error } = await supabase.rpc("fn_vincular_huerfanas", {
    p_numero: datos.numero,
    p_id_empleado: idEmpleado,
    p_origen: datos.origen,
  })

  if (error) {
    console.error("[marcajes] vincular:", error.message)
    return { ok: false, error: mensajeDeError(error) }
  }

  const r = data as { ok?: boolean; ligadas?: number; marcajes?: number; motivo?: string } | null
  if (!r?.ok) return { ok: false, error: mensajeDeMotivo(r?.motivo) }

  const ligadas = Number(r.ligadas ?? 0)
  const marcajes = Number(r.marcajes ?? 0)
  const checadas = ligadas === 1 ? "1 checada vinculada" : `${ligadas} checadas vinculadas`
  const materializados = marcajes === 1 ? "1 marcaje materializado" : `${marcajes} marcajes materializados`

  return { ok: true, aviso: `${checadas}; ${materializados}.` }
}

/** Ignorar las checadas sin identificar de un número: estado `ignorada`, no se borra. */
export async function ignorarHuerfanas(entrada: unknown): Promise<ResultadoEscritura> {
  const parseo = ignorarHuerfanaSchema.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }
  const datos = parseo.data

  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "editar")) {
    return { ok: false, error: "Tu rol no opera la bandeja de Marcajes." }
  }

  const { data, error } = await supabase.rpc("fn_ignorar_huerfanas", {
    p_numero: datos.numero,
    p_motivo: datos.motivo,
  })

  if (error) {
    console.error("[marcajes] ignorar:", error.message)
    return { ok: false, error: mensajeDeError(error) }
  }

  const r = data as {
    ok?: boolean
    ignoradas?: number
    marcajes?: number
    motivo?: string
    aviso?: string
  } | null
  if (!r?.ok) return { ok: false, error: mensajeDeMotivo(r?.motivo) }

  const ignoradas = Number(r.ignoradas ?? 0)
  const marcajes = Number(r.marcajes ?? 0)

  if (r.aviso === "CADENA_FUERA_DE_ORDEN") {
    return {
      ok: true,
      aviso: `${ignoradas} checada(s) marcada(s) como ignoradas, pero no se pudo materializar: hay marcajes más nuevos.`,
    }
  }
  if (ignoradas === 0) return { ok: true, aviso: "No había checadas sin identificar para ese número." }

  return {
    ok: true,
    aviso: `${ignoradas} checada${ignoradas === 1 ? "" : "s"} marcada${ignoradas === 1 ? "" : "s"} como ignorada${ignoradas === 1 ? "" : "s"}${
      marcajes > 0 ? `; ${marcajes} marcaje${marcajes === 1 ? "" : "s"} materializado${marcajes === 1 ? "" : "s"}.` : "."
    }`,
  }
}

/**
 * Guardar el patrón de N puntos de la empresa o de una sucursal (override).
 *
 * ⚠️ No hay UPSERT con `onConflict`: los índices únicos de `patrones_marcaje` son
 *    PARCIALES (uno con `id_centro IS NULL`, otro con `id_centro IS NOT NULL`), y
 *    `onConflict` de PostgREST no los reconoce. Se busca la fila y se inserta o actualiza.
 */
export async function guardarPatronMarcaje(entrada: unknown): Promise<ResultadoEscritura> {
  const parseo = patronMarcajeSchema.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }
  const datos = parseo.data

  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "editar")) {
    return { ok: false, error: "Tu rol no puede configurar el patrón de marcaje." }
  }

  const empresaId = ctx.sesion.empresa?.id
  if (!empresaId) return { ok: false, error: "Tu cuenta no tiene empresa." }

  const idCentro = datos.ambito === "sucursal" ? (datos.idCentro ?? null) : null
  if (datos.ambito === "sucursal") {
    if (!idCentro) return { ok: false, error: "Elige la sucursal a la que aplica el patrón." }
    const { data: centro, error: errorCentro } = await supabase
      .from("centros_trabajo")
      .select("id")
      .eq("id", idCentro)
      .maybeSingle()
    if (errorCentro || !centro) {
      return { ok: false, error: "Esa sucursal no existe o no pertenece a tu empresa." }
    }
  }

  let consulta = supabase.from("patrones_marcaje").select("id").eq("id_empresa", empresaId)
  consulta = idCentro ? consulta.eq("id_centro", idCentro) : consulta.is("id_centro", null)
  const { data: existente, error: errorExistente } = await consulta.maybeSingle()

  if (errorExistente) {
    console.error("[marcajes] patrón:", errorExistente.message)
    return { ok: false, error: errorExistente.message }
  }

  if (existente) {
    const { data, error } = await supabase
      .from("patrones_marcaje")
      .update({ puntos: datos.puntos })
      .eq("id", (existente as { id: string }).id)
      .select("id")
    if (error) {
      console.error("[marcajes] patrón:", error.message)
      return { ok: false, error: mensajeDeError(error) }
    }
    if (!data?.[0]) return { ok: false, error: "La base no guardó el cambio: revisa tus permisos." }
  } else {
    const { data, error } = await supabase
      .from("patrones_marcaje")
      .insert({ id_empresa: empresaId, id_centro: idCentro, puntos: datos.puntos })
      .select("id")
    if (error) {
      console.error("[marcajes] patrón:", error.message)
      return { ok: false, error: mensajeDeError(error) }
    }
    if (!data?.[0]) return { ok: false, error: "La base no guardó el patrón: revisa tus permisos." }
  }

  return {
    ok: true,
    aviso: `Patrón de ${datos.puntos} puntos guardado para ${datos.ambito === "empresa" ? "la empresa" : "la sucursal"}. Se aplica a las checadas nuevas y a las pendientes; los marcajes ya materializados no se reclasifican.`,
  }
}

/**
 * Conciliar el padrón del equipo contra `empleados`.
 *
 * **Sólo reporta.** No da de alta ni modifica a nadie: el alta sigue siendo de la 1.1.
 * El archivo es la salida de `scripts/reloj-isapi/leer.mjs padron`; se acepta el texto
 * JSON tal cual (o el objeto ya parseado).
 */
export async function conciliarPadron(archivo: unknown): Promise<ResultadoMarcajes<ConciliacionPadron>> {
  const supabase = await crearClienteServidor()
  const ctx = await contexto(supabase)
  if (!ctx.ok) return ctx

  if (!tienePermiso(ctx.sesion.permisos_acciones, RUTA, "editar")) {
    return { ok: false, error: "Tu rol no puede conciliar el padrón." }
  }

  let bruto: unknown = archivo
  if (typeof archivo === "string") {
    const limpio = archivo.replace(/^\uFEFF/, "").trim()
    if (!limpio) return { ok: false, error: "El archivo está vacío." }
    try {
      bruto = JSON.parse(limpio)
    } catch {
      return { ok: false, error: "El archivo no es un JSON válido." }
    }
  }

  const parseo = padronArchivoSchema.safeParse(bruto)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }

  const { data, error } = await supabase
    .from("empleados")
    .select("id, numero_empleado, nombre, apellido_paterno, apellido_materno")
    .order("numero_empleado")

  if (error) {
    console.error("[marcajes] conciliar:", error.message)
    return { ok: false, error: error.message }
  }

  const app = ((data ?? []) as {
    id: string
    numero_empleado: string
    nombre: string
    apellido_paterno: string
    apellido_materno: string | null
  }[]).map((fila) => ({
    id: fila.id,
    numero_empleado: fila.numero_empleado,
    numero: normalizarNumero(fila.numero_empleado),
    nombre_completo: nombreCompleto(fila),
  }))

  const appPorNumero = new Map(app.map((fila) => [fila.numero, fila]))
  const usuarios = parseo.data.usuarios.map((usuario) => ({
    ...usuario,
    numero: normalizarNumero(usuario.empleado),
  }))
  const equipoPorNumero = new Map(usuarios.map((usuario) => [usuario.numero, usuario]))

  const faltan = usuarios
    .filter((usuario) => !appPorNumero.has(usuario.numero))
    .map((usuario) => ({ empleado: usuario.numero, nombre: usuario.nombre ?? null }))

  const sobran = app
    .filter((fila) => !equipoPorNumero.has(fila.numero))
    .map((fila) => ({
      id: fila.id,
      numero_empleado: fila.numero_empleado,
      nombre_completo: fila.nombre_completo,
    }))

  const nombres_distintos = usuarios.flatMap((usuario) => {
    const fila = appPorNumero.get(usuario.numero)
    if (!fila) return []
    const nombreReloj = (usuario.nombre ?? "").trim()
    if (nombreReloj.toUpperCase() === fila.nombre_completo.trim().toUpperCase()) return []
    return [
      {
        empleado: usuario.numero,
        nombre_reloj: nombreReloj === "" ? null : nombreReloj,
        nombre_app: fila.nombre_completo,
      },
    ]
  })

  return {
    ok: true,
    data: {
      total_archivo: parseo.data.total,
      total_usuarios: usuarios.length,
      completo: parseo.data.total === usuarios.length,
      en_equipo: usuarios.length,
      en_app: app.length,
      faltan,
      sobran,
      nombres_distintos,
    },
  }
}
