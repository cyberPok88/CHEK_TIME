-- ═══════════════════════════════════════════════════════════════════════════
-- ChekTime — fundación: GUIA_0_4_Parte6_V1.md
-- Bloques 3-8 consolidados en orden. Sin bancos ni fingerprints.
-- Idempotente (D2 del Parte 0): se puede reejecutar completo sin error.
-- ═══════════════════════════════════════════════════════════════════════════

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 1 · las tres funciones base
-- SECURITY DEFINER: si fueran INVOKER, la política de `usuarios` que las llama
-- volveria a leer `usuarios` y dispararia la misma politica -> recursion
-- infinita. Con DEFINER corren como su dueño (postgres, BYPASSRLS) y el ciclo
-- se rompe. Es el error clasico del RBAC en Supabase y aqui se evita ANTES de
-- que exista la primera politica.
-- `auth.uid()` va SIEMPRE calificada: el search_path fijo no incluye `auth`.
-- ═══════════════════════════════════════════════════════════════════════════
create or replace function public.obtener_empresa_usuario()
returns uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select u.id_empresa
    from public.usuarios u
   where u.id = auth.uid()
     and u.es_activo
     and not u.es_archivado;
$$;

comment on function public.obtener_empresa_usuario() is
  'Inquilino de la sesion actual. NULL si no hay sesion, o si el usuario esta inactivo o archivado (queda sin acceso a proposito).';

create or replace function public.obtener_rol_usuario()
returns text
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select r.clave
    from public.usuarios u
    join public.roles r on r.id = u.id_rol
   where u.id = auth.uid()
     and u.es_activo
     and not u.es_archivado;
$$;

comment on function public.obtener_rol_usuario() is
  'Clave del rol de la sesion actual: superadmin, administrador, rh, supervisor, trabajador o auditor.';

-- El alcance del USUARIO manda sobre el del rol. La columna es nullable a
-- proposito (P2): un usuario puede tener un alcance mas acotado que su rol
-- sin que haga falta inventar un rol nuevo por cada combinacion.
create or replace function public.obtener_alcance_datos()
returns text
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(u.alcance_datos, r.alcance_datos)
    from public.usuarios u
    join public.roles r on r.id = u.id_rol
   where u.id = auth.uid()
     and u.es_activo
     and not u.es_archivado;
$$;

comment on function public.obtener_alcance_datos() is
  'Eje 3: todos, centro, area o propios. El alcance del USUARIO gana sobre el del rol; si es NULL se hereda el del rol.';

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 2 · los dos ejes de permiso
-- El eje 1 (navegacion) dice que el rol VE el modulo; el eje 2 (acciones)
-- dice que puede HACER dentro de el. Son dos tablas distintas porque un rol
-- puede ver un modulo y no poder editar nada en el (el auditor, sin ir mas
-- lejos).
-- ═══════════════════════════════════════════════════════════════════════════
create or replace function public.tiene_permiso_navegacion(p_href text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
      from public.usuarios u
      join public.permisos_navegacion pn
        on pn.id_rol = u.id_rol
       and pn.id_empresa is not distinct from u.id_empresa
      join public.submodulos sm on sm.id = pn.id_submodulo
     where u.id = auth.uid()
       and u.es_activo
       and not u.es_archivado
       and sm.href = p_href
  );
$$;

comment on function public.tiene_permiso_navegacion(text) is
  'Eje 1: el rol de la sesion tiene permiso de navegacion sobre el submodulo cuyo href se pasa.';

create or replace function public.tiene_permiso_accion(p_href text, p_accion text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
      from public.usuarios u
      join public.permisos_acciones pa
        on pa.id_rol = u.id_rol
       and pa.id_empresa is not distinct from u.id_empresa
      join public.submodulos sm on sm.id = pa.id_submodulo
      join public.acciones  ac on ac.id = pa.id_accion
     where u.id = auth.uid()
       and u.es_activo
       and not u.es_archivado
       and sm.href = p_href
       and ac.clave = p_accion
  );
$$;

comment on function public.tiene_permiso_accion(text, text) is
  'Eje 2: el rol de la sesion puede ejecutar esa accion (ver, crear, editar, borrar, exportar...) en ese submodulo.';

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 3 · el eje 3 aplicado a una persona
-- 'todos'  -> cualquier empleado de SU empresa
-- 'centro' -> los de su centro
-- 'area'   -> los de su area
-- 'propios'-> solo el, si su perfil esta vinculado a un empleado
-- Un usuario de plataforma (id_empresa NULL) NO ve empleados: CONTEXTO §2
-- dice que el Superadmin no ve datos de nomina de los clientes.
-- ═══════════════════════════════════════════════════════════════════════════
create or replace function public.puede_ver_empleado(p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with yo as (
    select u.id_empresa,
           u.id_centro,
           u.id_area,
           u.id_empleado,
           coalesce(u.alcance_datos, r.alcance_datos) as alcance
      from public.usuarios u
      join public.roles r on r.id = u.id_rol
     where u.id = auth.uid()
       and u.es_activo
       and not u.es_archivado
  )
  select exists (
    select 1
      from yo
      join public.empleados e
        on e.id = p_id
       and e.id_empresa = yo.id_empresa   -- el inquilino SIEMPRE acota
     where case yo.alcance
             when 'todos'   then true
             when 'centro'  then e.id_centro = yo.id_centro
             when 'area'    then e.id_area = yo.id_area
             when 'propios' then e.id = yo.id_empleado
             else false
           end
  );
$$;

comment on function public.puede_ver_empleado(uuid) is
  'Eje 3 aplicado a un empleado: todos (su empresa) · centro · area · propios. Un usuario de plataforma no ve empleados.';

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 4 · obtener_sesion_completa — el contrato de la Guia 0.5
-- Devuelve NULL sin sesion. Los dos arreglos SIEMPRE existen ([] si no hay
-- permisos): un `null` obligaria al frontend a defenderse en cada lectura.
-- ═══════════════════════════════════════════════════════════════════════════
create or replace function public.obtener_sesion_completa()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'usuario_id',   u.id,
    'nombre',       u.nombre_completo,
    'email',        u.email,
    'es_activo',    (u.es_activo and not u.es_archivado),
    'empleado_id',  u.id_empleado,
    'alcance_datos', coalesce(u.alcance_datos, r.alcance_datos),
    'empresa', case when e.id is null then null else jsonb_build_object(
                 'id', e.id,
                 'razon_social', e.razon_social,
                 'nombre_comercial', e.nombre_comercial) end,
    'rol', jsonb_build_object(
             'clave', r.clave,
             'nombre', r.nombre,
             'nivel_jerarquico', r.nivel_jerarquico,
             'es_sistema', r.es_sistema),
    'centro', case when c.id is null then null else jsonb_build_object(
                 'id', c.id, 'clave', c.clave, 'nombre', c.nombre) end,
    'area', case when a.id is null then null else jsonb_build_object(
                 'id', a.id, 'nombre', a.nombre) end,
    'permisos_navegacion', coalesce((
        select jsonb_agg(x.href order by x.href)
          from (select distinct sm.href
                  from public.permisos_navegacion pn
                  join public.submodulos sm on sm.id = pn.id_submodulo
                 where pn.id_rol = u.id_rol
                   and pn.id_empresa is not distinct from u.id_empresa) x
      ), '[]'::jsonb),
    'permisos_acciones', coalesce((
        select jsonb_agg(jsonb_build_object('href', y.href, 'accion', y.clave)
                         order by y.href, y.clave)
          from (select distinct sm.href, ac.clave
                  from public.permisos_acciones pa
                  join public.submodulos sm on sm.id = pa.id_submodulo
                  join public.acciones  ac on ac.id = pa.id_accion
                 where pa.id_rol = u.id_rol
                   and pa.id_empresa is not distinct from u.id_empresa) y
      ), '[]'::jsonb)
  )
    from public.usuarios u
    join public.roles r on r.id = u.id_rol
    left join public.empresas        e on e.id = u.id_empresa
    left join public.centros_trabajo c on c.id = u.id_centro
    left join public.areas           a on a.id = u.id_area
   where u.id = auth.uid();
$$;

comment on function public.obtener_sesion_completa() is
  'CONTRATO DE LA GUIA 0.5: identidad, empresa, rol, alcance y los dos mapas de permisos en un JSONB. NULL sin sesion.';

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 5 · la primitiva del hash + el verificador de la cadena
-- ⚠️ La FORMULA vive aqui y solo aqui. `tr_auditar` (P7) tiene que llamar a
-- esta funcion y no reimplementarla: un verificador que no coincide con el
-- que sella es peor que no tener verificador, porque da por buena una cadena
-- rota.
-- ⚠️ La fecha se serializa con extract(epoch): `timestamptz::text` depende de
-- DateStyle y el mismo instante daria hashes distintos segun la sesion.
-- ═══════════════════════════════════════════════════════════════════════════
create or replace function public.calcular_hash_auditoria(
  p_hash_previo   text,
  p_id            uuid,
  p_id_empresa    uuid,
  p_id_usuario    uuid,
  p_tabla         text,
  p_registro_id   uuid,
  p_accion        text,
  p_datos_antes   jsonb,
  p_datos_despues jsonb,
  p_ocurrido_en   timestamptz
)
returns text
language sql
immutable
security definer
set search_path = public, pg_temp
as $$
  select encode(
    sha256(convert_to(
      coalesce(p_hash_previo, '')            || '|' ||
      p_id::text                             || '|' ||
      coalesce(p_id_empresa::text, '')       || '|' ||
      coalesce(p_id_usuario::text, '')       || '|' ||
      p_tabla                                || '|' ||
      coalesce(p_registro_id::text, '')      || '|' ||
      p_accion                               || '|' ||
      coalesce(p_datos_antes::text, '')      || '|' ||
      coalesce(p_datos_despues::text, '')    || '|' ||
      extract(epoch from p_ocurrido_en)::text
    , 'UTF8')),
    'hex');
$$;

comment on function public.calcular_hash_auditoria(text, uuid, uuid, uuid, text, uuid, text, jsonb, jsonb, timestamptz) is
  'FORMULA CANONICA del sello de auditoria (SHA-256 hex). tr_auditar (P7) DEBE llamarla, no reimplementarla.';

create or replace function public.verificar_cadena_auditoria(p_desde date, p_hasta date)
returns table (
  id          uuid,
  ocurrido_en timestamptz,
  hash_ok     boolean,
  cadena_ok   boolean
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with filas as (
    select a.id,
           a.ocurrido_en,
           a.hash,
           a.hash_previo,
           public.calcular_hash_auditoria(
             a.hash_previo, a.id, a.id_empresa, a.id_usuario, a.tabla,
             a.registro_id, a.accion, a.datos_antes, a.datos_despues, a.ocurrido_en
           ) as esperado,
           lag(a.hash) over (order by a.ocurrido_en, a.id) as hash_anterior
      from public.auditoria a
     where a.ocurrido_en >= p_desde
       and a.ocurrido_en <  (p_hasta + 1)
  )
  select f.id,
         f.ocurrido_en,
         (f.hash = f.esperado) as hash_ok,
         (f.hash_previo is not distinct from f.hash_anterior) as cadena_ok
    from filas f
   order by f.ocurrido_en, f.id;
$$;

comment on function public.verificar_cadena_auditoria(date, date) is
  'Recorre la auditoria de un rango y dice fila por fila si el sello coincide (hash_ok) y si la cadena no se rompio (cadena_ok). La primera fila del rango tiene hash_previo NULL.';

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 6 · quien puede ejecutar las funciones
-- En PostgreSQL TODA funcion nueva nace con EXECUTE para PUBLIC. Sin este
-- bloque, `anon` podria invocarlas por RPC (/rest/v1/rpc/...) aunque no
-- tuviera sesion: devolverian NULL o false, pero es superficie sin motivo y
-- los advisors de Supabase lo marcan como hallazgo.
-- ═══════════════════════════════════════════════════════════════════════════
revoke execute on function public.obtener_empresa_usuario()      from public, anon;
revoke execute on function public.obtener_rol_usuario()          from public, anon;
revoke execute on function public.obtener_alcance_datos()        from public, anon;
revoke execute on function public.tiene_permiso_navegacion(text) from public, anon;
revoke execute on function public.tiene_permiso_accion(text, text) from public, anon;
revoke execute on function public.puede_ver_empleado(uuid)       from public, anon;
revoke execute on function public.obtener_sesion_completa()      from public, anon;
revoke execute on function public.calcular_hash_auditoria(text, uuid, uuid, uuid, text, uuid, text, jsonb, jsonb, timestamptz) from public, anon;
revoke execute on function public.verificar_cadena_auditoria(date, date) from public, anon;

grant execute on function public.obtener_empresa_usuario()        to authenticated, service_role;
grant execute on function public.obtener_rol_usuario()            to authenticated, service_role;
grant execute on function public.obtener_alcance_datos()          to authenticated, service_role;
grant execute on function public.tiene_permiso_navegacion(text)   to authenticated, service_role;
grant execute on function public.tiene_permiso_accion(text, text) to authenticated, service_role;
grant execute on function public.puede_ver_empleado(uuid)         to authenticated, service_role;
grant execute on function public.obtener_sesion_completa()        to authenticated, service_role;
grant execute on function public.calcular_hash_auditoria(text, uuid, uuid, uuid, text, uuid, text, jsonb, jsonb, timestamptz) to authenticated, service_role;
grant execute on function public.verificar_cadena_auditoria(date, date) to authenticated, service_role;
