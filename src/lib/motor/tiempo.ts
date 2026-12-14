/**
 * Utilidades de tiempo.
 *
 * Supuesto explícito del prototipo: America/Mexico_City = UTC-6 fijo
 * (México abolió el horario de verano en 2022).
 * En producción esto se reemplaza por una librería de zonas horarias real,
 * porque hay clientes en zonas con reglas propias (Tijuana sí observa DST).
 */

export const MS_MIN = 60_000;
export const MS_HORA = 3_600_000;
export const MS_DIA = 86_400_000;

/** Desfase fijo de America/Mexico_City respecto a UTC. */
const OFFSET_MX_MS = -6 * MS_HORA;

export function aMs(iso: string): number {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) throw new Error(`Fecha inválida: ${iso}`);
  return t;
}

/** Inicio del día local que contiene `t`. */
export function inicioDiaLocal(t: number): number {
  const local = t + OFFSET_MX_MS;
  const dia = Math.floor(local / MS_DIA) * MS_DIA;
  return dia - OFFSET_MX_MS;
}

/** Día de la semana local: 0 = domingo. */
export function diaSemanaLocal(t: number): number {
  const local = t + OFFSET_MX_MS;
  const diasDesdeEpoch = Math.floor(local / MS_DIA);
  // 1970-01-01 fue jueves => 4 con 0 = domingo.
  return (((diasDesdeEpoch + 4) % 7) + 7) % 7;
}

export function inicioSemanaLocal(t: number, inicio: 'lunes' | 'domingo'): number {
  const dow = diaSemanaLocal(t);
  const retroceso = inicio === 'lunes' ? (dow + 6) % 7 : dow;
  return inicioDiaLocal(t) - retroceso * MS_DIA;
}

const fmtFechaHora = new Intl.DateTimeFormat('es-MX', {
  timeZone: 'America/Mexico_City',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const fmtFecha = new Intl.DateTimeFormat('es-MX', {
  timeZone: 'America/Mexico_City',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const fmtDia = new Intl.DateTimeFormat('es-MX', {
  timeZone: 'America/Mexico_City',
  weekday: 'short',
  day: '2-digit',
});

export function formatearFechaHora(t: number): string {
  return fmtFechaHora.format(new Date(t));
}

export function formatearFecha(t: number): string {
  return fmtFecha.format(new Date(t));
}

export function formatearDia(t: number): string {
  return fmtDia.format(new Date(t));
}

/** 440 → "7h 20m" */
export function formatearDuracion(minutos: number): string {
  const signo = minutos < 0 ? '-' : '';
  const abs = Math.abs(Math.round(minutos));
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  if (h === 0) return `${signo}${m}m`;
  if (m === 0) return `${signo}${h}h`;
  return `${signo}${h}h ${m}m`;
}

/** 440 → "7.33 h" (para reportes de nómina) */
export function aHorasDecimales(minutos: number): number {
  return Math.round((minutos / 60) * 100) / 100;
}

export function redondearA(minutos: number, multiplo: number): number {
  if (multiplo <= 1) return Math.round(minutos);
  return Math.floor(minutos / multiplo) * multiplo;
}
