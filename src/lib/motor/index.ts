/**
 * API pública del motor. Todo lo que la app necesita está aquí.
 */

export * from './tipos';
export { calcularPeriodo, CONFIG_POR_DEFECTO } from './motor';
export type { DetalleDia, ResultadoPeriodo, ResultadoSemana } from './motor';
export {
  bloquesDelPatron,
  expandirOcurrencias,
  siguienteOcurrencia,
  CUENTA_COMO_TRABAJO,
  CUENTA_COMO_PRESENCIA,
} from './ocurrencias';
export type { BloquePatron, Ocurrencia } from './ocurrencias';
export {
  patronPorDia,
  patronSemanal,
  patronCiclico,
  minutosDelPatron,
  horaAMinutos,
} from './patrones';
export {
  TABLA_REGLAS,
  reglaPara,
  evaluarEsquema,
  rangoMulta,
  UMA_DIARIA_2026,
} from './reglas';
export type { EvaluacionEsquema } from './reglas';
export { formatearDuracion, formatearFecha, formatearFechaHora, aHorasDecimales } from './tiempo';
