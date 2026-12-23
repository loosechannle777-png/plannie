# Plannie: put the app online with GitHub Pages (free) -> https://<your-name>.github.io/plannie/
# Needs the GitHub CLI logged in ("gh auth login"). Run:
#   powershell -ExecutionPolicy Bypass -File publish.ps1
# Run it again after any change to publish the new version.
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$repo = 'plannie'

function Invoke-Cmd([string]$line, [switch]$Quiet) {
  $t = cmd /c "$line 2>&1" | Out-String
  if ($LASTEXITCODE -ne 0 -and -not $Quiet) { Write-Host $t; throw "failed: $line" }
  return @{ ok = ($LASTEXITCODE -eq 0); text = $t.Trim() }
}

Write-Host '== GitHub account'
$login = (Invoke-Cmd 'gh api user --jq .login').text
$uid = (Invoke-Cmd 'gh api user --jq .id').text
Write-Host $login

Write-Host '== Local git repository'
if (-not (Test-Path .git)) { Invoke-Cmd 'git init -q -b main' | Out-Null }
Invoke-Cmd "git config user.name `"$login`"" | Out-Null
Invoke-Cmd "git config user.email `"$uid+$login@users.noreply.github.com`"" | Out-Null
Invoke-Cmd 'git add -A' | Out-Null
$staged = (Invoke-Cmd 'git diff --cached --name-only').text
if ($staged -match '(^|/)(vapid\.json|\.dev\.vars)$' -or $staged -match 'vapid\.json|\.dev\.vars') { throw 'A secret file is staged - aborting (check .gitignore)' }
if ((Invoke-Cmd 'git status --porcelain').text) {
  Invoke-Cmd 'git commit -q -m "Update Plannie" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"' | Out-Null
  Write-Host 'committed'
} else { Write-Host 'nothing new to commit' }

Write-Host '== GitHub repository'
$hasRemote = (Invoke-Cmd 'git remote get-url origin' -Quiet).ok
if (-not $hasRemote) {
  if ((Invoke-Cmd "gh repo view $login/$repo --json name" -Quiet).ok) {
    Invoke-Cmd "git remote add origin https://github.com/$login/$repo.git" | Out-Null
  } else {
    Invoke-Cmd "gh repo create $repo --public --description `"Plannie - cute planner app (PWA)`" --source . --remote origin" | Out-Null
    Write-Host "created github.com/$login/$repo"
  }
}

Write-Host '== GitHub Pages (built by GitHub Actions)'
$pages = Invoke-Cmd "gh api repos/$login/$repo/pages" -Quiet
if (-not $pages.ok) {
  $en = Invoke-Cmd "gh api -X POST repos/$login/$repo/pages -f build_type=workflow" -Quiet
  if (-not $en.ok) { Write-Host '(will retry after the first push)' }
} elseif ($pages.text -notmatch '"build_type":\s*"workflow"') {
  Invoke-Cmd "gh api -X PUT repos/$login/$repo/pages -f build_type=workflow" | Out-Null
}

Write-Host '== Upload'
Invoke-Cmd 'git push -q -u origin main' | Out-Null
if (-not (Invoke-Cmd "gh api repos/$login/$repo/pages" -Quiet).ok) {
  Invoke-Cmd "gh api -X POST repos/$login/$repo/pages -f build_type=workflow" | Out-Null
  Invoke-Cmd "gh workflow run pages.yml --repo $login/$repo" | Out-Null
}
Write-Host ''
Write-Host "Done. In 1-2 minutes the app is at: https://$login.github.io/$repo/" -ForegroundColor Green
Write-Host "Progress: https://github.com/$login/$repo/actions"
