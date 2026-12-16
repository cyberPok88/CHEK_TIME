/**
 * MANUAL DE VINCULACIÓN (Guía 1.7).
 *
 * Dumb: solo texto. El agente no se descarga desde la app y la comparación
 * del NS es manual (D3).
 */
export function ManualVinculacion() {
  return (
    <div className="space-y-3 text-[13px] leading-relaxed text-foreground">
      <p className="text-[12.5px] text-muted-foreground">
        La vinculación tiene un orden: el reloj da su NS, el admin lo captura aquí y la app
        entrega la URL con token para que el técnico la aplique con el agente local.
      </p>

      <ol className="list-decimal space-y-2 pl-5">
        <li>
          Enciende el reloj en la LAN y ejecuta el <strong>agente local</strong> en el equipo
          del técnico (<code className="font-mono text-[11.5px]">herramientas/agente-reloj/</code>).
        </li>
        <li>
          Conéctate por ISAPI (IP, usuario admin, contraseña). El agente muestra el{" "}
          <strong>NS corto</strong> del reloj.
        </li>
        <li>Captura ese NS en la pestaña Datos de este alta, junto con el nombre y el Centro de trabajo.</li>
        <li>
          Al guardar, la app muestra la URL con token. Pégala en el agente y{" "}
          <strong>compara a ojo</strong> que el NS de la app sea el mismo que muestra el agente.
        </li>
        <li>
          El agente escribe <code className="font-mono text-[11.5px]">httpHosts</code> y lee de
          vuelta. La app confirma la entrega con el latido o con una checada de prueba.
        </li>
      </ol>

      <div className="rounded-md border border-warning/40 bg-warning-bg/40 px-3 py-2 text-[12.5px] text-muted-foreground">
        <strong className="text-foreground">El agente no se descarga desde esta app.</strong>{" "}
        Lo ejecuta el técnico en la LAN; este manual no tiene enlace de descarga.
      </div>

      <p className="text-[12px] text-muted-foreground">
        La URL con token se muestra una sola vez. Si se pierde, se rota el token desde la fila
        del dispositivo. La contraseña del reloj no se guarda en el agente ni en la app.
      </p>
    </div>
  )
}
