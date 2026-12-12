# JW Study Companion silent launcher.
# Binds only to 127.0.0.1:4173. Every other local port is left untouched.
param(
  [switch]$AlreadyHidden
)

$ErrorActionPreference = "Stop"

if (-not $AlreadyHidden) {
  $psExe = Join-Path $env:SystemRoot "System32\WindowsPowerShell\v1.0\powershell.exe"
  if (-not (Test-Path -LiteralPath $psExe)) { $psExe = "powershell.exe" }
  $argList = @(
    "-NoProfile",
    "-NonInteractive",
    "-ExecutionPolicy", "Bypass",
    "-WindowStyle", "Hidden",
    "-File", $PSCommandPath,
    "-AlreadyHidden"
  )
  Start-Process -FilePath $psExe -ArgumentList $argList -WindowStyle Hidden | Out-Null
  exit 0
}

$Root = $PSScriptRoot
if (-not $Root) { $Root = Split-Path -Parent $MyInvocation.MyCommand.Path }
$Port = 4173
$Prefix = "http://127.0.0.1:4173/"

function Write-LaunchLog {
  param([string]$Message)
  try {
    if (-not $env:LOCALAPPDATA) { return }
    $dir = Join-Path $env:LOCALAPPDATA "JW-Study-Companion"
    if (-not (Test-Path -LiteralPath $dir)) {
      New-Item -ItemType Directory -Path $dir | Out-Null
    }
    $path = Join-Path $dir "launch.log"
    Add-Content -LiteralPath $path -Value ((Get-Date).ToString("s") + " " + $Message)
  } catch {
  }
}

function Get-ListenerPidsOn4173 {
  $found = New-Object System.Collections.Generic.List[int]
  $usedApi = $false
  try {
    $conns = @(Get-NetTCPConnection -LocalPort 4173 -State Listen -ErrorAction Stop)
    $usedApi = $true
    foreach ($conn in $conns) {
      if ($null -eq $conn) { continue }
      if ([int]$conn.LocalPort -ne 4173) { continue }
      $found.Add([int]$conn.OwningProcess)
    }
  } catch {
    $usedApi = $false
  }
  if ($usedApi) { return $found }
  $lines = @(& netstat.exe -ano -p tcp)
  foreach ($line in $lines) {
    if ($line -match '^\s*TCP\s+\S+:4173\s+\S+\s+LISTENING\s+(\d+)\s*$') {
      $found.Add([int]$Matches[1])
    }
  }
  return $found
}

function Stop-StaleListenerOn4173 {
  $seen = @{}
  foreach ($procId in @(Get-ListenerPidsOn4173)) {
    if ($seen.ContainsKey([string]$procId)) { continue }
    $seen[[string]$procId] = $true
    if ($procId -le 4) { continue }
    if ($procId -eq $PID) { continue }
    Stop-Process -Id $procId -Force -ErrorAction SilentlyContinue
  }
  Start-Sleep -Milliseconds 250
}

function Get-ContentType {
  param([string]$Path)
  switch ([System.IO.Path]::GetExtension($Path).ToLowerInvariant()) {
    ".html" { return "text/html; charset=utf-8" }
    ".css" { return "text/css; charset=utf-8" }
    ".js" { return "text/javascript; charset=utf-8" }
    ".svg" { return "image/svg+xml" }
    ".json" { return "application/json; charset=utf-8" }
    ".md" { return "text/markdown; charset=utf-8" }
    default { return "application/octet-stream" }
  }
}

function Send-Response {
  param($Response, [int]$Status, [string]$Mime, [byte[]]$Bytes, [string]$Method)
  $Response.StatusCode = $Status
  $Response.Headers["Cache-Control"] = "no-cache"
  $Response.Headers["X-Content-Type-Options"] = "nosniff"
  if ($Mime) { $Response.ContentType = $Mime }
  if ($null -eq $Bytes) { $Bytes = New-Object byte[] 0 }
  $Response.ContentLength64 = $Bytes.LongLength
  if ($Method -ne "HEAD") {
    $Response.OutputStream.Write($Bytes, 0, $Bytes.Length)
  }
  $Response.OutputStream.Close()
  $Response.Close()
}

function Resolve-StudyFile {
  param([string]$AbsolutePath)
  $rel = $AbsolutePath
  if ([string]::IsNullOrWhiteSpace($rel) -or $rel -eq "/") { $rel = "/index.html" }
  if ($rel -eq "/favicon.ico") { $rel = "/assets/favicon.svg" }
  $rel = $rel.TrimStart("/").Replace("/", [System.IO.Path]::DirectorySeparatorChar)
  $rootFull = [System.IO.Path]::GetFullPath($Root)
  if (-not $rootFull.EndsWith([System.IO.Path]::DirectorySeparatorChar)) {
    $rootFull = $rootFull + [System.IO.Path]::DirectorySeparatorChar
  }
  $full = [System.IO.Path]::GetFullPath((Join-Path $Root $rel))
  if (-not $full.StartsWith($rootFull, [System.StringComparison]::OrdinalIgnoreCase)) { return $null }
  if (-not (Test-Path -LiteralPath $full -PathType Leaf)) { return $null }
  return $full
}

Stop-StaleListenerOn4173

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add($Prefix)
try {
  $listener.Start()
} catch {
  Write-LaunchLog ("Listener failed: " + $_.Exception.Message)
  exit 1
}

Write-LaunchLog "Listening on http://127.0.0.1:4173/"
try {
  Start-Process -FilePath $Prefix | Out-Null
} catch {
  Write-LaunchLog ("Browser launch failed: " + $_.Exception.Message)
}

try {
  while ($listener.IsListening) {
    $context = $null
    try {
      $context = $listener.GetContext()
      $method = $context.Request.HttpMethod
      if ($method -ne "GET" -and $method -ne "HEAD") {
        $payload = [System.Text.Encoding]::UTF8.GetBytes("Method not allowed")
        Send-Response -Response $context.Response -Status 405 -Mime "text/plain; charset=utf-8" -Bytes $payload -Method $method
        continue
      }
      $full = Resolve-StudyFile -AbsolutePath $context.Request.Url.AbsolutePath
      if (-not $full) {
        $missing = [System.Text.Encoding]::UTF8.GetBytes("Not found")
        Send-Response -Response $context.Response -Status 404 -Mime "text/plain; charset=utf-8" -Bytes $missing -Method $method
        continue
      }
      $bytes = [System.IO.File]::ReadAllBytes($full)
      Send-Response -Response $context.Response -Status 200 -Mime (Get-ContentType -Path $full) -Bytes $bytes -Method $method
    } catch {
      Write-LaunchLog ("Request failed: " + $_.Exception.Message)
      if ($context -and $context.Response) {
        try { $context.Response.Abort() } catch { }
      }
    }
  }
} finally {
  if ($listener.IsListening) { $listener.Stop() }
  $listener.Close()
}
