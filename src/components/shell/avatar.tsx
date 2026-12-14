/**
 * Iniciales del usuario.
 *
 * Sin color por usuario a propósito: el sistema no tiene paleta de identidad y
 * los tokens `acc-*` son acentos semánticos de módulo, no de persona.
 */
export function Avatar({ nombre, className }: { nombre: string; className?: string }) {
  const partes = nombre.trim().split(/\s+/).filter(Boolean)
  const iniciales = (partes[0]?.[0] ?? "?") + (partes[1]?.[0] ?? "")

  return (
    <span
      title={nombre}
      aria-hidden
      className={
        "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full " +
        "bg-primary-bg text-xs font-semibold uppercase text-primary " +
        (className ?? "")
      }
    >
      {iniciales}
    </span>
  )
}
