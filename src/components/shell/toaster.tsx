"use client"

import { Toaster as SonnerToaster } from "sonner"

/**
 * AVISOS DEL PRODUCTO.
 *
 * `sonner` lleva en package.json desde la Guía 0.2 y nunca se montó: no había
 * forma de confirmar una mutación. Este componente es el único lugar donde se
 * configura.
 *
 * ⚠️ `richColors` va en false: los colores propios de la librería no conocen
 *    los tokens y en modo oscuro se ven como manchas. El color de cada tipo lo
 *    ponen las clases de abajo, con los tokens semánticos.
 */
export function Toaster() {
  return (
    <SonnerToaster
      position="top-right"
      closeButton
      richColors={false}
      toastOptions={{
        classNames: {
          toast: "group border border-border bg-surface-raised text-foreground shadow-lg",
          title: "text-sm font-medium",
          description: "text-xs text-muted-foreground",
          actionButton: "bg-primary text-primary-fg",
          cancelButton: "bg-surface-2 text-foreground",
          closeButton: "border-border bg-surface text-muted-foreground",
          success: "border-success/40 bg-success-bg text-success",
          error: "border-destructive/40 bg-destructive-bg text-destructive",
          warning: "border-warning/40 bg-warning-bg text-warning",
          info: "border-info/40 bg-info-bg text-info",
        },
      }}
    />
  )
}
