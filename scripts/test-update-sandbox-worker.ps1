param([string]$InputDirectory='C:\CCLUpdateInputs',[string]$OutputDirectory='C:\CCLUpdateResults')
$ErrorActionPreference='Stop'
$report=[ordered]@{status='running';checks=@();environment='Windows Sandbox';networkDownload=$true}
function Save-Report { $report | ConvertTo-Json -Depth 14 | Set-Content -LiteralPath (Join-Path $OutputDirectory 'result.json') -Encoding UTF8 }
function Pass([string]$Text) { $report.checks+= $Text; Save-Report }
function Require([bool]$Condition,[string]$Text) { if(!$Condition){throw $Text} }
function Api([string]$Base,[string]$Route,$Body=$null) {
    if($null -eq $Body){return Invoke-RestMethod -Uri "$Base/api/$Route" -TimeoutSec 90}
    Invoke-RestMethod -Uri "$Base/api/$Route" -Method Post -Headers @{'X-Chess-Lab'='1'} -ContentType 'application/json' -Body ($Body|ConvertTo-Json -Depth 8 -Compress) -TimeoutSec 90
}
function Base-For($OwnedProcess) {
    $deadline=(Get-Date).AddSeconds(45)
    while((Get-Date)-lt $deadline){$OwnedProcess.Refresh();if($OwnedProcess.HasExited){throw 'O aplicativo de teste encerrou durante a inicialização.'};$connection=Get-NetTCPConnection -OwningProcess $OwnedProcess.Id -State Listen -ErrorAction SilentlyContinue|Where-Object {$_.LocalAddress -eq '127.0.0.1'}|Select-Object -First 1;if($connection){return "http://127.0.0.1:$($connection.LocalPort)"};Start-Sleep -Milliseconds 200}
    throw 'O servidor local da cópia não iniciou.'
}
function Await-Phase([string]$Base,[string[]]$Phases,[int]$Seconds=90) {
    $deadline=(Get-Date).AddSeconds($Seconds)
    while((Get-Date)-lt $deadline){$s=Api $Base 'updates';if($s.phase -in $Phases){return $s};if($s.phase -eq 'error'){throw $s.lastError};Start-Sleep -Milliseconds 300}
    throw 'A atualização excedeu o prazo de homologação.'
}
function Data-Hashes([string]$Root) {
    $values=@{}
    foreach($name in @('training.sqlite3','library.sqlite3','tactics.sqlite3')) {
        $digest=(Get-FileHash -LiteralPath (Join-Path $Root "data\$name") -Algorithm SHA256 -ErrorAction Stop).Hash
        Require ($digest -match '^[A-Fa-f0-9]{64}$') "Hash do banco ausente: $name"
        $values[$name]=$digest
    }
    return $values
}
function Close-Owned($OwnedProcess) {
    Require ($OwnedProcess.CloseMainWindow()) 'Não foi possível fechar a janela do aplicativo de homologação.'
    Require ($OwnedProcess.WaitForExit(30000)) 'O aplicativo de homologação não liberou os arquivos.'
}
$official=$null;$testing=$null
try {
    Save-Report
    $expected=Get-Content -LiteralPath (Join-Path $InputDirectory 'expected.json') -Raw|ConvertFrom-Json
    foreach($name in @('official-setup.exe','testing-baseline.exe')){Require ((Get-FileHash -LiteralPath (Join-Path $InputDirectory $name) -Algorithm SHA256).Hash.ToLowerInvariant() -eq $expected.files.$name) 'O instalador de entrada divergiu do arquivo do host.'}
    foreach($name in @('official-setup.exe','testing-baseline.exe')){$p=Start-Process -FilePath (Join-Path $InputDirectory $name) -ArgumentList '/S' -WindowStyle Hidden -PassThru -Wait;Require ($p.ExitCode -eq 0) "Falha ao preparar $name"}
    $officialExe=Join-Path $env:LOCALAPPDATA 'Chess Context Lab ALIVE\chess-context-lab-alive.exe'
    $testingExe=Join-Path $env:LOCALAPPDATA 'Chess Context Lab TESTES\chess-context-lab-alive.exe'
    $officialRoot=Join-Path $env:LOCALAPPDATA 'lab.chesscontext.alive';$testingRoot=Join-Path $env:LOCALAPPDATA 'lab.chesscontext.alive.testing'
    Require ((Test-Path -LiteralPath $officialExe) -and (Test-Path -LiteralPath $testingExe)) 'As duas instalações devem existir separadamente.'
    $official=Start-Process -FilePath $officialExe -WindowStyle Hidden -PassThru;$officialBase=Base-For $official
    $testing=Start-Process -FilePath $testingExe -WindowStyle Hidden -PassThru;$testingBase=Base-For $testing
    Require ($officialBase -ne $testingBase) 'Os servidores locais não podem compartilhar a mesma porta.'
    $initial=Api $testingBase 'updates';Require ($initial.channel -eq 'testing' -and $initial.currentVersion -eq $expected.baselineVersion -and $initial.canInstall) 'A cópia inicial deve usar o canal e a versão esperados.'
    Pass 'Duas instalações, dois perfis e dois servidores locais funcionam simultaneamente'
    Api $officialBase 'prefs' @{autoReview=$false;volume=29;__update_sentinel='official-untouched'}|Out-Null
    $officialGame=Api $officialBase 'start' @{mode='local';side='white'};$officialGame=Api $officialBase 'move' @{id=$officialGame.id;revision=$officialGame.revision;uci='e2e4'};$officialGame=Api $officialBase 'finish' @{id=$officialGame.id;revision=$officialGame.revision}
    Close-Owned $official
    $officialHash=(Get-FileHash -LiteralPath $officialExe -Algorithm SHA256 -ErrorAction Stop).Hash;$officialData=Data-Hashes $officialRoot
    # Keep the control profile closed between byte-level snapshots. Opening the
    # legacy app runs PRAGMA user_version=5 and may change SQLite's header even
    # without a user edit. Concurrent servers were verified above.
    Api $testingBase 'prefs' @{autoReview=$false;volume=37;__update_sentinel='testing-preserved'}|Out-Null
    $testGame=Api $testingBase 'start' @{mode='local';side='white'};$testGame=Api $testingBase 'move' @{id=$testGame.id;revision=$testGame.revision;uci='d2d4'}
    $pgnFile=Join-Path $testingRoot 'games\Updater-Preservation.pgn';'[Event "Updater preservation"]'|Set-Content -LiteralPath $pgnFile -Encoding UTF8;$pgnHash=(Get-FileHash -LiteralPath $pgnFile -Algorithm SHA256).Hash
    $available=Await-Phase $testingBase @('available') 90;Require ($available.availableVersion -eq $expected.target.version) 'O canal de nuvem anunciou outra versão.'
    Api $testingBase 'updates' @{cmd='download'}|Out-Null;$ready=Await-Phase $testingBase @('ready') 900
    $cached=Join-Path $testingRoot 'updates\package.exe';$downloadHash=(Get-FileHash -LiteralPath $cached -Algorithm SHA256).Hash.ToLowerInvariant();Require ($downloadHash -eq $expected.target.platforms.'windows-x86_64'.sha256) 'O download não corresponde ao instalador homologado.'
    $report.downloadSha256=$downloadHash;Pass 'Download real do GitHub termina com assinatura e hash do pacote homologado'
    $blocked=$false;try{Api $testingBase 'updates' @{cmd='install'}|Out-Null}catch{$blocked=$_.Exception.Response.StatusCode.value__ -eq 400};Require $blocked 'A atualização deve recusar uma partida em andamento.'
    Require ((Api $testingBase ('state?id='+$testGame.id)).history.Count -eq 1) 'A tentativa de atualização alterou a partida.'
    $testGame=Api $testingBase 'finish' @{id=$testGame.id;revision=$testGame.revision};Pass 'Partida em andamento bloqueia a aplicação sem perder o lance'
    Stop-Process -Id $testing.Id -Force;$null=$testing.WaitForExit(15000);Start-Sleep -Seconds 1
    $testing=Start-Process -FilePath $testingExe -WindowStyle Hidden -PassThru;$testingBase=Base-For $testing
    $resumed=Await-Phase $testingBase @('ready') 30;Require ($null -eq $resumed.lastChecked) 'O pacote salvo deveria ser retomado sem outra consulta ou download.'
    Require ((Get-FileHash -LiteralPath $cached -Algorithm SHA256).Hash.ToLowerInvariant() -eq $downloadHash) 'O pacote retomado mudou.';Pass 'Fechar e reabrir retoma o pacote verificado sem novo download'
    $oldPid=$testing.Id;Api $testingBase 'updates' @{cmd='install'}|Out-Null
    $deadline=(Get-Date).AddMinutes(5);$replacement=$null
    while((Get-Date)-lt $deadline){$replacement=Get-Process -Name 'chess-context-lab-alive' -ErrorAction SilentlyContinue|Where-Object {$_.Id -ne $oldPid -and $_.Path -eq $testingExe}|Select-Object -First 1;if($replacement){try{$newBase=Base-For $replacement;$new=Api $newBase 'updates';if($new.currentVersion -eq $expected.target.version){break}}catch{}};Start-Sleep -Milliseconds 500}
    Require ($replacement -and $new.currentVersion -eq $expected.target.version) 'A cópia não reabriu na nova versão.';$testing=$replacement;$testingBase=$newBase
    Pass 'O próprio aplicativo aplica a atualização e reabre na nova versão sem assistente manual'
    $dashboard=Api $testingBase 'dashboard';Require ($dashboard.profile.volume -eq 37 -and $dashboard.profile.__update_sentinel -eq 'testing-preserved') 'Preferências da cópia não foram preservadas.'
    $saved=Api $testingBase ('state?id='+$testGame.id);Require ($saved.history.Count -eq 1 -and $saved.history[0].uci -eq 'd2d4') 'Histórico da cópia não foi preservado.'
    Require ((Get-FileHash -LiteralPath $pgnFile -Algorithm SHA256).Hash -eq $pgnHash) 'O arquivo PGN da cópia mudou.';Pass 'Preferências, histórico e arquivo PGN são preservados'
    $audit=Get-Content -LiteralPath (Join-Path $testingRoot 'updates\last-install.json') -Raw|ConvertFrom-Json;$backup=Join-Path (Join-Path $testingRoot 'backups') $audit.backup;Require (Test-Path -LiteralPath $backup -PathType Leaf) 'Backup anterior à atualização ausente.'
    Add-Type -AssemblyName System.IO.Compression.FileSystem;$zip=[System.IO.Compression.ZipFile]::OpenRead($backup);try{foreach($name in @('data/training.sqlite3','data/library.sqlite3','data/tactics.sqlite3','games/Updater-Preservation.pgn')){Require ($null -ne $zip.GetEntry($name)) "Backup incompleto: $name"}}finally{$zip.Dispose()};Pass 'Backup automático contém os três bancos e o PGN anteriores à aplicação'
    Require ((Get-FileHash -LiteralPath $officialExe -Algorithm SHA256).Hash -eq $officialHash) 'A instalação oficial foi alterada pela cópia.'
    $afterOfficial=Data-Hashes $officialRoot;foreach($name in $officialData.Keys){Require ($officialData[$name] -eq $afterOfficial[$name]) "Dados oficiais divergiram: $name"}
    $report.officialDataBefore=$officialData;$report.officialDataAfter=$afterOfficial
    $official=Start-Process -FilePath $officialExe -WindowStyle Hidden -PassThru;$officialBase=Base-For $official
    Require ((Api $officialBase 'dashboard').profile.__update_sentinel -eq 'official-untouched') 'O perfil oficial foi substituído.'
    Pass 'Executável e bancos oficiais ficam idênticos durante toda a atualização da cópia'
    $report.status='passed';$report.baselineVersion=$expected.baselineVersion;$report.targetVersion=$new.currentVersion;$report.channel=$new.channel;$report.officialUnchanged=$true;$report.cacheResumed=$true;$report.manualInstallerInteraction=$false;$report.backupVerified=$true;Save-Report
}catch{$report.status='failed';$report.error=$_.Exception.Message;Save-Report;throw}
finally{foreach($owned in @($official,$testing)){if($owned){$owned.Refresh();if(!$owned.HasExited){Stop-Process -Id $owned.Id -Force -ErrorAction SilentlyContinue}}}}
