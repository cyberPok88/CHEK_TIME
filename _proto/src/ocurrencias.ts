/**
 * Expansión de patrones de turno a JORNADAS con fecha y hora absolutas.
 *
 * El turno NO es una propiedad del día: es una función del tiempo.
 * `ciclo(k) = ancla + k × ciclo`, y dentro de cada ciclo puede haber varias jornadas
 * (el ciclo semanal de oficina tiene cinco).
 */

import { aMs, MS_MIN } from './tiempo.ts';
import type { PatronTurno, Segmento, TipoSegmento } from './tipos.ts';

/** Qué segmentos cuentan como tiempo trabajado (y por tanto se pagan). */
export const CUENTA_COMO_TRABAJO: Readonly<Record<TipoSegmento, boolean>> = {
  TRABAJO: true,
  DESCANSO_PAGADO: true,
  DESCANSO_NO_PAGADO: false,
  GUARDIA_DESCANSO: false,
  GUARDIA_ACTIVA: true,
  DESCANSO_ENTRE_JORNADAS: false,
};

/** Qué segmentos cuentan como presencia física en el centro. */
export const CUENTA_COMO_PRESENCIA: Readonly<Record<TipoSegmento, boolean>> = {
  TRABAJO: true,
  DESCANSO_PAGADO: true,
  DESCANSO_NO_PAGADO: true,
  GUARDIA_DESCANSO: true,
  GUARDIA_ACTIVA: true,
  DESCANSO_ENTRE_JORNADAS: false,
};

/**
 * Hueco (en minutos) a partir del cual dos segmentos contiguos pertenecen a
 * jornadas distintas. Un ciclo que simplemente omite las horas no laborables
 * (p. ej. 9-18 y luego nada) se separa con este umbral.
 */
export const HUECO_ENTRE_JORNADAS_MIN = 240;

export interface SegmentoOcurrencia {
  readonly inicio: number;
  readonly fin: number;
  readonly tipo: TipoSegmento;
  readonly etiqueta?: string;
}

/** Una jornada concreta: un turno con fecha y hora. */
export interface Ocurrencia {
  /** Ciclo al que pertenece. */
  readonly ciclo: number;
  /** Índice del bloque dentro del ciclo. */
  readonly bloque: number;
  readonly inicio: number;
  readonly fin: number;
  readonly segmentos: readonly SegmentoOcurrencia[];
  readonly minutosTrabajo: number;
  readonly minutosPresencia: number;
  /** Inicio del primer segmento que cuenta como trabajo. */
  readonly jornadaInicio: number;
  /** Fin del último segmento que cuenta como trabajo. */
  readonly jornadaFin: number;
}

export interface BloquePatron {
  readonly inicioMin: number;
  readonly finMin: number;
  readonly segmentos: readonly Segmento[];
}

export function validarPatron(patron: PatronTurno): void {
  if (patron.cicloMinutos <= 0) throw new Error('El ciclo debe ser positivo');
  if (patron.segmentos.length === 0) throw new Error('El patrón no tiene segmentos');
  aMs(patron.ancla); // valida formato

  for (const s of patron.segmentos) {
    if (s.duracionMin <= 0) {
      throw new Error(`Segmento con duración inválida: ${s.etiqueta ?? s.tipo}`);
    }
    if (s.inicioMin < 0 || s.inicioMin + s.duracionMin > patron.cicloMinutos) {
      throw new Error(`El segmento "${s.etiqueta ?? s.tipo}" se sale del ciclo`);
    }
  }

  const ordenados = [...patron.segmentos].sort((a, b) => a.inicioMin - b.inicioMin);
  for (let i = 1; i < ordenados.length; i++) {
    const prev = ordenados[i - 1]!;
    const act = ordenados[i]!;
    if (act.inicioMin < prev.inicioMin + prev.duracionMin) {
      throw new Error(
        `Segmentos traslapados: "${prev.etiqueta ?? prev.tipo}" y "${act.etiqueta ?? act.tipo}"`,
      );
    }
  }
}

/**
 * Divide el patrón en jornadas.
 *
 * Separa cuando:
 *   · aparece un `DESCANSO_ENTRE_JORNADAS` explícito, o
 *   · hay un hueco de `HUECO_ENTRE_JORNADAS_MIN` minutos o más entre segmentos.
 *
 * Una comida de 60 min NO parte la jornada.
 */
export function bloquesDelPatron(
  patron: PatronTurno,
  huecoMin: number = HUECO_ENTRE_JORNADAS_MIN,
): BloquePatron[] {
  validarPatron(patron);
  const ordenados = [...patron.segmentos].sort((a, b) => a.inicioMin - b.inicioMin);

  const bloques: BloquePatron[] = [];
  let actual: Segmento[] = [];

  const cerrar = (): void => {
    if (actual.length === 0) return;
    const conTrabajo = actual.some((s) => CUENTA_COMO_TRABAJO[s.tipo]);
    if (conTrabajo) {
      bloques.push({
        inicioMin: actual[0]!.inicioMin,
        finMin: actual.at(-1)!.inicioMin + actual.at(-1)!.duracionMin,
        segmentos: actual,
      });
    }
    actual = [];
  };

  for (const s of ordenados) {
    const previo = actual.at(-1);
    if (previo !== undefined) {
      const finPrevio = previo.inicioMin + previo.duracionMin;
      const hueco = s.inicioMin - finPrevio;
      const separador = previo.tipo === 'DESCANSO_ENTRE_JORNADAS' || s.tipo === 'DESCANSO_ENTRE_JORNADAS';
      if (separador || hueco >= huecoMin) cerrar();
    }
    if (s.tipo === 'DESCANSO_ENTRE_JORNADAS') continue; // no forma parte de la jornada
    actual.push(s);
  }
  cerrar();

  return bloques;
}

export function expandirOcurrencias(
  patron: PatronTurno,
  desde: number,
  hasta: number,
): Ocurrencia[] {
  if (hasta <= desde) throw new Error('Rango inválido');
  const ancla = aMs(patron.ancla);
  const cicloMs = patron.cicloMinutos * MS_MIN;
  const bloques = bloquesDelPatron(patron);

  const kInicial = Math.floor((desde - ancla) / cicloMs) - 1;
  const kFinal = Math.ceil((hasta - ancla) / cicloMs) + 1;

  const ocurrencias: Ocurrencia[] = [];

  for (let k = kInicial; k <= kFinal; k++) {
    const base = ancla + k * cicloMs;

    const jornadas: Ocurrencia[] = bloques.map((bloque, indiceBloque) => {
      const segmentos: SegmentoOcurrencia[] = bloque.segmentos.map((s) => {
        const inicio = base + s.inicioMin * MS_MIN;
        const fin = inicio + s.duracionMin * MS_MIN;
        const out: SegmentoOcurrencia = { inicio, fin, tipo: s.tipo };
        return s.etiqueta === undefined ? out : { ...out, etiqueta: s.etiqueta };
      });

      let trabajo = 0;
      let presencia = 0;
      for (const s of segmentos) {
        const d = (s.fin - s.inicio) / MS_MIN;
        if (CUENTA_COMO_TRABAJO[s.tipo]) trabajo += d;
        if (CUENTA_COMO_PRESENCIA[s.tipo]) presencia += d;
      }

      const conTrabajo = segmentos.filter((s) => CUENTA_COMO_TRABAJO[s.tipo]);
      const jornadaInicio = conTrabajo.length > 0 ? Math.min(...conTrabajo.map((s) => s.inicio)) : base + bloque.inicioMin * MS_MIN;
      const jornadaFin = conTrabajo.length > 0 ? Math.max(...conTrabajo.map((s) => s.fin)) : base + bloque.finMin * MS_MIN;

      return {
        ciclo: k,
        bloque: indiceBloque,
        inicio: base + bloque.inicioMin * MS_MIN,
        fin: base + bloque.finMin * MS_MIN,
        segmentos,
        minutosTrabajo: trabajo,
        minutosPresencia: presencia,
        jornadaInicio,
        jornadaFin,
      };
    });

    for (const j of jornadas) {
      // Regla del periodo: incluye las jornadas que INICIAN dentro de la ventana.
      // Un turno nocturno que empieza el último día del periodo sí entra completo.
      if (j.jornadaInicio >= desde && j.jornadaInicio < hasta) ocurrencias.push(j);
    }
  }

  ocurrencias.sort((a, b) => a.jornadaInicio - b.jornadaInicio);
  return ocurrencias;
}

/** Próxima jornada que empieza después de `t`. */
export function siguienteOcurrencia(patron: PatronTurno, t: number): Ocurrencia | null {
  const ancla = aMs(patron.ancla);
  const cicloMs = patron.cicloMinutos * MS_MIN;
  const k = Math.floor((t - ancla) / cicloMs) - 1;
  const ventana = expandirOcurrencias(patron, ancla + k * cicloMs, ancla + (k + 12) * cicloMs);
  return ventana.find((o) => o.jornadaInicio > t) ?? null;
}
