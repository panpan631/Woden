@echo off
cd /d "c:\Users\ALIENWARE\Desktop\CODEX\WorkspaceDrawer"
npx vitest run tests/SkillRuntimePreviewFlow.test.tsx --reporter=verbose > test_output.txt 2>&1
type test_output.txt