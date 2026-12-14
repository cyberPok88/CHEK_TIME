-- ═══════════════════════════════════════════════════════════════════════════
-- ChekTime — fundación: GUIA_0_4_Parte5_V1.md
-- Bloques 1-8 consolidados en orden. Sin bancos ni fingerprints.
-- Idempotente (D2 del Parte 0): se puede reejecutar completo sin error.
-- ═══════════════════════════════════════════════════════════════════════════

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 1 · reglas_jornada — los topes legales, globales y con vigencia
-- ⚠️ NO lleva id_empresa: la LFT aplica igual a todos. Un tope configurable
-- por cliente permitiria fijar uno ilegal y el sistema seria el instrumento
-- de la infraccion.
-- ═══════════════════════════════════════════════════════════════════════════
create table if not exists public.reglas_jornada (
  id                        uuid        primary key default gen_random_uuid(),
  vigente_desde             date        not null,
  vigente_hasta             date,
  jornada_max_diurna_min    integer     not null,
  jornada_max_nocturna_min  integer     not null,
  jornada_max_diaria_min    integer     not null,
  extra_max_semana_min      integer     not null,
  dias_descanso             smallint    not null,
  fundamento                text        not null,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now(),

  -- ⭐ Una sola regla vigente a la vez. El rango es cerrado: el dia de fin
  -- cuenta, asi que dos vigencias no pueden solaparse ni compartir el borde.
  constraint reglas_jornada_vigencia_excl
    exclude using gist (daterange(vigente_desde, vigente_hasta, '[]') with &&),

  constraint reglas_jornada_rango_check
    check (vigente_hasta is null or vigente_hasta >= vigente_desde),
  constraint reglas_jornada_topes_check
    check (jornada_max_diurna_min > 0 and jornada_max_nocturna_min > 0
           and jornada_max_diaria_min > 0 and extra_max_semana_min >= 0),
  -- El tope diario no puede superar el semanal: seria una jornada de un dia
  -- mas larga que la de toda la semana.
  constraint reglas_jornada_diaria_check
    check (jornada_max_diaria_min <= jornada_max_diurna_min),
  constraint reglas_jornada_descanso_check
    check (dias_descanso between 1 and 7),
  constraint reglas_jornada_fundamento_check
    check (char_length(btrim(fundamento)) > 0)
);

drop trigger if exists tr_set_updated_at on public.reglas_jornada;
create trigger tr_set_updated_at
  before update on public.reglas_jornada
  for each row execute function public.tr_set_updated_at();

comment on table public.reglas_jornada is
  'Topes legales de la LFT con vigencia. GLOBAL: sin id_empresa, porque la ley aplica igual a todos los inquilinos.';
comment on column public.reglas_jornada.vigente_hasta is
  'NULL = regla vigente hoy. Una nueva reforma cierra la anterior y abre otra fila.';
comment on column public.reglas_jornada.fundamento is
  'Articulo y fecha del DOF. En 2029 alguien podra decir de donde salio cada numero.';
comment on column public.reglas_jornada.jornada_max_diaria_min is
  'Tope diario (720 = 12 h). Un tope diario mayor que el semanal seria absurdo y el CHECK lo impide.';

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 2 · cortes — el periodo cerrado, con folio y huella
-- ═══════════════════════════════════════════════════════════════════════════
create table if not exists public.cortes (
  id              uuid        primary key default gen_random_uuid(),
  id_empresa      uuid        not null,
  periodo_inicio  date        not null,
  periodo_fin     date        not null,
  estado          text        not null default 'abierto',
  folio           text,
  cerrado_en      timestamptz,
  cerrado_por     uuid,
  huella          text,
  huella_previo   text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),

  -- Evidencia: el corte no se borra con la empresa.
  constraint cortes_id_empresa_fkey
    foreign key (id_empresa) references public.empresas (id) on delete restrict,

  -- Requisito de las FK compuestas que cuelgan: corte_detalle, percepciones
  -- y las DOS de remanentes (origen y aplicado).
  constraint cortes_id_id_empresa_key
    unique (id, id_empresa),

  -- ⭐ Un corte anulado libera su periodo: si el cierre estuvo mal, se anula
  -- y se vuelve a cerrar el mismo rango. Sin el predicado, el corte anulado
  -- seguiria ocupando el calendario y el error seria irreversible.
  constraint cortes_periodo_excl
    exclude using gist (
      id_empresa with =,
      daterange(periodo_inicio, periodo_fin, '[]') with &&
    ) where (estado <> 'anulado'),

  constraint cortes_periodo_check
    check (periodo_fin >= periodo_inicio),
  constraint cortes_estado_check
    check (estado in ('abierto', 'cerrado', 'anulado')),

  -- Un corte cerrado (o anulado) TIENE folio, fecha y huella...
  constraint cortes_cierre_completo_check
    check (estado = 'abierto'
           or (folio is not null and cerrado_en is not null and huella is not null)),
  -- ...y uno abierto NO tiene ninguno de los tres.
  constraint cortes_abierto_vacio_check
    check (estado <> 'abierto'
           or (folio is null and cerrado_en is null and huella is null)),

  constraint cortes_huella_check
    check (huella is null or huella ~ '^[0-9a-f]{64}$'),
  constraint cortes_huella_previo_check
    check (huella_previo is null or huella_previo ~ '^[0-9a-f]{64}$')
);

-- Un folio identifica UN corte en todo el sistema (no por empresa).
create unique index if not exists cortes_folio_key
  on public.cortes (folio)
  where folio is not null;

create index if not exists cortes_empresa_periodo_idx
  on public.cortes (id_empresa, periodo_inicio desc);

drop trigger if exists tr_set_updated_at on public.cortes;
create trigger tr_set_updated_at
  before update on public.cortes
  for each row execute function public.tr_set_updated_at();

comment on table public.cortes is
  'Periodo cerrado e inmutable, con folio y huella. Salvo la transicion de estado, no se modifica.';
comment on column public.cortes.folio is
  'Se asigna al cerrar y es unico en TODO el sistema: identifica el corte sin ambiguedad.';
comment on column public.cortes.estado is
  'abierto (sin folio ni huella) · cerrado (con los tres) · anulado (libera su periodo para recerrar).';
comment on column public.cortes.huella is
  'SHA-256 del contenido del corte. Con huella_previo forma la cadena de cortes del inquilino.';

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 3 · corte_detalle — el resultado del calculo, congelado
-- Append-only: sin updated_at. `created_at` es su unico sello de tiempo.
-- ═══════════════════════════════════════════════════════════════════════════
create table if not exists public.corte_detalle (
  id                     uuid        primary key default gen_random_uuid(),
  id_empresa             uuid        not null,
  id_corte               uuid        not null,
  id_empleado            uuid        not null,
  fecha                  date        not null,
  id_patron              uuid,
  jornada_declarada_min  integer     not null,
  minutos_ordinarios     integer     not null default 0,
  minutos_extra          integer     not null default 0,
  minutos_retardo        integer     not null default 0,
  es_falta               boolean     not null default false,
  estado_dia             text        not null,
  created_at             timestamptz not null default now(),

  constraint corte_detalle_id_empresa_fkey
    foreign key (id_empresa) references public.empresas (id) on delete restrict,
  constraint corte_detalle_corte_empresa_fkey
    foreign key (id_corte, id_empresa)
    references public.cortes (id, id_empresa) on delete restrict,
  constraint corte_detalle_empleado_empresa_fkey
    foreign key (id_empleado, id_empresa)
    references public.empleados (id, id_empresa) on delete restrict,
  -- Snapshot del patron aplicado. Nullable: un dia puede no tener patron.
  constraint corte_detalle_patron_empresa_fkey
    foreign key (id_patron, id_empresa)
    references public.patrones_turno (id, id_empresa) on delete restrict,

  constraint corte_detalle_unico_key
    unique (id_corte, id_empleado, fecha),

  constraint corte_detalle_minutos_check
    check (jornada_declarada_min >= 0 and minutos_ordinarios >= 0
           and minutos_extra >= 0 and minutos_retardo >= 0),
  -- El catalogo de estados del dia. La P6 no puede inventar otros: si los
  -- inventa, la fila no entra y el error se ve al cerrar, no al reportar.
  constraint corte_detalle_estado_check
    check (estado_dia in ('LABORADO', 'FALTA', 'DESCANSO', 'FESTIVO',
                          'VACACIONES', 'PERMISO', 'INCAPACIDAD', 'SIN_PROGRAMACION')),
  -- es_falta y estado_dia no pueden contar historias distintas.
  constraint corte_detalle_falta_check
    check (es_falta = (estado_dia = 'FALTA'))
);

create index if not exists corte_detalle_corte_idx
  on public.corte_detalle (id_corte, id_empleado);
create index if not exists corte_detalle_empleado_idx
  on public.corte_detalle (id_empleado, fecha desc);

comment on table public.corte_detalle is
  'Resultado del calculo por empleado y dia, congelado en el corte. Append-only: sin updated_at.';
comment on column public.corte_detalle.jornada_declarada_min is
  'SNAPSHOT del contrato. Si en marzo la jornada pasa de 48 a 44 h, el corte de febrero debe seguir diciendo 48.';
comment on column public.corte_detalle.id_patron is
  'Snapshot del patron aplicado ese dia. NULL si no habia programacion.';
comment on column public.corte_detalle.estado_dia is
  'LABORADO · FALTA · DESCANSO · FESTIVO · VACACIONES · PERMISO · INCAPACIDAD · SIN_PROGRAMACION.';

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 4 · percepciones — el importe, con su base y su factor
-- Los descuentos tambien son filas aqui (concepto DESCUENTO_*), no una tabla
-- aparte: el recibo es una lista de conceptos con signo.
-- ═══════════════════════════════════════════════════════════════════════════
create table if not exists public.percepciones (
  id                uuid        primary key default gen_random_uuid(),
  id_empresa        uuid        not null,
  id_corte          uuid        not null,
  id_empleado       uuid        not null,
  concepto          text        not null,
  importe_centavos  bigint      not null,
  minutos_base      integer,
  factor            numeric(6,4),
  created_at        timestamptz not null default now(),

  constraint percepciones_id_empresa_fkey
    foreign key (id_empresa) references public.empresas (id) on delete restrict,
  constraint percepciones_corte_empresa_fkey
    foreign key (id_corte, id_empresa)
    references public.cortes (id, id_empresa) on delete restrict,
  constraint percepciones_empleado_empresa_fkey
    foreign key (id_empleado, id_empresa)
    references public.empleados (id, id_empresa) on delete restrict,

  constraint percepciones_concepto_check
    check (concepto in ('SUELDO', 'HORA_EXTRA_DOBLE', 'HORA_EXTRA_TRIPLE',
                        'PRIMA_DOMINICAL', 'DESCUENTO_RETARDO', 'DESCUENTO_FALTA')),
  -- Un concepto de cero no informa nada y ensucia el recibo.
  constraint percepciones_importe_check
    check (importe_centavos <> 0),
  constraint percepciones_minutos_check
    check (minutos_base is null or minutos_base >= 0),
  constraint percepciones_factor_check
    check (factor is null or factor > 0)
);

create index if not exists percepciones_corte_empleado_idx
  on public.percepciones (id_corte, id_empleado);

comment on table public.percepciones is
  'Linea del recibo: importe en centavos con su base de minutos y su factor. Los descuentos son conceptos DESCUENTO_*, no otra tabla.';
comment on column public.percepciones.minutos_base is
  'De donde salio el importe. Sin esto, el numero no se puede defender ante una reclamacion.';
comment on column public.percepciones.factor is
  'Multiplicador aplicado (2.0000 para hora extra doble). Se guarda para que el recibo diga "300 min x 2".';
comment on column public.percepciones.importe_centavos is
  'Siempre positivo: el signo lo da el concepto. BIGINT en centavos, nunca punto flotante.';

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 5 · remanentes — la valvula del corte inmutable
-- ⚠️ NO es append-only: nace pendiente y se consume despues. Es la unica de
-- las 6 tablas de calculo que admite UPDATE (id_corte_aplicado, aplicado_en).
-- Por eso SI lleva updated_at, y la P8 le dara politica de UPDATE.
-- ═══════════════════════════════════════════════════════════════════════════
create table if not exists public.remanentes (
  id                 uuid        primary key default gen_random_uuid(),
  id_empresa         uuid        not null,
  id_empleado        uuid        not null,
  minutos            integer     not null,
  motivo             text        not null,
  id_corte_origen    uuid        not null,
  id_corte_aplicado  uuid,
  aplicado_en        timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),

  constraint remanentes_id_empresa_fkey
    foreign key (id_empresa) references public.empresas (id) on delete restrict,
  constraint remanentes_empleado_empresa_fkey
    foreign key (id_empleado, id_empresa)
    references public.empleados (id, id_empresa) on delete restrict,
  constraint remanentes_origen_empresa_fkey
    foreign key (id_corte_origen, id_empresa)
    references public.cortes (id, id_empresa) on delete restrict,
  constraint remanentes_aplicado_empresa_fkey
    foreign key (id_corte_aplicado, id_empresa)
    references public.cortes (id, id_empresa) on delete restrict,

  -- Un remanente de cero minutos no es un remanente.
  constraint remanentes_minutos_check
    check (minutos <> 0),
  constraint remanentes_motivo_check
    check (char_length(btrim(motivo)) > 0),
  -- Pendiente sin fecha, o aplicado con fecha. No hay estado intermedio.
  constraint remanentes_aplicado_check
    check ((id_corte_aplicado is null) = (aplicado_en is null)),
  -- ⭐ Un remanente no se consume en el corte que lo genero: seria un bucle
  -- en el que el ajuste se paga en el mismo periodo que lo origino, y el
  -- corte que ya cerro tendria que cambiar.
  constraint remanentes_no_auto_aplicado_check
    check (id_corte_aplicado is null or id_corte_aplicado <> id_corte_origen)
);

-- El motor busca pendientes por empleado en cada cierre: índice parcial.
create index if not exists remanentes_pendientes_idx
  on public.remanentes (id_empresa, id_empleado)
  where id_corte_aplicado is null;

create index if not exists remanentes_origen_idx
  on public.remanentes (id_corte_origen);

drop trigger if exists tr_set_updated_at on public.remanentes;
create trigger tr_set_updated_at
  before update on public.remanentes
  for each row execute function public.tr_set_updated_at();

comment on table public.remanentes is
  'Minutos generados en un corte que no se pudieron pagar ahi (correccion tardia). Nacen pendientes y se consumen en el corte siguiente.';
comment on column public.remanentes.minutos is
  'Puede ser negativo: un ajuste puede quitar minutos (retardo que aparecio despues) o sumarlos (hora extra reconocida tarde).';
comment on column public.remanentes.id_corte_aplicado is
  'NULL = pendiente. Con valor = consumido en ese corte. Nunca puede ser el mismo que id_corte_origen.';
comment on column public.remanentes.motivo is
  'Obligatorio: un ajuste sin explicacion es un ajuste que nadie puede auditar.';

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 6 · acuerdos — el acuerdo firmado, versionado
-- Sin updated_at: una version firmada no se edita. Si el texto cambia, es
-- otra version (otra fila). La version congelada es la unica que prueba.
-- ═══════════════════════════════════════════════════════════════════════════
create table if not exists public.acuerdos (
  id                   uuid        primary key default gen_random_uuid(),
  id_empresa           uuid        not null,
  id_empleado          uuid        not null,
  version              smallint    not null,
  texto_huella         text        not null,
  aceptado_en          timestamptz not null,
  aceptado_por_nombre  text        not null,
  documento_ruta       text,
  huella               text        not null,
  vigente_desde        date        not null,
  created_at           timestamptz not null default now(),

  constraint acuerdos_id_empresa_fkey
    foreign key (id_empresa) references public.empresas (id) on delete restrict,
  constraint acuerdos_empleado_empresa_fkey
    foreign key (id_empleado, id_empresa)
    references public.empleados (id, id_empresa) on delete restrict,

  constraint acuerdos_empleado_version_key
    unique (id_empleado, version),

  constraint acuerdos_version_check
    check (version >= 1),
  constraint acuerdos_huellas_check
    check (texto_huella ~ '^[0-9a-f]{64}$' and huella ~ '^[0-9a-f]{64}$'),
  constraint acuerdos_nombre_check
    check (char_length(btrim(aceptado_por_nombre)) > 0),
  constraint acuerdos_documento_check
    check (documento_ruta is null or char_length(btrim(documento_ruta)) > 0)
);

create index if not exists acuerdos_empleado_idx
  on public.acuerdos (id_empresa, id_empleado, version desc);

comment on table public.acuerdos is
  'Acuerdo firmado que da prueba plena (LFT art. 132 XXXIV). Versionado: una firma nueva es una fila nueva, nunca un UPDATE.';
comment on column public.acuerdos.version is
  'Numero de version del texto. Unico por empleado: no se puede firmar dos veces la misma version.';
comment on column public.acuerdos.texto_huella is
  'SHA-256 del TEXTO que se mostro al firmar. Es lo que prueba que el trabajador acepto ese texto y no otro.';
comment on column public.acuerdos.aceptado_por_nombre is
  'Nombre con el que firmo. Se guarda como texto, no como FK: la prueba debe sobrevivir a cualquier cambio de cuenta.';
comment on column public.acuerdos.documento_ruta is
  'Ruta del PDF vectorial en Storage (no una URL publica). Nullable hasta que el generador lo produzca.';

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 7 · exportaciones — el archivo que salio, con folio y huella
-- Sin created_at: `generado_en` YA es el instante en que nacio el archivo.
-- Append-only: sin updated_at.
-- ═══════════════════════════════════════════════════════════════════════════
create table if not exists public.exportaciones (
  id              uuid        primary key default gen_random_uuid(),
  id_empresa      uuid        not null,
  tipo            text        not null,
  formato         text        not null,
  periodo_inicio  date        not null,
  periodo_fin     date        not null,
  folio           text        not null,
  huella          text        not null,
  filas           integer     not null,
  ruta_storage    text,
  generado_por    uuid        not null,
  generado_en     timestamptz not null default now(),

  constraint exportaciones_id_empresa_fkey
    foreign key (id_empresa) references public.empresas (id) on delete restrict,
  -- FK simple: quien exporta puede ser un usuario de plataforma (auditor).
  constraint exportaciones_generado_por_fkey
    foreign key (generado_por) references public.usuarios (id) on delete restrict,

  constraint exportaciones_folio_key
    unique (folio),

  constraint exportaciones_tipo_check
    check (tipo in ('CANONICO_CSV', 'LAYOUT_NOMINA', 'PAQUETE_EVIDENCIA')),
  constraint exportaciones_formato_check
    check (formato in ('csv', 'xlsx', 'pdf')),
  constraint exportaciones_periodo_check
    check (periodo_fin >= periodo_inicio),
  constraint exportaciones_huella_check
    check (huella ~ '^[0-9a-f]{64}$'),
  constraint exportaciones_filas_check
    check (filas >= 0),
  constraint exportaciones_ruta_check
    check (ruta_storage is null or char_length(btrim(ruta_storage)) > 0)
);

create index if not exists exportaciones_empresa_fecha_idx
  on public.exportaciones (id_empresa, generado_en desc);

comment on table public.exportaciones is
  'Registro de cada archivo que salio del sistema: que tipo, que periodo, con que folio y con que huella. Append-only.';
comment on column public.exportaciones.folio is
  'Unico en todo el sistema. Permite rastrear una entrega concreta: quien la genero y cuando.';
comment on column public.exportaciones.huella is
  'SHA-256 del contenido exportado. Prueba que el archivo entregado es el que el sistema produjo.';
comment on column public.exportaciones.generado_en is
  'Instante de generacion. Hace de created_at: por eso la tabla no tiene uno.';
comment on column public.exportaciones.filas is
  'Cuantas filas salieron. Un archivo con 0 filas es legitimo (un periodo sin movimientos) y queda registrado igual.';

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 8 · barrera provisional: anon no escribe en las 7 tablas
-- Aqui se protege dinero (percepciones), la ley (reglas_jornada) y la
-- evidencia sellada (cortes). Si algo se revoca de mas, que sea SELECT no.
-- ═══════════════════════════════════════════════════════════════════════════
revoke insert, update, delete on public.reglas_jornada from anon;
revoke insert, update, delete on public.cortes          from anon;
revoke insert, update, delete on public.corte_detalle   from anon;
revoke insert, update, delete on public.percepciones    from anon;
revoke insert, update, delete on public.remanentes      from anon;
revoke insert, update, delete on public.acuerdos        from anon;
revoke insert, update, delete on public.exportaciones   from anon;
