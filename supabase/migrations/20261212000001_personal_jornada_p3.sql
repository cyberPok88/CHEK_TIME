-- ═══════════════════════════════════════════════════════════════════════════
-- ChekTime — fundación: GUIA_0_4_Parte3_V1.md
-- Bloques 1-9 consolidados en orden. Sin bancos ni fingerprints.
-- Idempotente (D2 del Parte 0): se puede reejecutar completo sin error.
-- ═══════════════════════════════════════════════════════════════════════════

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 1 · empleados — la persona registrada, con o sin cuenta de usuario
-- ═══════════════════════════════════════════════════════════════════════════
create table if not exists public.empleados (
  id                uuid        primary key default gen_random_uuid(),
  id_empresa        uuid        not null,
  numero_empleado   text        not null,
  nombre            text        not null,
  apellido_paterno  text        not null,
  apellido_materno  text,
  curp              text,
  rfc               text,
  nss               text,
  fecha_ingreso     date        not null,
  fecha_baja        date,
  id_centro         uuid        not null,
  id_area           uuid,
  pin_hash          text,
  estado            text        not null default 'activo',
  es_archivado      boolean     not null default false,
  archivado_en      timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),

  constraint empleados_id_empresa_fkey
    foreign key (id_empresa) references public.empresas (id) on delete cascade,

  -- Requisito de las FK compuestas que cuelgan de aquí: contratos, salarios,
  -- programacion y (en la P4) marcajes, incidencias y correcciones.
  constraint empleados_id_id_empresa_key
    unique (id, id_empresa),

  -- El centro es NOT NULL, así que la FK compuesta sola ya garantiza las dos
  -- cosas: que el centro existe y que es del mismo inquilino.
  constraint empleados_centro_empresa_fkey
    foreign key (id_centro, id_empresa)
    references public.centros_trabajo (id, id_empresa) on delete restrict,

  -- El area es opcional. `on delete set null (id_area)` con lista de columnas
  -- (PostgreSQL 15+) anula SOLO el area: sin la lista habría que anular también
  -- id_empresa, que es NOT NULL, y el borrado del area fallaría.
  constraint empleados_area_empresa_fkey
    foreign key (id_area, id_empresa)
    references public.areas (id, id_empresa) on delete set null (id_area),

  constraint empleados_numero_empleado_key
    unique (id_empresa, numero_empleado),
  constraint empleados_estado_check
    check (estado in ('activo', 'suspendido', 'baja')),

  -- Normalización: lo que participa en un UNIQUE se guarda tal como se compara.
  constraint empleados_numero_normalizado_check
    check (numero_empleado = upper(btrim(numero_empleado)) and char_length(numero_empleado) > 0),
  constraint empleados_nombre_check
    check (char_length(btrim(nombre)) > 0 and char_length(btrim(apellido_paterno)) > 0),
  constraint empleados_curp_check
    check (curp is null or (curp = upper(btrim(curp))
           and curp ~ '^[A-Z]{4}[0-9]{6}[HM][A-Z]{5}[0-9A-Z][0-9]$')),
  constraint empleados_rfc_check
    check (rfc is null or (rfc = upper(btrim(rfc)) and char_length(rfc) = 13)),
  constraint empleados_nss_check
    check (nss is null or nss ~ '^[0-9]{11}$'),
  constraint empleados_fechas_check
    check (fecha_baja is null or fecha_baja >= fecha_ingreso),
  constraint empleados_archivado_check
    check (es_archivado = (archivado_en is not null))
);

-- La CURP es única por empresa, pero NULL se repite sin estorbar: un empleado
-- puede existir antes de que RH capture su CURP. Por eso es índice parcial.
create unique index if not exists empleados_curp_key
  on public.empleados (id_empresa, curp)
  where curp is not null;

create index if not exists empleados_empresa_estado_idx
  on public.empleados (id_empresa, estado);
create index if not exists empleados_centro_idx
  on public.empleados (id_centro);
create index if not exists empleados_area_idx
  on public.empleados (id_area);

drop trigger if exists tr_set_updated_at on public.empleados;
create trigger tr_set_updated_at
  before update on public.empleados
  for each row execute function public.tr_set_updated_at();

comment on table public.empleados is
  'Persona registrada en la empresa. No requiere usuario: el kiosco la identifica por numero_empleado + PIN.';
comment on column public.empleados.numero_empleado is
  'El que usa el cliente en su nomina (p. ej. "A-0142"). Único por empresa, guardado en mayúsculas.';
comment on column public.empleados.curp is
  'Nullable a proposito: el empleado existe antes de estar completo. Un CURP inventado es peor que uno ausente.';
comment on column public.empleados.pin_hash is
  'Hash del PIN de kiosco (bcrypt/argon2), NUNCA el PIN. Anti-suplantacion del marcaje.';
comment on column public.empleados.estado is
  'Situacion laboral: activo, suspendido o baja. Distinta de es_archivado, que es la baja del registro.';
comment on column public.empleados.es_archivado is
  'Baja logica del registro. No confundir con estado = baja (relacion laboral terminada).';

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 2 · contratos — la jornada declarada, sin traslapes por empleado
-- ═══════════════════════════════════════════════════════════════════════════
create table if not exists public.contratos (
  id                     uuid        primary key default gen_random_uuid(),
  id_empresa             uuid        not null,
  id_empleado            uuid        not null,
  jornada_declarada_min  integer     not null,
  dias_laborables        smallint[]  not null,
  tipo_jornada           text        not null,
  vigente_desde          date        not null,
  vigente_hasta          date,
  es_archivado           boolean     not null default false,
  archivado_en           timestamptz,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),

  constraint contratos_id_empresa_fkey
    foreign key (id_empresa) references public.empresas (id) on delete cascade,
  constraint contratos_empleado_empresa_fkey
    foreign key (id_empleado, id_empresa)
    references public.empleados (id, id_empresa) on delete cascade,

  -- ⭐ La regla del tiempo: dos contratos del mismo empleado no pueden
  -- traslaparse. `daterange(..., '[]')` cuenta los dos extremos como dias
  -- trabajados, asi que el 1-10 y el 10-20 SI se traslapan (el dia 10 esta
  -- en ambos) y la base los rechaza.
  -- El WHERE es lo que hace que la baja logica funcione: un contrato
  -- archivado libera su calendario y no bloquea al que lo sustituye.
  constraint contratos_vigencia_excl
    exclude using gist (
      id_empleado with =,
      daterange(vigente_desde, vigente_hasta, '[]') with &&
    ) where (not es_archivado),

  constraint contratos_jornada_check
    check (jornada_declarada_min between 60 and 2880),
  constraint contratos_tipo_jornada_check
    check (tipo_jornada in ('diurna', 'nocturna', 'mixta')),
  constraint contratos_dias_check
    check (array_length(dias_laborables, 1) between 1 and 7
           and dias_laborables <@ array[0,1,2,3,4,5,6]::smallint[]),
  constraint contratos_rango_check
    check (vigente_hasta is null or vigente_hasta >= vigente_desde),
  constraint contratos_archivado_check
    check (es_archivado = (archivado_en is not null))
);

create index if not exists contratos_empleado_idx
  on public.contratos (id_empleado, vigente_desde desc);
create index if not exists contratos_empresa_idx
  on public.contratos (id_empresa);

drop trigger if exists tr_set_updated_at on public.contratos;
create trigger tr_set_updated_at
  before update on public.contratos
  for each row execute function public.tr_set_updated_at();

comment on table public.contratos is
  'Jornada declarada por escrito, con vigencia. Es el lado "debido" que el motor compara contra el marcaje.';
comment on column public.contratos.jornada_declarada_min is
  'Minutos por semana: 2880 = 48 h (LFT art. 61). Tope 2880 y piso 60.';
comment on column public.contratos.dias_laborables is
  'Dias que se trabajan: 0=domingo ... 6=sabado. Array porque el patron semanal no es una entidad.';
comment on column public.contratos.vigente_hasta is
  'NULL = contrato vigente. El rango se compara con cotas cerradas: el dia de fin cuenta.';

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 3 · salarios — importe con vigencia y marca de confidencialidad
-- ═══════════════════════════════════════════════════════════════════════════
create table if not exists public.salarios (
  id                uuid        primary key default gen_random_uuid(),
  id_empresa        uuid        not null,
  id_empleado       uuid        not null,
  importe_centavos  bigint      not null,
  periodicidad      text        not null,
  moneda            text        not null default 'MXN',
  confidencial      boolean     not null default true,
  vigente_desde     date        not null,
  vigente_hasta     date,
  es_archivado      boolean     not null default false,
  archivado_en      timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),

  constraint salarios_id_empresa_fkey
    foreign key (id_empresa) references public.empresas (id) on delete cascade,
  constraint salarios_empleado_empresa_fkey
    foreign key (id_empleado, id_empresa)
    references public.empleados (id, id_empresa) on delete cascade,

  -- Misma regla que contratos: un sueldo vigente a la vez por empleado,
  -- y el archivado libera su rango para que el aumento se pueda capturar.
  constraint salarios_vigencia_excl
    exclude using gist (
      id_empleado with =,
      daterange(vigente_desde, vigente_hasta, '[]') with &&
    ) where (not es_archivado),

  constraint salarios_importe_check
    check (importe_centavos >= 0),
  constraint salarios_periodicidad_check
    check (periodicidad in ('hora', 'dia', 'semana', 'quincena', 'mes')),
  constraint salarios_moneda_check
    check (moneda = upper(btrim(moneda)) and char_length(moneda) = 3),
  constraint salarios_rango_check
    check (vigente_hasta is null or vigente_hasta >= vigente_desde),
  constraint salarios_archivado_check
    check (es_archivado = (archivado_en is not null))
);

create index if not exists salarios_empleado_idx
  on public.salarios (id_empleado, vigente_desde desc);

drop trigger if exists tr_set_updated_at on public.salarios;
create trigger tr_set_updated_at
  before update on public.salarios
  for each row execute function public.tr_set_updated_at();

comment on table public.salarios is
  'Importe con vigencia. El dinero se guarda en centavos (BIGINT), nunca en punto flotante.';
comment on column public.salarios.importe_centavos is
  'Centavos. 12500.50 MXN se guarda como 1250050. Un BIGINT aguanta 92 billones de pesos.';
comment on column public.salarios.confidencial is
  'Marca de DATO, no permiso: decide si el importe puede salir en una exportacion o PDF, aunque quien exporte tenga permiso de verlo.';
comment on column public.salarios.periodicidad is
  'hora · dia · semana · quincena · mes. Se guarda la periodicidad, no el importe ya normalizado, para poder reexpresarla.';

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 4 · patrones_turno — el turno como ciclo anclado a un instante
-- ═══════════════════════════════════════════════════════════════════════════
create table if not exists public.patrones_turno (
  id             uuid        primary key default gen_random_uuid(),
  id_empresa     uuid        not null,
  clave          text        not null,
  nombre         text        not null,
  ciclo_minutos  integer     not null,
  ancla          timestamptz not null,
  es_activo      boolean     not null default true,
  es_archivado   boolean     not null default false,
  archivado_en   timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),

  constraint patrones_turno_id_empresa_fkey
    foreign key (id_empresa) references public.empresas (id) on delete cascade,

  -- Requisito de las FK compuestas de patron_segmentos y programacion.
  constraint patrones_turno_id_id_empresa_key
    unique (id, id_empresa),

  constraint patrones_turno_clave_normalizada_check
    check (clave = lower(btrim(clave)) and char_length(clave) > 0),
  constraint patrones_turno_nombre_check
    check (char_length(btrim(nombre)) > 0),
  constraint patrones_turno_ciclo_check
    check (ciclo_minutos > 0),
  constraint patrones_turno_archivado_check
    check (es_archivado = (archivado_en is not null))
);

create unique index if not exists patrones_turno_id_empresa_clave_key
  on public.patrones_turno (id_empresa, clave);

create index if not exists patrones_turno_empresa_activo_idx
  on public.patrones_turno (id_empresa, es_activo);

drop trigger if exists tr_set_updated_at on public.patrones_turno;
create trigger tr_set_updated_at
  before update on public.patrones_turno
  for each row execute function public.tr_set_updated_at();

comment on table public.patrones_turno is
  'Turno como ciclo anclado: (t - ancla) mod ciclo_minutos. Representa por igual el diurno, el nocturno y el 24x24.';
comment on column public.patrones_turno.ciclo_minutos is
  '1440 diario · 2880 24x24 · 10080 semanal. El ciclo es la unidad que se repite.';
comment on column public.patrones_turno.ancla is
  'Instante de referencia del ciclo. Con hora de inicio y fin, el nocturno y el 24x24 serian casos especiales; con ancla son la misma formula.';
comment on column public.patrones_turno.es_activo is
  'Si el patron se puede programar HOY. Distinto de es_archivado, que es la baja del registro.';

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 5 · patron_segmentos — los tramos del ciclo, sin traslapes
-- ═══════════════════════════════════════════════════════════════════════════
create table if not exists public.patron_segmentos (
  id                uuid        primary key default gen_random_uuid(),
  id_empresa        uuid        not null,
  id_patron         uuid        not null,
  orden             smallint    not null,
  tipo              text        not null,
  inicio_minuto     integer     not null,
  duracion_minutos  integer     not null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),

  constraint patron_segmentos_id_empresa_fkey
    foreign key (id_empresa) references public.empresas (id) on delete cascade,
  constraint patron_segmentos_patron_empresa_fkey
    foreign key (id_patron, id_empresa)
    references public.patrones_turno (id, id_empresa) on delete cascade,

  -- ⭐ Dos tramos del mismo patron no pueden ocupar el mismo minuto.
  -- int4range usa cotas [inicio, fin), asi que un tramo que empieza donde
  -- termina el anterior NO se considera traslape: la jornada partida
  -- (8 h, 1 h de comida, 8 h) es legal y contigua.
  constraint patron_segmentos_tramo_excl
    exclude using gist (
      id_patron with =,
      int4range(inicio_minuto, inicio_minuto + duracion_minutos) with &&
    ),

  constraint patron_segmentos_orden_key
    unique (id_patron, orden),
  constraint patron_segmentos_tipo_check
    check (tipo in ('JORNADA', 'DESCANSO_NO_PAGADO', 'DESCANSO_ENTRE_JORNADAS')),
  constraint patron_segmentos_tramo_check
    check (orden >= 1 and inicio_minuto >= 0 and duracion_minutos > 0)
);

create index if not exists patron_segmentos_patron_idx
  on public.patron_segmentos (id_patron, orden);

drop trigger if exists tr_set_updated_at on public.patron_segmentos;
create trigger tr_set_updated_at
  before update on public.patron_segmentos
  for each row execute function public.tr_set_updated_at();

comment on table public.patron_segmentos is
  'Tramos del ciclo de un patron. Mueren con el patron (hard-delete): no tienen vida propia.';
comment on column public.patron_segmentos.tipo is
  'JORNADA · DESCANSO_NO_PAGADO (comida: dentro de la jornada, no la parte) · DESCANSO_ENTRE_JORNADAS (hueco entre turnos: si la parte).';
comment on column public.patron_segmentos.inicio_minuto is
  'Offset en minutos dentro del ciclo, contado desde el ancla del patron. Puede pasar del ciclo: un nocturno envuelve y el motor aplica modulo.';

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 6 · programacion — qué patron toca a cada empleado cada dia
-- ═══════════════════════════════════════════════════════════════════════════
create table if not exists public.programacion (
  id              uuid        primary key default gen_random_uuid(),
  id_empresa      uuid        not null,
  id_empleado     uuid        not null,
  fecha           date        not null,
  id_patron       uuid        not null,
  id_supervisor   uuid,
  nota            text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),

  constraint programacion_id_empresa_fkey
    foreign key (id_empresa) references public.empresas (id) on delete cascade,
  constraint programacion_empleado_empresa_fkey
    foreign key (id_empleado, id_empresa)
    references public.empleados (id, id_empresa) on delete cascade,
  -- RESTRICT: un patron en uso no se borra. Primero se reprograma a quien
  -- lo tenga, o se archiva el patron en lugar de borrarlo.
  constraint programacion_patron_empresa_fkey
    foreign key (id_patron, id_empresa)
    references public.patrones_turno (id, id_empresa) on delete restrict,

  -- FK simple a proposito: el supervisor puede ser un usuario de plataforma
  -- (id_empresa NULL), y una FK compuesta lo rechazaria. La coherencia de
  -- inquilino de este campo es politica (P8), no forma.
  constraint programacion_supervisor_fkey
    foreign key (id_supervisor) references public.usuarios (id) on delete set null,

  constraint programacion_empleado_fecha_key
    unique (id_empleado, fecha),
  constraint programacion_nota_check
    check (nota is null or char_length(btrim(nota)) > 0)
);

create index if not exists programacion_empresa_fecha_idx
  on public.programacion (id_empresa, fecha);
create index if not exists programacion_patron_idx
  on public.programacion (id_patron);

drop trigger if exists tr_set_updated_at on public.programacion;
create trigger tr_set_updated_at
  before update on public.programacion
  for each row execute function public.tr_set_updated_at();

comment on table public.programacion is
  'Que patron aplica a cada empleado cada fecha. Un dia, un turno: no se admiten dos.';
comment on column public.programacion.fecha is
  'La fecha de la jornada en la zona horaria del centro de trabajo, no en UTC.';
comment on column public.programacion.id_supervisor is
  'Quien la programo. FK simple: puede ser un usuario de plataforma sin inquilino.';

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 7 · dias_festivos — los dias que no se trabajan
-- ═══════════════════════════════════════════════════════════════════════════
create table if not exists public.dias_festivos (
  id          uuid        primary key default gen_random_uuid(),
  id_empresa  uuid        not null,
  id_centro   uuid,
  fecha       date        not null,
  nombre      text        not null,
  es_oficial  boolean     not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  constraint dias_festivos_id_empresa_fkey
    foreign key (id_empresa) references public.empresas (id) on delete cascade,
  constraint dias_festivos_centro_empresa_fkey
    foreign key (id_centro, id_empresa)
    references public.centros_trabajo (id, id_empresa) on delete cascade,

  constraint dias_festivos_nombre_check
    check (char_length(btrim(nombre)) > 0)
);

-- ⭐ Dos índices y no uno: en PostgreSQL dos NULL no colisionan, asi que un
-- UNIQUE (id_empresa, id_centro, fecha) dejaria entrar dos veces el mismo
-- festivo de empresa (id_centro NULL) sin chistar. Partido por el NULL,
-- cada caso se protege con la regla que le toca.
create unique index if not exists dias_festivos_empresa_fecha_key
  on public.dias_festivos (id_empresa, fecha)
  where id_centro is null;

create unique index if not exists dias_festivos_centro_fecha_key
  on public.dias_festivos (id_centro, fecha)
  where id_centro is not null;

create index if not exists dias_festivos_empresa_fecha_idx
  on public.dias_festivos (id_empresa, fecha);

drop trigger if exists tr_set_updated_at on public.dias_festivos;
create trigger tr_set_updated_at
  before update on public.dias_festivos
  for each row execute function public.tr_set_updated_at();

comment on table public.dias_festivos is
  'Dias no laborables. id_centro NULL = aplica a toda la empresa; con centro, solo a ese centro.';
comment on column public.dias_festivos.es_oficial is
  'Distingue los festivos de la LFT (art. 74) de los internos de la empresa.';

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 8 · usuarios.id_empleado — la FK diferida de la P2
-- La columna YA existe (P2, Bloque 2). Aqui solo se ata.
-- ⚠️ ALTER TABLE ... ADD CONSTRAINT no es idempotente: por eso va con DO y
--    comprobando pg_constraint. Un `if not exists` en ADD CONSTRAINT no existe.
-- ═══════════════════════════════════════════════════════════════════════════
do $$
begin
  -- La simple asegura que el empleado existe SIEMPRE (cubre id_empresa NULL).
  if not exists (
    select 1 from pg_constraint where conname = 'usuarios_id_empleado_fkey'
  ) then
    alter table public.usuarios
      add constraint usuarios_id_empleado_fkey
      foreign key (id_empleado) references public.empleados (id) on delete set null;
  end if;

  -- La compuesta asegura que es de la MISMA empresa cuando el usuario la tiene.
  -- `set null (id_empleado)` anula solo el empleado: id_empresa se queda.
  if not exists (
    select 1 from pg_constraint where conname = 'usuarios_empleado_empresa_fkey'
  ) then
    alter table public.usuarios
      add constraint usuarios_empleado_empresa_fkey
      foreign key (id_empleado, id_empresa)
      references public.empleados (id, id_empresa) on delete set null (id_empleado);
  end if;
end $$;

-- Un empleado tiene como maximo UNA cuenta. El indice plano que dejo la P2
-- (usuarios_id_empleado_idx) queda cubierto por este parcial: se retira para
-- no pagar dos escrituras por cada alta.
drop index if exists public.usuarios_id_empleado_idx;

create unique index if not exists usuarios_id_empleado_key
  on public.usuarios (id_empleado)
  where id_empleado is not null;

comment on constraint usuarios_id_empleado_fkey on public.usuarios is
  'El perfil puede apuntar a un empleado. SET NULL: dar de baja al empleado no borra la cuenta de sistema.';
comment on constraint usuarios_empleado_empresa_fkey on public.usuarios is
  'Coherencia de inquilino: el empleado vinculado debe ser de la misma empresa que el usuario.';

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 9 · barrera provisional: anon no escribe en las 7 tablas
-- Los datos personales (CURP, RFC, NSS, salario) son el peor sitio para
-- equivocarse. La P8 sustituye esto por politicas de fila.
-- ═══════════════════════════════════════════════════════════════════════════
revoke insert, update, delete on public.empleados        from anon;
revoke insert, update, delete on public.contratos        from anon;
revoke insert, update, delete on public.salarios         from anon;
revoke insert, update, delete on public.patrones_turno   from anon;
revoke insert, update, delete on public.patron_segmentos from anon;
revoke insert, update, delete on public.programacion     from anon;
revoke insert, update, delete on public.dias_festivos    from anon;
