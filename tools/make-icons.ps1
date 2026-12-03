# Draws the app icons (the Mochi mascot) as PNG files into ../public/icons.
# Run again after changing the design:  powershell -ExecutionPolicy Bypass -File tools\make-icons.ps1
Add-Type -AssemblyName System.Drawing
$out = Join-Path (Split-Path $PSScriptRoot -Parent) "public\icons"
New-Item -ItemType Directory -Force -Path $out | Out-Null

function New-Icon([int]$size, [string]$file, [bool]$maskable) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $s = $size / 512.0
  # background: warm orange gradient (full bleed for maskable, rounded square otherwise)
  $rect = New-Object System.Drawing.RectangleF 0, 0, $size, $size
  $bg = New-Object System.Drawing.Drawing2D.LinearGradientBrush $rect, ([System.Drawing.Color]::FromArgb(255,255,154,108)), ([System.Drawing.Color]::FromArgb(255,255,122,89)), 45
  if ($maskable) { $g.FillRectangle($bg, $rect) } else {
    $r = 110 * $s; $p = New-Object System.Drawing.Drawing2D.GraphicsPath
    $p.AddArc(0, 0, $r, $r, 180, 90); $p.AddArc($size - $r, 0, $r, $r, 270, 90)
    $p.AddArc($size - $r, $size - $r, $r, $r, 0, 90); $p.AddArc(0, $size - $r, $r, $r, 90, 90); $p.CloseFigure()
    $g.FillPath($bg, $p)
  }
  # mascot sits inside the safe zone (maskable icons get cropped to a circle)
  $k = if ($maskable) { 0.72 } else { 0.86 }
  $ox = $size * (1 - $k) / 2; $oy = $size * (1 - $k) / 2 + 12 * $s
  $u = $size * $k / 120.0   # mascot drawn on a 120-unit grid like the SVG
  $ink = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(255,43,35,64)), (3.2 * $u)
  $ink.StartCap = 'Round'; $ink.EndCap = 'Round'
  $body = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255,255,217,194))
  $belly = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255,255,243,234))
  $leaf = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255,76,195,138))
  $cheek = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(180,255,159,159))
  $inkB = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255,43,35,64))
  $white = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::White)
  function E($b, $x, $y, $w, $h) { $g.FillEllipse($b, [single]($ox + $x * $u), [single]($oy + $y * $u), [single]($w * $u), [single]($h * $u)) }
  function EO($x, $y, $w, $h) { $g.DrawEllipse($ink, [single]($ox + $x * $u), [single]($oy + $y * $u), [single]($w * $u), [single]($h * $u)) }
  # leaves
  E $leaf 38 8 22 16; EO 38 8 22 16; E $leaf 60 8 22 16; EO 60 8 22 16
  # body
  E $body 18 24 84 82; EO 18 24 84 82
  E $belly 38 68 44 32
  E $cheek 28 64 14 11; E $cheek 78 64 14 11
  # happy closed eyes and open smile
  $g.DrawArc($ink, [single]($ox + 38 * $u), [single]($oy + 50 * $u), [single](14 * $u), [single](12 * $u), 200, 140)
  $g.DrawArc($ink, [single]($ox + 68 * $u), [single]($oy + 50 * $u), [single](14 * $u), [single](12 * $u), 200, 140)
  $mouth = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255,163,38,59))
  $g.FillPie($mouth, [single]($ox + 50 * $u), [single]($oy + 62 * $u), [single](20 * $u), [single](20 * $u), 0, 180)
  $g.DrawArc($ink, [single]($ox + 50 * $u), [single]($oy + 62 * $u), [single](20 * $u), [single](20 * $u), 0, 180)
  $bmp.Save((Join-Path $out $file), [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
}
New-Icon 192 "icon-192.png" $false
New-Icon 512 "icon-512.png" $false
New-Icon 512 "icon-maskable-512.png" $true
New-Icon 180 "apple-touch-icon.png" $true
Get-ChildItem $out | Select-Object Name, Length
