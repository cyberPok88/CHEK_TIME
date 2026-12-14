import * as React from "react"
import { BrandPanel } from "@/components/auth/brand-panel"
import { ThemeSwitcher } from "@/components/theme-switcher"

/**
 * COMPOSICION DE LAS PANTALLAS PUBLICAS.
 *
 * Asimetrica a proposito: 54 / 46. Un 50 / 50 recto parte la pantalla en dos
 * bloques del mismo peso y ninguno manda; el desbalance hace que se lea como
 * composicion y no como dos cajas pegadas.
 */
export function PantallaAuth({
  titulo,
  descripcion,
  children,
  pie,
}: {
  titulo: string
  descripcion?: string
  children: React.ReactNode
  pie?: React.ReactNode
}) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-[54fr_46fr]">
      <BrandPanel />

      <section className="flex flex-col justify-center px-6 py-12">
        <div className="mx-auto w-full max-w-sm">
          <header className="mb-8 space-y-1">
            {/*
              ⚠️ Wordmark compacto. El BrandPanel es hidden lg:flex, asi que sin
              esto el TELEFONO seria el unico dispositivo que nunca ve la marca.
            */}
            <p className="text-sm font-semibold tracking-tight text-primary lg:hidden">
              ChekTime
            </p>
            <h1 className="text-2xl font-semibold tracking-tight">{titulo}</h1>
            {descripcion && <p className="text-sm text-muted-foreground">{descripcion}</p>}
          </header>

          {children}

          {pie && <div className="mt-6">{pie}</div>}

          {/*
            El conmutador va DENTRO de la columna del formulario y no flotando:
            su panel mide 288 px y flotando taparia los campos. Aqui el usuario
            elige como va a leer antes de entrar, y encuentra lo mismo adentro.
          */}
          <div className="mt-10 border-t border-border pt-6">
            <ThemeSwitcher />
          </div>
        </div>
      </section>
    </main>
  )
}