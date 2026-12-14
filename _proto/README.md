# CHACADOR_WEB

Sistema de registro de jornada laboral para México — motor de cálculo.

> La reforma a la LFT (decreto DOF 01/05/2026, art. 132 fracc. XXXIV) obliga a registrar
> electrónicamente la jornada de cada persona trabajadora. Este repositorio empieza por lo
> que casi nadie resuelve primero: **la matemática del tiempo**.

## Estado actual

**Fase 0 — Prototipo del motor.** Sin base de datos, sin interfaz, sin dependencias.
El objetivo es validar el cálculo antes de invertir en pantallas.

```bash
npm test     # 17 pruebas con los casos que definen el producto
npm run demo # reporte legible de los mismos casos
```

Requiere Node 24+ (ejecuta TypeScript nativo, sin build ni `node_modules`).

## Qué ya está resuelto

| Caso | Qué prueba |
|:--|:--|
| Oficina 9–18 con comida y retardo | La comida no pagada se descuenta; la tolerancia reduce el descuento pero **no borra el dato** |
| Turno nocturno 22:00–06:00 | El turno **no se parte** en dos días (el error clásico) |
| Semana de 50 h en 2027 | 46 h ordinarias + **4 h dobles** (no 9) |
| Semana de 60 h en 2027 | **9 h dobles + 5 h triples**, separadas en el punto exacto del tope |
| 12x24 durante un mes | 21 turnos, sin alertas falsas por 12 h exactas |
| 24x24 con guardia | Presencia vs. tiempo efectivo; el simulador sí declara el exceso |
| Faltas y omisiones | No inventa horas cuando falta un marcaje |
| 2030 vs 2027 | Los topes cambian por vigencia, sin `if (anio === 2027)` |

## Mapa de archivos

```
src/
  tipos.ts        Dominio: segmentos, patrones, reglas, incidencias, banderas
  tiempo.ts       Utilidades de tiempo y formato (America/Mexico_City)
  reglas.ts       Topes legales 2026–2030 con vigencia + simulador de esquema
  ocurrencias.ts  Patrón → jornadas con fecha y hora (ciclos de 36 h, 48 h, semanales)
  patrones.ts     Fábricas: por día, semanal, cíclico (12x24, 24x24, guardias)
  motor.ts        Cálculo del periodo: ordinarias, dobles, triples, retardos, banderas
  index.ts        API pública
tests/motor.test.ts
demo.ts
docs/             Análisis de negocio, legal y de producto (ver docs/README.md)
```

## Decisiones de diseño ya tomadas

1. **El dinero se calcula por semana; el cumplimiento por día.** Si las horas extra se
   calcularan solo por día, un trabajador de 6×8 h seguiría cobrando 48 h ordinarias y la
   reforma no tendría efecto.
2. **El turno es un ciclo anclado a un instante**, no "hora de inicio y fin por día". Los
   esquemas 12x24 (36 h), 24x24 (48 h) y 24x48 (72 h) no caben en un día.
3. **No se alerta por "trabajó más de 8 h".** Con un esquema 12x12 eso dispararía una alerta
   diaria y el usuario apagaría el sistema. El exceso legal va al reporte de cumplimiento;
   las alertas son para desviaciones del esquema declarado.
4. **`DESCANSO_NO_PAGADO` ≠ `DESCANSO_ENTRE_JORNADAS`.** Una comida parte el día; un hueco de
   24 h separa turnos. Confundirlos convierte un 12x24 en "una jornada de 36 horas".

## Limitaciones conocidas de esta fase

- Zona horaria fija en UTC−6 (`America/Mexico_City`). Producción necesita base de datos de zonas.
- Sin días festivos ni prima dominical calculada (solo se cuenta el domingo trabajado).
- Un par entrada/salida por jornada. Turnos partidos (dos entradas el mismo día) aún no.
- Sin módulo de correcciones (diseñado en `docs/04-correcciones-y-valor-probatorio.md`).
- Sin persistencia, sin identidad, sin exportación: todo eso es la siguiente fase.

## Documentación

El análisis completo está en [`docs/`](./docs/README.md): marco legal con fuentes,
canales de marcaje, alcance del motor de horas, correcciones y turnos atípicos.
