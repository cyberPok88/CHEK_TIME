# Agente de reloj local — Guía 1.7

Herramienta **local** para que el técnico configure el empuje de un reloj Hikvision a la ingesta. No es una pantalla de la app, no se descarga desde la app y **no llama a Supabase**.

## Requisitos

- Windows 10/11 para `iniciar.cmd` (los `.mjs` también corren en macOS/Linux con Node).
- **Node.js 18 o superior** (`node --version`). No hace falta `npm install`.
- El equipo en la misma LAN del reloj y acceso HTTP al puerto 80 (ISAPI).
- Usuario administrador del reloj y su contraseña.

## Cómo se ejecuta

1. Descomprime la entrega interna en una carpeta local.
2. Haz doble clic en **`iniciar.cmd`**.
3. El servidor elige un puerto libre en `127.0.0.1`, imprime la URL y abre el navegador.
4. El agente escucha **solo** en `127.0.0.1`. Cierra la ventana de consola para detenerlo.

También se puede ejecutar con:

```powershell
node servidor.mjs
```

Opcional: `AGENTE_NO_ABRIR=1` evita abrir el navegador y `AGENTE_PUERTO=8791` fija el puerto para una prueba local.

## Los 4 pasos

1. **Conexión.** IP del reloj, usuario admin y contraseña. El agente autentica con ISAPI Digest y lee `deviceInfo`, hora/zona y `httpHosts`. No lee eventos, padrón ni huellas.
2. **Identidad.** Muestra modelo, serie completa, **NS corto**, firmware, hora/zona y los destinos actuales. Copia el **NS** con el botón y captúralo en la app (`Dispositivos → Nuevo dispositivo`). La app crea el canal y muestra la URL con token.
3. **Configuración.** Pega la URL de ingesta que muestra la app. **Compara a ojo el NS de la app con el NS del reloj**; el agente no recibe el NS del admin. Si el reloj ya tiene un destino, el agente reutiliza el slot de ingesta o del mismo host y conserva los demás. Aplica y lee de vuelta.
4. **Resultado.** Muestra el slot usado y la lectura de vuelta. La entrega se confirma en la app: “En línea” (latido cada 30 s) o una checada de prueba. El agente no consulta Supabase.

## Seguridad y límites

- Escucha en **127.0.0.1**; no se publica en la LAN.
- La contraseña vive en la memoria del servidor local; no se guarda en disco, no se responde al navegador y no se envía a Supabase. El portal no usa `localStorage` ni `sessionStorage`.
- La URL con token se muestra una vez en la app. Si se pierde, se rota el token; no hay forma de recuperarlo.
- El agente **no** escribe la hora/zona. Si la hora/zona está mal, corrige con el procedimiento de `docs/reloj/02-configuracion-del-reloj.md` (en el repo de la app).
- Solo relojes Hikvision con ISAPI; solo configura `httpHosts`; no toca `UserInfo`, huellas, rostros ni padrón.
- El agente no confirma la entrega en Supabase; la verificación de punta a punta es el latido o una checada en la app.
- La URL de ingesta debe ser `https`, apuntar a `/functions/v1/ingesta` y traer `token`; puerto 443.
- No borra dispositivos ni desarchiva: eso es de la app y sigue las reglas de la 1.7.

## Empaquetado (equipo interno)

Desde la carpeta del agente, en PowerShell:

```powershell
.\empaquetar.ps1 -Version "1.7.0"
```

Genera `dist\agente-reloj-1.7.0\` y `dist\agente-reloj-1.7.0.zip`. El zip contiene el servidor, los módulos, `public/`, `iniciar.cmd` y este README; **no** contiene la app ni `empaquetar.ps1`. La distribución es interna del equipo técnico; la app no lo publica ni lo descarga.

## Problemas comunes

| Síntoma | Qué revisar |
|:--|:--|
| “No se encontro Node.js” | Instala Node.js 18+ y vuelve a abrir `iniciar.cmd`. |
| No conecta al reloj | IP correcta, misma LAN, puerto 80/ISAPI accesible y usuario admin. |
| “Usuario o contraseña incorrectos” | Credenciales del reloj; no es la contraseña de la app. |
| “No hay un slot libre…” | Los dos destinos del reloj están ocupados por otras integraciones; libera uno y reintenta. |
| “La lectura de vuelta no coincide…” | Revisa `httpHosts` en el reloj y reintenta; no des la entrega por buena. |
| El navegador no abrió | Usa la URL impresa en la consola o ejecuta con `AGENTE_NO_ABRIR=0`. |