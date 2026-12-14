import { CLAVE_PALETA, PALETAS } from "@/lib/config/tema"

/**
 * Fija `data-paleta` antes del primer pintado.
 *
 * El mapa se GENERA desde PALETAS: el script no declara ninguna paleta, sólo
 * aplica la que el usuario eligió. `petroleo` se aplica quitando el atributo,
 * porque es el `:root`.
 */
export function ScriptPaleta() {
  const mapa = Object.fromEntries(
    PALETAS.filter((paleta) => paleta.dataPaleta).map((paleta) => [paleta.id, paleta.dataPaleta]),
  )

  const guion =
    "(function(){try{" +
    `var paletas=${JSON.stringify(mapa)};` +
    `var elegida=localStorage.getItem(${JSON.stringify(CLAVE_PALETA)});` +
    "var valor=paletas[elegida];" +
    'if(valor){document.documentElement.setAttribute("data-paleta",valor);}' +
    'else{document.documentElement.removeAttribute("data-paleta");}' +
    "}catch(e){/* localStorage bloqueado: se queda la paleta por defecto */}})();"

  return <script dangerouslySetInnerHTML={{ __html: guion }} />
}
