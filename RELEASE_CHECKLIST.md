# Release Checklist

## Before Commit

* `npm run build` passes
* `npm test` passes
* Manual core flow verified:
  - Workspace create / edit / delete / launch
  - AI conversation send / stream / export
  - Knowledge Vault create / edit / delete / batch delete
  - Skill execute / save result
  - Backup export / import
* `CURRENT_TASK.md` updated
* `PROJECT_STATUS.md` updated
* `NEXT_STEPS.md` updated
* `CHANGELOG.md` updated

## Before Push

* `git status` clean (no unintended files)
* No debug logs, console.log, or commented-out code
* Commit message reviewed

## Before Packaging

* `npm run build` passes
* Installer smoke test:
  - First-run onboarding loads
  - AI provider configuration works
  - Data persists across restart
* Application icon verified
* Startup time acceptable