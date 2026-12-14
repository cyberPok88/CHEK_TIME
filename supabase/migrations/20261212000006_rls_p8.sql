-- ═══════════════════════════════════════════════════════════════════════════
-- ChekTime — fundación: GUIA_0_4_Parte8_V1.md
-- Bloques 1-10 consolidados en orden. Sin bancos ni fingerprints.
-- Idempotente (D2 del Parte 0): se puede reejecutar completo sin error.
-- ═══════════════════════════════════════════════════════════════════════════

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 1 · RLS activa en las 31 tablas
-- El ENABLE va PRIMERO: desde este instante, una tabla sin politica deniega
-- todo. Es el estado seguro. Al reves habria una ventana con datos expuestos.
-- ⚠️ NO se usa FORCE ROW LEVEL SECURITY: service_role tiene BYPASSRLS y es
-- quien ejecuta las Server Actions, las semillas y las migraciones. FORCE
-- romperia todo eso sin aportar nada: el rol privilegiado no esta en el
-- navegador.
-- ═══════════════════════════════════════════════════════════════════════════
do $$
declare
  r        record;
  v_total  integer := 0;
begin
  for r in
    select c.relname
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r'
     order by c.relname
  loop
    execute format('alter table public.%I enable row level security', r.relname);
    v_total := v_total + 1;
  end loop;
  raise notice 'RLS activada en % tablas', v_total;
end $$;

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 2 · catalogos globales
-- Las 5 tablas sin id_empresa no se filtran por inquilino. `empresas` se
-- filtra por SU PROPIO id; los 4 catalogos son compartidos y todo el mundo
-- los lee. Sin politica de escritura = solo service_role escribe.
-- ═══════════════════════════════════════════════════════════════════════════
drop policy if exists empresas_select on public.empresas;
create policy empresas_select on public.empresas
  for select to authenticated
  using (id = public.obtener_empresa_usuario()
         or public.obtener_rol_usuario() = 'superadmin');

drop policy if exists modulos_select on public.modulos;
create policy modulos_select on public.modulos
  for select to authenticated
  using (true);

drop policy if exists submodulos_select on public.submodulos;
create policy submodulos_select on public.submodulos
  for select to authenticated
  using (true);

drop policy if exists acciones_select on public.acciones;
create policy acciones_select on public.acciones
  for select to authenticated
  using (true);

drop policy if exists reglas_jornada_select on public.reglas_jornada;
create policy reglas_jornada_select on public.reglas_jornada
  for select to authenticated
  using (true);

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 3 · RBAC
-- ⭐ `roles` y los dos pivotes tienen filas de PLATAFORMA (id_empresa NULL):
-- el rol superadmin y sus permisos. Deben verse desde TODOS los inquilinos,
-- porque son el catalogo que hace arrancar el sistema. Filtrarlos solo por
-- `id_empresa = obtener_empresa_usuario()` dejaria al Superadmin sin rol.
-- ═══════════════════════════════════════════════════════════════════════════
drop policy if exists roles_select on public.roles;
create policy roles_select on public.roles
  for select to authenticated
  using (id_empresa is null or id_empresa = public.obtener_empresa_usuario());

drop policy if exists roles_escritura on public.roles;
create policy roles_escritura on public.roles
  for all to authenticated
  using (id_empresa = public.obtener_empresa_usuario()
         and public.tiene_permiso_accion('/dashboard/seguridad', 'editar'))
  with check (id_empresa = public.obtener_empresa_usuario()
              and public.tiene_permiso_accion('/dashboard/seguridad', 'editar'));

-- El perfil propio se ve siempre; el de los demas, solo en su empresa.
drop policy if exists usuarios_select on public.usuarios;
create policy usuarios_select on public.usuarios
  for select to authenticated
  using (id = auth.uid() or id_empresa = public.obtener_empresa_usuario());

-- tr_proteger_columnas_usuario (P7) impide, con sesion, tocar las columnas de
-- privilegio: esta politica deja la FILA, el trigger defiende las COLUMNAS.
drop policy if exists usuarios_escritura on public.usuarios;
create policy usuarios_escritura on public.usuarios
  for update to authenticated
  using (id = auth.uid() or (id_empresa = public.obtener_empresa_usuario()
                             and public.tiene_permiso_accion('/dashboard/seguridad', 'editar')))
  with check (id = auth.uid() or (id_empresa = public.obtener_empresa_usuario()
                                  and public.tiene_permiso_accion('/dashboard/seguridad', 'editar')));

drop policy if exists permisos_navegacion_select on public.permisos_navegacion;
create policy permisos_navegacion_select on public.permisos_navegacion
  for select to authenticated
  using (id_empresa is null or id_empresa = public.obtener_empresa_usuario());

drop policy if exists permisos_navegacion_escritura on public.permisos_navegacion;
create policy permisos_navegacion_escritura on public.permisos_navegacion
  for all to authenticated
  using (id_empresa = public.obtener_empresa_usuario()
         and public.tiene_permiso_accion('/dashboard/seguridad', 'editar'))
  with check (id_empresa = public.obtener_empresa_usuario()
              and public.tiene_permiso_accion('/dashboard/seguridad', 'editar'));

drop policy if exists permisos_acciones_select on public.permisos_acciones;
create policy permisos_acciones_select on public.permisos_acciones
  for select to authenticated
  using (id_empresa is null or id_empresa = public.obtener_empresa_usuario());

drop policy if exists permisos_acciones_escritura on public.permisos_acciones;
create policy permisos_acciones_escritura on public.permisos_acciones
  for all to authenticated
  using (id_empresa = public.obtener_empresa_usuario()
         and public.tiene_permiso_accion('/dashboard/seguridad', 'editar'))
  with check (id_empresa = public.obtener_empresa_usuario()
              and public.tiene_permiso_accion('/dashboard/seguridad', 'editar'));

drop policy if exists invitaciones_select on public.invitaciones;
create policy invitaciones_select on public.invitaciones
  for select to authenticated
  using (id_empresa = public.obtener_empresa_usuario());

drop policy if exists invitaciones_escritura on public.invitaciones;
create policy invitaciones_escritura on public.invitaciones
  for all to authenticated
  using (id_empresa = public.obtener_empresa_usuario()
         and public.tiene_permiso_accion('/dashboard/seguridad', 'editar'))
  with check (id_empresa = public.obtener_empresa_usuario()
              and public.tiene_permiso_accion('/dashboard/seguridad', 'editar'));

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 4 · personal — el inquilino NO basta
-- Aqui manda el eje 3: un supervisor de un centro no ve a los empleados de
-- otro. `puede_ver_empleado()` ya acota el inquilino por dentro, pero se
-- repite en la politica: una condicion que se ve es una condicion que se
-- audita, y si algun dia la funcion cambia, la politica sigue cerrando.
-- ═══════════════════════════════════════════════════════════════════════════
drop policy if exists empleados_select on public.empleados;
create policy empleados_select on public.empleados
  for select to authenticated
  using (id_empresa = public.obtener_empresa_usuario()
         and public.puede_ver_empleado(id));

drop policy if exists empleados_escritura on public.empleados;
create policy empleados_escritura on public.empleados
  for all to authenticated
  using (id_empresa = public.obtener_empresa_usuario()
         and public.tiene_permiso_accion('/dashboard/empleados', 'editar'))
  with check (id_empresa = public.obtener_empresa_usuario()
              and public.tiene_permiso_accion('/dashboard/empleados', 'editar'));

drop policy if exists contratos_select on public.contratos;
create policy contratos_select on public.contratos
  for select to authenticated
  using (id_empresa = public.obtener_empresa_usuario()
         and public.puede_ver_empleado(id_empleado));

drop policy if exists contratos_escritura on public.contratos;
create policy contratos_escritura on public.contratos
  for all to authenticated
  using (id_empresa = public.obtener_empresa_usuario()
         and public.tiene_permiso_accion('/dashboard/empleados', 'editar'))
  with check (id_empresa = public.obtener_empresa_usuario()
              and public.tiene_permiso_accion('/dashboard/empleados', 'editar'));

-- `salarios` lleva ademas la marca `confidencial` (P3), que decide si el
-- importe puede SALIR en una exportacion. La politica decide quien lo VE.
drop policy if exists salarios_select on public.salarios;
create policy salarios_select on public.salarios
  for select to authenticated
  using (id_empresa = public.obtener_empresa_usuario()
         and public.puede_ver_empleado(id_empleado));

drop policy if exists salarios_escritura on public.salarios;
create policy salarios_escritura on public.salarios
  for all to authenticated
  using (id_empresa = public.obtener_empresa_usuario()
         and public.tiene_permiso_accion('/dashboard/empleados', 'editar'))
  with check (id_empresa = public.obtener_empresa_usuario()
              and public.tiene_permiso_accion('/dashboard/empleados', 'editar'));

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 5 · jornada
-- Estas 4 NO llevan alcance de datos: un turno pertenece a la empresa, no a
-- una persona. El aislamiento es solo de inquilino.
-- ═══════════════════════════════════════════════════════════════════════════
drop policy if exists patrones_turno_select on public.patrones_turno;
create policy patrones_turno_select on public.patrones_turno
  for select to authenticated
  using (id_empresa = public.obtener_empresa_usuario());

drop policy if exists patrones_turno_escritura on public.patrones_turno;
create policy patrones_turno_escritura on public.patrones_turno
  for all to authenticated
  using (id_empresa = public.obtener_empresa_usuario()
         and public.tiene_permiso_accion('/dashboard/turnos', 'editar'))
  with check (id_empresa = public.obtener_empresa_usuario()
              and public.tiene_permiso_accion('/dashboard/turnos', 'editar'));

drop policy if exists patron_segmentos_select on public.patron_segmentos;
create policy patron_segmentos_select on public.patron_segmentos
  for select to authenticated
  using (id_empresa = public.obtener_empresa_usuario());

drop policy if exists patron_segmentos_escritura on public.patron_segmentos;
create policy patron_segmentos_escritura on public.patron_segmentos
  for all to authenticated
  using (id_empresa = public.obtener_empresa_usuario()
         and public.tiene_permiso_accion('/dashboard/turnos', 'editar'))
  with check (id_empresa = public.obtener_empresa_usuario()
              and public.tiene_permiso_accion('/dashboard/turnos', 'editar'));

drop policy if exists programacion_select on public.programacion;
create policy programacion_select on public.programacion
  for select to authenticated
  using (id_empresa = public.obtener_empresa_usuario());

drop policy if exists programacion_escritura on public.programacion;
create policy programacion_escritura on public.programacion
  for all to authenticated
  using (id_empresa = public.obtener_empresa_usuario()
         and public.tiene_permiso_accion('/dashboard/turnos', 'editar'))
  with check (id_empresa = public.obtener_empresa_usuario()
              and public.tiene_permiso_accion('/dashboard/turnos', 'editar'));

drop policy if exists dias_festivos_select on public.dias_festivos;
create policy dias_festivos_select on public.dias_festivos
  for select to authenticated
  using (id_empresa = public.obtener_empresa_usuario());

drop policy if exists dias_festivos_escritura on public.dias_festivos;
create policy dias_festivos_escritura on public.dias_festivos
  for all to authenticated
  using (id_empresa = public.obtener_empresa_usuario()
         and public.tiene_permiso_accion('/dashboard/turnos', 'editar'))
  with check (id_empresa = public.obtener_empresa_usuario()
              and public.tiene_permiso_accion('/dashboard/turnos', 'editar'));

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 6 · tiempo
-- ⭐⭐ `marcajes` NO TIENE politica de escritura, y eso es la decision: sin
-- politica, INSERT/UPDATE/DELETE quedan denegados para toda sesion. La
-- evidencia se escribe SOLO desde el servidor (service_role): el kiosco y el
-- bridge pasan por una Server Action. Un marcaje que el cliente puede
-- reescribir no prueba nada.
-- ═══════════════════════════════════════════════════════════════════════════
drop policy if exists canales_select on public.canales;
create policy canales_select on public.canales
  for select to authenticated
  using (id_empresa = public.obtener_empresa_usuario());

drop policy if exists canales_escritura on public.canales;
create policy canales_escritura on public.canales
  for all to authenticated
  using (id_empresa = public.obtener_empresa_usuario()
         and public.tiene_permiso_accion('/dashboard/canales', 'editar'))
  with check (id_empresa = public.obtener_empresa_usuario()
              and public.tiene_permiso_accion('/dashboard/canales', 'editar'));

-- Solo lectura. Sin INSERT, sin UPDATE, sin DELETE.
drop policy if exists marcajes_select on public.marcajes;
create policy marcajes_select on public.marcajes
  for select to authenticated
  using (id_empresa = public.obtener_empresa_usuario()
         and public.puede_ver_empleado(id_empleado));

drop policy if exists incidencias_select on public.incidencias;
create policy incidencias_select on public.incidencias
  for select to authenticated
  using (id_empresa = public.obtener_empresa_usuario()
         and public.puede_ver_empleado(id_empleado));

drop policy if exists incidencias_escritura on public.incidencias;
create policy incidencias_escritura on public.incidencias
  for all to authenticated
  using (id_empresa = public.obtener_empresa_usuario()
         and public.tiene_permiso_accion('/dashboard/incidencias', 'editar'))
  with check (id_empresa = public.obtener_empresa_usuario()
              and public.tiene_permiso_accion('/dashboard/incidencias', 'editar'));

drop policy if exists correcciones_select on public.correcciones;
create policy correcciones_select on public.correcciones
  for select to authenticated
  using (id_empresa = public.obtener_empresa_usuario()
         and public.puede_ver_empleado(id_empleado));

drop policy if exists correcciones_escritura on public.correcciones;
create policy correcciones_escritura on public.correcciones
  for all to authenticated
  using (id_empresa = public.obtener_empresa_usuario()
         and public.tiene_permiso_accion('/dashboard/correcciones', 'editar'))
  with check (id_empresa = public.obtener_empresa_usuario()
              and public.tiene_permiso_accion('/dashboard/correcciones', 'editar'));

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 7 · calculo — solo lectura para las sesiones
-- Los escribe el motor. Un corte que la sesion puede editar deja de ser un
-- documento, y un recibo que el empleado puede ajustar deja de probar nada.
-- ═══════════════════════════════════════════════════════════════════════════
drop policy if exists cortes_select on public.cortes;
create policy cortes_select on public.cortes
  for select to authenticated
  using (id_empresa = public.obtener_empresa_usuario());

drop policy if exists corte_detalle_select on public.corte_detalle;
create policy corte_detalle_select on public.corte_detalle
  for select to authenticated
  using (id_empresa = public.obtener_empresa_usuario()
         and public.puede_ver_empleado(id_empleado));

drop policy if exists percepciones_select on public.percepciones;
create policy percepciones_select on public.percepciones
  for select to authenticated
  using (id_empresa = public.obtener_empresa_usuario()
         and public.puede_ver_empleado(id_empleado));

drop policy if exists remanentes_select on public.remanentes;
create policy remanentes_select on public.remanentes
  for select to authenticated
  using (id_empresa = public.obtener_empresa_usuario()
         and public.puede_ver_empleado(id_empleado));

drop policy if exists acuerdos_select on public.acuerdos;
create policy acuerdos_select on public.acuerdos
  for select to authenticated
  using (id_empresa = public.obtener_empresa_usuario()
         and public.puede_ver_empleado(id_empleado));

drop policy if exists exportaciones_select on public.exportaciones;
create policy exportaciones_select on public.exportaciones
  for select to authenticated
  using (id_empresa = public.obtener_empresa_usuario());

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 8 · auditoria — se lee, no se escribe
-- La escribe tr_auditar (SECURITY DEFINER): corre como el dueño de la tabla y
-- NO evalua politicas, asi que la cadena se puede sellar aunque la sesion no
-- tenga permiso de escritura. Es justo lo que hace confiable el registro: el
-- usuario no puede insertar ni borrar su propio rastro.
-- ═══════════════════════════════════════════════════════════════════════════
drop policy if exists auditoria_select on public.auditoria;
create policy auditoria_select on public.auditoria
  for select to authenticated
  using (
    (
      id_empresa = public.obtener_empresa_usuario()
      or (id_empresa is null and public.obtener_rol_usuario() = 'superadmin')
    )
    and (
      public.tiene_permiso_navegacion('/dashboard/auditoria')
      or public.obtener_rol_usuario() = 'superadmin'
    )
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 9 · configuracion del inquilino
-- Estas 3 tablas se me quedaron fuera en la primera version de esta guia y el
-- BLOQUE 10 lo cazo: aborto la migracion entera con "areas (sin politica),
-- centros_trabajo (sin politica), parametros_empresa (sin politica)".
-- Es exactamente para eso que existe el bloque de verificacion.
-- ═══════════════════════════════════════════════════════════════════════════
drop policy if exists centros_trabajo_select on public.centros_trabajo;
create policy centros_trabajo_select on public.centros_trabajo
  for select to authenticated
  using (id_empresa = public.obtener_empresa_usuario());

drop policy if exists centros_trabajo_escritura on public.centros_trabajo;
create policy centros_trabajo_escritura on public.centros_trabajo
  for all to authenticated
  using (id_empresa = public.obtener_empresa_usuario()
         and public.tiene_permiso_accion('/dashboard/configuracion', 'editar'))
  with check (id_empresa = public.obtener_empresa_usuario()
              and public.tiene_permiso_accion('/dashboard/configuracion', 'editar'));

drop policy if exists areas_select on public.areas;
create policy areas_select on public.areas
  for select to authenticated
  using (id_empresa = public.obtener_empresa_usuario());

drop policy if exists areas_escritura on public.areas;
create policy areas_escritura on public.areas
  for all to authenticated
  using (id_empresa = public.obtener_empresa_usuario()
         and public.tiene_permiso_accion('/dashboard/configuracion', 'editar'))
  with check (id_empresa = public.obtener_empresa_usuario()
              and public.tiene_permiso_accion('/dashboard/configuracion', 'editar'));

drop policy if exists parametros_empresa_select on public.parametros_empresa;
create policy parametros_empresa_select on public.parametros_empresa
  for select to authenticated
  using (id_empresa = public.obtener_empresa_usuario());

drop policy if exists parametros_empresa_escritura on public.parametros_empresa;
create policy parametros_empresa_escritura on public.parametros_empresa
  for all to authenticated
  using (id_empresa = public.obtener_empresa_usuario()
         and public.tiene_permiso_accion('/dashboard/configuracion', 'editar'))
  with check (id_empresa = public.obtener_empresa_usuario()
              and public.tiene_permiso_accion('/dashboard/configuracion', 'editar'));

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 10 · ninguna tabla sin RLS y sin politica
-- Si falta algo, ABORTA: es mejor que la migracion falle a que una tabla
-- quede desnuda y nadie lo note hasta la fuga.
-- ═══════════════════════════════════════════════════════════════════════════
do $$
declare
  r        record;
  v_sin    text[] := '{}';
begin
  for r in
    select c.relname,
           c.relrowsecurity,
           (select count(*) from pg_policies p
             where p.schemaname = 'public' and p.tablename = c.relname) as politicas
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r'
     order by c.relname
  loop
    if not r.relrowsecurity then
      v_sin := v_sin || (r.relname || ' (sin RLS)');
    elsif r.politicas = 0 then
      v_sin := v_sin || (r.relname || ' (sin politica)');
    end if;
  end loop;

  if array_length(v_sin, 1) > 0 then
    raise exception 'Tablas sin proteger: %', array_to_string(v_sin, ', ')
      using errcode = 'insufficient_privilege',
            hint = 'Toda tabla de public necesita RLS y al menos una politica (Parte 8).';
  end if;
  raise notice 'las 31 tablas tienen RLS y al menos una politica';
end $$;
