"use client"

import { Archive, ArchiveRestore, Eye, Power, UserCog } from "lucide-react"
import { Pildora, type TonoPildora } from "@/components/data-table/celdas/pildora"
import { crearColumnaAcciones } from "@/components/data-table/columnas/crear-columna-acciones"
import { ETIQUETA_ALCANCE, ETIQUETA_ESTADO, type EstadoUsuario, type UsuarioLista } from "@/types/usuarios"
import type { ColumnaTabla } from "@/types/table"

/**
 * Columnas de la lista de cuentas.
 *
 * ⚠️ Las acciones dependen de la FILA: la propia cuenta no se opera, una archivada se
 *    desarchiva y una activa se desactiva. Esconder las de la propia fila dejaría una
 *    fila sin acciones y parecería un error; apagadas con motivo dicen la verdad.
 */
const TONO: Record<EstadoUsuario, TonoPildora> = {
  activo: "exito",
  inactivo: "aviso",
  archivado: "neutro",
}

const fecha = new Intl.DateTimeFormat("es-MX", { day: "2-digit", month: "short", year: "numeric" })

function comoFecha(iso: string): string {
  const valor = new Date(iso)
  return Number.isNaN(valor.getTime()) ? "—" : fecha.format(valor)
}

export function crearColumnasUsuarios({
  onVerFicha,
  onCambiarRol,
  onCambiarEstado,
  onArchivar,
}: {
  onVerFicha: (usuario: UsuarioLista) => void
  onCambiarRol: (usuario: UsuarioLista) => void
  onCambiarEstado: (usuario: UsuarioLista) => void
  onArchivar: (usuario: UsuarioLista) => void
}): ColumnaTabla<UsuarioLista>[] {
  const columnas: ColumnaTabla<UsuarioLista>[] = [
    {
      id: "usuario",
      accessorFn: (fila) => fila.nombre_completo,
      header: "Usuario",
      cell: ({ row }) => (
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="truncate font-medium">{row.original.nombre_completo}</span>
            {row.original.es_cuenta_propia && <Pildora tono="info">tú</Pildora>}
          </div>
          <div className="truncate text-[11px] text-muted-foreground">{row.original.email}</div>
        </div>
      ),
    },
    {
      id: "rol",
      accessorFn: (fila) => fila.rol_nombre,
      header: "Rol",
      cell: ({ row }) => row.original.rol_nombre,
    },
    {
      id: "alcance",
      accessorFn: (fila) => fila.alcance_datos,
      header: "Alcance",
      cell: ({ row }) => ETIQUETA_ALCANCE[row.original.alcance_datos],
    },
    {
      id: "centro",
      accessorFn: (fila) => fila.centro_nombre ?? "",
      header: "Centro",
      cell: ({ row }) => row.original.centro_nombre ?? "—",
    },
    {
      id: "estado",
      accessorFn: (fila) => fila.estado,
      header: "Estado",
      cell: ({ row }) => (
        <Pildora tono={TONO[row.original.estado]}>{ETIQUETA_ESTADO[row.original.estado]}</Pildora>
      ),
    },
    {
      id: "alta",
      accessorFn: (fila) => fila.created_at,
      header: "Alta",
      cell: ({ row }) => (
        <span className="tabular-nums text-muted-foreground">{comoFecha(row.original.created_at)}</span>
      ),
    },
  ]

  columnas.push(
    crearColumnaAcciones<UsuarioLista>({
      obtenerAcciones: (usuario) => {
        const propia = usuario.es_cuenta_propia
        // El motivo viaja al `title` del botón apagado: sin él, la fila propia se lee
        // como una fila rota («¿por qué no puedo tocar a esta persona?»).
        const motivo = propia ? "Tu propia cuenta: no puedes operarla" : undefined

        return [
          {
            id: "ficha",
            etiqueta: "Ver ficha",
            icono: Eye,
            onEjecutar: () => onVerFicha(usuario),
          },
          {
            id: "rol",
            etiqueta: "Cambiar rol",
            icono: UserCog,
            deshabilitada: propia,
            motivo,
            onEjecutar: () => onCambiarRol(usuario),
          },
          usuario.es_activo
            ? {
                id: "desactivar",
                etiqueta: "Desactivar",
                icono: Power,
                deshabilitada: propia,
                motivo,
                onEjecutar: () => onCambiarEstado(usuario),
              }
            : {
                id: "activar",
                etiqueta: "Activar",
                icono: Power,
                deshabilitada: propia,
                motivo,
                onEjecutar: () => onCambiarEstado(usuario),
              },
          usuario.es_archivado
            ? {
                id: "desarchivar",
                etiqueta: "Desarchivar",
                icono: ArchiveRestore,
                deshabilitada: propia,
                motivo,
                onEjecutar: () => onArchivar(usuario),
              }
            : {
                id: "archivar",
                etiqueta: "Archivar",
                icono: Archive,
                deshabilitada: propia,
                motivo,
                peligrosa: true,
                onEjecutar: () => onArchivar(usuario),
              },
        ]
      },
    }),
  )

  return columnas
}
