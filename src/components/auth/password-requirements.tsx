import { estadoContrasena } from "@/lib/validaciones/auth"
import { cn } from "@/lib/utils"

/**
 * CHECKLIST DE CONTRASENA.
 *
 * No tiene estado propio ni lista propia: consume estadoContrasena(), que es
 * la MISMA fuente que usa el esquema Zod. Si aqui hubiera una lista paralela,
 * un dia el formulario se pintaria en verde con una contrasena que el servidor
 * rechaza.
 */
export function PasswordRequirements({ valor }: { valor: string }) {
  const requisitos = estadoContrasena(valor)

  return (
    <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1" aria-live="polite">
      {requisitos.map((requisito) => (
        <li
          key={requisito.id}
          className={cn(
            "flex items-center gap-1.5 text-xs transition-colors",
            requisito.cumple ? "text-success" : "text-muted-foreground",
          )}
        >
          <span aria-hidden="true" className="w-3 shrink-0">
            {requisito.cumple ? "✓" : "·"}
          </span>
          <span>{requisito.etiqueta}</span>
        </li>
      ))}
    </ul>
  )
}