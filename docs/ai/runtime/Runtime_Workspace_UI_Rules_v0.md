# Runtime Workspace UI Rules v0

> **Status:** Engineering Freeze Document  
> **Scope:** Runtime Workspace UI only  
> **Authority:** Sole reference for Runtime Workspace UI structure, layout, and tone.  
> **Does not modify:** main/ execution logic, IPC contracts, renderer/ routing, product scope.

---

## 1. Runtime Workspace Philosophy

**Core principle:**

The Woden Runtime Workspace is:

- a **controlled execution workspace**
- not a dashboard
- not a marketplace
- not a low-code builder
- not AI chat UI

The workspace exists to give the user a **clear, neutral environment** where a single operation is configured, reviewed, and executed. Every visual element must serve the execution flow — not decoration, not brand emphasis, not data dashboard density.

**Tone:**  
- Neutral workspace  
- Focused operation  
- Clear execution flow  

---

## 2. Workspace Hierarchy

The workspace hierarchy has four levels. Each level owns a specific responsibility and must not bleed into adjacent levels.

| Level | Name | Owner | Purpose |
|-------|------|-------|---------|
| 1 | **Skill Center** | Category grid / entry | User selects a skill domain (e.g. Document Conversion, File Tools) |
| 2 | **Category Workspace** | Skill list | User selects a specific skill within a category |
| 3 | **Skill Workspace** | The Runtime Skill UI itself | User configures parameters, reviews boundaries, executes |
| 4 | **Runtime / Result / Summary** | Execution output area | User sees progress, result, and post-execution summary |

**Ownership rules:**
- Level 1 & 2 are navigation surfaces — they must not contain execution controls.
- Level 3 (Skill Workspace) is the primary configuration and execution surface.
- Level 4 is read-only output. It must not contain configuration controls or re-execution forms.

---

## 3. Layout Ownership Rules

The workspace is split into two visual columns.

**Left side — Primary Workspace**  
- User operation area (configuration inputs, action buttons)
- Visually dominant (wider column)
- Contains all executable controls

**Right side — Secondary Workspace**  
- Status / runtime / result display
- Narrower column
- Informational only — no configuration or execution controls

**Rules:**
- Left side must be visually dominant (wider width, ~60-70% of workspace)
- Right side must be informational only
- Operation must visually outweigh status
- The two columns must not be equal weight
- Right side must never contain primary action buttons

**GOOD:** Left column has full-width input fields and a centered primary button. Right column shows a status log and a result area.  
**BAD:** Equal-width columns, right column contains a secondary "Run" button, left column is cramped.

---

## 4. Form Layout Rules

Skill workspace forms follow these layout rules:

1. **Long path fields occupy full row** — file paths, folder paths, and directory selectors must span the full available width of the primary column. Never compress them.
2. **Folder path fields never compressed** — a folder selector must always show enough of the path to be readable. Truncation is allowed only at the trailing end with a tooltip for full path.
3. **Filename + folder path must not be forced into the same row** — these are two distinct inputs. Breaking them apart improves readability and reduces misconfiguration.
4. **Primary button is full width** — the main execution button spans the full width of the primary workspace column, centered, with clear text (e.g. 开始转换, 开始合并, 开始执行).
5. **Drag/drop area must be visually obvious** — use a dashed border, clear icon, and helper text. The drop zone must have sufficient height (minimum 120px) to be easily targeted.
6. **Output settings are grouped** — related outputs (format, naming, location) appear in a visual group with a subtle label. Not scattered across the form.
7. **Safety details are collapsed by default** — advanced safety or boundary configuration is hidden behind a toggle. The default view shows only what is needed for normal operation.

**GOOD form sequence:**
```
[Folder Path Input — full width]
[File Name Input — full width]
[Output Settings: Format | Naming | Location — grouped]
[Drag/drop area — obvious dashed border, 120px+ height]
[开始转换 — full width primary button]
[Safety Details — collapsed toggle]
```

**BAD form pattern:**
```
[Folder Path] [File Name] — same row, both cramped
[Short Input] [Short Input] — unrelated fields forced together
[Tiny drag area] — 60px, no dashed border, no icon
[Small primary button] — not full width, hard to find
[Safety details] — expanded by default, noisy
```

---

## 5. Runtime Status Rules

The status area (right column, or below primary action post-execution) must:

- **Explain execution state**: "Idle", "Running...", "Completed", "Failed"
- **Explain boundary state**: "Output path valid", "File already exists — will overwrite", "Input file not found"
- **Explain result**: "Output written to /path/to/file.docx", "3 files merged successfully"

The status area must NOT:

- Become a **monitoring dashboard** — no live charts, no metrics panels, no gauge widgets
- Use **metric-heavy layout** — no numeric KPI cards, no percentage rings, no scrollable stats
- Use **nested cards excessively** — one level of grouping is sufficient

**GOOD status:**
```
Status: Completed
Result: Output written to C:\output\document.docx
Duration: 1.2s
```

**BAD status:**
```
[Card: CPU usage 12%] [Card: Memory 340MB] [Card: Runtime 1.2s]
[Timeline chart showing execution phases]
[Nested cards with tool stats]
```

---

## 6. Empty Space Rules

**Meaningful whitespace** = space that separates logical groups, provides breathing room, and focuses attention on the operation.

**Dead whitespace** = large unused areas that serve no visual or functional purpose, forcing controls into a small corner of a giant container.

**Allowed:**
- Breathing room between input groups (12–24px padding)
- Padding around the primary button to make it stand alone
- Whitespace that emphasizes the result after execution

**Forbidden:**
- Giant blank areas (e.g. 60% of the workspace empty)
- Tiny controls floating in large containers
- Whitespace that suggests a missing feature or placeholder

**GOOD:** Form fills ~70% of the primary column height, with balanced padding.  
**BAD:** Form is crammed into the top-left 30% of the workspace, leaving a huge empty lower-right area.

---

## 7. Action Priority Rules

Every Skill Workspace must have one primary action that represents execution entry.

**Rules:**
- Primary action must be **visually dominant** — full width, clear label, distinct from secondary/tertiary buttons
- Primary action must be **clearly centered** in the form layout — not buried in a toolbar, not in a floating widget
- Primary action must **represent execution entry** — the button text must describe the operation being executed

**Examples of good primary action labels:**
- 开始转换
- 开始合并
- 开始执行
- Convert
- Merge
- Execute

**Examples of poor primary action labels:**
- "Submit" — too generic, no execution context
- "Run" — unclear what will run
- "Go" — ambiguous
- "Process" — vague

**Secondary actions** (e.g. "Reset", "Cancel", "Clear") must be visually quiet — smaller, subtle styling, positioned away from the primary action.

---

## 8. Runtime Tone Rules

**Allowed visual tone:**
- Neutral grayscale color palette
- Workspace feeling — practical, tool-like
- Subtle borders (light gray, 1px)
- Practical desktop tool tone

**Forbidden visual tone:**
- Colorful dashboard — no vibrant accent charts, no status LED greens/reds as primary visual
- Neon AI look — no glowing gradients, no "AI" branding, no holographic effects
- Chat bubble layout — no rounded message bubbles, no chat-style threading for non-chat skills
- Marketplace/store visuals — no star ratings, no pricing tags, no "popular" badges, no store shelves
- Overly animated UI — no entrance animations, no celebratory confetti, no pulsing loaders

**The workspace should feel like a utility window — not a web app, not a mobile screen, not a social timeline.**

---

## 9. Runtime Skill Template v0

The canonical Skill Workspace layout, top to bottom:

```
┌─────────────────────────────────────┐
│  输入                               │
│  [Input parameters / file selectors] │
│  ↓                                  │
│  输出设置                           │
│  [Output format, naming, location]   │
│  ↓                                  │
│  安全边界 (optional, collapsed)      │
│  [Safety constraints / limits]       │
│  ↓                                  │
│  ╔══════════════════════════════════╗ │
│  ║    开始执行 (Primary Action)      ║ │
│  ╚══════════════════════════════════╝ │
│  ↓                                  │
│  状态 / Summary / Result             │
│  [Execution state, result output]    │
└─────────────────────────────────────┘
```

This template applies to all Runtime Skills unless an architectural justification for deviation is documented and approved.

---

## 10. Current Approved Skills

The following are currently validated Runtime Skills. They are **Runtime validation skills**, not final marketplace products. Each validates the Runtime Workspace UI rules against a real execution flow.

| Skill | Purpose | Validates |
|-------|---------|-----------|
| **Markdown → Word** | Convert .md to .docx via mammoth pipeline | Form layout, file I/O, primary action, status/result |
| **文本文件合并** (Text File Merge) | Merge multiple text files into one | Input list, path handling, full-width layout, result output |
| **产品经理文档 Workspace** (Product Manager Document Workspace) | Structured document generation with AI-assisted input | Input grouping, boundary settings, safety collapsed, primary action |

These three skills must continue to conform to the rules in this document. Any deviation should be corrected to match this ruleset, not the reverse.

---

## 11. Future Runtime UI Constraints

Any new Runtime Skill added to Woden must:

1. **Inherit the Runtime Workspace hierarchy** (Level 1–4 structure)
2. **Reuse the layout ownership rules** (left primary, right secondary)
3. **Reuse the status/result structure** (no custom status dashboards)
4. **Avoid one-off custom layouts unless architecturally necessary**

If a future Skill requires a layout deviation, the justification must be documented in:
- The Skill's own design doc
- An amendment to this rules document

**Default position:** Reuse the template in §9. Deviations require approval.

---

## 12. Architecture Alignment

**Execution authority boundaries — reaffirmed:**

- **main** = sole execution authority
- **renderer** = zero execution authority
- **AI** = zero execution authority

**UI implications:**

The UI must **never imply**:

- AI autonomous execution — no "AI runs this" language or visual
- Renderer execution authority — no buttons that suggest renderer-side process execution
- Freeform shell execution — no terminal emulation, no command prompt widgets, no shell input boxes

The workspace is a **configuration surface** that communicates with main via defined IPC contracts. The UI shows options, collects input, and displays results — it does not execute, control, or bypass main.

**Visual rule:**  
Any UI element that could be interpreted as an authority violation must be removed or redesigned. When in doubt, the UI is wrong — not the architecture.

---

*End of Runtime Workspace UI Rules v0. This document does not modify execution logic, IPC contracts, or product scope. It is a UI freeze reference for all current and future Runtime Skills.*