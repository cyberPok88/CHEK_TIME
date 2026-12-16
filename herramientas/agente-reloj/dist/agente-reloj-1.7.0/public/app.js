/**
 * PORTAL DEL AGENTE LOCAL (Guía 1.7 — agente local).
 *
 * Wizard de 4 pasos sobre la API local de P5. Sin persistencia: la contraseña,
 * la URL y el token no se guardan en storage. El agente no consulta la nube.
 */

const $ = (id) => document.getElementById(id)

let dispositivo = null
let resultado = null

function limpiarError(elemento) {
  elemento.textContent = ""
  elemento.hidden = true
}

function mostrarError(elemento, mensaje) {
  elemento.textContent = mensaje
  elemento.hidden = false
}

function motivoLegible(motivo) {
  const motivos = {
    libre: "slot libre",
    ingesta_existente: "se reutilizó el slot de ingesta",
    mismo_host: "se reutilizó el slot del mismo host",
  }
  return motivos[motivo] || motivo || ""
}

function resumenSlots(slots) {
  if (!Array.isArray(slots) || slots.length === 0) return "Sin destinos."
  return slots
    .map((slot) => {
      const protocolo = slot.protocolType || "?"
      const estado = slot.url ? "destino configurado" : "vacío"
      return `slot ${slot.id}: ${protocolo} · ${estado}`
    })
    .join(" · ")
}

function agregarAviso(contenedor, tipo, texto) {
  const aviso = document.createElement("div")
  aviso.className = `aviso ${tipo}`
  aviso.textContent = texto
  contenedor.appendChild(aviso)
}

function mostrarPaso(numero) {
  for (let i = 1; i <= 4; i += 1) {
    const seccion = $(`paso-${i}`)
    if (seccion) seccion.hidden = i !== numero

    const indicador = document.querySelector(`[data-paso="${i}"]`)
    if (indicador) {
      indicador.classList.toggle("actual", i === numero)
      indicador.classList.toggle("hecho", i < numero)
      if (i === numero) indicador.setAttribute("aria-current", "step")
      else indicador.removeAttribute("aria-current")
    }
  }

  const titulo = $(`titulo-${numero}`)
  if (titulo) titulo.focus()
}

async function api(ruta, cuerpo) {
  let respuesta
  try {
    respuesta = await fetch(ruta, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cuerpo),
    })
  } catch {
    throw new Error("No se pudo hablar con el agente local. ¿Sigue abierta la ventana de consola?")
  }

  let datos = null
  try {
    datos = await respuesta.json()
  } catch {
    datos = null
  }

  if (!respuesta.ok) {
    throw new Error((datos && datos.error) || `El agente local respondió HTTP ${respuesta.status}.`)
  }
  return datos
}

function pintarIdentidad() {
  $("identidad-modelo").textContent = dispositivo.modelo || "—"
  $("identidad-serie").textContent = dispositivo.serieCompleta || "—"
  $("identidad-ns").textContent = dispositivo.ns || "—"
  $("identidad-firmware").textContent = dispositivo.firmware || "—"
  $("identidad-hora").textContent = dispositivo.hora || "—"
  $("identidad-zona").textContent = dispositivo.zona || "—"
  $("identidad-hosts").textContent = resumenSlots(dispositivo.httpHosts)

  const avisos = $("identidad-avisos")
  avisos.textContent = ""

  const destinos = Array.isArray(dispositivo.httpHosts) ? dispositivo.httpHosts : []
  if (destinos.some((slot) => Boolean(slot.url))) {
    agregarAviso(
      avisos,
      "warn",
      "Este reloj ya tiene un destino configurado. El agente reutilizará el slot de ingesta o del mismo host y conservará los demás slots.",
    )
  }

  if (
    typeof dispositivo.desfaseSegundos === "number" &&
    Math.abs(dispositivo.desfaseSegundos) > 120
  ) {
    const minutos = Math.round(Math.abs(dispositivo.desfaseSegundos) / 60)
    agregarAviso(
      avisos,
      "warn",
      `La hora del reloj difiere del equipo por ~${minutos} min. Revisa hora y zona; la corrección es el procedimiento de docs/reloj/02-configuracion-del-reloj.md. El agente no la escribe.`,
    )
  }
}

function pintarResultado() {
  const verificado = Boolean(resultado.verificado)
  $("resultado-estado").textContent = verificado ? "httpHosts verificado" : "Lectura de vuelta no verificada"
  $("resultado-estado").className = verificado ? "pill ok" : "pill warn"
  $("resultado-slot").textContent = resultado.slot || "—"
  $("resultado-motivo").textContent = motivoLegible(resultado.motivo)
  $("resultado-lectura").textContent = resumenSlots(resultado.httpHosts)
}

function iniciar() {
  $("form-conexion").addEventListener("submit", async (evento) => {
    evento.preventDefault()
    const boton = $("btn-conectar")
    const error = $("error-conexion")
    limpiarError(error)

    const ip = $("ip").value.trim()
    const usuario = $("usuario").value.trim()
    const contrasena = $("contrasena").value

    if (!ip || !usuario || !contrasena) {
      mostrarError(error, "Completa IP, usuario y contraseña.")
      return
    }

    boton.disabled = true
    boton.textContent = "Conectando…"
    try {
      const datos = await api("/api/conectar", { ip, usuario, contrasena })
      if (!datos || !datos.dispositivo) throw new Error("El agente local no devolvió la identidad del reloj.")
      dispositivo = datos.dispositivo
      $("contrasena").value = ""
      pintarIdentidad()
      mostrarPaso(2)
    } catch (fallo) {
      mostrarError(error, fallo.message || "No se pudo conectar con el reloj.")
    } finally {
      boton.disabled = false
      boton.textContent = "Conectar"
    }
  })

  $("btn-copiar-ns").addEventListener("click", async () => {
    const ns = dispositivo && dispositivo.ns
    if (!ns) return
    const boton = $("btn-copiar-ns")
    try {
      await navigator.clipboard.writeText(ns)
      boton.textContent = "Copiado"
      window.setTimeout(() => {
        boton.textContent = "Copiar NS"
      }, 1500)
    } catch {
      window.alert("No se pudo copiar el NS. Selecciónalo y cópialo a mano.")
    }
  })

  $("btn-continuar").addEventListener("click", () => {
    if (!dispositivo) return
    $("ns-reloj").textContent = dispositivo.ns || "—"
    limpiarError($("error-configuracion"))
    mostrarPaso(3)
  })

  $("form-configuracion").addEventListener("submit", async (evento) => {
    evento.preventDefault()
    const boton = $("btn-aplicar")
    const error = $("error-configuracion")
    limpiarError(error)

    const url = $("url-ingesta").value.trim()
    if (!url) {
      mostrarError(error, "Pega la URL de ingesta que muestra la app.")
      return
    }

    boton.disabled = true
    boton.textContent = "Aplicando…"
    try {
      const datos = await api("/api/aplicar", { urlIngesta: url })
      if (!datos || !datos.resultado) throw new Error("El agente local no devolvió el resultado de la aplicación.")
      resultado = datos.resultado
      $("url-ingesta").value = ""
      pintarResultado()
      mostrarPaso(4)
    } catch (fallo) {
      mostrarError(error, fallo.message || "No se pudo aplicar la configuración.")
    } finally {
      boton.disabled = false
      boton.textContent = "Aplicar configuración"
    }
  })

  $("btn-volver-conectar").addEventListener("click", () => {
    dispositivo = null
    resultado = null
    $("form-conexion").reset()
    $("contrasena").value = ""
    $("url-ingesta").value = ""
    $("identidad-avisos").textContent = ""
    $("cerrar-nota").hidden = true
    mostrarPaso(1)
  })

  $("btn-cerrar").addEventListener("click", () => {
    window.close()
    $("cerrar-nota").hidden = false
  })

  mostrarPaso(1)
}

document.addEventListener("DOMContentLoaded", iniciar)
