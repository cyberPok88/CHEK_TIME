# Sonda ISAPI contra el reloj checador de la red local.
# Solo LECTURA: GET de informacion y busquedas (Search / AcsEvent).
param(
  [string]$Ip = '192.168.0.217',
  [string]$Usuario = 'admin',
  [string]$Contrasena = 'Ad.min881#',
  [string]$Prefijo = 'http://'
)

$ErrorActionPreference = 'Continue'
$base = "$Prefijo$Ip"
$salida = Join-Path $PSScriptRoot 'salida'
New-Item -ItemType Directory -Force -Path $salida | Out-Null

function Pedir {
  param([string]$ruta, [string]$metodo = 'GET', [string]$cuerpo = '', [string]$extra = '')
  $archivo = Join-Path $salida (($ruta -replace '[^A-Za-z0-9]', '_') + '.txt')
  $peticion = @('-sS', '--digest', '-u', "${Usuario}:${Contrasena}", '-i', '--max-time', '20', '-o', $archivo)
  $tmp = $null
  if ($metodo -eq 'POST') {
    $tmp = [System.IO.Path]::GetTempFileName()
    [System.IO.File]::WriteAllText($tmp, $cuerpo, (New-Object System.Text.UTF8Encoding($false)))
    $peticion += @('-X', 'POST', '-H', 'Content-Type: application/json', '--data-binary', "@$tmp")
  }
  & curl.exe @peticion "$base$ruta$extra" 2>&1 | Out-Null
  if ($tmp) { Remove-Item $tmp -ErrorAction SilentlyContinue }
  $txt = Get-Content $archivo -Raw -ErrorAction SilentlyContinue
  $estado = if ($txt -match '^HTTP/[\d.]+ (\d{3})') { $Matches[1] } else { '???' }
  "=== $metodo $ruta -> HTTP $estado"
  return $txt
}

Write-Output '#################### CAPACIDADES DEL SISTEMA ####################'
Pedir '/ISAPI/System/capabilities' | Out-Null
Get-Content (Join-Path $salida '_ISAPI_System_capabilities.txt') -Raw

Write-Output ''
Write-Output '#################### CAPACIDADES DE CONTROL DE ACCESO ####################'
Pedir '/ISAPI/AccessControl/capabilities' | Out-Null
Get-Content (Join-Path $salida '_ISAPI_AccessControl_capabilities.txt') -Raw

Write-Output ''
Write-Output '#################### HTTP LISTENING (el equipo empuja a un servidor) ####################'
Pedir '/ISAPI/Event/notification/httpHosts' | Out-Null
Get-Content (Join-Path $salida '_ISAPI_Event_notification_httpHosts.txt') -Raw

Write-Output ''
Write-Output '#################### ISUP / EHOME (registro a plataforma) ####################'
Pedir '/ISAPI/System/Network/EHome' | Out-Null
Get-Content (Join-Path $salida '_ISAPI_System_Network_EHome.txt') -Raw

Write-Output ''
Write-Output '#################### RELOJ DEL EQUIPO ####################'
Pedir '/ISAPI/System/time' | Out-Null
Get-Content (Join-Path $salida '_ISAPI_System_time.txt') -Raw

Write-Output ''
Write-Output '#################### TOTAL DE EVENTOS ####################'
Pedir '/ISAPI/AccessControl/AcsEventTotalNum' | Out-Null
Get-Content (Join-Path $salida '_ISAPI_AccessControl_AcsEventTotalNum.txt') -Raw
