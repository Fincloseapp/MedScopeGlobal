# Registers SynapticaVideoFactorySync at user logon and every day at 07:05 local.
# The task runs scripts/sync-from-cloud.ts. That script reads AUTOPILOT_URL and
# AUTOPILOT_TOKEN from the user environment. This installer never accepts, prints,
# or stores those values.
param(
  [switch]$Unregister
)

$ErrorActionPreference = "Stop"
$taskName = "SynapticaVideoFactorySync"
$factory = Split-Path -Parent $PSScriptRoot
$sync = Join-Path $PSScriptRoot "sync-from-cloud.ts"
$tsx = Join-Path $factory "node_modules\tsx\dist\cli.mjs"

if ($Unregister) {
  Unregister-ScheduledTask -TaskName $taskName -Confirm:$false -ErrorAction SilentlyContinue
  Write-Output "Removed scheduled task $taskName"
  exit 0
}

if (-not (Test-Path -LiteralPath $tsx)) {
  throw "tsx is missing. Run npm install in $factory before installing the boot sync."
}
if (-not (Test-Path -LiteralPath $sync)) {
  throw "Missing $sync"
}

$node = (Get-Command node.exe -ErrorAction Stop).Source
$user = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
$action = New-ScheduledTaskAction -Execute $node -Argument "`"$tsx`" `"$sync`"" -WorkingDirectory $factory
$logon = New-ScheduledTaskTrigger -AtLogOn -User $user
$daily = New-ScheduledTaskTrigger -Daily -At "07:05"
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable
Register-ScheduledTask -TaskName $taskName -Action $action -Trigger @($logon, $daily) -Settings $settings -Force | Out-Null
Write-Output "Registered $taskName"
Write-Output "Factory: $factory"
Write-Output "Set AUTOPILOT_URL and AUTOPILOT_TOKEN as user environment variables, then sign in again. This installer does not set them."
