param(
  [string]$Version = "1.7.0"
)

$ErrorActionPreference = "Stop"

$origen = $PSScriptRoot
$destino = Join-Path $origen "dist\agente-reloj-$Version"
$zip = Join-Path $origen "dist\agente-reloj-$Version.zip"

$archivos = @(
  "servidor.mjs",
  "isapi.mjs",
  "xml.mjs",
  "iniciar.cmd",
  "README.md"
)

foreach ($archivo in $archivos) {
  if (-not (Test-Path (Join-Path $origen $archivo))) {
    throw "Falta $archivo en $origen"
  }
}
if (-not (Test-Path (Join-Path $origen "public"))) {
  throw "Falta la carpeta public en $origen"
}

if (Test-Path $destino) { Remove-Item -Recurse -Force $destino }
New-Item -ItemType Directory -Force -Path $destino | Out-Null

foreach ($archivo in $archivos) {
  Copy-Item -Path (Join-Path $origen $archivo) -Destination (Join-Path $destino $archivo)
}
Copy-Item -Path (Join-Path $origen "public") -Destination $destino -Recurse

if (Test-Path $zip) { Remove-Item -Force $zip }
Compress-Archive -Path (Join-Path $destino "*") -DestinationPath $zip -Force

Write-Host "Paquete: $zip" -ForegroundColor Green
Write-Host "Carpeta: $destino" -ForegroundColor Green
