# Runs the installation qualification inside a new Windows Sandbox instance.
param([string]$Installer, [string]$ExpectedSignerThumbprint, [string]$LocalSigningCertificate, [string]$ReportName = 'alive-sandbox-qualification.json', [string]$PreviousInstaller, [string]$OfflineWebView2, [switch]$Offline, [string]$ExpectedVersion)
$ErrorActionPreference = 'Stop'
if (-not $ExpectedVersion) { $ExpectedVersion = (Get-Content (Join-Path $PSScriptRoot '..\src-alive\tauri.conf.json') -Raw | ConvertFrom-Json).version }
if ($ExpectedVersion -notmatch '^\d+\.\d+\.\d+$') { throw 'Invalid expected version' }
if (-not $Installer) { $version = (Get-Content (Join-Path $PSScriptRoot '..\src-alive\tauri.conf.json') -Raw | ConvertFrom-Json).version; $Installer = Join-Path $PSScriptRoot "..\target\release\bundle\nsis\Chess Context Lab ALIVE_${version}_x64-setup.exe" }
$sandbox = Join-Path $env:SystemRoot 'System32\WindowsSandbox.exe'
if (-not (Test-Path -LiteralPath $sandbox -PathType Leaf)) { throw 'Windows Sandbox is not enabled on this host' }
$systemDisk = Get-PSDrive -Name $env:SystemDrive.TrimEnd(':')
if ($systemDisk.Free -lt 8GB) { throw 'Windows Sandbox qualification requires at least 8 GiB free on the system disk for its disposable OS and offline runtime' }
$qualificationRoot = Join-Path $PSScriptRoot '..\dist\.test-profiles\sandbox-qualification'
$work = Join-Path $qualificationRoot ('run-' + [guid]::NewGuid().ToString('N'))
$null = New-Item -ItemType Directory -Path $work -Force
$work = (Resolve-Path -LiteralPath $work).Path
Copy-Item -LiteralPath (Resolve-Path -LiteralPath $Installer).Path -Destination (Join-Path $work 'setup.exe') -Force
if ($PreviousInstaller) { Copy-Item -LiteralPath (Resolve-Path -LiteralPath $PreviousInstaller).Path -Destination (Join-Path $work 'previous-setup.exe') }
if ($OfflineWebView2) {
    $signature=Get-AuthenticodeSignature -LiteralPath $OfflineWebView2
    if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notmatch 'Microsoft Corporation') { throw 'The offline runtime must have a valid Microsoft signature' }
    Copy-Item -LiteralPath (Resolve-Path -LiteralPath $OfflineWebView2).Path -Destination (Join-Path $work 'webview2-offline.exe')
}
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'test-alive-install-worker.ps1') -Destination $work -Force
$tables = Join-Path $PSScriptRoot '..\reports\syzygy-test-tables'
Copy-Item -LiteralPath (Join-Path $tables 'KQvK.rtbw') -Destination $work -Force
Copy-Item -LiteralPath (Join-Path $tables 'KQvK.rtbz') -Destination $work -Force
$signatureArguments = ''
if ($ExpectedSignerThumbprint) {
    if ($ExpectedSignerThumbprint -notmatch '^[A-Fa-f0-9]{40}$') { throw 'Invalid signer thumbprint' }
    $signatureArguments = " -ExpectedSignerThumbprint $ExpectedSignerThumbprint"
    if ($LocalSigningCertificate) {
        Copy-Item -LiteralPath (Resolve-Path -LiteralPath $LocalSigningCertificate).Path -Destination (Join-Path $work 'signing.cer')
        $signatureArguments += ' -TrustLocalCertificate'
    }
}
if ($ReportName -notmatch '^alive-[a-z0-9-]+\.json$') { throw 'Invalid qualification report filename' }
$mapped = [Security.SecurityElement]::Escape($work)
$networking = if ($Offline) { '<Networking>Disable</Networking>' } else { '' }
$workerCommand = [Security.SecurityElement]::Escape("powershell.exe -NoProfile -ExecutionPolicy Bypass -Command `"& { & 'C:\CCLQualification\test-alive-install-worker.ps1' -WorkDir 'C:\CCLQualification' -AllowAdministrator -Sandbox -ExpectedVersion $ExpectedVersion$signatureArguments } *> 'C:\CCLQualification\worker.log'`"")
$config = @"
<Configuration>
  $networking
  <MappedFolders><MappedFolder><HostFolder>$mapped</HostFolder><SandboxFolder>C:\CCLQualification</SandboxFolder><ReadOnly>false</ReadOnly></MappedFolder></MappedFolders>
  <LogonCommand><Command>$workerCommand</Command></LogonCommand>
</Configuration>
"@
$configFile = Join-Path $work 'qualification.wsb'
$config | Set-Content -LiteralPath $configFile -Encoding UTF8
$result = Join-Path $work 'result.json'
$process = Start-Process -FilePath $sandbox -ArgumentList "`"$configFile`"" -WindowStyle Hidden -PassThru
try {
    Write-Output "Sandbox test directory: $work"
    $deadline = (Get-Date).AddMinutes(15)
    while ((Get-Date) -lt $deadline) {
        $process.Refresh()
        if ($process.HasExited) { throw ('Windows Sandbox exited before qualification completed: '+$process.ExitCode) }
        if (Test-Path -LiteralPath $result) {
            $report = $null
            try { $report = Get-Content -LiteralPath $result -Raw | ConvertFrom-Json } catch {}
            if ($report -and $report.status -in 'passed','failed') {
                $report | Add-Member -NotePropertyName environment -NotePropertyValue 'Windows Sandbox (fresh OS instance)' -Force
                $report | Add-Member -NotePropertyName offlineNetworkingDisabled -NotePropertyValue ([bool]$Offline) -Force
                if ($report.status -eq 'passed') {
                    $expectedHash = (Get-FileHash -LiteralPath (Join-Path $work 'setup.exe') -Algorithm SHA256).Hash.ToLowerInvariant()
                    if ($report.installerSha256 -ne $expectedHash) { throw 'Sandbox installer hash differs from the host installer' }
                }
                $report | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath (Join-Path $PSScriptRoot "..\reports\$ReportName") -Encoding UTF8
                $report | ConvertTo-Json -Depth 8
                if ($report.status -ne 'passed') { throw "Sandbox qualification failed: $($report.error)" }
                return
            }
        }
        Start-Sleep -Seconds 2
    }
    throw 'Windows Sandbox qualification did not complete within 15 minutes'
} finally {
    $process.Refresh()
    if (-not $process.HasExited) { Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue }
    $null = $process.WaitForExit(15000)
    # The client can exit before Windows releases the disposable VM disk.
    # Keep the next qualification's existing 8 GiB preflight meaningful.
    $cleanupDeadline = (Get-Date).AddSeconds(30)
    while ((Get-PSDrive -Name $env:SystemDrive.TrimEnd(':')).Free -lt 8GB -and (Get-Date) -lt $cleanupDeadline) { Start-Sleep -Milliseconds 500 }
}
