-- ═══════════════════════════════════════════════════════════════════════════
-- ChekTime — fundación: GUIA_0_4_Parte9_V1.md
-- Bloques 1-4 consolidados en orden. Sin bancos ni fingerprints.
-- Idempotente (D2 del Parte 0): se puede reejecutar completo sin error.
-- ═══════════════════════════════════════════════════════════════════════════

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 1 · semillas de catalogo: 9 modulos, 13 submodulos, 8 acciones
-- ⚠️ Los UUID son DETERMINISTAS (1000…, 2000…, 3000…): las semillas de
-- permisos del Bloque 2 necesitan apuntar a estos ids sin inventarlos.
-- ⚠️ Los 8 href de la tabla del encabezado son CONTRATO con la P8. Cambiar
-- uno deniega la escritura de ese modulo EN SILENCIO.
-- ═══════════════════════════════════════════════════════════════════════════
insert into public.modulos (id, clave, nombre, orden) values
  ('10000000-0000-0000-0000-000000000001', 'plataforma',    'Plataforma',    1),
  ('10000000-0000-0000-0000-000000000002', 'seguridad',     'Seguridad',     2),
  ('10000000-0000-0000-0000-000000000003', 'personal',      'Personal',      3),
  ('10000000-0000-0000-0000-000000000004', 'tiempo',        'Tiempo',        4),
  ('10000000-0000-0000-0000-000000000005', 'incidencias',   'Incidencias',   5),
  ('10000000-0000-0000-0000-000000000006', 'calculo',       'Cálculo',       6),
  ('10000000-0000-0000-0000-000000000007', 'cumplimiento',  'Cumplimiento',  7),
  ('10000000-0000-0000-0000-000000000008', 'exportacion',   'Exportación',   8),
  ('10000000-0000-0000-0000-000000000009', 'reporteria',    'Reportería',    9)
on conflict (clave) do nothing;

insert into public.submodulos (id, id_modulo, clave, href, nombre, orden) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001',
   'configuracion', '/dashboard/configuracion', 'Configuración',      1),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002',
   'seguridad',     '/dashboard/seguridad',     'Usuarios y permisos', 1),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000003',
   'empleados',     '/dashboard/empleados',     'Empleados',          1),
  ('20000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000004',
   'turnos',        '/dashboard/turnos',        'Turnos y horarios',   1),
  ('20000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000004',
   'marcajes',      '/dashboard/marcajes',      'Marcajes',           2),
  ('20000000-0000-0000-0000-000000000006', '10000000-0000-0000-0000-000000000004',
   'canales',       '/dashboard/canales',       'Canales de captura', 3),
  ('20000000-0000-0000-0000-000000000007', '10000000-0000-0000-0000-000000000005',
   'incidencias',   '/dashboard/incidencias',   'Incidencias',        1),
  ('20000000-0000-0000-0000-000000000008', '10000000-0000-0000-0000-000000000005',
   'correcciones',  '/dashboard/correcciones',  'Correcciones',       2),
  ('20000000-0000-0000-0000-000000000009', '10000000-0000-0000-0000-000000000006',
   'cortes',        '/dashboard/cortes',        'Cortes de periodo',  1),
  ('20000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-000000000007',
   'acuerdos',      '/dashboard/acuerdos',      'Acuerdos firmados',  1),
  ('20000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-000000000007',
   'auditoria',     '/dashboard/auditoria',     'Auditoría',          2),
  ('20000000-0000-0000-0000-00000000000c', '10000000-0000-0000-0000-000000000008',
   'exportaciones', '/dashboard/exportaciones', 'Exportaciones',      1),
  ('20000000-0000-0000-0000-00000000000d', '10000000-0000-0000-0000-000000000009',
   'reportes',      '/dashboard/reportes',      'Reportes',           1)
on conflict (href) do nothing;

insert into public.acciones (id, clave, nombre) values
  ('30000000-0000-0000-0000-000000000001', 'ver',      'Ver'),
  ('30000000-0000-0000-0000-000000000002', 'crear',    'Crear'),
  ('30000000-0000-0000-0000-000000000003', 'editar',   'Editar'),
  ('30000000-0000-0000-0000-000000000004', 'borrar',   'Borrar'),
  ('30000000-0000-0000-0000-000000000005', 'exportar', 'Exportar'),
  ('30000000-0000-0000-0000-000000000006', 'aprobar',  'Aprobar'),
  ('30000000-0000-0000-0000-000000000007', 'cerrar',   'Cerrar'),
  ('30000000-0000-0000-0000-000000000008', 'invitar',  'Invitar')
on conflict (clave) do nothing;

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 2 · el Superadmin y sus permisos
-- ⚠️ id_empresa NULL: es el rol de PLATAFORMA. La P8 le permite ver el padron
-- de empresas y los roles de plataforma, y NO le permite ver nomina.
-- ⚠️ Los permisos se derivan con SELECT sobre los catalogos del Bloque 1: no
-- se escriben 37 literales que se desincronicen cuando cambie un href.
-- 13 (ver en todos) + 8 (editar en los que la P8 exige) + 3 (exportar
-- evidencia) = 24.
-- ═══════════════════════════════════════════════════════════════════════════
insert into public.roles (id, id_empresa, clave, nombre, nivel_jerarquico,
                          alcance_datos, es_sistema, es_editable)
values ('00000000-0000-0000-0000-0000000000f1', null, 'superadmin', 'Superadmin',
        0, 'todos', true, false)
-- Conflicto sobre el único PARCIAL del rol de plataforma.
on conflict (clave) where id_empresa is null do nothing;

-- 13 permisos de navegación: todos los submódulos.
insert into public.permisos_navegacion (id_empresa, id_rol, id_submodulo)
select null, r.id, sm.id
  from public.roles r
  cross join public.submodulos sm
 where r.clave = 'superadmin' and r.id_empresa is null
on conflict do nothing;

-- 13 × 'ver': el menú completo.
insert into public.permisos_acciones (id_empresa, id_rol, id_submodulo, id_accion)
select null, r.id, sm.id, a.id
  from public.roles r
  cross join public.submodulos sm
  cross join public.acciones a
 where r.clave = 'superadmin' and r.id_empresa is null
   and a.clave = 'ver'
on conflict do nothing;

-- 8 × 'editar': los href que las politicas de la P8 exigen. Sin estos, el
-- Superadmin no puede escribir en NINGUN modulo.
insert into public.permisos_acciones (id_empresa, id_rol, id_submodulo, id_accion)
select null, r.id, sm.id, a.id
  from public.roles r
  cross join public.submodulos sm
  cross join public.acciones a
 where r.clave = 'superadmin' and r.id_empresa is null
   and a.clave = 'editar'
   and sm.href in ('/dashboard/configuracion', '/dashboard/seguridad',
                   '/dashboard/empleados', '/dashboard/turnos',
                   '/dashboard/canales', '/dashboard/incidencias',
                   '/dashboard/correcciones', '/dashboard/auditoria')
on conflict do nothing;

-- 3 × 'exportar': la evidencia que el patron debe poder exhibir.
insert into public.permisos_acciones (id_empresa, id_rol, id_submodulo, id_accion)
select null, r.id, sm.id, a.id
  from public.roles r
  cross join public.submodulos sm
  cross join public.acciones a
 where r.clave = 'superadmin' and r.id_empresa is null
   and a.clave = 'exportar'
   and sm.href in ('/dashboard/marcajes', '/dashboard/cortes', '/dashboard/auditoria')
on conflict do nothing;

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 3 · reglas_jornada 2026-2030
-- La reforma baja la jornada 48 -> 46 -> 44 -> 42 -> 40 h. Los nocturnos
-- bajan en la misma proporcion (7/8 de la diurna: 2880 x 7/8 = 2520), que es
-- el criterio del art. 60 de la LFT.
-- ⚠️ La ultima (2030) va con vigente_hasta NULL: es la VIGENTE. Las otras
-- cuatro se cierran el 31 de diciembre de su ano para que el EXCLUDE no las
-- vea traslapadas.
-- ⚠️ `where not exists`: reglas_jornada usa EXCLUDE, no UNIQUE, asi que no
-- admite `on conflict`. La idempotencia se consigue con la guarda.
-- ═══════════════════════════════════════════════════════════════════════════
insert into public.reglas_jornada (vigente_desde, vigente_hasta,
                                   jornada_max_diurna_min, jornada_max_nocturna_min,
                                   jornada_max_diaria_min, extra_max_semana_min,
                                   dias_descanso, fundamento)
select v.desde, v.hasta, v.diurna, v.nocturna, 720, v.extra, 1, v.fundamento
  from (values
    (date '2026-01-01', date '2026-12-31', 2880, 2520, 540,
     'Art. 61 LFT · reforma DOF 01-may-2026 · etapa 48 h'),
    (date '2027-01-01', date '2027-12-31', 2760, 2415, 600,
     'Art. 61 LFT · reforma DOF 01-may-2026 · etapa 46 h'),
    (date '2028-01-01', date '2028-12-31', 2640, 2310, 660,
     'Art. 61 LFT · reforma DOF 01-may-2026 · etapa 44 h'),
    (date '2029-01-01', date '2029-12-31', 2520, 2205, 720,
     'Art. 61 LFT · reforma DOF 01-may-2026 · etapa 42 h'),
    (date '2030-01-01', null,             2400, 2100, 720,
     'Art. 61 LFT · reforma DOF 01-may-2026 · etapa 40 h (definitiva)')
  ) as v(desde, hasta, diurna, nocturna, extra, fundamento)
 where not exists (select 1 from public.reglas_jornada r where r.vigente_desde = v.desde);

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOQUE 4 · Storage: 2 buckets privados y sus politicas
-- ⚠️ Los buckets son PRIVADOS: un acuerdo firmado o una nomina exportada en
-- un bucket publico es una fuga con URL adivinable. El acceso va por ruta
-- firmada, y el primer segmento de la ruta ES el id_empresa: es lo que usa
-- la politica para aislar.
-- ⚠️ storage.objects pertenece a supabase_storage_admin, pero `postgres`
-- SI puede crear politicas aqui (medido el 12 dic 2026). Las politicas de
-- storage se crean por SQL, no hace falta el dashboard.
-- ═══════════════════════════════════════════════════════════════════════════
insert into storage.buckets (id, name, public, file_size_limit)
values
  ('documentos',    'documentos',    false, 10485760),
  ('exportaciones', 'exportaciones', false, 52428800)
on conflict (id) do nothing;

-- ── documentos: cada inquilino en su carpeta ───────────────────────────────
drop policy if exists documentos_select on storage.objects;
create policy documentos_select on storage.objects
  for select to authenticated
  using (bucket_id = 'documentos'
         and (storage.foldername(name))[1] = public.obtener_empresa_usuario()::text);

drop policy if exists documentos_insert on storage.objects;
create policy documentos_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'documentos'
              and (storage.foldername(name))[1] = public.obtener_empresa_usuario()::text
              and public.tiene_permiso_accion('/dashboard/incidencias', 'editar'));

drop policy if exists documentos_update on storage.objects;
create policy documentos_update on storage.objects
  for update to authenticated
  using (bucket_id = 'documentos'
         and (storage.foldername(name))[1] = public.obtener_empresa_usuario()::text);

drop policy if exists documentos_delete on storage.objects;
create policy documentos_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'documentos'
         and (storage.foldername(name))[1] = public.obtener_empresa_usuario()::text
         and public.tiene_permiso_accion('/dashboard/incidencias', 'editar'));

-- ── exportaciones: el inquilino las ve; solo el sistema las escribe ────────
drop policy if exists exportaciones_select on storage.objects;
create policy exportaciones_select on storage.objects
  for select to authenticated
  using (bucket_id = 'exportaciones'
         and (storage.foldername(name))[1] = public.obtener_empresa_usuario()::text);

drop policy if exists exportaciones_insert on storage.objects;
create policy exportaciones_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'exportaciones'
              and (storage.foldername(name))[1] = public.obtener_empresa_usuario()::text
              and public.tiene_permiso_accion('/dashboard/cortes', 'exportar'));

drop policy if exists exportaciones_update on storage.objects;
create policy exportaciones_update on storage.objects
  for update to authenticated
  using (bucket_id = 'exportaciones'
         and (storage.foldername(name))[1] = public.obtener_empresa_usuario()::text);

drop policy if exists exportaciones_delete on storage.objects;
create policy exportaciones_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'exportaciones'
         and (storage.foldername(name))[1] = public.obtener_empresa_usuario()::text
         and public.tiene_permiso_accion('/dashboard/cortes', 'exportar'));
