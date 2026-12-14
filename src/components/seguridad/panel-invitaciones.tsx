"use client"

import { useEffect, useState } from "react"
import { Copy, Mail, RotateCcw, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ConfirmDialog } from "@/components/data-table/confirm-dialog"
import { DataTable } from "@/components/data-table/data-table"
import { Pildora, type TonoPildora } from "@/components/data-table/celdas/pildora"
import { crearColumnaAcciones } from "@/components/data-table/columnas/crear-columna-acciones"
import { toast } from "sonner"
import { reenviarInvitacion, revocarInvitacion } from "@/lib/actions/usuarios"
import {
  ETIQUETA_ALCANCE,
  ETIQUETA_ESTADO_INVITACION,
  type EstadoInvitacion,
  type InvitacionLista,
} from "@/types/usuarios"
import type { ColumnaTabla } from "@/types/table"

/**
 * LISTA DE INVITACIONES.
 *
 * ⚠️ El enlace de una invitación vieja NO se puede recuperar: sólo se guarda su hash.
 *    Reenviar es generar uno nuevo (y matar el anterior).
 *
 * ⚠️ Revocar sólo borra las PENDIENTES: una usada es historia (quién entró y cuándo).
 */
const TONO: Record<EstadoInvitacion, TonoPildora> = {
  vigente: "info",
  usada: "neutro",
  vencida: "aviso",
}

const fecha = new Intl.DateTimeFormat("es-MX", { day: "2-digit", month: "short", year: "numeric" })

function comoFecha(iso: string): string {
  const valor = new Date(iso)
  return Number.isNaN(valor.getTime()) ? "—" : fecha.format(valor)
}

export function PanelInvitaciones({
  invitaciones,
  onCambio,
}: {
  invitaciones: InvitacionLista[]
  onCambio: () => void
}) {
  const [enlace, setEnlace] = useState("")
  const [paraRevocar, setParaRevocar] = useState<InvitacionLista | null>(null)
  const [cargando, setCargando] = useState(false)
  const [copiado, setCopiado] = useState(false)
  const [ocupada, setOcupada] = useState<string | null>(null)

  useEffect(() => {
    if (!enlace) return
    const alTeclear = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") setEnlace("")
    }
    document.addEventListener("keydown", alTeclear)
    return () => document.removeEventListener("keydown", alTeclear)
  }, [enlace])

  const reenviar = async (invitacion: InvitacionLista) => {
    setOcupada(invitacion.id)
    const resultado = await reenviarInvitacion(invitacion.id)
    setOcupada(null)

    if (!resultado.ok) {
      toast.error(resultado.error)
      return
    }

    setEnlace(resultado.data.enlace)
    onCambio()
  }

  const revocar = async () => {
    if (!paraRevocar) return
    setCargando(true)
    const resultado = await revocarInvitacion(paraRevocar.id)
    setCargando(false)

    if (!resultado.ok) {
      toast.error(resultado.error)
      setParaRevocar(null)
      return
    }

    toast.success("Invitación revocada")
    setParaRevocar(null)
    onCambio()
  }

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(enlace)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 1800)
    } catch {
      toast.error("No se pudo copiar: selecciona el enlace a mano.")
    }
  }

  const columnas: ColumnaTabla<InvitacionLista>[] = [
    {
      id: "correo",
      accessorFn: (fila) => fila.email,
      header: "Correo",
      cell: ({ row }) => (
        <div className="min-w-0">
          <div className="truncate font-medium">{row.original.email}</div>
          <div className="truncate text-[11px] text-muted-foreground">
            Enviada el {comoFecha(row.original.created_at)}
          </div>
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
      accessorFn: (fila) => fila.alcance_datos ?? "",
      header: "Alcance",
      cell: ({ row }) =>
        row.original.alcance_datos ? ETIQUETA_ALCANCE[row.original.alcance_datos] : "Como el rol",
    },
    {
      id: "vence",
      accessorFn: (fila) => fila.expira_en,
      header: "Vence",
      cell: ({ row }) => (
        <span className="tabular-nums text-muted-foreground">
          {row.original.usada_en ? "—" : comoFecha(row.original.expira_en)}
        </span>
      ),
    },
    {
      id: "estado",
      accessorFn: (fila) => fila.estado,
      header: "Estado",
      cell: ({ row }) => (
        <Pildora tono={TONO[row.original.estado]}>
          {ETIQUETA_ESTADO_INVITACION[row.original.estado]}
        </Pildora>
      ),
    },
    crearColumnaAcciones<InvitacionLista>({
      obtenerAcciones: (invitacion) => {
        const cerrada = invitacion.estado !== "vigente"

        return [
          {
            id: "reenviar",
            etiqueta: cerrada ? "Genera un enlace nuevo" : "Reenviar (genera un enlace nuevo)",
            icono: RotateCcw,
            deshabilitada: cerrada || ocupada === invitacion.id,
            onEjecutar: () => reenviar(invitacion),
          },
          {
            id: "revocar",
            etiqueta: cerrada ? "Sólo se revocan las pendientes" : "Revocar",
            icono: Trash2,
            deshabilitada: cerrada,
            peligrosa: !cerrada,
            onEjecutar: () => setParaRevocar(invitacion),
          },
        ]
      },
    }),
  ]

  return (
    <>
      <div className="px-3 py-3 sm:px-4">
        <DataTable<InvitacionLista>
          columnas={columnas}
          filas={invitaciones}
          obtenerId={(fila) => fila.id}
          vacio={{
            titulo: "No hay invitaciones",
            descripcion:
              "Cuando invites a alguien, su enlace aparece aquí con su vigencia y su estado.",
          }}
        />
      </div>

      {enlace && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4"
          onClick={() => setEnlace("")}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md rounded-lg border border-border bg-surface-raised p-5 shadow-xl"
            onClick={(evento) => evento.stopPropagation()}
          >
            <h2 className="text-sm font-semibold">Enlace nuevo</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              El enlace anterior ya no sirve. Este se muestra una sola vez.
            </p>

            <div className="mt-3 flex items-center gap-2 rounded-md border border-dashed border-primary/50 bg-primary-bg px-2.5 py-2">
              <code className="min-w-0 flex-1 break-all text-[10.5px]">{enlace}</code>
              <Button variant="outline" size="sm" onClick={copiar}>
                <Copy aria-hidden className="mr-1 h-3.5 w-3.5" />
                {copiado ? "Copiado" : "Copiar"}
              </Button>
            </div>

            <div className="mt-4 flex items-center justify-end gap-2">
              <a
                href={`mailto:?subject=${encodeURIComponent("Tu acceso a ChekTime")}&body=${encodeURIComponent(`Abre este enlace para crear tu contraseña:\n\n${enlace}`)}`}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-xs font-medium"
              >
                <Mail aria-hidden className="h-3.5 w-3.5" />
                Abrir correo
              </a>
              <Button variant="default" size="sm" onClick={() => setEnlace("")}>
                Listo
              </Button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        abierto={Boolean(paraRevocar)}
        titulo="¿Revocar la invitación?"
        descripcion={
          paraRevocar
            ? `El enlace de ${paraRevocar.email} dejará de funcionar de inmediato. Puedes invitar de nuevo cuando quieras.`
            : ""
        }
        textoConfirmar="Revocar"
        peligroso
        cargando={cargando}
        onConfirmar={revocar}
        onCancelar={() => setParaRevocar(null)}
      />
    </>
  )
}
