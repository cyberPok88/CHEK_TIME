-- ═══════════════════════════════════════════════════════════════════════════
-- ChekTime — fundación: GUIA_0_4_Parte4_V1.md
-- Bloques 1-5 consolidados en orden. Sin bancos ni fingerprints.
-- Idempotente (D2 del Parte 0): se puede reejecutar completo sin error.
-- ═══════════════════════════════════════════════════════════════════════════

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 1 · canales — de donde vino el marcaje
-- ═══════════════════════════════════════════════════════════════════════════
create table if not exists public.canales (
  id                     uuid        primary key default gen_random_uuid(),
  id_empresa             uuid        not null,
  nombre                 text        not null,
  tipo                   text        not null,
  identificador          text,
  id_centro              uuid        not null,
  token_hash             text,
  es_activo              boolean     not null default true,
  ultima_sincronizacion  timestamptz,
  es_archivado           boolean     not null default false,
  archivado_en           timestamptz,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),

  -- Configuración: si la empresa desaparece, su kiosco también.
  constraint canales_id_empresa_fkey
    foreign key (id_empresa) references public.empresas (id) on delete cascade,

  -- Requisito de la FK compuesta de marcajes.
  constraint canales_id_id_empresa_key
    unique (id, id_empresa),

  -- RESTRICT: un canal está atado a un equipo físico. Borrar el centro no
  -- puede hacer desaparecer el equipo sin que alguien lo decida.
  constraint canales_centro_empresa_fkey
    foreign key (id_centro, id_empresa)
    references public.centros_trabajo (id, id_empresa) on delete restrict,

  constraint canales_tipo_check
    check (tipo in ('KIOSCO_WEB', 'HIKVISION_ISAPI', 'IMPORTACION_CSV', 'API')),
  constraint canales_nombre_check
    check (char_length(btrim(nombre)) > 0),
  constraint canales_identificador_check
    check (identificador is null
           or (identificador = upper(btrim(identificador)) and char_length(identificador) > 0)),
  constraint canales_token_check
    check (token_hash is null or token_hash ~ '^[0-9a-f]{64}$'),
  constraint canales_archivado_check
    check (es_archivado = (archivado_en is not null))
);

-- Un equipo se identifica por su serie DENTRO de su tipo y su empresa.
-- Parcial: los canales de importación y de API pueden no tener identificador,
-- y varios NULL conviven sin estorbar.
create unique index if not exists canales_empresa_tipo_identificador_key
  on public.canales (id_empresa, tipo, identificador)
  where identificador is not null;

create index if not exists canales_empresa_activo_idx
  on public.canales (id_empresa, es_activo);
create index if not exists canales_centro_idx
  on public.canales (id_centro);

drop trigger if exists tr_set_updated_at on public.canales;
create trigger tr_set_updated_at
  before update on public.canales
  for each row execute function public.tr_set_updated_at();

comment on table public.canales is
  'Origen del marcaje: kiosco web, Hikvision ISAPI, importacion CSV o API. Prueba de procedencia del evento.';
comment on column public.canales.identificador is
  'Serie del equipo o id del kiosco. Unico por (empresa, tipo). NULL en los canales sin equipo fisico.';
comment on column public.canales.token_hash is
  'SHA-256 del token del bridge (64 hex). NUNCA el token: la llave permite INSERTAR marcajes y un volcado de la BD no debe habilitar la inyeccion de eventos falsos.';
comment on column public.canales.ultima_sincronizacion is
  'Ultimo contacto del equipo. Sirve para detectar un Hikvision caido antes de que falten marcajes.';
comment on column public.canales.es_activo is
  'Si el canal acepta marcajes hoy. Distinto de es_archivado (baja del registro).';

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 2 · marcajes — el evento. Append-only: no se actualiza nunca.
-- Sin created_at: `recibido_en` YA es el instante de insercion.
-- Sin updated_at: la tabla no admite updates, asi que no hay nada que mantener.
-- ═══════════════════════════════════════════════════════════════════════════
create table if not exists public.marcajes (
  id                 uuid        primary key default gen_random_uuid(),
  id_empresa         uuid        not null,
  id_empleado        uuid        not null,
  ocurrido_en        timestamptz not null,
  tipo               text        not null,
  id_canal           uuid        not null,
  marca_dispositivo  timestamptz,
  recibido_en        timestamptz not null default now(),
  huella             text        not null,
  huella_previo      text,

  -- ⭐ EVIDENCIA: ni la empresa ni el empleado se borran mientras existan
  -- marcajes. La base prefiere fallar a perder el registro de una jornada.
  constraint marcajes_id_empresa_fkey
    foreign key (id_empresa) references public.empresas (id) on delete restrict,
  constraint marcajes_empleado_empresa_fkey
    foreign key (id_empleado, id_empresa)
    references public.empleados (id, id_empresa) on delete restrict,
  constraint marcajes_canal_empresa_fkey
    foreign key (id_canal, id_empresa)
    references public.canales (id, id_empresa) on delete restrict,

  -- Requisito de la FK compuesta de correcciones.
  constraint marcajes_id_id_empresa_key
    unique (id, id_empresa),

  -- ⭐ Mata el reintento del bridge: mismo empleado, misma hora, mismo tipo.
  -- NO bloquea el doble toque humano: ese produce horas distintas por
  -- milisegundos y no colisiona. Deduplicarlo es logica de ingesta (Guia 1.3).
  constraint marcajes_empleado_ocurrido_tipo_key
    unique (id_empleado, ocurrido_en, tipo),

  constraint marcajes_tipo_check
    check (tipo in ('ENTRADA', 'SALIDA_COMER', 'REGRESO_COMER', 'SALIDA')),
  constraint marcajes_huella_check
    check (huella ~ '^[0-9a-f]{64}$'
           and (huella_previo is null or huella_previo ~ '^[0-9a-f]{64}$')),

  -- Guarda contra un equipo con el reloj roto: si dice que marco en 1970 o
  -- en el ano 3000, la diferencia con la hora del servidor lo delata.
  constraint marcajes_desfase_check
    check (marca_dispositivo is null
           or abs(extract(epoch from (marca_dispositivo - ocurrido_en))) <= 86400)
);

create index if not exists marcajes_empleado_tiempo_idx
  on public.marcajes (id_empresa, id_empleado, ocurrido_en desc);
create index if not exists marcajes_ocurrido_idx
  on public.marcajes (ocurrido_en);
create index if not exists marcajes_canal_idx
  on public.marcajes (id_canal);

comment on table public.marcajes is
  'El evento de marcaje. Append-only: sin updated_at y sin soft-delete. Es la evidencia del producto.';
comment on column public.marcajes.ocurrido_en is
  'Hora del SERVIDOR (D5), la unica autoritativa. La del equipo va en marca_dispositivo y solo sirve para detectar anomalias.';
comment on column public.marcajes.marca_dispositivo is
  'Lo que dijo el equipo. Se guarda para poder probar que la hora del servidor es la buena cuando el equipo se desfasa.';
comment on column public.marcajes.recibido_en is
  'Instante en que la fila llego al servidor. Hace de created_at: por eso la tabla no tiene uno.';
comment on column public.marcajes.huella is
  'SHA-256 de la fila + huella_previo. Encadenada: alterar un marcaje viejo rompe la cadena y se nota.';
comment on column public.marcajes.huella_previo is
  'Huella del marcaje anterior del mismo empleado. NULL en el primero de la cadena.';

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 3 · incidencias — el permiso, la incapacidad, la vacacion
-- No corrige el marcaje: lo justifica. Por eso no hay EXCLUDE de traslape:
-- una vacacion y una incapacidad pueden convivir el mismo dia.
-- ═══════════════════════════════════════════════════════════════════════════
create table if not exists public.incidencias (
  id              uuid        primary key default gen_random_uuid(),
  id_empresa      uuid        not null,
  id_empleado     uuid        not null,
  tipo            text        not null,
  fecha_inicio    date        not null,
  fecha_fin       date        not null,
  dia_completo    boolean     not null default true,
  motivo          text,
  id_autoriza     uuid,
  documento_ruta  text,
  estado          text        not null default 'registrada',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),

  -- Evidencia: la justificacion de una ausencia no se borra con el empleado.
  constraint incidencias_id_empresa_fkey
    foreign key (id_empresa) references public.empresas (id) on delete restrict,
  constraint incidencias_empleado_empresa_fkey
    foreign key (id_empleado, id_empresa)
    references public.empleados (id, id_empresa) on delete restrict,

  -- FK simple: quien autoriza puede ser un usuario de plataforma.
  constraint incidencias_autoriza_fkey
    foreign key (id_autoriza) references public.usuarios (id) on delete set null,

  constraint incidencias_tipo_check
    check (tipo in ('PERMISO', 'INCAPACIDAD', 'VACACIONES', 'FALTA_JUSTIFICADA', 'CAMBIO_TURNO')),
  constraint incidencias_estado_check
    check (estado in ('registrada', 'aprobada', 'rechazada')),
  constraint incidencias_fechas_check
    check (fecha_fin >= fecha_inicio),
  -- Un permiso que no cubre el dia completo tiene que decir POR QUE: sin
  -- motivo no hay forma de calcular que parte de la jornada se justifica.
  constraint incidencias_parcial_check
    check (dia_completo or (motivo is not null and char_length(btrim(motivo)) > 0)),
  constraint incidencias_motivo_check
    check (motivo is null or char_length(btrim(motivo)) > 0),
  constraint incidencias_documento_check
    check (documento_ruta is null or char_length(btrim(documento_ruta)) > 0)
);

create index if not exists incidencias_empleado_fecha_idx
  on public.incidencias (id_empresa, id_empleado, fecha_inicio desc);

drop trigger if exists tr_set_updated_at on public.incidencias;
create trigger tr_set_updated_at
  before update on public.incidencias
  for each row execute function public.tr_set_updated_at();

comment on table public.incidencias is
  'Permiso, incapacidad, vacacion, falta justificada o cambio de turno. Justifica una ausencia; NO modifica el marcaje.';
comment on column public.incidencias.dia_completo is
  'Si la incidencia cubre la jornada entera. En false, el motivo es obligatorio: sin el no se sabe que parte se justifica.';
comment on column public.incidencias.documento_ruta is
  'Ruta en Storage del comprobante (incapacidad del IMSS, permiso firmado). No es una URL publica.';
comment on column public.incidencias.estado is
  'registrada · aprobada · rechazada. La aprobacion se refleja tambien en la auditoria.';

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 4 · correcciones — el acto con dos firmas
-- Las tres reglas duras de firmas son CHECK porque comparan columnas de ESTA
-- tabla. La cuarta (nadie aprueba lo que lo beneficia) cruza tablas y va como
-- trigger en la P7.
-- ═══════════════════════════════════════════════════════════════════════════
create table if not exists public.correcciones (
  id                  uuid        primary key default gen_random_uuid(),
  id_empresa          uuid        not null,
  id_empleado         uuid        not null,
  fecha               date        not null,
  id_marcaje          uuid,
  tipo                text        not null,
  valor_propuesto     timestamptz,
  motivo              text        not null,
  solicitado_por      uuid        not null,
  aprobado_por        uuid,
  segunda_firma_por   uuid,
  afecta_horas_extra  boolean     not null default false,
  estado              text        not null default 'solicitada',
  aplicada_en         timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),

  -- Evidencia con firmas: nada de esto se borra.
  constraint correcciones_id_empresa_fkey
    foreign key (id_empresa) references public.empresas (id) on delete restrict,
  constraint correcciones_empleado_empresa_fkey
    foreign key (id_empleado, id_empresa)
    references public.empleados (id, id_empresa) on delete restrict,
  -- Compuesta y nullable: MATCH SIMPLE la salta cuando id_marcaje es NULL
  -- (AGREGAR_MARCAJE no corrige un marcaje existente, agrega uno).
  constraint correcciones_marcaje_empresa_fkey
    foreign key (id_marcaje, id_empresa)
    references public.marcajes (id, id_empresa) on delete restrict,

  constraint correcciones_solicitado_por_fkey
    foreign key (solicitado_por) references public.usuarios (id) on delete restrict,
  constraint correcciones_aprobado_por_fkey
    foreign key (aprobado_por) references public.usuarios (id) on delete restrict,
  constraint correcciones_segunda_firma_por_fkey
    foreign key (segunda_firma_por) references public.usuarios (id) on delete restrict,

  -- ═══ Las tres reglas duras que SI pueden ser CHECK ═══
  constraint correcciones_no_autoaprobacion_check
    check (aprobado_por is null or aprobado_por <> solicitado_por),
  constraint correcciones_firmas_distintas_check
    check (segunda_firma_por is null
           or segunda_firma_por not in (solicitado_por, aprobado_por)),
  constraint correcciones_horas_extra_firma_check
    check (afecta_horas_extra = false or segunda_firma_por is not null),

  constraint correcciones_tipo_check
    check (tipo in ('AGREGAR_MARCAJE', 'CORREGIR_HORA', 'ANULAR_MARCAJE')),
  constraint correcciones_estado_check
    check (estado in ('solicitada', 'aprobada', 'rechazada', 'aplicada')),
  constraint correcciones_motivo_check
    check (char_length(btrim(motivo)) > 0),

  -- El tipo manda sobre las columnas: no se puede "agregar" un marcaje
  -- existente ni "corregir la hora" sin decir cual es la hora nueva.
  constraint correcciones_tipo_coherente_check
    check ((tipo = 'AGREGAR_MARCAJE'   and id_marcaje is null and valor_propuesto is not null)
        or (tipo = 'CORREGIR_HORA'     and id_marcaje is not null and valor_propuesto is not null)
        or (tipo = 'ANULAR_MARCAJE'    and id_marcaje is not null)),

  -- Aplicada y con fecha, o sin aplicar y sin fecha. No hay estado intermedio.
  constraint correcciones_aplicada_check
    check ((estado = 'aplicada') = (aplicada_en is not null))
);

create index if not exists correcciones_empresa_estado_idx
  on public.correcciones (id_empresa, estado);
create index if not exists correcciones_empleado_fecha_idx
  on public.correcciones (id_empleado, fecha desc);
create index if not exists correcciones_solicitante_idx
  on public.correcciones (solicitado_por);

drop trigger if exists tr_set_updated_at on public.correcciones;
create trigger tr_set_updated_at
  before update on public.correcciones
  for each row execute function public.tr_set_updated_at();

comment on table public.correcciones is
  'Acto administrativo con dos firmas para cambiar el tiempo registrado. No se edita: se solicita, se aprueba y se aplica.';
comment on column public.correcciones.id_marcaje is
  'NULL = AGREGAR_MARCAJE (agrega uno nuevo). Con valor = corrige o anula uno existente.';
comment on column public.correcciones.afecta_horas_extra is
  'Si el cambio mueve horas extra. En true, la segunda firma es obligatoria: es el supuesto que mas se presta a abuso.';
comment on column public.correcciones.segunda_firma_por is
  'Tercera persona distinta del solicitante y del aprobador. Obligatoria cuando afecta_horas_extra.';
comment on column public.correcciones.aprobado_por is
  'Quien aprueba. NO puede ser quien solicita (CHECK). Que no sea el propio empleado lo valida el trigger de la P7: cruza tablas.';
comment on column public.correcciones.aplicada_en is
  'Cuando el cambio surtio efecto en el calculo. Coherente con estado = aplicada, en los dos sentidos.';

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 5 · barrera provisional: anon no escribe en las 4 tablas
-- En marcajes esto es critico: un INSERT anonimo es un marcaje falso, y un
-- marcaje falso destruye el valor probatorio de todo el sistema.
-- ═══════════════════════════════════════════════════════════════════════════
revoke insert, update, delete on public.canales      from anon;
revoke insert, update, delete on public.marcajes     from anon;
revoke insert, update, delete on public.incidencias  from anon;
revoke insert, update, delete on public.correcciones from anon;
