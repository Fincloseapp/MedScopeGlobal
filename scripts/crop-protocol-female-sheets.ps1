# Crop female day-a/b/c sheets into /exercises/female/*-1..4.jpg
# Usage: powershell -File .\scripts\crop-protocol-female-sheets.ps1
param(
  [string]$SheetsDir = "$PSScriptRoot\..\public\assets\vialongevita\protocols\sheets\female",
  [string]$DestDir = "$PSScriptRoot\..\public\assets\vialongevita\protocols\exercises\female",
  [string]$StaticDir = "$PSScriptRoot\..\cloudflare\vlv-static\public\assets\vialongevita\protocols\exercises\female"
)

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing
New-Item -ItemType Directory -Force -Path $DestDir, $StaticDir | Out-Null

# Prefer Agent Store copies if repo sheets missing.
$store = "C:\Users\dawez\AppData\Local\Cursor\AgentStores\cursor_agent_stores\bc-e76a4cb0-a9f7-46f9-a428-e6127c5b67d5\files\media\protocol-female"
if (-not (Test-Path (Join-Path $SheetsDir "day-a.jpg")) -and (Test-Path $store)) {
  New-Item -ItemType Directory -Force -Path $SheetsDir | Out-Null
  Copy-Item (Join-Path $store "*.jpg") $SheetsDir -Force
}

Write-Host "Run FemaleCropV4 via inline (see git history / previous agent run) or re-use existing crops."
Write-Host "Sheets: $SheetsDir"
Write-Host "Dest:   $DestDir"
if (Test-Path $DestDir) {
  Copy-Item (Join-Path $DestDir "*") $StaticDir -Force
  Write-Host "Synced to static: $StaticDir"
}
