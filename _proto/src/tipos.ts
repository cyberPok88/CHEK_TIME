/**
 * Tipos del dominio del motor de jornada.
 *
 * Sin dependencias. Sin base de datos. Sin UI.
 * Este es el corazón del producto: si esto está bien, el resto es plomería.
 */

/**
 * Cómo cuenta cada tipo de segmento del turno.
 *
 * Distinción crítica: un `DESCANSO_NO_PAGADO` es una comida DENTRO de la jornada;
 * un `DESCANSO_ENTRE_JORNADAS` es el hueco hasta el siguiente turno. Si no se
 * distingue, un esquema 12x24 se interpreta como "una jornada de 36 horas".
 */
export type TipoSegmento =
  | 'TRABAJO' // jornada efectiva
  | 'DESCANSO_PAGADO' // pausa que sí se paga (comida corta, pausas activas)
  | 'DESCANSO_NO_PAGADO' // comida larga dentro de la jornada, no se paga
  | 'GUARDIA_DESCANSO' // está en el sitio pero descansa: presencia, no trabajo
  | 'GUARDIA_ACTIVA' // lo requerieron durante la guardia: trabajo
  | 'DESCANSO_ENTRE_JORNADAS'; // separador explícito entre turnos

/** Un tramo del ciclo del turno. */
export interface Segmento {
  /** Minutos desde el inicio del ciclo. */
  readonly inicioMin: number;
  readonly duracionMin: number;
  readonly tipo: TipoSegmento;
  readonly etiqueta?: string;
}

/**
 * Turno como ciclo anclado a un instante.
 *
 * No es "hora de inicio y fin por día": los esquemas 12x24 (ciclo 36 h),
 * 24x24 (48 h) y 24x48 (72 h) no caben en un día. Ver docs/05-turnos-atipicos.md.
 * Un ciclo puede contener varias jornadas (p. ej. el ciclo semanal de oficina).
 */
export interface PatronTurno {
  readonly nombre: string;
  /** Duración total del ciclo en minutos. 1440 = 24 h, 2160 = 36 h, 2880 = 48 h. */
  readonly cicloMinutos: number;
  /** Instante de referencia del ciclo, ISO 8601 con offset. */
  readonly ancla: string;
  readonly segmentos: readonly Segmento[];
}

export interface Marcaje {
  readonly id: string;
  readonly tipo: 'ENTRADA' | 'SALIDA';
  /** ISO 8601 con offset. En producción: hora del servidor, nunca del cliente. */
  readonly ocurridoEn: string;
}

/**
 * Topes legales con vigencia temporal.
 * LFT arts. 59/61/66/68 + transitorios Segundo y Cuarto del decreto DOF 01-05-2026.
 */
export interface ReglaVigente {
  readonly etiqueta: string;
  readonly desde: string;
  readonly jornadaSemanalMin: number;
  readonly topeExtraSemanalMin: number;
  readonly maximoDiarioMin: number;
  readonly jornadaDiariaMin: number;
}

/** Cómo se reparte el tiempo trabajado entre ordinario y extra. */
export type ModoCalculoExtra =
  | 'SEMANAL' // ordinario = min(trabajado semanal, tope semanal). Es lo que hace efectiva la reforma.
  | 'DIARIO'; // ordinario = Σ min(trabajado del día, jornada diaria). Práctica tradicional de nómina.

export interface ConfiguracionCalculo {
  readonly inicioSemana: 'lunes' | 'domingo';
  /** Minutos de gracia antes de contar retardo descontable. La tolerancia NO borra el dato. */
  readonly toleranciaEntradaMin: number;
  /** Redondeo del tiempo trabajado del día, en minutos. 1 = exacto. */
  readonly redondeoMin: 1 | 5 | 15;
  /** Si el trabajador no marcó su comida, ¿se descuenta del tiempo? */
  readonly descuentaDescansoNoMarcado: boolean;
  readonly modoCalculoExtra: ModoCalculoExtra;
}

export type TipoIncidencia =
  | 'FALTA'
  | 'OMISION_ENTRADA'
  | 'OMISION_SALIDA'
  | 'RETARDO'
  | 'SALIDA_ANTICIPADA'
  | 'MARCAJE_HUERFANO';

export interface Incidencia {
  readonly tipo: TipoIncidencia;
  readonly ocurrenciaInicio: number;
  readonly detalle: string;
}

export type TipoBandera =
  | 'EXCEDE_JORNADA_DIARIA'
  | 'EXCEDE_MAXIMO_DIARIO'
  | 'EXCEDE_TOPE_EXTRA_SEMANAL'
  | 'EXCEDE_JORNADA_SEMANAL';

export interface Bandera {
  readonly tipo: TipoBandera;
  readonly gravedad: 'info' | 'atencion' | 'critica';
  readonly inicio: number;
  readonly detalle: string;
}
