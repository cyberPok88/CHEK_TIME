import { ZONAS } from "@/lib/config/zonas"
import {
  APLICA_A,
  DIAS_SEMANA,
  PERIODOS_NOMINA,
  type ConfigCatalogo,
  type OpcionCampo,
} from "@/types/catalogos"

/**
 * EL REGISTRO DE CATÁLOGOS (Guía 1.0).
 *
 * ⭐ Este archivo ES el módulo. Los siete catálogos son datos: qué se lista, qué
 *    se captura y qué se puede hacer. La tabla, el formulario y las acciones leen
 *    de aquí y NO saben de qué catálogo se trata.
 *
 * ⭐ Por eso crecer no pide una pantalla nueva: un catálogo más es **una entrada
 *    más en este arreglo** (decisión M2 del mapa).
 *
 * ⚠️ `soloAlta` marca lo que NO se puede cambiar después de crear, y no es
 *    capricho: la `clave` de un centro es su identidad, y el `centro` de un área
 *    define el alcance de los datos. El RFC sí se puede corregir: una errata en
 *    el alta es un caso real, y la base impide duplicados.
 */

const ZONAS_OPCIONES: readonly OpcionCampo[] = ZONAS.map((zona) => ({
  valor: zona.valor,
  etiqueta: zona.etiqueta,
}))

export const CATALOGOS: readonly ConfigCatalogo[] = [
  // ── C1 · LA EMPRESA ────────────────────────────────────────────────────────
  {
    clave: "empresa",
    nombre: "Identidad",
    grupo: "empresa",
    modo: "formulario",
    tabla: "empresas",
    cuenta: "empresa",
    filaUnica: true,
    descripcion:
      "Los datos con los que la empresa aparece en sus documentos y en el SAT. Se edita aquí y no en el alta.",
    cita: "LFT · art. 804 (datos del patrón)",
    columnas: [],
    campos: [
      {
        nombre: "razon_social",
        etiqueta: "Razón social",
        tipo: "texto",
        requerido: true,
        ayuda: "Tal como está registrada ante el SAT.",
      },
      {
        nombre: "nombre_comercial",
        etiqueta: "Nombre comercial",
        tipo: "texto",
        ayuda: "El que ve el personal. Si lo dejas vacío se usa la razón social.",
      },
      {
        nombre: "rfc",
        etiqueta: "RFC",
        tipo: "texto",
        requerido: true,
        ayuda: "12 caracteres (moral) o 13 (física), sin guiones ni espacios.",
      },
      {
        nombre: "zona_horaria_default",
        etiqueta: "Zona horaria",
        tipo: "select",
        requerido: true,
        opciones: ZONAS_OPCIONES,
        ayuda: "La que heredan los centros nuevos. Cambiarla no mueve los marcajes ya hechos.",
      },
    ],
    permiteCrear: false,
    permiteEditar: true,
    permiteArchivar: false,
    permiteBorrar: false,
  },

  // ── C2 · LA EMPRESA · PARÁMETROS ───────────────────────────────────────────
  {
    clave: "parametros",
    nombre: "Parámetros",
    grupo: "empresa",
    modo: "formulario",
    tabla: "parametros_empresa",
    cuenta: "parametros",
    filaUnica: true,
    descripcion:
      "Lo que el motor usa para decidir si una checada llegó tarde o cuánto tiempo de comida se descuenta.",
    cita: "LFT · arts. 58–68",
    aviso:
      "Un cambio aquí afecta los cálculos que se hagan a partir de ahora. Los cortes ya cerrados no se mueven.",
    columnas: [],
    campos: [
      {
        nombre: "periodo_nomina",
        etiqueta: "Periodo de nómina",
        tipo: "select",
        requerido: true,
        opciones: PERIODOS_NOMINA,
      },
      {
        nombre: "dia_inicio_semana",
        etiqueta: "La semana empieza en",
        tipo: "select",
        requerido: true,
        opciones: DIAS_SEMANA,
        ayuda: "Con esto se agrupan las horas extra por semana.",
      },
      {
        nombre: "tolerancia_entrada_min",
        etiqueta: "Tolerancia de entrada (min)",
        tipo: "numero",
        requerido: true,
        min: 0,
        max: 60,
        ayuda: "Dentro de esta ventana la entrada no cuenta como retardo.",
      },
      {
        nombre: "tolerancia_salida_min",
        etiqueta: "Tolerancia de salida (min)",
        tipo: "numero",
        requerido: true,
        min: 0,
        max: 60,
      },
      {
        nombre: "minutos_comida",
        etiqueta: "Comida (min)",
        tipo: "numero",
        requerido: true,
        min: 0,
        max: 180,
        ayuda: "Se descuenta de la jornada. Si no hay comida, pon 0.",
      },
      {
        nombre: "conservacion_anios",
        etiqueta: "Conservar registros (años)",
        tipo: "numero",
        requerido: true,
        min: 1,
        max: 10,
        ayuda: "La ley pide al menos un año; el producto sugiere cinco.",
      },
      {
        nombre: "requiere_doble_firma_horas_extra",
        etiqueta: "Horas extra con doble firma",
        tipo: "switch",
        requerido: true,
        ayuda: "Si está encendido, aprobar horas extra pide una segunda autorización.",
      },
    ],
    permiteCrear: false,
    permiteEditar: true,
    permiteArchivar: false,
    permiteBorrar: false,
  },

  // ── C3 · SU ESTRUCTURA · CENTROS ───────────────────────────────────────────
  {
    clave: "centros",
    nombre: "Matriz y sucursales",
    grupo: "estructura",
    modo: "tabla",
    tabla: "centros_trabajo",
    cuenta: "centros",
    descripcion:
      "Dónde checa la gente: la matriz y sus sucursales. Cada una tiene su zona horaria y su horario: un marcaje en Tijuana no se calcula con la hora de Cancún.",
    cita: "LFT · art. 804 (centros de trabajo)",
    columnas: [
      { campo: "clave", etiqueta: "Clave", ancho: "12%" },
      { campo: "nombre", etiqueta: "Sucursal", ancho: "28%" },
      { campo: "zona_etiqueta", etiqueta: "Zona horaria", ancho: "24%" },
      { campo: "direccion", etiqueta: "Dirección", ancho: "24%" },
      { campo: "estado", etiqueta: "Estado", tipo: "pildora", ancho: "12%", alineacion: "der" },
    ],
    campos: [
      {
        nombre: "clave",
        etiqueta: "Clave",
        tipo: "texto",
        requerido: true,
        soloAlta: true,
        ayuda: "Corta y sin espacios (MATRIZ, NORTE). No se puede cambiar después.",
      },
      { nombre: "nombre", etiqueta: "Nombre", tipo: "texto", requerido: true },
      {
        nombre: "zona_horaria",
        etiqueta: "Zona horaria",
        tipo: "select",
        requerido: true,
        opciones: ZONAS_OPCIONES,
      },
      { nombre: "direccion", etiqueta: "Dirección", tipo: "texto" },
    ],
    permiteCrear: true,
    permiteEditar: true,
    permiteArchivar: true,
    permiteBorrar: false,
    accionPrincipal: { etiqueta: "Nueva sucursal" },
  },

  // ── C4 · SU ESTRUCTURA · ÁREAS ─────────────────────────────────────────────
  {
    clave: "areas",
    nombre: "Áreas",
    grupo: "estructura",
    modo: "tabla",
    tabla: "areas",
    cuenta: "areas",
    descripcion:
      "Las áreas de cada centro. Sin áreas, un rol con alcance «por área» no filtra nada: ve lo mismo que el centro entero.",
    cita: "0.9 · E6 (alcance de datos)",
    columnas: [
      { campo: "nombre", etiqueta: "Área", ancho: "42%" },
      { campo: "centro_nombre", etiqueta: "Centro", ancho: "30%" },
      { campo: "estado", etiqueta: "Estado", tipo: "pildora", ancho: "14%", alineacion: "der" },
    ],
    campos: [
      {
        nombre: "id_centro",
        etiqueta: "Centro",
        tipo: "select",
        requerido: true,
        soloAlta: true,
        ayuda: "Mover un área de centro cambiaría el alcance de quien la tiene asignada.",
      },
      { nombre: "nombre", etiqueta: "Nombre del área", tipo: "texto", requerido: true },
    ],
    permiteCrear: true,
    permiteEditar: true,
    permiteArchivar: true,
    permiteBorrar: false,
    accionPrincipal: { etiqueta: "Nueva área" },
  },

  // ── C5 · EL TIEMPO · DÍAS FESTIVOS ─────────────────────────────────────────
  {
    clave: "festivos",
    nombre: "Días festivos",
    grupo: "tiempo",
    modo: "tabla",
    tabla: "dias_festivos",
    cuenta: "festivos",
    descripcion:
      "Los días que no se trabajan. Si un festivo falta, el motor lo cuenta como falta injustificada.",
    cita: "LFT · art. 74",
    aviso:
      "Un festivo con centro vacío aplica a toda la empresa. Los de fecha ya pasada se pueden corregir; ningún corte cerrado se recalcula.",
    columnas: [
      { campo: "fecha", etiqueta: "Fecha", tipo: "fecha", ancho: "16%" },
      { campo: "nombre", etiqueta: "Festivo", ancho: "40%" },
      { campo: "centro_nombre", etiqueta: "Aplica a", ancho: "28%" },
      { campo: "es_oficial", etiqueta: "Oficial", tipo: "siNo", ancho: "16%", alineacion: "der" },
    ],
    campos: [
      { nombre: "fecha", etiqueta: "Fecha", tipo: "fecha", requerido: true },
      { nombre: "nombre", etiqueta: "Nombre", tipo: "texto", requerido: true },
      {
        nombre: "es_oficial",
        etiqueta: "Es oficial (LFT)",
        tipo: "switch",
        requerido: true,
        ayuda: "Apágalo para los acuerdos de la empresa que no son de ley.",
      },
      {
        nombre: "id_centro",
        etiqueta: "Centro",
        tipo: "select",
        opciones: [], // se llenan en el formulario con los centros reales
        ayuda: "Déjalo vacío para que aplique a toda la empresa.",
      },
    ],
    permiteCrear: true,
    permiteEditar: true,
    permiteArchivar: false,
    permiteBorrar: true,
    accionPrincipal: { etiqueta: "Nuevo festivo" },
  },

  // ── C6 · EL TIEMPO · MOTIVOS DE INCIDENCIA ─────────────────────────────────
  {
    clave: "motivos",
    nombre: "Motivos de incidencia",
    grupo: "tiempo",
    modo: "tabla",
    tabla: "motivos_incidencia",
    cuenta: "motivos",
    descripcion:
      "Lo que el supervisor elige cuando justifica un retardo o una ausencia. Sin este catálogo el motivo se escribe a mano y la misma empresa acaba con «Cita en el IMMS» y «Cita en el IMSS».",
    cita: "LFT · art. 132",
    aviso:
      "Los motivos con candado los usa el cálculo: no se borran, se archivan. Archivar deja de ofrecerlo en los formularios sin romper las incidencias viejas.",
    columnas: [
      { campo: "nombre", etiqueta: "Motivo", ancho: "34%" },
      { campo: "clave", etiqueta: "Clave", ancho: "22%" },
      { campo: "aplica_a", etiqueta: "Aplica a", tipo: "lista", ancho: "26%" },
      { campo: "estado", etiqueta: "Estado", tipo: "pildora", ancho: "18%", alineacion: "der" },
    ],
    campos: [
      {
        nombre: "clave",
        etiqueta: "Clave",
        tipo: "texto",
        requerido: true,
        soloAlta: true,
        ayuda: "Sin espacios (cita_medica). Es lo que el cálculo busca: no se puede cambiar.",
      },
      { nombre: "nombre", etiqueta: "Nombre", tipo: "texto", requerido: true },
      {
        nombre: "aplica_a",
        etiqueta: "Aplica a",
        tipo: "casillas",
        requerido: true,
        opciones: APLICA_A,
        ayuda: "Un mismo motivo puede servir para retardo y para falta.",
      },
      {
        nombre: "requiere_documento",
        etiqueta: "Pide documento",
        tipo: "switch",
        requerido: true,
      },
      {
        nombre: "afecta_horas_extra",
        etiqueta: "Afecta horas extra",
        tipo: "switch",
        requerido: true,
        ayuda: "Apagado, la justificación no cambia el cálculo de horas extra.",
      },
    ],
    permiteCrear: true,
    permiteEditar: true,
    permiteArchivar: true,
    permiteBorrar: true,
    accionPrincipal: { etiqueta: "Nuevo motivo" },
  },

  // ── C7 · EL TIEMPO · REGLAS DE JORNADA (sólo lectura) ──────────────────────
  {
    clave: "reglas",
    nombre: "Reglas de jornada",
    grupo: "tiempo",
    modo: "lectura",
    tabla: "reglas_jornada",
    cuenta: "reglas",
    descripcion:
      "Los máximos legales con los que se calcula la jornada. Se muestran —con su fundamento— para que cada quien sepa con qué ley se le calcula.",
    cita: "Art. 61 LFT · reforma DOF 01-may-2026",
    aviso:
      "Estas reglas no se editan desde la aplicación. Cambian por migración, con su fundamento en el Diario Oficial.",
    columnas: [
      { campo: "vigente_desde", etiqueta: "Desde", tipo: "fecha", ancho: "13%" },
      { campo: "jornada_max_diurna_min", etiqueta: "Diurna", tipo: "numero", ancho: "12%", alineacion: "der" },
      { campo: "jornada_max_nocturna_min", etiqueta: "Nocturna", tipo: "numero", ancho: "12%", alineacion: "der" },
      { campo: "jornada_max_diaria_min", etiqueta: "Diaria", tipo: "numero", ancho: "12%", alineacion: "der" },
      { campo: "extra_max_semana_min", etiqueta: "Extra/sem", tipo: "numero", ancho: "12%", alineacion: "der" },
      { campo: "fundamento", etiqueta: "Fundamento", ancho: "39%" },
    ],
    campos: [],
    permiteCrear: false,
    permiteEditar: false,
    permiteArchivar: false,
    permiteBorrar: false,
  },
]

/** El catálogo por su clave. La pantalla y las acciones lo buscan aquí. */
export function catalogo(clave: string): ConfigCatalogo | undefined {
  return CATALOGOS.find((config) => config.clave === clave)
}

/** Las opciones del select de centro que necesita `festivos` y `areas`. */
export function opcionesCentros(centros: readonly { id: string; nombre: string }[]): OpcionCampo[] {
  return centros.map((centro) => ({ valor: centro.id, etiqueta: centro.nombre }))
}
