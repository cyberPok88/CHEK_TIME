/**
 * XML DE httpHosts (Guía 1.7 — agente local).
 *
 * Lee HttpHostNotificationList, elige un slot reutilizable y construye la
 * lista completa conservando el bloque crudo de los demás slots.
 *
 * Sin dependencias: regex suficiente para el XML que devuelve el firmware
 * probado. No se usa para datos de empleados ni para el padrón.
 */

const SUBSCRIBE_EVENT =
  "<SubscribeEvent><heartbeat>30</heartbeat><eventMode>all</eventMode><EventList><Event><type>AccessControllerEvent</type><minorAlarm></minorAlarm><minorException></minorException><minorOperation></minorOperation><minorEvent></minorEvent><pictureURLType>binary</pictureURLType></Event></EventList></SubscribeEvent>"

function decodificarXml(texto) {
  return String(texto ?? "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&")
}

export function escaparXml(valor) {
  return String(valor ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
}

export function leerEtiqueta(xml, etiqueta) {
  const m = new RegExp(`<${etiqueta}>([\\s\\S]*?)</${etiqueta}>`).exec(String(xml ?? ""))
  return m ? decodificarXml(m[1].trim()) : null
}

/** Lista los slots con sus campos y su bloque crudo. */
export function parsearHttpHosts(xml) {
  const bloques = String(xml ?? "").match(/<HttpHostNotification\b[^>]*>[\s\S]*?<\/HttpHostNotification>/g) ?? []

  return bloques.map((bruto) => ({
    id: leerEtiqueta(bruto, "id") ?? "",
    url: leerEtiqueta(bruto, "url") ?? "",
    protocolType: leerEtiqueta(bruto, "protocolType") ?? "",
    hostName: leerEtiqueta(bruto, "hostName") ?? "",
    ipAddress: leerEtiqueta(bruto, "ipAddress") ?? "",
    portNo: leerEtiqueta(bruto, "portNo") ?? "",
    bruto,
  }))
}

/**
 * Elige el slot de la ingesta:
 *   1. un slot que ya apunte a /functions/v1/ingesta (rotación);
 *   2. un slot del mismo host de Supabase (configuración previa);
 *   3. un slot libre que no sea EHome (prefiere el de id mayor).
 */
export function elegirSlot(slots, hostDestino) {
  const host = String(hostDestino ?? "").trim().toLowerCase()

  const deIngesta = slots.find((slot) => /^\/functions\/v1\/ingesta(?:\?|$)/.test(slot.url))
  if (deIngesta) return { slot: deIngesta, motivo: "ingesta_existente" }

  const mismoHost = slots.find((slot) => slot.hostName && slot.hostName.toLowerCase() === host)
  if (mismoHost) return { slot: mismoHost, motivo: "mismo_host" }

  const libres = slots.filter((slot) => !slot.url && slot.protocolType.toUpperCase() !== "EHOME")
  if (libres.length > 0) return { slot: libres[libres.length - 1], motivo: "libre" }

  return null
}

/**
 * Construye la lista completa. El slot objetivo se normaliza; los demás se
 * copian con su bloque crudo. No se agregan ni eliminan slots.
 */
export function construirHttpHosts({ slots, idObjetivo, urlRelativa, hostName, portNo = 443 }) {
  const objetivo = slots.find((slot) => slot.id === idObjetivo)
  if (!objetivo) throw new Error(`El slot ${idObjetivo} ya no está en la config del reloj.`)

  const bloqueObjetivo = [
    "<HttpHostNotification>",
    `<id>${escaparXml(idObjetivo)}</id>`,
    `<url>${escaparXml(urlRelativa)}</url>`,
    "<protocolType>HTTPS</protocolType>",
    "<parameterFormatType>JSON</parameterFormatType>",
    "<addressingFormatType>hostname</addressingFormatType>",
    `<hostName>${escaparXml(hostName)}</hostName>`,
    `<portNo>${Number(portNo)}</portNo>`,
    "<httpAuthenticationMethod>none</httpAuthenticationMethod>",
    SUBSCRIBE_EVENT,
    "</HttpHostNotification>",
  ].join("")

  const bloques = slots.map((slot) => (slot.id === idObjetivo ? bloqueObjetivo : slot.bruto))

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<HttpHostNotificationList version="2.0" xmlns="http://www.isapi.org/ver20/XMLSchema">',
    ...bloques,
    "</HttpHostNotificationList>",
  ].join("\n")
}
