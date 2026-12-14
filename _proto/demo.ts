/**
 * Demo ejecutable del motor. No es UI: es la evidencia de que la matemática
 * del producto está resuelta antes de invertir en pantallas.
 *
 *   node demo.ts
 */

import { calcularPeriodo } from './src/motor.ts';
import { evaluarEsquema, rangoMulta, UMA_DIARIA_2026 } from './src/reglas.ts';
import { patronCiclico, patronPorDia, patronSemanal } from './src/patrones.ts';
import { aHorasDecimales, aMs, formatearDuracion } from './src/tiempo.ts';
import type { Marcaje } from './src/tipos.ts';

const linea = (etiqueta: string, valor: string): void => {
  console.log(`   ${etiqueta.padEnd(34)} ${valor}`);
};

const titulo = (n: string): void => {
  console.log(`\n${'─'.repeat(64)}\n${n}\n${'─'.repeat(64)}`);
};

const ent = (id: string, t: number): Marcaje => ({ id: `${id}-e`, tipo: 'ENTRADA', ocurridoEn: new Date(t).toISOString() });
const sal = (id: string, t: number): Marcaje => ({ id: `${id}-s`, tipo: 'SALIDA', ocurridoEn: new Date(t).toISOString() });
const MIN = 60_000;

const BANNER = '═'.repeat(64);

console.log(`\n${BANNER}`);
console.log('  CHACADOR · motor de jornada · prototipo');
console.log('  Cero dependencias · TypeScript nativo de Node 24');
console.log(BANNER);

// ─────────────────────────────────────────────────────────────────────────────
titulo('1 · Oficina 9-18 con comida · retardo de 40 min');

{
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
      { id: 'e1', tipo: 'ENTRADA', ocurridoEn: '2027-01-04T09:40:00-06:00' },
      { id: 's1', tipo: 'SALIDA', ocurridoEn: '2027-01-04T18:00:00-06:00' },
    ],
  });
  const d = r.dias[0]!;
  linea('Jornada esperada', '09:00 – 18:00 (8 h + 1 h comida)');
  linea('Marcajes', '09:40 → 18:00');
  linea('Retardo', `${d.minutosRetardo} min (descontables: ${d.minutosRetardoDescontables})`);
  linea('Trabajado', formatearDuracion(r.minutosTrabajados));
  linea('Ordinarias', formatearDuracion(r.minutosOrdinarios));
  linea('Extras', formatearDuracion(r.minutosExtra));
  linea('Faltas', String(r.faltas));
  console.log('   → la tolerancia de 8 min reduce el descuento, no borra el retardo');
}

// ─────────────────────────────────────────────────────────────────────────────
titulo('2 · Turno nocturno 22:00 – 06:00 (cruce de medianoche)');

{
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
      { id: 'e1', tipo: 'ENTRADA', ocurridoEn: '2027-01-04T21:55:00-06:00' },
      { id: 's1', tipo: 'SALIDA', ocurridoEn: '2027-01-05T06:05:00-06:00' },
    ],
  });
  linea('Turnos detectados', `${r.dias.length}  (un solo turno, no dos)`);
  linea('Trabajado', formatearDuracion(r.minutosTrabajados));
  linea('Retardo', `${r.dias[0]!.minutosRetardo} min`);
  linea('Incidencias', String(r.incidencias.length));
  console.log('   → agrupar por fecha calendario partiría el turno en dos días y las horas saldrían mal');
}

// ─────────────────────────────────────────────────────────────────────────────
titulo('3 y 4 · Semana de 50 h y de 60 h en 2027 (tope legal: 46 h)');

{
  const base = aMs('2027-01-04T08:00:00-06:00');
  const construir = (dias: number): readonly Marcaje[] => {
    const out: Marcaje[] = [];
    for (let d = 0; d < dias; d++) {
      const inicio = base + d * 24 * 60 * MIN;
      out.push(ent(`d${d}`, inicio), sal(`d${d}`, inicio + 600 * MIN));
    }
    return out;
  };

  const patron5 = patronSemanal({
    nombre: 'Cinco días × 10 h',
    primeraEntrada: '2027-01-04T08:00:00-06:00',
    salidaHora: '18:00',
    dias: [1, 2, 3, 4, 5],
  });
  const patron6 = patronSemanal({
    nombre: 'Seis días × 10 h',
    primeraEntrada: '2027-01-04T08:00:00-06:00',
    salidaHora: '18:00',
    dias: [1, 2, 3, 4, 5, 6],
  });

  const r50 = calcularPeriodo({ patron: patron5, desde: '2027-01-04T00:00:00-06:00', hasta: '2027-01-11T00:00:00-06:00', marcajes: construir(5) });
  const r60 = calcularPeriodo({ patron: patron6, desde: '2027-01-04T00:00:00-06:00', hasta: '2027-01-11T00:00:00-06:00', marcajes: construir(6) });

  console.log('\n   50 h trabajadas:');
  linea('Ordinarias (tope 46 h)', formatearDuracion(r50.minutosOrdinarios));
  linea('Extra dobles (100%)', formatearDuracion(r50.minutosExtraDobles));
  linea('Extra triples (200%)', formatearDuracion(r50.minutosExtraTriples));
  linea('Banderas', String(r50.banderas.length));

  console.log('\n   60 h trabajadas:');
  linea('Ordinarias (tope 46 h)', formatearDuracion(r60.minutosOrdinarios));
  linea('Extra dobles (100%)', formatearDuracion(r60.minutosExtraDobles));
  linea('Extra triples (200%)', formatearDuracion(r60.minutosExtraTriples));
  linea('Banderas', String(r60.banderas.length));
  for (const b of r60.banderas) linea(`· ${b.gravedad}`, b.detalle);
  console.log('   → el punto donde termina lo doble y empieza lo triple es lo que casi nadie calcula bien');
}

// ─────────────────────────────────────────────────────────────────────────────
titulo('5 · Guardia 12x24 durante enero 2027');

{
  const patron = patronCiclico({
    nombre: 'Guardia 12x24',
    primeraEntrada: '2027-01-01T08:00:00-06:00',
    horasTrabajo: 12,
    horasDescanso: 24,
  });
  const ancla = aMs('2027-01-01T08:00:00-06:00');
  const marcajes: Marcaje[] = [];
  for (let k = 0; k < 21; k++) {
    const inicio = ancla + k * 2160 * MIN;
    marcajes.push(ent(`k${k}`, inicio), sal(`k${k}`, inicio + 720 * MIN));
  }
  const r = calcularPeriodo({ patron, desde: '2027-01-01T00:00:00-06:00', hasta: '2027-02-01T00:00:00-06:00', marcajes });

  linea('Turnos en el mes', String(r.diasTrabajados));
  linea('Horas trabajadas', formatearDuracion(r.minutosTrabajados));
  linea('Ordinarias', formatearDuracion(r.minutosOrdinarios));
  linea('Banderas de exceso diario', String(r.banderas.filter((b) => b.tipo === 'EXCEDE_MAXIMO_DIARIO').length));
  console.log('   → 12 h exactas es el máximo legal, no un exceso: no se alerta');
}

// ─────────────────────────────────────────────────────────────────────────────
titulo('6 · Simulador de esquema (el argumento de venta)');

{
  const fecha = aMs('2027-01-01T00:00:00-06:00');
  const esquemas = [
    { nombre: '12x12', trabajo: 12 * 60, descanso: 12 * 60 },
    { nombre: '24x24', trabajo: 24 * 60, descanso: 24 * 60 },
    { nombre: '12x24', trabajo: 12 * 60, descanso: 24 * 60 },
    { nombre: '24x48', trabajo: 24 * 60, descanso: 48 * 60 },
  ];

  console.log(`   tope 2027: 46 h/semana · máximo diario: 12 h · UMA: $${UMA_DIARIA_2026}\n`);
  console.log(`   ${'Esquema'.padEnd(10)} ${'h/sem'.padStart(7)} ${'exceso'.padStart(8)}  ${'¿cumple?'.padEnd(9)} máx. diario`);
  console.log(`   ${'-'.repeat(58)}`);

  for (const e of esquemas) {
    const ciclo = (e.trabajo + e.descanso);
    const r = evaluarEsquema(e.trabajo, e.trabajo, ciclo, fecha);
    console.log(
      `   ${e.nombre.padEnd(10)} ${String(aHorasDecimales(r.minutosTrabajoPorSemana)).padStart(7)} ` +
        `${String(aHorasDecimales(r.excedenteSemanalMin)).padStart(8)}  ${(r.cumpleJornadaSemanal ? 'sí' : 'NO').padEnd(9)} ` +
        `${r.cumpleMaximoDiario ? 'sí' : 'NO'}`,
    );
  }

  const multa = rangoMulta();
  const mxn = (n: number): string =>
    n.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  console.log(`\n   Sanción potencial por incumplimiento (art. 994 IV Bis):`);
  console.log(`   $${mxn(multa.minimo)} a $${mxn(multa.maximo)} por trabajador afectado`);
  console.log('   → el mismo cálculo que sirve para nómina sirve para vender consultoría');
}

console.log(`\n${BANNER}\n`);
