---
# Phase Skill-Result-Diagnosis (Planned)

## Goal
Help users understand why an AI or Skill result was good,
weak, incomplete, or wrong.
Present as user-friendly "Result Diagnosis", not technical logs.

## Priority
High — users can immediately perceive value.
Schedule after AI-Chat-Enhanced MVP.

## Phase Order
Codebase Hardening ✅
→ AI-Chat-Enhanced (current)
→ Skill-Result-Diagnosis
→ Skill-Enhanced
→ UI-Overhaul

## Core Features (MVP)

### 1. Result Diagnosis Panel
After each Skill run or AI response, show:
- What information was used
- What information was missing
- Whether Vault context was included
- Whether workspace context was included
- Whether files were parsed successfully
- Whether context was truncated
- Plain-language improvement suggestions

### 2. AI Run Cost & Quality Dashboard
After each Skill run, show:
- Model used
- Provider used
- Token count (prompt + completion)
- Estimated cost
- Context window usage %
- Whether context was truncated
- Simple quality indicators

### 3. Context Source Visibility
Show user exactly what was injected into the AI context:
- System prompt summary
- Workspace context summary
- Vault items included
- Files included
- Historical messages included
- What was omitted due to budget limits

### 4. Skill Safety Guardrails
For high-risk Skill categories
(hiring, legal, financial, education, medical):
- Show risk disclaimer after result
- "AI output should not be used as final decision basis"
- "This result requires human review"
- "Sensitive attributes should not be used in judgments"
- Allow Skill author to configure guardrail level

## Data Already Available in Woden
- Skill input fields
- Prompt template sections
- Selected Vault items
- Workspace context
- Context builder output
- Token usage and cost
- Model and provider metadata
- contextBudget calculation results

## Future Data to Add
- runId
- skillId
- modelId
- providerId
- selectedVaultItemIds
- includedSources
- omittedSources
- truncationWarnings
- missingInputFields
- outputQualityHints
- userFeedback

## User-facing Name Options
- Result Diagnosis
- Why this answer?
- Improve this result
- Analysis basis
- Run diagnosis

## Example User Scenario
User runs PRD Generator.
Input: "Piano teacher student management tool"
AI output is generic.

Result Diagnosis shows:
"This result may be weak because:
1. No target user profile was provided.
2. No Knowledge Vault notes were selected.
3. No competitor examples were included.
4. Renewal-rate data was not available.

Suggested next steps:
- Add student/parent profile notes to Vault.
- Select the Teaching Business Context Vault item.
- Re-run using the Education PRD Skill."

## Out of Scope
- Full agent observability dashboard
- Automated benchmark scoring
- Multi-model evaluation
- Enterprise monitoring
- External telemetry

## Acceptance Criteria
- [ ] Diagnosis shown after every Skill run
- [ ] Cost and token usage visible per run
- [ ] Context sources listed
- [ ] Missing context warnings shown
- [ ] Truncation warnings shown
- [ ] Guardrail shown for flagged Skill categories
- [ ] Diagnosis saved with Skill run history