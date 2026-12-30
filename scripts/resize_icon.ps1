Add-Type -AssemblyName System.Drawing
$srcPath = "d:\FinGlow\Official\OBSS\Office Boy\office-boy\public\m-1.png"
$destPath = "d:\FinGlow\Official\OBSS\Office Boy\office-boy\release\playstore-icon-512.png"

$src = [System.Drawing.Image]::FromFile($srcPath)
$bmp = New-Object System.Drawing.Bitmap 512, 512
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.DrawImage($src, 0, 0, 512, 512)
$bmp.Save($destPath, [System.Drawing.Imaging.ImageFormat]::Png)

$g.Dispose()
$bmp.Dispose()
$src.Dispose()
Write-Host "512x512 icon generated at $destPath"
