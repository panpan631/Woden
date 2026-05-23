# Changelog

## v0.4 — Official Skill Registry & Skill Center Stabilization

* Official Skill registry (`shared/skills/builtins/index.ts`) as single source of truth
* Skill Center UI: clean launcher surface, wide horizontal launcher cards, whole-card click
* Category badge / filter UI removed from visible launcher
* Each official skill lives in its own file under `shared/skills/builtins/`
* Skill Center, IPC handlers, and execution engine all read from official registry
* Database is not the source of truth for official skill definitions
* Current official skill: `产品思考框架` (pmThinkingHub)
* Vault note content limit: 500KB
* Security: webSecurity enabled; deeper IPC/path/sandbox hardening deferred
* Test baseline: 51 files / 703 tests passing

## v0.3 — UI Polish & Vault Stabilization

* WorkspaceCard interaction cleanup
* AI Chat UI stabilization
* Knowledge Vault rebuild
* Knowledge Vault add/edit stabilization
* Manual Knowledge Vault references in AI Workspace
* Workspace dialog layering/focus stabilization
* Batch delete support
* Duplicate workspace launch toast prevention
* useCopyFeedback extraction
* AI output block system (renderer-side markdown parsing, per-block toolbar, save to Vault)
* Workspace-aware AI context toggles (Workspace / Vault / History)
* Conversation search
* Message bookmark / pin
* Slash commands (/clear, /save, /export, /analyze)
* File upload + parsing (PDF, DOCX, TXT, MD, CSV, images)

## v0.2 — Workspace Foundation

* 6-tool unified workspace runtime (URL / File / Folder / App / Command / Script)
* WorkspaceFormDialog 4-step wizard
* autoStart persistence & launch execution
* Workspace-scoped AI conversations
* Multi-provider AI support (6 providers, 27 models)
* Skill Hub v1 (5 built-in skills + execution engine)
* Knowledge Vault × Skill Integration
* Backup/Restore v9 (selective export, merge/overwrite, safety backup)
* Error boundary coverage
* Database migration framework
* Windows packaging (installer + icon embedding)
* Update notification system
* Crash logging
* First-run onboarding
* Chat export (Markdown, Plain Text, JSON)
* Token & cost tracking
* API key encryption at rest