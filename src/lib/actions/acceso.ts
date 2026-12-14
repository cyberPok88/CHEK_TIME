"use server"

import { headers } from "next/headers"
import { crearClienteAdmin } from "@/lib/supabase/admin"
import { crearClienteServidor } from "@/lib/supabase/server"
import { tienePermiso } from "@/lib/rbac"
import {
  esquemaCambiarCorreo,
  esquemaEnlaceRecuperacion,
  esquemaRecuperar,
  esquemaRestablecer,
  primerError,
} from "@/lib/validaciones/acceso"
import type { SesionCompleta } from "@/types/auth"

/**
 * ACCIONES DEL FLUJO DE ACCESO (Guía 0.11).
 *
 * ⚠️ El AUTOSERVICIO no devuelve enlaces. `generateLink` existe y se usa, pero sólo en
 *    la action de administración: exponerlo en la pantalla pública sería un secuestro
 *    de cuentas con dos clics — cualquiera escribe el correo de otra persona.
 *
 * ⚠️ La respuesta del autoservicio es la MISMA exista o no la cuenta: este formulario
 *    no puede servir para averiguar quién tiene cuenta en la empresa.
 *
 * ⚠️ Ninguna lanza: un throw en una Server Action llega al cliente como un error de
 *    serialización genérico y en el log no queda nada útil.
 */

type ClienteServidor = Awaited<ReturnType<typeof crearClienteServidor>>

/** El `href` del módulo: el guard de las acciones de administración. */
const RUTA = "/dashboard/seguridad"

/** Lo que devuelven estas actions: un aviso para la persona, o un error. */
export type ResultadoAviso = { ok: true; aviso: string } | { ok: false; error: string }

/** El enlace que un administrador entrega a mano. */
export type ResultadoEnlace = { ok: true; enlace: string } | { ok: false; error: string }

/**
 * A dónde vuelve el enlace. Se toma del header `origin` y no de una variable de
 * entorno: funciona igual en localhost y en el dominio real. La URL tiene que estar
 * en la `uri_allow_list` del proyecto (`GUIAS/11/docs/correo.md` §3).
 */
async function origenDelSitio(): Promise<string> {
  const cabeceras = await headers()
  return cabeceras.get("origin") ?? "http://localhost:3000"
}

/**
 * EL GUARD DE LAS ACCIONES DE ADMINISTRACIÓN — sesión, empresa y `editar`.
 *
 * ⚠️ Es el MISMO permiso que exige la política de `usuarios`, y el mismo que usa la
 *    pantalla de seguridad. La action se puede llamar sin pasar por la pantalla.
 */
async function exigirEdicion(
  supabase: ClienteServidor,
): Promise<{ ok: true; sesion: SesionCompleta } | { ok: false; error: string }> {
  const { data, error } = await supabase.rpc("obtener_sesion_completa")

  if (error) {
    console.error("[acceso] sesión:", error.message)
    return { ok: false, error: error.message }
  }

  const sesion = (data as SesionCompleta | null) ?? null
  if (!sesion) return { ok: false, error: "No se pudo resolver tu sesión." }

  if (!sesion.empresa) {
    return { ok: false, error: "Sólo una cuenta con empresa puede administrar cuentas." }
  }

  if (!tienePermiso(sesion.permisos_acciones, RUTA, "editar")) {
    return { ok: false, error: "Tu rol no tiene el permiso de edición en esta pantalla." }
  }

  return { ok: true, sesion }
}

/** El aviso del camino feliz del autoservicio. No dice si el correo tiene cuenta. */
const AVISO_ENVIADO =
  "Si ese correo tiene cuenta, te llegará un enlace para elegir una contraseña nueva. Revisa también el correo no deseado."

export async function solicitarRecuperacionAction(entrada: unknown): Promise<ResultadoAviso> {
  const parseo = esquemaRecuperar.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }

  const supabase = await crearClienteServidor()

  const { error } = await supabase.auth.resetPasswordForEmail(parseo.data.email, {
    // `destino=reset` lo lee /auth/confirmar para mandar a la pantalla de la contraseña
    // nueva en vez de al panel.
    redirectTo: `${await origenDelSitio()}/auth/confirmar?destino=reset`,
  })

  if (error) {
    console.error("[acceso] resetPasswordForEmail:", error.message)

    const m = error.message.toLowerCase()

    // El buzón del proyecto está saturado (el integrado manda 2–4 por hora). Se dice la
    // verdad de la SALIDA —un administrador puede generar el enlace— y no se revela si
    // ese correo tiene cuenta.
    if (m.includes("rate limit") || m.includes("only request this after")) {
      return {
        ok: true,
        aviso:
          "El servicio de correo está saturado en este momento. Pide a un administrador que te genere un enlace desde tu ficha.",
      }
    }
  }

  return { ok: true, aviso: AVISO_ENVIADO }
}

export async function restablecerPasswordAction(entrada: unknown): Promise<ResultadoAviso> {
  const parseo = esquemaRestablecer.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }

  const supabase = await crearClienteServidor()

  // ⚠️ La prueba de identidad es la SESIÓN que dejó el enlace. Sin ella no se puede
  //    cambiar la contraseña de nadie: no hay token que mandar por parámetro.
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { ok: false, error: "El enlace ya no sirve o venció. Pide uno nuevo." }
  }

  const { error } = await supabase.auth.updateUser({ password: parseo.data.password })

  if (error) {
    console.error("[acceso] updateUser:", error.message)

    const m = error.message.toLowerCase()
    if (m.includes("same")) {
      return { ok: false, error: "Esa es la contraseña que ya tienes. Elige otra." }
    }
    if (m.includes("password")) {
      return { ok: false, error: "La contraseña no cumple la política de seguridad." }
    }

    return { ok: false, error: "No se pudo cambiar la contraseña. Pide un enlace nuevo." }
  }

  return { ok: true, aviso: "Contraseña actualizada. Entrando a tu panel…" }
}

/**
 * CAMBIAR EL CORREO DE UNA CUENTA (E3) — lo hace un administrador, desde la ficha.
 *
 * ⚠️ El correo vive en DOS sitios: `auth.users.email` (con el que se entra) y el espejo
 *    `usuarios.email` (el que usan la lista, la búsqueda y la invitación). Se escriben
 *    los dos y el mensaje dice **cuál** falló: dejarlos desincronizados es peor que no
 *    cambiarlo.
 *
 * ⚠️ Se aplica en el acto y queda confirmado: la llave de servicio NO pasa por la doble
 *    confirmación de GoTrue. Eso es una decisión, no un descuido: el administrador de la
 *    empresa responde por el buzón de su gente, igual que responde por su rol.
 */
export async function cambiarCorreoAction(entrada: unknown): Promise<ResultadoAviso> {
  const parseo = esquemaCambiarCorreo.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }

  const supabase = await crearClienteServidor()
  const contexto = await exigirEdicion(supabase)
  if (!contexto.ok) return contexto

  if (parseo.data.id === contexto.sesion.usuario_id) {
    return {
      ok: false,
      error: "Tu propio correo no se cambia desde aquí: pídeselo a otro administrador.",
    }
  }

  const { data: cuenta, error: errorCuenta } = await supabase
    .from("usuarios")
    .select("id, email")
    .eq("id", parseo.data.id)
    .maybeSingle()

  if (errorCuenta) return { ok: false, error: errorCuenta.message }
  if (!cuenta) return { ok: false, error: "Esa cuenta no es de tu empresa." }
  if (cuenta.email === parseo.data.email) return { ok: false, error: "Ese ya es su correo." }

  const { data: repetido } = await supabase
    .from("usuarios")
    .select("id")
    .eq("email", parseo.data.email)
    .limit(1)

  if (repetido && repetido.length > 0) {
    return { ok: false, error: "Ese correo ya tiene cuenta en tu empresa." }
  }

  // 1 · el correo de verdad: con éste se entra.
  const admin = crearClienteAdmin()
  const { error: errorAuth } = await admin.auth.admin.updateUserById(parseo.data.id, {
    email: parseo.data.email,
    email_confirm: true,
  })

  if (errorAuth) {
    console.error("[acceso] cambiar correo (auth):", errorAuth.message)
    if (/already|registered|exists/i.test(errorAuth.message)) {
      return { ok: false, error: "Ese correo ya está registrado en ChekTime." }
    }
    return { ok: false, error: "No se pudo cambiar el correo del acceso. Intenta de nuevo." }
  }

  // 2 · el espejo: `.select("id")` porque con RLS un UPDATE sin coincidencias no da error.
  const { data: filas, error: errorEspejo } = await supabase
    .from("usuarios")
    .update({ email: parseo.data.email })
    .eq("id", parseo.data.id)
    .select("id")

  if (errorEspejo) {
    return {
      ok: false,
      error: `El correo se cambió en el acceso, pero la ficha no se actualizó: ${errorEspejo.message}`,
    }
  }

  if (!filas || filas.length === 0) {
    return {
      ok: false,
      error: "El correo se cambió en el acceso, pero la ficha no se actualizó: la base no actualizó ninguna fila.",
    }
  }

  return {
    ok: true,
    aviso: `Correo actualizado a ${parseo.data.email}. Esa persona ya entra con él.`,
  }
}

/**
 * GENERAR UN ENLACE DE RECUPERACIÓN PARA UNA CUENTA — la salida de soporte.
 *
 * ⚠️ Es la ÚNICA acción que devuelve un enlace, y sólo la alcanza un administrador con
 *    `editar` sobre una cuenta **que no es la suya**. Con eso el poder es el mismo que ya
 *    tiene (cambiar el rol, desactivar la cuenta): no se lo damos de más — se lo damos
 *    **con rastro en el log**, que es lo que hoy no existía.
 *
 * ⚠️ El enlace se muestra UNA vez y no se guarda: es una credencial.
 */
export async function generarEnlaceRecuperacionAction(entrada: unknown): Promise<ResultadoEnlace> {
  const parseo = esquemaEnlaceRecuperacion.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }

  const supabase = await crearClienteServidor()
  const contexto = await exigirEdicion(supabase)
  if (!contexto.ok) return contexto

  if (parseo.data.id === contexto.sesion.usuario_id) {
    return {
      ok: false,
      error: "Tu propio enlace no se genera aquí: usa «Recuperar tu contraseña» en el acceso.",
    }
  }

  const { data: cuenta, error: errorCuenta } = await supabase
    .from("usuarios")
    .select("id, email")
    .eq("id", parseo.data.id)
    .maybeSingle()

  if (errorCuenta) return { ok: false, error: errorCuenta.message }
  if (!cuenta) return { ok: false, error: "Esa cuenta no es de tu empresa." }

  const admin = crearClienteAdmin()
  const { data, error } = await admin.auth.admin.generateLink({
    type: "recovery",
    email: cuenta.email,
    options: { redirectTo: `${await origenDelSitio()}/auth/confirmar?destino=reset` },
  })

  if (error || !data?.properties?.action_link) {
    console.error("[acceso] generateLink:", error?.message ?? "sin action_link")
    return { ok: false, error: "No se pudo generar el enlace. Intenta de nuevo." }
  }

  console.log(
    `[acceso] enlace de recuperación generado por ${contexto.sesion.usuario_id} para la cuenta ${cuenta.id}`,
  )

  return { ok: true, enlace: data.properties.action_link }
}
