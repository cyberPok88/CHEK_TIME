"use server"

import { headers } from "next/headers"
import { crearClienteServidor } from "@/lib/supabase/server"
import {
  DIAS_VIGENCIA_INVITACION,
  type AreaOpcion,
  type CentroOpcion,
  type DatosPantallaUsuarios,
  type EmpleadoOpcion,
  type EstadoInvitacion,
  type EstadoUsuario,
  type InvitacionLista,
  type ResultadoDatos,
  type RolOpcion,
  type UsuarioLista,
} from "@/types/usuarios"
import { enlaceDeInvitacion, generarToken, hashToken, venceEn } from "@/lib/invitaciones"
import {
  archivarSchema,
  cambiarEstadoSchema,
  cambiarRolSchema,
  invitarSchema,
  primerError,
} from "@/lib/validaciones/usuarios"
import type { AlcanceDatos, SesionCompleta } from "@/types/auth"

/**
 * ACCIONES DEL MÓDULO USUARIOS.
 *
 * ⚠️ `id_empresa` NUNCA se recibe por parámetro: se toma de la sesión.
 *
 * ⚠️ La AUTORIZACIÓN no vive aquí: vive en `fn_proteger_columnas_usuario` (M3). Este
 *    archivo sólo evita pedirle a la base algo que va a rechazar.
 */

type FilaUsuario = {
  id: string
  nombre_completo: string
  email: string
  id_rol: string
  id_centro: string | null
  id_area: string | null
  id_empleado: string | null
  alcance_datos: AlcanceDatos | null
  es_activo: boolean
  es_archivado: boolean
  created_at: string
  ultimo_acceso: string | null
}

type FilaInvitacion = {
  id: string
  email: string
  id_rol: string
  id_centro: string | null
  alcance_datos: AlcanceDatos | null
  expira_en: string
  usada_en: string | null
  created_at: string
}

type Cliente = Awaited<ReturnType<typeof crearClienteServidor>>

function estadoDe(fila: FilaUsuario): EstadoUsuario {
  if (fila.es_archivado) return "archivado"
  return fila.es_activo ? "activo" : "inactivo"
}

function estadoDeInvitacion(fila: FilaInvitacion): EstadoInvitacion {
  if (fila.usada_en) return "usada"
  return new Date(fila.expira_en).getTime() < Date.now() ? "vencida" : "vigente"
}

async function origenDelSitio(): Promise<string> {
  const cabeceras = await headers()
  const host = cabeceras.get("host") ?? "localhost:3000"
  const protocolo =
    cabeceras.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https")

  return `${protocolo}://${host}`
}

/**
 * Nadie se opera a sí mismo.
 *
 * ⚠️ En un cambio EN LOTE basta una fila propia para que TODO el UPDATE falle: el
 *    trigger lanza en esa fila y la sentencia entera se revierte.
 */
async function objetivosOperables(
  supabase: Cliente,
  ids: string[],
): Promise<{ ok: true; ids: string[] } | { ok: false; error: string }> {
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return { ok: false, error: "Tu sesión expiró. Vuelve a entrar." }

  const filtrados = ids.filter((id) => id !== user.id)
  if (filtrados.length === 0) {
    return { ok: false, error: "No puedes operar tu propia cuenta." }
  }

  return { ok: true, ids: filtrados }
}

export async function cargarPantallaUsuarios(
  usuarioId: string,
): Promise<ResultadoDatos<DatosPantallaUsuarios>> {
  const supabase = await crearClienteServidor()

  const [usuarios, invitaciones, roles, centros, areas, empleados] = await Promise.all([
    supabase
      .from("usuarios")
      .select(
        "id, nombre_completo, email, id_rol, id_centro, id_area, id_empleado, alcance_datos, es_activo, es_archivado, created_at, ultimo_acceso",
      )
      .order("created_at", { ascending: false }),
    supabase
      .from("invitaciones")
      .select("id, email, id_rol, id_centro, alcance_datos, expira_en, usada_en, created_at")
      .order("created_at", { ascending: false }),
    supabase
      .from("roles")
      .select("id, nombre, clave, alcance_datos, nivel_jerarquico, es_editable")
      .order("nivel_jerarquico"),
    supabase.from("centros_trabajo").select("id, nombre").order("nombre"),
    supabase.from("areas").select("id, nombre").order("nombre"),
    supabase.from("empleados").select("id, nombre, numero_empleado").order("nombre"),
  ])

  const fallo = [usuarios, invitaciones, roles, centros, areas, empleados].find((r) => r.error)
  if (fallo?.error) {
    console.error("[usuarios] lectura:", fallo.error.message)
    return { ok: false, error: fallo.error.message }
  }

  const filasRoles = (roles.data ?? []) as RolOpcion[]
  const rolPorId = new Map(filasRoles.map((rol) => [rol.id, rol]))
  const filasCentros = (centros.data ?? []) as CentroOpcion[]
  const centroPorId = new Map(filasCentros.map((centro) => [centro.id, centro]))
  const filasAreas = (areas.data ?? []) as AreaOpcion[]
  const areaPorId = new Map(filasAreas.map((area) => [area.id, area]))

  const listaUsuarios: UsuarioLista[] = ((usuarios.data ?? []) as FilaUsuario[]).map((fila) => {
    const rol = rolPorId.get(fila.id_rol)

    return {
      id: fila.id,
      nombre_completo: fila.nombre_completo,
      email: fila.email,
      rol_id: fila.id_rol,
      rol_nombre: rol?.nombre ?? "Sin rol",
      rol_clave: rol?.clave ?? "",
      alcance_datos: (fila.alcance_datos ?? rol?.alcance_datos ?? "todos") as AlcanceDatos,
      centro_id: fila.id_centro,
      centro_nombre: fila.id_centro ? (centroPorId.get(fila.id_centro)?.nombre ?? null) : null,
      area_id: fila.id_area,
      area_nombre: fila.id_area ? (areaPorId.get(fila.id_area)?.nombre ?? null) : null,
      empleado_id: fila.id_empleado,
      es_activo: fila.es_activo,
      es_archivado: fila.es_archivado,
      created_at: fila.created_at,
      ultimo_acceso: fila.ultimo_acceso,
      estado: estadoDe(fila),
      es_cuenta_propia: fila.id === usuarioId,
    }
  })

  const listaInvitaciones: InvitacionLista[] = ((invitaciones.data ?? []) as FilaInvitacion[]).map(
    (fila) => ({
      id: fila.id,
      email: fila.email,
      rol_nombre: rolPorId.get(fila.id_rol)?.nombre ?? "Sin rol",
      alcance_datos: fila.alcance_datos,
      centro_nombre: fila.id_centro ? (centroPorId.get(fila.id_centro)?.nombre ?? null) : null,
      expira_en: fila.expira_en,
      usada_en: fila.usada_en,
      created_at: fila.created_at,
      estado: estadoDeInvitacion(fila),
    }),
  )

  return {
    ok: true,
    data: {
      usuarios: listaUsuarios,
      invitaciones: listaInvitaciones,
      roles: filasRoles,
      centros: filasCentros,
      areas: filasAreas,
      empleados: (empleados.data ?? []) as EmpleadoOpcion[],
    },
  }
}

export async function contarUsuariosPorRol(): Promise<ResultadoDatos<Record<string, number>>> {
  const supabase = await crearClienteServidor()
  const { data, error } = await supabase.from("usuarios").select("id_rol")

  if (error) return { ok: false, error: error.message }

  const conteo: Record<string, number> = {}
  for (const fila of (data ?? []) as { id_rol: string }[]) {
    conteo[fila.id_rol] = (conteo[fila.id_rol] ?? 0) + 1
  }

  return { ok: true, data: conteo }
}

export async function invitarUsuario(
  entrada: unknown,
): Promise<ResultadoDatos<{ enlace: string }>> {
  const parseo = invitarSchema.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }

  const supabase = await crearClienteServidor()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: "Tu sesión expiró. Vuelve a entrar." }

  const { data: datosSesion } = await supabase.rpc("obtener_sesion_completa")
  const sesion = (datosSesion as SesionCompleta | null) ?? null
  if (!sesion?.empresa) {
    return { ok: false, error: "Solo una cuenta con empresa puede invitar." }
  }

  const correo = parseo.data.email.toLowerCase()

  const { data: existente } = await supabase
    .from("usuarios")
    .select("id, es_archivado")
    .eq("email", correo)
    .limit(1)

  if (existente && existente.length > 0) {
    return { ok: false, error: "Ya hay una cuenta con ese correo en tu empresa." }
  }

  await supabase.from("invitaciones").delete().eq("email", correo).is("usada_en", null)

  const token = generarToken()

  const { error } = await supabase.from("invitaciones").insert({
    id_empresa: sesion.empresa.id,
    email: correo,
    id_rol: parseo.data.idRol,
    id_centro: parseo.data.idCentro ?? null,
    id_area: parseo.data.idArea ?? null,
    id_empleado: parseo.data.idEmpleado ?? null,
    alcance_datos: parseo.data.alcance,
    token_hash: hashToken(token),
    expira_en: venceEn(DIAS_VIGENCIA_INVITACION),
    invitada_por: user.id,
  })

  if (error) {
    console.error("[usuarios] invitar:", error.message)
    return { ok: false, error: error.message }
  }

  return { ok: true, data: { enlace: enlaceDeInvitacion(token, await origenDelSitio()) } }
}

export async function reenviarInvitacion(id: string): Promise<ResultadoDatos<{ enlace: string }>> {
  const supabase = await crearClienteServidor()

  const { data: fila, error: errorLectura } = await supabase
    .from("invitaciones")
    .select("id, usada_en")
    .eq("id", id)
    .maybeSingle()

  if (errorLectura) return { ok: false, error: errorLectura.message }
  if (!fila) return { ok: false, error: "Esa invitación ya no existe." }
  if (fila.usada_en) return { ok: false, error: "Esa invitación ya se usó: no se puede reenviar." }

  const token = generarToken()

  const { error } = await supabase
    .from("invitaciones")
    .update({ token_hash: hashToken(token), expira_en: venceEn(DIAS_VIGENCIA_INVITACION) })
    .eq("id", id)

  if (error) return { ok: false, error: error.message }

  return { ok: true, data: { enlace: enlaceDeInvitacion(token, await origenDelSitio()) } }
}

export async function revocarInvitacion(id: string): Promise<ResultadoDatos<null>> {
  const supabase = await crearClienteServidor()

  const { error } = await supabase.from("invitaciones").delete().eq("id", id).is("usada_en", null)

  if (error) return { ok: false, error: error.message }

  return { ok: true, data: null }
}

export async function cambiarEstadoUsuario(entrada: unknown): Promise<ResultadoDatos<null>> {
  const parseo = cambiarEstadoSchema.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }

  const supabase = await crearClienteServidor()
  const objetivos = await objetivosOperables(supabase, parseo.data.ids)
  if (!objetivos.ok) return objetivos

  // ⚠️ `.select("id")` no es decorativo: con RLS, un UPDATE que no coincide con ninguna
  //    fila devuelve CERO filas SIN error. Sin esto la pantalla diría «guardado» sin
  //    haber cambiado nada.
  const { data, error } = await supabase
    .from("usuarios")
    .update({ es_activo: parseo.data.activo })
    .in("id", objetivos.ids)
    .select("id")

  if (error) return { ok: false, error: error.message }
  if (!data || data.length === 0) {
    return { ok: false, error: "No se actualizó ninguna cuenta. ¿Tu rol conserva el permiso de edición?" }
  }

  return { ok: true, data: null }
}

export async function archivarUsuario(entrada: unknown): Promise<ResultadoDatos<null>> {
  const parseo = archivarSchema.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }

  const supabase = await crearClienteServidor()
  const objetivos = await objetivosOperables(supabase, parseo.data.ids)
  if (!objetivos.ok) return objetivos

  const { data, error } = await supabase
    .from("usuarios")
    .update({
      es_archivado: parseo.data.archivar,
      archivado_en: parseo.data.archivar ? new Date().toISOString() : null,
    })
    .in("id", objetivos.ids)
    .select("id")

  if (error) return { ok: false, error: error.message }
  if (!data || data.length === 0) {
    return { ok: false, error: "No se actualizó ninguna cuenta. ¿Tu rol conserva el permiso de edición?" }
  }

  return { ok: true, data: null }
}

export async function cambiarRolUsuario(entrada: unknown): Promise<ResultadoDatos<null>> {
  const parseo = cambiarRolSchema.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }

  const supabase = await crearClienteServidor()
  const objetivos = await objetivosOperables(supabase, parseo.data.ids)
  if (!objetivos.ok) return objetivos

  // El trigger comprueba además que el rol destino sea de la MISMA empresa: sin eso se
  // podría asignar el rol de plataforma `superadmin`, que es es_sistema e ineditable.
  const { data, error } = await supabase
    .from("usuarios")
    .update({ id_rol: parseo.data.idRol })
    .in("id", objetivos.ids)
    .select("id")

  if (error) return { ok: false, error: error.message }
  if (!data || data.length === 0) {
    return { ok: false, error: "No se actualizó ninguna cuenta. ¿Tu rol conserva el permiso de edición?" }
  }

  return { ok: true, data: null }
}
