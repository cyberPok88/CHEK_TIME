"use server"

import { puedeVer, tienePermiso } from "@/lib/rbac"
import { crearClienteServidor } from "@/lib/supabase/server"
import { contarUsuariosPorRol } from "@/lib/actions/usuarios"
import { primerError, permisosRolSchema, rolCrearSchema } from "@/lib/validaciones/roles"
import {
  FILTROS_ROL_VACIOS,
  ORDEN_ACCIONES,
  esRolBlindado,
  filtrarRoles,
  type AccionCatalogo,
  type AccionClave,
  type ArbolPermisos,
  type DatosPantallaRoles,
  type FiltrosRol,
  type GrupoArbol,
  type MapaPermisos,
  type RolLista,
} from "@/types/roles"
import type { AlcanceDatos, SesionCompleta } from "@/types/auth"
import type { ResultadoDatos } from "@/types/usuarios"

/**
 * LECTURAS, ALTA, MATRIZ, DUPLICADO Y BORRADO DEL MÓDULO ROLES — bajo RLS.
 *
 * ⚠️ `id_empresa` NO viaja por parámetro: la política, la RPC y las lecturas lo resuelven con
 *    la sesión. Un `id_empresa` de formulario es escritura cruzada entre empresas (D9).
 *
 * ⚠️ La MATRIZ se escribe SIEMPRE por `guardar_permisos_rol` (M9), y restablecer y duplicar son
 *    el MISMO camino. El ALTA (Parte 3) es la única escritura que no pasa por una RPC: es UN
 *    insert de UNA fila, atómico por definición, y no toca la matriz.
 *
 * ⚠️ El BORRADO es UN delete de UNA fila: la matriz y las invitaciones vigentes se van por
 *    `ON DELETE CASCADE` y las cuentas lo impiden por `ON DELETE RESTRICT` (medido, 0.10 P5).
 */

/** El `href` del módulo: el guard, las políticas y las RPC hablan de esta ruta. */
const RUTA = "/dashboard/seguridad"

/** El cliente de servidor, ya resuelto: los helpers lo reciben, no lo crean otra vez. */
type ClienteServidor = Awaited<ReturnType<typeof crearClienteServidor>>

type FilaRol = {
  id: string
  clave: string
  nombre: string
  descripcion: string | null
  alcance_datos: AlcanceDatos | null
  nivel_jerarquico: number
  es_sistema: boolean
  es_editable: boolean
}

/** La forma cruda que devuelve PostgREST con el embed `modulos`. */
type FilaArbol = {
  id: string
  href: string
  nombre: string
  orden: number
  modulos: { id: string; nombre: string; orden: number }
}

type FilaAccion = {
  clave: string
  nombre: string
  es_peligrosa: boolean
}

type FilaPermiso = {
  href: string
  accion: string
}

/** Lo mínimo de una hermana para decidir si la clave está libre. */
type FilaClave = {
  id: string
  clave: string
  nombre: string
}

/** El rol tal como lo VE la empresa: el suyo o uno de plataforma (`id_empresa` NULL). */
type FilaRolVisible = {
  id: string
  clave: string
  nombre: string
  id_empresa: string | null
  es_sistema: boolean
  es_editable: boolean
}

/** Lo que viaja a `guardar_permisos_rol`: la MISMA forma que `MapaPermisos`, sin transformar. */
type PayloadPermiso = {
  href: string
  acciones: string[]
}

/**
 * El mensaje del choque de claves, UNO solo para los dos caminos.
 *
 * Lo usan el pre-chequeo (para nombrar el rol que ya la tiene) y el `23505` (para la carrera
 * entre dos pestañas). Dos textos distintos para el mismo choque harían que la persona creyera
 * que la regla cambió entre un intento y el siguiente.
 */
function mensajeClaveOcupada(clave: string, nombre: string): string {
  return `Ya hay un rol con la clave «${clave}» (${nombre}). La clave no se repite y no se puede cambiar después: escribe otra.`
}

/**
 * EL GUARD DE ESCRITURA DEL MÓDULO — sesión, empresa y `editar`, en un solo sitio.
 *
 * ⚠️ Es lo que exige `roles_escritura` y las dos políticas de permisos. La UI se gatea con el
 *    mismo permiso: la pantalla no pide uno que la base no exija.
 *
 * ⚠️ La action se puede llamar sin pasar por la pantalla: el guard de la UI no es la puerta.
 */
async function exigirEdicion(supabase: ClienteServidor): Promise<ResultadoDatos<{ id_empresa: string }>> {
  const { data, error } = await supabase.rpc("obtener_sesion_completa")

  if (error) {
    console.error("[roles] sesión:", error.message)
    return { ok: false, error: error.message }
  }

  const sesion = (data as SesionCompleta | null) ?? null
  if (!sesion) return { ok: false, error: "No se pudo resolver tu sesión." }

  if (!sesion.empresa) {
    return { ok: false, error: "Sólo una cuenta con empresa puede administrar los permisos." }
  }

  if (!tienePermiso(sesion.permisos_acciones, RUTA, "editar")) {
    return { ok: false, error: "Tu rol no tiene el permiso de edición en esta pantalla." }
  }

  return { ok: true, data: { id_empresa: sesion.empresa.id } }
}

/**
 * El rol que la empresa PUEDE VER, buscado por clave.
 *
 * ⚠️ Se busca en lo que `roles_select` deja ver: el rol de la empresa o el de plataforma
 *    (`id_empresa` NULL). Filtrar sólo por empresa haría que `superadmin` respondiera «no existe
 *    en tu empresa» sobre un rol que la persona está viendo en la lista.
 *
 * ⚠️ El orden prefiere la fila PROPIA: si una empresa tuviera su propio `superadmin` (la 0.10 no
 *    lo permite, pero la base sí), se opera el suyo y no el de plataforma.
 */
async function buscarRolVisible(
  supabase: ClienteServidor,
  clave: string,
): Promise<ResultadoDatos<FilaRolVisible>> {
  const { data, error } = await supabase
    .from("roles")
    .select("id, clave, nombre, id_empresa, es_sistema, es_editable")
    .eq("clave", clave)
    .order("id_empresa", { ascending: true, nullsFirst: false })
    .limit(1)
    .maybeSingle()

  if (error) {
    console.error("[roles] rol:", error.message)
    return { ok: false, error: error.message }
  }

  if (!data) return { ok: false, error: `El rol «${clave}» no existe en tu empresa.` }

  return { ok: true, data: data as FilaRolVisible }
}

/**
 * De `href`/`accion` a la matriz en memoria, descartando acciones ajenas al catálogo.
 *
 * ⚠️ UN cuerpo para las tres lecturas de matriz (`obtenerMatrizRol`, `restablecerPermisosRol` y
 *    `duplicarRol`): dos copias de este bucle son dos oportunidades de que una ruta se pierda.
 */
function mapaDesdeFilas(filas: readonly FilaPermiso[]): MapaPermisos {
  const conocidas = new Set<string>(ORDEN_ACCIONES)
  const mapa: MapaPermisos = {}

  for (const fila of filas) {
    if (!conocidas.has(fila.accion)) continue

    const accion = fila.accion as AccionClave
    const acciones = mapa[fila.href] ?? []

    if (!acciones.includes(accion)) mapa[fila.href] = [...acciones, accion]
  }

  return mapa
}

/**
 * De la matriz en memoria al payload de la RPC, con la puerta de `ver` aplicada OTRA VEZ.
 *
 * El panel ya descarta las rutas sin `ver`, pero la action se puede llamar sin el panel. La base
 * las descarta igual (G6); filtrarlas aquí es no pedirle a la base que repita una regla escrita.
 */
function aPayloadPermisos(mapa: MapaPermisos): PayloadPermiso[] {
  return Object.entries(mapa)
    .filter(([, acciones]) => acciones.includes("ver"))
    .map(([href, acciones]) => ({ href, acciones: [...acciones] }))
}

/**
 * Agrupa las 13 rutas por módulo, en el orden del menú.
 *
 * ⚠️ Primero se ORDENA y después se agrupa: el `Map` conserva el orden de inserción, así
 *    que el resultado sale con los módulos en su orden y las rutas dentro de cada uno.
 *    Confiar en el `order` de PostgREST deja las filas intercaladas.
 */
function agruparArbol(filas: readonly FilaArbol[]): ArbolPermisos {
  const ordenadas = [...filas].sort(
    (a, b) => a.modulos.orden - b.modulos.orden || a.orden - b.orden,
  )

  const grupos = new Map<string, GrupoArbol>()

  for (const fila of ordenadas) {
    const existente = grupos.get(fila.modulos.id)

    if (existente) {
      existente.rutas.push({
        id_submodulo: fila.id,
        href: fila.href,
        nombre: fila.nombre,
        orden: fila.orden,
      })
      continue
    }

    grupos.set(fila.modulos.id, {
      id_modulo: fila.modulos.id,
      modulo: fila.modulos.nombre,
      rutas: [
        {
          id_submodulo: fila.id,
          href: fila.href,
          nombre: fila.nombre,
          orden: fila.orden,
        },
      ],
    })
  }

  return [...grupos.values()]
}

/**
 * Deja las 8 acciones en el orden de columnas del editor y descarta claves ajenas.
 *
 * La tabla las devuelve alfabéticas (aprobar, borrar, cerrar…). Ese orden no es el de la
 * rejilla: `ver` tiene que ir primero, porque es el interruptor maestro (D6).
 */
function ordenarAcciones(filas: readonly FilaAccion[]): AccionCatalogo[] {
  const conocidas = new Set<string>(ORDEN_ACCIONES)

  return filas
    .filter((fila) => conocidas.has(fila.clave))
    .map((fila) => ({
      clave: fila.clave as AccionClave,
      nombre: fila.nombre,
      es_peligrosa: fila.es_peligrosa,
    }))
    .sort((a, b) => ORDEN_ACCIONES.indexOf(a.clave) - ORDEN_ACCIONES.indexOf(b.clave))
}

/**
 * Los roles de la empresa con su número de cuentas.
 *
 * El conteo es el guard del borrado (R6): `usuarios.id_rol` es RESTRICT, así que el mensaje
 * tiene que decir CUÁNTAS cuentas son antes de que la base lo rechace.
 */
export async function listarRoles(filtros?: FiltrosRol): Promise<ResultadoDatos<RolLista[]>> {
  const supabase = await crearClienteServidor()

  const [roles, conteo] = await Promise.all([
    supabase
      .from("roles")
      .select("id, clave, nombre, descripcion, alcance_datos, nivel_jerarquico, es_sistema, es_editable")
      .order("nivel_jerarquico")
      .order("nombre"),
    contarUsuariosPorRol(),
  ])

  if (roles.error) {
    console.error("[roles] lectura:", roles.error.message)
    return { ok: false, error: roles.error.message }
  }

  if (!conteo.ok) {
    console.error("[roles] conteo:", conteo.error)
    return { ok: false, error: conteo.error }
  }

  const lista: RolLista[] = ((roles.data ?? []) as FilaRol[]).map((fila) => ({
    id: fila.id,
    clave: fila.clave,
    nombre: fila.nombre,
    descripcion: fila.descripcion,
    es_sistema: fila.es_sistema,
    es_editable: fila.es_editable,
    alcance_datos: (fila.alcance_datos ?? "todos") as AlcanceDatos,
    nivel_jerarquico: fila.nivel_jerarquico,
    cuentas: conteo.data[fila.id] ?? 0,
  }))

  return { ok: true, data: filtrarRoles(lista, filtros ?? FILTROS_ROL_VACIOS) }
}

/**
 * Todo lo que la pestaña necesita, en una sola lectura.
 *
 * ⚠️ El árbol trae las 13 rutas SIN filtrar por `estado_desarrollo`: son el producto
 *    completo y el guard decide. Filtrar por estado dejaría UNA fila de trece (D10).
 */
export async function cargarPantallaRoles(): Promise<ResultadoDatos<DatosPantallaRoles>> {
  const supabase = await crearClienteServidor()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return { ok: false, error: "Tu sesión expiró. Vuelve a entrar." }

  const [sesionRpc, roles, arbol, catalogo] = await Promise.all([
    supabase.rpc("obtener_sesion_completa"),
    listarRoles(FILTROS_ROL_VACIOS),
    supabase.from("submodulos").select("id, href, nombre, orden, modulos!inner(id, nombre, orden)"),
    supabase.from("acciones").select("clave, nombre, es_peligrosa"),
  ])

  if (sesionRpc.error) {
    console.error("[roles] sesión:", sesionRpc.error.message)
    return { ok: false, error: sesionRpc.error.message }
  }

  const sesion = (sesionRpc.data as SesionCompleta | null) ?? null
  if (!sesion) return { ok: false, error: "No se pudo resolver tu sesión." }

  // El layout de la 0.7 ya negó la ruta; esto es la misma negativa sobre la action, que
  // se puede llamar sin pasar por la pantalla. Sin permiso se RUIDE: un arreglo vacío
  // fingiría «no hay roles» y nadie sabría que fue el guard.
  if (!puedeVer(sesion, RUTA)) {
    return { ok: false, error: "Tu rol no tiene permiso para ver los roles de la empresa." }
  }

  if (!roles.ok) return roles

  if (arbol.error) {
    console.error("[roles] árbol:", arbol.error.message)
    return { ok: false, error: arbol.error.message }
  }

  if (catalogo.error) {
    console.error("[roles] acciones:", catalogo.error.message)
    return { ok: false, error: catalogo.error.message }
  }

  return {
    ok: true,
    data: {
      identidad: {
        usuario_id: sesion.usuario_id,
        nombre: sesion.nombre,
        rol_clave: sesion.rol.clave,
      },
      permisos: {
        puede_editar: tienePermiso(sesion.permisos_acciones, RUTA, "editar"),
      },
      roles: roles.data,
      arbol: agruparArbol((arbol.data ?? []) as unknown as FilaArbol[]),
      acciones: ordenarAcciones((catalogo.data ?? []) as FilaAccion[]),
    },
  }
}

/**
 * La matriz de UN rol, en `href`/`accion`.
 *
 * La RPC (`fn_permisos_rol`, M10) resuelve el rol por la empresa de la SESIÓN y la clave:
 * aquí no hay `id_empresa` ni `id_rol` que mandar. `stable` + `security definer` la dejan
 * leer sin depender de que el llamante vea las tres tablas.
 */
export async function obtenerMatrizRol(clave: string): Promise<ResultadoDatos<MapaPermisos>> {
  const limpia = clave.trim().toLowerCase()
  if (!limpia) return { ok: false, error: "Falta la clave del rol." }

  const supabase = await crearClienteServidor()

  const { data, error } = await supabase.rpc("fn_permisos_rol", { p_clave_rol: limpia })

  if (error) {
    console.error("[roles] matriz:", error.message)
    return { ok: false, error: error.message }
  }

  return { ok: true, data: mapaDesdeFilas((data ?? []) as FilaPermiso[]) }
}

/**
 * ALTA DE UN ROL PROPIO — la primera escritura del módulo.
 *
 * ⚠️ `id_empresa` sale de la SESIÓN, nunca del formulario (D9). Sin empresa no hay rol: el
 *    superadmin tiene `id_empresa` NULL y no administra roles de nadie.
 *
 * ⚠️ Nace `es_sistema = false` y `es_editable = true`. Es exactamente lo que
 *    `esRolBlindado()` lee como «Propio»: un rol nuevo es editable POR CONSTRUCCIÓN, no por
 *    una decisión de la UI (D11).
 *
 * ⚠️ NO escribe la matriz. Un rol nuevo nace sin permisos y su panel lo dice con la franja
 *    «Este rol no tiene ningún permiso». Crear con permisos es DUPLICAR (Parte 5).
 */
export async function crearRol(entrada: unknown): Promise<ResultadoDatos<RolLista>> {
  const parseo = rolCrearSchema.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }

  const supabase = await crearClienteServidor()

  const { data: datosSesion, error: errorSesion } = await supabase.rpc("obtener_sesion_completa")

  if (errorSesion) {
    console.error("[roles] alta, sesión:", errorSesion.message)
    return { ok: false, error: errorSesion.message }
  }

  const sesion = (datosSesion as SesionCompleta | null) ?? null

  if (!sesion) return { ok: false, error: "No se pudo resolver tu sesión." }

  if (!sesion.empresa) {
    return { ok: false, error: "Sólo una cuenta con empresa puede crear roles." }
  }

  // El guard de la pantalla, re-verificado aquí: la action se puede llamar sin pasar por ella.
  if (!tienePermiso(sesion.permisos_acciones, RUTA, "editar")) {
    return { ok: false, error: "Tu rol no tiene el permiso de edición en esta pantalla." }
  }

  // La lista es corta (decenas de roles). Comparar en memoria evita `ilike`, donde el `_`
  // de la clave sería un comodín y `rh_` «coincidiría» con `rh1`.
  const { data: claves, error: errorClaves } = await supabase
    .from("roles")
    .select("id, clave, nombre")

  if (errorClaves) {
    console.error("[roles] alta, claves:", errorClaves.message)
    return { ok: false, error: errorClaves.message }
  }

  const repetida = ((claves ?? []) as FilaClave[]).find(
    (fila) => fila.clave.trim().toLowerCase() === parseo.data.clave,
  )

  if (repetida) return { ok: false, error: mensajeClaveOcupada(repetida.clave, repetida.nombre) }

  const { data, error } = await supabase
    .from("roles")
    .insert({
      // ⚠️ De la SESIÓN. `roles_escritura` compara este campo con `obtener_empresa_usuario()`.
      id_empresa: sesion.empresa.id,
      clave: parseo.data.clave,
      nombre: parseo.data.nombre,
      descripcion: parseo.data.descripcion,
      alcance_datos: parseo.data.alcance_datos,
      es_sistema: false,
      es_editable: true,
    })
    .select("id, clave, nombre, descripcion, alcance_datos, nivel_jerarquico, es_sistema, es_editable")
    .single()

  if (error) {
    // 23505 = unique_violation de `ux_roles_empresa_clave`: otra pestaña ganó la carrera
    // entre el pre-chequeo y este INSERT. Se traduce al MISMO mensaje, no al de Postgres.
    if (error.code === "23505") {
      return { ok: false, error: mensajeClaveOcupada(parseo.data.clave, parseo.data.nombre) }
    }

    // 42501 = `roles_escritura` rechazó la fila (empresa o permiso).
    if (error.code === "42501") {
      return { ok: false, error: "La base rechazó el alta: tu rol no tiene el permiso de edición en esta pantalla." }
    }

    console.error("[roles] alta:", error.message)
    return { ok: false, error: error.message }
  }

  if (!data) {
    return { ok: false, error: "La base no devolvió el rol creado. Vuelve a leer la lista." }
  }

  const creado = data as FilaRol

  return {
    ok: true,
    data: {
      id: creado.id,
      clave: creado.clave,
      nombre: creado.nombre,
      descripcion: creado.descripcion,
      es_sistema: creado.es_sistema,
      es_editable: creado.es_editable,
      alcance_datos: (creado.alcance_datos ?? "todos") as AlcanceDatos,
      nivel_jerarquico: creado.nivel_jerarquico,
      // Un rol que acaba de nacer no lo usa nadie. Es un hecho, no una consulta.
      cuentas: 0,
    },
  }
}

/**
 * GUARDAR LA MATRIZ DE UN ROL — la única puerta de escritura (R2).
 *
 * ⚠️ La matriz entra por `guardar_permisos_rol` (M9): ella valida el permiso (G1), acota el rol
 *    a la empresa de la sesión (G3), rechaza los blindados (G4), exige que cada `href` y cada
 *    acción existan (G5) y descarta la ruta sin `ver` (G6). Aquí no se escribe ni una fila de
 *    `permisos_*`.
 *
 * ⚠️ El `alcance_datos` es una COLUMNA del rol: la RPC no lo toca porque su firma es
 *    `(clave, jsonb)`. Se escribe DESPUÉS, para que un fallo tardío pueda decir la verdad.
 */
export async function guardarPermisosRol(entrada: unknown): Promise<ResultadoDatos<null>> {
  const parseo = permisosRolSchema.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }

  const supabase = await crearClienteServidor()
  const contexto = await exigirEdicion(supabase)
  if (!contexto.ok) return contexto

  // R1 también en la action: la ruta sin `ver` no viaja. El panel ya la descarta, pero la
  // action se puede llamar sin el panel — y la base la tiraría igual (G6). Filtrar aquí es
  // no pedirle a la base que repita una regla que ya está escrita arriba.
  const permisos = parseo.data.permisos
    .filter((item) => item.acciones.includes("ver"))
    .map((item) => ({ href: item.href, acciones: [...item.acciones] }))

  const { error: errorMatriz } = await supabase.rpc("guardar_permisos_rol", {
    p_clave_rol: parseo.data.clave,
    p_permisos: permisos,
  })

  if (errorMatriz) {
    console.error("[roles] guardar matriz:", errorMatriz.message)
    return { ok: false, error: errorMatriz.message }
  }

  // ⚠️ `.select("id")` no es decorativo: con RLS, un UPDATE que no coincide con ninguna fila
  //    devuelve CERO filas SIN error. Sin esto el panel diría «guardado» sin haber guardado
  //    el alcance.
  const { data: filas, error: errorAlcance } = await supabase
    .from("roles")
    .update({ alcance_datos: parseo.data.alcance_datos })
    .eq("id_empresa", contexto.data.id_empresa)
    .eq("clave", parseo.data.clave)
    .select("id")

  if (errorAlcance) {
    console.error("[roles] alcance:", errorAlcance.message)
    return {
      ok: false,
      error: `Los permisos se guardaron, pero el alcance no: ${errorAlcance.message}`,
    }
  }

  if (!filas || filas.length === 0) {
    return {
      ok: false,
      error: "Los permisos se guardaron, pero el alcance no: la base no actualizó ninguna fila.",
    }
  }

  return { ok: true, data: null }
}

/**
 * RESTABLECER UN ROL A SU SEMILLA (R3) — el MISMO camino de escritura.
 *
 * ⚠️ La semilla NO se escribe en TypeScript: se pide a `fn_matriz_permisos` (la de la 0.4) y se
 *    manda como payload a `guardar_permisos_rol`. Es el defecto que la referencia pagó caro
 *    —duplicar la matriz en el cliente y quedarse con 4 rutas inexistentes—.
 *
 * ⚠️ NO toca el alcance: la semilla son permisos, y el alcance es una decisión de la empresa.
 */
export async function restablecerPermisosRol(clave: string): Promise<ResultadoDatos<MapaPermisos>> {
  const limpia = clave.trim().toLowerCase()
  if (!limpia) return { ok: false, error: "Falta la clave del rol." }

  const supabase = await crearClienteServidor()
  const contexto = await exigirEdicion(supabase)
  if (!contexto.ok) return contexto

  const { data, error } = await supabase.rpc("fn_matriz_permisos", { p_rol: limpia })

  if (error) {
    console.error("[roles] semilla:", error.message)
    return { ok: false, error: error.message }
  }

  const semilla = mapaDesdeFilas((data ?? []) as FilaPermiso[])

  if (Object.keys(semilla).length === 0) {
    return {
      ok: false,
      error: `La semilla del rol «${limpia}» está vacía: no hay nada a qué restablecer.`,
    }
  }

  // UNA sola puerta de escritura (R2). Restablecer no es una excepción.
  const { error: errorGuardar } = await supabase.rpc("guardar_permisos_rol", {
    p_clave_rol: limpia,
    p_permisos: aPayloadPermisos(semilla),
  })

  if (errorGuardar) {
    console.error("[roles] restablecer:", errorGuardar.message)
    return { ok: false, error: errorGuardar.message }
  }

  return { ok: true, data: semilla }
}

/**
 * DUPLICAR UN ROL — la salida para personalizar un blindado (D11).
 *
 * ⚠️ Duplicar NO reimplementa el alta: la LLAMA. Mismo Zod, misma comprobación de clave, mismo
 *    mapeo de `23505`/`42501` y mismo guard. Dos copias del alta serían dos oportunidades de
 *    que el clon nazca con reglas distintas que el original.
 *
 * ⚠️ Un rol de PLATAFORMA no se duplica: sus filas de permiso tienen `id_empresa` NULL y
 *    `fn_permisos_rol` acota por empresa, así que el clon nacería VACÍO. La promesa de D11 se
 *    cumple con `administrador`, que es de la empresa, está blindado y trae la misma matriz.
 *
 * ⚠️ La matriz del clon entra por `guardar_permisos_rol` (R2). Si falla, el rol existe sin
 *    permisos y el mensaje lo dice con esas palabras: no se finge un duplicado completo.
 */
export async function duplicarRol(origen: string, entrada: unknown): Promise<ResultadoDatos<RolLista>> {
  const limpia = origen.trim().toLowerCase()
  if (!limpia) return { ok: false, error: "Falta la clave del rol que se duplica." }

  const parseo = rolCrearSchema.safeParse(entrada)
  if (!parseo.success) return { ok: false, error: primerError(parseo.error) }

  const supabase = await crearClienteServidor()

  const fuente = await buscarRolVisible(supabase, limpia)
  if (!fuente.ok) return fuente

  if (fuente.data.id_empresa === null) {
    return {
      ok: false,
      error: `«${fuente.data.nombre}» es un rol de la plataforma: su matriz no pertenece a tu empresa. Duplica «Administrador», que trae los mismos permisos.`,
    }
  }

  // La matriz del origen, con el mismo alcance de empresa que el panel.
  const { data: filasPermiso, error: errorMatriz } = await supabase.rpc("fn_permisos_rol", {
    p_clave_rol: limpia,
  })

  if (errorMatriz) {
    console.error("[roles] duplicar, matriz:", errorMatriz.message)
    return { ok: false, error: errorMatriz.message }
  }

  const matriz = mapaDesdeFilas((filasPermiso ?? []) as FilaPermiso[])

  // El alta, con TODAS sus reglas: clave libre, Zod y `es_sistema`/`es_editable` del clon.
  const creado = await crearRol(parseo.data)
  if (!creado.ok) return creado

  if (Object.keys(matriz).length > 0) {
    const { error: errorCopia } = await supabase.rpc("guardar_permisos_rol", {
      p_clave_rol: creado.data.clave,
      p_permisos: aPayloadPermisos(matriz),
    })

    if (errorCopia) {
      console.error("[roles] duplicar, copia:", errorCopia.message)
      return {
        ok: false,
        error: `El rol «${creado.data.nombre}» se creó, pero sus permisos no se copiaron: ${errorCopia.message}`,
      }
    }
  }

  return { ok: true, data: creado.data }
}

/**
 * ELIMINAR UN ROL — con el número en la mano (R6).
 *
 * ⚠️ Cuenta ANTES de borrar: la FK de `usuarios` es RESTRICT y el mensaje tiene que decir
 *    CUÁNTAS cuentas son, no el nombre de un constraint.
 *
 * ⚠️ NO borra `permisos_acciones` ni `permisos_navegacion`: sus FK son `ON DELETE CASCADE`
 *    (medido). Y las invitaciones vigentes también se van en cascada: la UI lo avisa.
 *
 * ⚠️ Rechaza los roles de plataforma y los blindados. La política NO comprueba `es_editable`
 *    (hallazgo de la Parte 4) y este borrado no pasa por la RPC (G4): aquí el rechazo es la
 *    única guarda que queda.
 */
export async function eliminarRol(clave: string): Promise<ResultadoDatos<null>> {
  const limpia = clave.trim().toLowerCase()
  if (!limpia) return { ok: false, error: "Falta la clave del rol." }

  const supabase = await crearClienteServidor()
  const contexto = await exigirEdicion(supabase)
  if (!contexto.ok) return contexto

  const fuente = await buscarRolVisible(supabase, limpia)
  if (!fuente.ok) return fuente

  if (fuente.data.id_empresa === null) {
    return { ok: false, error: `«${fuente.data.nombre}» es un rol de la plataforma: no se puede eliminar.` }
  }

  if (esRolBlindado(fuente.data)) {
    return {
      ok: false,
      error: `«${fuente.data.nombre}» está blindado: los roles de fábrica no se eliminan, se duplican.`,
    }
  }

  const conteo = await contarUsuariosPorRol()
  if (!conteo.ok) return { ok: false, error: conteo.error }

  const cuentas = conteo.data[fuente.data.id] ?? 0

  if (cuentas > 0) {
    return {
      ok: false,
      error:
        cuentas === 1
          ? `«${fuente.data.nombre}» lo usa 1 cuenta. Reasígnala antes de eliminarlo.`
          : `«${fuente.data.nombre}» lo usan ${cuentas} cuentas. Reasígnalas antes de eliminarlo.`,
    }
  }

  // ⚠️ `.select("id")`: con RLS, un DELETE que no coincide con ninguna fila devuelve CERO
  //    sin error. Sin esto el toast diría «eliminado» sobre un rol que sigue en la lista.
  const { data, error } = await supabase
    .from("roles")
    .delete()
    .eq("id", fuente.data.id)
    .eq("id_empresa", contexto.data.id_empresa)
    .select("id")

  if (error) {
    // 23503 = foreign_key_violation: alguien asignó el rol entre el conteo y el DELETE.
    if (error.code === "23503") {
      return {
        ok: false,
        error: "Alguien asignó este rol mientras lo eliminabas. Reasigna esas cuentas y vuelve a intentarlo.",
      }
    }

    console.error("[roles] eliminar:", error.message)
    return { ok: false, error: error.message }
  }

  if (!data || data.length === 0) {
    return {
      ok: false,
      error: "La base no eliminó el rol. ¿Tu rol conserva el permiso de edición?",
    }
  }

  return { ok: true, data: null }
}
