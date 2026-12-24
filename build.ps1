# Build script: bundles vendor/three.min.js + src/template.html + src/js/*.js into a single offline HTML file
$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$templatePath = Join-Path $root "src\template.html"
$threePath = Join-Path $root "vendor\three.min.js"
$jsDir = Join-Path $root "src\js"
$outPath = Join-Path $root "christmas-sandbox.html"

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)

$template = [System.IO.File]::ReadAllText($templatePath, [System.Text.Encoding]::UTF8)
$threeJs = [System.IO.File]::ReadAllText($threePath, [System.Text.Encoding]::UTF8)

$jsFiles = Get-ChildItem -Path $jsDir -Filter "*.js" | Sort-Object Name
$sb = New-Object System.Text.StringBuilder
foreach ($f in $jsFiles) {
    [void]$sb.AppendLine("// ===== $($f.Name) =====")
    [void]$sb.AppendLine([System.IO.File]::ReadAllText($f.FullName, [System.Text.Encoding]::UTF8))
    [void]$sb.AppendLine("")
}

$html = $template.Replace("/*__THREE_JS__*/", $threeJs).Replace("/*__APP_JS__*/", $sb.ToString())
[System.IO.File]::WriteAllText($outPath, $html, $utf8NoBom)

$sizeKB = [Math]::Round((Get-Item $outPath).Length / 1024, 1)
Write-Output "Built christmas-sandbox.html ($sizeKB KB) from $($jsFiles.Count) modules."
