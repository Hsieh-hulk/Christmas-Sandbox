# Build script: bundles vendor/three.min.js + assets/favicon.png + src/template.html + src/js/*.js
# Outputs both index.html (GitHub Pages) and christmas-sandbox.html (offline single-file)
$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$templatePath = Join-Path $root "src\template.html"
$threePath = Join-Path $root "vendor\three.min.js"
$faviconPath = Join-Path $root "assets\favicon.png"
$jsDir = Join-Path $root "src\js"
$outOfflinePath = Join-Path $root "christmas-sandbox.html"
$outPagesPath = Join-Path $root "index.html"

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)

$template = [System.IO.File]::ReadAllText($templatePath, [System.Text.Encoding]::UTF8)
$threeJs = [System.IO.File]::ReadAllText($threePath, [System.Text.Encoding]::UTF8)

if (Test-Path $faviconPath) {
    $favBytes = [System.IO.File]::ReadAllBytes($faviconPath)
    $favDataUri = "data:image/png;base64," + [Convert]::ToBase64String($favBytes)
} else {
    throw "Missing required icon file: $faviconPath"
}

$jsFiles = Get-ChildItem -Path $jsDir -Filter "*.js" | Sort-Object Name
$sb = New-Object System.Text.StringBuilder
foreach ($f in $jsFiles) {
    [void]$sb.AppendLine("// ===== $($f.Name) =====")
    [void]$sb.AppendLine([System.IO.File]::ReadAllText($f.FullName, [System.Text.Encoding]::UTF8))
    [void]$sb.AppendLine("")
}

$html = $template.Replace("/*__FAVICON_DATA_URI__*/", $favDataUri).Replace("/*__THREE_JS__*/", $threeJs).Replace("/*__APP_JS__*/", $sb.ToString())
[System.IO.File]::WriteAllText($outOfflinePath, $html, $utf8NoBom)
[System.IO.File]::WriteAllText($outPagesPath, $html, $utf8NoBom)

$sizeKB = [Math]::Round((Get-Item $outPagesPath).Length / 1024, 1)
Write-Output "Built index.html and christmas-sandbox.html ($sizeKB KB) from $($jsFiles.Count) modules."
