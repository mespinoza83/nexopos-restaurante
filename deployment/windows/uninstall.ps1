param([Parameter(Mandatory=$true)][string]$InstallDir)
$ErrorActionPreference = 'SilentlyContinue'
& (Join-Path $InstallDir 'runtime-scripts\stop-nexorest.ps1')
schtasks /Delete /TN 'NexoRest Inicio' /F | Out-Null
schtasks /Delete /TN 'NexoRest Respaldo Diario' /F | Out-Null
Stop-Service 'NexoRestPostgreSQL' -Force
sc.exe delete 'NexoRestPostgreSQL' | Out-Null
# Los datos y respaldos en ProgramData\NexoRest se conservan deliberadamente.
