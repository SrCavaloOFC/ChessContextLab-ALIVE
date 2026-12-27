param([string]$WorkDir, [switch]$AllowAdministrator, [switch]$Sandbox, [string]$ExpectedSignerThumbprint, [switch]$TrustLocalCertificate, [string]$ExpectedVersion = '5.2.0')
$ErrorActionPreference = 'Stop'
$report = [ordered]@{ status = 'running'; checks = @(); standardUser = $false }
$reportPath = Join-Path $WorkDir 'result.json'
$installer = Join-Path $WorkDir 'setup.exe'
$dataPath = $null
$uninstallKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*'
$env:CHESS_CONTEXT_PORT = '18765'
$base = 'http://127.0.0.1:18765/api/'
$app = $null

function Add-Check($Name) {
    $report.checks += $Name
    $report | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $reportPath -Encoding UTF8
}
function Require($Condition, $Description) {
    if (-not $Condition) { throw $Description }
}
function Set-Phase($Name) {
    $report['phase']=$Name
    $report | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $reportPath -Encoding UTF8
}
function Test-InstallerSignature {
    if (-not $ExpectedSignerThumbprint) { return }
    $before = Get-AuthenticodeSignature -LiteralPath $installer
    Require ($before.SignerCertificate.Thumbprint -eq $ExpectedSignerThumbprint) 'Unexpected installer signing certificate'
    Require ($null -ne $before.TimeStamperCertificate) 'Installer has no Authenticode timestamp'
    if ($TrustLocalCertificate) {
        Require $Sandbox 'A local signing certificate may only be trusted inside the disposable Sandbox'
        Require ($before.Status -ne 'Valid') 'Local test certificate was already trusted in the new Sandbox'
        $certificate = Join-Path $WorkDir 'signing.cer'
        $publicCertificate = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2($certificate)
        Require ($publicCertificate.Thumbprint -eq $ExpectedSignerThumbprint) 'The supplied public certificate does not match the installer'
        Import-Certificate -FilePath $certificate -CertStoreLocation 'Cert:\LocalMachine\Root' | Out-Null
    }
    $verified = Get-AuthenticodeSignature -LiteralPath $installer
    Require ($verified.Status -eq 'Valid') "Authenticode verification failed: $($verified.Status) $($verified.StatusMessage)"
    $report.signature = @{
        statusBeforeTrust = $before.Status.ToString()
        statusAfterTrust = $verified.Status.ToString()
        localTrustOnly = [bool]$TrustLocalCertificate
        signer = $verified.SignerCertificate.Subject
        issuer = $verified.SignerCertificate.Issuer
        thumbprint = $verified.SignerCertificate.Thumbprint
        timestampSigner = $verified.TimeStamperCertificate.Subject
    }
    Add-Check 'Authenticode signer, timestamp and signature verified in the new Windows instance'
    $tampered = Join-Path $env:TEMP ('ccl-tampered-' + [guid]::NewGuid().ToString('N') + '.exe')
    try {
        Copy-Item -LiteralPath $installer -Destination $tampered
        $stream = [IO.File]::Open($tampered,[IO.FileMode]::Open,[IO.FileAccess]::ReadWrite,[IO.FileShare]::None)
        try {
            $stream.Position = 4096
            $byte = $stream.ReadByte()
            Require ($byte -ge 0) 'Installer is unexpectedly truncated'
            $stream.Position = 4096
            $stream.WriteByte([byte]($byte -bxor 1))
        } finally { $stream.Dispose() }
        $tamperSignature = Get-AuthenticodeSignature -LiteralPath $tampered
        $report.signature.tamperedStatus = $tamperSignature.Status.ToString()
        Require ($tamperSignature.Status -eq 'HashMismatch') "Tampered installer integrity check returned $($tamperSignature.Status)"
        Add-Check 'Authenticode detected a modified byte in the installer'
    } finally {
        if (Test-Path -LiteralPath $tampered) { Remove-Item -LiteralPath $tampered -Force }
    }
}
function Get-Installation {
    Get-ItemProperty $uninstallKey -ErrorAction SilentlyContinue |
        Where-Object { $_.DisplayName -eq 'Chess Context Lab ALIVE' } | Select-Object -First 1
}
function Run-Setup {
    Set-Phase ('Installing ' + [IO.Path]::GetFileName($installer))
    $p = Start-Process -FilePath $installer -ArgumentList '/S' -WindowStyle Hidden -PassThru -Wait
    Require ($p.ExitCode -eq 0) "Installer exit code $($p.ExitCode)"
    $entry = Get-Installation
    Require ($null -ne $entry) 'Missing per-user uninstall registration'
    $folder = $entry.InstallLocation.Trim('"')
    $exe = Join-Path $folder 'chess-context-lab-alive.exe'
    Require (Test-Path -LiteralPath $exe -PathType Leaf) 'Installed executable missing'
    Require (Test-Path -LiteralPath (Join-Path $folder 'resources\static\index.html')) 'Installed frontend missing'
    $report['executableSha256'] = (Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash.ToLowerInvariant()
    $frontend = @{}
    foreach ($file in Get-ChildItem -LiteralPath (Join-Path $folder 'resources\static') -File) {
        $frontend[$file.Name] = (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
    }
    $report['frontendSha256'] = $frontend
    return $exe
}
function Get-Api($Route) { Invoke-RestMethod -Uri ($base + $Route) -TimeoutSec 3 -ErrorAction Stop }
function Post-Api($Route, $Body) {
    Invoke-RestMethod -Uri ($base + $Route) -Method Post -ContentType 'application/json; charset=utf-8' -Headers @{'X-Chess-Lab'='1'} -Body ([Text.Encoding]::UTF8.GetBytes(($Body | ConvertTo-Json -Compress))) -TimeoutSec 10 -ErrorAction Stop
}
function Set-Prefs($Prefs) { Post-Api 'prefs' $Prefs }
function Start-Installed($Exe) {
    Set-Phase 'Starting installed application and waiting for native UI validation'
    $resourcePath = Join-Path (Split-Path -Parent $Exe) 'resources'
    $script:app = Start-Process -FilePath $Exe -ArgumentList @('--desktop-test', '--data-dir', "`"$dataPath`"", '--resources', "`"$resourcePath`"") -WindowStyle Hidden -PassThru
    $deadline = (Get-Date).AddSeconds(90)
    while ((Get-Date) -lt $deadline) {
        $script:app.Refresh()
        if ($script:app.HasExited) { throw "Installed application exited $($script:app.ExitCode)" }
        try { $dash = Get-Api 'dashboard'; if ($dash.profile.__native_test.status) { return $dash } } catch {}
        Start-Sleep -Milliseconds 500
    }
    throw 'WebView2 did not report the native test result'
}
function Stop-Installed {
    if ($script:app) {
        $script:app.Refresh()
        if (-not $script:app.HasExited) { Stop-Process -Id $script:app.Id -Force; $script:app.WaitForExit() }
        $script:app = $null
    }
}
function Uninstall-App {
    $entry = Get-Installation
    $folder = $entry.InstallLocation.Trim('"')
    $uninstall = Join-Path $folder 'uninstall.exe'
    Require (Test-Path -LiteralPath $uninstall -PathType Leaf) 'Uninstaller missing'
    $p = Start-Process -FilePath $uninstall -ArgumentList '/S' -WindowStyle Hidden -PassThru -Wait
    Require ($p.ExitCode -eq 0) "Uninstaller exit code $($p.ExitCode)"
    Require (-not (Test-Path -LiteralPath (Join-Path $folder 'chess-context-lab-alive.exe'))) 'Application remains after uninstall'
    Require ($null -eq (Get-Installation)) 'Uninstall registration remains'
}

try {
    # CreateProcessWithLogon may inherit the calling administrator's environment.
    # Resolve the logged-on disposable account's real profile before checking data
    # or starting NSIS/WebView2; never test against the caller's LocalAppData.
    $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
    $profileKey = 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\ProfileList\' + $identity.User.Value
    $profileRoot = [Environment]::ExpandEnvironmentVariables((Get-ItemProperty -LiteralPath $profileKey -Name ProfileImagePath).ProfileImagePath)
    Require ([IO.Path]::IsPathRooted($profileRoot)) 'Disposable account profile is not absolute'
    Require ($Sandbox -or (Split-Path -Leaf $profileRoot) -match '^CCLTest_[a-f0-9]{10}$') 'Qualification requires a disposable test account'
    $env:USERPROFILE = $profileRoot
    $env:LOCALAPPDATA = Join-Path $profileRoot 'AppData\Local'
    $env:APPDATA = Join-Path $profileRoot 'AppData\Roaming'
    $env:TEMP = Join-Path $env:LOCALAPPDATA 'Temp'
    $env:TMP = $env:TEMP
    $dataPath = Join-Path $env:LOCALAPPDATA 'lab.chesscontext.alive'
    $os = Get-CimInstance Win32_OperatingSystem
    $report.windows = @{ caption = $os.Caption; version = $os.Version; build = $os.BuildNumber }
    $report.installerSha256 = (Get-FileHash -LiteralPath $installer -Algorithm SHA256).Hash.ToLowerInvariant()
    $runtimeKey = 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}'
    $report.webviewBeforeInstall = (Get-ItemProperty -LiteralPath $runtimeKey -Name pv -ErrorAction SilentlyContinue).pv
    $principal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
    $report.standardUser = -not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
    Require ($report.standardUser -or $AllowAdministrator) 'Qualification user is administrator'
    Require (-not (Test-Path -LiteralPath $dataPath)) 'Profile already contains app data'
    Require ($null -eq (Get-Installation)) 'Profile already contains installation'
    if ($Sandbox) {
        $report.environment = 'Windows Sandbox (fresh OS instance)'
        Add-Check 'Fresh Windows Sandbox, no application data or registration'
        # Exercise the installer from inside the sandbox filesystem, independently of the mapped host directory.
        $localInstaller = Join-Path $env:TEMP 'ChessContextLab-qualification-setup.exe'
        Copy-Item -LiteralPath $installer -Destination $localInstaller -Force
        $installer = $localInstaller
    } else {
        Add-Check 'Fresh standard Windows user, no application data or registration'
    }
    Test-InstallerSignature
    $offlineRuntime=Join-Path $WorkDir 'webview2-offline.exe'
    if (Test-Path -LiteralPath $offlineRuntime) {
        Require $Sandbox 'Offline dependency preparation is restricted to the disposable Sandbox'
        Set-Phase 'Preparing Microsoft offline WebView2 runtime in the fresh OS'
        $runtimeSignature=Get-AuthenticodeSignature -LiteralPath $offlineRuntime
        Require ($runtimeSignature.Status -eq 'Valid' -and $runtimeSignature.SignerCertificate.Subject -match 'Microsoft Corporation') 'Offline WebView2 signature is not valid'
        $report['offlineWebView2Sha256']=(Get-FileHash -LiteralPath $offlineRuntime -Algorithm SHA256).Hash.ToLowerInvariant()
        $runtimeProcess=Start-Process -FilePath $offlineRuntime -ArgumentList '/silent /install' -WindowStyle Hidden -PassThru
        if (-not $runtimeProcess.WaitForExit(240000)) { Stop-Process -Id $runtimeProcess.Id -Force; throw 'Offline runtime installation timed out' }
        Require ($runtimeProcess.ExitCode -eq 0 -or $runtimeProcess.ExitCode -eq 3010) "Offline runtime exit code $($runtimeProcess.ExitCode)"
        $report['webviewProvidedOffline']=$true
        Add-Check 'Prepared the fresh OS with the officially signed Microsoft offline WebView2 dependency'
    }
    $previousInstaller = Join-Path $WorkDir 'previous-setup.exe'
    $legacyGame = $null
    if (Test-Path -LiteralPath $previousInstaller) {
        $report['previousInstallerSha256']=(Get-FileHash -LiteralPath $previousInstaller -Algorithm SHA256).Hash.ToLowerInvariant()
        $newInstaller = $installer
        $installer = $previousInstaller
        $legacyExe = Run-Setup
        $legacyDash = Start-Installed $legacyExe
        Require ($legacyDash.profile.__native_test.status -eq 'passed') 'Legacy version could not create its profile'
        $null = Set-Prefs @{ name = 'Legacy upgrade profile'; autoReview = $false; __native_test = $null }
        $legacyMemory = Post-Api 'mind' @{ cmd = 'memory' }
        Require ($legacyMemory.games.Count -ge 1) 'Previous release has no saved MIND session'
        $legacyGame = Get-Api ('state?id=' + $legacyMemory.games[0].id)
        $legacyReview = Post-Api 'mind' @{ cmd = 'get'; id = $legacyGame.id }
        Require $legacyReview.review.complete 'Previous release review is incomplete'
        $null = Post-Api 'mind' @{ cmd = 'note'; id = $legacyGame.id; ply = 1; note = 'Upgrade keeps my review note'; intent = 'Intent from previous release'; star = $true }
        $legacyBackupCount = @(Get-ChildItem -LiteralPath (Join-Path $dataPath 'backups') -Filter 'pre-mind-*.sqlite3').Count
        $report['previousVersion'] = (Get-Installation).DisplayVersion
        Stop-Installed
        $installer = $newInstaller
        Add-Check 'Installed the previous release and created a real legacy profile before upgrade'
    }
    $exe = Run-Setup
    Add-Check 'Silent current-user NSIS installation and installed resource resolution'
    $dash = Start-Installed $exe
    $native = $dash.profile.__native_test
    Require ($native.status -eq 'passed') "Native test failed: $($native.error)"
    Require ($native.version -eq $ExpectedVersion -and $native.flow.quickSettingsSaved -and $native.flow.originalPcmPeak -gt 0 -and $native.flow.queue.Count -eq 4) 'Installed FLOW queue, settings, version or PCM qualification missing'
    Require ($native.flow.terminalMate.landingSound -and $native.flow.terminalMate.resultSoundNotDuplicated) 'Installed terminal mate sound was lost or duplicated'
    if ([version]$ExpectedVersion -ge [version]'5.2.1') { Require ($native.stability.recoveredActions.Count -eq 4 -and $native.stability.mutatingRetries -eq $false) 'Installed stability recovery qualification missing' }
    if ([version]$ExpectedVersion -ge [version]'6.0.0') { Require ($native.aurea.primaryNavigation -eq 10 -and $native.aurea.dailySquares -eq 64 -and $native.aurea.metricsAvailable -and $native.aurea.themesSaved.Count -eq 2) 'Installed AUREA dashboard or theme qualification missing' }
    Require ($native.board -eq 64 -and $native.bank -eq 102347 -and $native.moves.Count -eq 2) 'Native WebView2 results incorrect'
    Require (Test-Path -LiteralPath (Join-Path $dataPath 'data\training.sqlite3')) 'Default profile database missing'
    $report.native = $native
    Require ($native.mind.reviewed -eq 2 -and $native.mind.learning) 'MIND review or learning failed in installed WebView2'
    Add-Check 'MIND review, real evidence, trainer artwork and learning worked in installed WebView2'
    if ($legacyGame) {
        Require ($dash.profile.name -eq 'Legacy upgrade profile') 'Upgrade lost legacy preferences'
        $preserved = Get-Api ('state?id=' + $legacyGame.id)
        Require ($preserved.history.Count -eq $legacyGame.history.Count -and $preserved.history[0].uci -eq $legacyGame.history[0].uci) 'Upgrade lost legacy moves'
        $upgradedReview = Post-Api 'mind' @{ cmd = 'get'; id = $legacyGame.id }
        Require ($upgradedReview.review.entries.Count -eq $legacyReview.review.entries.Count) 'Upgrade lost previous MIND evidence'
        Require (@($upgradedReview.notes | Where-Object { $_.ply -eq 1 -and $_.note -eq 'Upgrade keeps my review note' -and $_.intent -eq 'Intent from previous release' }).Count -eq 1) 'Upgrade lost review note or intent'
        $backupCount = @(Get-ChildItem -LiteralPath (Join-Path $dataPath 'backups') -Filter 'pre-mind-*.sqlite3').Count
        Require ($backupCount -ge $legacyBackupCount) 'Upgrade removed an existing database backup'
        if ($report.previousVersion -eq '5.1.0') { Require ($backupCount -gt $legacyBackupCount) 'MIND schema extension did not create its required backup' }
        Require ((Get-Installation).DisplayVersion -eq $ExpectedVersion) 'Unexpected version after upgrade'
        Add-Check ('Upgraded the previous release to '+$ExpectedVersion+', preserved preferences, game, evidence, notes and existing SQLite backups')
    }
    $health = Get-Api 'health'
    Require ($health.total -eq 5004 -and $health.engine) 'Engine or game library missing'
    $report.engine = $health.engine
    Add-Check 'Real WebView2, 64 squares, 102347 puzzles, game library and Stockfish reply'
    $null = Set-Prefs @{ autoReview = $false }
    if ($dash.active.id) { $null = Post-Api 'finish' @{ id = $dash.active.id; revision = $dash.active.revision } }
    $tableRoot = if ($Sandbox) { $env:TEMP } else { $WorkDir }
    $tableDir = Join-Path $tableRoot ('Syzygy ' + [char]0x6B8B + [char]0x5C40)
    $null = New-Item -ItemType Directory -Path $tableDir
    Copy-Item -LiteralPath (Join-Path $WorkDir 'KQvK.rtbw') -Destination $tableDir
    Copy-Item -LiteralPath (Join-Path $WorkDir 'KQvK.rtbz') -Destination $tableDir
    $null = Set-Prefs @{ syzygy = $tableDir; autoReview = $false }
    Require ((Get-Api 'health').table_count -eq 2) 'Installed app could not load external Syzygy table files'
    $result = Post-Api 'study' @{ fen = '7k/8/8/8/8/8/2Q5/K7 w - - 0 1'; search = $true }
    Require ($result.table -match 'DTZ' -and ($result.lines | Where-Object tbhits -GT 0)) 'Installed Stockfish did not access external tables'
    $report.syzygy = @{ table = $result.table; hits = ($result.lines | Measure-Object -Property tbhits -Sum).Sum }
    Add-Check 'Installed app used external WDL and DTZ tables in a Unicode folder'
    $learningBefore = Post-Api 'mind' @{ cmd = 'memory' }
    Require ($learningBefore.games.Count -ge 1) 'Installed MIND did not persist a review session'
    $preservedReviewId = $learningBefore.games[0].id
    $null = Set-Prefs @{ name = 'Qualification persistence'; __native_test = $null }
    Stop-Installed
    Uninstall-App
    Require (Test-Path -LiteralPath (Join-Path $dataPath 'data\training.sqlite3')) 'Player data was removed by uninstall'
    Add-Check 'Uninstalled binaries and registration, preserved player database'
    $exe = Run-Setup
    $dash = Start-Installed $exe
    Require ($dash.profile.name -eq 'Qualification persistence') 'Player profile not recovered after reinstall'
    $savedReview = Post-Api 'mind' @{ cmd = 'get'; id = $preservedReviewId }
    Require ($savedReview.review.complete -and $savedReview.review.entries.Count -eq 2) 'MIND review was not preserved across reinstall'
    Add-Check 'Previously analyzed MIND session and evidence survived uninstall and reinstall'
    Add-Check 'Reinstalled executable recovered player profile and data'
    Stop-Installed
    Uninstall-App
    Add-Check 'Second uninstall succeeded'
    $report.status = 'passed'
} catch {
    $report.status = 'failed'
    $report.error = $_.Exception.Message
    $report['errorLine'] = $_.InvocationInfo.ScriptLineNumber
    $report['errorStatement'] = $_.InvocationInfo.Line.Trim()
} finally {
    Stop-Installed
    $report | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $reportPath -Encoding UTF8
}
if ($report.status -ne 'passed') { exit 1 }
