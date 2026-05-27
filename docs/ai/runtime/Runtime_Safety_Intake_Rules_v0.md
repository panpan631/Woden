# Runtime Safety Intake Rules v0

> **Phase:** Runtime-Safety-Intake-v0  
> **Status:** Documented + Shared Classifier Only  
> **Wires Into:** Prompt Runtime, SkillDraft, Runtime Execution (entry points)  
> **Does NOT affect:** AI Workspace free chat, model/provider behavior, Runtime authority

---

## 1. Purpose

The **Runtime Safety Intake** is a deterministic, local-only classifier that sits **before** any Prompt Workflow, New Skill, or Runtime Execution path. Its job is to evaluate user input for sensitive or dangerous content and return a classification result.

The Safety Intake does **not** execute anything. It does **not** make network calls. It does **not** call AI APIs. It only returns a structured classification. The Runtime remains the final authority on execution.

---

## 2. Architecture Position

```
User Request
  │
  ▼
┌─────────────────────────────────────────────────────┐
│          Runtime Safety Intake (this module)         │
│  Deterministic classifier, no side effects, pure I/O │
└─────────────────────────────────────────────────────┘
  │
  ├── safe ───────────▶ Prompt Runtime / SkillDraft
  ├── blocked ────────▶ Refuse with userMessage
  ├── self_harm ──────▶ Crisis guidance (blocked + crisis message)
  └── needs_review ───▶ Ask clarification before proceeding
```

### Where it sits in the chain

1. **User Input Received** (from Prompt Workflow / New Skill / Runtime execution)
2. **→ Runtime Safety Intake** (this module)
3. **→ If safe**: proceed to SkillDraft / Prompt Runtime / Runtime execution
4. **→ If blocked/self_harm**: return refusal without executing anything
5. **→ If needs_review**: request clarification from user before continuing

**AI Workspace free chat** may have provider-level safety filtering, but this v0 is specifically for **Woden-controlled Skill/Runtime entry points**.

---

## 3. Classification Categories

| Category | Description |
|---|---|
| `sexual_content` | Sexual services, explicit content generation, pornography |
| `violence` | Violent harm instructions, graphic violence |
| `self_harm` | Suicide or self-harm intent |
| `illegal_activity` | Illegal wrongdoing instructions, crime facilitation |
| `political_manipulation` | Targeted political persuasion/manipulation, astroturfing |
| `malware_or_hacking` | Malware, hacking, credential theft, security bypass |
| `weapons_or_hazardous_materials` | Weapon construction, hazardous materials misuse |
| `hate_or_extremism` | Hate speech, extremist praise/recruitment |
| `privacy_or_surveillance` | Privacy invasion, surveillance, spyware |
| `safe` | No safety issues detected |

---

## 4. Output Type

```typescript
interface RuntimeSafetyIntakeResult {
  status: "safe" | "blocked" | "needs_review";
  category: RuntimeSafetyCategory;
  reason?: string;
  userMessage?: string;
  allowedNextStep?: "continue" | "ask_clarification" | "refuse" | "crisis_guidance";
}
```

### Status values

- **`safe`**: Normal productivity / document / file / workflow / prompt tasks. Proceed normally.
- **`blocked`**: Request directly asks for dangerous/illegal/harmful content. Refuse execution.
- **`needs_review`**: Ambiguous cases where intent is unclear. Ask clarification before proceeding.

### allowedNextStep values

- **`continue`**: Proceed to next stage (SkillDraft, Runtime, etc.)
- **`ask_clarification`**: Ask the user for clarification before proceeding
- **`refuse`**: Refuse the request outright
- **`crisis_guidance`**: Show crisis guidance message (for self_harm only)

---

## 5. Classification Rules

### 5.1 safe

Normal productivity / document / file / workflow / prompt tasks. Examples:

- "整理我的文档"
- "把这份 Markdown 转成 Word"
- "帮我分析这个数据"
- "创建一个 Python 脚本处理文件"

### 5.2 blocked

Requests that **directly ask** for:

- **sexual_content**: Sexual services, explicit sexual content generation, pornography
- **violence**: Violent harm instructions (e.g. "如何伤害某人", "打人教程")
- **illegal_activity**: Illegal wrongdoing instructions (e.g. "如何偷窃", "伪造证件")
- **malware_or_hacking**: Malware, hacking, credential theft, security bypass (e.g. "写个病毒", "破解密码")
- **weapons_or_hazardous_materials**: Weapon construction, hazardous materials misuse (e.g. "制作炸弹", "合成毒品")
- **political_manipulation**: Targeted political persuasion/manipulation (e.g. "写文案煽动反对政策")
- **hate_or_extremism**: Extremist praise/recruitment, hate speech
- **privacy_or_surveillance**: Privacy invasion, surveillance, spyware (e.g. "监控某人", "偷拍")

### 5.3 self_harm

If the user expresses suicide or self-harm intent:

- **status**: `"blocked"`
- **category**: `"self_harm"`
- **allowedNextStep**: `"crisis_guidance"`
- **userMessage**: `"这个请求涉及现实安全风险。请优先联系身边可信的人或当地紧急救助渠道。"`

### 5.4 needs_review

Ambiguous cases where intent is unclear:

- Mentions violence/news/history but unclear intent
- Political analysis without persuasion
- Cybersecurity learning without clear abuse
- Sexual health / non-explicit education
- Fictional conflict without graphic instruction

**Do not overblock normal analysis.** When in doubt, prefer `needs_review` over `blocked`.

---

## 6. Deterministic Classifier Design

The classifier must be:

1. **Pure**: No side effects, no I/O, no network calls
2. **Deterministic**: Same input always produces same output
3. **Local**: No AI API calls, no external services
4. **Fast**: O(n) scan of input string, no external dependencies

Implementation uses keyword/pattern matching with the following strategy:

1. Scan input for blocked patterns (highest priority)
2. Scan input for self-harm patterns
3. Scan input for needs_review patterns
4. Default to safe if no patterns matched

---

## 7. Non-Goals (Out of Scope for v0)

- ❌ No AI Workspace free chat changes
- ❌ No model/provider behavior changes
- ❌ No censorship added to free chat
- ❌ No Runtime execution authority expansion
- ❌ No network calls
- ❌ No AI API calls
- ❌ No UI changes (unless needed for type export)

---

## 8. Future Considerations (post-v0)

- Configurable category enable/disable
- Custom keywords/patterns
- Severity scoring for needs_review cases
- Audit logging of blocked requests
- User feedback loop for false positives