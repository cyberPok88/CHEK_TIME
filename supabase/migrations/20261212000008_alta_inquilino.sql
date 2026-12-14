-- ═══════════════════════════════════════════════════════════════════════════
-- ChekTime — fundación: GUIA_0_4_Parte10_V1.md
-- Bloques 1-3 consolidados en orden. Sin bancos ni fingerprints.
-- Idempotente (D2 del Parte 0): se puede reejecutar completo sin error.
-- ═══════════════════════════════════════════════════════════════════════════

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 1 · fn_auditar — el ACTOR puede no existir todavia
-- Es la guarda simetrica de la de la P7: aquella cubre «el inquilino ya no
-- existe» (borrado de empresa); esta cubre «el actor aun no existe», que es
-- el alta de una empresa: quien la crea no tiene perfil hasta el ultimo paso.
-- ⚠️ El hash usa el MISMO v_actor que se guarda: si el sello dijera NULL y el
-- hash el uuid, `verificar_cadena_auditoria` daria todos los sellos del alta
-- por falsos.
-- ═══════════════════════════════════════════════════════════════════════════
create or replace function public.fn_auditar()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_id       uuid := gen_random_uuid();
  v_empresa  uuid;
  v_registro uuid;
  v_antes    jsonb;
  v_despues  jsonb;
  v_accion   text;
  v_previo   text;
  v_actor    uuid;
  v_ocurrido timestamptz := clock_timestamp();
begin
  if tg_op = 'INSERT' then
    v_accion := 'INSERT'; v_antes := null;  v_despues := to_jsonb(new);
  elsif tg_op = 'UPDATE' then
    v_accion := 'UPDATE'; v_antes := to_jsonb(old); v_despues := to_jsonb(new);
  else
    v_accion := 'DELETE'; v_antes := to_jsonb(old); v_despues := null;
  end if;

  v_empresa  := (coalesce(v_despues, v_antes) ->> 'id_empresa')::uuid;
  v_registro := (coalesce(v_despues, v_antes) ->> 'id')::uuid;

  if v_empresa is not null
     and not exists (select 1 from public.empresas e where e.id = v_empresa) then
    v_empresa := null;
  end if;

  v_actor := auth.uid();
  if v_actor is not null
     and not exists (select 1 from public.usuarios u where u.id = v_actor) then
    v_actor := null;
  end if;

  perform pg_advisory_xact_lock(hashtext('public.auditoria'));

  select a.hash into v_previo
    from public.auditoria a
   order by a.ocurrido_en desc, a.id desc
   limit 1;

  insert into public.auditoria (id, id_empresa, id_usuario, tabla, registro_id, accion,
                                datos_antes, datos_despues, hash, hash_previo, ocurrido_en)
  values (v_id, v_empresa, v_actor, tg_table_name, v_registro, v_accion,
          v_antes, v_despues,
          public.calcular_hash_auditoria(v_previo, v_id, v_empresa, v_actor,
                                         tg_table_name, v_registro, v_accion,
                                         v_antes, v_despues, v_ocurrido),
          v_previo, v_ocurrido);

  return null;
end;
$$;

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 2 · fn_crear_perfil_usuario — el repartidor
-- DOS ramas:
--   con invitacion -> perfil inmediato (empleado; igual que en la P7)
--   sin invitacion -> NO inserta y NO falla (cliente nuevo: lo aprovisiona
--                     fn_provisionar_empresa cuando pasa por /onboarding)
-- ⚠️ Antes esta rama lanzaba `raise exception`. Eso convertia el registro de
-- un cliente en un error opaco: GoTrue envuelve cualquier RAISE de Postgres en
-- "Database error saving new user", asi que el mensaje real NUNCA llega al
-- navegador.
-- ═══════════════════════════════════════════════════════════════════════════
create or replace function public.fn_crear_perfil_usuario()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_nombre text;
  v_inv    public.invitaciones%rowtype;
begin
  -- 1. El nombre: solo de la metadata, con fallback al correo.
  v_nombre := nullif(btrim(new.raw_user_meta_data ->> 'nombre_completo'), '');
  if v_nombre is null then
    v_nombre := split_part(new.email, '@', 1);
  end if;

  -- 2. La invitacion vigente es la UNICA fuente de empresa, rol, centro y area.
  select * into v_inv
    from public.invitaciones
   where email = lower(new.email)
     and usada_en is null
     and expira_en > now()
   order by created_at desc
   limit 1;

  -- 3. Sin invitacion: el usuario existe, pero TODAVIA no tiene empresa.
  if not found then
    return new;
  end if;

  -- 4. Con invitacion: el perfil nace con lo que la invitacion dice.
  insert into public.usuarios (id, id_empresa, id_rol, nombre_completo, email,
                               id_centro, id_area)
  values (new.id, v_inv.id_empresa, v_inv.id_rol, v_nombre, lower(new.email),
          v_inv.id_centro, v_inv.id_area);

  -- 5. La invitacion se consume: no sirve para un segundo registro.
  update public.invitaciones set usada_en = now() where id = v_inv.id;

  return new;
end;
$$;

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 3 · fn_provisionar_empresa — el alta de un inquilino completo
-- ⚠️ Se llama con la SESION del usuario, no con service_role: la funcion se
-- autovalida con auth.uid(). El servidor no se inventa identidades.
-- ⚠️ Los permisos NO se escriben a mano: se DERIVAN del catalogo sembrado en
-- la P9 (13 submodulos, 8 acciones). Si mañana entra una pantalla nueva, los
-- inquilinos nuevos la heredan solos.
-- ═══════════════════════════════════════════════════════════════════════════
create or replace function public.fn_provisionar_empresa(
  p_razon_social  text,
  p_rfc           text,
  p_nombre_centro text default 'Matriz',
  p_zona_horaria  text default 'America/Mexico_City'
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid       uuid := auth.uid();
  v_rfc       text := upper(btrim(coalesce(p_rfc, '')));
  v_razon     text := btrim(coalesce(p_razon_social, ''));
  v_centro    text := coalesce(nullif(btrim(p_nombre_centro), ''), 'Matriz');
  v_tz        text := coalesce(nullif(btrim(p_zona_horaria), ''), 'America/Mexico_City');
  v_emp       uuid;
  v_centro_id uuid;
  v_admin     uuid;
  v_rol       uuid;
  v_def       record;
  v_nav       integer := 0;
  v_acc       integer := 0;
begin
  -- ── Guardia 1: hay sesión real ──────────────────────────────────────────
  if v_uid is null then
    raise exception 'Se necesita una sesion para provisionar una empresa'
      using errcode = 'insufficient_privilege',
            hint = 'Inicia sesion y vuelve a intentarlo.';
  end if;

  -- ── Guardia 2: todavía no tiene perfil (no se re-aprovisiona) ───────────
  if exists (select 1 from public.usuarios u where u.id = v_uid) then
    raise exception 'Este usuario ya pertenece a una empresa'
      using errcode = 'unique_violation',
            hint = 'El alta de empresa se hace una sola vez por cuenta.';
  end if;

  -- ── Guardia 3: los datos de la empresa ──────────────────────────────────
  if char_length(v_razon) = 0 then
    raise exception 'La razon social no puede estar vacia'
      using errcode = 'check_violation';
  end if;

  if char_length(v_rfc) not in (12, 13) then
    raise exception 'El RFC debe tener 12 o 13 caracteres (recibido: %)', v_rfc
      using errcode = 'check_violation',
            hint = 'Persona moral: 12. Persona fisica: 13.';
  end if;

  if not exists (select 1 from pg_timezone_names z where z.name = v_tz) then
    raise exception 'La zona horaria % no existe', v_tz
      using errcode = 'check_violation',
            hint = 'Usa un nombre IANA, por ejemplo America/Mexico_City.';
  end if;

  if exists (select 1 from public.empresas e where e.rfc = v_rfc) then
    raise exception 'Ya existe una empresa con el RFC %', v_rfc
      using errcode = 'unique_violation',
            hint = 'Un RFC solo puede tener una empresa.';
  end if;

  -- ── 1. La empresa. tr_sembrar_empresa crea su parametros_empresa ───────
  insert into public.empresas (razon_social, rfc, zona_horaria_default)
  values (v_razon, v_rfc, v_tz)
  returning id into v_emp;

  -- ── 2. El centro de trabajo (empleados.id_centro es NOT NULL) ──────────
  insert into public.centros_trabajo (id_empresa, clave, nombre, zona_horaria)
  values (v_emp, 'MATRIZ', v_centro, v_tz)
  returning id into v_centro_id;

  -- ── 3. Los 4 roles de la plantilla, con sus permisos derivados ─────────
  for v_def in
    select * from (values
      ('administrador', 'Administrador', 10, 'todos',
       array['/dashboard/configuracion','/dashboard/seguridad','/dashboard/empleados',
             '/dashboard/turnos','/dashboard/marcajes','/dashboard/canales',
             '/dashboard/incidencias','/dashboard/correcciones','/dashboard/cortes',
             '/dashboard/acuerdos','/dashboard/auditoria','/dashboard/exportaciones',
             '/dashboard/reportes'],
       array['/dashboard/configuracion','/dashboard/seguridad','/dashboard/empleados',
             '/dashboard/turnos','/dashboard/canales','/dashboard/incidencias',
             '/dashboard/correcciones','/dashboard/auditoria']),
      ('supervisor', 'Supervisor', 30, 'centro',
       array['/dashboard/empleados','/dashboard/turnos','/dashboard/marcajes',
             '/dashboard/incidencias','/dashboard/correcciones','/dashboard/reportes'],
       array['/dashboard/incidencias','/dashboard/correcciones']),
      ('rh', 'Recursos Humanos', 20, 'area',
       array['/dashboard/empleados','/dashboard/turnos','/dashboard/marcajes',
             '/dashboard/incidencias','/dashboard/correcciones','/dashboard/cortes',
             '/dashboard/exportaciones','/dashboard/reportes'],
       array['/dashboard/empleados','/dashboard/incidencias','/dashboard/correcciones']),
      ('trabajador', 'Trabajador', 50, 'propios',
       array['/dashboard/marcajes','/dashboard/correcciones'],
       array['/dashboard/correcciones'])
    ) as t(clave, nombre, nivel, alcance, nav, editables)
  loop
    insert into public.roles (id_empresa, clave, nombre, nivel_jerarquico,
                              alcance_datos, es_sistema, es_editable)
    values (v_emp, v_def.clave, v_def.nombre, v_def.nivel, v_def.alcance, false, true)
    returning id into v_rol;

    if v_def.clave = 'administrador' then
      v_admin := v_rol;
    end if;

    insert into public.permisos_navegacion (id_empresa, id_rol, id_submodulo)
    select v_emp, v_rol, sm.id
      from public.submodulos sm
     where sm.href = any (v_def.nav);
    v_nav := v_nav + (select count(*) from public.permisos_navegacion
                       where id_rol = v_rol);

    insert into public.permisos_acciones (id_empresa, id_rol, id_submodulo, id_accion)
    select v_emp, v_rol, sm.id, a.id
      from public.submodulos sm cross join public.acciones a
     where sm.href = any (v_def.nav) and a.clave = 'ver';

    insert into public.permisos_acciones (id_empresa, id_rol, id_submodulo, id_accion)
    select v_emp, v_rol, sm.id, a.id
      from public.submodulos sm cross join public.acciones a
     where sm.href = any (v_def.editables) and a.clave = 'editar';

    v_acc := v_acc + (select count(*) from public.permisos_acciones
                       where id_rol = v_rol);
  end loop;

  -- ── 4. El primer usuario: administrador de su empresa ─────────────────
  insert into public.usuarios (id, id_empresa, id_rol, nombre_completo, email,
                               id_centro)
  select v_uid, v_emp, v_admin,
         coalesce(nullif(btrim(u.raw_user_meta_data ->> 'nombre_completo'), ''),
                  split_part(u.email, '@', 1)),
         lower(u.email), v_centro_id
    from auth.users u
   where u.id = v_uid;

  return jsonb_build_object(
    'empresa_id',  v_emp,
    'centro_id',   v_centro_id,
    'rol_id',      v_admin,
    'roles',       4,
    'permisos',    v_nav + v_acc);
end;
$$;

-- ⚠️ El alta NO es para cualquiera: `anon` no la ejecuta. Sin esto, una
-- peticion sin sesion llegaria a la funcion (que ya rechaza por la guardia 1),
-- pero es mejor que ni siquiera pueda intentarlo.
revoke all on function public.fn_provisionar_empresa(text, text, text, text)
  from public, anon;
grant execute on function public.fn_provisionar_empresa(text, text, text, text)
  to authenticated;
