# Run from an elevated PowerShell. Creates and removes one disposable standard user.
param([string]$Installer, [string]$ReportName = 'alive-install-qualification.json', [string]$ExpectedVersion)
$ErrorActionPreference = 'Stop'
if (-not $ExpectedVersion) { $ExpectedVersion = (Get-Content (Join-Path $PSScriptRoot '..\src-alive\tauri.conf.json') -Raw | ConvertFrom-Json).version }
if ($ExpectedVersion -notmatch '^\d+\.\d+\.\d+$') { throw 'Invalid expected version' }
if (-not $Installer) { $version = (Get-Content (Join-Path $PSScriptRoot '..\src-alive\tauri.conf.json') -Raw | ConvertFrom-Json).version; $Installer = Join-Path $PSScriptRoot "..\target\release\bundle\nsis\Chess Context Lab ALIVE_${version}_x64-setup.exe" }
$principal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) { throw 'Run from an elevated PowerShell' }
if ($ReportName -notmatch '^alive-[a-z0-9-]+\.json$') { throw 'Invalid qualification report filename' }
$reportPath = Join-Path $PSScriptRoot "..\reports\$ReportName"
$id = [guid]::NewGuid().ToString('N').Substring(0, 10)
$name = "CCLTest_$id"
$work = Join-Path $env:ProgramData "CCL-Qualification-$id"
$user = $null
$process = $null
try {
    $password = ConvertTo-SecureString ("Cc!8" + [guid]::NewGuid().ToString('N')) -AsPlainText -Force
    $user = New-LocalUser -Name $name -Password $password -Description 'Temporary Chess Context Lab qualification' -PasswordNeverExpires
    $users = Get-LocalGroup -SID 'S-1-5-32-545'
    Add-LocalGroupMember -Group $users.Name -Member $user -ErrorAction SilentlyContinue
    $null = New-Item -ItemType Directory -Path $work
    Copy-Item -LiteralPath (Resolve-Path -LiteralPath $Installer).Path -Destination (Join-Path $work 'setup.exe')
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'test-alive-install-worker.ps1') -Destination $work
    $tables = Join-Path $PSScriptRoot '..\reports\syzygy-test-tables'
    Copy-Item -LiteralPath (Join-Path $tables 'KQvK.rtbw') -Destination $work
    Copy-Item -LiteralPath (Join-Path $tables 'KQvK.rtbz') -Destination $work
    & icacls.exe $work /grant "*$($user.SID):(OI)(CI)M" | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Cannot grant access to the temporary test directory' }
    $credential = New-Object Management.Automation.PSCredential("$env:COMPUTERNAME\$name", $password)
    $service = Get-Service -Name seclogon
    if ($service.Status -ne 'Running') { Start-Service -Name seclogon }
    $worker = Join-Path $work 'test-alive-install-worker.ps1'
    $process = Start-Process -FilePath "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe" -ArgumentList @('-NoProfile','-ExecutionPolicy','Bypass','-File',"`"$worker`"",'-WorkDir',"`"$work`"",'-ExpectedVersion',$ExpectedVersion) -WorkingDirectory $work -Credential $credential -LoadUserProfile -WindowStyle Hidden -PassThru
    if (-not $process.WaitForExit(240000)) { throw 'Installer qualification timed out' }
    $resultPath = Join-Path $work 'result.json'
    if (-not (Test-Path -LiteralPath $resultPath)) { throw "Qualification process exited without report ($($process.ExitCode))" }
    Copy-Item -LiteralPath $resultPath -Destination $reportPath -Force
    Get-Content -LiteralPath $reportPath
    $result = Get-Content -LiteralPath $reportPath -Raw | ConvertFrom-Json
    if ($result.status -ne 'passed') { throw "Qualification failed: $($result.error)" }
} finally {
    if ($process -and -not $process.HasExited) { Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue }
    if ($user) {
        $sid = $user.SID.Value
        $profile = Get-CimInstance -ClassName Win32_UserProfile -Filter "SID='$sid'" -ErrorAction SilentlyContinue
        if ($profile -and -not $profile.Loaded) {
            $expected = Join-Path $env:SystemDrive "Users\$name"
            if ($profile.LocalPath -eq $expected) { Remove-CimInstance -InputObject $profile -ErrorAction SilentlyContinue }
        }
        Remove-LocalUser -SID $user.SID -ErrorAction SilentlyContinue
    }
    if (Test-Path -LiteralPath $work) {
        $resolved = (Resolve-Path -LiteralPath $work).Path
        if ($resolved -eq (Join-Path $env:ProgramData "CCL-Qualification-$id")) { Remove-Item -LiteralPath $resolved -Recurse -Force -ErrorAction SilentlyContinue }
    }
}
