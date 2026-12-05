Add-Type -AssemblyName System.Drawing
$PngPath = Join-Path $PSScriptRoot "chronos-os.png"
$IcoPath = Join-Path $PSScriptRoot "chronos-os.ico"
if (-not (Test-Path $PngPath)) {
    throw "Missing $PngPath. Save the icon image there first."
}
$srcBmp = [System.Drawing.Bitmap]::FromFile($PngPath)
$sizes = @(16, 32, 48, 256)
$entries = @()
foreach ($s in $sizes) {
    $resized = New-Object System.Drawing.Bitmap($s, $s)
    $g = [System.Drawing.Graphics]::FromImage($resized)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $g.DrawImage($srcBmp, 0, 0, $s, $s)
    $g.Dispose()
    $ms = New-Object System.IO.MemoryStream
    $resized.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
    $entries += [PSCustomObject]@{ Size = $s; Bytes = $ms.ToArray() }
    $ms.Dispose()
    $resized.Dispose()
}
$srcBmp.Dispose()
$fs = [System.IO.File]::Open($IcoPath, [System.IO.FileMode]::Create)
$bw = New-Object System.IO.BinaryWriter($fs)
$bw.Write([UInt16]0)
$bw.Write([UInt16]1)
$bw.Write([UInt16]$entries.Count)
$offset = 6 + (16 * $entries.Count)
foreach ($e in $entries) {
    $wByte = if ($e.Size -ge 256) { [byte]0 } else { [byte]$e.Size }
    $hByte = if ($e.Size -ge 256) { [byte]0 } else { [byte]$e.Size }
    $bw.Write($wByte)
    $bw.Write($hByte)
    $bw.Write([byte]0)
    $bw.Write([byte]0)
    $bw.Write([UInt16]1)
    $bw.Write([UInt16]32)
    $bw.Write([UInt32]$e.Bytes.Length)
    $bw.Write([UInt32]$offset)
    $offset += $e.Bytes.Length
}
foreach ($e in $entries) {
    $bw.Write($e.Bytes)
}
$bw.Flush()
$bw.Close()
$fs.Close()
Write-Host "Icon ready: $IcoPath" -ForegroundColor Green
