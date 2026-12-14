"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { Pildora, type TonoPildora } from "@/components/data-table/celdas/pildora"
import { CambiarCorreoForm } from "@/components/auth/cambiar-correo-form"
import { generarEnlaceRecuperacionAction } from "@/lib/actions/acceso"
import {
  ETIQUETA_ALCANCE,
  ETIQUETA_ESTADO,
  type EstadoUsuario,
  type UsuarioLista,
} from "@/types/usuarios"

/**
 * FICHA DE LA CUENTA.
 *
 * ⚠️ Era de SÓLO LECTURA hasta la 0.11. Ahora gana **dos acciones de acceso** —cambiar el
 *    correo y generar un enlace de recuperación— y sigue sin poder tocar la IDENTIDAD
 *    (rol, alcance, centro, área, estado): eso vive en la fila y en `ModalCambiarRol`.
 *
 * ⚠️ `ultimo_acceso` vacío era INFORMACIÓN, no un fallo: la columna existía desde la 0.4
 *    y nadie la escribía. Desde la Parte 3 de la 0.11 se escribe al entrar; si sigue
 *    vacía es que esta cuenta no ha entrado desde entonces.
 *
 * ⚠️ La liga con la plantilla se muestra aunque esté vacía: sin `id_empleado`, un
 *    trabajador no ve ni sus propios marcajes.
 *
 * ⚠️ El enlace de recuperación se muestra UNA vez y no se guarda: es una credencial.
 *    Quien lo genera es un administrador, y la action deja rastro en el log.
 */
const TONO: Record<EstadoUsuario, TonoPildora> = {
  activo: "exito",
  inactivo: "aviso",
  archivado: "neutro",
}

const fecha = new Intl.DateTimeFormat("es-MX", {
  day: "2-digit",
  month: "long",
  year: "numeric",
})

const fechaHora = new Intl.DateTimeFormat("es-MX", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
})

function comoFecha(iso: string | null): string {
  if (!iso) return "—"
  const valor = new Date(iso)
  return Number.isNaN(valor.getTime()) ? "—" : fecha.format(valor)
}

function comoFechaHora(iso: string | null): string {
  if (!iso) return "—"
  const valor = new Date(iso)
  return Number.isNaN(valor.getTime()) ? "—" : fechaHora.format(valor)
}

export function FichaUsuario({
  usuario,
  onCerrar,
}: {
  usuario: UsuarioLista | null
  onCerrar: () => void
}) {
  const router = useRouter()
  // El estado se guarda CON la cuenta a la que pertenece: al abrir otra ficha deja de
  // coincidir y la ficha vuelve a su estado de lectura. Derivarlo es más barato (y más
  // honesto) que reiniciarlo con un efecto.
  const [cambiandoEn, setCambiandoEn] = useState<string | null>(null)
  const [generandoEn, setGenerandoEn] = useState<string | null>(null)
  const [enlaceDe, setEnlaceDe] = useState<{ id: string; enlace: string } | null>(null)

  const cambiando = cambiandoEn !== null && cambiandoEn === usuario?.id
  const generando = generandoEn !== null && generandoEn === usuario?.id
  const enlace = enlaceDe && enlaceDe.id === usuario?.id ? enlaceDe.enlace : null

  useEffect(() => {
    if (!usuario) return
    const alTeclear = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") onCerrar()
    }
    document.addEventListener("keydown", alTeclear)
    return () => document.removeEventListener("keydown", alTeclear)
  }, [usuario, onCerrar])

  if (!usuario) return null

  const propia = usuario.es_cuenta_propia
  const generar = async () => {
    setGenerandoEn(usuario.id)
    const resultado = await generarEnlaceRecuperacionAction({ id: usuario.id })
    setGenerandoEn(null)

    if (!resultado.ok) {
      toast.error(resultado.error)
      return
    }

    setEnlaceDe({ id: usuario.id, enlace: resultado.enlace })
  }

  const copiar = async () => {
    if (!enlace) return
    try {
      await navigator.clipboard.writeText(enlace)
      toast.success("Enlace copiado")
    } catch {
      toast.error("No se pudo copiar: selecciónalo y cópialo a mano.")
    }
  }

  const filas: { etiqueta: string; valor: React.ReactNode }[] = [
    { etiqueta: "Correo", valor: usuario.email },
    { etiqueta: "Rol", valor: usuario.rol_nombre },
    { etiqueta: "Alcance de datos", valor: ETIQUETA_ALCANCE[usuario.alcance_datos] },
    { etiqueta: "Centro", valor: usuario.centro_nombre ?? "—" },
    { etiqueta: "Área", valor: usuario.area_nombre ?? "—" },
    {
      etiqueta: "Empleado ligado",
      valor: usuario.empleado_id ? "Sí" : "Sin ligar — esta cuenta no verá datos del personal",
    },
    { etiqueta: "Estado", valor: <Pildora tono={TONO[usuario.estado]}>{ETIQUETA_ESTADO[usuario.estado]}</Pildora> },
    { etiqueta: "Alta", valor: comoFecha(usuario.created_at) },
    {
      etiqueta: "Último acceso",
      valor: usuario.ultimo_acceso
        ? comoFechaHora(usuario.ultimo_acceso)
        : "Sin registrar — se guarda al entrar",
    },
  ]

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4"
      onClick={onCerrar}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ficha-titulo"
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-lg border border-border bg-surface-raised p-5 shadow-xl"
        onClick={(evento) => evento.stopPropagation()}
      >
        <h2 id="ficha-titulo" className="text-sm font-semibold">
          {usuario.nombre_completo}
        </h2>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          {propia ? "Tu cuenta" : "Cuenta de tu empresa"}
        </p>

        <dl className="mt-4 divide-y divide-border">
          {filas.map((fila) => (
            <div key={fila.etiqueta} className="flex items-start justify-between gap-4 py-2">
              <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">
                {fila.etiqueta}
              </dt>
              <dd className="max-w-[62%] text-right text-xs text-foreground">{fila.valor}</dd>
            </div>
          ))}
        </dl>

        {/* ── Acciones de ACCESO (no de identidad) ─────────────────────────────── */}
        {!propia && (
          <div className="mt-4 rounded-md border border-border bg-surface-2/60 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCambiandoEn(cambiando ? null : usuario.id)}
                disabled={generando}
              >
                {cambiando ? "Cancelar el cambio" : "Cambiar correo"}
              </Button>

              <Button variant="ghost" size="sm" onClick={generar} disabled={generando}>
                {generando && <Spinner className="h-3.5 w-3.5" />}
                Generar enlace de recuperación
              </Button>
            </div>

            {cambiando && (
              <CambiarCorreoForm
                id={usuario.id}
                emailActual={usuario.email}
                onCambiado={() => {
                  setCambiandoEn(null)
                  router.refresh()
                }}
              />
            )}

            {enlace && (
              <div className="mt-3 space-y-2">
                <p className="text-[10.5px] text-muted-foreground">
                  Se muestra una sola vez. La persona lo abre y elige su contraseña; caduca en una hora.
                </p>
                <p className="max-h-20 overflow-y-auto break-all rounded border border-border bg-surface p-2 font-mono text-[10.5px]">
                  {enlace}
                </p>
                <Button variant="default" size="sm" onClick={copiar}>
                  Copiar enlace
                </Button>
              </div>
            )}
          </div>
        )}

        {propia && (
          <p className="mt-4 rounded-md border border-border bg-surface-2/60 px-3 py-2 text-[10.5px] text-muted-foreground">
            Tu propia cuenta no se opera desde aquí: el correo y el enlace de recuperación los cambia
            otro administrador, y la contraseña se recupera desde el acceso.
          </p>
        )}

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={onCerrar}
            className="inline-flex h-8 items-center rounded-md border border-border bg-surface px-3 text-xs font-medium text-foreground transition-colors hover:bg-hover-background"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  )
}
