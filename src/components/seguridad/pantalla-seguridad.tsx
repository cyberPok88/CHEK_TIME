"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { ConfirmDialog } from "@/components/data-table/confirm-dialog"
import { DataTable } from "@/components/data-table/data-table"
import { useSeleccionTabla } from "@/hooks/use-seleccion-tabla"
import { useRegistrarAcciones, type AccionDePagina } from "@/lib/stores/acciones-pagina-store"
import { archivarUsuario, cambiarEstadoUsuario } from "@/lib/actions/usuarios"
import { eliminarRol } from "@/lib/actions/roles"
import { FichaUsuario } from "@/components/seguridad/ficha-usuario"
import { FiltrosUsuarios } from "@/components/seguridad/filtros-usuarios"
import { ModalCambiarRol } from "@/components/seguridad/modal-cambiar-rol"
import { ModalInvitar } from "@/components/seguridad/modal-invitar"
import { ModalRol } from "@/components/seguridad/modal-rol"
import { PanelInvitaciones } from "@/components/seguridad/panel-invitaciones"
import { PanelRoles } from "@/components/seguridad/panel-roles"
import { TiraPestanas, type PestanaSeccion } from "@/components/ui/tira-pestanas"
import { crearColumnasUsuarios } from "@/components/seguridad/columnas-usuarios"
import {
  FILTROS_VACIOS,
  type DatosPantallaUsuarios,
  type FiltrosUsuario,
  type UsuarioLista,
} from "@/types/usuarios"
import type { DatosPantallaRoles, RolLista } from "@/types/roles"

/**
 * LA PANTALLA — contenedor de estado de UI de las TRES pestañas.
 *
 * ⚠️ Aquí NO hay consultas ni reglas de negocio: eso vive en las acciones. Esto decide
 *    qué se ve.
 *
 * ⚠️ Tras cada mutación se llama `router.refresh()`: el servidor vuelve a leer bajo RLS.
 *    Un estado optimista podría mostrar «activo» en una fila que la base rechazó.
 *
 * ⚠️ Se llamó `pantalla-usuarios` hasta la 0.10. Renderiza roles: el nombre tenía que
 *    decirlo (decisión A1 del mapa).
 *
 * ⚠️ Esta pantalla es el ÚNICO dueño del registro de la barra, y por eso el alta de rol
 *    vive AQUÍ y no en la pestaña: `registrar()` reemplaza el mapa entero de acciones y los
 *    efectos pasivos corren de hijo a padre — dos componentes registrando `editar` se pisan
 *    y gana siempre la pantalla. Un registro, una pestaña.
 *
 * ⚠️ El alta y el duplicado son el MISMO `ModalRol`: `origen` decide el modo. Dos instancias
 *    serían dos formularios con una sola verdad.
 */
type Pestana = "usuarios" | "invitaciones" | "roles"

type Confirmacion =
  | { tipo: "estado"; usuarios: UsuarioLista[] }
  | { tipo: "archivar"; usuarios: UsuarioLista[] }
  | null

export function PantallaSeguridad({
  datosUsuarios,
  datosRoles,
}: {
  datosUsuarios: DatosPantallaUsuarios
  datosRoles: DatosPantallaRoles
}) {
  const router = useRouter()
  const [pestana, setPestana] = useState<Pestana>("usuarios")
  const [filtros, setFiltros] = useState<FiltrosUsuario>(FILTROS_VACIOS)
  const [invitarAbierto, setInvitarAbierto] = useState(false)
  const [altaRol, setAltaRol] = useState(false)
  const [duplicar, setDuplicar] = useState<RolLista | null>(null)
  const [rolPorEliminar, setRolPorEliminar] = useState<RolLista | null>(null)
  const [borrando, setBorrando] = useState(false)
  const [ficha, setFicha] = useState<UsuarioLista | null>(null)
  const [paraRol, setParaRol] = useState<UsuarioLista[]>([])
  const [confirmacion, setConfirmacion] = useState<Confirmacion>(null)
  const [ocupado, setOcupado] = useState(false)

  const recargar = () => router.refresh()

  // El permiso de escritura del módulo de roles es UNO: `editar` en esta ruta. Es lo que
  // exige `roles_escritura` en la base (la pantalla no pide un permiso que la base no exige).
  const puedeEditarRoles = datosRoles.permisos.puede_editar

  const filtrados = useMemo(() => {
    const texto = filtros.busqueda.trim().toLowerCase()

    return datosUsuarios.usuarios.filter((usuario) => {
      if (texto && !usuario.nombre_completo.toLowerCase().includes(texto) && !usuario.email.toLowerCase().includes(texto)) {
        return false
      }
      if (filtros.rol && usuario.rol_id !== filtros.rol) return false
      if (filtros.estado && usuario.estado !== filtros.estado) return false
      if (filtros.centro && usuario.centro_id !== filtros.centro) return false
      return true
    })
  }, [datosUsuarios.usuarios, filtros])

  const activos = [filtros.busqueda, filtros.rol, filtros.estado, filtros.centro].filter(Boolean).length

  const { seleccion, ids, limpiar } = useSeleccionTabla<UsuarioLista>({
    filas: filtrados,
    obtenerId: (usuario) => usuario.id,
  })

  const seleccionados = filtrados.filter((usuario) => ids.includes(usuario.id))

  // La barra del Shell: las acciones son de la PESTAÑA y el registro tiene UN dueño (esta
  // pantalla). Cada botón DECLARA su etiqueta real y, si no aplica, se oculta en vez de
  // quedarse gris: `editar` significa «Cambiar rol» en Usuarios y «Nuevo rol» en Roles, y
  // la etiqueta fija del catálogo no puede decir las dos cosas.
  const accionesBarra: AccionDePagina[] =
    pestana === "roles"
      ? [
          {
            id: "invitar",
            onEjecutar: () => setInvitarAbierto(true),
            oculta: true,
          },
          {
            id: "editar",
            label: "Nuevo rol",
            variant: "default",
            onEjecutar: () => setAltaRol(true),
            deshabilitada: !puedeEditarRoles || altaRol,
            pendiente: puedeEditarRoles
              ? "cierra el alta del rol para volver a abrirla"
              : "tu rol no tiene el permiso de edición en esta pantalla",
          },
        ]
      : [
          {
            id: "invitar",
            label: "Invitar usuario",
            onEjecutar: () => setInvitarAbierto(true),
          },
          {
            id: "editar",
            label: "Cambiar rol",
            variant: "outline",
            onEjecutar: () => setParaRol(seleccionados),
            // En Invitaciones no hay selección de cuentas que cambiar: el botón no aplica.
            oculta: pestana !== "usuarios",
            deshabilitada: seleccionados.length === 0,
            pendiente: "selecciona al menos una cuenta",
          },
        ]

  useRegistrarAcciones(accionesBarra)

  const columnas = crearColumnasUsuarios({
    onVerFicha: (usuario) => setFicha(usuario),
    onCambiarRol: (usuario) => setParaRol([usuario]),
    onCambiarEstado: (usuario) => setConfirmacion({ tipo: "estado", usuarios: [usuario] }),
    onArchivar: (usuario) => setConfirmacion({ tipo: "archivar", usuarios: [usuario] }),
  })

  const confirmar = async () => {
    if (!confirmacion) return

    setOcupado(true)
    const idsObjetivo = confirmacion.usuarios.map((usuario) => usuario.id)

    const resultado =
      confirmacion.tipo === "estado"
        ? await cambiarEstadoUsuario({
            ids: idsObjetivo,
            activo: confirmacion.usuarios.every((usuario) => !usuario.es_activo),
          })
        : await archivarUsuario({
            ids: idsObjetivo,
            archivar: confirmacion.usuarios.every((usuario) => !usuario.es_archivado),
          })

    setOcupado(false)

    if (!resultado.ok) {
      toast.error(resultado.error)
      setConfirmacion(null)
      return
    }

    toast.success(confirmacion.tipo === "estado" ? "Estado actualizado" : "Archivado actualizado")
    setConfirmacion(null)
    limpiar()
    recargar()
  }

  /**
   * Eliminar un rol: primero el NÚMERO, después la confirmación.
   *
   * ⚠️ Un rol con cuentas no se puede borrar (FK RESTRICT): avisar antes evita un diálogo
   *    rojo que no puede confirmar. La action vuelve a contar —el número puede cambiar entre
   *    este aviso y el `DELETE`— y traduce el `23503`.
   */
  const pedirEliminar = (rol: RolLista) => {
    if (rol.cuentas > 0) {
      toast.error(
        rol.cuentas === 1
          ? `«${rol.nombre}» lo usa 1 cuenta. Reasígnala antes de eliminarlo.`
          : `«${rol.nombre}» lo usan ${rol.cuentas} cuentas. Reasígnalas antes de eliminarlo.`,
      )
      return
    }

    setRolPorEliminar(rol)
  }

  const confirmarEliminar = async () => {
    if (!rolPorEliminar) return

    setBorrando(true)
    const resultado = await eliminarRol(rolPorEliminar.clave)
    setBorrando(false)
    setRolPorEliminar(null)

    if (!resultado.ok) {
      toast.error(resultado.error)
      return
    }

    toast.success(`Rol «${rolPorEliminar.nombre}» eliminado`)
    recargar()
  }

  const varias = confirmacion ? confirmacion.usuarios.length > 1 : false
  const desactivar = confirmacion?.usuarios.every((usuario) => !usuario.es_activo) ?? false
  const archivar = confirmacion?.usuarios.every((usuario) => !usuario.es_archivado) ?? false

  // Las tres secciones de la pantalla, con lo que hay dentro de cada una. El conteo va en la
  // pestaña porque es lo que dice si vale la pena entrar: una invitación vigente o ningún rol.
  const secciones: PestanaSeccion[] = [
    { valor: "usuarios", etiqueta: "Usuarios", cuenta: datosUsuarios.usuarios.length },
    {
      valor: "invitaciones",
      etiqueta: "Invitaciones",
      cuenta: datosUsuarios.invitaciones.filter((invitacion) => invitacion.estado === "vigente").length,
    },
    { valor: "roles", etiqueta: "Roles", cuenta: datosRoles.roles.length },
  ]

  return (
    <>
      <div className="bg-surface">
        {/*
          La acción principal de la pestaña vive SÓLO en la barra del Shell. Antes había aquí
          un botón primario «de respaldo» porque la barra llega deshabilitada en el HTML del
          servidor hasta la hidratación; el resultado eran dos entradas para lo mismo, una de
          ellas mintiendo («Editar permisos» cambiando un rol). Desde el Anexo B la barra
          declara su etiqueta por pestaña, así que un solo sitio basta.
        */}
        <div className="px-[18px] pt-4">
          <h1 className="text-[19px] font-bold tracking-[-0.01em]">Usuarios y permisos</h1>
          <p className="mt-[3px] text-[12.5px] text-muted-foreground">
            Quién puede entrar a ChekTime, qué puede hacer y sobre qué datos. Las cuentas no son
            la plantilla: eso es Empleados.
          </p>
        </div>

        <TiraPestanas
          pestanas={secciones}
          valor={pestana}
          onCambiar={(valor) => setPestana(valor as Pestana)}
          etiqueta="Secciones de Usuarios y permisos"
          className="mt-1"
        />
      </div>

      {pestana === "usuarios" && (
        <section role="tabpanel" id="panel-usuarios" aria-labelledby="pestana-usuarios">
          <FiltrosUsuarios
            filtros={filtros}
            onCambiar={setFiltros}
            roles={datosUsuarios.roles}
            centros={datosUsuarios.centros}
            activos={activos}
          />

          <div className="px-3 py-3 sm:px-4">
            <DataTable<UsuarioLista>
              columnas={columnas}
              filas={filtrados}
              obtenerId={(usuario) => usuario.id}
              seleccion={seleccion}
              vacio={{
                titulo: activos > 0 ? "Ninguna cuenta coincide con los filtros" : "Todavía no hay cuentas",
                descripcion:
                  activos > 0
                    ? "Quita algún filtro para ver más cuentas."
                    : "Invita a la primera persona: recibirá un enlace para crear su contraseña.",
              }}
            />
          </div>
        </section>
      )}

      {pestana === "invitaciones" && (
        <section role="tabpanel" id="panel-invitaciones" aria-labelledby="pestana-invitaciones">
          <PanelInvitaciones invitaciones={datosUsuarios.invitaciones} onCambio={recargar} />
        </section>
      )}

      {pestana === "roles" && (
        <section role="tabpanel" id="panel-roles" aria-labelledby="pestana-roles">
          <PanelRoles datos={datosRoles} onDuplicar={setDuplicar} onEliminar={pedirEliminar} />
        </section>
      )}

      <ModalInvitar
        abierto={invitarAbierto}
        onCerrar={() => setInvitarAbierto(false)}
        roles={datosUsuarios.roles}
        centros={datosUsuarios.centros}
        areas={datosUsuarios.areas}
        empleados={datosUsuarios.empleados}
        onCreada={recargar}
      />

      {/*
        UN solo modal para el alta y el duplicado: `origen` decide el modo. Se monta fuera de
        las pestañas, así que cambiar de pestaña con el modal abierto no lo desmonta.
      */}
      <ModalRol
        abierto={altaRol || duplicar !== null}
        origen={duplicar}
        onCerrar={() => {
          setAltaRol(false)
          setDuplicar(null)
        }}
        onCreado={() => {
          setAltaRol(false)
          setDuplicar(null)
          recargar()
        }}
      />

      <ConfirmDialog
        abierto={rolPorEliminar !== null}
        titulo="¿Eliminar el rol?"
        descripcion={
          rolPorEliminar
            ? `«${rolPorEliminar.nombre}» deja de existir con sus permisos, y las invitaciones vigentes que lo apuntan se cancelan. Las cuentas no cambian.`
            : ""
        }
        textoConfirmar="Eliminar"
        peligroso
        cargando={borrando}
        onConfirmar={confirmarEliminar}
        onCancelar={() => setRolPorEliminar(null)}
      />

      <FichaUsuario usuario={ficha} onCerrar={() => setFicha(null)} />

      <ModalCambiarRol
        abierto={paraRol.length > 0}
        usuarios={paraRol}
        roles={datosUsuarios.roles}
        onCerrar={() => setParaRol([])}
        onCambio={() => {
          limpiar()
          recargar()
        }}
      />

      <ConfirmDialog
        abierto={Boolean(confirmacion)}
        titulo={
          confirmacion?.tipo === "archivar"
            ? archivar
              ? "¿Archivar la cuenta?"
              : "¿Desarchivar la cuenta?"
            : desactivar
              ? "¿Activar la cuenta?"
              : "¿Desactivar la cuenta?"
        }
        descripcion={
          confirmacion
            ? confirmacion.tipo === "archivar"
              ? archivar
                ? `La cuenta ${varias ? "de estas personas" : "de esta persona"} deja de aparecer como activa. Se puede desarchivar.`
                : "La cuenta vuelve a estar visible entre las activas."
              : desactivar
                ? "Podrá entrar de nuevo, pero hoy no tiene acceso."
                : "En su siguiente petición será enviada al login con el motivo. No se borra nada."
            : ""
        }
        textoConfirmar={
          confirmacion?.tipo === "archivar" ? (archivar ? "Archivar" : "Desarchivar") : desactivar ? "Activar" : "Desactivar"
        }
        peligroso={confirmacion?.tipo === "archivar" ? archivar : !desactivar}
        cargando={ocupado}
        onConfirmar={confirmar}
        onCancelar={() => setConfirmacion(null)}
      />
    </>
  )
}
