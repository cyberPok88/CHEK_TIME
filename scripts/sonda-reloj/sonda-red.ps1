# Tercera sonda (solo LECTURA): capacidades de eventos, red, retencion y nube.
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
  $estado = if ($txt -match 'HTTP/[\d.]+ (\d{3})') { $Matches[1] } else { '???' }
  "===== $nombre : $metodo $ruta -> HTTP $estado ====="
  $cuerpoResp = ($txt -split "`r?`n`r?`n", 2)[1]
  if ($cuerpoResp) { $cuerpoResp.Substring(0, [Math]::Min(2500, $cuerpoResp.Length)) } else { $txt }
  ''
}

Pedir 'cap-acsevent' '/ISAPI/AccessControl/AcsEvent/capabilities?format=json'
Pedir 'total-major5' '/ISAPI/AccessControl/AcsEventTotalNum?format=json' 'POST' '{"AcsEventTotalNumCond":{"searchID":"sonda-t2","major":5,"minor":0}}'
Pedir 'red-interfaces' '/ISAPI/System/Network/interfaces'
Pedir 'retencion-eventos' '/ISAPI/AccessControl/EventStorageCfg'
Pedir 'nube-ezviz' '/ISAPI/System/Network/EZVIZ'
