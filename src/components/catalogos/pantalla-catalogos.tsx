"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { descargarCsv, serializarCsv } from "@/lib/csv"
import { archivarCatalogo, borrarCatalogo } from "@/lib/actions/catalogos"
import { useRegistrarAcciones, type AccionDePagina } from "@/lib/stores/acciones-pagina-store"
import { CATALOGOS, catalogo, opcionesCentros } from "@/components/catalogos/catalogos-config"
import { MenuCatalogos } from "@/components/catalogos/menu-catalogos"
import { PanelCatalogo } from "@/components/catalogos/panel-catalogo"
import { ConfirmacionCatalogo, ModalCatalogo } from "@/components/catalogos/modal-catalogo"
import { FormularioCatalogo, tituloDeFila, valoresDeFila } from "@/components/catalogos/formulario-catalogo"
import { etiquetaAplicaA, type ClaveCatalogo, type Conteos, type DatosCatalogos, type RegistroCatalogo } from "@/types/catalogos"

/**
 * LA PANTALLA DEL HUB (Guía 1.0).
 *
 * ⭐ Es el ÚNICO dueño de la barra del Shell en esta ruta (el contrato de la 0.10:
 *    `registrar()` reemplaza el mapa entero, así que dos dueños se pisan). Declara
 *    «Exportar» y la acción principal del catálogo activo, con su etiqueta real.
 *
 * ⭐ Y es el único sitio que sabe qué arreglo de `datos` corresponde a cada catálogo:
 *    un mapa de funciones, no un `switch` de comportamiento.
 */

type Trabajo =
  | { tipo: "alta" }
  | { tipo: "edicion"; fila: RegistroCatalogo }
  | { tipo: "archivar"; fila: RegistroCatalogo }
  | { tipo: "borrar"; fila: RegistroCatalogo }
  | null

const CLAVES = CATALOGOS.map((config) => config.clave)

function esClave(valor: string | null | undefined): ClaveCatalogo | null {
  if (!valor) return null
  return (CLAVES as string[]).includes(valor) ? (valor as ClaveCatalogo) : null
}

/** Qué arreglo de la lectura alimenta a cada catálogo. */
const FILAS: Record<ClaveCatalogo, (datos: DatosCatalogos) => RegistroCatalogo[]> = {
  empresa: (datos) => (datos.empresa ? [datos.empresa] : []),
  parametros: (datos) => (datos.parametros ? [datos.parametros] : []),
  centros: (datos) => datos.centros,
  areas: (datos) => datos.areas,
  festivos: (datos) => datos.festivos,
  motivos: (datos) => datos.motivos,
  reglas: (datos) => datos.reglas,
}

/** Cómo se llama una fila para el usuario (título del modal y confirmaciones). */
function nombreDe(fila: RegistroCatalogo): string {
  const candidato = fila.nombre ?? fila.razon_social ?? fila.clave
  return typeof candidato === "string" && candidato !== "" ? candidato : "este registro"
}

export function PantallaCatalogos({
  datos,
  conteos,
  permisos,
  catalogoInicial,
}: {
  datos: DatosCatalogos
  conteos: Conteos
  permisos: { editar: boolean; borrar: boolean }
  catalogoInicial?: string | null
}) {
  const router = useRouter()
  const [clave, setClave] = React.useState<ClaveCatalogo>(esClave(catalogoInicial) ?? "empresa")
  const [trabajo, setTrabajo] = React.useState<Trabajo>(null)
  const [ocupada, setOcupada] = React.useState(false)

  const config = catalogo(clave) ?? CATALOGOS[0]
  const filas = FILAS[clave](datos)
  const registro = config.filaUnica ? (filas[0] ?? null) : null

  // El catálogo activo vive en la URL: el enlace se comparte y el refresh no pierde el lugar.
  React.useEffect(() => {
    window.history.replaceState(null, "", `?catalogo=${clave}`)
  }, [clave])

  const recargar = React.useCallback(() => router.refresh(), [router])

  const guardado = (aviso: string) => {
    toast.success(aviso)
    setTrabajo(null)
    recargar()
  }

  const exportar = () => {
    if (filas.length === 0) return

    const planas = filas.map((fila) =>
      Object.fromEntries(
        config.columnas.map((columna) => [
          columna.etiqueta,
          columna.tipo === "lista" && Array.isArray(fila[columna.campo])
            ? (fila[columna.campo] as string[]).map(etiquetaAplicaA).join(" · ")
            : (fila[columna.campo] ?? ""),
        ]),
      ),
    )

    descargarCsv(`catalogos-${config.clave}.csv`, serializarCsv(planas))
    toast.success(`${config.nombre}: ${filas.length} ${filas.length === 1 ? "fila" : "filas"} exportadas`)
  }

  const acciones = React.useMemo<AccionDePagina[]>(() => {
    const lista: AccionDePagina[] = [
      {
        id: "exportar",
        label: "Exportar",
        variant: "outline",
        onEjecutar: exportar,
        deshabilitada: filas.length === 0,
        pendiente: "No hay nada que exportar en este catálogo",
      },
    ]

    if (config.accionPrincipal) {
      lista.unshift({
        id: "crear",
        label: config.accionPrincipal.etiqueta,
        variant: config.accionPrincipal.variant ?? "default",
        onEjecutar: () => setTrabajo({ tipo: "alta" }),
        oculta: !permisos.editar,
      })
    }

    return lista
    // `exportar` captura `filas` y `config`: el arreglo se rehace cuando cambian.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave, filas, config, permisos.editar])

  useRegistrarAcciones(acciones)

  const archivando = trabajo?.tipo === "archivar"
  const borrando = trabajo?.tipo === "borrar"
  const editando = trabajo?.tipo === "edicion"
  const alta = trabajo?.tipo === "alta"
  const filaEnTrabajo = trabajo && "fila" in trabajo ? trabajo.fila : null
  const yaArchivado = filaEnTrabajo?.estado === "Archivado"

  const confirmarArchivar = async () => {
    if (!filaEnTrabajo) return
    setOcupada(true)
    const resultado = await archivarCatalogo(String(config.clave), String(filaEnTrabajo.id), !yaArchivado)
    setOcupada(false)
    if (!resultado.ok) {
      toast.error(resultado.error)
      return
    }
    toast.success(resultado.aviso)
    setTrabajo(null)
    recargar()
  }

  const confirmarBorrar = async () => {
    if (!filaEnTrabajo) return
    setOcupada(true)
    const resultado = await borrarCatalogo(String(config.clave), String(filaEnTrabajo.id))
    setOcupada(false)
    if (!resultado.ok) {
      toast.error(resultado.error)
      return
    }
    toast.success(resultado.aviso)
    setTrabajo(null)
    recargar()
  }

  const opciones = React.useMemo(
    () => ({ id_centro: opcionesCentros(datos.centros) }),
    [datos.centros],
  )

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[252px_1fr]">
      {/* El menú de la sección: se queda a la vista mientras se recorre el catálogo. */}
      <aside className="rounded-lg border border-border bg-surface-2/50 p-2.5 lg:sticky lg:top-4">
        <MenuCatalogos activo={clave} conteos={conteos} onElegir={setClave} />
      </aside>

      <PanelCatalogo
        config={config}
        filas={filas}
        registro={registro}
        opciones={opciones}
        permisos={permisos}
        onEditar={(fila) => setTrabajo({ tipo: "edicion", fila })}
        onArchivar={(fila) => setTrabajo({ tipo: "archivar", fila })}
        onBorrar={(fila) => setTrabajo({ tipo: "borrar", fila })}
        onGuardado={guardado}
      />

      {/* ── Alta ─────────────────────────────────────────────────────────────── */}
      <ModalCatalogo
        abierto={alta}
        titulo={config.accionPrincipal?.etiqueta ?? "Nuevo"}
        descripcion={config.nombre}
        onCerrar={() => setTrabajo(null)}
      >
        <FormularioCatalogo
          config={config}
          id={null}
          opciones={opciones}
          onHecho={(aviso) => {
            toast.success(aviso)
            setTrabajo(null)
            recargar()
          }}
          onCancelar={() => setTrabajo(null)}
        />
      </ModalCatalogo>

      {/* ── Edición ──────────────────────────────────────────────────────────── */}
      <ModalCatalogo
        abierto={editando}
        titulo={`Editar ${config.nombre.toLowerCase()}`}
        descripcion={filaEnTrabajo ? nombreDe(filaEnTrabajo) : undefined}
        onCerrar={() => setTrabajo(null)}
      >
        <FormularioCatalogo
          config={config}
          valores={valoresDeFila(filaEnTrabajo)}
          id={filaEnTrabajo ? String(filaEnTrabajo.id) : null}
          opciones={opciones}
          onHecho={(aviso) => {
            toast.success(aviso)
            setTrabajo(null)
            recargar()
          }}
          onCancelar={() => setTrabajo(null)}
        />
      </ModalCatalogo>

      {/* ── Archivar / reactivar ─────────────────────────────────────────────── */}
      <ConfirmacionCatalogo
        abierto={archivando}
        titulo={yaArchivado ? "Reactivar" : "Archivar"}
        mensaje={
          yaArchivado
            ? `«${filaEnTrabajo ? nombreDe(filaEnTrabajo) : ""}» volverá a ofrecerse en los formularios.`
            : `«${filaEnTrabajo ? nombreDe(filaEnTrabajo) : ""}» dejará de ofrecerse en los formularios. Los datos históricos no se tocan.`
        }
        etiquetaConfirmar={yaArchivado ? "Reactivar" : "Archivar"}
        ocupada={ocupada}
        onConfirmar={confirmarArchivar}
        onCerrar={() => setTrabajo(null)}
      />

      {/* ── Borrar ───────────────────────────────────────────────────────────── */}
      <ConfirmacionCatalogo
        abierto={borrando}
        titulo="Borrar"
        mensaje={`«${filaEnTrabajo ? nombreDe(filaEnTrabajo) : ""}» se borra de verdad y no se puede deshacer. Si sólo quieres dejar de ofrecerlo, archívalo.`}
        etiquetaConfirmar="Borrar"
        peligrosa
        ocupada={ocupada}
        onConfirmar={confirmarBorrar}
        onCerrar={() => setTrabajo(null)}
      />
    </div>
  )
}

/** El título con el que el modal de edición anuncia la fila (reexportado por claridad). */
export { tituloDeFila }
