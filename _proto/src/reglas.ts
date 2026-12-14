/**
 * Reglas legales con vigencia temporal.
 *
 * NUNCA escribir `if (anio === 2027)`. La jornada baja gradualmente hasta 2030
 * (transitorio Segundo) y el tope de horas extra sube (transitorio Cuarto).
 * Ver docs/01-analisis-requerimiento.md §5.
 */

import { MS_DIA } from './tiempo.ts';
import type { ReglaVigente } from './tipos.ts';

const H = 60;

export const TABLA_REGLAS: readonly ReglaVigente[] = [
  {
    etiqueta: 'LFT 2026',
    desde: '2026-01-01',
    jornadaSemanalMin: 48 * H,
    topeExtraSemanalMin: 9 * H,
    maximoDiarioMin: 12 * H,
    jornadaDiariaMin: 8 * H,
  },
  {
    etiqueta: 'LFT 2027',
    desde: '2027-01-01',
    jornadaSemanalMin: 46 * H,
    topeExtraSemanalMin: 9 * H,
    maximoDiarioMin: 12 * H,
    jornadaDiariaMin: 8 * H,
  },
  {
    etiqueta: 'LFT 2028',
    desde: '2028-01-01',
    jornadaSemanalMin: 44 * H,
    topeExtraSemanalMin: 10 * H,
    maximoDiarioMin: 12 * H,
    jornadaDiariaMin: 8 * H,
  },
  {
    etiqueta: 'LFT 2029',
    desde: '2029-01-01',
    jornadaSemanalMin: 42 * H,
    topeExtraSemanalMin: 11 * H,
    maximoDiarioMin: 12 * H,
    jornadaDiariaMin: 8 * H,
  },
  {
    etiqueta: 'LFT 2030',
    desde: '2030-01-01',
    jornadaSemanalMin: 40 * H,
    topeExtraSemanalMin: 12 * H,
    maximoDiarioMin: 12 * H,
    jornadaDiariaMin: 8 * H,
  },
] as const;

/** Regla vigente para un instante dado. */
export function reglaPara(t: number): ReglaVigente {
  let vigente = TABLA_REGLAS[0]!;
  for (const regla of TABLA_REGLAS) {
    if (t >= Date.parse(regla.desde)) vigente = regla;
  }
  return vigente;
}

/** Bandera de "esquema fuera de tope", usada por el simulador comercial. */
export interface EvaluacionEsquema {
  minutosTrabajoPorSemana: number;
  topeSemanalMin: number;
  excedenteSemanalMin: number;
  regla: ReglaVigente;
  cumpleJornadaSemanal: boolean;
  cumpleMaximoDiario: boolean;
  nota: string;
}

/**
 * Evalúa un patrón contra los topes legales vigentes a una fecha.
 * Es la base del "simulador de esquema" que se le muestra al prospecto:
 * cuantifica el riesgo en lugar de ocultarlo.
 */
export function evaluarEsquema(
  minutosTrabajoPorCiclo: number,
  minutosTrabajoPorDia: number,
  cicloMinutos: number,
  fechaReferencia: number,
): EvaluacionEsquema {
  const regla = reglaPara(fechaReferencia);
  // Horas por semana = trabajo del ciclo × (168 h / duración del ciclo).
  const factorSemanal = (7 * 24 * 60) / cicloMinutos;
  const porSemana = Math.round(minutosTrabajoPorCiclo * factorSemanal);
  const excedente = Math.max(0, porSemana - regla.jornadaSemanalMin);
  const cumpleJornada = excedente === 0;
  const cumpleDiario = minutosTrabajoPorDia <= regla.maximoDiarioMin;

  const nota = cumpleJornada && cumpleDiario
    ? 'Cumple los topes vigentes.'
    : [
        cumpleJornada ? null : `Excede la jornada semanal en ${Math.round(excedente / 60)} h.`,
        cumpleDiario
          ? null
          : `Excede el máximo diario de ${regla.maximoDiarioMin / 60} h.`,
      ]
        .filter(Boolean)
        .join(' ');

  return {
    minutosTrabajoPorSemana: porSemana,
    topeSemanalMin: regla.jornadaSemanalMin,
    excedenteSemanalMin: excedente,
    regla,
    cumpleJornadaSemanal: cumpleJornada,
    cumpleMaximoDiario: cumpleDiario,
    nota,
  };
}

/** UMA diaria vigente (INEGI). Se usa para estimar la exposición a multas. */
export const UMA_DIARIA_2026 = 117.31;
export const MULTA_MIN_UMA = 250;
export const MULTA_MAX_UMA = 5000;

export function rangoMulta(): { minimo: number; maximo: number } {
  return {
    minimo: MULTA_MIN_UMA * UMA_DIARIA_2026,
    maximo: MULTA_MAX_UMA * UMA_DIARIA_2026,
  };
}

export function diasDelPeriodo(desde: number, hasta: number): number {
  return Math.round((hasta - desde) / MS_DIA);
}
