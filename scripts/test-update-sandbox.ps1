param([Parameter(Mandatory=$true)][string]$OfficialInstaller,[Parameter(Mandatory=$true)][string]$TestingBaselineInstaller,[Parameter(Mandatory=$true)][string]$TargetManifest,[string]$BaselineVersion='6.0.99',[string]$WorkRoot='E:\ChessContextLab-Update-Tests\sandbox')
$ErrorActionPreference='Stop'
if($BaselineVersion -notmatch '^\d+\.\d+\.\d+$'){throw 'Versão inicial inválida.'}
$sandbox=Join-Path $env:SystemRoot 'System32\WindowsSandbox.exe';if(!(Test-Path -LiteralPath $sandbox)){throw 'Windows Sandbox não está habilitado.'}
if((Get-PSDrive -Name $env:SystemDrive.TrimEnd(':')).Free -lt 8GB){throw 'São necessários 8 GiB livres para o Windows Sandbox.'}
$null=New-Item -ItemType Directory -Path $WorkRoot -Force;$work=Join-Path (Resolve-Path -LiteralPath $WorkRoot).Path ([guid]::NewGuid().ToString('N'))
$inputFolder=Join-Path $work 'inputs';$output=Join-Path $work 'output';$null=New-Item -ItemType Directory -Path $inputFolder,$output
Copy-Item -LiteralPath $OfficialInstaller -Destination (Join-Path $inputFolder 'official-setup.exe');Copy-Item -LiteralPath $TestingBaselineInstaller -Destination (Join-Path $inputFolder 'testing-baseline.exe');Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'test-update-sandbox-worker.ps1') -Destination $inputFolder
$expected=@{baselineVersion=$BaselineVersion;target=(Get-Content -LiteralPath $TargetManifest -Raw|ConvertFrom-Json);files=@{'official-setup.exe'=(Get-FileHash -LiteralPath $OfficialInstaller -Algorithm SHA256).Hash.ToLowerInvariant();'testing-baseline.exe'=(Get-FileHash -LiteralPath $TestingBaselineInstaller -Algorithm SHA256).Hash.ToLowerInvariant()}}
$expected|ConvertTo-Json -Depth 12|Set-Content -LiteralPath (Join-Path $inputFolder 'expected.json') -Encoding UTF8
$mappedInput=[Security.SecurityElement]::Escape($inputFolder);$mappedOutput=[Security.SecurityElement]::Escape($output)
$command=[Security.SecurityElement]::Escape('powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "& { & ''C:\CCLUpdateInputs\test-update-sandbox-worker.ps1'' } *> ''C:\CCLUpdateResults\worker.log''"')
$config="<Configuration><MappedFolders><MappedFolder><HostFolder>$mappedInput</HostFolder><SandboxFolder>C:\CCLUpdateInputs</SandboxFolder><ReadOnly>true</ReadOnly></MappedFolder><MappedFolder><HostFolder>$mappedOutput</HostFolder><SandboxFolder>C:\CCLUpdateResults</SandboxFolder><ReadOnly>false</ReadOnly></MappedFolder></MappedFolders><LogonCommand><Command>$command</Command></LogonCommand></Configuration>"
$configuration=Join-Path $work 'qualification.wsb';$config|Set-Content -LiteralPath $configuration -Encoding UTF8
$process=Start-Process -FilePath $sandbox -ArgumentList ('"'+$configuration+'"') -WindowStyle Hidden -PassThru
try{
    Write-Output "Homologação isolada: $work";$end=(Get-Date).AddMinutes(22);$resultFile=Join-Path $output 'result.json'
    while((Get-Date)-lt $end){$process.Refresh();if($process.HasExited){throw 'O Windows Sandbox encerrou antes de concluir.'};if(Test-Path -LiteralPath $resultFile){$report=$null;try{$report=Get-Content -LiteralPath $resultFile -Raw|ConvertFrom-Json}catch{};if($report.status -in @('passed','failed')){$report|ConvertTo-Json -Depth 14|Set-Content -LiteralPath (Join-Path $PSScriptRoot '../reports/update-sandbox.json') -Encoding UTF8;$report|ConvertTo-Json -Depth 14;if($report.status -ne 'passed'){throw $report.error};return}};Start-Sleep -Seconds 2};throw 'A homologação excedeu o prazo.'
}finally{$process.Refresh();if(!$process.HasExited){Stop-Process -Id $process.Id -Force};$null=$process.WaitForExit(15000)}
