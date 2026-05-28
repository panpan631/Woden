$content = Get-Content -Path "shared\types.ts" -Raw
$search = 'pickPackageFile(): Promise<{ canceled: true } | { canceled: false; filePath: string; content: string; fileName: string }>;'
if ($content -match [regex]::Escape($search)) {
    $replacement = $search + "`n  /** Phase Skill-Package-Import-v0-fix: Read a package file by absolute path (drag and drop). Returns utf-8 text content via main process fs. */`n  readPackageFile(filePath: string): Promise<string>;"
    $content = $content -replace [regex]::Escape($search), $replacement
    Set-Content -Path "shared\types.ts" -Value $content -Encoding UTF8 -NoNewline
    Write-Host "WRITTEN"
} else {
    Write-Host "SEARCH_NOT_FOUND"
}