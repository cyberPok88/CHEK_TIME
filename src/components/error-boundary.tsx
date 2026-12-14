"use client"

import * as React from "react"
import { AlertTriangle } from "lucide-react"

interface Estado {
  hasError: boolean
  mensaje: string | null
}

/**
 * Captura errores de render y muestra una interfaz utilizable.
 *
 * En desarrollo Next.js muestra su propio overlay; en producción este
 * componente evita la pantalla en blanco.
 */
export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  Estado
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, mensaje: null }
  }

  static getDerivedStateFromError(error: Error): Estado {
    return { hasError: true, mensaje: error.message }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    // Sin console.log de depuración: se deja rastro estructurado para el
    // recopilador de errores que se conecte en la Guía 3.0.
    void error
    void info
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[60vh] flex items-center justify-center p-8">
          <div className="max-w-md w-full rounded-xl border border-border bg-surface p-6 text-center">
            <AlertTriangle className="h-8 w-8 mx-auto text-warning" />
            <h2 className="mt-3 text-base font-semibold text-foreground">
              Algo salió mal
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              La pantalla no pudo cargarse. Intenta de nuevo; si el problema
              continúa, avisa a tu administrador.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 px-4 py-2 rounded-lg bg-primary text-primary-fg text-sm font-medium"
            >
              Recargar
            </button>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}