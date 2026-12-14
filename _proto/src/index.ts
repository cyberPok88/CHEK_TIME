/**
 * API pública del motor. Todo lo que la app necesita está aquí.
 */

export * from './tipos.ts';
export { calcularPeriodo, CONFIG_POR_DEFECTO } from './motor.ts';
export type { DetalleDia, ResultadoPeriodo, ResultadoSemana } from './motor.ts';
export {
  bloquesDelPatron,
  expandirOcurrencias,
  siguienteOcurrencia,
  CUENTA_COMO_TRABAJO,
  CUENTA_COMO_PRESENCIA,
} from './ocurrencias.ts';
export type { BloquePatron, Ocurrencia } from './ocurrencias.ts';
export {
  patronPorDia,
  patronSemanal,
  patronCiclico,
  minutosDelPatron,
  horaAMinutos,
} from './patrones.ts';
export {
  TABLA_REGLAS,
  reglaPara,
  evaluarEsquema,
  rangoMulta,
  UMA_DIARIA_2026,
} from './reglas.ts';
export type { EvaluacionEsquema } from './reglas.ts';
export { formatearDuracion, formatearFecha, formatearFechaHora, aHorasDecimales } from './tiempo.ts';
