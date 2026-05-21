# Woden Development Rules

## 📋 Prompt Structure Rules

1. **Task isolation** — Only one actionable goal per prompt phase. Multi-goal prompts must be decomposed before execution.
2. **Context anchoring** — Every prompt must reference the relevant phase tag (e.g. `v9-skill-hub-v1`, `v9-vault-skill-integration`) and the current baseline test count.
3. **Output format** — Prompts must define their expected output: code changes, docs, test results, or completion report. Ambiguous output formats are rejected.
4. **Source-first** — Prompts must direct the agent to inspect `main/`, `preload/`, `renderer/`, `shared/`, `tests/`, and `PRODUCT.md` before broad searches. Treat `dist/`, `dist-electron/`, `release/`, `node_modules/` as out-of-context.
5. **Scope locking** — Prompts must explicitly list Do Not Modify sections. The agent must reject work outside scope.
6. **Test baseline anchoring** — Every prompt must state the current test baseline. The agent must not accept a lower test count without explicit justification.

## 🤖 Model Usage Strategy

1. **Plan Mode first** — Use PLAN MODE to review architecture and produce a concrete plan before any code modifications. Never jump directly to implementation.
2. **Iterative execution** — Execute one tool at a time, wait for confirmation, then proceed. Never batch multiple changes without intermediate validation.
3. **Verification-first** — After every code change, run the narrowest relevant test first, then broad verification (`npx vitest run`, `npx tsc --noEmit`).
4. **Text-only mode** — The current OpenAI-compatible endpoint may not support image_url inputs. Use text-only context and source-code inspection. Do not request or reference images.
5. **No social filler** — Agent responses must be direct and technical. No "Great!", "Sure!", "Of course!" prefixes.
6. **Tool discipline** — Prefer `replace_in_file` for targeted edits. Use `write_to_file` only for new files or complete rewrites. Stack multiple SEARCH/REPLACE blocks in a single `replace_in_file` call when possible.

## 🔴 TEXT-ONLY MODE Rules

1. **Do not use screenshots** — Never use `browser_action` screenshots as proof. Describe UI states textually.
2. **Do not attach images** — Never use `image_url` message parts. Agents should not reference uploaded images.
3. **Describe, don't show** — UI verification must be text-only. Describe the rendered state, button labels, and content instead of capturing screenshots.
4. **Compatibility** — Assume the current API endpoint may reject image inputs. All agent-instruction prompts and phase specs must be image-free.

## 🛡️ Hardening Safety Rule

After completing any feature work, the agent MUST run the Hardening Checklist:

1. **File size limits**:
   - UI components ≤ 400 lines → split if exceeded
   - Services ≤ 300 lines → split if exceeded
   - IPC files ≤ 500 lines → split if exceeded
2. **Dead code removal** — Remove old code if a new implementation replaces it. No deprecated interfaces, no placeholder code, no duplicate old-and-new paths.
3. **Cleanup scope** — Limit cleanup to files touched in the current phase. Do not start unrelated large refactors.
4. **Post-split verification** — Verify no circular imports, all exports explicitly used, no orphaned modules, tests still pass.
5. **Test count guard** — Test count must stay the same or increase. Any decrease requires listing removed tests with justification and coverage impact analysis.

## 📊 Codebase Hardening Backlog

| Issue | Severity | Status |
|---|---|---|
| `SkillFormRenderer.tsx` — 600+ lines, should be split (Header, ModePicker, ChapterView) | Medium | Deferred |
| `SkillsPage.tsx` — 300+ lines of callback logic | Low | Monitor |
| `main/index.ts` — Growing IPC registration surface | Low | Monitor |
| `GenericSkillForm.tsx` — Dynamic form generation can be extracted to a hook | Low | Backlog |

## 🔖 Phase Status

- **v9-skill-hub-v1**: ✅ Complete — 5 built-in skills, dynamic forms, Skill Hub UI
- **v9-vault-skill-integration**: ✅ Complete — Vault context injection, save-to-vault, 602/602 tests

## 📝 Historical Lessons

1. **Do not edit main/index.ts without inspecting main/ipc.ts first** — IPC registration happens in `main/ipc.ts`, not `main/index.ts`. Confusing the two causes silent IPC registration failures.

2. **Always run `git diff` after modifications** — Untracked formatting changes (prettier, ESLint autofix) can obscure real diffs. Review diff before committing.

3. **Vault repository access must go through IPC** — Renderer cannot import `vaultRepository.ts` directly. The layering is: renderer → preload → IPC handler → repository.

4. **Skill execution must go through the single pipeline** — `skillExecutor.ts` → `AIClient`. Do not create side-channel AI calls in renderer or preload.

5. **Flaky tests in parallel CI** — Dynamic `import()` chains in Electron mock tests may exceed default 5s timeout. Add explicit `timeout` parameter (e.g., 15000ms) to tests that import full entry points.

6. **Prefer targeted `search_files` over whole-project scans** — Summarize findings before loading more context. This prevents context window exhaustion.