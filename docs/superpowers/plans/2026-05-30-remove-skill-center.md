# Remove Skill Center Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove the Skill Center UI and its package import flow from Woden without weakening Workspace, Knowledge Base, AI Workbench, Settings, preload boundaries, or Runtime safety architecture.

**Architecture:** Cut the app-level navigation and route to `SkillsPage`, remove Skill-Center-only renderer/UI/tests/import-validator paths, and preserve Runtime safety components and non-Skill-Center IPC that still belong to controlled runtime/tool validation. Where `workspace.skills.*` is used by Runtime safety or controlled execution scaffolding, keep it and report it as intentionally retained.

**Tech Stack:** Electron, React, TypeScript, Vite, Vitest

---

## Planned deletion buckets

- App shell removal:
  - Remove sidebar entry and app route for Skill Center.
- Skill Center renderer removal:
  - Remove `SkillsPage` and direct UI-only dependencies that become unreachable.
- Skill package import removal:
  - Remove importer UI, preload/API surface, IPC handlers, validator, and related tests if they are only used by Skill Center.
- Documentation cleanup:
  - Mark current-task docs as Skill Center removed and clean direct TODOs tied to the Skill Center track.
- Verification:
  - Run build and full Vitest, then fix only regressions caused by Skill Center deletion.

## Dependency constraint

`window.workspace.skills.*` has mixed usage in this repo:

- Skill Center only:
  - `list`
  - `delete`
  - `pickPackageFile`
  - `readPackageFile`
  - `importPackage`
  - `detectEnvironment` when called by `SkillsPage`
- Not Skill Center only and must be preserved unless separately redesigned:
  - `getHubDefinition`
  - `environmentCheck`
  - `downloadTool`
  - `openDownloadPage`
  - `getDownloadDir`
  - `onDownloadEvent`
  - `executeMarkdownToWord`
  - `checkRuntime`
  - `checkPythonDeps`
  - `checkScriptDryRun`
  - legacy runtime compatibility calls still referenced by runtime-oriented renderer/tests

These retained APIs are part of Runtime/tooling flows, not the Skill Center catalog/import UI.
