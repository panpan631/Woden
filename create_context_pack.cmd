@echo off
cd /d "c:\Users\ALIENWARE\Desktop\CODEX\WorkspaceDrawer"

set ZIPFILE=Woden_Runtime_UI_Continuation_Context_Pack.zip

tar -czf "%ZIPFILE%.tar.gz" ^
  CONTEXT_README.txt ^
  package.json ^
  tsconfig.json ^
  vite.config.ts ^
  Woden_Runtime_Status.md ^
  shared/skillRuntimePattern.ts ^
  shared/runtimeMapper.ts ^
  shared/runtimePlan.ts ^
  shared/safeTaskSpec.ts ^
  shared/skillDraft.ts ^
  shared/skillDraftReview.ts ^
  shared/skillDraftReviewFlow.ts ^
  shared/skillDraftRuntimePreparation.ts ^
  shared/skillDraftToSafeTaskSpec.ts ^
  shared/skillIntentNormalizer.ts ^
  shared/skillClarification.ts ^
  shared/skillClarificationResolver.ts ^
  renderer/SkillsPage.tsx ^
  renderer/styles.css ^
  tests/SkillsPage.test.tsx ^
  tests/SkillRuntimePreviewFlow.test.tsx ^
  tests/skillRuntimePattern.test.ts ^
  docs/ ^
  renderer/components/skills/ ^
  renderer/components/skillDraft/

echo Done: "%ZIPFILE%.tar.gz"