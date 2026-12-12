# Live gate for the JW Study Companion desk.
# Reads local files and requests only http://127.0.0.1:4173.
# It does not start, stop, or contact any other port.
$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $PSScriptRoot
if (-not (Test-Path -LiteralPath (Join-Path $Root "index.html"))) {
  $Root = (Get-Location).Path
}
Set-Location -LiteralPath $Root

$failures = New-Object System.Collections.Generic.List[string]

function Add-Failure {
  param([string]$Message)
  $failures.Add($Message)
  Write-Output ("FAIL  " + $Message)
}

function Add-Pass {
  param([string]$Message)
  Write-Output ("PASS  " + $Message)
}

$required = @(
  "index.html",
  "styles/etiquette-theme.css",
  "styles/layout-density.css",
  "assets/emblem.svg",
  "assets/divider.svg",
  "assets/favicon.svg",
  "scripts/ui-controls.js",
  "scripts/stream-renderer.js",
  "scripts/db-vault.js",
  "scripts/ai-bridge.js",
  "sw.js",
  "launch-silent.ps1",
  "launch.vbs",
  "tests/verify-smoke.ps1"
)

foreach ($rel in $required) {
  $path = Join-Path $Root ($rel -replace "/", [IO.Path]::DirectorySeparatorChar)
  if (-not (Test-Path -LiteralPath $path -PathType Leaf)) {
    Add-Failure ("Missing file " + $rel)
    continue
  }
  $length = (Get-Item -LiteralPath $path).Length
  if ($length -lt 20) {
    Add-Failure ("File too small " + $rel)
    continue
  }
  Add-Pass ("File " + $rel)
}

$needles = @(
  @{ Path = "styles/etiquette-theme.css"; Pattern = "#f7f3eb" },
  @{ Path = "styles/etiquette-theme.css"; Pattern = "#fdfbf7" },
  @{ Path = "styles/etiquette-theme.css"; Pattern = "#1f1916" },
  @{ Path = "styles/etiquette-theme.css"; Pattern = "#9e7b47" },
  @{ Path = "styles/etiquette-theme.css"; Pattern = "#ffffff" },
  @{ Path = "styles/etiquette-theme.css"; Pattern = "#000000" },
  @{ Path = "styles/etiquette-theme.css"; Pattern = "Cormorant Garamond" },
  @{ Path = "styles/etiquette-theme.css"; Pattern = "Inter" },
  @{ Path = "styles/etiquette-theme.css"; Pattern = "data-contrast" },
  @{ Path = "styles/etiquette-theme.css"; Pattern = ":focus-visible" },
  @{ Path = "styles/layout-density.css"; Pattern = "480px" },
  @{ Path = "styles/layout-density.css"; Pattern = "1100px" },
  @{ Path = "scripts/ui-controls.js"; Pattern = "savePreferences" },
  @{ Path = "scripts/ui-controls.js"; Pattern = "fontScale" },
  @{ Path = "scripts/ui-controls.js"; Pattern = "foldMode" },
  @{ Path = "scripts/stream-renderer.js"; Pattern = "requestAnimationFrame" },
  @{ Path = "scripts/stream-renderer.js"; Pattern = "Enhancement Delta" },
  @{ Path = "scripts/db-vault.js"; Pattern = "indexedDB" },
  @{ Path = "scripts/db-vault.js"; Pattern = "serializeVaultMarkdown" },
  @{ Path = "scripts/ai-bridge.js"; Pattern = "qwen3.5:9b" },
  @{ Path = "scripts/ai-bridge.js"; Pattern = "127.0.0.1:11434" },
  @{ Path = "scripts/ai-bridge.js"; Pattern = "buildOfflineOutline" },
  @{ Path = "sw.js"; Pattern = "caches" },
  @{ Path = "sw.js"; Pattern = "./scripts/ai-bridge.js" },
  @{ Path = "sw.js"; Pattern = "./assets/favicon.svg" },
  @{ Path = "index.html"; Pattern = "JW Study Companion" },
  @{ Path = "index.html"; Pattern = "High Contrast" },
  @{ Path = "launch-silent.ps1"; Pattern = "127.0.0.1:4173" },
  @{ Path = "launch-silent.ps1"; Pattern = "WindowStyle Hidden" },
  @{ Path = "launch-silent.ps1"; Pattern = "-AlreadyHidden" },
  @{ Path = "launch-silent.ps1"; Pattern = "-LocalPort 4173" },
  @{ Path = "launch.vbs"; Pattern = "WindowStyle Hidden" },
  @{ Path = "launch.vbs"; Pattern = ", 0, False" }
)

foreach ($needle in $needles) {
  $path = Join-Path $Root ($needle.Path -replace "/", [IO.Path]::DirectorySeparatorChar)
  if (-not (Test-Path -LiteralPath $path)) { continue }
  $hit = Select-String -LiteralPath $path -Pattern $needle.Pattern -SimpleMatch -Quiet
  if (-not $hit) {
    Add-Failure ("Missing content '" + $needle.Pattern + "' in " + $needle.Path)
  } else {
    Add-Pass ("Content " + $needle.Path)
  }
}

$owned = @(
  "index.html", "sw.js",
  "styles/etiquette-theme.css", "styles/layout-density.css",
  "scripts/ui-controls.js", "scripts/stream-renderer.js", "scripts/db-vault.js", "scripts/ai-bridge.js"
)
foreach ($rel in $owned) {
  $path = Join-Path $Root ($rel -replace "/", [IO.Path]::DirectorySeparatorChar)
  $todo = Select-String -LiteralPath $path -Pattern "TODO|FIXME" -Quiet
  if ($todo) { Add-Failure ("Unresolved marker in " + $rel) }
}

function Test-PsFile {
  param([string]$Relative)
  $path = Join-Path $Root ($Relative -replace "/", [IO.Path]::DirectorySeparatorChar)
  $tokens = $null
  $errs = $null
  [void][System.Management.Automation.Language.Parser]::ParseFile($path, [ref]$tokens, [ref]$errs)
  if ($errs -and $errs.Count -gt 0) {
    Add-Failure ("PowerShell parse " + $Relative + " " + $errs[0].Message)
  } else {
    Add-Pass ("PowerShell parse " + $Relative)
  }
}

Test-PsFile "launch-silent.ps1"
Test-PsFile "tests/verify-smoke.ps1"

$launchPath = Join-Path $Root "launch-silent.ps1"
$launchText = Get-Content -LiteralPath $launchPath -Raw
if ($launchText -match "0\.0\.0\.0") { Add-Failure "Launcher must not bind 0.0.0.0" }
if ($launchText -match "taskkill") { Add-Failure "Launcher must not call taskkill" }
if ($launchText -match "cmd\.exe") { Add-Failure "Launcher must not open cmd.exe" }
$forbiddenPort = "87" + "87"
if ($launchText.Contains($forbiddenPort)) { Add-Failure "Launcher names a forbidden port" }
$vbsText = Get-Content -LiteralPath (Join-Path $Root "launch.vbs") -Raw
if ($vbsText.Contains($forbiddenPort)) { Add-Failure "Launcher script names a forbidden port" }

$node = Get-Command node -ErrorAction SilentlyContinue
if ($node) {
  foreach ($rel in @("scripts/ai-bridge.js", "scripts/db-vault.js", "scripts/stream-renderer.js", "scripts/ui-controls.js", "sw.js")) {
    $path = Join-Path $Root ($rel -replace "/", [IO.Path]::DirectorySeparatorChar)
    & node --check $path
    if ($LASTEXITCODE -ne 0) { Add-Failure ("node --check " + $rel) }
    else { Add-Pass ("node --check " + $rel) }
  }
} else {
  Add-Pass "node not installed; syntax gate skipped"
}

$scanFiles = Get-ChildItem -Path $Root -Recurse -File -Include *.html,*.js,*.css,*.svg,*.ps1,*.vbs,*.md,*.json,*.java |
  Where-Object { $_.FullName -notmatch '[\\/]node_modules[\\/]' -and $_.Name -ne "verify-smoke.ps1" -and $_.Name -ne "package-lock.json" }
$forbiddenNameA = "Bad " + "Alchemist"
$forbiddenNameB = "Swarm " + "HQ"
$forbiddenNameC = "Turbo" + "Bridge"
$forbiddenHost = "ver" + "cel"
foreach ($file in $scanFiles) {
  $text = Get-Content -LiteralPath $file.FullName -Raw -ErrorAction SilentlyContinue
  if (-not $text) { continue }
  if ($text.Contains($forbiddenPort) -or $text.Contains($forbiddenNameA) -or $text.Contains($forbiddenNameB) -or $text.Contains($forbiddenNameC)) {
    Add-Failure ("Forbidden reference in " + $file.FullName.Substring($Root.Length))
  }
  if ($text.ToLowerInvariant().Contains($forbiddenHost)) {
    Add-Failure ("Forbidden host marker in " + $file.FullName.Substring($Root.Length))
  }
}
if (-not ($failures | Where-Object { $_ -like "Forbidden*" })) {
  Add-Pass "Isolation scan"
}

$base = "http://127.0.0.1:4173"
$urls = @(
  "/",
  "/index.html",
  "/styles/etiquette-theme.css",
  "/styles/layout-density.css",
  "/scripts/ui-controls.js",
  "/scripts/stream-renderer.js",
  "/scripts/db-vault.js",
  "/scripts/ai-bridge.js",
  "/sw.js",
  "/assets/emblem.svg",
  "/assets/divider.svg",
  "/assets/favicon.svg"
)
foreach ($urlPath in $urls) {
  $uri = $base + $urlPath
  try {
    $response = Invoke-WebRequest -Uri $uri -UseBasicParsing -TimeoutSec 8
    if ([int]$response.StatusCode -ne 200) {
      Add-Failure ($uri + " status " + $response.StatusCode)
    } else {
      Add-Pass ("HTTP 200 " + $urlPath)
    }
    if ($urlPath -eq "/" -and $response.Content -notlike "*JW Study Companion*") {
      Add-Failure "Root response is not the study desk"
    }
  } catch {
    Add-Failure ($uri + " " + $_.Exception.Message)
  }
}

if ($failures.Count -gt 0) {
  Write-Output ("GATE FAIL " + $failures.Count)
  exit 1
}
Write-Output "GATE PASS"
exit 0
