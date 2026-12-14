"use server"

import { headers } from "next/headers"
import { crearClienteServidor } from "@/lib/supabase/server"
import { crearClienteAdmin } from "@/lib/supabase/admin"
import {
  esquemaAltaEmpresa,
  esquemaInvitacion,
  esquemaLogin,
  esquemaRegistro,
  primerError,
} from "@/lib/validaciones/auth"
import type {
  InvitacionPublica,
  ResultadoAccion,
  ResultadoInvitacion,
  SesionCompleta,
} from "@/types/auth"

/**
 * SERVER ACTIONS DE AUTENTICACION
 *
 * ⚠️ El alta por INVITACIÓN la hace el SERVIDOR con la llave de servicio, no signUp():
 *    con "Confirm email" encendido, signUp() manda un correo y el servicio integrado
 *    responde 429, con lo que el alta falla entera. La invitación es la prueba del
 *    correo. (MEJORA 13 Dic 2026 · declarada en la Guía 0.9, Parte 5)
 *
 * Todas devuelven un resultado tipado y NINGUNA lanza. Un throw en una Server
 * Action llega al cliente como un error de serializacion generico: el usuario
 * ve "algo salio mal" y en el log no queda nada util.
 */

type ClienteServidor = Awaited<ReturnType<typeof crearClienteServidor>>

function mensajeDeAuth(mensaje: string): string {
  const m = mensaje.toLowerCase()
  if (m.includes("invalid login credentials")) return "Correo o contraseña incorrectos."
  if (m.includes("email not confirmed")) return "Todavía no confirmas tu correo. Revisa tu bandeja."
  if (m.includes("already registered")) return "Ese correo ya tiene cuenta. Inicia sesión."
  // ⚠️ Son DOS limites distintos y el usuario necesita saber cual le toco:
  //   over_email_send_rate_limit  -> el proyecto se quedo sin CORREOS de la hora
  //                                  (el SMTP integrado del plan gratuito envia
  //                                  muy pocos). No se arregla esperando 15 s.
  //   "only request this after N" -> proteccion antiabuso por tiempo. Y este
  //                                  texto NO contiene "rate limit" ni "too many".
  // Medido el 13 dic 2026 con un usuario real.
  if (m.includes("email rate limit")) {
    return "Se alcanzó el límite de correos del proyecto. Espera una hora o configura tu propio servidor de correo."
  }
  if (m.includes("rate limit") || m.includes("too many") || m.includes("only request this after")) {
    return "Espera unos segundos y vuelve a intentar: los registros seguidos se limitan."
  }
  if (m.includes("password")) return "La contraseña no cumple la política de seguridad."
  return "No se pudo completar la operación. Intenta de nuevo."
}

function mensajeDeAlta(mensaje: string): string {
  const m = mensaje.toLowerCase()
  if (m.includes("ya pertenece a una empresa")) return "Esta cuenta ya está dada de alta en una empresa."
  if (m.includes("ya existe una empresa con el rfc")) return "Ya existe una empresa registrada con ese RFC."
  if (m.includes("sesion")) return "Tu sesión expiró. Vuelve a entrar."
  return mensaje || "No se pudo crear la empresa."
}

/** Traduce el motivo que devuelve la base. */
function mensajeDeInvitacion(motivo?: string): string {
  switch (motivo) {
    case "USADA":
      return "Esta invitación ya se usó. Pide una nueva a tu administrador."
    case "VENCIDA":
      return "Esta invitación venció. Pide una nueva a tu administrador."
    case "TOKEN_INVALIDO":
      return "El enlace de la invitación está incompleto. Cópialo entero del correo."
    default:
      return "No encontramos esa invitación. Revisa el enlace o pide una nueva."
  }
}

/**
 * A donde vuelve el enlace del correo. Se toma del header `origin` del request
 * y NO de una variable de entorno: asi funciona igual en localhost y en el
 * dominio real, sin una configuracion mas que se pueda olvidar.
 *
 * ⚠️ La URL tiene que estar en la `uri_allow_list` del proyecto, o Supabase la
 * rechaza y devuelve al site_url.
 */
async function origenDelSitio(): Promise<string> {
  const cabeceras = await headers()
  return cabeceras.get("origin") ?? "http://localhost:3000"
}

async function leerSesion(supabase: ClienteServidor): Promise<SesionCompleta | null> {
  const { data, error } = await supabase.rpc("obtener_sesion_completa")
  if (error) {
    console.error("[auth] obtener_sesion_completa:", error.message)
    return null
  }
  return (data as SesionCompleta | null) ?? null
}

/**
 * Deja la marca de la ULTIMA ENTRADA (Guía 0.11 · E4).
 *
 * ⚠️ Best-effort (A5): la sesión ya es válida y esta fecha es de cortesía. Si falla,
 *    se registra en el log y el login NO se tumba — un dato informativo no puede
 *    dejar a nadie fuera del sistema.
 *
 * ⚠️ Va con la SESIÓN del usuario, no con la llave de servicio: `usuarios_escritura`
 *    permite `id = auth.uid()` y `fn_proteger_columnas_usuario` NO protege
 *    `ultimo_acceso` (medido el 13 dic 2026). Por eso no hace falta RPC ni migración.
 *
 * ⚠️ `.select("id")` no es decorativo: con RLS, un UPDATE que no coincide con ninguna
 *    fila devuelve CERO filas SIN error, y el registro quedaría mintiendo.
 */
async function registrarAcceso(supabase: ClienteServidor): Promise<void> {
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return

  const { data, error } = await supabase
    .from("usuarios")
    .update({ ultimo_acceso: new Date().toISOString() })
    .eq("id", user.id)
    .select("id")

  if (error) {
    console.error("[auth] ultimo_acceso:", error.message)
    return
  }

  if (!data || data.length === 0) {
    console.error("[auth] ultimo_acceso: la política no actualizó ninguna fila")
  }
}

/**
 * ENTRAR — operacion ATOMICA.
 *
 * signInWithPassword y la lectura de la sesion van en la MISMA accion. Si se
 * separaran, el navegador tendria que procesar la cookie antes de que la
 * segunda llamada verificara la sesion, y esa segunda llamada puede salir SIN
 * cookie y fallar con "no hay sesion".
 */
export async function iniciarSesionAction(entrada: unknown): Promise<ResultadoAccion> {
  const parseo = esquemaLogin.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }

  const supabase = await crearClienteServidor()
  const { error } = await supabase.auth.signInWithPassword(parseo.data)

  if (error) {
    console.error("[auth] signInWithPassword:", error.message)
    return { ok: false, error: mensajeDeAuth(error.message) }
  }

  await registrarAcceso(supabase)

  return { ok: true, sesion: await leerSesion(supabase) }
}

export async function cerrarSesionAction(): Promise<ResultadoAccion> {
  const supabase = await crearClienteServidor()
  const { error } = await supabase.auth.signOut()
  if (error) {
    console.error("[auth] signOut:", error.message)
    return { ok: false, error: "No se pudo cerrar la sesión." }
  }
  return { ok: true }
}

/**
 * REHIDRATAR.
 *
 * ⚠️ getUser() y NO getSession(): en el servidor el token tiene que validarse
 * contra Auth. getSession() lee la cookie sin preguntar, asi que una cookie
 * bien firmada de un usuario ya borrado pasaria como sesion valida.
 */
export async function rehidratarSesionAction(): Promise<ResultadoAccion> {
  const supabase = await crearClienteServidor()
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()

  if (error || !user) {
    if (error) {
      console.error("[auth] getUser:", error.message)
      await supabase.auth.signOut()
    }
    return { ok: false, error: "Tu sesión expiró. Vuelve a entrar.", codigo: "SIN_SESION" }
  }

  return { ok: true, sesion: await leerSesion(supabase) }
}

/**
 * CREAR CUENTA.
 *
 * ⚠️ CONTRATO LITERAL: la clave de la metadata se llama "nombre_completo".
 * El trigger fn_crear_perfil_usuario lee raw_user_meta_data ->> 'nombre_completo'
 * y cae a split_part(email, '@', 1). Si aqui se mandara `nombre`, el perfil
 * quedaria guardado con el alias del correo como nombre real, PARA SIEMPRE y
 * sin un solo error visible: TypeScript no valida las claves de options.data.
 */
export async function registrarseAction(entrada: unknown): Promise<ResultadoAccion> {
  const parseo = esquemaRegistro.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }

  const supabase = await crearClienteServidor()
  const { data, error } = await supabase.auth.signUp({
    email: parseo.data.email,
    password: parseo.data.password,
    options: {
      data: { nombre_completo: parseo.data.nombreCompleto },
      // El enlace del correo vuelve AQUI, no a la raiz: la raiz redirige al
      // login y se perderia el codigo de confirmacion.
      emailRedirectTo: `${await origenDelSitio()}/auth/confirmar`,
    },
  })

  if (error) {
    console.error("[auth] signUp:", error.message)
    return { ok: false, error: mensajeDeAuth(error.message) }
  }

  if (!data.session) return { ok: true, destino: "confirmar" }

  const sesion = await leerSesion(supabase)

  // Si ya tiene perfil es que HABIA una invitacion vigente para su correo y el
  // trigger se la consumio: entra a la empresa que lo invito, no crea una.
  return { ok: true, sesion, destino: sesion ? "dashboard" : "onboarding" }
}

/**
 * ALTA DE EMPRESA.
 *
 * La RPC se llama con la SESION del usuario: la funcion se autovalida con
 * auth.uid() y comprueba que la cuenta no tenga perfil todavia. No hace falta
 * service_role en ningun punto.
 */
export async function provisionarEmpresaAction(entrada: unknown): Promise<ResultadoAccion> {
  const parseo = esquemaAltaEmpresa.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }

  const supabase = await crearClienteServidor()
  const { error } = await supabase.rpc("fn_provisionar_empresa", {
    p_razon_social: parseo.data.razonSocial,
    p_rfc: parseo.data.rfc,
    p_nombre_centro: parseo.data.nombreCentro,
    p_zona_horaria: parseo.data.zonaHoraria,
  })

  if (error) {
    console.error("[auth] fn_provisionar_empresa:", error.message, error.code)
    return { ok: false, error: mensajeDeAlta(error.message), codigo: error.code }
  }

  return { ok: true, sesion: await leerSesion(supabase), destino: "dashboard" }
}

/**
 * CONSULTAR UNA INVITACION por su token — la pantalla, ANTES de pedir la
 * contrasena.
 *
 * ⚠️ No usa service_role: llama a fn_consultar_invitacion(), que es
 * SECURITY DEFINER y la ejecuta `anon` a proposito. El token es la credencial.
 */
export async function consultarInvitacionAction(token: string): Promise<ResultadoInvitacion> {
  if (typeof token !== "string" || token.length < 20) {
    return { ok: false, error: mensajeDeInvitacion("TOKEN_INVALIDO") }
  }

  const supabase = await crearClienteServidor()
  const { data, error } = await supabase.rpc("fn_consultar_invitacion", { p_token: token })

  if (error) {
    console.error("[auth] fn_consultar_invitacion:", error.message)
    return { ok: false, error: "No se pudo revisar la invitación. Intenta de nuevo." }
  }

  const invitacion = data as InvitacionPublica
  if (!invitacion?.valida) {
    return { ok: false, error: mensajeDeInvitacion(invitacion?.motivo) }
  }

  return { ok: true, invitacion }
}

/**
 * ACEPTAR LA INVITACION.
 *
 * El correo NO se pide: viene de la invitacion. Si se pidiera, el usuario
 * podria cambiarlo y el trigger buscaria una invitacion para otro correo.
 * Despues del signUp, el trigger crea el perfil con la empresa y el rol de la
 * invitacion y la marca usada.
 */
export async function aceptarInvitacionAction(entrada: unknown): Promise<ResultadoAccion> {
  const parseo = esquemaInvitacion.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }

  const consulta = await consultarInvitacionAction(parseo.data.token)
  if (!consulta.ok) return { ok: false, error: consulta.error }

  const email = consulta.invitacion.email
  if (!email) return { ok: false, error: mensajeDeInvitacion("NO_EXISTE") }

  // ── El alta la hace el SERVIDOR, no el correo ────────────────────────────
  // ⚠️ Con "Confirm email" encendido, signUp() intenta mandar un correo; con el
  //    servicio de correo integrado de Supabase eso topa con un límite (429) y el alta
  //    FALLA ENTERA. Medido: over_email_send_rate_limit.
  //
  // La invitación ya es la prueba del correo: se crea la cuenta CONFIRMADA con la llave
  // de servicio, usando el correo de la INVITACIÓN —nunca el del formulario—, y sólo
  // después de validar el token (líneas de arriba).
  const admin = crearClienteAdmin()

  const { error: errorAlta } = await admin.auth.admin.createUser({
    email,
    password: parseo.data.password,
    email_confirm: true,
    user_metadata: { nombre_completo: parseo.data.nombreCompleto },
  })

  if (errorAlta) {
    // El correo ya tiene cuenta: no se toca. Darle la contraseña que escribió aquí
    // permitiría a quien tenga el enlace apropiarse de una cuenta existente.
    if (/already|registered|exists/i.test(errorAlta.message)) {
      return {
        ok: false,
        error: "Ese correo ya tiene una cuenta. Entra con ella o pide una invitación nueva.",
      }
    }

    console.error("[auth] alta (invitacion):", errorAlta.message)
    return { ok: false, error: mensajeDeAuth(errorAlta.message) }
  }

  // ── La cuenta existe y está confirmada: se entra con la contraseña recién elegida ──
  const supabase = await crearClienteServidor()
  const acceso = await supabase.auth.signInWithPassword({
    email,
    password: parseo.data.password,
  })

  if (acceso.error) {
    console.error("[auth] signIn (invitacion):", acceso.error.message)
    return { ok: false, error: mensajeDeAuth(acceso.error.message) }
  }

  await registrarAcceso(supabase)

  const sesion = await leerSesion(supabase)

  // Si el trigger no creo perfil, la invitacion se consumio o vencio entre la
  // consulta y el registro. Se dice, en vez de dejar al usuario en /onboarding
  // creyendo que tiene que crear una empresa.
  if (!sesion) {
    return { ok: false, error: "Tu invitación ya no es válida. Pide una nueva." }
  }

  return { ok: true, sesion, destino: "dashboard" }
}