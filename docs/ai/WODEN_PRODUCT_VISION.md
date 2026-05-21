---
# Woden Product Vision

## One-line Positioning
Woden is a local-first, task-level AI Skill Workspace
with traceable context, explainable results,
and reusable workflows.

## What Woden Is NOT
- Not a general-purpose AI assistant
- Not a universal Agent
- Not a chat interface with plugins
- Not a cloud-dependent SaaS product

## What Woden IS
A professional AI workspace where:
- Every AI run is traceable
- Every result is explainable
- Every workflow is reusable
- Every decision has visible context
- High-risk outputs have safety guardrails

## Core Differentiators

### 1. Context Engineering Layer
Most AI tools give users a chat box.
Woden gives users control over what the AI knows.

Architecture:
main/services/ai/context/
- source ranking
- token budgeting
- truncation strategy
- context scoring
- source provenance

This becomes a core competitive barrier.
The future of AI product competition is not
"whose model is stronger"
but
"who organizes context better".

### 2. Result Diagnosis
Most AI tools return a black box answer.
Woden tells users:
- What information was used
- What was missing
- Where the result might be weak
- How to improve the next run

This creates a learning loop:
AI output
→ diagnosis
→ missing information identified
→ better next input
→ Vault suggestion
→ Skill improvement

### 3. Traceable AI Runs
Every Skill run saves:
- runId
- skillId
- model + provider
- usedSources
- omittedSources
- tokenBudget
- truncationWarnings
- cost

This enables:
- Replay
- Compare
- Diagnose
- Multi-model analysis
- Audit trail

### 4. Task-level Skill Workspace
Woden is not trying to automate everything.
Woden focuses on specific professional task categories:

Examples:
- Piano teacher student reports
- Product Manager PRD generation
- Contract risk analysis
- Resume optimization
- Marketing campaign planning
- Operations workflow automation

One Skill = One task = One reliable workflow.

### 5. Local-first + Privacy
- All data stored locally (SQLite)
- No cloud sync required
- User controls their own AI keys
- No telemetry without consent

## Product Barriers (Technical Moats)

| Barrier | Description |
|---|---|
| Context Engineering | Smart context assembly, budgeting, ranking |
| Vault Integration | Knowledge base injected into every AI run |
| Skill Execution Pipeline | Structured prompt + context + output chain |
| Result Diagnosis | Explainable AI output with improvement suggestions |
| Traceable Runs | Full audit trail per AI execution |
| Local-first Architecture | No cloud dependency, full user data control |

## Target Users

Primary:
- Knowledge workers who run repetitive AI tasks
- Professionals who need reliable, explainable AI output
- Power users who want control over AI context

Secondary:
- Small teams sharing Skill libraries
- Developers building on Woden's Skill platform

## Phase Roadmap

| Phase | Focus | Status |
|---|---|---|
| Codebase Hardening | Clean architecture foundation | ✅ Complete |
| AI-Chat-Enhanced | File upload, search, bookmarks, blocks | 🔄 Current |
| Skill-Result-Diagnosis | Cost dashboard, diagnosis, guardrails | 📋 Planned |
| Skill-Enhanced | Markdown Skill, smart trigger, export | 📋 Planned |
| UI-Overhaul | Visual redesign, v0 prototype | 📋 Planned |

## Key Architectural Principles

1. Context is a first-class citizen
   Every AI run has explicit, inspectable context.

2. Results must be explainable
   Users should always know why they got what they got.

3. Workflows must be reusable
   Good AI work should become a Skill, not be lost in chat.

4. Safety by design
   High-risk outputs must have guardrails built in.

5. Local-first always
   User data never leaves the device without explicit consent.

## Skill Safety Guardrails
For high-risk Skill categories, Woden must show:
- "AI output should not be used as final decision basis"
- "This result requires human review"
- Applicable categories:
  - Hiring and recruitment
  - Legal document analysis
  - Financial decisions
  - Medical information
  - Educational assessment
  - Performance evaluation

## Context Engineering Vision
Future main/services/ai/context/ should include:
- Source ranking algorithm
- Token budget allocator
- Truncation strategy engine
- Context quality scorer
- Source provenance tracker
- Missing context detector

This service becomes the brain of every AI run in Woden.