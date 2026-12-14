-- ═══════════════════════════════════════════════════════════════════════════
-- ChekTime — Fundación de base de datos · Guía 0.4, Partes 1 y 2
-- ---------------------------------------------------------------------------
-- P1 · extensiones y tablas de plataforma (4 tablas)
-- P2 · seguridad RBAC (9 tablas)
--
-- 15 bloques consolidados EN ORDEN desde GUIAS/04/. Cada bloque es idempotente:
-- este archivo se puede ejecutar dos veces sin error (D2 del Parte 0).
--
-- NO incluye: los bancos de conducta (terminan en ROLLBACK) ni los fingerprints.
-- Esos se ejecutan aparte, después, desde la guía.
--
-- Verificado el 10 de diciembre de 2026 sobre PostgreSQL 15.20 en instalación
-- limpia y en segunda pasada: 13 tablas, 125 columnas, 0 errores.
-- ═══════════════════════════════════════════════════════════════════════════

-- ─────────────────────────────────────────────────────────────────────────
-- p1_01
-- ─────────────────────────────────────────────────────────────────────────
-- ═══════════════════════════════════════════════════════════════════════════
-- GUÍA 0.4 · PARTE 1 · BLOQUE 1 — EXTENSIÓN btree_gist
-- Idempotente. No crea objetos de dominio: solo habilita el acceso gist.
-- ═══════════════════════════════════════════════════════════════════════════

-- Supabase la crea al aprovisionar; se declara por si el proyecto viene sin ella.
create schema if not exists extensions;

-- Única extensión del proyecto (D8). Sin ella no se puede declarar ningún
-- EXCLUDE que combine `=` sobre uuid con `&&` sobre un rango: gist por sí solo
-- no trae el operador de igualdad para uuid.
create extension if not exists btree_gist with schema extensions;

-- Sonda de comportamiento: que exista no es que funcione. Se declara aquí el
-- mismo tipo de EXCLUDE que la Parte 3 usará en contratos, salarios y segmentos.
-- Si esta sentencia falla, la Parte 3 fallaría a media migración: el diagnóstico
-- tiene que aparecer ahora, no dentro de tres tablas.
create temp table _sonda_btree_gist (
  id_empleado uuid,
  vigencia    daterange,
  constraint _sonda_btree_gist_excl exclude using gist (id_empleado with =, vigencia with &&)
);

drop table _sonda_btree_gist;

-- ─────────────────────────────────────────────────────────────────────────
-- p1_02
-- ─────────────────────────────────────────────────────────────────────────
-- ═══════════════════════════════════════════════════════════════════════════
-- GUÍA 0.4 · PARTE 1 · BLOQUE 2 — FUNCIÓN tr_set_updated_at()
-- Una sola función para las 25 tablas mutables. Idempotente (CREATE OR REPLACE).
-- ═══════════════════════════════════════════════════════════════════════════

create or replace function public.tr_set_updated_at()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  -- Se ignora cualquier valor que venga en el UPDATE: updated_at es un hecho
  -- del servidor (D5 del CONTEXTO), igual que ocurrido_en en los marcajes.
  new.updated_at := now();
  return new;
end;
$$;

comment on function public.tr_set_updated_at() is
  'Mantiene updated_at con la hora del servidor. Se engancha en toda tabla con updated_at (25 de las 31).';

-- Una función de trigger NUNCA se llama por HTTP. Sin esto, Supabase la expone
-- como RPC (/rest/v1/rpc/tr_set_updated_at) y sus advisors la marcan dos veces
-- (0028 y 0029). Revocado en producción el 12 dic 2026: anon false,
-- authenticated false, service_role true. El trigger sigue disparando igual,
-- porque no se ejecuta por permiso de EXECUTE sino como trigger de la tabla.
revoke execute on function public.tr_set_updated_at() from public;
revoke execute on function public.tr_set_updated_at() from anon;
revoke execute on function public.tr_set_updated_at() from authenticated;

-- ─────────────────────────────────────────────────────────────────────────
-- p1_03
-- ─────────────────────────────────────────────────────────────────────────
-- ═══════════════════════════════════════════════════════════════════════════
-- GUÍA 0.4 · PARTE 1 · BLOQUE 3 — TABLA empresas
-- Raíz del multi-tenant. Soft-delete propio (femenino, según MODELO_DATOS §3).
-- ═══════════════════════════════════════════════════════════════════════════

create table if not exists public.empresas (
  id                    uuid        primary key default gen_random_uuid(),
  razon_social          text        not null,
  nombre_comercial      text,
  rfc                   text        not null,
  zona_horaria_default  text        not null default 'America/Mexico_City',
  es_archivada          boolean     not null default false,
  archivada_en          timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),

  constraint empresas_rfc_key
    unique (rfc),
  constraint empresas_rfc_normalizado_check
    check (rfc = upper(btrim(rfc))),
  constraint empresas_rfc_longitud_check
    check (char_length(rfc) in (12, 13)),
  constraint empresas_razon_social_check
    check (char_length(btrim(razon_social)) > 0),
  constraint empresas_zona_horaria_check
    check (char_length(btrim(zona_horaria_default)) > 0),
  constraint empresas_archivada_check
    check (es_archivada = (archivada_en is not null))
);

-- Índice parcial del modelo: solo las empresas vigentes. La lista que ve el
-- Superadmin es siempre «las activas», y las archivadas son la minoría.
create index if not exists empresas_es_archivada_idx
  on public.empresas (es_archivada)
  where not es_archivada;

drop trigger if exists tr_set_updated_at on public.empresas;
create trigger tr_set_updated_at
  before update on public.empresas
  for each row execute function public.tr_set_updated_at();

comment on table public.empresas is
  'El cliente. Raíz del multi-tenant: cada fila es una empresa que paga. No se borra: se archiva.';
comment on column public.empresas.rfc is
  'RFC del cliente. Único globalmente y normalizado (mayúsculas, sin espacios): es la identidad fiscal del inquilino.';
comment on column public.empresas.nombre_comercial is
  'Marca visible. NULL = usar razon_social en la interfaz.';
comment on column public.empresas.zona_horaria_default is
  'Zona IANA que heredan los centros de trabajo nuevos (CONTEXTO §4: la zona es por centro, no global).';
comment on column public.empresas.es_archivada is
  'Soft-delete de la raíz. Nombre femenino por «la empresa»; las otras 8 tablas con soft-delete usan es_archivado.';

-- Barrera provisional hasta la Parte 8 (ver «¿Por qué se revocan…?»).
revoke insert, update, delete on public.empresas from anon;

-- ─────────────────────────────────────────────────────────────────────────
-- p1_04
-- ─────────────────────────────────────────────────────────────────────────
-- ═══════════════════════════════════════════════════════════════════════════
-- GUÍA 0.4 · PARTE 1 · BLOQUE 4 — TABLA centros_trabajo
-- Define la zona horaria del centro (CONTEXTO §4) y el alcance «centro».
-- ═══════════════════════════════════════════════════════════════════════════

create table if not exists public.centros_trabajo (
  id            uuid        primary key default gen_random_uuid(),
  id_empresa    uuid        not null,
  clave         text        not null,
  nombre        text        not null,
  zona_horaria  text        not null default 'America/Mexico_City',
  direccion     text,
  es_activo     boolean     not null default true,
  es_archivado  boolean     not null default false,
  archivado_en  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),

  constraint centros_trabajo_id_empresa_fkey
    foreign key (id_empresa) references public.empresas (id) on delete cascade,
  constraint centros_trabajo_id_empresa_clave_key
    unique (id_empresa, clave),
  -- Requisito físico de la FK compuesta de `areas` (Bloque 5). Ver «¿Por qué?».
  constraint centros_trabajo_id_id_empresa_key
    unique (id, id_empresa),
  constraint centros_trabajo_clave_normalizada_check
    check (clave = btrim(clave) and char_length(clave) > 0),
  constraint centros_trabajo_nombre_check
    check (char_length(btrim(nombre)) > 0),
  constraint centros_trabajo_zona_horaria_check
    check (char_length(btrim(zona_horaria)) > 0),
  constraint centros_trabajo_archivado_check
    check (es_archivado = (archivado_en is not null))
);

drop trigger if exists tr_set_updated_at on public.centros_trabajo;
create trigger tr_set_updated_at
  before update on public.centros_trabajo
  for each row execute function public.tr_set_updated_at();

comment on table public.centros_trabajo is
  'La planta, sucursal u oficina. Unidad que define zona horaria y el alcance «centro» del eje 3.';
comment on column public.centros_trabajo.zona_horaria is
  'Zona IANA del centro. Un cliente en la frontera puede tener centros en zonas distintas (CONTEXTO §4).';
comment on column public.centros_trabajo.clave is
  'Clave corta para el usuario. Única por empresa y normalizada: participa en un UNIQUE.';
comment on column public.centros_trabajo.es_activo is
  'Apaga el centro sin archivarlo. Distinto de es_archivado: inactivo se puede reactivar en un clic.';

revoke insert, update, delete on public.centros_trabajo from anon;

-- ─────────────────────────────────────────────────────────────────────────
-- p1_05
-- ─────────────────────────────────────────────────────────────────────────
-- ═══════════════════════════════════════════════════════════════════════════
-- GUÍA 0.4 · PARTE 1 · BLOQUE 5 — TABLA areas
-- El área cuelga del CENTRO (MODELO_DATOS §3), no de la empresa. La FK
-- compuesta es lo que obliga a que el área y su centro sean del mismo inquilino.
-- ═══════════════════════════════════════════════════════════════════════════

create table if not exists public.areas (
  id            uuid        primary key default gen_random_uuid(),
  id_empresa    uuid        not null,
  id_centro     uuid        not null,
  nombre        text        not null,
  es_archivado  boolean     not null default false,
  archivado_en  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),

  -- Una sola FK hace los dos trabajos: el centro existe Y es de la misma
  -- empresa. Con dos FK simples, un área podría colgar de un centro ajeno.
  constraint areas_centro_fkey
    foreign key (id_centro, id_empresa)
    references public.centros_trabajo (id, id_empresa) on delete cascade,
  -- Requisito de las FK compuestas de `usuarios` (Parte 2) e `invitaciones` (Parte 2):
  -- sin este único, PostgreSQL no acepta (id_area, id_empresa) -> areas (id, id_empresa).
  constraint areas_id_id_empresa_key
    unique (id, id_empresa),
  constraint areas_id_centro_nombre_key
    unique (id_centro, nombre),
  constraint areas_nombre_normalizado_check
    check (nombre = btrim(nombre) and char_length(nombre) > 0),
  constraint areas_archivado_check
    check (es_archivado = (archivado_en is not null))
);

drop trigger if exists tr_set_updated_at on public.areas;
create trigger tr_set_updated_at
  before update on public.areas
  for each row execute function public.tr_set_updated_at();

comment on table public.areas is
  'Departamento dentro de un centro. Es el alcance del rol Supervisor (eje 3 = area).';
comment on column public.areas.id_centro is
  'Centro al que pertenece. «Almacén de la planta norte» y «de la sur» son áreas distintas con el mismo nombre.';
comment on column public.areas.nombre is
  'Único por centro y normalizado. El nombre de un área archivada queda reservado (decisión consciente).';

revoke insert, update, delete on public.areas from anon;

-- ─────────────────────────────────────────────────────────────────────────
-- p1_06
-- ─────────────────────────────────────────────────────────────────────────
-- ═══════════════════════════════════════════════════════════════════════════
-- GUÍA 0.4 · PARTE 1 · BLOQUE 6 — TABLA parametros_empresa
-- Configuración 1:1 por inquilino. La crea el trigger de siembra (Parte 7),
-- nunca un humano.
-- ═══════════════════════════════════════════════════════════════════════════

create table if not exists public.parametros_empresa (
  id                                uuid        primary key default gen_random_uuid(),
  id_empresa                        uuid        not null,
  periodo_nomina                    text        not null default 'semanal',
  dia_inicio_semana                 smallint    not null default 1,
  tolerancia_entrada_min            integer     not null default 10,
  tolerancia_salida_min             integer     not null default 5,
  minutos_comida                    integer,
  conservacion_anios                smallint    not null default 5,
  requiere_doble_firma_horas_extra  boolean     not null default true,
  created_at                        timestamptz not null default now(),
  updated_at                        timestamptz not null default now(),

  constraint parametros_empresa_id_empresa_fkey
    foreign key (id_empresa) references public.empresas (id) on delete cascade,
  constraint parametros_empresa_id_empresa_key
    unique (id_empresa),
  constraint parametros_empresa_periodo_nomina_check
    check (periodo_nomina in ('semanal', 'catorcenal', 'quincenal', 'mensual')),
  constraint parametros_empresa_dia_inicio_semana_check
    check (dia_inicio_semana between 0 and 6),
  constraint parametros_empresa_tolerancia_entrada_min_check
    check (tolerancia_entrada_min >= 0),
  constraint parametros_empresa_tolerancia_salida_min_check
    check (tolerancia_salida_min >= 0),
  constraint parametros_empresa_minutos_comida_check
    check (minutos_comida is null or minutos_comida >= 0),
  constraint parametros_empresa_conservacion_anios_check
    check (conservacion_anios >= 1)
);

drop trigger if exists tr_set_updated_at on public.parametros_empresa;
create trigger tr_set_updated_at
  before update on public.parametros_empresa
  for each row execute function public.tr_set_updated_at();

comment on table public.parametros_empresa is
  'Configuración del inquilino: periodicidad de nómina, tolerancias, conservación y doble firma. Creada por trigger (Parte 7).';
comment on column public.parametros_empresa.dia_inicio_semana is
  '0 = domingo … 6 = sábado. Define dónde corta la semana del cálculo.';
comment on column public.parametros_empresa.tolerancia_entrada_min is
  'Minutos de gracia a la entrada. Decide si un retardo existe: es una regla de negocio, no un adorno.';
comment on column public.parametros_empresa.minutos_comida is
  'NULL = tomar los minutos del patrón de turno. 0 = esta empresa no da comida. Son hechos distintos.';
comment on column public.parametros_empresa.conservacion_anios is
  'Años de conservación de evidencia. CONTEXTO §4: mínimo 1 (prescripción); 5 es la recomendación.';
comment on column public.parametros_empresa.requiere_doble_firma_horas_extra is
  'Refuerza la regla dura 3 del CONTEXTO §2: doble firma cuando la corrección aumenta horas extra.';

revoke insert, update, delete on public.parametros_empresa from anon;

-- ─────────────────────────────────────────────────────────────────────────
-- p2_01
-- ─────────────────────────────────────────────────────────────────────────
-- ═══════════════════════════════════════════════════════════════════════════
-- GUÍA 0.4 · PARTE 2 · BLOQUE 1 — TABLA roles
-- id_empresa NULL = rol de plataforma (Superadmin). Requiere los dos únicos
-- parciales: sin ellos, NULL no colisiona y la clave se puede repetir.
-- ═══════════════════════════════════════════════════════════════════════════

create table if not exists public.roles (
  id                uuid        primary key default gen_random_uuid(),
  id_empresa        uuid,
  clave             text        not null,
  nombre            text        not null,
  nivel_jerarquico  smallint    not null default 50,
  alcance_datos     text        not null default 'todos',
  es_sistema        boolean     not null default false,
  es_editable       boolean     not null default true,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),

  constraint roles_id_empresa_fkey
    foreign key (id_empresa) references public.empresas (id) on delete cascade,
  -- Requisito de las 4 FK compuestas que cuelgan de roles. Ver «¿Por qué?».
  constraint roles_id_id_empresa_key
    unique (id, id_empresa),
  constraint roles_clave_normalizada_check
    check (clave = lower(btrim(clave)) and char_length(clave) > 0),
  constraint roles_nombre_check
    check (char_length(btrim(nombre)) > 0),
  constraint roles_alcance_datos_check
    check (alcance_datos in ('todos', 'centro', 'area', 'propios'))
);

-- Único por inquilino. Parcial porque en PostgreSQL dos NULL no colisionan.
create unique index if not exists roles_id_empresa_clave_key
  on public.roles (id_empresa, clave)
  where id_empresa is not null;

-- Único de la plataforma: un solo rol «superadmin» en todo el sistema.
create unique index if not exists roles_clave_plataforma_key
  on public.roles (clave)
  where id_empresa is null;

drop trigger if exists tr_set_updated_at on public.roles;
create trigger tr_set_updated_at
  before update on public.roles
  for each row execute function public.tr_set_updated_at();

comment on table public.roles is
  'Rol del RBAC. id_empresa NULL = rol de plataforma (Superadmin), que no pertenece a ningún inquilino.';
comment on column public.roles.clave is
  'Clave estable que el código busca literal: superadmin, administrador, rh, supervisor, trabajador, auditor.';
comment on column public.roles.nivel_jerarquico is
  'Menor = más alto. 50 por defecto para que un rol nuevo no adelante al administrador.';
comment on column public.roles.alcance_datos is
  'Eje 3 por defecto del rol. usuarios.alcance_datos puede sobreescribirlo (NULL = hereda este).';
comment on column public.roles.es_sistema is
  'No se puede borrar. Los 5 roles que siembra el trigger de empresa y el Superadmin lo llevan en true.';
comment on column public.roles.es_editable is
  'false en superadmin: la interfaz no puede cambiarle el alcance ni los permisos.';

revoke insert, update, delete on public.roles from anon;

-- ─────────────────────────────────────────────────────────────────────────
-- p2_02
-- ─────────────────────────────────────────────────────────────────────────
-- ═══════════════════════════════════════════════════════════════════════════
-- GUÍA 0.4 · PARTE 2 · BLOQUE 2 — TABLA usuarios
-- PK compartida con auth.users (sin default). id_empresa NULL = perfil de
-- plataforma (Superadmin). La FK a empleados llega en la Parte 3.
-- ═══════════════════════════════════════════════════════════════════════════

create table if not exists public.usuarios (
  id               uuid        primary key,
  id_empresa       uuid,
  id_empleado      uuid,
  id_rol           uuid        not null,
  nombre_completo  text        not null,
  email            text        not null,
  alcance_datos    text,
  id_centro        uuid,
  id_area          uuid,
  es_activo        boolean     not null default true,
  mfa_habilitado   boolean     not null default false,
  ultimo_acceso    timestamptz,
  es_archivado     boolean     not null default false,
  archivado_en     timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),

  -- El perfil no sobrevive a su identidad de autenticación.
  constraint usuarios_id_fkey
    foreign key (id) references auth.users (id) on delete cascade,
  constraint usuarios_id_empresa_fkey
    foreign key (id_empresa) references public.empresas (id) on delete cascade,
  -- La simple asegura que el rol existe SIEMPRE (cubre el caso id_empresa NULL).
  constraint usuarios_id_rol_fkey
    foreign key (id_rol) references public.roles (id) on delete restrict,
  -- La compuesta asegura que el rol es del MISMO inquilino cuando lo hay.
  constraint usuarios_rol_empresa_fkey
    foreign key (id_rol, id_empresa)
    references public.roles (id, id_empresa) on delete restrict,
  constraint usuarios_centro_empresa_fkey
    foreign key (id_centro, id_empresa)
    references public.centros_trabajo (id, id_empresa) on delete cascade,
  constraint usuarios_area_empresa_fkey
    foreign key (id_area, id_empresa)
    references public.areas (id, id_empresa) on delete cascade,
  constraint usuarios_email_key
    unique (email),
  constraint usuarios_email_normalizado_check
    check (email = lower(btrim(email)) and char_length(email) > 0),
  constraint usuarios_nombre_completo_check
    check (char_length(btrim(nombre_completo)) > 0),
  constraint usuarios_alcance_datos_check
    check (alcance_datos is null or alcance_datos in ('todos', 'centro', 'area', 'propios')),
  constraint usuarios_alcance_centro_check
    check (alcance_datos is distinct from 'centro' or id_centro is not null),
  constraint usuarios_alcance_area_check
    check (alcance_datos is distinct from 'area' or id_area is not null),
  -- Sin inquilino no hay centro, área ni empleado: la FK compuesta no verifica
  -- nada cuando id_empresa es NULL (MATCH SIMPLE), así que se cierra aquí.
  constraint usuarios_tenant_check
    check ((id_empleado is null or id_empresa is not null)
       and (id_centro   is null or id_empresa is not null)
       and (id_area     is null or id_empresa is not null)),
  constraint usuarios_archivado_check
    check (es_archivado = (archivado_en is not null))
);

create index if not exists usuarios_id_empresa_idx on public.usuarios (id_empresa);
create index if not exists usuarios_id_rol_idx     on public.usuarios (id_rol);
create index if not exists usuarios_id_empleado_idx on public.usuarios (id_empleado);

drop trigger if exists tr_set_updated_at on public.usuarios;
create trigger tr_set_updated_at
  before update on public.usuarios
  for each row execute function public.tr_set_updated_at();

comment on table public.usuarios is
  'Perfil de quien inicia sesión. NO es la tabla de autenticación: su PK es la de auth.users. id_empresa NULL = perfil de plataforma.';
comment on column public.usuarios.id is
  'PK compartida con auth.users.id. Sin DEFAULT a propósito: un valor propio crearía dos identidades para la misma persona.';
comment on column public.usuarios.id_empleado is
  'Empleado vinculado. NULL en el piloto: el trabajador marca desde el kiosco y no tiene usuario. FK en la Parte 3.';
comment on column public.usuarios.alcance_datos is
  'Eje 3. NULL = hereda el del rol. Si vale centro o area, la columna correspondiente es obligatoria (CHECK).';
comment on column public.usuarios.es_activo is
  'Desactivar ≠ archivar. Desactivado no puede entrar pero sigue en el padrón.';
comment on column public.usuarios.es_archivado is
  'Soft-delete. Un usuario nunca se borra: se archiva (el histórico de auditoría lo referencia).';
comment on column public.usuarios.mfa_habilitado is
  'Espejo del estado en Supabase Auth. Un flag, no una tabla: la gestiona el proveedor.';

revoke insert, update, delete on public.usuarios from anon;

-- ─────────────────────────────────────────────────────────────────────────
-- p2_03
-- ─────────────────────────────────────────────────────────────────────────
-- ═══════════════════════════════════════════════════════════════════════════
-- GUÍA 0.4 · PARTE 2 · BLOQUE 3 — TABLA modulos
-- Catálogo GLOBAL (sin id_empresa). Lo siembra la Parte 9.
-- ═══════════════════════════════════════════════════════════════════════════

create table if not exists public.modulos (
  id          uuid        primary key default gen_random_uuid(),
  clave       text        not null,
  nombre      text        not null,
  icono       text,
  orden       smallint    not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  constraint modulos_clave_key
    unique (clave),
  constraint modulos_clave_normalizada_check
    check (clave = lower(btrim(clave)) and char_length(clave) > 0),
  constraint modulos_nombre_check
    check (char_length(btrim(nombre)) > 0)
);

drop trigger if exists tr_set_updated_at on public.modulos;
create trigger tr_set_updated_at
  before update on public.modulos
  for each row execute function public.tr_set_updated_at();

comment on table public.modulos is
  'Catálogo global de módulos del menú (9). Sin id_empresa: es el vocabulario del producto, no del cliente.';
comment on column public.modulos.icono is
  'Nombre de icono que la aplicación traduce a un componente. Un valor inexistente deja el ítem sin icono, sin error.';

revoke insert, update, delete on public.modulos from anon;

-- ─────────────────────────────────────────────────────────────────────────
-- p2_04
-- ─────────────────────────────────────────────────────────────────────────
-- ═══════════════════════════════════════════════════════════════════════════
-- GUÍA 0.4 · PARTE 2 · BLOQUE 4 — TABLA submodulos
-- Catálogo GLOBAL. Es la tabla que CRECE por CRUD: la P9 siembra 13.
-- ═══════════════════════════════════════════════════════════════════════════

create table if not exists public.submodulos (
  id                 uuid        primary key default gen_random_uuid(),
  id_modulo          uuid        not null,
  clave              text        not null,
  href               text        not null,
  nombre             text        not null,
  icono              text,
  orden              smallint    not null default 0,
  estado_desarrollo  text        not null default 'planificado',
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),

  constraint submodulos_id_modulo_fkey
    foreign key (id_modulo) references public.modulos (id) on delete restrict,
  constraint submodulos_href_key
    unique (href),
  constraint submodulos_id_modulo_clave_key
    unique (id_modulo, clave),
  constraint submodulos_href_check
    check (href = btrim(href) and href like '/%'),
  constraint submodulos_clave_normalizada_check
    check (clave = lower(btrim(clave)) and char_length(clave) > 0),
  constraint submodulos_nombre_check
    check (char_length(btrim(nombre)) > 0),
  constraint submodulos_estado_desarrollo_check
    check (estado_desarrollo in ('planificado', 'en_desarrollo', 'disponible'))
);

drop trigger if exists tr_set_updated_at on public.submodulos;
create trigger tr_set_updated_at
  before update on public.submodulos
  for each row execute function public.tr_set_updated_at();

comment on table public.submodulos is
  'Ruta canónica de cada página (href único). Es la tabla que crece por CRUD: 13 en la semilla de la P9.';
comment on column public.submodulos.href is
  'Ruta absoluta canónica (/dashboard/marcajes). Única: el menú y tiene_permiso_navegacion(href) la usan como llave.';
comment on column public.submodulos.estado_desarrollo is
  'planificado | en_desarrollo | disponible. Dice si el módulo EXISTE; apagarlo es otra cosa (no es un es_activo).';

revoke insert, update, delete on public.submodulos from anon;

-- ─────────────────────────────────────────────────────────────────────────
-- p2_05
-- ─────────────────────────────────────────────────────────────────────────
-- ═══════════════════════════════════════════════════════════════════════════
-- GUÍA 0.4 · PARTE 2 · BLOQUE 5 — TABLA acciones
-- Catálogo GLOBAL de 8 acciones. No crece con el producto.
-- ═══════════════════════════════════════════════════════════════════════════

create table if not exists public.acciones (
  id            uuid        primary key default gen_random_uuid(),
  clave         text        not null,
  nombre        text        not null,
  es_peligrosa  boolean     not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),

  constraint acciones_clave_key
    unique (clave),
  constraint acciones_clave_normalizada_check
    check (clave = lower(btrim(clave)) and char_length(clave) > 0),
  constraint acciones_nombre_check
    check (char_length(btrim(nombre)) > 0)
);

drop trigger if exists tr_set_updated_at on public.acciones;
create trigger tr_set_updated_at
  before update on public.acciones
  for each row execute function public.tr_set_updated_at();

comment on table public.acciones is
  'Vocabulario del eje 2: ver, crear, editar, eliminar, exportar, aprobar, cerrar, aplicar (8 filas).';
comment on column public.acciones.es_peligrosa is
  'La interfaz pide confirmación explícita antes de ejecutarla. Lo decide el catálogo, no cada pantalla.';

revoke insert, update, delete on public.acciones from anon;

-- ─────────────────────────────────────────────────────────────────────────
-- p2_06
-- ─────────────────────────────────────────────────────────────────────────
-- ═══════════════════════════════════════════════════════════════════════════
-- GUÍA 0.4 · PARTE 2 · BLOQUE 6 — TABLA permisos_navegacion (EJE 1)
-- id_empresa NULLABLE: el rol de plataforma (Superadmin) no tiene inquilino y
-- necesita filas aquí. Con NOT NULL, su menú sería imposible.
-- ═══════════════════════════════════════════════════════════════════════════

create table if not exists public.permisos_navegacion (
  id            uuid        primary key default gen_random_uuid(),
  id_empresa    uuid,
  id_rol        uuid        not null,
  id_submodulo  uuid        not null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),

  -- Existe siempre (cubre el caso id_empresa NULL del rol de plataforma).
  constraint permisos_navegacion_rol_fkey
    foreign key (id_rol) references public.roles (id) on delete cascade,
  -- Coherencia de inquilino cuando lo hay (MATCH SIMPLE: con NULL no verifica).
  constraint permisos_navegacion_rol_empresa_fkey
    foreign key (id_rol, id_empresa)
    references public.roles (id, id_empresa) on delete cascade,
  constraint permisos_navegacion_id_submodulo_fkey
    foreign key (id_submodulo) references public.submodulos (id) on delete cascade,
  constraint permisos_navegacion_rol_submodulo_key
    unique (id_rol, id_submodulo)
);

create index if not exists permisos_navegacion_id_submodulo_idx
  on public.permisos_navegacion (id_submodulo);

drop trigger if exists tr_set_updated_at on public.permisos_navegacion;
create trigger tr_set_updated_at
  before update on public.permisos_navegacion
  for each row execute function public.tr_set_updated_at();

comment on table public.permisos_navegacion is
  'EJE 1: qué páginas ve cada rol. id_empresa NULL = permiso de un rol de plataforma (Superadmin).';
comment on column public.permisos_navegacion.id_empresa is
  'Denormalizado del rol y verificado por la FK compuesta. NULL solo para roles de plataforma.';

revoke insert, update, delete on public.permisos_navegacion from anon;

-- ─────────────────────────────────────────────────────────────────────────
-- p2_07
-- ─────────────────────────────────────────────────────────────────────────
-- ═══════════════════════════════════════════════════════════════════════════
-- GUÍA 0.4 · PARTE 2 · BLOQUE 7 — TABLA permisos_acciones (EJE 2)
-- El UNIQUE de 3 columnas ES el índice crítico (prefijo id_rol, id_submodulo):
-- no se declara un índice aparte. id_empresa NULLABLE por el rol de plataforma.
-- ═══════════════════════════════════════════════════════════════════════════

create table if not exists public.permisos_acciones (
  id            uuid        primary key default gen_random_uuid(),
  id_empresa    uuid,
  id_rol        uuid        not null,
  id_submodulo  uuid        not null,
  id_accion     uuid        not null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),

  constraint permisos_acciones_rol_fkey
    foreign key (id_rol) references public.roles (id) on delete cascade,
  constraint permisos_acciones_rol_empresa_fkey
    foreign key (id_rol, id_empresa)
    references public.roles (id, id_empresa) on delete cascade,
  constraint permisos_acciones_id_submodulo_fkey
    foreign key (id_submodulo) references public.submodulos (id) on delete cascade,
  constraint permisos_acciones_id_accion_fkey
    foreign key (id_accion) references public.acciones (id) on delete cascade,
  -- Este índice compuesto ES el «más importante del sistema»: sirve al filtro
  -- (id_rol, id_submodulo) por su prefijo izquierdo. No se duplica.
  constraint permisos_acciones_rol_submodulo_accion_key
    unique (id_rol, id_submodulo, id_accion)
);

create index if not exists permisos_acciones_id_submodulo_idx
  on public.permisos_acciones (id_submodulo);

drop trigger if exists tr_set_updated_at on public.permisos_acciones;
create trigger tr_set_updated_at
  before update on public.permisos_acciones
  for each row execute function public.tr_set_updated_at();

comment on table public.permisos_acciones is
  'EJE 2: qué acciones puede ejecutar cada rol en cada página. La consulta tiene_permiso_accion() en cada política RLS.';
comment on column public.permisos_acciones.id_empresa is
  'Denormalizado del rol y verificado por la FK compuesta. NULL solo para roles de plataforma.';

revoke insert, update, delete on public.permisos_acciones from anon;

-- ─────────────────────────────────────────────────────────────────────────
-- p2_08
-- ─────────────────────────────────────────────────────────────────────────
-- ═══════════════════════════════════════════════════════════════════════════
-- GUÍA 0.4 · PARTE 2 · BLOQUE 8 — TABLA invitaciones
-- La única fuente legítima de empresa/rol/alcance al crear un usuario.
-- Un solo uso: token_hash + expira_en + usada_en.
-- ═══════════════════════════════════════════════════════════════════════════

create table if not exists public.invitaciones (
  id            uuid        primary key default gen_random_uuid(),
  id_empresa    uuid        not null,
  email         text        not null,
  id_rol        uuid        not null,
  id_centro     uuid,
  id_area       uuid,
  token_hash    text        not null,
  expira_en     timestamptz not null,
  usada_en      timestamptz,
  invitada_por  uuid        not null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),

  constraint invitaciones_id_empresa_fkey
    foreign key (id_empresa) references public.empresas (id) on delete cascade,
  constraint invitaciones_rol_empresa_fkey
    foreign key (id_rol, id_empresa)
    references public.roles (id, id_empresa) on delete cascade,
  constraint invitaciones_centro_empresa_fkey
    foreign key (id_centro, id_empresa)
    references public.centros_trabajo (id, id_empresa) on delete cascade,
  constraint invitaciones_area_empresa_fkey
    foreign key (id_area, id_empresa)
    references public.areas (id, id_empresa) on delete cascade,
  constraint invitaciones_invitada_por_fkey
    foreign key (invitada_por) references public.usuarios (id) on delete cascade,
  constraint invitaciones_email_normalizado_check
    check (email = lower(btrim(email)) and char_length(email) > 0),
  constraint invitaciones_expira_check
    check (expira_en > created_at),
  constraint invitaciones_usada_check
    check (usada_en is null or usada_en >= created_at)
);

-- Una sola invitación VIVA por correo e inquilino. Las usadas quedan como historia.
create unique index if not exists invitaciones_email_viva_key
  on public.invitaciones (id_empresa, email)
  where usada_en is null;

drop trigger if exists tr_set_updated_at on public.invitaciones;
create trigger tr_set_updated_at
  before update on public.invitaciones
  for each row execute function public.tr_set_updated_at();

comment on table public.invitaciones is
  'La única fuente legítima de empresa, rol y alcance al crear un usuario. Nunca la metadata del signup.';
comment on column public.invitaciones.token_hash is
  'Hash del token de un solo uso. En claro permitiría aceptar todas las invitaciones pendientes con un volcado de la base.';
comment on column public.invitaciones.usada_en is
  'Se marca al aceptar. Una invitación usada deja de ser única: el correo se puede volver a invitar.';

revoke insert, update, delete on public.invitaciones from anon;

-- ─────────────────────────────────────────────────────────────────────────
-- p2_09
-- ─────────────────────────────────────────────────────────────────────────
-- ═══════════════════════════════════════════════════════════════════════════
-- GUÍA 0.4 · PARTE 2 · BLOQUE 9 — TABLA auditoria
-- APPEND-ONLY: sin updated_at y sin el trigger de la Parte 1. El hash encadena
-- cada fila con la anterior (NOM-151).
-- ═══════════════════════════════════════════════════════════════════════════

create table if not exists public.auditoria (
  id             uuid        primary key default gen_random_uuid(),
  id_empresa     uuid,
  id_usuario     uuid,
  tabla          text        not null,
  registro_id    uuid,
  accion         text        not null,
  datos_antes    jsonb,
  datos_despues  jsonb,
  hash           text        not null,
  hash_previo    text,
  ocurrido_en    timestamptz not null default now(),
  created_at     timestamptz not null default now(),

  constraint auditoria_id_empresa_fkey
    foreign key (id_empresa) references public.empresas (id) on delete set null,
  constraint auditoria_id_usuario_fkey
    foreign key (id_usuario) references public.usuarios (id) on delete set null,
  constraint auditoria_accion_check
    check (accion in ('INSERT', 'UPDATE', 'DELETE', 'LOGIN', 'EXPORT', 'CIERRE')),
  constraint auditoria_tabla_check
    check (char_length(btrim(tabla)) > 0),
  constraint auditoria_hash_check
    check (hash ~ '^[0-9a-f]{64}$'),
  constraint auditoria_hash_previo_check
    check (hash_previo is null or hash_previo ~ '^[0-9a-f]{64}$')
);

create index if not exists auditoria_id_empresa_ocurrido_en_idx
  on public.auditoria (id_empresa, ocurrido_en desc);
create index if not exists auditoria_tabla_registro_id_idx
  on public.auditoria (tabla, registro_id);
create index if not exists auditoria_hash_previo_idx
  on public.auditoria (hash_previo);

comment on table public.auditoria is
  'Bitácora append-only con hash encadenado (NOM-151). Sin updated_at: una fila de auditoría no se modifica nunca.';
comment on column public.auditoria.ocurrido_en is
  'Hora del servidor del EVENTO. Es lo que se hashea. Puede ser anterior a created_at si un bridge reenvía en lote.';
comment on column public.auditoria.created_at is
  'Hora del INSERT de la fila. Se separa de ocurrido_en para poder distinguir un evento diferido.';
comment on column public.auditoria.hash is
  'SHA-256 (64 hex) de la fila + hash_previo. Alterar una fila intermedia rompe la cadena y la verificación lo detecta.';
comment on column public.auditoria.hash_previo is
  'Hash de la fila anterior de la cadena. NULL solo en la primera.';

revoke insert, update, delete on public.auditoria from anon;

