"use client"

import type { ReactNode } from "react"

import { X } from "lucide-react"
import { cn } from "@/lib/utils"

/** Un filtro aplicado, con su aspa para quitarlo. */
export function ChipFiltro({
  children,
  onQuitar,
  className,
}: {
  children: ReactNode
  onQuitar: () => void
  className?: string
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border border-border bg-surface-2 py-0.5 pl-2.5 pr-1 text-[11px] text-foreground",
        className,
      )}
    >
      {children}
      <button
        type="button"
        onClick={onQuitar}
        className="rounded-full p-0.5 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
      >
        <X aria-hidden className="h-3 w-3" />
        <span className="sr-only">Quitar filtro</span>
      </button>
    </span>
  )
}
