-- ═══════════════════════════════════════════════════════════════════════════
-- ChekTime — fundación: GUIA_0_4_Parte7_V1.md
-- Bloques 2-9 consolidados en orden. Sin bancos ni fingerprints.
-- Idempotente (D2 del Parte 0): se puede reejecutar completo sin error.
-- ═══════════════════════════════════════════════════════════════════════════

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 1 · tr_sembrar_empresa
-- Un inquilino sin parametros_empresa es un inquilino que el motor no puede
-- calcular. Se siembra en la misma transaccion del alta: o existen los dos,
-- o no existe ninguno.
-- ═══════════════════════════════════════════════════════════════════════════
create or replace function public.fn_sembrar_empresa()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.parametros_empresa (id_empresa)
  values (new.id)
  on conflict (id_empresa) do nothing;
  return null;
end;
$$;

comment on function public.fn_sembrar_empresa() is
  'AFTER INSERT en empresas: crea su fila 1:1 de parametros_empresa. Idempotente.';

drop trigger if exists tr_sembrar_empresa on public.empresas;
create trigger tr_sembrar_empresa
  after insert on public.empresas
  for each row execute function public.fn_sembrar_empresa();

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 2 · tr_crear_perfil_usuario sobre auth.users
-- ⚠️ CONTRATO LITERAL: la metadata trae EXACTAMENTE `nombre_completo`. Si el
-- frontend manda `nombre` en vez de `nombre_completo`, no rompe el build, no
-- rompe nada: guarda un valor vacio PARA SIEMPRE. Por eso hay un fallback.
-- ⚠️ id_empresa, id_rol, id_centro y id_area SALEN DE LA INVITACION, no de la
-- metadata: confiar en el cliente permitiria firmarse como administrador de
-- cualquier inquilino con la llave publicable.
-- ⚠️ Sin invitacion vigente: EXCEPCION. Un auth.users huerfano quema el correo
-- y el usuario no puede volver a registrarse (decision 5 del modelo).
-- ═══════════════════════════════════════════════════════════════════════════
create or replace function public.fn_crear_perfil_usuario()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_nombre  text;
  v_inv     public.invitaciones%rowtype;
begin
  -- 1. El nombre: solo de la metadata, con fallback al correo.
  v_nombre := nullif(btrim(new.raw_user_meta_data ->> 'nombre_completo'), '');
  if v_nombre is null then
    v_nombre := split_part(new.email, '@', 1);
  end if;

  -- 2. La invitacion vigente es la UNICA fuente de empresa, rol, centro y area.
  select *
    into v_inv
    from public.invitaciones
   where email = lower(new.email)
     and usada_en is null
     and expira_en > now()
   order by created_at desc
   limit 1;

  if not found then
    raise exception 'No hay una invitacion vigente para %', new.email
      using errcode = 'insufficient_privilege',
            hint = 'El registro es solo por invitacion: pide una a un administrador de tu empresa.';
  end if;

  -- 3. El perfil nace con lo que la invitacion dice, no con lo que el cliente pidio.
  insert into public.usuarios (id, id_empresa, id_rol, nombre_completo, email,
                               id_centro, id_area)
  values (new.id,
          v_inv.id_empresa,
          v_inv.id_rol,
          v_nombre,
          lower(new.email),
          v_inv.id_centro,
          v_inv.id_area);

  -- 4. La invitacion se consume: no sirve para un segundo registro.
  update public.invitaciones
     set usada_en = now()
   where id = v_inv.id;

  return new;
end;
$$;

comment on function public.fn_crear_perfil_usuario() is
  'AFTER INSERT en auth.users: crea el perfil SOLO con invitacion vigente. Lee solo `nombre_completo` de la metadata; empresa, rol, centro y area salen de la invitacion.';

drop trigger if exists tr_crear_perfil_usuario on auth.users;
create trigger tr_crear_perfil_usuario
  after insert on auth.users
  for each row execute function public.fn_crear_perfil_usuario();

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 3 · columnas congeladas
-- La RLS dice QUE FILAS puedes tocar; esto dice QUE COLUMNAS. Sin estos dos
-- triggers, "puedes editar tu perfil" seria "puedes nombrarte superadmin".
-- ═══════════════════════════════════════════════════════════════════════════
create or replace function public.fn_proteger_columnas_usuario()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  -- Operacion de servicio (Server Action con service_role, migracion, soporte).
  if auth.uid() is null then
    return new;
  end if;

  if new.id_empresa    is distinct from old.id_empresa
  or new.id_rol        is distinct from old.id_rol
  or new.id_empleado   is distinct from old.id_empleado
  or new.alcance_datos is distinct from old.alcance_datos
  or new.id_centro     is distinct from old.id_centro
  or new.id_area       is distinct from old.id_area
  or new.es_activo     is distinct from old.es_activo
  or new.es_archivado  is distinct from old.es_archivado
  then
    raise exception 'No puedes cambiar columnas de privilegio de un perfil'
      using errcode = 'insufficient_privilege',
            hint = 'Rol, empresa, alcance, centro, area y estado solo los cambia el servidor con service_role.';
  end if;

  return new;
end;
$$;

comment on function public.fn_proteger_columnas_usuario() is
  'BEFORE UPDATE en usuarios: con sesion, impide cambiar las 8 columnas de privilegio. Solo mfa_habilitado y los datos de contacto son libres.';

drop trigger if exists tr_proteger_columnas_usuario on public.usuarios;
create trigger tr_proteger_columnas_usuario
  before update on public.usuarios
  for each row execute function public.fn_proteger_columnas_usuario();

create or replace function public.fn_correcciones_inmutables()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    return new;
  end if;

  -- Congeladas: lo que define QUE se corrige y POR QUE.
  if new.id_empresa        is distinct from old.id_empresa
  or new.id_empleado       is distinct from old.id_empleado
  or new.fecha             is distinct from old.fecha
  or new.id_marcaje        is distinct from old.id_marcaje
  or new.tipo              is distinct from old.tipo
  or new.valor_propuesto   is distinct from old.valor_propuesto
  or new.motivo            is distinct from old.motivo
  or new.solicitado_por    is distinct from old.solicitado_por
  or new.afecta_horas_extra is distinct from old.afecta_horas_extra
  then
    raise exception 'Una correccion no se edita: se anula y se crea otra'
      using errcode = 'insufficient_privilege',
            hint = 'Solo cambian estado, aprobado_por, segunda_firma_por y aplicada_en.';
  end if;

  return new;
end;
$$;

comment on function public.fn_correcciones_inmutables() is
  'BEFORE UPDATE en correcciones: con sesion, solo permite cambiar estado, aprobado_por, segunda_firma_por y aplicada_en.';

drop trigger if exists tr_correcciones_inmutables on public.correcciones;
create trigger tr_correcciones_inmutables
  before update on public.correcciones
  for each row execute function public.fn_correcciones_inmutables();

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 4 · nadie aprueba lo que lo beneficia
-- La cuarta regla dura del modelo. Las otras tres son CHECK (comparan
-- columnas de la MISMA fila); esta cruza tablas y por eso es trigger.
-- ⚠️ A diferencia de los guardianes del Bloque 3, esta NO se salta sin
-- sesion: es una regla de negocio, no una proteccion de columnas. Tambien
-- vale para una Server Action y para una migracion.
-- ═══════════════════════════════════════════════════════════════════════════
create or replace function public.fn_aprobador_no_beneficiado()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_empleado_aprob uuid;
  v_empleado_firma uuid;
begin
  if new.aprobado_por is not null then
    select u.id_empleado into v_empleado_aprob
      from public.usuarios u
     where u.id = new.aprobado_por;

    if v_empleado_aprob is not null and v_empleado_aprob = new.id_empleado then
      raise exception 'Quien aprueba no puede ser el empleado beneficiado'
        using errcode = 'check_violation',
              hint = 'La correccion de un empleado la aprueba otra persona.';
    end if;
  end if;

  if new.segunda_firma_por is not null then
    select u.id_empleado into v_empleado_firma
      from public.usuarios u
     where u.id = new.segunda_firma_por;

    if v_empleado_firma is not null and v_empleado_firma = new.id_empleado then
      raise exception 'Quien da la segunda firma no puede ser el empleado beneficiado'
        using errcode = 'check_violation',
              hint = 'La segunda firma es un testigo: tiene que ser un tercero.';
    end if;
  end if;

  return new;
end;
$$;

comment on function public.fn_aprobador_no_beneficiado() is
  'BEFORE INSERT OR UPDATE en correcciones: ni el aprobador ni el testigo pueden ser el empleado beneficiado. Cruza tablas, por eso es trigger.';

drop trigger if exists tr_aprobador_no_beneficiado on public.correcciones;
create trigger tr_aprobador_no_beneficiado
  before insert or update on public.correcciones
  for each row execute function public.fn_aprobador_no_beneficiado();

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 5 · las cuatro maquinas de estado
-- Solo se valida cuando `estado` CAMBIA: un update que toca otra columna no
-- debe pasar por la maquina (seria un falso rechazo en cada edicion).
-- ═══════════════════════════════════════════════════════════════════════════
create or replace function public.fn_validar_estado_corte()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.estado is distinct from old.estado then
    if not ((old.estado = 'abierto' and new.estado = 'cerrado')
         or (old.estado = 'cerrado' and new.estado = 'anulado')) then
      raise exception 'Transicion de corte no permitida: % -> %', old.estado, new.estado
        using errcode = 'check_violation',
              hint = 'Un corte va de abierto a cerrado, y de cerrado a anulado. No hay vuelta.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists tr_validar_estado_corte on public.cortes;
create trigger tr_validar_estado_corte
  before update on public.cortes
  for each row execute function public.fn_validar_estado_corte();

create or replace function public.fn_validar_estado_correccion()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.estado is distinct from old.estado then
    if not ((old.estado = 'solicitada' and new.estado in ('aprobada', 'rechazada'))
         or (old.estado = 'aprobada'   and new.estado = 'aplicada')) then
      raise exception 'Transicion de correccion no permitida: % -> %', old.estado, new.estado
        using errcode = 'check_violation',
              hint = 'solicitada -> aprobada o rechazada; aprobada -> aplicada. Nada mas.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists tr_validar_estado_correccion on public.correcciones;
create trigger tr_validar_estado_correccion
  before update on public.correcciones
  for each row execute function public.fn_validar_estado_correccion();

create or replace function public.fn_validar_estado_incidencia()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.estado is distinct from old.estado then
    if not (old.estado = 'registrada' and new.estado in ('aprobada', 'rechazada')) then
      raise exception 'Transicion de incidencia no permitida: % -> %', old.estado, new.estado
        using errcode = 'check_violation',
              hint = 'Una incidencia se registra y despues se aprueba o se rechaza. No hay vuelta.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists tr_validar_estado_incidencia on public.incidencias;
create trigger tr_validar_estado_incidencia
  before update on public.incidencias
  for each row execute function public.fn_validar_estado_incidencia();

create or replace function public.fn_validar_estado_empleado()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.estado is distinct from old.estado then
    if not ((old.estado = 'activo'     and new.estado in ('suspendido', 'baja'))
         or (old.estado = 'suspendido' and new.estado in ('activo', 'baja'))) then
      raise exception 'Transicion de empleado no permitida: % -> %', old.estado, new.estado
        using errcode = 'check_violation',
              hint = 'La baja es terminal: un reingreso es un alta nueva, no un cambio de estado.';
    end if;

    -- Al llegar a la baja se sella la fecha si no vino: una baja sin fecha
    -- deja el expediente sin el dato que la LFT pide.
    if new.estado = 'baja' and new.fecha_baja is null then
      new.fecha_baja := current_date;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists tr_validar_estado_empleado on public.empleados;
create trigger tr_validar_estado_empleado
  before update on public.empleados
  for each row execute function public.fn_validar_estado_empleado();

comment on function public.fn_validar_estado_corte() is
  'Maquina de estado de cortes: abierto -> cerrado -> anulado. Sin vueltas.';
comment on function public.fn_validar_estado_correccion() is
  'Maquina de estado de correcciones: solicitada -> aprobada o rechazada; aprobada -> aplicada.';
comment on function public.fn_validar_estado_incidencia() is
  'Maquina de estado de incidencias: registrada -> aprobada o rechazada.';
comment on function public.fn_validar_estado_empleado() is
  'Maquina de estado de empleados: activo/suspendido <-> y ambos a baja. La baja es terminal y sella fecha_baja.';

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 6 · la huella encadenada del marcaje
-- ⚠️ La formula vive aqui y solo aqui (misma razon que la de auditoria: un
-- verificador que no coincide con el sellador es peor que no tenerlo).
-- ⚠️ El trigger SOBRESCRIBE la huella que mande el cliente: un hash que
-- calcula el cliente no prueba nada.
-- ⚠️ La cadena es POR EMPLEADO: dos empleados pueden marcar a la vez, el
-- mismo empleado no (su cadena es una sola). El lock es por eso.
-- ═══════════════════════════════════════════════════════════════════════════
create or replace function public.calcular_hash_marcaje(
  p_huella_previo text,
  p_id            uuid,
  p_id_empresa    uuid,
  p_id_empleado   uuid,
  p_id_canal      uuid,
  p_ocurrido_en   timestamptz,
  p_tipo          text
)
returns text
language sql
immutable
security definer
set search_path = public, pg_temp
as $$
  select encode(
    sha256(convert_to(
      coalesce(p_huella_previo, '')      || '|' ||
      p_id::text                         || '|' ||
      p_id_empresa::text                 || '|' ||
      p_id_empleado::text                || '|' ||
      p_id_canal::text                   || '|' ||
      p_tipo                             || '|' ||
      extract(epoch from p_ocurrido_en)::text
    , 'UTF8')),
    'hex');
$$;

comment on function public.calcular_hash_marcaje(text, uuid, uuid, uuid, uuid, timestamptz, text) is
  'FORMULA CANONICA de la huella de un marcaje (SHA-256 hex). tr_hash_marcaje la usa; un verificador externo DEBE llamarla.';

create or replace function public.fn_hash_marcaje()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_previo text;
begin
  -- Serializa la cadena de ESTE empleado sin frenar a los demas.
  perform pg_advisory_xact_lock(hashtext('public.marcajes:' || new.id_empleado::text));

  select m.huella
    into v_previo
    from public.marcajes m
   where m.id_empleado = new.id_empleado
   order by m.ocurrido_en desc, m.id desc
   limit 1;

  new.huella_previo := v_previo;
  new.huella := public.calcular_hash_marcaje(
                  v_previo, new.id, new.id_empresa, new.id_empleado,
                  new.id_canal, new.ocurrido_en, new.tipo);
  return new;
end;
$$;

comment on function public.fn_hash_marcaje() is
  'BEFORE INSERT en marcajes: calcula huella y huella_previo del empleado. Sobrescribe lo que mande el cliente.';

drop trigger if exists tr_hash_marcaje on public.marcajes;
create trigger tr_hash_marcaje
  before insert on public.marcajes
  for each row execute function public.fn_hash_marcaje();

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 7 · tr_auditar — la cadena de auditoria
-- ⚠️ Una sola cadena global: el lock evita que dos sesiones lean el mismo
-- hash_previo y bifurquen la cadena. Cuesta serializar las escrituras
-- auditadas; es el precio de que la cadena pruebe algo.
-- ⚠️ Usa la primitiva de la P6. NO reimplementa la formula.
-- ⚠️ `marcajes` NO se audita aqui: tiene su propia cadena (Bloque 6).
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
  -- ⚠️ clock_timestamp() y NO now(): `now()` es la hora de INICIO de la
  -- transacción, así que todas las filas selladas en una misma transacción
  -- compartirían el mismo instante y la cadena no tendría orden. El
  -- verificador ordena por (ocurrido_en, id) y el sellador busca el último
  -- por (ocurrido_en desc, id desc): con instantes repetidos, los dos órdenes
  -- discrepan y la cadena aparece rota sin que nadie la tocara.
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

  -- ⚠️ Si el inquilino YA no existe, el sello va sin empresa. Sin esta guarda,
  -- borrar una empresa falla con `auditoria_id_empresa_fkey`: el CASCADE borra
  -- a sus hijos, el trigger de cada hijo sella su DELETE referenciando al padre
  -- que en ese instante ya no existe, y el FK revienta. El dato no se pierde:
  -- el id del inquilino queda dentro de `datos_antes`/`datos_despues`.
  if v_empresa is not null
     and not exists (select 1 from public.empresas e where e.id = v_empresa) then
    v_empresa := null;
  end if;

  perform pg_advisory_xact_lock(hashtext('public.auditoria'));

  select a.hash
    into v_previo
    from public.auditoria a
   order by a.ocurrido_en desc, a.id desc
   limit 1;

  insert into public.auditoria (id, id_empresa, id_usuario, tabla, registro_id, accion,
                                datos_antes, datos_despues, hash, hash_previo, ocurrido_en)
  values (v_id, v_empresa, auth.uid(), tg_table_name, v_registro, v_accion,
          v_antes, v_despues,
          public.calcular_hash_auditoria(v_previo, v_id, v_empresa, auth.uid(),
                                         tg_table_name, v_registro, v_accion,
                                         v_antes, v_despues, v_ocurrido),
          v_previo, v_ocurrido);

  return null;
end;
$$;

comment on function public.fn_auditar() is
  'AFTER INSERT/UPDATE/DELETE: sella el cambio en la cadena de auditoria con la primitiva calcular_hash_auditoria. No audita marcajes (tienen su propia cadena).';

do $$
declare
  v_tabla text;
  v_tablas text[] := array[
    'empresas', 'usuarios', 'roles', 'permisos_navegacion', 'permisos_acciones',
    'empleados', 'contratos', 'salarios', 'canales', 'incidencias',
    'correcciones', 'cortes', 'acuerdos', 'reglas_jornada'
  ];
begin
  foreach v_tabla in array v_tablas loop
    execute format('drop trigger if exists tr_auditar on public.%I', v_tabla);
    execute format(
      'create trigger tr_auditar after insert or update or delete on public.%I
         for each row execute function public.fn_auditar()', v_tabla);
  end loop;
end $$;

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 8 · garantia de tr_set_updated_at
-- La invariante: toda tabla con updated_at tiene su trigger. Los 25 ya se
-- crearon en las Partes 1-5; esto la cierra para las que vengan.
-- En la primera ejecucion NO crea nada: si creara algo, faltaba un trigger.
-- ═══════════════════════════════════════════════════════════════════════════
do $$
declare
  r        record;
  creados  integer := 0;
begin
  for r in
    select c.relname
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public'
       and c.relkind = 'r'
       and exists (select 1
                     from information_schema.columns col
                    where col.table_schema = 'public'
                      and col.table_name = c.relname
                      and col.column_name = 'updated_at')
       and not exists (select 1
                         from pg_trigger tg
                        where tg.tgrelid = c.oid
                          and tg.tgname = 'tr_set_updated_at')
  loop
    execute format(
      'create trigger tr_set_updated_at before update on public.%I
         for each row execute function public.tr_set_updated_at()', r.relname);
    creados := creados + 1;
    raise notice 'trigger creado en %', r.relname;
  end loop;
  raise notice 'total creado en esta pasada: %', creados;
end $$;
