/**
 * Fábricas de patrones de turno.
 *
 * Todo turno se expresa con el mismo modelo de ciclo anclado: no hay
 * "tipos de turno" especiales en el código.
 */

import { aMs, MS_MIN } from './tiempo.ts';
import type { PatronTurno, Segmento } from './tipos.ts';

const MIN_DIA = 24 * 60;

/** "18:00" → 1080 */
export function horaAMinutos(hora: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hora.trim());
  if (!m) throw new Error(`Hora inválida: ${hora}`);
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) throw new Error(`Hora inválida: ${hora}`);
  return h * 60 + min;
}

/** Minutos transcurridos del día local de un instante. */
export function minutosDelDiaLocal(t: number): number {
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Mexico_City',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date(t));
  const h = Number(partes.find((p) => p.type === 'hour')?.value ?? '0');
  const min = Number(partes.find((p) => p.type === 'minute')?.value ?? '0');
  return (h % 24) * 60 + min;
}

interface OpcionesTurnoPorDia {
  readonly nombre: string;
  /** Inicio del primer turno, ISO con offset. Define también la fase del ciclo. */
  readonly primeraEntrada: string;
  /** Hora de salida, "HH:MM". Puede ser menor que la entrada (turno nocturno). */
  readonly salidaHora: string;
  readonly comidaMin?: number;
  readonly etiquetaComida?: string;
}

/**
 * Turno que se repite cada día: oficina 9-18, matutino, nocturno 22-06, etc.
 * El ciclo es de 24 h y el ancla fija la hora de entrada.
 */
export function patronPorDia(opts: OpcionesTurnoPorDia): PatronTurno {
  const ancla = aMs(opts.primeraEntrada);
  const inicioMin = minutosDelDiaLocal(ancla);
  const salidaMin = horaAMinutos(opts.salidaHora);
  const total = (salidaMin - inicioMin + MIN_DIA) % MIN_DIA;
  if (total === 0) throw new Error('La salida no puede ser igual a la entrada');

  const comida = opts.comidaMin ?? 0;
  const trabajo = total - comida;
  if (trabajo <= 0) throw new Error('La comida no puede consumir todo el turno');

  const segmentos: Segmento[] = [];
  if (comida === 0) {
    segmentos.push({ inicioMin: 0, duracionMin: trabajo, tipo: 'TRABAJO', etiqueta: 'Jornada' });
  } else {
    const mitad = Math.floor(trabajo / 2);
    segmentos.push({ inicioMin: 0, duracionMin: mitad, tipo: 'TRABAJO', etiqueta: 'Jornada 1' });
    segmentos.push({
      inicioMin: mitad,
      duracionMin: comida,
      tipo: 'DESCANSO_NO_PAGADO',
      etiqueta: opts.etiquetaComida ?? 'Comida',
    });
    segmentos.push({
      inicioMin: mitad + comida,
      duracionMin: trabajo - mitad,
      tipo: 'TRABAJO',
      etiqueta: 'Jornada 2',
    });
  }

  return { nombre: opts.nombre, cicloMinutos: MIN_DIA, ancla: opts.primeraEntrada, segmentos };
}

interface OpcionesPatronSemanal {
  readonly nombre: string;
  /** Debe ser lunes a la hora de entrada. */
  readonly primeraEntrada: string;
  readonly salidaHora: string;
  readonly comidaMin?: number;
  /** Días en que se trabaja: 1 = lunes … 7 = domingo. */
  readonly dias: readonly number[];
}

/**
 * Ciclo semanal: varias jornadas dentro de un ciclo de 7 días.
 * Es el caso "normal" de oficina con descanso en fin de semana.
 */
export function patronSemanal(opts: OpcionesPatronSemanal): PatronTurno {
  const ancla = aMs(opts.primeraEntrada);
  const inicioMin = minutosDelDiaLocal(ancla);
  const salidaMin = horaAMinutos(opts.salidaHora);
  const total = (salidaMin - inicioMin + MIN_DIA) % MIN_DIA;
  const comida = opts.comidaMin ?? 0;
  const trabajo = total - comida;
  const cicloMinutos = 7 * MIN_DIA;

  const segmentos: Segmento[] = [];
  for (const dow of opts.dias) {
    const base = (dow - 1) * MIN_DIA;
    if (comida === 0) {
      segmentos.push({ inicioMin: base, duracionMin: trabajo, tipo: 'TRABAJO', etiqueta: `Día ${dow}` });
    } else {
      const mitad = Math.floor(trabajo / 2);
      segmentos.push({ inicioMin: base, duracionMin: mitad, tipo: 'TRABAJO', etiqueta: `Día ${dow} A` });
      segmentos.push({ inicioMin: base + mitad, duracionMin: comida, tipo: 'DESCANSO_NO_PAGADO', etiqueta: `Comida ${dow}` });
      segmentos.push({
        inicioMin: base + mitad + comida,
        duracionMin: trabajo - mitad,
        tipo: 'TRABAJO',
        etiqueta: `Día ${dow} B`,
      });
    }
  }

  return { nombre: opts.nombre, cicloMinutos, ancla: opts.primeraEntrada, segmentos };
}

interface OpcionesCiclico {
  readonly nombre: string;
  readonly primeraEntrada: string;
  readonly horasTrabajo: number;
  readonly horasDescanso: number;
  /** Horas de descanso DENTRO del turno (guardia dormida). Se modelan como presencia. */
  readonly horasGuardiaDescanso?: number;
}

/** 12x12, 12x24, 24x24, 24x48: un ciclo con una sola jornada. */
export function patronCiclico(opts: OpcionesCiclico): PatronTurno {
  const trabajoMin = opts.horasTrabajo * 60;
  const guardiaMin = (opts.horasGuardiaDescanso ?? 0) * 60;
  const cicloMinutos = (opts.horasTrabajo + opts.horasDescanso) * 60;

  if (guardiaMin > trabajoMin) throw new Error('El descanso de guardia no cabe en el turno');

  const segmentos: Segmento[] = [];
  if (guardiaMin === 0) {
    segmentos.push({ inicioMin: 0, duracionMin: trabajoMin, tipo: 'TRABAJO', etiqueta: 'Turno' });
  } else {
    const efectivo = trabajoMin - guardiaMin;
    const primeraParte = Math.floor(efectivo / 2);
    segmentos.push({ inicioMin: 0, duracionMin: primeraParte, tipo: 'TRABAJO', etiqueta: 'Turno A' });
    segmentos.push({
      inicioMin: primeraParte,
      duracionMin: guardiaMin,
      tipo: 'GUARDIA_DESCANSO',
      etiqueta: 'Descanso en guardia',
    });
    segmentos.push({
      inicioMin: primeraParte + guardiaMin,
      duracionMin: efectivo - primeraParte,
      tipo: 'TRABAJO',
      etiqueta: 'Turno B',
    });
  }

  const finJornada = segmentos.at(-1)!.inicioMin + segmentos.at(-1)!.duracionMin;
  if (cicloMinutos - finJornada > 0) {
    segmentos.push({
      inicioMin: finJornada,
      duracionMin: cicloMinutos - finJornada,
      tipo: 'DESCANSO_ENTRE_JORNADAS',
      etiqueta: 'Descanso entre turnos',
    });
  }

  return { nombre: opts.nombre, cicloMinutos, ancla: opts.primeraEntrada, segmentos };
}

/** Minutos de trabajo efectivo que contiene un ciclo completo del patrón. */
export function minutosDelPatron(patron: PatronTurno): number {
  return patron.segmentos
    .filter((s) => s.tipo === 'TRABAJO' || s.tipo === 'DESCANSO_PAGADO' || s.tipo === 'GUARDIA_ACTIVA')
    .reduce((acc, s) => acc + s.duracionMin, 0);
}

export { MS_MIN };
