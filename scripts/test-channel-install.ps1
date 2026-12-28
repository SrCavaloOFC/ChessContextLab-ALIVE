param([Parameter(Mandatory=$true)][ValidateSet('preserve','update')][string]$Mode,[Parameter(Mandatory=$true)][string]$BaselineInstaller,[Parameter(Mandatory=$true)][string]$CandidateDirectory,[Parameter(Mandatory=$true)][string]$OutputDirectory,[string]$NodeExe='node')
$ErrorActionPreference='Stop'
function Require([bool]$Condition,[string]$Message){if(!$Condition){throw $Message}}
$hosted=$env:GITHUB_ACTIONS -eq 'true' -and $env:RUNNER_ENVIRONMENT -eq 'github-hosted'
Require ($hosted -or $env:CCL_ISOLATED_WINDOWS_TEST -eq '1') 'Installer tests require a disposable GitHub runner or an explicitly isolated Windows test VM.'
$candidate=Get-Content -LiteralPath (Join-Path $CandidateDirectory 'build.json') -Raw|ConvertFrom-Json
Require ($candidate.channel -in @('official','testing')) 'Invalid channel.'
$product=if($candidate.channel -eq 'testing'){'Chess Context Lab TESTES'}else{'Chess Context Lab ALIVE'}
$identifier=if($candidate.channel -eq 'testing'){'lab.chesscontext.alive.testing'}else{'lab.chesscontext.alive'}
$installRoot=Join-Path $env:LOCALAPPDATA $product;$profile=Join-Path $env:LOCALAPPDATA $identifier;$exe=Join-Path $installRoot 'chess-context-lab-alive.exe'
Require (!(Test-Path -LiteralPath $exe) -and !(Test-Path -LiteralPath (Join-Path $profile 'data'))) 'Refusing to touch an existing installation or player profile.'
$OutputDirectory=[IO.Path]::GetFullPath($OutputDirectory);$null=New-Item -ItemType Directory -Path $OutputDirectory -Force
$report=[ordered]@{status='running';mode=$Mode;channel=$candidate.channel;version=$candidate.version;checks=@();environment=if($hosted){'GitHub-hosted Windows VM'}else{'Isolated Windows test VM'}}
function Save-Report{$report|ConvertTo-Json -Depth 14|Set-Content -LiteralPath (Join-Path $OutputDirectory 'installed-preservation.json') -Encoding UTF8}
function Pass([string]$Text){$report.checks+=$Text;Save-Report}
function Api([string]$Base,[string]$Route,$Body=$null){if($null -eq $Body){return Invoke-RestMethod -Uri "$Base/api/$Route" -TimeoutSec 90};Invoke-RestMethod -Uri "$Base/api/$Route" -Method Post -Headers @{'X-Chess-Lab'='1'} -ContentType 'application/json' -Body ($Body|ConvertTo-Json -Depth 8 -Compress) -TimeoutSec 90}
function Base-For($Owned){$limit=(Get-Date).AddSeconds(60);while((Get-Date)-lt $limit){$Owned.Refresh();if($Owned.HasExited){throw 'Test application exited during startup.'};$c=Get-NetTCPConnection -OwningProcess $Owned.Id -State Listen -ErrorAction SilentlyContinue|Where-Object LocalAddress -eq '127.0.0.1'|Select-Object -First 1;if($c){return "http://127.0.0.1:$($c.LocalPort)"};Start-Sleep -Milliseconds 200};throw 'No loopback server.'}
function Close-Owned($Owned){$Owned.Refresh();if(!$Owned.HasExited){Require ($Owned.CloseMainWindow()) 'Could not close owned test window.';Require ($Owned.WaitForExit(30000)) 'Owned application did not release its files.'}}
function Await-Phase([string]$Base,[string[]]$Phases,[int]$Seconds=90){$limit=(Get-Date).AddSeconds($Seconds);while((Get-Date)-lt $limit){$s=Api $Base 'updates';if($s.phase -in $Phases){return $s};if($s.phase -eq 'error'){throw $s.lastError};Start-Sleep -Milliseconds 250};throw 'Updater phase timed out.'}
function Run-Node {
  param([string[]]$Arguments)
  foreach($argument in $Arguments){Require ($argument -notmatch '["\r\n]' -and !$argument.EndsWith('\')) 'Unsupported verification argument.'}
  $start=New-Object System.Diagnostics.ProcessStartInfo
  $start.FileName=(Get-Command $NodeExe -CommandType Application -ErrorAction Stop|Select-Object -First 1).Source
  $start.Arguments=($Arguments|ForEach-Object {'"'+$_+'"'}) -join ' '
  $start.UseShellExecute=$false;$start.CreateNoWindow=$true;$start.RedirectStandardOutput=$true;$start.RedirectStandardError=$true
  $start.EnvironmentVariables.Remove('GH_TOKEN');$start.EnvironmentVariables.Remove('GITHUB_TOKEN')
  $child=New-Object System.Diagnostics.Process;$child.StartInfo=$start
  try{
    $null=$child.Start();$stdout=$child.StandardOutput.ReadToEndAsync();$stderr=$child.StandardError.ReadToEndAsync()
    if(!$child.WaitForExit(180000)){$child.Kill();throw 'Node verification timed out.'}
    $log=Join-Path $OutputDirectory ('node-'+[guid]::NewGuid().ToString('N')+'.log')
    ($stdout.Result+$stderr.Result)|Set-Content -LiteralPath $log -Encoding UTF8
    if($child.ExitCode -ne 0){throw ('Node verification failed: '+$stderr.Result)}
    Write-Output $stdout.Result.Trim()
  }finally{$child.Dispose()}
}
$owned=$null
try{
  Save-Report
  $installer=Join-Path $CandidateDirectory $candidate.installer
  Require ((Get-FileHash -LiteralPath $installer -Algorithm SHA256 -ErrorAction Stop).Hash.ToLowerInvariant() -eq $candidate.installerSha256) 'Candidate installer hash mismatch.'
  $p=Start-Process -FilePath $BaselineInstaller -ArgumentList '/S' -WindowStyle Hidden -PassThru -Wait;Require ($p.ExitCode -eq 0) 'Baseline installation failed.'
  $owned=Start-Process -FilePath $exe -WindowStyle Hidden -PassThru;$base=Base-For $owned
  $initial=Api $base 'updates';Require ($initial.channel -eq $candidate.channel -and $initial.canInstall) 'Baseline channel is not installed correctly.'
  $report.baselineVersion=$initial.currentVersion
  Api $base 'prefs' @{volume=37;autoReview=$false;autoBackup=$false;__qualification_id='preserved-update-fixture'}|Out-Null
  $game=Api $base 'start' @{mode='local';side='white'};$game=Api $base 'move' @{id=$game.id;revision=$game.revision;uci='d2d4'}
  $pgn=Join-Path $profile 'games/CI-Preservation.pgn';'[Event "CI preservation"]'|Set-Content -LiteralPath $pgn -Encoding UTF8
  if($Mode -eq 'update'){
    Require ([version]$initial.currentVersion -lt [version]$candidate.version) 'Live updater fixture must be older than the published candidate.'
    $available=Await-Phase $base @('available');Require ($available.availableVersion -eq $candidate.version) 'Feed announced another candidate.'
    Api $base 'updates' @{cmd='download'}|Out-Null;$null=Await-Phase $base @('ready') 900
    $download=(Get-FileHash -LiteralPath (Join-Path $profile 'updates/package.exe') -Algorithm SHA256 -ErrorAction Stop).Hash.ToLowerInvariant()
    Require ($download -eq $candidate.installerSha256) 'Real signed download differs from qualified candidate.';$report.downloadSha256=$download
    Pass 'Real channel download passed signature verification and matched the qualified hash'
    $blocked=$false;try{Api $base 'updates' @{cmd='install'}|Out-Null}catch{$blocked=$_.Exception.Response.StatusCode.value__ -eq 400};Require $blocked 'Active game did not block installation.'
    Require ((Api $base ('state?id='+$game.id)).history.Count -eq 1) 'Blocked installation changed the saved move.';Pass 'Active game blocks installation without losing the move'
  }
  $game=Api $base 'finish' @{id=$game.id;revision=$game.revision}
  if($Mode -eq 'update'){
    $timed=Api $base 'tactic/start' @{mode='race';limit=600};$blocked=$false
    try{Api $base 'updates' @{cmd='install'}|Out-Null}catch{$blocked=$_.Exception.Response.StatusCode.value__ -eq 400};Require $blocked 'Timed training did not block installation.'
    Api $base 'tactic/abandon' @{token=$timed.token}|Out-Null;Pass 'Timed training blocks installation'
  }
  # Dashboard creates today's daily challenge. Complete that initialization
  # before the backup so the backup and the later closed-profile snapshot
  # refer to the same saved state, regardless of WebView startup timing.
  Api $base 'dashboard'|Out-Null
  $backup=Api $base 'backup' @{};Close-Owned $owned
  $snapshot=Join-Path $OutputDirectory 'before-profile.json';Run-Node -Arguments @((Join-Path $PSScriptRoot 'profile-preservation.mjs'),'snapshot',$profile,$snapshot)
  if($Mode -eq 'preserve'){
    $p=Start-Process -FilePath $installer -ArgumentList '/S' -WindowStyle Hidden -PassThru -Wait;Require ($p.ExitCode -eq 0) 'Candidate installation failed.'
    $owned=Start-Process -FilePath $exe -WindowStyle Hidden -PassThru;$base=Base-For $owned
  }else{
    $owned=Start-Process -FilePath $exe -WindowStyle Hidden -PassThru;$base=Base-For $owned
    $cached=Await-Phase $base @('ready') 45;Require ($null -eq $cached.lastChecked) 'Cached package was not resumed offline.';Pass 'Verified cached package resumes after restart without another download'
    $oldPid=$owned.Id;Api $base 'updates' @{cmd='install'}|Out-Null;$limit=(Get-Date).AddMinutes(5);$replacement=$null
    while((Get-Date)-lt $limit){$replacement=Get-Process -Name 'chess-context-lab-alive' -ErrorAction SilentlyContinue|Where-Object {$_.Id -ne $oldPid -and $_.Path -eq $exe}|Select-Object -First 1;if($replacement){try{$newBase=Base-For $replacement;$s=Api $newBase 'updates';if($s.currentVersion -eq $candidate.version){break}}catch{}};Start-Sleep -Milliseconds 400}
    Require ($replacement -and $s.currentVersion -eq $candidate.version) 'Updater did not restart the new version.';$owned=$replacement;$base=$newBase
    Pass 'Tauri applies the package and restarts without manual installer interaction'
  }
  $status=Api $base 'updates';Require ($status.currentVersion -eq $candidate.version -and $status.channel -eq $candidate.channel -and $status.canInstall) 'Installed version/channel/updater mismatch.'
  $dash=Api $base 'dashboard';Require ($dash.profile.volume -eq 37 -and $dash.profile.__qualification_id -eq 'preserved-update-fixture') 'Preferences were lost.'
  $saved=Api $base ('state?id='+$game.id);Require ($saved.history.Count -eq 1 -and $saved.history[0].uci -eq 'd2d4') 'Game history was lost.'
  Pass 'Installed version, channel, updater, preferences and game history are correct'
  if($Mode -eq 'update'){$audit=Get-Content -LiteralPath (Join-Path $profile 'updates/last-install.json') -Raw|ConvertFrom-Json;Require ($audit.to -eq $candidate.version) 'Install audit missing.';$backupName=$audit.backup}else{$backupName=$backup.file}
  Close-Owned $owned
  Run-Node -Arguments @((Join-Path $PSScriptRoot 'profile-preservation.mjs'),'compare',$snapshot,$profile,(Join-Path $OutputDirectory 'data-preserved.json'))
  Pass 'All existing database rows and saved PGNs survived the installation'
  $zipPath=Join-Path (Join-Path $profile 'backups') $backupName;Require (Test-Path -LiteralPath $zipPath) 'Backup ZIP missing.'
  Add-Type -AssemblyName System.IO.Compression.FileSystem;$restore=Join-Path $OutputDirectory 'restored-backup'
  [System.IO.Compression.ZipFile]::ExtractToDirectory($zipPath,$restore)
  Run-Node -Arguments @((Join-Path $PSScriptRoot 'profile-preservation.mjs'),'compare',$snapshot,$restore,(Join-Path $OutputDirectory 'backup-preserved.json'))
  Pass 'Extracted backup contains valid databases and preserves the same saved data'
  $payloadExe=Join-Path $CandidateDirectory 'payload/chess-context-lab-alive.exe'
  if(Test-Path -LiteralPath $payloadExe){Run-Node -Arguments @((Join-Path $PSScriptRoot 'profile-preservation.mjs'),'executable',$payloadExe,$exe,(Join-Path $OutputDirectory 'installed-executable.json'))}
  $report.status='passed';$report.installedPath=$exe;$report.resources=Join-Path $installRoot 'resources';$report.profile=$profile;$report.databasePreservation=Get-Content -LiteralPath (Join-Path $OutputDirectory 'data-preserved.json') -Raw|ConvertFrom-Json;$report.backupRestored=$true;$report.manualInstallerInteraction=$false;Save-Report
}catch{$report.status='failed';$report.error=$_.Exception.Message;Save-Report;throw}
finally{if($owned){$owned.Refresh();if(!$owned.HasExited){Close-Owned $owned}}}
