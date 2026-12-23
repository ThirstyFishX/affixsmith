# Installs the setup without questions, lets it replace itself the way the app does when it updates, and removes it again.
# Starts the installed app once, too: a version that can't start can't update itself either.
# The Release workflow runs this before it publishes anything. -Name is only different for a test build.
param([Parameter(Mandatory)][string]$Setup, [string]$Name = 'Affixsmith', [string]$Data = 'affixsmith', [switch]$NoStart)
$ErrorActionPreference = 'Stop'
$Setup = (Resolve-Path $Setup).Path
$dir = Join-Path ([IO.Path]::GetTempPath()) "try setup $PID"; $exe = Join-Path $dir "$Name.exe"; $gone = Join-Path $dir "Uninstall $Name.exe"
$desktop = Join-Path ([Environment]::GetFolderPath('Desktop')) "$Name.lnk"
$settings = Join-Path $env:APPDATA "$Data\try-setup.json"
function Invoke-Setup([string]$file, [string]$switches) {
  $p = Start-Process $file $switches -PassThru
  if (-not $p.WaitForExit(120000)) { $p.Kill(); throw "${file}: still running after two minutes" }
  if ($p.ExitCode) { throw "${file}: exit code $($p.ExitCode)" }
}
function Assert-That([bool]$ok, [string]$what) { if (-not $ok) { throw $what }; "ok: $what" }
Invoke-Setup $Setup "/S /D=$dir"
Assert-That ((Test-Path $exe) -and (Test-Path $gone)) 'installed into the folder that was asked for'
Remove-Item $desktop -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force (Split-Path $settings) | Out-Null; Set-Content $settings 'kept'
Remove-Item (Join-Path $dir 'resources\app.asar')
Invoke-Setup $Setup "/S --updated /D=$dir"
Assert-That (Test-Path (Join-Path $dir 'resources\app.asar')) 'the update replaced the files'
Assert-That (-not (Test-Path $desktop)) 'a shortcut the user deleted stays deleted'
Assert-That ((Get-Content $settings) -eq 'kept') 'the settings are still there'
if (-not $NoStart) {
  $log = Join-Path $env:APPDATA "$Data\log.txt"; Set-Content $log 'from an older version'
  $out = Join-Path ([IO.Path]::GetTempPath()) "try setup $PID.txt"
  $app = Start-Process $exe '--hidden --no-update --print' -PassThru -RedirectStandardOutput $out; Start-Sleep 12
  $alive = -not $app.HasExited; $said = "$(Get-Content $out -Raw)"; $said
  if ($alive) { Stop-Process -Id $app.Id -Force; Start-Sleep 2 }
  Assert-That ($alive -and $said -match 'started' -and $said -match 'key listener') 'the installed app starts and keeps running'
  Assert-That (-not (Test-Path $log)) 'it keeps no log, and the one of an older version is gone'
  Remove-Item $out -ErrorAction SilentlyContinue
}
Remove-Item $settings
Invoke-Setup $gone '/S'
for ($i = 0; (Test-Path $exe) -and $i -lt 30; $i++) { Start-Sleep 1 }
Assert-That (-not (Test-Path $exe)) 'removed again'
