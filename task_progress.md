# Skill Delete Fix — Task Progress

## Phase 1: Analysis ✓
- [x] Inspect SkillsPage.tsx delete flow
- [x] Inspect SkillCard.tsx delete UI
- [x] Inspect skillHandlers.ts IPC handler
- [x] Inspect skillRepository.ts persistence
- [x] Inspect preload/index.ts API bridge
- [x] Inspect tests/SkillsPage.test.tsx

## Phase 2: Fix Production Code
- [ ] Fix SkillCard.tsx — update delete tooltip text (remove "占位" message)
- [ ] Fix SkillsPage.tsx — clean up related projects and selected detail after delete, reload fresh data from main

## Phase 3: Fix Tests
- [ ] Fix test mock — add `delete` to `window.workspace.skills`
- [ ] Fix test expectation — "确认移除" → "确认删除" 
- [ ] Add test: delete custom skill removes from list and persists
- [ ] Add test: deleted custom skill does not return after reload
- [ ] Add test: category count updates after deletion
- [ ] Add test: selected detail clears if deleted skill was active
- [ ] Add test: built-in delete is blocked with correct message

## Phase 4: Validate
- [ ] Run `npx vitest run tests/SkillsPage.test.tsx`
- [ ] Run `npx vitest run`
- [ ] Run `npm run build`
- [ ] Report completion