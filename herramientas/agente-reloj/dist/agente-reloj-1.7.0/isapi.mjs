/**
 * CLIENTE ISAPI DEL RELOJ (Guía 1.7 — agente local).
 *
 * Digest MD5; deviceInfo, time, httpHosts; escritura de httpHosts; verificación
 * por lectura de vuelta. No Supabase, no padrón, no huellas, no System/time PUT.
 */

import { createHash, randomBytes } from "node:crypto"
import { request as httpRequest } from "node:http"

import { construirHttpHosts, elegirSlot, leerEtiqueta, parsearHttpHosts } from "./xml.mjs"

const MD5 = (texto) => createHash("md5").update(texto, "utf8").digest("hex")

function errorConEstado(mensaje, status) {
  const error = new Error(mensaje)
  error.status = status
  return error
}

function redactarToken(url) {
  return String(url ?? "").replace(/([?&]token=)[^&]*/gi, "$1••••")
}

function resumenSlots(slots) {
  return slots.map((slot) => ({
    id: slot.id,
    url: redactarToken(slot.url),
    protocolType: slot.protocolType,
    hostName: slot.hostName,
    ipAddress: slot.ipAddress,
    portNo: slot.portNo,
  }))
}

function derivarNs(serie) {
  const limpia = String(serie ?? "").trim().toUpperCase()
  return limpia.length > 9 ? limpia.slice(-9) : limpia
}

function desfaseLocalSegundos(localTime) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/.exec(String(localTime ?? ""))
  if (!m) return null
  const localComoPc = new Date(
    Number(m[1]),
    Number(m[2]) - 1,
    Number(m[3]),
    Number(m[4]),
    Number(m[5]),
    Number(m[6]),
  ).getTime()
  return Math.round((localComoPc - Date.now()) / 1000)
}

/** Valida la URL que muestra la app. Lanza un error de entrada (status 400). */
export function validarUrlIngesta(valor) {
  let url
  try {
    url = new URL(String(valor ?? "").trim())
  } catch {
    throw errorConEstado("La URL de ingesta no es válida. Debe ser https://<host>/functions/v1/ingesta?token=…", 400)
  }

  if (url.protocol !== "https:") {
    throw errorConEstado("La URL de ingesta debe usar https.", 400)
  }
  if (url.username || url.password) {
    throw errorConEstado("La URL de ingesta no debe incluir usuario ni contraseña.", 400)
  }
  if (url.pathname !== "/functions/v1/ingesta") {
    throw errorConEstado("La URL debe apuntar exactamente a /functions/v1/ingesta.", 400)
  }

  const token = url.searchParams.get("token")
  if (!token || !token.trim()) {
    throw errorConEstado("La URL de ingesta no trae token.", 400)
  }
  if (!url.hostname) {
    throw errorConEstado("La URL de ingesta no trae host.", 400)
  }
  if (url.port && url.port !== "443") {
    throw errorConEstado("La URL de ingesta debe usar el puerto 443 (HTTPS).", 400)
  }

  return {
    urlRelativa: `${url.pathname}${url.search}`,
    host: url.hostname,
    puerto: 443,
  }
}

export function crearClienteIsapi({ host, usuario, contrasena, puerto = 80, timeoutMs = 10000 }) {
  let sesion = null
  let contador = 0

  function parsearChallenge(cabecera) {
    const campos = {}
    for (const m of String(cabecera ?? "").matchAll(/(\w+)=(?:"([^"]*)"|([^,\s]+))/g)) {
      campos[m[1].toLowerCase()] = m[2] !== undefined ? m[2] : m[3]
    }

    return {
      realm: campos.realm,
      nonce: campos.nonce,
      opaque: campos.opaque,
      qop: campos.qop ? (String(campos.qop).split(",")[0].trim() === "auth" ? "auth" : null) : null,
    }
  }

  function cabeceraDigest(metodo, ruta) {
    const { realm, nonce, opaque, qop } = sesion
    const ha1 = MD5(`${usuario}:${realm}:${contrasena}`)
    const ha2 = MD5(`${metodo}:${ruta}`)
    const nc = String(++contador).padStart(8, "0")
    const cnonce = randomBytes(8).toString("hex")
    const respuesta = qop
      ? MD5(`${ha1}:${nonce}:${nc}:${cnonce}:${qop}:${ha2}`)
      : MD5(`${ha1}:${nonce}:${ha2}`)

    const partes = [
      `username="${usuario}"`,
      `realm="${realm}"`,
      `nonce="${nonce}"`,
      `uri="${ruta}"`,
      `response="${respuesta}"`,
    ]
    if (qop) partes.push(`qop=${qop}`, `nc=${nc}`, `cnonce="${cnonce}"`)
    if (opaque) partes.push(`opaque="${opaque}"`)
    return `Digest ${partes.join(", ")}`
  }

  function unaPeticion(metodo, ruta, cuerpo, tipoContenido, autenticada) {
    return new Promise((resolve, reject) => {
      const cabeceras = { Accept: "*/*" }
      if (autenticada) cabeceras.Authorization = cabeceraDigest(metodo, ruta)
      if (cuerpo) {
        cabeceras["Content-Type"] = tipoContenido
        cabeceras["Content-Length"] = Buffer.byteLength(cuerpo)
      }

      const req = httpRequest({ host, port: puerto, method: metodo, path: ruta, headers: cabeceras }, (res) => {
        const trozos = []
        res.on("data", (trozo) => trozos.push(trozo))
        res.on("end", () =>
          resolve({
            estado: res.statusCode,
            cabeceras: res.headers,
            texto: Buffer.concat(trozos).toString("utf8"),
          }),
        )
      })

      req.on("error", (error) => {
        if (error.code === "ECONNREFUSED") {
          reject(new Error(`No se pudo conectar al reloj en ${host}:${puerto}. ¿Está encendido y en la misma red?`))
          return
        }
        reject(new Error(`Error de red al hablar con el reloj: ${error.message}`))
      })
      req.setTimeout(timeoutMs, () => req.destroy(new Error("El reloj no respondió a tiempo.")))
      if (cuerpo) req.write(cuerpo)
      req.end()
    })
  }

  /**
   * Petición con renegociación: el nonce de este firmware dura pocas peticiones.
   * Ante 401 se pide un reto nuevo y se reintenta una sola vez.
   */
  async function pedirDigest(metodo, ruta, cuerpo = null, tipoContenido = "application/json") {
    if (sesion) {
      const r = await unaPeticion(metodo, ruta, cuerpo, tipoContenido, true)
      if (r.estado !== 401) return r
    }

    const reto = await unaPeticion(metodo, ruta, cuerpo, tipoContenido, false)
    if (reto.estado !== 401) return reto

    sesion = parsearChallenge(reto.cabeceras["www-authenticate"] || "")
    if (!sesion.realm || !sesion.nonce) {
      throw new Error("El reloj no devolvió un reto Digest válido.")
    }

    contador = 0
    const r = await unaPeticion(metodo, ruta, cuerpo, tipoContenido, true)
    if (r.estado === 401) throw new Error("Usuario o contraseña incorrectos.")
    return r
  }

  async function pedirTexto(metodo, ruta, cuerpo = null, tipoContenido = "application/json") {
    const r = await pedirDigest(metodo, ruta, cuerpo, tipoContenido)
    if (r.estado === 200) return r.texto
    if (r.estado === 401) throw new Error("Usuario o contraseña incorrectos.")
    if (r.estado === 403) throw new Error("El usuario no tiene permiso ISAPI en este reloj.")
    if (r.estado === 404) throw new Error(`El reloj no reconoce el endpoint ${ruta}.`)
    throw new Error(`El reloj respondió HTTP ${r.estado} en ${ruta}.`)
  }

  async function leerDeviceInfo() {
    const texto = await pedirTexto("GET", "/ISAPI/System/deviceInfo")
    const serieCompleta = leerEtiqueta(texto, "serialNumber") ?? ""
    if (!serieCompleta) throw new Error("El reloj no devolvió la serie completa (deviceInfo.serialNumber).")

    const serieCorta = leerEtiqueta(texto, "shortSerialNumber") ?? leerEtiqueta(texto, "subSerialNumber")
    const ns = (serieCorta || derivarNs(serieCompleta)).trim().toUpperCase()
    if (!ns) throw new Error("El reloj no devolvió un NS corto utilizable.")

    const firmware = [leerEtiqueta(texto, "firmwareVersion"), leerEtiqueta(texto, "firmwareReleasedDate")]
      .filter(Boolean)
      .join(" ")

    return {
      modelo: leerEtiqueta(texto, "model") ?? "",
      serieCompleta,
      ns,
      firmware,
    }
  }

  async function leerHora() {
    const texto = await pedirTexto("GET", "/ISAPI/System/time")
    const hora = leerEtiqueta(texto, "localTime")
    const zona = leerEtiqueta(texto, "timeZone")
    const modoHora = leerEtiqueta(texto, "timeMode")

    return {
      hora,
      zona,
      modoHora,
      desfaseSegundos: desfaseLocalSegundos(hora),
    }
  }

  async function leerHttpHosts() {
    const xml = await pedirTexto("GET", "/ISAPI/Event/notification/httpHosts")
    const slots = parsearHttpHosts(xml)
    if (slots.length === 0) throw new Error("El reloj no devolvió destinos httpHosts.")
    return { xml, slots }
  }

  async function escribirHttpHosts(xml) {
    return pedirTexto("PUT", "/ISAPI/Event/notification/httpHosts", xml, "application/xml")
  }

  /**
   * Identidad + hora + destinos actuales. No lee eventos ni padrón. La URL de
   * los destinos se resume con el token redactado.
   */
  async function leerDispositivo() {
    const device = await leerDeviceInfo()
    const time = await leerHora()
    const hosts = await leerHttpHosts()

    return {
      modelo: device.modelo,
      serieCompleta: device.serieCompleta,
      ns: device.ns,
      firmware: device.firmware,
      hora: time.hora,
      zona: time.zona,
      desfaseSegundos: time.desfaseSegundos,
      httpHosts: resumenSlots(hosts.slots),
    }
  }

  /**
   * Lee la config viva, elige el slot (ingesta/mismo host/libre), conserva los
   * demás, hace PUT, lee de vuelta y verifica el slot objetivo.
   */
  async function aplicarConfiguracion(urlIngesta) {
    const config = validarUrlIngesta(urlIngesta)
    const actual = await leerHttpHosts()
    const eleccion = elegirSlot(actual.slots, config.host)

    if (!eleccion) {
      throw errorConEstado(
        "No hay un slot libre para la ingesta: los dos destinos del reloj están ocupados por otras integraciones. Libera uno y vuelve a intentar.",
        409,
      )
    }

    const xml = construirHttpHosts({
      slots: actual.slots,
      idObjetivo: eleccion.slot.id,
      urlRelativa: config.urlRelativa,
      hostName: config.host,
      portNo: config.puerto,
    })

    await escribirHttpHosts(xml)

    const despues = await leerHttpHosts()
    const aplicado = despues.slots.find((slot) => slot.id === eleccion.slot.id)
    const verificado = Boolean(
      aplicado &&
        aplicado.url === config.urlRelativa &&
        aplicado.protocolType.toUpperCase() === "HTTPS" &&
        aplicado.hostName.toLowerCase() === config.host.toLowerCase() &&
        String(aplicado.portNo) === String(config.puerto),
    )

    if (!verificado) {
      throw errorConEstado(
        "El reloj respondió al PUT, pero la lectura de vuelta no coincide con la URL nueva. Revisa httpHosts antes de dar la entrega por buena.",
        502,
      )
    }

    return {
      slot: eleccion.slot.id,
      motivo: eleccion.motivo,
      verificado: true,
      httpHosts: resumenSlots(despues.slots),
    }
  }

  return {
    pedirDigest,
    leerDeviceInfo,
    leerHora,
    leerHttpHosts,
    escribirHttpHosts,
    leerDispositivo,
    aplicarConfiguracion,
  }
}
