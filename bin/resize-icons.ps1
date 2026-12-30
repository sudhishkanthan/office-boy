Add-Type -AssemblyName System.Drawing

$srcPath = Join-Path $PSScriptRoot "..\public\m-1.png"
$srcImg = [System.Drawing.Image]::FromFile($srcPath)

Write-Host "Source image: $($srcImg.Width) x $($srcImg.Height)"

# Densities:
# mdpi: 108x108 (foreground), 48x48 (standard)
# hdpi: 162x162 (foreground), 72x72 (standard)
# xhdpi: 216x216 (foreground), 96x96 (standard)
# xxhdpi: 324x324 (foreground), 144x144 (standard)
# xxxhdpi: 432x432 (foreground), 192x192 (standard)

$densities = @(
    @{ Folder = "mipmap-mdpi"; FgSize = 108; IconSize = 48 },
    @{ Folder = "mipmap-hdpi"; FgSize = 162; IconSize = 72 },
    @{ Folder = "mipmap-xhdpi"; FgSize = 216; IconSize = 96 },
    @{ Folder = "mipmap-xxhdpi"; FgSize = 324; IconSize = 144 },
    @{ Folder = "mipmap-xxxhdpi"; FgSize = 432; IconSize = 192 }
)

$bgBrush = [System.Drawing.SolidBrush]::new([System.Drawing.ColorTranslator]::FromHtml("#235a94"))

foreach ($d in $densities) {
    $folderPath = Join-Path $PSScriptRoot "..\android\app\src\main\res\$($d.Folder)"
    
    # 1. Standard ic_launcher.png & ic_launcher_round.png
    $iconBmp = [System.Drawing.Bitmap]::new($d.IconSize, $d.IconSize)
    $gIcon = [System.Drawing.Graphics]::FromImage($iconBmp)
    $gIcon.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $gIcon.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $gIcon.FillRectangle($bgBrush, 0, 0, $d.IconSize, $d.IconSize)
    
    # Draw scaled inner emblem (scaled to 72% so it has a nice border, not overflowing)
    $innerSize = [int]($d.IconSize * 0.72)
    $offset = [int](($d.IconSize - $innerSize) / 2)
    $gIcon.DrawImage($srcImg, $offset, $offset, $innerSize, $innerSize)
    $gIcon.Dispose()
    
    $iconBmp.Save((Join-Path $folderPath "ic_launcher.png"), [System.Drawing.Imaging.ImageFormat]::Png)
    $iconBmp.Save((Join-Path $folderPath "ic_launcher_round.png"), [System.Drawing.Imaging.ImageFormat]::Png)
    $iconBmp.Dispose()

    # 2. Adaptive Foreground ic_launcher_foreground.png
    # On Android adaptive icons (108dp canvas), the safe visible zone is the center 66% (72dp).
    # To reduce the size of the icon so it is not huge, we draw the emblem at 52% of the canvas.
    $fgBmp = [System.Drawing.Bitmap]::new($d.FgSize, $d.FgSize)
    $gFg = [System.Drawing.Graphics]::FromImage($fgBmp)
    $gFg.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $gFg.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $gFg.Clear([System.Drawing.Color]::Transparent)
    
    $fgEmblemSize = [int]($d.FgSize * 0.52)
    $fgOffset = [int](($d.FgSize - $fgEmblemSize) / 2)
    $gFg.DrawImage($srcImg, $fgOffset, $fgOffset, $fgEmblemSize, $fgEmblemSize)
    $gFg.Dispose()
    
    $fgBmp.Save((Join-Path $folderPath "ic_launcher_foreground.png"), [System.Drawing.Imaging.ImageFormat]::Png)
    $fgBmp.Dispose()
    
    Write-Host "Generated icons for $($d.Folder)"
}

$bgBrush.Dispose()
$srcImg.Dispose()
Write-Host "ALL ICONS RESIZED SUCCESSFULLY"
