import { ThemeSwitcher } from "@/components/theme-switcher"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { CheckCircle2, Clock, AlertTriangle, XCircle } from "lucide-react"

import {
  formatearDuracion,
  formatearFecha,
  formatearFechaHora,
  formatearFolio,
  formatearMoneda,
  formatearPorcentaje,
} from "@/lib/formato"
import { Decimal, centavosADecimal, decimalACentavos, redondear2, sumar } from "@/lib/dinero"
import { serializarCsv } from "@/lib/csv"
import { generarPdf, pdfADataUrl } from "@/lib/pdf"
import { generarQrDataUrl } from "@/lib/qr"

/**
 * Página de verificación — Guías 0.1 y 0.2.
 *
 * No es una pantalla del producto. Es el banco de pruebas del sistema visual y
 * de la capa funcional. Es un Server Component: todo se calcula en el servidor
 * y llega resuelto en el HTML.
 */

const ESTADOS = [
  {
    id: "a-tiempo",
    etiqueta: "A tiempo",
    detalle: "El registro cumple la jornada declarada",
    icono: CheckCircle2,
    clases: "bg-success-bg text-success border-success/30",
  },
  {
    id: "retardo",
    etiqueta: "Retardo",
    detalle: "Excede la tolerancia configurada",
    icono: Clock,
    clases: "bg-warning-bg text-warning border-warning/30",
  },
  {
    id: "extra",
    etiqueta: "Hora extra",
    detalle: "Tiempo por encima de la jornada ordinaria",
    icono: AlertTriangle,
    clases: "bg-info-bg text-info border-info/30",
  },
  {
    id: "falta",
    etiqueta: "Falta",
    detalle: "Turno sin ningún marcaje",
    icono: XCircle,
    clases: "bg-destructive-bg text-destructive border-destructive/30",
  },
] as const

const FOLIO_DEMO = formatearFolio("FOLIO", 142, 2027)

/** Demos que pueden fallar en el runtime del servidor: nunca rompen el build. */
async function generarArtefactos() {
  const resultado: {
    pdf: { dataUrl: string; bytes: number } | null
    qr: string | null
    errorPdf: string | null
    errorQr: string | null
  } = { pdf: null, qr: null, errorPdf: null, errorQr: null }

  try {
    const bytes = await generarPdf({
      titulo: "Acuerdo de registro de jornada",
      subtitulo: "Documento de demostración — Guía 0.2",
      emisor: "ChekTime",
      lineas: [
        "Este documento se genera de forma vectorial, no rasterizada.",
        "El texto es seleccionable y el resultado no depende del navegador.",
        "El pie lleva folio y huella para poder dictarlos por teléfono.",
      ],
      folio: FOLIO_DEMO,
      huella: "sha256:3f9a1c7e0b4d2a86",
    })
    resultado.pdf = { dataUrl: pdfADataUrl(bytes), bytes: bytes.length }
  } catch (error) {
    resultado.errorPdf = error instanceof Error ? error.message : "Error desconocido"
  }

  try {
    resultado.qr = await generarQrDataUrl(FOLIO_DEMO, { tamano: 192 })
  } catch (error) {
    resultado.errorQr = error instanceof Error ? error.message : "Error desconocido"
  }

  return resultado
}

export default async function PaginaVerificacion() {
  const { pdf, qr, errorPdf, errorQr } = await generarArtefactos()

  // Aritmetica: el mismo calculo en float y en decimal.
  const sumaFloat = 0.1 + 0.2
  const sumaDecimal = sumar("0.1", "0.2").toString()

  const csvDemo = serializarCsv([
    { empleado: "A. Ramírez", turno: "05:00-14:00", minutos: 480, estado: "A tiempo" },
    { empleado: "M. Cortés", turno: "06:00-15:00", minutos: 449, estado: "Retardo" },
  ])

  return (
    <main className="min-h-screen p-8">
      <div className="mx-auto max-w-5xl space-y-8">
        <header className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            ChekTime · verificación del sistema
          </p>
          <h1 className="text-3xl font-extrabold tracking-tight">ChekTime</h1>
          <p className="text-muted-foreground">Cumple y registra tus jornadas.</p>
        </header>

        <div className="grid gap-8 lg:grid-cols-[18rem_1fr]">
          <aside className="space-y-3">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
              Combinaciones
            </h2>
            <ThemeSwitcher />
            <p className="text-xs text-muted-foreground leading-relaxed">
              2 paletas × 2 modos = 4 combinaciones. La paleta y el modo se guardan
              en claves distintas.
            </p>
          </aside>

          <div className="space-y-6">
            <section className="rounded-xl border border-border bg-surface p-5">
              <h2 className="text-sm font-semibold">Estados de marcaje</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Cuatro tokens distintos. Deben ser distinguibles en las 4
                combinaciones: un retardo nunca puede verse verde.
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {ESTADOS.map((estado) => {
                  const Icono = estado.icono
                  return (
                    <div
                      key={estado.id}
                      className={`flex items-start gap-3 rounded-lg border p-3 ${estado.clases}`}
                    >
                      <Icono className="h-4 w-4 mt-0.5 shrink-0" />
                      <div>
                        <p className="text-sm font-semibold">{estado.etiqueta}</p>
                        <p className="text-xs opacity-80">{estado.detalle}</p>
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>

            <section className="rounded-xl border border-border bg-surface p-5">
              <h2 className="text-sm font-semibold">Escalera de superficie</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                La elevación es borde + superficie, no sombra.
              </p>
              <div className="mt-4 grid grid-cols-4 gap-2">
                {["bg-background", "bg-surface", "bg-surface-raised", "bg-surface-overlay"].map((c) => (
                  <div key={c} className={`h-16 rounded-lg border border-border ${c}`} />
                ))}
              </div>
            </section>

            <section className="rounded-xl border border-border bg-surface p-5">
              <h2 className="text-sm font-semibold">Botones</h2>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Button>Registrar entrada</Button>
                <Button variant="secondary">Solicitar corrección</Button>
                <Button variant="outline">Exportar</Button>
                <Button variant="ghost">Cancelar</Button>
                <Button variant="destructive">Cerrar corte</Button>
                <Button variant="link">Ver bitácora</Button>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button size="sm">sm</Button>
                <Button size="md">md</Button>
                <Button size="lg">lg</Button>
                <Button size="icon" aria-label="icono">·</Button>
              </div>
            </section>

            <section className="rounded-xl border border-border bg-surface p-5">
              <h2 className="text-sm font-semibold">Campo con foco del acento</h2>
              <div className="mt-4 max-w-sm space-y-2">
                <Label htmlFor="pin">PIN de marcaje</Label>
                <Input id="pin" type="password" placeholder="••••" inputMode="numeric" />
                <p className="text-xs text-muted-foreground">
                  El foco usa el anillo del acento activo.
                </p>
              </div>
            </section>

            <section className="rounded-xl border border-border bg-surface p-5">
              <h2 className="text-sm font-semibold">Datos que se comparan</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Folios y huellas usan la monoespaciada: se dictan y se comparan
                carácter por carácter.
              </p>
              <div className="mt-3 space-y-1">
                <p className="font-mono text-sm">{FOLIO_DEMO}</p>
                <p className="font-mono text-xs text-muted-foreground break-all">
                  sha256:3f9a1c7e0b4d2a86c5e1f0b9d7a4c2e83f9a1c7e0b4d2a86c5e1f0b9d7a4c2e8
                </p>
              </div>
            </section>

            {/* ═══ Capa funcional — Guía 0.2 ═══════════════════════════════ */}
            <section className="rounded-xl border border-border bg-surface p-5">
              <h2 className="text-sm font-semibold">Formato (es-MX)</h2>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                <p className="text-sm">
                  <span className="text-muted-foreground">Moneda: </span>
                  {formatearMoneda(1234567)}
                </p>
                <p className="text-sm">
                  <span className="text-muted-foreground">Fecha: </span>
                  {formatearFecha("2027-01-04T15:00:00Z")}
                </p>
                <p className="text-sm">
                  <span className="text-muted-foreground">Fecha y hora: </span>
                  {formatearFechaHora("2027-01-04T15:00:00Z")}
                </p>
                <p className="text-sm">
                  <span className="text-muted-foreground">Duración: </span>
                  {formatearDuracion(440)}
                </p>
                <p className="text-sm">
                  <span className="text-muted-foreground">Porcentaje: </span>
                  {formatearPorcentaje(0.8734)}
                </p>
                <p className="text-sm">
                  <span className="text-muted-foreground">Folio: </span>
                  <span className="font-mono">{FOLIO_DEMO}</span>
                </p>
              </div>
            </section>

            <section className="rounded-xl border border-border bg-surface p-5">
              <h2 className="text-sm font-semibold">Aritmética exacta de dinero</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                La misma suma, en punto flotante y en decimal.
              </p>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                <p className="text-sm">
                  <span className="text-muted-foreground">float 0.1 + 0.2 = </span>
                  <span className="font-mono text-destructive">{String(sumaFloat)}</span>
                </p>
                <p className="text-sm">
                  <span className="text-muted-foreground">decimal = </span>
                  <span className="font-mono text-success">{sumaDecimal}</span>
                </p>
                <p className="text-sm">
                  <span className="text-muted-foreground">12345 centavos → </span>
                  <span className="font-mono">{centavosADecimal(12345).toString()}</span>
                </p>
                <p className="text-sm">
                  <span className="text-muted-foreground">123.456 → centavos </span>
                  <span className="font-mono">{decimalACentavos("123.456")}</span>
                </p>
                <p className="text-sm">
                  <span className="text-muted-foreground">redondear2(2.345) = </span>
                  <span className="font-mono">{redondear2("2.345").toString()}</span>
                </p>
                <p className="text-sm">
                  <span className="text-muted-foreground">es Decimal: </span>
                  <span className="font-mono">{String(new Decimal(1) instanceof Decimal)}</span>
                </p>
              </div>
            </section>

            <section className="rounded-xl border border-border bg-surface p-5">
              <h2 className="text-sm font-semibold">CSV canónico</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Con BOM inicial para que Excel lea los acentos. El BOM se muestra
                como <span className="font-mono">\uFEFF</span> en el volcado.
              </p>
              <pre className="mt-3 overflow-x-auto rounded-lg border border-border bg-background p-3 font-mono text-xs">
                {JSON.stringify(csvDemo.slice(0, 1)) + "…"}
              </pre>
              <pre className="mt-2 overflow-x-auto rounded-lg border border-border bg-background p-3 font-mono text-xs">
                {csvDemo.replace(/^\uFEFF/, "").trim()}
              </pre>
            </section>

            <section className="rounded-xl border border-border bg-surface p-5">
              <h2 className="text-sm font-semibold">PDF vectorial</h2>
              {pdf ? (
                <div className="mt-3 space-y-2">
                  <p className="text-sm">
                    Generado: <span className="font-mono">{pdf.bytes} bytes</span> ·
                    texto seleccionable, sin rasterizar.
                  </p>
                  <a
                    href={pdf.dataUrl}
                    download="acuerdo-demo.pdf"
                    className="inline-flex items-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-fg"
                  >
                    Descargar el PDF de demostración
                  </a>
                </div>
              ) : (
                <p className="mt-3 text-sm text-destructive">
                  No se pudo generar el PDF: {errorPdf}
                </p>
              )}
            </section>

            <section className="rounded-xl border border-border bg-surface p-5">
              <h2 className="text-sm font-semibold">QR de verificación</h2>
              {qr ? (
                <div className="mt-3 flex items-center gap-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={qr} alt={`QR del folio ${FOLIO_DEMO}`} width={96} height={96} />
                  <p className="text-xs text-muted-foreground">
                    Contenido: <span className="font-mono">{FOLIO_DEMO}</span>
                  </p>
                </div>
              ) : (
                <p className="mt-3 text-sm text-destructive">
                  No se pudo generar el QR: {errorQr}
                </p>
              )}
            </section>
          </div>
        </div>

        <footer className="border-t border-border pt-4 text-xs text-muted-foreground">
          Guías 0.1 y 0.2 · el sistema está verificado cuando los 4 estados son
          distinguibles en las 4 combinaciones y cada utilidad produce su artefacto.
        </footer>
      </div>
    </main>
  )
}