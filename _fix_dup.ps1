$lines = Get-Content "shared\types.ts"
$result = @()
$seenRPF = $false
foreach ($line in $lines) {
    $trimmed = $line.Trim()
    if ($trimmed -match 'readPackageFile') {
        if ($seenRPF) { continue }
        $seenRPF = $true
    }
    $result += $line
}
Set-Content "shared\types.ts" -Value ($result -join "`r`n") -Encoding UTF8
Write-Host "FIXED_DUPLICATE"