/**
 * ESPACIOS DE TRABAJO — el menú agrupado por lo que la persona hace, no por cómo
 * se llama la tabla.
 *
 * ⚠️ Esto NO concede ni quita acceso. El filtro por permisos ya ocurrió en la
 *    consulta del catálogo; aquí sólo se decide bajo qué título se agrupa lo que
 *    el rol YA puede abrir. Un rol sin pantallas en un espacio no ve el espacio.
 *
 * ⚠️ Una pantalla nueva sin fila en `ESPACIO_POR_CLAVE` no desaparece: cae en
 *    «Otros», al final. El cajón existe para que el menú nunca oculte nada.
 */

export interface Espacio {
  id: string
  nombre: string
  /** Qué se hace en este espacio, en una línea. Respaldo de las descripciones. */
  sub: string
}

/** El orden de este arreglo es el orden del menú. */
export const ESPACIOS: Espacio[] = [
  { id: "jornada", nombre: "Mi jornada", sub: "Marcar y corregir" },
  { id: "equipo", nombre: "Equipo", sub: "Personas, horarios y dispositivos" },
  { id: "cumplimiento", nombre: "Cumplimiento", sub: "Incidencias, cortes y evidencia" },
  { id: "analisis", nombre: "Análisis", sub: "Horas por persona y exportaciones" },
  { id: "administracion", nombre: "Administración", sub: "Empresa y permisos" },
]

/** El cajón de lo que no tiene espacio asignado. */
const OTROS = "otros"

/** A qué espacio pertenece cada una de las pantallas del catálogo. */
const ESPACIO_POR_CLAVE: Record<string, string> = {
  marcajes: "jornada",
  correcciones: "jornada",
  empleados: "equipo",
  turnos: "equipo",
  // Guía 1.2 — la programación semanal vive junto a turnos: se asignan patrones por día.
  programacion: "equipo",
  // 1.7 — la clave interna sigue siendo `canales`; la pantalla visible es Dispositivos.
  canales: "equipo",
  incidencias: "cumplimiento",
  cortes: "cumplimiento",
  acuerdos: "cumplimiento",
  auditoria: "cumplimiento",
  reportes: "analisis",
  exportaciones: "analisis",
  configuracion: "administracion",
  seguridad: "administracion",
  // Guía 1.0 — el hub de catálogos es administración: se edita una vez y afecta a todo.
  catalogos: "administracion",
}

/**
 * Una línea por pantalla, para los accesos del inicio.
 *
 * Vive en código y no en la base a propósito: es texto de interfaz, no un dato
 * del catálogo, y no hay columna que lo guarde.
 */
const DESCRIPCION: Record<string, string> = {
  marcajes: "Asistencia del día",
  correcciones: "Ajusta un marcaje olvidado",
  empleados: "Altas, datos y bajas",
  turnos: "Horarios y patrones",
  programacion: "Asigna patrones por día",
  canales: "Relojes checadores",
  incidencias: "Retardos, faltas y permisos",
  cortes: "Cierra el periodo",
  acuerdos: "Firma de la jornada",
  auditoria: "Quién cambió qué",
  reportes: "Horas por persona",
  exportaciones: "Evidencia para inspección",
  configuracion: "Datos fiscales y reglas",
  seguridad: "Invita y ajusta permisos",
  catalogos: "Festivos, motivos y parámetros",
}

/** Espacio de una pantalla por su clave. Desconocida → «otros». */
export function espacioDe(clave: string): string {
  return ESPACIO_POR_CLAVE[clave] ?? OTROS
}

/** Nombre visible de un espacio, incluido el cajón. */
export function nombreDeEspacio(id: string): string {
  return ESPACIOS.find((espacio) => espacio.id === id)?.nombre ?? "Otros"
}

/** Posición de un espacio en el menú. «Otros» va al final. */
export function ordenDeEspacio(id: string): number {
  const indice = ESPACIOS.findIndex((espacio) => espacio.id === id)
  return indice === -1 ? ESPACIOS.length : indice
}

/** Descripción de una pantalla para el inicio, con respaldo en su espacio. */
export function descripcionDe(clave: string): string {
  const propia = DESCRIPCION[clave]
  if (propia) return propia

  const espacio = ESPACIOS.find((candidato) => candidato.id === espacioDe(clave))
  return espacio?.sub ?? "Abre esta pantalla"
}
