const HORAS = Array.from({ length: 24 }, (_, hora) => hora)

/**
 * PANEL DE IDENTIDAD de las pantallas publicas.
 *
 * ⚠️ El fondo es bg-surface, NO un color fijo. En una app con 4 combinaciones de
 * tema, un panel permanentemente oscuro junto a un formulario claro no se lee
 * como identidad: se lee como un parche, y en la paleta clara la costura se ve.
 *
 * ⚠️ El motivo es una FRANJA HORARIA, no una greca. ChekTime registra tiempo:
 * 24 marcas de hora y un tramo resaltado (la jornada) dicen lo que hace el
 * producto sin ilustrar nada. El motivo se dibuja sobre currentColor con
 * text-foreground, asi que se invierte solo en modo oscuro.
 *
 * ⚠️ hidden lg:flex — en el telefono este panel no existe. Por eso el wordmark
 * compacto vive dentro del formulario (ver pantalla-auth.tsx).
 */
export function BrandPanel() {
  return (
    <aside className="relative hidden overflow-hidden bg-surface lg:flex lg:flex-col lg:justify-between lg:p-12">
      <svg
        aria-hidden="true"
        viewBox="0 0 480 240"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        {/* Las 24 horas, con marca mas alta cada 3 y cada 6 */}
        <g className="text-foreground" opacity="0.045">
          {HORAS.map((hora) => {
            const x = 8 + hora * 19.5
            const alto = hora % 6 === 0 ? 26 : hora % 3 === 0 ? 16 : 9
            return (
              <rect key={hora} x={x} y={120 - alto} width={1.5} height={alto} fill="currentColor" />
            )
          })}
          <line x1="0" y1="120" x2="480" y2="120" stroke="currentColor" strokeWidth="1" />
        </g>

        {/* El unico acento de la pantalla: la jornada, de las 8 a las 18 */}
        <g className="text-primary">
          <rect x="164" y="116" width="191" height="3" rx="1.5" fill="currentColor" opacity="0.85" />
          <rect x="162" y="111" width="4" height="13" rx="2" fill="currentColor" />
          <rect x="353" y="111" width="4" height="13" rx="2" fill="currentColor" />
        </g>
      </svg>

      <div className="relative space-y-2">
        <p className="text-2xl font-bold tracking-tight">ChekTime</p>
        <p className="max-w-xs text-sm text-muted-foreground">
          Cumple y registra tus jornadas.
        </p>
      </div>

      <p className="relative text-xs text-muted-foreground">
        Registro electrónico de jornada · México
      </p>
    </aside>
  )
}