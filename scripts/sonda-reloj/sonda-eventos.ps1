# Segunda sonda: eventos, padron y capacidades de notificacion.
# Solo LECTURA.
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
  param([string]$nombre, [string]$ruta, [string]$metodo = 'GET', [string]$cuerpo = '')
  $archivo = Join-Path $salida "$nombre.txt"
  $peticion = @('-sS', '--digest', '-u', "${Usuario}:${Contrasena}", '-i', '--max-time', '25', '-o', $archivo)
  $tmp = $null
  if ($metodo -eq 'POST') {
    $tmp = [System.IO.Path]::GetTempFileName()
    [System.IO.File]::WriteAllText($tmp, $cuerpo, (New-Object System.Text.UTF8Encoding($false)))
    $peticion += @('-X', 'POST', '-H', 'Content-Type: application/json', '--data-binary', "@$tmp")
  }
  & curl.exe @peticion "$base$ruta" 2>&1 | Out-Null
  if ($tmp) { Remove-Item $tmp -ErrorAction SilentlyContinue }
  $txt = Get-Content $archivo -Raw -ErrorAction SilentlyContinue
  $estado = if ($txt -match '^HTTP/[\d.]+ (\d{3})') { $Matches[1] } else { '???' }
  "===== $nombre : $metodo $ruta -> HTTP $estado ====="
  # se corta la cabecera HTTP para dejar solo el cuerpo
  $cuerpoResp = ($txt -split "`r?`n`r?`n", 2)[1]
  if ($cuerpoResp) { $cuerpoResp } else { $txt }
  ''
}

Pedir 'cap-event' '/ISAPI/Event/capabilities'
Pedir 'cap-event-notification' '/ISAPI/Event/notification/capabilities'
Pedir 'cap-httphost' '/ISAPI/Event/notification/httpHosts/capabilities'
Pedir 'total-eventos' '/ISAPI/AccessControl/AcsEventTotalNum?format=json' 'POST' '{"AcsEventTotalNumCond":{"searchID":"sonda-total"}}'
Pedir 'eventos-ultimos' '/ISAPI/AccessControl/AcsEvent?format=json' 'POST' '{"AcsEventCond":{"searchID":"sonda-ev","searchResultPosition":0,"maxResults":15,"major":0,"minor":0,"timeReverseOrder":true}}'
Pedir 'padron-busqueda' '/ISAPI/AccessControl/UserInfo/Search?format=json' 'POST' '{"UserInfoSearchCond":{"searchID":"sonda-usuarios","searchResultPosition":0,"maxResults":10}}'
Pedir 'info-usuario-cap' '/ISAPI/AccessControl/UserInfo/capabilities'
