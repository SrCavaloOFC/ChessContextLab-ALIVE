param([string]$Destination = (Join-Path $PSScriptRoot '..\reports\syzygy-test-tables'))
$ErrorActionPreference = 'Stop'
$null = New-Item -ItemType Directory -Path $Destination -Force
$materials = @('KQvK','KRvK','KPvK','KBvK','KNvK','KQvKR','KQvKQ','KRvKR','KBNvK',
    'KBBvK','KQQvK','KQQQvK','KQQQQvK','KQQQQQvK','KBBvKN','KBvKN')
$manifest = Join-Path $PSScriptRoot '..\reports\syzygy-test-manifest.json'
$expected = $null
if (Test-Path -LiteralPath $manifest) { $expected = Get-Content -LiteralPath $manifest -Raw | ConvertFrom-Json }
foreach ($material in $materials) {
    foreach ($extension in 'rtbw','rtbz') {
        $metric = if ($extension -eq 'rtbw') { 'wdl' } else { 'dtz' }
        $pieces = $material.Length - 1
        $folder = if ($pieces -le 5) { "3-4-5-$metric" } elseif ($pieces -eq 6) { "6-$metric" } else { '7/6v1_pawnless' }
        $name = "$material.$extension"
        $target = Join-Path $Destination $name
        $url = "https://tablebase.lichess.ovh/tables/standard/$folder/$name"
        $temp = "$target.download"
        & curl.exe --fail --location --silent --show-error --max-time 240 -o $temp $url
        if ($LASTEXITCODE -ne 0) { throw "Download failed for $name" }
        if ($expected) {
            $hash = (Get-FileHash -LiteralPath $temp -Algorithm SHA256).Hash
            if ($hash -ne $expected.$name.sha256) { throw "SHA-256 mismatch for $name" }
        }
        Move-Item -LiteralPath $temp -Destination $target -Force
        Write-Output $name
    }
}
