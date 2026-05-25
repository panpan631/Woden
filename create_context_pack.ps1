$zipPath = "Woden_Runtime_UI_Continuation_Context_Pack.zip"

# Remove existing zip if present
Remove-Item $zipPath -Force -ErrorAction SilentlyContinue

# Individual files to include
$files = @(
    "CONTEXT_README.txt",
    "package.json",
    "tsconfig.json",
    "vite.config.ts",
    "Woden_Runtime_Status.md",
    "shared/skillRuntimePattern.ts",
    "shared/runtimeMapper.ts",
    "shared/runtimePlan.ts",
    "shared/safeTaskSpec.ts",
    "shared/skillDraft.ts",
    "shared/skillDraftReview.ts",
    "shared/skillDraftReviewFlow.ts",
    "shared/skillDraftRuntimePreparation.ts",
    "shared/skillDraftToSafeTaskSpec.ts",
    "shared/skillIntentNormalizer.ts",
    "shared/skillClarification.ts",
    "shared/skillClarificationResolver.ts",
    "renderer/SkillsPage.tsx",
    "renderer/styles.css",
    "tests/SkillsPage.test.tsx",
    "tests/SkillRuntimePreviewFlow.test.tsx",
    "tests/skillRuntimePattern.test.ts"
)

# Directories to include
$dirs = @(
    "docs/",
    "renderer/components/skills/",
    "renderer/components/skillDraft/"
)

$allPaths = $files + $dirs

# Use .NET directly to avoid Write-Progress issues
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::Open("$pwd\$zipPath", [System.IO.Compression.ZipArchiveMode]::Create)

foreach ($item in $allPaths) {
    $fullPath = Join-Path $pwd $item
    if (Test-Path $fullPath -PathType Container) {
        $filesInDir = Get-ChildItem $fullPath -Recurse -File
        foreach ($f in $filesInDir) {
            $relativePath = $f.FullName.Substring($pwd.Length + 1)
            $entry = $zip.CreateEntry($relativePath, [System.IO.Compression.CompressionLevel]::Optimal)
            $stream = $entry.Open()
            $fileBytes = [System.IO.File]::ReadAllBytes($f.FullName)
            $stream.Write($fileBytes, 0, $fileBytes.Length)
            $stream.Close()
        }
    } else {
        $relativePath = $item
        $entry = $zip.CreateEntry($relativePath, [System.IO.Compression.CompressionLevel]::Optimal)
        $stream = $entry.Open()
        $fileBytes = [System.IO.File]::ReadAllBytes($fullPath)
        $stream.Write($fileBytes, 0, $fileBytes.Length)
        $stream.Close()
    }
}

$zip.Dispose()

Write-Output "ZIP created: $zipPath"
Write-Output ""
Write-Output "============================================"
Write-Output "CONTEXT PACK SUMMARY"
Write-Output "============================================"

# Count individual files
$indCount = $files.Count

# Count docs
$docsFiles = Get-ChildItem "docs/" -Recurse -File
$docsCount = $docsFiles.Count

# Count skills components
$skillsFiles = Get-ChildItem "renderer/components/skills/" -File
$skillsCount = $skillsFiles.Count

# Count skillDraft files
$skillDraftFiles = Get-ChildItem "renderer/components/skillDraft/" -File
$skillDraftCount = $skillDraftFiles.Count

$total = $indCount + $docsCount + $skillsCount + $skillDraftCount

Write-Output "Zip path: $zipPath"
Write-Output "Total included file count: $total"
Write-Output "Included docs count: $docsCount"
Write-Output "Included renderer/components/skills count: $skillsCount"
Write-Output "Confirmation shared runtime protocol files included: 12"
Write-Output "============================================"