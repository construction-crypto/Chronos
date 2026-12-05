$ErrorActionPreference = "Stop"
$RootDir = Split-Path -Parent $PSScriptRoot
$BundleDir = Join-Path $PSScriptRoot "web_bundle"
# Clean previous staging bundle inside desktop-app only
if (Test-Path $BundleDir) { Remove-Item -Recurse -Force $BundleDir }
New-Item -ItemType Directory -Force -Path $BundleDir | Out-Null
# Copy current dashboard assets without modifying originals
$Assets = @(
    "admin-dashboard.html",
    "chronos-checklist.css",
    "chronos-checklist.js",
    "chronos-guards.js",
    "epoxy-3d-background.html"
)
foreach ($File in $Assets) {
    $Src = Join-Path $RootDir $File
    if (Test-Path $Src) {
        Copy-Item -Path $Src -Destination (Join-Path $BundleDir $File) -Force
    }
}
# Ensure pywebview and pyinstaller are installed
python -m pip install --upgrade pywebview pyinstaller
# Build standalone Windows executable inside desktop-app\dist
Set-Location -Path $PSScriptRoot
python -m PyInstaller `
    --noconfirm `
    --clean `
    --onefile `
    --windowed `
    --name "ChronosOS" `
    --add-data "web_bundle;web_bundle" `
    ".\chronos_desktop.py"
Write-Host "`nBuild complete: $(Join-Path $PSScriptRoot 'dist\ChronosOS.exe')" -ForegroundColor Green
