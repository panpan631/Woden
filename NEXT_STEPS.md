# Woden — Next Steps

> **Current Version**: v9 Phase Skill-1 completed (2026-05-20)

---

## Phase Status

| Phase | Status | Version |
|-------|--------|---------|
| Phase 1 — Foundation | ✅ Done | v5 |
| Phase 2-A — AI Workspace OS | ✅ Done | v8 |
| Phase 2-B — Knowledge Vault Usability | ✅ Done | v9 |
| Phase 2-C-0 — AI Provider Abstraction | ✅ Done | v9 |
| Phase 2-D-1 — Conversation Persistence | ✅ Done | v9 |
| Phase 2-D-2 — Token and Cost Tracking | ✅ Done | v9 |
| Phase 2-D-3 — Model Switching | ✅ Done | v9 |
| Phase 2-D-4 — Conversation Export | ✅ Done | v9 |
| Phase 2-D-5 — First Run Onboarding | ✅ Done | v9 |
| Phase UI-1 — Visual Redesign | ✅ Done | v9 |
| Phase 3-A — Windows Packaging | ✅ Done | v9 |
| Phase 3-B — Update Notification | ✅ Done | v9 |
| Phase 3-C — Crash Logs | ✅ Done | v9 |
| Phase Skill-0 — Skill Hub Skeleton | ✅ Done | v9 |
| Phase Skill-1 — 技能引擎重构 + 多标签 | ✅ Done | v9 |
| Phase Skill-2 — .wdskill 导入导出 | ⬜ Upcoming | v10 |
| Phase Skill-3 — AI 生成技能 | ⬜ Upcoming | v10 |
| Phase Skill-4 — 安全沙箱 | ⬜ Upcoming | v10 |
| Phase Skill-5 — Skill Hub | ⬜ Upcoming | v10 |
| Phase 4 — Mac/Linux packaging | ⬜ Stretch | v10+ |
| Cloud sync | ⬜ Stretch | v11+ |

---

## Next Up: Phase Skill-2 — .wdskill 导入导出

After Phase Skill-1 (技能引擎重构 + 多标签) is complete, the next phase is **Phase Skill-2: .wdskill 导入导出**.

### Scope

- **.wdskill package format**: ZIP-based skill distribution format
- **Package structure**: metadata.json + config.json + assets/
- **Export**: SkillsPage "导出" button → saves .wdskill file
- **Import**: SkillsPage "导入" button → file picker → validates signature → installs
- **Built-in PM Thinking export**: verify export/import round-trip
- **Tests**: export format validation, import validation, signature verification

### Not in Scope

- AI 生成技能（Skill-3）
- 技能搜索 / 筛选
- 云同步 / Store 联网功能
- 任意代码执行
- SkillMeta 字段的实际逻辑

---

## Completed Phases

### Phase Skill-1 — 技能引擎重构 + 多标签 (v9)

**Implementation date**: 2026-05-20

**New files**:
- `renderer/components/skills/SkillTabBar.tsx` (~100行) — 多标签栏组件
- `renderer/components/skills/SkillTabContentViewer.tsx` (~85行) — 标签内容查看器
- `renderer/components/skills/SkillFormRenderer.tsx` (~190行) — 动态表单渲染器
- `shared/skills/builtins/pmThinking.ts` (~220行) — PM思考框架原生配置
- `database/skillProjectRepository.ts` (~180行) — 项目数据持久化仓库
- `main/ipc/skillProjectHandlers.ts` (~70行) — 项目 CRUD IPC handlers

**Modified files**:
- `shared/skills/types.ts` — 新增 SkillField, SkillMode, SkillConfig, SkillMeta, SkillTab, SkillProjectRecord, FormField, FormStep, SkillFormData
- `renderer/SkillsPage.tsx` — 引入标签逻辑，多项目支持
- `preload/index.ts` — 新增 skillProjects API

**Deleted files**:
- `renderer/components/skills/SkillViewer.tsx` — iframe 方式废弃

**Tests added**: 13 (skillProjectRepository) + 4 (SkillsPage tabs) = 17 total

**Validation**: TypeScript clean ✅ | 566/566 tests passing ✅

### Phase Skill-0 — Skill Hub Skeleton (v9)

**Implementation date**: 2026-05-20

### Phase 3-C — Crash Logs (v9)

**Implementation date**: 2026-05-13

### Phase 3-B — Update Notification (v9)

**Implementation date**: 2026-05-12

### Phase 3-A — Windows Packaging (v9)

**Implementation date**: 2026-05-12

### Phase UI-1 — Visual Redesign (v9)

**Implementation date**: 2026-05-11

### Phase 2-D-5 — First Run Onboarding (v9)

**Implementation date**: 2026-05-11

### Phase 2-D-4 — Conversation Export (v9)

**Implementation date**: 2026-05-11

### Phase 2-D-3 — Model Switching (v9)

**Implementation date**: 2026-05-10

### Phase 2-D-2 — Token and Cost Tracking (v9)

**Implementation date**: 2026-05-10

### Phase 2-D-1 — Conversation Persistence (v9)

**Implementation date**: 2026-05-10

### Phase 2-C-0 — AI Provider Abstraction (v9)

**Implementation date**: 2026-05-09

### Phase 2-B — Knowledge Vault Usability (v9)

**Implementation date**: 2026-05-08

### Phase 2-A — AI Workspace OS (v8)

**Implementation date**: 2026-04-10

### Phase 1 — Foundation (v1–v5)

**Implementation period**: 2025-10 ~ 2025-12

---

## Key Metrics

- **Total tests**: 566 (35 files)
- **TypeScript**: Clean (tsconfig.node.json + tsconfig.json)
- **Architecture**: Strict layered (renderer → preload → main → database)
- **IPC**: Thin (1-5 lines per handler)
- **File size**: All ≤400 lines

---

## Long-term Roadmap

- **Phase Skill-2**: .wdskill 导入导出 (v10)
- **Phase Skill-3**: AI 生成技能 (v10)
- **Phase Skill-4**: 安全沙箱 (v10)
- **Phase Skill-5**: Skill Hub Store (v10)
- **Phase 4**: Mac/Linux packaging (v10+)
- **Vault Encryption**: Local-only password lock (v11+)
- **Cloud Sync**: Cross-device knowledge base (v12+)
