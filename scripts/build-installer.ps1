$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Set-Location $root
$version = (& node -p "require('./package.json').version").Trim()
if ($LASTEXITCODE -ne 0 -or $version -notmatch '^\d+\.\d+\.\d+$') { throw 'Versão inválida' }
$portable = (Resolve-Path (Join-Path $root 'dist/portable')).Path
if (!(Test-Path (Join-Path $portable 'ChessKing.exe'))) { throw 'Compile e teste o pacote portátil primeiro' }
foreach ($name in @('data','desktop-smoke-data','desktop-smoke-result.json','chessking-installed.flag')) {
  if (Test-Path (Join-Path $portable $name)) { throw "Pacote contém arquivo de dados ou marcador indevido: $name" }
}
$installerDir = Join-Path $root 'dist/installer'
New-Item -ItemType Directory -Force -Path $installerDir | Out-Null
$iscc = Join-Path ${env:ProgramFiles(x86)} 'Inno Setup 6/ISCC.exe'
if (!(Test-Path $iscc)) {
  $command = Get-Command ISCC.exe -ErrorAction SilentlyContinue
  if ($command) { $iscc = $command.Source }
}
if (!(Test-Path $iscc)) {
  & choco install innosetup -y --no-progress
  if ($LASTEXITCODE -ne 0) { throw 'Inno Setup não instalado' }
  $iscc = Join-Path ${env:ProgramFiles(x86)} 'Inno Setup 6/ISCC.exe'
}
if (!(Test-Path $iscc)) { throw 'Compilador ISCC.exe não localizado' }
$source = Join-Path $root 'platforms/windows/ChessKing.iss'
& $iscc "/DAppVersion=$version" "/DPortableDir=$portable" "/DOutputDir=$installerDir" $source
if ($LASTEXITCODE -ne 0) { throw 'Falha ao compilar o instalador' }
$setup = Join-Path $installerDir "ChessKing-v$version-Setup-x64.exe"
if (!(Test-Path $setup)) { throw 'Instalador não foi produzido' }

# Acceptance test ONLY on the disposable Windows GitHub runner. Never install
# or uninstall on a developer's actual machine as part of a local build.
if ($env:GITHUB_ACTIONS -eq 'true' -and $env:RUNNER_ENVIRONMENT -eq 'github-hosted') {
  $testRoot = Join-Path $env:RUNNER_TEMP ("chessking-install-" + [guid]::NewGuid().ToString('N'))
  $persistent = Join-Path (Join-Path $env:LOCALAPPDATA 'ChessKing') 'data'
  if (Test-Path $persistent) { throw 'Pasta de dados existente: teste não pode usar dados do usuário' }
  $testUninstaller = Join-Path $testRoot 'unins000.exe'
  $marker = Join-Path $persistent 'installer-preservation.txt'
  $sentinel = [guid]::NewGuid().ToString()
  $db = Join-Path $persistent 'chessking-host.db'
  $dbHash = $null
  function Run-Setup {
    $argsSetup = @('/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART','/SP-',"/DIR=`"$testRoot`"")
    $p = Start-Process -FilePath $setup -ArgumentList $argsSetup -PassThru -Wait
    if ($p.ExitCode -ne 0) { throw "Instalação de teste falhou: $($p.ExitCode)" }
  }
  function Check-Data {
    if (!(Test-Path $marker) -or (Get-Content $marker -Raw) -ne $sentinel) { throw 'Dados não foram preservados' }
    if ($dbHash -and (!(Test-Path $db) -or (Get-FileHash -Algorithm SHA256 -LiteralPath $db).Hash -ne $dbHash)) { throw 'Banco SQLite não foi preservado' }
  }
  try {
    Run-Setup
    if (!(Test-Path (Join-Path $testRoot 'chessking-installed.flag'))) { throw 'Marcador de instalação ausente' }
    if (Test-Path (Join-Path $testRoot 'ChessKing-Host.exe')) { throw 'Instalador não deve conter o antigo lançador' }
    New-Item -ItemType Directory -Path $persistent -Force | Out-Null
    Set-Content -LiteralPath $marker -Value $sentinel -NoNewline
    $exe = Join-Path $testRoot 'ChessKing.exe'
    $p = Start-Process -FilePath $exe -ArgumentList '--desktop-smoke' -PassThru -WorkingDirectory $testRoot
    try {
      if (!$p.WaitForExit(120000)) { throw 'Tempo limite do Desktop instalado' }
      $resultFile = Join-Path $testRoot 'desktop-smoke-result.json'
      if (!(Test-Path $resultFile)) { throw 'Resultado de teste instalado ausente' }
      $result = Get-Content -LiteralPath $resultFile -Raw | ConvertFrom-Json
      if (!$result.ok) { throw "Desktop instalado falhou: $($result.error)" }
      if (!$result.installed -or $result.persistent -ne $persistent) { throw 'Pasta de dados da edição instalada incorreta' }
      if ($p.ExitCode -ne 0) { throw 'Desktop instalado encerrou com erro' }
      $result.checks | ForEach-Object { Write-Host "Desktop instalado OK: $_" }
      Copy-Item -LiteralPath (Join-Path $testRoot 'desktop-smoke-data/chessking-host.db') -Destination $db
      $dbHash = (Get-FileHash -Algorithm SHA256 -LiteralPath $db).Hash
    } finally {
      if (!$p.HasExited) { & taskkill.exe /PID $p.Id /T /F | Out-Null; $p.WaitForExit() }
      foreach ($name in @('desktop-smoke-data','desktop-smoke-result.json')) {
        $target = Join-Path $testRoot $name
        if (Test-Path $target) { Remove-Item -Recurse -Force $target }
      }
    }
    # Reinstall same release to exercise the replacement mechanics; check data.
    Run-Setup
    Check-Data
    $u = Start-Process -FilePath $testUninstaller -ArgumentList '/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART' -Wait -PassThru
    if ($u.ExitCode -ne 0) { throw 'Desinstalação de teste falhou' }
    Check-Data
    if (Test-Path $exe) { throw 'Desinstalação deixou executável instalado' }
    Write-Host 'Instalação, execução, reinstalação e desinstalação preservaram dados.'
  } finally {
    if (Test-Path $testUninstaller) { Start-Process -FilePath $testUninstaller -ArgumentList '/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART' -Wait }
    if (Test-Path $marker) { Remove-Item -LiteralPath $marker -Force }
    if (Test-Path $db) { Remove-Item -LiteralPath $db -Force }
    if ((Test-Path $persistent) -and !(Get-ChildItem -LiteralPath $persistent -Force)) { Remove-Item -LiteralPath $persistent }
    if (Test-Path $testRoot) { Remove-Item -LiteralPath $testRoot -Recurse -Force }
  }
} else {
  Write-Host 'Teste de instalação reservado ao runner GitHub hospedado.'
}
$hash = (Get-FileHash -Algorithm SHA256 -LiteralPath $setup).Hash.ToLowerInvariant()
Set-Content -LiteralPath (Join-Path $installerDir 'SHA256SUMS.txt') -Value "$hash  $([IO.Path]::GetFileName($setup))" -Encoding ascii
Write-Host "Instalador pronto: $setup"
