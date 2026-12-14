Continuamos ChekTime (SaaS mexicano de control de asistencia, LFT) en C:\Users\pokdev\Documents\CHACADOR_WEB.
Next.js 16 + React 19 + TS strict + Tailwind 3 + Supabase. Multi-empresa.

## ANTES DE ESCRIBIR UNA LÍNEA

1. Lee la memoria: mem_search "RETOMA 0.10 Roles" en el proyecto `chacador_web` y mem_context.
   Ahí está el estado exacto, los números de los gates y los pendientes.
2. Lee, en este orden, y no de memoria:
   - GUIAS/10/GUIA_0_10_Parte0_V1.md        (panorama, 15 decisiones, 9 aserciones de VF)
   - GUIAS/10/ANATOMIA_CRUD_Roles.md        (superficies, componentes, seccionado, 5 partes)
   - GUIAS/10/GUIA_0_10_Parte2_V1.md        (la última escrita: formato y contratos vigentes)
   - GUIAS/10/docs/bd-0.10.md               (el esquema REAL: M8-M11 ya aplicados)
   - DOCS/MAPAS/MAPA_MODULO_ROLES.md        (las 15 decisiones cerradas)
   - DOCS/design/roles/01-permisos.html     (mockup APROBADO: hornear sus medidas, no citarlo)
   No leas GUIAS/SOLO_BASE/10 (306 KB de referencia): ya está digerido en el mapa y el contexto.

## ESTADO (medido, no supuesto)

- Guía 0.9 (CRUD Usuarios): COMPLETA y cerrada, con su doc alineada.
- Guía 0.10 (Roles y permisos): Fases 0-3 hechas y las Partes 1 y 2 IMPLEMENTADAS.
- Gates actuales: tsc 0 · fidelidad 120 idénticos / 0 DIFERENTES / 0 SIN_ARCHIVO ·
  mojibake 5 · verificar-usuarios 13 OK · build verde · verificar-shell 55 OK · verificar-kit 6 OK.
- BD: M8 roles.descripcion + índice único (id_empresa, lower(clave)) · M9 guardar_permisos_rol(text,jsonb)
  SECURITY DEFINER · M10 fn_permisos_rol(text) · M11 grants. Verificado 8/8 por comportamiento.
  Base: nav 42 · acc 117 · 5 roles (2 blindados) · 3 editables.
- Ya existe en código: types/roles.ts · validaciones/roles.ts · actions/roles.ts (3 lecturas:
  cargarPantallaRoles, listarRoles, obtenerMatrizRol) · filtros-roles.tsx · columnas-roles.tsx ·
  panel-roles.tsx · pantalla-seguridad.tsx (3 pestañas; sustituyó a pantalla-usuarios.tsx) ·
  page.tsx (2 loaders en Promise.all) · casilla.tsx · panel-permisos.tsx (SÓLO LECTURA).

## TU TAREA AHORA: la Parte 3 (Crear)

Escribe GUIAS/10/GUIA_0_10_Parte3_V1.md con el formato exacto de GUIA_0_10_Parte2_V1.md
(anatomía v3: Función/Origen/Destino/Si lo modificas · MEDIDAS QUE HORNEA · DECISIONES DE DISEÑO ·
$content con el ARCHIVO COMPLETO · FINGERPRINT · RESUMEN).

Bloques:
1. src/lib/actions/roles.ts  — REEMPLAZO: añade crearRol(entrada: unknown) → ResultadoDatos<RolLista>.
   Zod con rolCrearSchema. id_empresa SIEMPRE de la sesión, nunca del formulario.
   es_sistema=false, es_editable=true. Si la clave ya existe en la empresa, mensaje claro.
   No toca la matriz (crear con permisos es Duplicar, Parte 5). Conserva las 3 lecturas.
2. src/components/seguridad/modal-rol.tsx — NUEVO: los 4 campos (nombre, clave sólo en el alta,
   descripción obligatoria, alcance_datos con default "todos"). Marco propio de modal: el kit NO
   tiene Sheet/Modal base ni Select/Textarea — cópialo de ficha-usuario.tsx / modal-cambiar-rol.tsx.
3. src/components/seguridad/panel-roles.tsx — REEMPLAZO: conecta el enchufe de "Nuevo rol"
   (state modalRol + crearRol + router.refresh()) y useRegistrarAcciones para encender el botón
   de la barra del Shell. Los otros enchufes de fila siguen con su // Parte N.

DEFINICIÓN DE HECHO de la Parte 3: crear "Gerencia Comercial" desde la interfaz, verla en la tabla
con píldora Propio y 0 cuentas, y que el botón de la barra se apague solo al cerrar el modal.

## CÓMO SE TRABAJA AQUÍ (reglas del dueño)

- TODO en el hilo principal. NADA de subagentes: tardan 3-5x más y el dueño lo pidió explícito.
- Cadencia: escribir la guía → implementar → medir → si algo falla, actualizar-guia.
  Skills: crear-guia-crud (redacta) · implementar-guia-v6 (ejecuta) · actualizar-guia (corrige).
  Ninguna skill exige subagentes; la delegación fue un error de la sesión anterior.
- Las guías son AUTOCONTENIDAS: el SQL vive en GUIAS/{NN}/docs/bd-{x}.md y se aplica antes del código.
- $content = el archivo COMPLETO, nunca un fragmento. Ninguna línea dentro puede empezar con '@.
- Implementar: node %TEMP%\implementar-07.mjs GUIAS/10/GUIA_0_10_ParteN_V1.md
  (escribe los $content; un Remove-Item de rename hay que ejecutarlo aparte).
- NUNCA editar los .md de GUIAS/ con Get-Content/Set-Content de PowerShell: escriben mojibake.
  Usa el tool de archivos o node.

## TRAMPAS YA PAGADAS (no las repitas)

- npx tsc --noEmit | Select-Object devuelve 0 AUNQUE FALLE. Corre el gate SIN tubería.
- El kit real es: src/components/ui = button, input, label, spinner. NO hay Sheet/Select/Switch/
  Checkbox/Textarea/Modal. Los filtros viven en data-table/filtros/. Pildora está en
  data-table/celdas/pildora.tsx. Spinner sólo declara className. PROHIBIDO inventar props:
  lee el componente antes de usarlo.
- AlcanceDatos se importa de @/types/auth (en @/types/usuarios NO se re-exporta).
- RLS: escribir la matriz exige `editar` en /dashboard/seguridad (no crear ni borrar). La UI se
  alinea a la política.
- permisos_navegacion/permisos_acciones son EAV con id_submodulo/id_accion (uuid), no href/accion.
- submodulos agrupa por id_modulo (tabla modulos); no existe `espacio`. Ofrece las 13 rutas,
  también las planificado: filtrar por estado_desarrollo dejaría 1 fila.
- Los acentos importan y todo el texto va en español de México. Nada de lorem.

## AL CERRAR LAS PARTES 4 Y 5 (no antes)

actualizar-guia: ESQUEMA_BD.md, BITACORA_TECNICA.md, GUIAS/09/docs/conexiones.md (E2 ✅),
Parte 0 de la 0.10, y la VF de las 9 aserciones. La promoción de ruta NO aplica:
/dashboard/seguridad ya está disponible desde la 0.9.

Empieza leyendo lo indicado y dime el plan de la Parte 3 en cinco líneas antes de escribir.
