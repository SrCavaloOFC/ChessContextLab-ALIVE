param(
    [string]$InstallDirectory = (Join-Path $env:LOCALAPPDATA 'Chess Context Lab ALIVE'),
    [string]$PatchDirectory = $PSScriptRoot,
    [string]$BackupDirectory
)
$ErrorActionPreference = 'Stop'
$manifest = Get-Content -LiteralPath (Join-Path $PatchDirectory 'drag-fix-manifest.json') -Raw | ConvertFrom-Json
$allowed = @('resources/static/app.js', 'resources/static/flow-motion.js', 'resources/static/flow-ui.js')
if ($manifest.id -ne 'aurea-6.0-drag-recovery-1' -or $manifest.files.Count -ne 3) { throw 'Pacote de correção inválido.' }
$install = (Resolve-Path -LiteralPath $InstallDirectory).Path
$exe = Join-Path $install 'chess-context-lab-alive.exe'
function Hash([string]$File) {
    $sha = [System.Security.Cryptography.SHA256]::Create()
    $stream = [System.IO.File]::OpenRead($File)
    try { [System.BitConverter]::ToString($sha.ComputeHash($stream)).Replace('-', '').ToLowerInvariant() }
    finally { $stream.Dispose(); $sha.Dispose() }
}
if ((Hash $exe) -ne $manifest.executableSha256) { throw 'Esta correção exige a versão 6.0 AUREA homologada. Nenhum arquivo foi alterado.' }
$running = Get-Process -Name 'chess-context-lab-alive' -ErrorAction SilentlyContinue | Where-Object { $_.Path -and [string]::Equals([System.IO.Path]::GetFullPath($_.Path), $exe, [System.StringComparison]::OrdinalIgnoreCase) }
if ($running) { throw 'Feche o Chess Context Lab antes de aplicar a correção.' }
$seen = @(); $states = @()
foreach ($file in $manifest.files) {
    if ($file.path -cnotin $allowed -or $file.path -cin $seen -or $file.sha256 -notmatch '^[a-f0-9]{64}$' -or $file.originalSha256 -notmatch '^[a-f0-9]{64}$') { throw 'Manifesto de arquivos inválido.' }
    $seen += $file.path
    if ((Hash (Join-Path $PatchDirectory $file.path)) -ne $file.sha256) { throw "Arquivo do pacote corrompido: $($file.path)" }
    $states += Hash (Join-Path $install $file.path)
}
$alreadyApplied = $true
for ($i = 0; $i -lt 3; $i++) { if ($states[$i] -ne $manifest.files[$i].sha256) { $alreadyApplied = $false } }
if ($alreadyApplied) { Write-Output 'A correção de arraste já está aplicada.'; return }
for ($i = 0; $i -lt 3; $i++) { if ($states[$i] -ne $manifest.files[$i].originalSha256) { throw 'A interface instalada difere da versão homologada. Nenhum arquivo foi alterado.' } }
if (-not $BackupDirectory) { $BackupDirectory = Join-Path $env:LOCALAPPDATA ('ChessContextLab/patch-backups/drag-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '-' + [guid]::NewGuid().ToString('N').Substring(0,8)) }
if (Test-Path -LiteralPath $BackupDirectory) { throw 'O diretório de backup já existe. Escolha um diretório novo.' }
New-Item -ItemType Directory -Path $BackupDirectory | Out-Null
$backup = (Resolve-Path -LiteralPath $BackupDirectory).Path
foreach ($file in $manifest.files) {
    $dest = Join-Path $backup $file.path
    New-Item -ItemType Directory -Path (Split-Path -Parent $dest) -Force | Out-Null
    Copy-Item -LiteralPath (Join-Path $install $file.path) -Destination $dest
    if ((Hash $dest) -ne $file.originalSha256) { throw 'Falha na verificação do backup. A instalação permanece intacta.' }
}
try {
    foreach ($file in $manifest.files) {
        Copy-Item -LiteralPath (Join-Path $PatchDirectory $file.path) -Destination (Join-Path $install $file.path) -Force
        if ((Hash (Join-Path $install $file.path)) -ne $file.sha256) { throw 'Falha na verificação da cópia.' }
    }
} catch {
    foreach ($file in $manifest.files) { Copy-Item -LiteralPath (Join-Path $backup $file.path) -Destination (Join-Path $install $file.path) -Force }
    throw
}
$receipt = @{ id = $manifest.id; appliedAt = (Get-Date).ToUniversalTime().ToString('o'); installDirectory = $install; backupDirectory = $backup; executableSha256 = (Hash $exe); files = $manifest.files }
$receipt | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath (Join-Path $backup 'applied.json') -Encoding UTF8
Write-Output "Correção aplicada sem reinstalação. Backup: $backup"
