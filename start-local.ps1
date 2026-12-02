# 一键启动：本地后端 + 公网隧道，并把新地址写回前端运行时配置
# 用法：
#   .\start-local.ps1            仅启动后端与隧道，并更新 config.json
#   .\start-local.ps1 -Deploy    额外构建前端并推送到 GitHub（触发 Pages 重新部署）
[CmdletBinding()]
param(
  [int]$BackendPort = 3000,
  [switch]$Deploy
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$backend = Join-Path $root 'backend'
$frontend = Join-Path $root 'frontend'
$configFile = Join-Path $frontend 'public\config.json'

function Wait-Http($url, $tries = 30) {
  for ($i = 0; $i -lt $tries; $i++) {
    try {
      $r = Invoke-WebRequest -Uri $url -TimeoutSec 3 -UseBasicParsing
      if ($r.StatusCode -eq 200) { return $true }
    } catch { Start-Sleep -Milliseconds 500 }
  }
  return $false
}

Write-Host "==> 检查后端依赖"
if (-not (Test-Path (Join-Path $backend 'node_modules'))) {
  Push-Location $backend; npm install --no-fund --no-audit; Pop-Location
}

Write-Host "==> 启动后端 (端口 $BackendPort)"
$listening = Get-NetTCPConnection -LocalPort $BackendPort -State Listen -ErrorAction SilentlyContinue
if (-not $listening) {
  Start-Process -FilePath 'node' -ArgumentList 'src/server.js' -WorkingDirectory $backend -WindowStyle Hidden
  if (-not (Wait-Http "http://localhost:$BackendPort/api/health")) {
    throw "后端启动失败，请手动在 backend 目录执行 npm start 查看错误"
  }
  Write-Host "    已启动: http://localhost:$BackendPort"
} else {
  Write-Host "    端口已被占用，复用已运行的后端"
}

Write-Host "==> 启动 cloudflared 隧道"
$cfPath = (Get-Command cloudflared -ErrorAction SilentlyContinue).Source
if (-not $cfPath) {
  $candidates = @(
    'C:\Program Files (x86)\cloudflared\cloudflared.exe',
    'C:\Program Files\cloudflared\cloudflared.exe'
  )
  $cfPath = $candidates | Where-Object { Test-Path $_ } | Select-Object -First 1
}
if (-not $cfPath -or -not (Test-Path $cfPath)) {
  throw "未找到 cloudflared，请先安装：winget install Cloudflare.cloudflared"
}

$log = Join-Path $env:TEMP "cloudflared-$BackendPort.log"
Remove-Item $log -Force -ErrorAction SilentlyContinue
Start-Process -FilePath $cfPath `
  -ArgumentList "tunnel --url http://localhost:$BackendPort --no-autoupdate" `
  -RedirectStandardError $log -RedirectStandardOutput $log -WindowStyle Hidden

$url = $null
for ($i = 0; $i -lt 60; $i++) {
  Start-Sleep -Milliseconds 700
  if (Test-Path $log) {
    $m = Select-String -Path $log -Pattern 'https://[a-z0-9-]+\.trycloudflare\.com' -ErrorAction SilentlyContinue |
      Select-Object -First 1
    if ($m) { $url = $m.Matches[0].Value; break }
  }
}
if (-not $url) { throw "隧道地址获取失败，请查看日志: $log" }

Write-Host "    公网地址: $url"
if (-not (Wait-Http "$url/api/health" 40)) { Write-Warning "公网地址健康检查未通过，隧道可能仍在建立中" }

Write-Host "==> 写入 frontend/public/config.json"
$cfg = Get-Content $configFile -Raw -Encoding utf8
$cfg = [regex]::Replace($cfg, '"apiBase"\s*:\s*"[^"]*"', '"apiBase": "' + $url + '"')
$cfg | Set-Content $configFile -Encoding utf8 -NoNewline
Write-Host "    已更新 apiBase"

if ($Deploy) {
  Write-Host "==> 构建前端"
  Push-Location $frontend
  npm run build
  Pop-Location

  Write-Host "==> 提交并推送（触发 GitHub Pages 重新部署）"
  Push-Location $root
  git add frontend/public/config.json
  git diff --cached --quiet
  if ($LASTEXITCODE -ne 0) {
    git commit -m "chore: point frontend apiBase to $url"
    git push origin main
  } else {
    Write-Host "    配置无变更，跳过提交"
  }
  Pop-Location
}

Write-Host ""
Write-Host "完成。前端: https://mr-c-github.github.io/hotel/" -ForegroundColor Green
Write-Host "     后端: $url/api/health" -ForegroundColor Green
Write-Host "注意：隧道为临时地址，关闭终端后地址失效；重新运行本脚本会生成新地址并自动更新配置。"
