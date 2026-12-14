"use client"

import { useEffect, useMemo, useState } from "react"
import { AlertTriangle, Lock } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { ConfirmDialog } from "@/components/data-table/confirm-dialog"
import { Pildora } from "@/components/data-table/celdas/pildora"
import { Casilla } from "@/components/seguridad/casilla"
import {
  guardarPermisosRol,
  obtenerMatrizRol,
  restablecerPermisosRol,
} from "@/lib/actions/roles"
import { ALCANCES } from "@/types/usuarios"
import {
  ORDEN_ACCIONES,
  TEXTO_TIPO,
  TONO_TIPO,
  esRolBlindado,
  type AccionCatalogo,
  type AccionClave,
  type ArbolPermisos,
  type FilaMatriz,
  type MapaPermisos,
  type RolLista,
  type TipoRol,
} from "@/types/roles"
import type { AlcanceDatos } from "@/types/auth"
import { cn } from "@/lib/utils"

/**
 * EL PANEL DE PERMISOS — la matriz del rol, EDITABLE.
 *
 * ⚠️ Se monta ENCIMA de la lista, no la sustituye: cerrarlo no pierde filtros ni página.
 *
 * ⚠️ Se edita un BORRADOR, no lo leído: `original` es la referencia y `borrador` lo que la
 *    persona está armando. Descartar devuelve el borrador al original sin releer nada.
 *
 * ⚠️ `ver` es la PUERTA (D6): encenderlo deja la ruta con «ver» y nada más; apagarlo borra la
 *    ruta entera del borrador. Es `R1` al pie de la letra —sin `ver`, las otras siete no
 *    existen— y es lo que la RPC haría igual al guardar.
 *
 * ⚠️ Los roles blindados y quien no tiene `editar` ven el panel en SÓLO LECTURA: mismas 13
 *    filas, cero botones que escriban. Es la misma pieza con `editable = false`.
 */

/** Una fila del árbol ya cruzada con la matriz: el grupo es el módulo. */
type GrupoMatriz = { id_modulo: string; modulo: string; filas: FilaMatriz[] }

/** El texto que apaga una fila: es el motivo de las 7 casillas y la nota de la fila. */
const MOTIVO_SIN_VER = "Marca Ver para habilitar las acciones"

/** Lo que se lee en la fila de una ruta sin `ver` cuando el panel es de sólo lectura. */
const MOTIVO_SIN_ACCESO = "Sin acceso a esta pantalla"

/** El `select` del alcance: 32 px, radio 7, 12.5 px y 9 px de padding, como el mockup. */
const CLASE_SELECT =
  "h-8 min-w-[176px] rounded-[7px] border border-border bg-surface px-[9px] text-[12.5px] text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"

/** La etiqueta del alcance: 10 px en mayúsculas, la del mockup. */
const ETIQUETA_CAMPO = "text-[10px] font-semibold uppercase tracking-[0.06em] text-muted-foreground"

/** Una copia del mapa: el borrador NO puede compartir los arreglos con el original. */
function clonarMapa(mapa: MapaPermisos): MapaPermisos {
  return Object.fromEntries(
    Object.entries(mapa).map(([href, acciones]) => [href, [...acciones]]),
  )
}

/** Las acciones de una ruta, en el orden de las columnas. */
function ordenarClaves(claves: readonly AccionClave[]): AccionClave[] {
  return [...claves].sort((a, b) => ORDEN_ACCIONES.indexOf(a) - ORDEN_ACCIONES.indexOf(b))
}

/**
 * EL TEXTO DEL PIE SUCIO — dice QUÉ cambió, no sólo que hay cambios.
 *
 * Devuelve "" cuando no hay nada que guardar, y ése es el ÚNICO criterio de «sucio» del panel:
 * de aquí salen el botón Guardar habilitado, la barra ámbar y la frase. Un booleano aparte
 * sería una segunda verdad que puede contradecir a la barra.
 */
function resumenCambios({
  original,
  borrador,
  alcance,
  alcanceOriginal,
  arbol,
  acciones,
}: {
  original: MapaPermisos | null
  borrador: MapaPermisos
  alcance: AlcanceDatos
  alcanceOriginal: AlcanceDatos
  arbol: ArbolPermisos
  acciones: readonly AccionCatalogo[]
}): string {
  if (original === null) return ""

  const rutas = new Map<string, string>()
  for (const grupo of arbol) {
    for (const ruta of grupo.rutas) rutas.set(ruta.href, ruta.nombre)
  }

  const nombres = new Map<string, string>(
    acciones.map((accion) => [accion.clave, accion.nombre] as const),
  )

  const altas: string[] = []
  const bajas: string[] = []

  for (const href of new Set([...Object.keys(original), ...Object.keys(borrador)])) {
    const antes = original[href] ?? []
    const ahora = borrador[href] ?? []
    const ruta = rutas.get(href) ?? href

    for (const accion of ORDEN_ACCIONES) {
      const estaba = antes.includes(accion)
      const esta = ahora.includes(accion)
      if (estaba === esta) continue

      const celda = `${ruta} › ${nombres.get(accion) ?? accion}`
      if (esta) altas.push(celda)
      else bajas.push(celda)
    }
  }

  const cambioAlcance = alcance !== alcanceOriginal
  const total = altas.length + bajas.length

  if (total === 0) return cambioAlcance ? "el alcance del rol" : ""

  if (total === 1) {
    const una = altas.length === 1 ? `1 casilla nueva: ${altas[0]}` : `1 casilla menos: ${bajas[0]}`
    return cambioAlcance ? `${una} y el alcance` : una
  }

  const primeras = [...altas, ...bajas].slice(0, 2).join(", ")
  const detalle = `${total} cambios: ${primeras}${total > 2 ? "…" : ""}`
  return cambioAlcance ? `${detalle} y el alcance` : detalle
}

export function PanelPermisos({
  rol,
  abierto,
  arbol,
  acciones,
  puedeEditar,
  onCerrar,
  onGuardado,
}: {
  /** La fila que se abrió. `null` = no hay panel. */
  rol: RolLista | null
  abierto: boolean
  /** Las 13 rutas agrupadas por módulo, del loader de la pestaña. */
  arbol: ArbolPermisos
  /** Las 8 acciones en el orden de las columnas, del loader de la pestaña. */
  acciones: AccionCatalogo[]
  /** El permiso de escritura del módulo (`editar`), resuelto en el servidor. */
  puedeEditar: boolean
  onCerrar: () => void
  /** Se llama tras guardar o restablecer: la lista de atrás tiene que releer. */
  onGuardado: () => void
}) {
  const [original, setOriginal] = useState<MapaPermisos | null>(null)
  const [borrador, setBorrador] = useState<MapaPermisos>({})
  const [alcanceOriginal, setAlcanceOriginal] = useState<AlcanceDatos>("todos")
  const [alcance, setAlcance] = useState<AlcanceDatos>("todos")
  const [error, setError] = useState("")
  const [ocupado, setOcupado] = useState<"guardar" | "restablecer" | null>(null)
  const [confirmarRestablecer, setConfirmarRestablecer] = useState(false)
  // Sube sólo para volver a pedir la matriz. No es estado de edición.
  const [intento, setIntento] = useState(0)

  const clave = rol?.clave ?? ""

  // `original === null` sin error ES el estado de carga. Un booleano aparte sería una segunda
  // verdad que puede quedarse en `true` después de un fallo.
  const leyendo = original === null && error === ""

  useEffect(() => {
    if (!abierto || clave === "") return

    // Si la clave cambia mientras la respuesta viaja, la respuesta vieja se descarta: pintar
    // la matriz de otro rol es peor que esperar.
    let vigente = true

    const leer = async () => {
      setOriginal(null)
      setBorrador({})
      setError("")

      const resultado = await obtenerMatrizRol(clave)
      if (!vigente) return

      if (!resultado.ok) {
        setError(resultado.error)
        return
      }

      setOriginal(resultado.data)
      setBorrador(clonarMapa(resultado.data))
    }

    void leer()

    return () => {
      vigente = false
    }
  }, [abierto, clave, intento])

  // El alcance arranca del rol y se resincroniza si la base cambia el dato (un refresco de la
  // lista). Se depende del VALOR, no del objeto: el objeto cambia de identidad en cada render.
  const alcanceDelRol = rol?.alcance_datos ?? "todos"

  useEffect(() => {
    if (!abierto) return
    setAlcanceOriginal(alcanceDelRol)
    setAlcance(alcanceDelRol)
  }, [abierto, alcanceDelRol])

  // El velo y el `Cerrar` se descubren; Escape es el tercer camino y el único que no se ve.
  useEffect(() => {
    if (!abierto) return

    const alTeclear = (evento: KeyboardEvent) => {
      // No cierra mientras escribe: perder de vista un guardado que la base sí aceptó es peor
      // que no poder salir con el teclado durante dos segundos.
      if (evento.key === "Escape" && ocupado === null && !confirmarRestablecer) onCerrar()
    }

    document.addEventListener("keydown", alTeclear)
    return () => document.removeEventListener("keydown", alTeclear)
  }, [abierto, ocupado, confirmarRestablecer, onCerrar])

  const filas = useMemo<FilaMatriz[]>(() => {
    if (original === null) return []

    return arbol.flatMap((grupo) =>
      grupo.rutas.map((ruta) => ({
        id_submodulo: ruta.id_submodulo,
        href: ruta.href,
        nombre: ruta.nombre,
        id_modulo: grupo.id_modulo,
        modulo: grupo.modulo,
        acciones: borrador[ruta.href] ?? [],
      })),
    )
  }, [arbol, borrador, original])

  const grupos = useMemo<GrupoMatriz[]>(() => {
    const mapa = new Map<string, GrupoMatriz>()

    for (const fila of filas) {
      const existente = mapa.get(fila.id_modulo)

      if (existente) {
        existente.filas.push(fila)
        continue
      }

      mapa.set(fila.id_modulo, { id_modulo: fila.id_modulo, modulo: fila.modulo, filas: [fila] })
    }

    return [...mapa.values()]
  }, [filas])

  const detalle = useMemo(
    () => resumenCambios({ original, borrador, alcance, alcanceOriginal, arbol, acciones }),
    [original, borrador, alcance, alcanceOriginal, arbol, acciones],
  )

  // UNA sola verdad de «hay cambios»: la que produce el texto del pie.
  const hayCambios = detalle !== ""

  const conVer = filas.filter((fila) => fila.acciones.includes("ver")).length
  const permisos = filas.reduce((suma, fila) => suma + fila.acciones.length, 0)

  if (!abierto || !rol) return null

  const tipo: TipoRol = esRolBlindado(rol) ? "blindado" : "propio"
  const blindado = tipo === "blindado"
  const editable = puedeEditar && !blindado
  const sinPermisos = original !== null && permisos === 0

  const motivoLectura = blindado
    ? "Los roles blindados no se editan"
    : "Tu rol no tiene el permiso de edición en esta pantalla"

  const resumen =
    original === null
      ? "Sólo lectura"
      : `${editable ? "" : "Sólo lectura · "}${conVer} de ${filas.length} rutas con Ver · ${permisos} ${
          permisos === 1 ? "permiso" : "permisos"
        }`

  /**
   * El borrador cambia, la base no. Encender `ver` deja la ruta en `["ver"]`; apagarlo la
   * borra entera. Las otras siete exigen `ver`, aquí y en la RPC.
   */
  const alternar = (href: string, accion: AccionClave, marcada: boolean) => {
    if (!editable || ocupado !== null) return

    setBorrador((actual) => {
      const previas = actual[href] ?? []
      let siguientes: AccionClave[]

      if (accion === "ver") {
        siguientes = marcada ? ["ver"] : []
      } else {
        // La celda está deshabilitada sin `ver`, pero la regla se repite aquí: el `disabled`
        // es del navegador, no de esta función.
        if (!previas.includes("ver")) return actual
        siguientes = marcada
          ? [...previas, accion]
          : previas.filter((suya) => suya !== accion)
      }

      const siguiente = { ...actual }

      if (siguientes.length === 0) delete siguiente[href]
      else siguiente[href] = ordenarClaves(siguientes)

      return siguiente
    })
  }

  /** ¿Esta celda difiere de lo guardado? Pinta el anillo ámbar del mockup. */
  const cambia = (href: string, accion: AccionClave): boolean => {
    if (original === null) return false
    return (original[href] ?? []).includes(accion) !== (borrador[href] ?? []).includes(accion)
  }

  const descartar = () => {
    if (original === null || ocupado !== null) return
    setBorrador(clonarMapa(original))
    setAlcance(alcanceOriginal)
    setError("")
  }

  const guardar = async () => {
    if (original === null || ocupado !== null) return

    setError("")
    setOcupado("guardar")

    const resultado = await guardarPermisosRol({
      clave: rol.clave,
      alcance_datos: alcance,
      permisos: Object.entries(borrador).map(([href, acciones]) => ({ href, acciones })),
    })

    setOcupado(null)

    if (!resultado.ok) {
      // El panel NO se cierra: el error se lee dentro y los cambios siguen ahí.
      setError(resultado.error)
      return
    }

    // El borrador ES lo guardado: no se vuelve a leer la matriz para comprobarlo.
    setOriginal(clonarMapa(borrador))
    setAlcanceOriginal(alcance)
    toast.success("Permisos guardados")
    onGuardado()
  }

  const restablecer = async () => {
    if (ocupado !== null) return

    setError("")
    setOcupado("restablecer")

    const resultado = await restablecerPermisosRol(rol.clave)

    setOcupado(null)
    setConfirmarRestablecer(false)

    if (!resultado.ok) {
      setError(resultado.error)
      return
    }

    // La semilla la calcula la BASE: el borrador se sustituye por lo que de verdad se escribió.
    setOriginal(clonarMapa(resultado.data))
    setBorrador(clonarMapa(resultado.data))
    toast.success("Permisos restablecidos a la semilla")
    onGuardado()
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-foreground/40" onClick={onCerrar}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="permisos-titulo"
        className="flex h-full w-full max-w-[720px] flex-col border-l border-border bg-surface shadow-2xl"
        onClick={(evento) => evento.stopPropagation()}
      >
        {/* Cabecera: el rol, su tipo y las acciones que ESCRIBEN. */}
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2.5 border-b border-border px-4 pb-3 pt-[13px]">
          <div className="min-w-0">
            <div className="flex min-w-0 items-center gap-2">
              <h2
                id="permisos-titulo"
                className="truncate text-[15px] font-bold tracking-[-0.01em]"
                title={rol.nombre}
              >
                {rol.nombre}
              </h2>
              <Pildora tono={TONO_TIPO[tipo]}>{TEXTO_TIPO[tipo]}</Pildora>
            </div>

            {rol.descripcion && (
              <p className="mt-0.5 text-[11.5px] text-muted-foreground">{rol.descripcion}</p>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <Button variant="ghost" size="sm" onClick={onCerrar} disabled={ocupado !== null}>
              Cerrar
            </Button>

            {editable && (
              <>
                <span aria-hidden className="mx-0.5 h-5 w-px bg-border" />

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setConfirmarRestablecer(true)}
                  disabled={original === null || ocupado !== null}
                  title="Devolver el rol a los permisos de fábrica"
                >
                  Restablecer
                </Button>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={descartar}
                  disabled={!hayCambios || ocupado !== null}
                >
                  Descartar
                </Button>

                <Button
                  variant="default"
                  size="sm"
                  onClick={guardar}
                  disabled={!hayCambios || ocupado !== null}
                >
                  {ocupado === "guardar" && <Spinner className="h-3.5 w-3.5" />}
                  Guardar
                </Button>
              </>
            )}
          </div>

          <div className="col-span-2 flex flex-wrap items-end gap-x-3.5 gap-y-2">
            <label className="flex flex-col gap-[3px]">
              <span className={ETIQUETA_CAMPO}>Alcance</span>
              <select
                value={alcance}
                disabled={!editable}
                title={editable ? "El alcance que heredan las cuentas del rol" : motivoLectura}
                onChange={(evento) => setAlcance(evento.target.value as AlcanceDatos)}
                className={cn(
                  CLASE_SELECT,
                  !editable && "cursor-not-allowed border-dashed bg-surface-2 opacity-75",
                )}
              >
                {ALCANCES.map((opcion) => (
                  <option key={opcion.valor} value={opcion.valor}>
                    {opcion.etiqueta}
                  </option>
                ))}
              </select>
            </label>

            {editable ? (
              <p className="m-0 flex-1 basis-[260px] pb-2 text-[10.5px] text-muted-foreground">
                Se guarda con el rol y lo heredan sus cuentas. No cambia el alcance forzado de una
                cuenta en su ficha.
              </p>
            ) : (
              <p className="m-0 flex basis-[260px] items-center gap-1.5 pb-2 text-[11.5px] font-semibold text-info">
                <Lock aria-hidden className="h-3 w-3 shrink-0" />
                {motivoLectura}
              </p>
            )}
          </div>
        </div>

        {/* Cuerpo: la rejilla 13 × 8, agrupada por módulo. */}
        <div className="min-h-0 flex-1 overflow-y-auto">
          {leyendo && (
            <div className="flex items-center justify-center gap-2 px-4 py-16 text-[11.5px] text-muted-foreground">
              <Spinner className="h-4 w-4" />
              Leyendo permisos…
            </div>
          )}

          {!leyendo && error !== "" && (
            <div className="m-4 rounded-md border border-destructive/40 bg-destructive-bg px-3 py-2.5">
              <p className="text-[11.5px] font-semibold text-destructive">
                No se pudieron {original === null ? "leer los permisos" : "guardar los cambios"}
              </p>
              <p className="mt-1 text-[11.5px] text-destructive">{error}</p>
              <Button
                variant="outline"
                size="sm"
                className="mt-2"
                onClick={() => {
                  setError("")
                  if (original === null) setIntento((numero) => numero + 1)
                }}
              >
                {original === null ? "Reintentar" : "Entendido"}
              </Button>
            </div>
          )}

          {!leyendo && original !== null && (
            <>
              {sinPermisos && (
                <p className="mx-4 mt-3 rounded-md border border-warning/40 bg-warning-bg px-3 py-2 text-[11.5px] text-warning">
                  <span className="font-semibold">Este rol no tiene ningún permiso.</span> Sus
                  cuentas entran a ChekTime, pero no ven ninguna pantalla.
                  {editable
                    ? " Marca la columna Ver de las rutas que necesite."
                    : " La rejilla se muestra completa para que se vea lo que falta."}
                </p>
              )}

              <table className="w-full table-fixed border-collapse text-[11.5px]">
                <caption className="px-[14px] pb-[7px] pt-[9px] text-left text-[11.5px] font-normal text-muted-foreground">
                  {editable
                    ? "Permisos por módulo. La columna Ver es la puerta: sin ella, las demás acciones no se guardan."
                    : "Permisos por módulo. La columna Ver es la puerta: sin ella, las demás acciones no aplican."}
                </caption>

                <thead>
                  <tr>
                    <th
                      scope="col"
                      className="h-[30px] w-[172px] border-b border-border bg-surface-2 pl-[14px] pr-[3px] text-left text-[11.5px] font-bold tracking-[0.05em] text-muted-foreground"
                    >
                      Módulo
                    </th>

                    {acciones.map((accion) => (
                      <th
                        key={accion.clave}
                        scope="col"
                        className={cn(
                          "h-[30px] whitespace-nowrap border-b border-border bg-surface-2 px-[3px] text-center text-[11.5px] font-bold tracking-[0.03em] text-muted-foreground",
                          accion.clave === "ver" && "border-r border-border text-primary",
                        )}
                      >
                        {accion.nombre}
                      </th>
                    ))}
                  </tr>
                </thead>

                {grupos.map((grupo) => (
                  <tbody key={grupo.id_modulo}>
                    <tr>
                      <th
                        scope="colgroup"
                        colSpan={acciones.length + 1}
                        className="border-b-0 bg-surface px-[14px] pb-[3px] pt-[13px] text-left text-[11.5px] font-bold uppercase tracking-[0.08em] text-muted-foreground"
                      >
                        {grupo.modulo}
                      </th>
                    </tr>

                    {grupo.filas.map((fila) => {
                      const tieneVer = fila.acciones.includes("ver")

                      return (
                        <tr key={fila.id_submodulo} className="group">
                          <th
                            scope="row"
                            className="h-8 border-b border-border pl-[14px] pr-[3px] text-left text-[11.5px] font-medium text-foreground group-hover:bg-surface-2"
                          >
                            {fila.nombre}

                            {!tieneVer && (
                              <span className="mt-px block text-[11.5px] font-normal text-muted-foreground">
                                {editable ? MOTIVO_SIN_VER : MOTIVO_SIN_ACCESO}
                              </span>
                            )}
                          </th>

                          {acciones.map((accion) => {
                            const esVer = accion.clave === "ver"
                            const apagada = !esVer && !tieneVer
                            const sucia = editable && cambia(fila.href, accion.clave)

                            return (
                              <td
                                key={accion.clave}
                                className={cn(
                                  "h-8 border-b border-border px-[3px] text-center align-middle",
                                  esVer && "border-r border-border",
                                )}
                              >
                                {/* El anillo vive en la CELDA: `casilla.tsx` no conoce el estado sucio. */}
                                <span
                                  className={cn(
                                    "inline-flex rounded-[4px]",
                                    sucia && "ring-[3px] ring-warning/30",
                                  )}
                                >
                                  <Casilla
                                    marcada={fila.acciones.includes(accion.clave)}
                                    deshabilitada={!editable || apagada}
                                    motivo={
                                      !editable ? motivoLectura : apagada ? MOTIVO_SIN_VER : undefined
                                    }
                                    etiqueta={`${fila.nombre}, ${accion.nombre}`}
                                    onCambiar={
                                      editable && !apagada
                                        ? (marcada) => alternar(fila.href, accion.clave, marcada)
                                        : undefined
                                    }
                                  />
                                </span>
                              </td>
                            )
                          })}
                        </tr>
                      )
                    })}
                  </tbody>
                ))}
              </table>
            </>
          )}
        </div>

        {/* Pie: el estado. En edición con cambios, la barra ámbar dice QUÉ cambió. */}
        {editable && hayCambios ? (
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-warning/45 bg-warning-bg px-4 py-[9px]">
            <span className="flex items-center gap-1.5 text-[11.5px] text-foreground">
              <AlertTriangle aria-hidden className="h-3.5 w-3.5 shrink-0 text-warning" />
              <span>
                <b className="font-semibold text-warning">Cambios sin guardar</b> · {detalle}
              </span>
            </span>

            <Button variant="outline" size="sm" onClick={descartar} disabled={ocupado !== null}>
              Descartar
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-border bg-surface-2 px-4 py-[9px]">
            <span className="flex items-center gap-1.5 text-[11.5px] text-muted-foreground">
              {blindado && <Lock aria-hidden className="h-3.5 w-3.5 shrink-0 text-info" />}
              {resumen}
            </span>

            {blindado && (
              <span className="text-[11.5px] font-medium text-info">
                Los permisos de fábrica se cambian duplicando el rol
              </span>
            )}
          </div>
        )}

        <ConfirmDialog
          abierto={confirmarRestablecer}
          titulo="¿Restablecer los permisos?"
          descripcion={`«${rol.nombre}» vuelve a los permisos de fábrica. Lo que la empresa había marcado se pierde; el alcance no cambia y las cuentas tampoco.`}
          textoConfirmar="Restablecer"
          peligroso
          cargando={ocupado === "restablecer"}
          onConfirmar={restablecer}
          onCancelar={() => setConfirmarRestablecer(false)}
        />
      </aside>
    </div>
  )
}
