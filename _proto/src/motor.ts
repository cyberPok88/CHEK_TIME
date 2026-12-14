/**
 * Motor de cálculo de jornada.
 *
 * Entrada: patrón de turno + marcajes + configuración.
 * Salida:  minutos ordinarios, extra dobles, extra triples, retardos, faltas, banderas.
 *
 * Decisión clave — dinero vs. cumplimiento:
 *   · El DINERO (ordinario vs. extra) se calcula por SEMANA, porque es lo que hace
 *     efectiva la reducción de jornada (46 h en 2027 y bajando). Si se calculara
 *     solo por día, un trabajador de 6×8 h seguiría cobrando 48 h ordinarias y la
 *     reforma no tendría efecto.
 *   · El CUMPLIMIENTO (12 h diarias, art. 68) se evalúa por DÍA.
 *   · NO se emiten banderas por "trabajó más de 8 h": con un esquema 12x12 eso
 *     dispararía una alerta diaria y el usuario apagaría el sistema (ver
 *     docs/05-turnos-atipicos.md §8, política de alertas).
 */

import { CUENTA_COMO_TRABAJO, expandirOcurrencias, type Ocurrencia } from './ocurrencias.ts';
import { reglaPara } from './reglas.ts';
import {
  aMs,
  diaSemanaLocal,
  inicioSemanaLocal,
  MS_DIA,
  MS_HORA,
  MS_MIN,
  redondearA,
} from './tiempo.ts';
import type {
  Bandera,
  ConfiguracionCalculo,
  Incidencia,
  Marcaje,
  PatronTurno,
  ReglaVigente,
} from './tipos.ts';

/** Un marcaje a más de 4 h de la jornada esperada se considera huérfano. */
const VENTANA_ASIGNACION_MS = 4 * MS_HORA;

/** Un lapso entrada→salida mayor a esto es un error de captura, no una jornada. */
const MAX_SPAN_JORNADA_MIN = 24 * 60;

export const CONFIG_POR_DEFECTO: ConfiguracionCalculo = {
  inicioSemana: 'lunes',
  toleranciaEntradaMin: 8,
  redondeoMin: 1,
  descuentaDescansoNoMarcado: true,
  modoCalculoExtra: 'SEMANAL',
};

export interface DetalleDia {
  readonly ocurrenciaInicio: number;
  readonly ocurrenciaFin: number;
  readonly jornadaInicio: number;
  readonly jornadaFin: number;
  readonly entrada: number | null;
  readonly salida: number | null;
  readonly minutosTrabajados: number;
  readonly minutosEsperados: number;
  readonly minutosRetardo: number;
  readonly minutosRetardoDescontables: number;
  readonly minutosSalidaAnticipada: number;
  readonly esDomingo: boolean;
}

export interface ResultadoSemana {
  readonly inicio: number;
  readonly fin: number;
  readonly regla: ReglaVigente;
  readonly minutosTrabajados: number;
  readonly minutosOrdinarios: number;
  readonly minutosExtra: number;
  readonly minutosExtraDobles: number;
  readonly minutosExtraTriples: number;
}

export interface ResultadoPeriodo {
  readonly desde: number;
  readonly hasta: number;
  readonly regla: ReglaVigente;
  readonly dias: readonly DetalleDia[];
  readonly semanas: readonly ResultadoSemana[];
  readonly diasTrabajados: number;
  readonly diasDomingoTrabajado: number;
  readonly minutosOrdinarios: number;
  readonly minutosExtraDobles: number;
  readonly minutosExtraTriples: number;
  readonly minutosExtra: number;
  readonly minutosTrabajados: number;
  readonly minutosRetardo: number;
  readonly minutosRetardoDescontables: number;
  readonly conteoRetardos: number;
  readonly faltas: number;
  readonly incidencias: readonly Incidencia[];
  readonly banderas: readonly Bandera[];
}

interface ParMarcajes {
  entradas: Marcaje[];
  salidas: Marcaje[];
}

function distanciaAVentana(t: number, inicio: number, fin: number): number {
  if (t < inicio) return inicio - t;
  if (t > fin) return t - fin;
  return 0;
}

function asignarMarcajes(
  ocurrencias: readonly Ocurrencia[],
  marcajes: readonly Marcaje[],
): { asignados: Map<number, ParMarcajes>; huerfanos: Marcaje[] } {
  const asignados = new Map<number, ParMarcajes>();
  const huerfanos: Marcaje[] = [];

  const clave = (o: Ocurrencia): number => o.ciclo * 1000 + o.bloque;
  for (const o of ocurrencias) asignados.set(clave(o), { entradas: [], salidas: [] });

  for (const m of marcajes) {
    const t = aMs(m.ocurridoEn);
    let mejor: Ocurrencia | null = null;
    let mejorDist = Number.POSITIVE_INFINITY;

    for (const o of ocurrencias) {
      const d = distanciaAVentana(t, o.jornadaInicio, o.jornadaFin);
      if (d < mejorDist) {
        mejorDist = d;
        mejor = o;
      }
    }

    if (mejor === null || mejorDist > VENTANA_ASIGNACION_MS) {
      huerfanos.push(m);
      continue;
    }

    const par = asignados.get(clave(mejor))!;
    if (m.tipo === 'ENTRADA') par.entradas.push(m);
    else par.salidas.push(m);
  }

  return { asignados, huerfanos };
}

/** Minutos de descanso no pagado que caen DENTRO del lapso marcado. */
function descansoDentroDelLapso(o: Ocurrencia, entrada: number, salida: number): number {
  let minutos = 0;
  for (const s of o.segmentos) {
    if (CUENTA_COMO_TRABAJO[s.tipo]) continue;
    if (s.inicio >= entrada && s.fin <= salida) minutos += (s.fin - s.inicio) / MS_MIN;
  }
  return minutos;
}

export function calcularPeriodo(args: {
  patron: PatronTurno;
  marcajes: readonly Marcaje[];
  desde: string | number;
  hasta: string | number;
  config?: Partial<ConfiguracionCalculo>;
}): ResultadoPeriodo {
  const config: ConfiguracionCalculo = { ...CONFIG_POR_DEFECTO, ...args.config };
  const desde = typeof args.desde === 'string' ? aMs(args.desde) : args.desde;
  const hasta = typeof args.hasta === 'string' ? aMs(args.hasta) : args.hasta;
  if (hasta <= desde) throw new Error('Rango de periodo inválido');

  const ocurrencias = expandirOcurrencias(args.patron, desde, hasta);
  const { asignados, huerfanos } = asignarMarcajes(ocurrencias, args.marcajes);

  const regla = reglaPara(desde);
  const dias: DetalleDia[] = [];
  const incidencias: Incidencia[] = [];
  const banderas: Bandera[] = [];

  for (const m of huerfanos) {
    incidencias.push({
      tipo: 'MARCAJE_HUERFANO',
      ocurrenciaInicio: aMs(m.ocurridoEn),
      detalle: `Marcaje ${m.tipo} sin jornada cercana (${m.id})`,
    });
  }

  for (const o of ocurrencias) {
    const par = asignados.get(o.ciclo * 1000 + o.bloque)!;
    const entradas = [...par.entradas].sort((a, b) => aMs(a.ocurridoEn) - aMs(b.ocurridoEn));
    const salidas = [...par.salidas].sort((a, b) => aMs(a.ocurridoEn) - aMs(b.ocurridoEn));

    const primeraEntrada = entradas[0];
    const entrada = primeraEntrada === undefined ? null : aMs(primeraEntrada.ocurridoEn);
    const salidaMarcaje = entrada === null
      ? undefined
      : salidas.filter((s) => aMs(s.ocurridoEn) > entrada).at(-1);
    const salida = salidaMarcaje === undefined ? null : aMs(salidaMarcaje.ocurridoEn);

    const esperados = o.minutosTrabajo;

    let trabajados = 0;
    let retardo = 0;
    let retardoDescontable = 0;
    let anticipada = 0;

    if (esperados > 0) {
      if (entrada === null && salida === null) {
        incidencias.push({ tipo: 'FALTA', ocurrenciaInicio: o.jornadaInicio, detalle: 'Turno sin ningún marcaje' });
      } else if (entrada === null) {
        incidencias.push({ tipo: 'OMISION_ENTRADA', ocurrenciaInicio: o.jornadaInicio, detalle: 'Hay salida pero no entrada' });
      } else if (salida === null) {
        incidencias.push({ tipo: 'OMISION_SALIDA', ocurrenciaInicio: o.jornadaInicio, detalle: 'Hay entrada pero no salida' });
      } else {
        const span = (salida - entrada) / MS_MIN;
        if (span > MAX_SPAN_JORNADA_MIN) {
          incidencias.push({
            tipo: 'OMISION_SALIDA',
            ocurrenciaInicio: o.jornadaInicio,
            detalle: `Lapso de ${Math.round(span / 60)} h entre entrada y salida: dato inconsistente`,
          });
        } else {
          const descuento = config.descuentaDescansoNoMarcado ? descansoDentroDelLapso(o, entrada, salida) : 0;
          trabajados = Math.max(0, redondearA(span - descuento, config.redondeoMin));

          retardo = Math.max(0, (entrada - o.jornadaInicio) / MS_MIN);
          retardoDescontable = Math.max(0, retardo - config.toleranciaEntradaMin);
          anticipada = Math.max(0, (o.jornadaFin - salida) / MS_MIN);

          if (retardo > 0) {
            incidencias.push({
              tipo: 'RETARDO',
              ocurrenciaInicio: o.jornadaInicio,
              detalle: `${Math.round(retardo)} min de retardo (${retardoDescontable > 0 ? `${Math.round(retardoDescontable)} descontables` : 'dentro de tolerancia'})`,
            });
          }
          if (anticipada > 0) {
            incidencias.push({
              tipo: 'SALIDA_ANTICIPADA',
              ocurrenciaInicio: o.jornadaInicio,
              detalle: `${Math.round(anticipada)} min antes`,
            });
          }
          if (trabajados > regla.maximoDiarioMin) {
            banderas.push({
              tipo: 'EXCEDE_MAXIMO_DIARIO',
              gravedad: 'critica',
              inicio: o.jornadaInicio,
              detalle: `${Math.round(trabajados / 60)} h trabajadas; el máximo diario legal es ${regla.maximoDiarioMin / 60} h (art. 68)`,
            });
          }
        }
      }
    }

    dias.push({
      ocurrenciaInicio: o.inicio,
      ocurrenciaFin: o.fin,
      jornadaInicio: o.jornadaInicio,
      jornadaFin: o.jornadaFin,
      entrada,
      salida,
      minutosTrabajados: trabajados,
      minutosEsperados: esperados,
      minutosRetardo: Math.round(retardo),
      minutosRetardoDescontables: Math.round(retardoDescontable),
      minutosSalidaAnticipada: Math.round(anticipada),
      esDomingo: diaSemanaLocal(o.jornadaInicio) === 0,
    });
  }

  // ── Reparto semanal: ordinario vs. extra, y doble vs. triple ──────────────
  const porSemana = new Map<number, DetalleDia[]>();
  for (const d of dias) {
    const clave = inicioSemanaLocal(d.ocurrenciaInicio, config.inicioSemana);
    const lista = porSemana.get(clave) ?? [];
    lista.push(d);
    porSemana.set(clave, lista);
  }

  const semanas: ResultadoSemana[] = [];
  for (const [clave, lista] of [...porSemana.entries()].sort((a, b) => a[0] - b[0])) {
    let trabajados = 0;
    let ordinarios = 0;
    let extra = 0;

    if (config.modoCalculoExtra === 'SEMANAL') {
      trabajados = lista.reduce((acc, d) => acc + d.minutosTrabajados, 0);
      ordinarios = Math.min(trabajados, regla.jornadaSemanalMin);
      extra = trabajados - ordinarios;
    } else {
      for (const d of lista) {
        trabajados += d.minutosTrabajados;
        ordinarios += Math.min(d.minutosTrabajados, regla.jornadaDiariaMin);
        extra += Math.max(0, d.minutosTrabajados - regla.jornadaDiariaMin);
      }
    }

    const dobles = Math.min(extra, regla.topeExtraSemanalMin);
    const triples = extra - dobles;

    if (triples > 0) {
      banderas.push({
        tipo: 'EXCEDE_TOPE_EXTRA_SEMANAL',
        gravedad: 'atencion',
        inicio: clave,
        detalle: `${Math.round(extra / 60)} h extra en la semana; el tope es ${regla.topeExtraSemanalMin / 60} h, así que ${Math.round(triples / 60)} h se pagan al 200%`,
      });
    }

    semanas.push({
      inicio: clave,
      fin: clave + 7 * MS_DIA,
      regla,
      minutosTrabajados: trabajados,
      minutosOrdinarios: ordinarios,
      minutosExtra: extra,
      minutosExtraDobles: dobles,
      minutosExtraTriples: triples,
    });
  }

  const sumaDias = (fn: (d: DetalleDia) => number): number => dias.reduce((acc, d) => acc + fn(d), 0);
  const sumaSemanas = (fn: (s: ResultadoSemana) => number): number => semanas.reduce((acc, s) => acc + fn(s), 0);

  return {
    desde,
    hasta,
    regla,
    dias,
    semanas,
    diasTrabajados: dias.filter((d) => d.minutosTrabajados > 0).length,
    diasDomingoTrabajado: dias.filter((d) => d.minutosTrabajados > 0 && d.esDomingo).length,
    minutosTrabajados: sumaSemanas((s) => s.minutosTrabajados),
    minutosOrdinarios: sumaSemanas((s) => s.minutosOrdinarios),
    minutosExtra: sumaSemanas((s) => s.minutosExtra),
    minutosExtraDobles: sumaSemanas((s) => s.minutosExtraDobles),
    minutosExtraTriples: sumaSemanas((s) => s.minutosExtraTriples),
    minutosRetardo: sumaDias((d) => d.minutosRetardo),
    minutosRetardoDescontables: sumaDias((d) => d.minutosRetardoDescontables),
    conteoRetardos: dias.filter((d) => d.minutosRetardoDescontables > 0).length,
    faltas: incidencias.filter((i) => i.tipo === 'FALTA').length,
    incidencias,
    banderas,
  };
}
