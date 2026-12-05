$ErrorActionPreference = "Stop"
$DesktopDir = [Environment]::GetFolderPath("Desktop")
$ShortcutPath = Join-Path $DesktopDir "Chronos OS.lnk"
$TargetExe = Join-Path $PSScriptRoot "dist\ChronosOS.exe"
$IconPath = Join-Path $PSScriptRoot "chronos-os.ico"
$WorkingDir = Join-Path $PSScriptRoot "dist"
if (-not (Test-Path $TargetExe)) {
    throw "ChronosOS.exe not found at $TargetExe. Build it first before creating the shortcut."
}
$WshShell = New-Object -ComObject WScript.Shell
$Shortcut = $WshShell.CreateShortcut($ShortcutPath)
$Shortcut.TargetPath = $TargetExe
$Shortcut.WorkingDirectory = $WorkingDir
$Shortcut.Description = "Chronos OS v1.0.0"
if (Test-Path $IconPath) {
    $Shortcut.IconLocation = "$IconPath,0"
}
$Shortcut.Save()
Write-Host "Desktop shortcut created: $ShortcutPath" -ForegroundColor Green
