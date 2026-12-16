import Image from "next/image"

/**
 * PANEL DE IDENTIDAD de las pantallas publicas.
 *
 * ⚠️ El fondo es bg-surface, NO un color fijo. En una app con 4 combinaciones de
 * tema, un panel permanentemente oscuro junto a un formulario claro no se lee
 * como identidad: se lee como un parche, y en la paleta clara la costura se ve.
 *
 * ⚠️ La marca es el LOGO de la app (`/img/logo.png`), no un wordmark de texto.
 * El PNG viene en negro sobre transparente: `dark:invert` lo vuelve blanco en
 * modo oscuro sin necesitar un segundo archivo. Por eso este bloque necesita
 * que la clase `dark` siga viviendo en <html> (next-themes).
 *
 * ⚠️ La composicion es una sola pieza: logo centrado y el tagline justo debajo.
 * El PNG trae margen transparente (su contenido ocupa ~75% del cuadro), por eso
 * el texto lleva margen negativo: sin el, el hueco se ve como si el texto
 * estuviera "muy abajo" aunque este pegado a la caja de la imagen.
 *
 * ⚠️ hidden lg:flex — en el telefono este panel no existe. Por eso el logo
 * compacto vive dentro del formulario (ver pantalla-auth.tsx).
 */
export function BrandPanel() {
  return (
    <aside className="relative hidden overflow-hidden border-r border-border bg-surface lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
      {/* Halo de marca: el acento del tema, sin color literal */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 top-1/2 h-72 w-72 -translate-y-1/2 rounded-full bg-primary/10 blur-3xl"
      />

      <div className="relative flex flex-1 flex-col items-center justify-center gap-6 text-center">
        <Image
          src="/img/logo.png"
          alt="ChekTime"
          width={2000}
          height={2000}
          sizes="(min-width: 1280px) 384px, 288px"
          className="h-72 w-72 dark:invert xl:h-96 xl:w-96"
        />

        <p className="-mt-16 max-w-sm text-2xl font-semibold leading-tight tracking-tight xl:-mt-20 xl:text-3xl">
          Cumple y registra tus jornadas.
        </p>
      </div>

      <p className="relative text-center text-xs text-muted-foreground">
        Registro electrónico de jornada · México
      </p>
    </aside>
  )
}
