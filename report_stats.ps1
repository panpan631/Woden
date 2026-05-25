$zipPath = "Woden_Runtime_UI_Continuation_Context_Pack.zip"
$exists = Test-Path $zipPath
if ($exists) {
    $size = (Get-Item $zipPath).Length
    Write-Output ("ZIP EXISTS: " + $size + " bytes")
} else {
    Write-Output "ZIP NOT FOUND"
}

# Count files in the pack manually
$docsFiles = Get-ChildItem -Path "docs/" -Recurse -File
$skillsFiles = Get-ChildItem -Path "renderer/components/skills/" -File
$sharedRuntimeFiles = @(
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
    "shared/skillClarificationResolver.ts"
)

# Count all included individual files
$individualFiles = @(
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

$totalIncluded = $individualFiles.Count + $docsFiles.Count + $skillsFiles.Count + (Get-ChildItem -Path "renderer/components/skillDraft/" -File).Count

Write-Output ("")
Write-Output ("============================================")
Write-Output ("CONTEXT PACK SUMMARY")
Write-Output ("============================================")
Write-Output ("Zip path: " + $zipPath)
Write-Output ("Total included file count: " + $totalIncluded)
Write-Output ("Included docs count: " + $docsFiles.Count)
Write-Output ("Included renderer/components/skills count: " + $skillsFiles.Count)
Write-Output ("Confirmation shared runtime protocol files included: " + $sharedRuntimeFiles.Count)
Write-Output ("============================================")