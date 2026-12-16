/**
 * SERVIDOR LOCAL DEL AGENTE (Guía 1.7 — agente local).
 *
 * Escucha SOLO en 127.0.0.1. Sirve el portal de public/ y expone:
 *   POST /api/conectar  -> lee el reloj y guarda la sesión en memoria
 *   POST /api/aplicar   -> valida la URL, lee httpHosts, elige slot, PUT y GET
 *
 * No hay persistencia, no hay Supabase, no hay build de Next.
 */

import { exec } from "node:child_process"
import { createServer } from "node:http"
import { readFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

import { crearClienteIsapi } from "./isapi.mjs"

const AQUI = dirname(fileURLToPath(import.meta.url))
const PUBLICO = join(AQUI, "public")
const HOST_LOCAL = "127.0.0.1"
const MAX_CUERPO = 1024 * 1024

const ARCHIVOS = new Map([
  ["/", "index.html"],
  ["/index.html", "index.html"],
  ["/app.js", "app.js"],
  ["/estilos.css", "estilos.css"],
])

const TIPOS = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
}

let sesion = null

function errorConEstado(mensaje, status) {
  const error = new Error(mensaje)
  error.status = status
  return error
}

function esIpV4(valor) {
  const partes = String(valor ?? "").trim().split(".")
  if (partes.length !== 4) return false
  return partes.every((parte) => /^\d{1,3}$/.test(parte) && Number(parte) >= 0 && Number(parte) <= 255)
}

function responderJson(res, status, cuerpo) {
  const texto = JSON.stringify(cuerpo)
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(texto),
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  })
  res.end(texto)
}

function leerJson(req) {
  return new Promise((resolve, reject) => {
    const tipo = String(req.headers["content-type"] || "")
    if (!tipo.toLowerCase().includes("application/json")) {
      reject(errorConEstado("El cuerpo debe ser application/json.", 400))
      return
    }

    const trozos = []
    let bytes = 0

    req.on("data", (trozo) => {
      bytes += trozo.length
      if (bytes > MAX_CUERPO) {
        reject(errorConEstado("El cuerpo es demasiado grande.", 413))
        req.destroy()
        return
      }
      trozos.push(trozo)
    })
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(trozos).toString("utf8") || "{}"))
      } catch {
        reject(errorConEstado("El cuerpo no es JSON válido.", 400))
      }
    })
    req.on("error", (error) => reject(new Error(`No se pudo leer el cuerpo: ${error.message}`)))
  })
}

async function conectar(req, res) {
  const datos = await leerJson(req)
  const ip = String(datos.ip ?? "").trim()
  const usuario = String(datos.usuario ?? "").trim()
  const contrasena = String(datos.contrasena ?? "")

  if (!esIpV4(ip)) throw errorConEstado("Escribe una IP válida del reloj (por ejemplo 192.168.0.217).", 400)
  if (!usuario) throw errorConEstado("Falta el usuario admin del reloj.", 400)
  if (!contrasena) throw errorConEstado("Falta la contraseña del usuario admin.", 400)

  // Si el intento falla, no se puede seguir aplicando contra la conexión vieja.
  sesion = null

  const cliente = crearClienteIsapi({ host: ip, usuario, contrasena })
  const dispositivo = await cliente.leerDispositivo()

  sesion = { cliente }
  responderJson(res, 200, { dispositivo })
}

async function aplicar(req, res) {
  const datos = await leerJson(req)
  const urlIngesta = String(datos.urlIngesta ?? "").trim()

  if (!sesion) throw errorConEstado("Primero conéctate con el reloj en el paso Conexión.", 400)
  if (!urlIngesta) throw errorConEstado("Pega la URL de ingesta que muestra la app.", 400)

  const resultado = await sesion.cliente.aplicarConfiguracion(urlIngesta)
  responderJson(res, 200, { resultado })
}

async function servirArchivo(req, res, pathname) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    throw errorConEstado("Método no permitido.", 405)
  }

  if (pathname === "/favicon.ico") {
    res.writeHead(204, { "Cache-Control": "no-store" })
    res.end()
    return
  }

  const archivo = ARCHIVOS.get(pathname)
  if (!archivo) throw errorConEstado("No encontrado.", 404)

  let contenido
  try {
    contenido = await readFile(join(PUBLICO, archivo))
  } catch {
    throw errorConEstado("El portal local no está completo: falta public/" + archivo, 404)
  }

  const extension = archivo.slice(archivo.lastIndexOf("."))
  res.writeHead(200, {
    "Content-Type": TIPOS[extension] || "application/octet-stream",
    "Content-Length": contenido.length,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  })
  if (req.method === "HEAD") {
    res.end()
    return
  }
  res.end(contenido)
}

function abrirNavegador(url) {
  if (process.env.AGENTE_NO_ABRIR === "1") return

  const comando =
    process.platform === "win32"
      ? `start "" "${url}"`
      : process.platform === "darwin"
        ? `open "${url}"`
        : `xdg-open "${url}"`

  exec(comando, () => {
    /* Si no hay navegador, la URL se imprime en la consola. */
  })
}

const servidor = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", `http://${HOST_LOCAL}`)
    const pathname = url.pathname

    if (pathname === "/api/conectar") {
      if (req.method !== "POST") throw errorConEstado("Método no permitido.", 405)
      await conectar(req, res)
      return
    }

    if (pathname === "/api/aplicar") {
      if (req.method !== "POST") throw errorConEstado("Método no permitido.", 405)
      await aplicar(req, res)
      return
    }

    if (pathname.startsWith("/api/")) throw errorConEstado("Ruta local no encontrada.", 404)

    await servirArchivo(req, res, pathname)
  } catch (error) {
    if (res.headersSent) {
      res.end()
      return
    }
    const status = Number(error.status) || 502
    responderJson(res, status, { error: error.message || "No se pudo completar la petición." })
  }
})

const puertoPedido = process.env.AGENTE_PUERTO ? Number(process.env.AGENTE_PUERTO) : 0

servidor.listen(Number.isFinite(puertoPedido) ? puertoPedido : 0, HOST_LOCAL, () => {
  const direccion = servidor.address()
  const puerto = typeof direccion === "object" && direccion ? direccion.port : puertoPedido
  const url = `http://${HOST_LOCAL}:${puerto}/`

  console.log("")
  console.log("Agente de reloj local — Guía 1.7")
  console.log(`Portal: ${url}`)
  console.log("Escucha SOLO en 127.0.0.1. Cierra esta ventana para terminar.")
  console.log("")
  abrirNavegador(url)
})

servidor.on("error", (error) => {
  console.error("No se pudo iniciar el agente:", error.message)
  process.exitCode = 1
})
