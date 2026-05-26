> This file is retired as the planning/next-steps source.
> See `docs/ai/CURRENT_TASK.md` for the active Runtime authority roadmap.
> Long-term runtime roadmap lives in `docs/ai/Woden_Runtime_Roadmap_v2.md`.
> Runtime kernel status lives in `docs/ai/runtime/Woden_Runtime_Status.md`.

## Runtime Authority Entry  Active Architecture

**Permanent rules:**
- `main/` = sole execution authority
- `renderer/` = zero execution authority
- AI = zero execution authority

**Forbidden:** renderer’shell, AI’pip install, hidden execution, unrestricted subprocess, RAG/vector DB.

**Phase 2 (current):** Runtime Safety Preconditions  Environment Validation, Requirement Review, Install Confirmation, Sandbox baseline.

See `docs/ai/CURRENT_TASK.md` for full details and task list.