param(
    [switch]$LocalDevelopmentCertificate,
    [string]$Thumbprint,
    [ValidateSet('CurrentUser','LocalMachine')][string]$Store = 'CurrentUser'
)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$installer = Join-Path $root 'target\release\bundle\nsis\Chess Context Lab ALIVE_5.0.0_x64-setup.exe'
$work = Join-Path $root 'reports\signing-qualification'
$null = New-Item -ItemType Directory -Path $work -Force
$candidate = Join-Path $work 'Chess Context Lab ALIVE_5.0.0_x64-setup-signed.exe'
$publicCertificate = Join-Path $work 'ChessContextLab-ALIVE-Local-CodeSigning.cer'

if ($LocalDevelopmentCertificate -eq [bool]$Thumbprint) { throw 'Choose exactly one signing certificate option' }
$storePath = "Cert:\$Store\My"
if ($LocalDevelopmentCertificate) {
    if ($Store -ne 'CurrentUser') { throw 'The local development certificate belongs in the current user store' }
    $subject = 'CN=Chess Context Lab ALIVE (Local Code Signing)'
    $cert = Get-ChildItem -Path $storePath -CodeSigningCert |
        Where-Object { $_.Subject -eq $subject -and $_.HasPrivateKey -and $_.NotAfter -gt (Get-Date).AddDays(30) } |
        Sort-Object NotAfter -Descending | Select-Object -First 1
    if (-not $cert) {
        $cert = New-SelfSignedCertificate -Type CodeSigningCert -Subject $subject -FriendlyName 'Chess Context Lab ALIVE local Authenticode' -CertStoreLocation $storePath -KeyAlgorithm RSA -KeyLength 3072 -HashAlgorithm SHA256 -KeyExportPolicy NonExportable -NotAfter (Get-Date).AddYears(3)
    }
    Export-Certificate -Cert $cert -FilePath $publicCertificate -Type CERT -Force | Out-Null
} else {
    if ($Thumbprint -notmatch '^[A-Fa-f0-9]{40}$') { throw 'Invalid signing certificate thumbprint' }
    $cert = Get-Item -LiteralPath "$storePath\$Thumbprint"
    if (-not $cert.HasPrivateKey -or $cert.NotAfter -le (Get-Date)) { throw 'Signing certificate has no accessible private key or is expired' }
}

$sdk = Join-Path ${env:ProgramFiles(x86)} 'Windows Kits\10\bin'
$signtool = Get-ChildItem -LiteralPath $sdk -Recurse -Filter signtool.exe -File -ErrorAction SilentlyContinue |
    Where-Object FullName -Match '\\x64\\' | Sort-Object FullName -Descending | Select-Object -First 1
if (-not $signtool) { throw 'Windows SDK SignTool not found' }

$unsignedHash = (Get-FileHash -LiteralPath $installer -Algorithm SHA256).Hash.ToLowerInvariant()
Copy-Item -LiteralPath $installer -Destination $candidate -Force
$arguments = @('sign','/sha1',$cert.Thumbprint,'/s','My','/fd','SHA256','/tr','http://timestamp.digicert.com','/td','SHA256','/d','Chess Context Lab ALIVE')
if ($Store -eq 'LocalMachine') { $arguments += '/sm' }
& $signtool.FullName @arguments $candidate
if ($LASTEXITCODE -ne 0) { throw "SignTool signing or timestamp failed: $LASTEXITCODE" }

$signature = Get-AuthenticodeSignature -LiteralPath $candidate
if ($signature.SignerCertificate.Thumbprint -ne $cert.Thumbprint -or -not $signature.TimeStamperCertificate) { throw 'Installer signing or timestamp verification failed' }
if (-not $LocalDevelopmentCertificate -and $signature.Status -ne 'Valid') { throw "The signing certificate does not have a trusted chain: $($signature.Status)" }
$report = [ordered]@{
    status = 'signed'
    signatureType = 'Authenticode SHA-256 with RFC 3161 timestamp'
    localCertificate = [bool]$LocalDevelopmentCertificate
    signer = $cert.Subject
    issuer = $cert.Issuer
    thumbprint = $cert.Thumbprint
    certificateValidUntil = $cert.NotAfter.ToString('o')
    timestampSigner = $signature.TimeStamperCertificate.Subject
    hostSignatureStatus = $signature.Status.ToString()
    unsignedInstallerSha256 = $unsignedHash
    signedInstallerSha256 = (Get-FileHash -LiteralPath $candidate -Algorithm SHA256).Hash.ToLowerInvariant()
}
$report | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (Join-Path $root 'reports\alive-signing.json') -Encoding UTF8
$report | ConvertTo-Json -Depth 4
