import * as React from "react"
import Image from "next/image"
import { BrandPanel } from "@/components/auth/brand-panel"
import { Apariencia } from "@/components/shell/apariencia"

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
    <main className="relative grid min-h-dvh lg:grid-cols-[54fr_46fr]">
      <BrandPanel />

      {/*
        El conmutador de tema es el MISMO control del topbar (Apariencia): un
        botón compacto que abre la tarjeta de 288 px como desplegable. Va
        flotando arriba a la derecha y ya no ocupa espacio en la columna del
        formulario, que es lo que obligaba a hacer scroll en pantallas bajas.
      */}
      <div className="absolute right-4 top-4 z-40 sm:right-6 sm:top-6">
        <Apariencia />
      </div>

      <section className="flex flex-col justify-center px-6 py-8 sm:py-12">
        <div className="mx-auto w-full max-w-sm">
          <header className="mb-8 space-y-1">
            {/*
              ⚠️ Logo compacto. El BrandPanel es hidden lg:flex, asi que sin
              esto el TELEFONO seria el unico dispositivo que nunca ve la marca.
              Es el mismo PNG que el panel; `dark:invert` lo aclara en oscuro.
            */}
            <Image
              src="/img/logo.png"
              alt="ChekTime"
              width={2000}
              height={2000}
              sizes="160px"
              className="h-20 w-20 dark:invert lg:hidden"
            />
            <h1 className="text-2xl font-semibold tracking-tight">{titulo}</h1>
            {descripcion && <p className="text-sm text-muted-foreground">{descripcion}</p>}
          </header>

          {children}

          {pie && <div className="mt-6">{pie}</div>}
        </div>
      </section>
    </main>
  )
}
