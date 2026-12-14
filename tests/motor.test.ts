/**
 * Pruebas del motor de jornada con los casos que definen el producto.
 *
 * Ejecutar:  npm test   (node --test, sin dependencias)
 */

import assert from 'node:assert/strict';
import { describe, test } from 'vitest';

import { calcularPeriodo } from '@/lib/motor/motor';
import { evaluarEsquema } from '@/lib/motor/reglas';
import { aMs, formatearDuracion } from '@/lib/motor/tiempo';
import { patronCiclico, patronPorDia, patronSemanal } from '@/lib/motor/patrones';
import type { Marcaje } from '@/lib/motor/tipos';

const MX = (iso: string): string => iso;

function marcar(id: string, tipo: 'ENTRADA' | 'SALIDA', isoOms: string | number): Marcaje {
  return {
    id,
    tipo,
    ocurridoEn: typeof isoOms === 'string' ? isoOms : new Date(isoOms).toISOString(),
  };
}

describe('Caso 1 — Oficina 9 a 18 con comida y retardo de 40 min', () => {
  const patron = patronPorDia({
    nombre: 'Oficina 9-18',
    primeraEntrada: '2027-01-04T09:00:00-06:00',
    salidaHora: '18:00',
    comidaMin: 60,
  });

  const r = calcularPeriodo({
    patron,
    desde: '2027-01-04T00:00:00-06:00',
    hasta: '2027-01-05T00:00:00-06:00',
    marcajes: [
      marcar('e1', 'ENTRADA', '2027-01-04T09:40:00-06:00'),
      marcar('s1', 'SALIDA', '2027-01-04T18:00:00-06:00'),
    ],
  });

  test('la comida no pagada se descuenta del lapso marcado', () => {
    assert.equal(r.dias.length, 1);
    assert.equal(r.minutosTrabajados, 440, '8h20 de presencia − 1h de comida');
    assert.equal(formatearDuracion(r.minutosTrabajados), '7h 20m');
  });

  test('el retardo se registra completo y se descuenta solo lo que excede la tolerancia', () => {
    const dia = r.dias[0]!;
    assert.equal(dia.minutosRetardo, 40);
    assert.equal(dia.minutosRetardoDescontables, 32, '40 min − 8 min de tolerancia');
    assert.equal(r.conteoRetardos, 1);
    assert.equal(r.minutosRetardo, 40, 'la tolerancia NO borra el dato');
  });

  test('no hay horas extra ni faltas', () => {
    assert.equal(r.minutosOrdinarios, 440);
    assert.equal(r.minutosExtra, 0);
    assert.equal(r.faltas, 0);
  });
});

describe('Caso 2 — Turno nocturno 22:00 a 06:00', () => {
  const patron = patronPorDia({
    nombre: 'Nocturno',
    primeraEntrada: '2027-01-04T22:00:00-06:00',
    salidaHora: '06:00',
  });

  const r = calcularPeriodo({
    patron,
    desde: '2027-01-04T12:00:00-06:00',
    hasta: '2027-01-05T12:00:00-06:00',
    marcajes: [
      marcar('e1', 'ENTRADA', '2027-01-04T21:55:00-06:00'),
      marcar('s1', 'SALIDA', '2027-01-05T06:05:00-06:00'),
    ],
  });

  test('el turno NO se parte en dos días', () => {
    assert.equal(r.dias.length, 1, 'un solo turno, no dos');
    assert.equal(r.diasTrabajados, 1);
  });

  test('cuenta las 8h10 completas y no marca retardo por entrar antes', () => {
    assert.equal(r.minutosTrabajados, 490);
    assert.equal(r.dias[0]!.minutosRetardo, 0, 'entró 5 min antes: no es retardo');
    assert.equal(r.incidencias.length, 0);
  });
});

describe('Caso 3 — Semana de 50 h en 2027 (tope 46 h)', () => {
  const patron = patronSemanal({
    nombre: 'Oficina 5 días × 10 h',
    primeraEntrada: '2027-01-04T08:00:00-06:00',
    salidaHora: '18:00',
    dias: [1, 2, 3, 4, 5],
  });

  const base = aMs('2027-01-04T08:00:00-06:00');
  const marcajes: Marcaje[] = [];
  for (let d = 0; d < 5; d++) {
    const inicio = base + d * 24 * 60 * 60_000;
    marcajes.push(marcar(`e${d}`, 'ENTRADA', inicio));
    marcajes.push(marcar(`s${d}`, 'SALIDA', inicio + 600 * 60_000));
  }

  const r = calcularPeriodo({
    patron,
    desde: '2027-01-04T00:00:00-06:00',
    hasta: '2027-01-11T00:00:00-06:00',
    marcajes,
  });

  test('son 46 h ordinarias + 4 h extra dobles (no 9)', () => {
    assert.equal(r.minutosTrabajados, 3000, '50 h');
    assert.equal(r.minutosOrdinarios, 2760, '46 h');
    assert.equal(r.minutosExtra, 240, '4 h');
    assert.equal(r.minutosExtraDobles, 240);
    assert.equal(r.minutosExtraTriples, 0);
  });

  test('no hay bandera de exceso porque 4 h caben en el tope de 9', () => {
    assert.equal(r.banderas.length, 0);
  });
});

describe('Caso 4 — Semana de 60 h (9 h dobles + 5 h triples)', () => {
  const patron = patronSemanal({
    nombre: 'Seis días × 10 h',
    primeraEntrada: '2027-01-04T08:00:00-06:00',
    salidaHora: '18:00',
    dias: [1, 2, 3, 4, 5, 6],
  });

  const base = aMs('2027-01-04T08:00:00-06:00');
  const marcajes: Marcaje[] = [];
  for (let d = 0; d < 6; d++) {
    const inicio = base + d * 24 * 60 * 60_000;
    marcajes.push(marcar(`e${d}`, 'ENTRADA', inicio));
    marcajes.push(marcar(`s${d}`, 'SALIDA', inicio + 600 * 60_000));
  }

  const r = calcularPeriodo({
    patron,
    desde: '2027-01-04T00:00:00-06:00',
    hasta: '2027-01-11T00:00:00-06:00',
    marcajes,
  });

  test('separa dobles y triples en el punto exacto del tope semanal', () => {
    assert.equal(r.minutosTrabajados, 3600, '60 h');
    assert.equal(r.minutosOrdinarios, 2760, '46 h');
    assert.equal(r.minutosExtra, 840, '14 h');
    assert.equal(r.minutosExtraDobles, 540, '9 h al 100%');
    assert.equal(r.minutosExtraTriples, 300, '5 h al 200%');
  });

  test('emite bandera de tope de horas extra', () => {
    const bandera = r.banderas.find((b) => b.tipo === 'EXCEDE_TOPE_EXTRA_SEMANAL');
    assert.ok(bandera, 'debe alertar el exceso');
    assert.equal(bandera.gravedad, 'atencion');
  });
});

describe('Caso 5 — Esquema 12x24 durante enero 2027', () => {
  const patron = patronCiclico({
    nombre: 'Guardia 12x24',
    primeraEntrada: '2027-01-01T08:00:00-06:00',
    horasTrabajo: 12,
    horasDescanso: 24,
  });

  const ancla = aMs('2027-01-01T08:00:00-06:00');
  const marcajes: Marcaje[] = [];
  for (let k = 0; k < 21; k++) {
    const inicio = ancla + k * 2160 * 60_000;
    marcajes.push(marcar(`e${k}`, 'ENTRADA', inicio));
    marcajes.push(marcar(`s${k}`, 'SALIDA', inicio + 720 * 60_000));
  }

  const r = calcularPeriodo({
    patron,
    desde: '2027-01-01T00:00:00-06:00',
    hasta: '2027-02-01T00:00:00-06:00',
    marcajes,
  });

  test('genera 21 turnos de 12 h en el mes', () => {
    assert.equal(r.diasTrabajados, 21);
    assert.equal(r.minutosTrabajados, 21 * 720);
  });

  test('no alerta por 12 h exactas: es el máximo legal, no un exceso', () => {
    assert.equal(r.banderas.filter((b) => b.tipo === 'EXCEDE_MAXIMO_DIARIO').length, 0);
  });

  test('el simulador sí reporta el exceso semanal del esquema', () => {
    const e = evaluarEsquema(720, 720, 2160, aMs('2027-01-01T00:00:00-06:00'));
    assert.equal(e.minutosTrabajoPorSemana, 3360, '56 h por semana');
    assert.equal(e.excedenteSemanalMin, 600, '10 h sobre el tope de 46');
    assert.equal(e.cumpleJornadaSemanal, false);
    assert.equal(e.cumpleMaximoDiario, true, '12 h está en el límite, no lo rebasa');
  });
});

describe('Caso 6 — Guardia 24x24 con 8 h de descanso', () => {
  const patron = patronCiclico({
    nombre: 'Guardia 24x24',
    primeraEntrada: '2027-01-04T08:00:00-06:00',
    horasTrabajo: 24,
    horasDescanso: 24,
    horasGuardiaDescanso: 8,
  });

  test('el esquema se modela y el simulador lo declara fuera de tope', () => {
    const efectivo = 1440 - 480; // 24 h − 8 h de descanso
    const e = evaluarEsquema(efectivo, efectivo, 2880, aMs('2027-01-04T00:00:00-06:00'));
    assert.equal(e.minutosTrabajoPorSemana, 3360, '56 h de trabajo efectivo por semana');
    assert.equal(e.cumpleJornadaSemanal, false);
    assert.equal(e.cumpleMaximoDiario, false, '16 h efectivas superan el máximo de 12 h diarias');
    assert.equal(patron.cicloMinutos, 2880);
  });
});

describe('Caso 7 — Incidencias', () => {
  const patron = patronPorDia({
    nombre: 'Oficina',
    primeraEntrada: '2027-01-04T09:00:00-06:00',
    salidaHora: '18:00',
    comidaMin: 60,
  });

  test('sin marcajes = falta', () => {
    const r = calcularPeriodo({
      patron,
      desde: '2027-01-04T00:00:00-06:00',
      hasta: '2027-01-05T00:00:00-06:00',
      marcajes: [],
    });
    assert.equal(r.faltas, 1);
    assert.equal(r.diasTrabajados, 0);
    assert.equal(r.minutosTrabajados, 0);
  });

  test('entrada sin salida = omisión, y no inventa horas', () => {
    const r = calcularPeriodo({
      patron,
      desde: '2027-01-04T00:00:00-06:00',
      hasta: '2027-01-05T00:00:00-06:00',
      marcajes: [marcar('e1', 'ENTRADA', '2027-01-04T09:00:00-06:00')],
    });
    assert.equal(r.minutosTrabajados, 0, 'no se asume una salida');
    assert.equal(r.incidencias[0]?.tipo, 'OMISION_SALIDA');
  });

  test('un marcaje lejano se reporta como huérfano, no se pega a un turno', () => {
    const r = calcularPeriodo({
      patron,
      desde: '2027-01-04T00:00:00-06:00',
      hasta: '2027-01-05T00:00:00-06:00',
      marcajes: [
        marcar('x', 'ENTRADA', '2027-01-04T02:00:00-06:00'),
        marcar('s1', 'SALIDA', '2027-01-04T18:00:00-06:00'),
      ],
    });
    assert.ok(r.incidencias.some((i) => i.tipo === 'MARCAJE_HUERFANO'));
  });
});

describe('Caso 8 — Los topes cambian con el año (nada de if (anio === 2027))', () => {
  test('la misma semana de 50 h en 2030 deja 10 h extra', () => {
    const patron = patronSemanal({
      nombre: 'Cinco días × 10 h',
      primeraEntrada: '2030-01-07T08:00:00-06:00',
      salidaHora: '18:00',
      dias: [1, 2, 3, 4, 5],
    });

    const base = aMs('2030-01-07T08:00:00-06:00');
    const marcajes: Marcaje[] = [];
    for (let d = 0; d < 5; d++) {
      const inicio = base + d * 24 * 60 * 60_000;
      marcajes.push(marcar(`e${d}`, 'ENTRADA', inicio));
      marcajes.push(marcar(`s${d}`, 'SALIDA', inicio + 600 * 60_000));
    }

    const r = calcularPeriodo({
      patron,
      desde: '2030-01-07T00:00:00-06:00',
      hasta: '2030-01-14T00:00:00-06:00',
      marcajes,
    });

    assert.equal(r.minutosOrdinarios, 2400, '40 h ordinarias en 2030');
    assert.equal(r.minutosExtra, 600, '10 h extra');
    assert.equal(r.minutosExtraDobles, 600, 'caben en el tope de 12 h');
    assert.equal(r.minutosExtraTriples, 0);
  });
});

void MX;
