# Plannie: deploy the sync + reminder server to Cloudflare Workers + D1 (free plan).
# First time only: run "npx wrangler login" in this folder (it opens the browser), then
#   powershell -ExecutionPolicy Bypass -File deploy.ps1
# Safe to run again; it only does what is still missing and then redeploys the code.
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$root = Split-Path -Parent $PSScriptRoot
$env:CI = '1'   # wrangler: no interactive questions, use the default answers
# API token alternative to "wrangler login": put the token alone in server/.cf-token (gitignored)
if (Test-Path .cf-token) { $env:CLOUDFLARE_API_TOKEN = ([IO.File]::ReadAllText("$PSScriptRoot\.cf-token")).Trim() }

function Invoke-Wrangler([string]$cmdArgs) {
  $text = cmd /c "npx wrangler $cmdArgs 2>&1" | Out-String
  return @{ ok = ($LASTEXITCODE -eq 0); text = $text }
}
function Step([string]$msg) { Write-Host ''; Write-Host "== $msg" -ForegroundColor Magenta }

Step 'Checking tools'
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw 'Node.js is not installed (https://nodejs.org)' }
if (-not (Test-Path node_modules)) { cmd /c "npm install 2>&1" | Out-Host }

Step 'Push notification keys'
node make-keys.mjs
$vapid = [IO.File]::ReadAllText("$PSScriptRoot\vapid.json") | ConvertFrom-Json

Step 'Cloudflare login'
$who = Invoke-Wrangler 'whoami'
if (-not $who.ok -or $who.text -match 'not authenticated') {
  Write-Host 'Not logged in. Run this first (a browser window opens):' -ForegroundColor Yellow
  Write-Host '    npx wrangler login'
  exit 1
}
Write-Host 'ok'

Step 'Database (D1)'
$tomlPath = "$PSScriptRoot\wrangler.toml"
$toml = [IO.File]::ReadAllText($tomlPath)
$placeholder = 'database_id = "00000000-0000-0000-0000-000000000000"'
if ($toml.Contains($placeholder)) {
  $uuid = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'
  $made = Invoke-Wrangler 'd1 create plannie'
  $m = [regex]::Match($made.text, "database_id[`"']?\s*[:=]\s*[`"']($uuid)")
  $id = if ($m.Success) { $m.Groups[1].Value } else { '' }
  if (-not $id) {
    # already exists (script run before): look it up
    $list = Invoke-Wrangler 'd1 list --json'
    $j = [regex]::Match($list.text, '\[[\s\S]*\]')
    if ($j.Success) {
      $db = ($j.Value | ConvertFrom-Json) | Where-Object { $_.name -eq 'plannie' } | Select-Object -First 1
      if ($db) { $id = $db.uuid }
    }
  }
  if (-not $id) { Write-Host $made.text; throw 'Could not create or find the D1 database "plannie"' }
  $toml = $toml.Replace($placeholder, "database_id = `"$id`"")
  [IO.File]::WriteAllText($tomlPath, $toml)
  Write-Host "database id $id saved in wrangler.toml"
} else { Write-Host 'already set up' }

Step 'Database tables'
$mig = Invoke-Wrangler 'd1 migrations apply plannie --remote'
Write-Host ($mig.text.Trim() -split "`n" | Select-Object -Last 6 | Out-String)
if (-not $mig.ok) { throw 'Migration failed' }

Step 'Uploading the server'
$dep = Invoke-Wrangler 'deploy'
Write-Host ($dep.text.Trim() -split "`n" | Select-Object -Last 8 | Out-String)
$u = [regex]::Match($dep.text, 'https://[A-Za-z0-9.-]+\.workers\.dev')
if (-not $dep.ok -or -not $u.Success) {
  if ($dep.text -match 'subdomain') {
    Write-Host 'Your Cloudflare account has no workers.dev address yet.' -ForegroundColor Yellow
    Write-Host 'Open https://dash.cloudflare.com -> Workers & Pages once (it asks you to pick a name), then run this script again.'
  }
  throw 'Deploy failed'
}
$api = $u.Value

Step 'Secret key'
$tmp = Join-Path $env:TEMP ('plannie-secret-' + [guid]::NewGuid().ToString('N') + '.json')
try {
  [IO.File]::WriteAllText($tmp, (@{ VAPID_PRIVATE = $vapid.privateJwk.d } | ConvertTo-Json -Compress))
  $sec = Invoke-Wrangler "secret bulk `"$tmp`""
  if (-not $sec.ok) { Write-Host $sec.text; throw 'Could not store the secret' }
  Write-Host 'ok'
} finally { Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue }

Step 'Connecting the app to the server'
$cfgPath = "$root\web\js\config.js"
$cfg = [IO.File]::ReadAllText($cfgPath)
$cfg = [regex]::Replace($cfg, "export const API_URL = '[^']*';", "export const API_URL = '$api';")
[IO.File]::WriteAllText($cfgPath, $cfg)
Push-Location $root
node tools/build_sw.mjs
Pop-Location

Step 'Health check'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
Start-Sleep -Seconds 3
$h = Invoke-RestMethod -Uri "$api/api/health" -TimeoutSec 20
if (-not $h.ok) { throw 'Server does not answer' }
Write-Host "Server is live: $api" -ForegroundColor Green
Write-Host 'Next: publish the web folder again (publish.ps1) so the app knows the server address.'
