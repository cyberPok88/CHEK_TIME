import { Pildora } from "@/components/data-table/celdas/pildora"
import { fechaHora, type EstadoCanal } from "@/types/marcajes"

/**
 * El estado del equipo, en la cabecera de la pantalla (D4).
 *
 * ⭐ `en_linea` lo calcula el servidor: el último latido debe caer dentro de los 2
 *    minutos. El equipo late cada 30 s; 2 min = 4 latidos perdidos.
 *
 * ⚠️ `ultima_sincronizacion` NO se mueve con el latido: sigue siendo la última checada.
 *    Por eso el componente muestra las DOS fechas por separado (M12).
 */
export function EstadoEquipo({ canal }: { canal: EstadoCanal | null }) {
  if (!canal) {
    return (
      <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-muted-foreground">
        <Pildora tono="neutro">Sin canal</Pildora>
        <span>No hay un canal de captura activo para esta empresa.</span>
      </div>
    )
  }

  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-muted-foreground">
      <Pildora
        tono={canal.en_linea ? "exito" : "aviso"}
        title="El equipo late cada 30 s; más de 2 minutos sin latido se muestra como «Sin latido»"
      >
        {canal.en_linea ? "En línea" : "Sin latido"}
      </Pildora>
      <span className="font-medium text-foreground">{canal.nombre}</span>
      <span>· Último latido: {fechaHora(canal.ultimo_latido_en)}</span>
      <span>· Última checada: {fechaHora(canal.ultima_sincronizacion)}</span>
    </div>
  )
}
