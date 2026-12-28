$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Set-Location $root
$appVersion = (& node -p "require('./package.json').version").Trim()
if ($LASTEXITCODE -ne 0 -or $appVersion -notmatch '^\d+\.\d+\.\d+$') { throw 'Versão ChessKing inválida' }
$version = (& node -p 'process.version').Trim()
if ($LASTEXITCODE -ne 0 -or $version -notmatch '^v22\.\d+\.\d+$') { throw 'Node 22 oficial requerido' }
$dist = Join-Path $root 'dist'
$stage = Join-Path $dist 'portable'
$tmp = Join-Path $dist 'runtime-download'
if (Test-Path (Join-Path $stage 'data')) { throw 'A pasta de saída contém dados. Preserve-os fora de dist antes de recompilar.' }
foreach ($p in @($stage,$tmp)) { if (Test-Path $p) { Remove-Item -Recurse -Force $p }; New-Item -ItemType Directory -Path $p -Force | Out-Null }
# Fixed release and SHA-256 from checksums.json in the official electron@45.8.2 npm package.
# GitHub release assets may be served as application/octet-stream; do not parse
# Invoke-WebRequest.Content as text (PowerShell can return a byte array).
$electronVersion = '45.8.2'
$electronName = "electron-v$electronVersion-win32-x64.zip"
$electronExpected = '995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3'
$electronBase = "https://github.com/electron/electron/releases/download/v$electronVersion"
$electronZip = Join-Path $tmp $electronName
Write-Host "Baixando $electronName..."
Invoke-WebRequest -Uri "$electronBase/$electronName" -OutFile $electronZip -TimeoutSec 240
$electronActual = (Get-FileHash -Algorithm SHA256 -Path $electronZip).Hash
if ($electronActual -ne $electronExpected) { throw "SHA-256 do Electron divergente. Esperado: $electronExpected; obtido: $electronActual" }
Write-Host "SHA-256 do Electron verificado: $electronActual"
Expand-Archive -Path $electronZip -DestinationPath $stage
Rename-Item (Join-Path $stage 'electron.exe') 'ChessKing.exe'
Rename-Item (Join-Path $stage 'LICENSE') 'LICENSE.electron.txt'
# Brand the executable after verifying the original Electron ZIP.
# The pinned rcedit binary is extracted from the official npm distribution
# without executing package lifecycle scripts.
& npm pack rcedit@4.0.1 --ignore-scripts --pack-destination $tmp --silent
if ($LASTEXITCODE -ne 0) { throw 'Falha ao obter rcedit' }
& tar.exe -xzf (Join-Path $tmp 'rcedit-4.0.1.tgz') -C $tmp
if ($LASTEXITCODE -ne 0) { throw 'Falha ao extrair rcedit' }
$rcedit = Join-Path $tmp 'package/bin/rcedit-x64.exe'
$rceditExpected = 'b8dda19cd775798beeca7b4bf6fe2d27580d38d7d8c833ea173f7a1ba529d9cb'
if ((Get-FileHash -Algorithm SHA256 $rcedit).Hash -ne $rceditExpected) { throw 'SHA-256 do rcedit divergente' }
$desktopIcon = Join-Path $root 'platforms/windows/chessking.ico'
& $rcedit (Join-Path $stage 'ChessKing.exe') --set-icon $desktopIcon --set-file-version "$appVersion.0" --set-product-version "$appVersion.0" --set-version-string ProductName ChessKing --set-version-string FileDescription 'ChessKing - Gerenciador de Torneios' --set-version-string CompanyName 'Prof. Vinicius de Moraes' --set-version-string OriginalFilename 'ChessKing.exe'
if ($LASTEXITCODE -ne 0) { throw 'Falha ao aplicar identidade visual ao executável' }
$defaultApp = Join-Path $stage 'resources/default_app.asar'
if (Test-Path $defaultApp) { Remove-Item -Force $defaultApp }
$desktopApp = Join-Path $stage 'resources/app'
New-Item -ItemType Directory -Path $desktopApp -Force | Out-Null
Copy-Item (Join-Path $root 'platforms/desktop/*') $desktopApp
$desktopVersion = (Get-Content (Join-Path $desktopApp 'package.json') -Raw | ConvertFrom-Json).version
if ($desktopVersion -ne $appVersion) { throw 'Versão Desktop divergente' }
$name = "node-$version-win-x64.zip"
$base = "https://nodejs.org/dist/$version"
$zip = Join-Path $tmp $name
Invoke-WebRequest -Uri "$base/$name" -OutFile $zip -TimeoutSec 120
$nodeManifest = Join-Path $tmp "node-$version-SHASUMS256.txt"
Invoke-WebRequest -Uri "$base/SHASUMS256.txt" -OutFile $nodeManifest -TimeoutSec 30
$manifest = Get-Content -LiteralPath $nodeManifest -Raw -Encoding UTF8
$line = @($manifest -split "`n" | Where-Object { $_.Trim() -match ('^[a-f0-9]{64}\s+' + [regex]::Escape($name) + '$') })
if ($line.Count -ne 1) { throw 'Checksum oficial não localizado' }
$expected = ($line[0].Trim() -split '\s+')[0]
if ((Get-FileHash -Algorithm SHA256 $zip).Hash -ne $expected) { throw 'SHA-256 do runtime divergente' }
Expand-Archive -Path $zip -DestinationPath $tmp
$nodeDir = Join-Path $tmp "node-$version-win-x64"
$runtime = Join-Path $stage 'runtime'
New-Item -ItemType Directory -Path $runtime | Out-Null
Copy-Item (Join-Path $nodeDir 'node.exe') $runtime
Copy-Item (Join-Path $nodeDir 'LICENSE') (Join-Path $runtime 'LICENSE.txt')
foreach ($item in @('server.js','server','core','modules','vendor','LICENSE','README.md','docs','package.json','index.html','live.html','live-display.html','display.html','documents.html','statistics.html','manifest.webmanifest','sw.js','assets')) { Copy-Item (Join-Path $root $item) $stage -Recurse }
$env:GOOS = 'windows'; $env:GOARCH = 'amd64'; $env:CGO_ENABLED = '0'
$launcher = Join-Path $stage 'ChessKing-Host.exe'
& go build -trimpath -ldflags '-s -w' -o $launcher ./platforms/windows/main.go
if ($LASTEXITCODE -ne 0) { throw 'Falha ao compilar lançador' }
& $launcher --check
if ($LASTEXITCODE -ne 0) { throw 'Falha na verificação do executável' }
& (Join-Path $runtime 'node.exe') ./scripts/run-tests.cjs
if ($LASTEXITCODE -ne 0) { throw 'Falha nos testes com o runtime portátil' }
# Exercise the actual packaged launcher and server, without launching a browser.
function Get-FreePort {
  $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, 0)
  $listener.Start()
  try { return $listener.LocalEndpoint.Port } finally { $listener.Stop() }
}
$adminPort = Get-FreePort
$viewerPort = Get-FreePort
while ($viewerPort -eq $adminPort) { $viewerPort = Get-FreePort }
$proc = Start-Process -FilePath $launcher -ArgumentList '--lan','--no-browser',"--port=$adminPort","--lan-port=$viewerPort" -PassThru -WorkingDirectory $stage
try {
  $ready = $false
  for ($i=0; $i -lt 40; $i++) {
    if ($proc.HasExited) { throw 'Lançador terminou prematuramente' }
    try {
      $admin = Invoke-RestMethod "http://127.0.0.1:${adminPort}/api/v1/health" -TimeoutSec 1
      $viewer = Invoke-RestMethod "http://127.0.0.1:${viewerPort}/api/v1/health" -TimeoutSec 1
      if ($admin.mode -eq 'admin' -and $viewer.mode -eq 'viewer' -and $admin.version -eq $appVersion -and $viewer.version -eq $appVersion) { $ready = $true; break }
    } catch { Start-Sleep -Milliseconds 250 }
  }
  if (!$ready) { throw 'Servidor portátil não respondeu nas duas portas' }
  $page = Invoke-WebRequest "http://127.0.0.1:${adminPort}/" -TimeoutSec 3
  # Identify each interface by its functional element, not translated labels.
  if ($page.Content -notmatch 'id="new-tournament"') { throw 'Gerenciador não carregou: controle de novo torneio ausente na rota /' }
  $local = Invoke-WebRequest "http://127.0.0.1:${adminPort}/local/" -TimeoutSec 3
  if ($local.Content -notmatch 'id="openHost"') { throw 'Local clássico não carregou: controle Host ausente na rota /local/' }
  Write-Host 'Gerenciador e Local clássico responderam com os controles esperados.'
  if (!(Test-Path (Join-Path $stage 'data/chessking-host.db'))) { throw 'SQLite não criado' }
} finally {
  if (!$proc.HasExited) { & taskkill.exe /PID $proc.Id /T /F | Out-Null; $proc.WaitForExit() }
  # Only discard the disposable database generated during this CI test.
  $testData = Join-Path $stage 'data'
  if (Test-Path $testData) { Remove-Item -Recurse -Force $testData }
}
# Exercise the real packaged Desktop's native window, Local/Host routing,
# renderer isolation, PDF, private LAN restart, and graceful child shutdown.
$desktopExe = Join-Path $stage 'ChessKing.exe'
$desktopResult = Join-Path $stage 'desktop-smoke-result.json'
$desktopData = Join-Path $stage 'desktop-smoke-data'
$desktopProc = Start-Process -FilePath $desktopExe -ArgumentList '--desktop-smoke' -PassThru -WorkingDirectory $stage
try {
  if (!$desktopProc.WaitForExit(120000)) { throw 'Tempo limite do teste Desktop' }
  if (!(Test-Path $desktopResult)) { throw 'Desktop não produziu resultado do teste' }
  $result = Get-Content $desktopResult -Raw | ConvertFrom-Json
  if (!$result.ok) { throw "Teste Desktop falhou: $($result.error)" }
  if ($result.installed -or $result.persistent -ne (Join-Path $stage 'data')) { throw 'Distribuição portátil usa caminho de dados incorreto' }
  $result.checks | ForEach-Object { Write-Host "Desktop OK: $_" }
  if ($desktopProc.ExitCode -ne 0) { throw 'Desktop encerrou com erro' }
  # Validate that both fixed ports are now released.
  foreach ($port in @(8080,8081)) {
    $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $port)
    try { $listener.Start() } finally { $listener.Stop() }
  }
} finally {
  if (!$desktopProc.HasExited) { & taskkill.exe /PID $desktopProc.Id /T /F | Out-Null; $desktopProc.WaitForExit() }
  if (Test-Path $desktopResult) { Remove-Item -Force $desktopResult }
  if (Test-Path $desktopData) { Remove-Item -Recurse -Force $desktopData }
}
Remove-Item -Recurse -Force $tmp
Write-Host 'Pacote portátil pronto em dist/portable.'
