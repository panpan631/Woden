---
# Phase Skill-Enhanced (Planned)

## Goal
Allow Woden Skills to have a human-readable intermediate
definition format. Create a bridge between natural language
requests, AI-generated Skill drafts, and Woden's structured
Skill configuration.

Build the foundation for future Skill Store and
.wdskill ecosystem.

## Priority
Medium — foundational infrastructure.
Schedule after Skill-Result-Diagnosis.

## Phase Order
Codebase Hardening ✅
→ AI-Chat-Enhanced (current)
→ Skill-Result-Diagnosis
→ Skill-Enhanced
→ UI-Overhaul

## Core Features (MVP)

### 1. Markdown-defined Skill Layer
Define a Markdown Skill Draft format as an intermediate
contract between human intent, AI generation, and
Woden Skill config.

Markdown is NOT the user interface.
Markdown is the readable intermediate format.

Example Markdown Skill Draft format:
- Skill name and purpose
- Input fields
- Workflow steps
- Output format
- Constraints and rules
- Examples

Flow:
User describes Skill in natural language
→ Woden AI generates Markdown Skill Draft
→ Woden parses draft into structured Skill config
→ User sees normal Woden form UI
→ Skill can be edited, saved, reused, shared

### 2. Smart Skill Trigger
Each Skill has a triggerDescription field:
- Clearly describes when this Skill should activate
- Includes key trigger keywords
- Front-loads the most important trigger words

Future trigger logic:
User types in AI chat
→ Woden AI suggests matching Skills based on input
→ User confirms or ignores suggestion
→ Skill executes with current context injected

This moves Woden from:
"user manually selects Skill"
to:
"Woden suggests the right Skill at the right time"

Implementation notes:
- Add triggerDescription to Skill schema
- Add Skill suggestion UI in AIWorkspaceComposer
- Matching logic in main/services/skillMatcher.ts

### 3. Skill Version History
- Save each version of a Skill definition
- Allow rollback to previous version
- Show diff between versions

### 4. Skill Export / Import
- Export Skill as .wdskill file
- Import .wdskill file
- Foundation for future Skill Store

## User-facing UX
Ordinary users should NOT be asked to write Markdown.

User-facing options:
- "Create Skill from description"
- "Preview Skill logic"
- "Edit advanced definition" (optional power user)
- "Convert to normal Skill form"

## Out of Scope
- Public Skill Store (future phase)
- Full .wdskill marketplace
- User-written Markdown as primary UX
- Multi-user Skill sharing

## Acceptance Criteria
- [ ] AI can generate Skill draft from description
- [ ] Draft correctly maps to Skill config fields
- [ ] triggerDescription field added to Skill schema
- [ ] Smart trigger suggestion appears in composer
- [ ] Skill can be exported as .wdskill file
- [ ] Skill can be imported from .wdskill file