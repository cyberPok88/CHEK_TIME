"use client"

import * as React from "react"
import { ThemeProvider as NextThemesProvider } from "next-themes"

/**
 * Wrapper de next-themes.
 *
 * Se ocupa del eje MODO (clase .dark en <html>). El eje PALETA (atributo
 * data-paleta) lo maneja el ThemeSwitcher, porque next-themes no sabe de
 * paletas. Dos ejes, dos duenios.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      {children}
    </NextThemesProvider>
  )
}