param(
  [Parameter(Mandatory=$true)][string]$InstallDir,
  [Parameter(Mandatory=$true)][string]$CustomerName,
  [Parameter(Mandatory=$true)][string]$AdminEmail,
  [Parameter(Mandatory=$true)][string]$AdminPassword
)
$ErrorActionPreference = 'Stop'
if ($AdminPassword.Length -lt 12) { throw 'La contraseña administrativa debe tener al menos 12 caracteres.' }
$dataDir = Join-Path $env:ProgramData 'NexoRest'
New-Item -ItemType Directory -Force $dataDir,(Join-Path $dataDir 'logs'),(Join-Path $dataDir 'backups') | Out-Null

$configFile = Join-Path $dataDir 'nexorest.env'
$existingPostgres = Join-Path $InstallDir 'postgres\bin\pg_dump.exe'
$isUpgrade = (Test-Path -LiteralPath $configFile) -and (Test-Path -LiteralPath $existingPostgres)
if ($isUpgrade) {
  Get-Content -LiteralPath $configFile | ForEach-Object { $pair=$_ -split '=',2; if($pair.Count -eq 2){[Environment]::SetEnvironmentVariable($pair[0],$pair[1],'Process')} }
  Push-Location (Join-Path $InstallDir 'api')
  try {
    & (Join-Path $InstallDir 'runtime\node.exe') 'node_modules\prisma\build\index.js' migrate deploy
    if ($LASTEXITCODE -ne 0) { throw 'Fallo la migracion de actualizacion.' }
  } finally { Pop-Location }
  $taskUser = 'SYSTEM'
  $startScript = Join-Path $InstallDir 'runtime-scripts\start-nexorest.ps1'
  $backupScript = Join-Path $InstallDir 'runtime-scripts\backup-nexorest.ps1'
  schtasks /Create /TN 'NexoRest Inicio' /SC ONSTART /RU $taskUser /RL HIGHEST /TR "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$startScript`" -InstallDir `"$InstallDir`"" /F | Out-Null
  schtasks /Create /TN 'NexoRest Respaldo Diario' /SC DAILY /ST 02:00 /RU $taskUser /RL HIGHEST /TR "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$backupScript`" -InstallDir `"$InstallDir`"" /F | Out-Null
  & $startScript -InstallDir $InstallDir
  $licenseFile = Join-Path $dataDir 'license.json'
  if (Test-Path $licenseFile) {
    $license = Get-Content $licenseFile -Raw | ConvertFrom-Json
    $license | Add-Member -NotePropertyName version -NotePropertyValue '1.1.0' -Force
    $license | Add-Member -NotePropertyName updatedAt -NotePropertyValue (Get-Date).ToString('o') -Force
    $license | ConvertTo-Json | Set-Content $licenseFile -Encoding utf8
  }
  exit 0
}

function New-Secret([int]$Length=40) {
  $bytes = New-Object byte[] $Length
  $generator = [Security.Cryptography.RandomNumberGenerator]::Create()
  try { $generator.GetBytes($bytes) } finally { $generator.Dispose() }
  return [Convert]::ToBase64String($bytes).Replace('=','').Replace('+','A').Replace('/','B').Substring(0,$Length)
}
$dbPassword = New-Secret 28
$accessSecret = New-Secret 48
$refreshSecret = New-Secret 48
$machineGuid = (Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Cryptography').MachineGuid
$sha256 = [Security.Cryptography.SHA256]::Create()
try { $machineHash = $sha256.ComputeHash([Text.Encoding]::UTF8.GetBytes($machineGuid)) } finally { $sha256.Dispose() }
$installationId = ([BitConverter]::ToString($machineHash).Replace('-','')).Substring(0,24)

$postgresInstaller = Join-Path $InstallDir 'vendor\postgresql-installer.exe'
if (!(Test-Path $postgresInstaller)) { throw 'El paquete no contiene PostgreSQL.' }
$postgresDir = Join-Path $InstallDir 'postgres'
$postgresData = Join-Path $dataDir 'postgres-data'
$arguments = @('--mode','unattended','--unattendedmodeui','none','--superpassword',$dbPassword,'--servicepassword',$dbPassword,'--serverport','5440','--prefix',$postgresDir,'--datadir',$postgresData,'--servicename','NexoRestPostgreSQL','--disable-components','pgAdmin,stackbuilder')
$process = Start-Process -FilePath $postgresInstaller -ArgumentList $arguments -Wait -PassThru
if ($process.ExitCode -ne 0) { throw "PostgreSQL terminó con código $($process.ExitCode)." }

$envContent = @(
  'NODE_ENV=production',
  'API_PORT=3011',
  'PORT=3010',
  'HOSTNAME=127.0.0.1',
  "DATABASE_URL=postgresql://postgres:$dbPassword@127.0.0.1:5440/nexorest?schema=public",
  "POSTGRES_PASSWORD=$dbPassword",
  'POSTGRES_PORT=5440',
  "JWT_ACCESS_SECRET=$accessSecret",
  "JWT_REFRESH_SECRET=$refreshSecret",
  'WEB_ORIGIN=http://localhost:3010',
  "SEED_ADMIN_EMAIL=$AdminEmail",
  "SEED_ADMIN_PASSWORD=$AdminPassword",
  "NEXOREST_CUSTOMER=$CustomerName",
  "NEXOREST_INSTALLATION_ID=$installationId"
)
Set-Content -LiteralPath (Join-Path $dataDir 'nexorest.env') -Value $envContent -Encoding utf8

$env:PGPASSWORD = $dbPassword
$createdb = Join-Path $postgresDir 'bin\createdb.exe'
& $createdb --host 127.0.0.1 --port 5440 --username postgres nexorest
if ($LASTEXITCODE -ne 0) { throw 'No se pudo crear la base de datos.' }

Get-Content (Join-Path $dataDir 'nexorest.env') | ForEach-Object { $pair=$_ -split '=',2; if($pair.Count -eq 2){[Environment]::SetEnvironmentVariable($pair[0],$pair[1],'Process')} }
Push-Location (Join-Path $InstallDir 'api')
try {
  & (Join-Path $InstallDir 'runtime\node.exe') 'node_modules\prisma\build\index.js' migrate deploy
  if ($LASTEXITCODE -ne 0) { throw 'Falló la migración de base de datos.' }
  & (Join-Path $InstallDir 'runtime\node.exe') 'dist/prisma/seed.js'
  if ($LASTEXITCODE -ne 0) { throw 'Falló la configuración inicial.' }
} finally { Pop-Location }

$taskUser = 'SYSTEM'
$startScript = Join-Path $InstallDir 'runtime-scripts\start-nexorest.ps1'
$backupScript = Join-Path $InstallDir 'runtime-scripts\backup-nexorest.ps1'
schtasks /Create /TN 'NexoRest Inicio' /SC ONSTART /RU $taskUser /RL HIGHEST /TR "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$startScript`" -InstallDir `"$InstallDir`"" /F | Out-Null
schtasks /Create /TN 'NexoRest Respaldo Diario' /SC DAILY /ST 02:00 /RU $taskUser /RL HIGHEST /TR "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$backupScript`" -InstallDir `"$InstallDir`"" /F | Out-Null
& $startScript -InstallDir $InstallDir
@{ customer=$CustomerName; installationId=$installationId; installedAt=(Get-Date).ToString('o'); licenseType='PERPETUAL_SINGLE_DEVICE'; version='1.1.0' } | ConvertTo-Json | Set-Content (Join-Path $dataDir 'license.json') -Encoding utf8
