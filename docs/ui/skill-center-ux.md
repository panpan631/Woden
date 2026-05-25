# Skill Center UX Rules

> **Status**: Living document — describes current Skill Center UX behavior and interaction rules.
>
> **Last updated**: 2026-05-25
>
> **Scope**: Renderer-only UX rules. No Runtime execution behavior changes.

---

## 1. Card Hover Behavior

- Skill cards in the list view (`SkillsPage.tsx`) use standard hover highlighting.
- On hover: background color shifts to `var(--color-hover)`, border subtly lightens.
- No scale/transform animations on Skill cards — they use simple opacity+fade on mount.
- Workspace cards (`WorkspaceCard.tsx`) use `motion.div` with `opacity: 0, y: 8` → `opacity: 1, y: 0` on mount.
- Workspace cards show hover shadow (`hover:shadow-md`).
- No complex entrance animations — only `framer-motion` fade-in-up at 180ms.

### Current card styles

| Element | Hover effect | Animation |
|---------|-------------|-----------|
| Skill card (in list) | `hover:bg-zinc-50` | Fade on mount |
| Workspace card | `hover:shadow-md` | Fade-in-up 180ms |
| Tool chip | `hover:bg-[var(--color-hover)]` | None |

---

## 2. Action Dock — No Vertical Dropdown Overlays

All action surfaces follow these rules:

### Skill Center action dock

- Every Skill card has a **单一"打开"按钮** (single "Open" button) on the card.
- For Skills with multiple existing projects: clicking "打开" opens a **inline picker component** (`SkillProjectPicker`) — a centered modal overlay.
- The picker lists existing projects as selectable rows + "新建项目" (new project) action.
- There is **no vertical dropdown menu** on Skill cards.
- The only dropdown in the system is the **three-dot menu** on `WorkspaceCard`, which uses a local absolute-positioned popup (`DropdownMenu`), not a vertical overlay that extends downward from the card.

### Workspace Card action dock

- `WorkspaceCard` uses a **three-dot button** (`MoreHorizontal` icon) positioned top-right.
- Clicking opens a **local inline action dock** — a small popup (w-36) positioned absolutely at the bottom-right of the button.
- The popup appears below the button (`right-0 top-full mt-2`) — never as a vertical dropdown extending downward from the card edge.
- Options: AI 对话, 编辑, 导出 JSON, 复制.
- Click outside closes the popup (via `mousedown` document listener).
- `e.stopPropagation()` is used on all popup interactions to prevent card launch.

### Workspace tool chips

- Tool chips are rendered inline below the card metadata row.
- They are **not in a dropdown** — each tool is a clickable chip.
- Overflow is handled by a **"+N 更多" button** and **"收起" (collapse) button** that expand/collapse inline, not in a dropdown.
- These use `aria-expanded` for accessibility.

---

## 3. "打开" Is Explicit

- Skill cards always require an **explicit "打开" action** to open a skill workspace.
- **Card itself does not auto-execute** — clicking a Skill card does not automatically run anything.
- For Workspace cards: clicking the card area launches the workspace (shows tools, not an execution).
- The AI 对话 action is in the three-dot menu as an explicit action, not automatic.

### Card open behavior matrix

| Card type | Click action | Auto-execute? |
|-----------|-------------|---------------|
| Skill card (list) | Opens skill tab/new project | No — requires explicit interaction |
| Skill card (multiple projects) | Opens picker → select project | No — user selects first |
| Workspace card | Launches workspace view | Shows workspace — tools require explicit click |
| Workspace card tool chip | Runs that specific tool | Yes — but tool execution requires user click on the chip |

---

## 4. Workspace Launcher Philosophy

- Workspace cards are **launcher surfaces**, not execution surfaces.
- "引用到工作区" (Reference to Workspace) is the conceptual model:
  - A Workspace card may reference a Skill as a launcher/action node.
  - Reference ≠ auto execution.
  - The card is a pointer to the Skill definition, not a running instance.

### Current implementation status

- Phase: **Renderer-only UX phase.**
- Skill-to-Workspace referencing is **not yet implemented** in the UI.
- The conceptual model exists in architecture docs (`runtime-boundaries.md`).
- Future: Workspace cards may include a "引用 Skill" action that creates a Skill launcher binding on the card.

---

## 5. Large-List Behavior Goals

The Skill Center is designed to handle large skill lists efficiently.

### Current behavior

- All skills loaded client-side into state (from IPC `window.workspace.skills.list()`).
- Filtering and sorting done client-side with `useMemo`.
- Categories loaded from skill data (unique values).
- No server-side pagination in v0 — list is small enough for client-side.
- Max item count: currently unbounded, but designed for ~50-200 skills in practice.

### Future large-list goals

| Goal | Status | Notes |
|------|--------|-------|
| Virtual scrolling | Future | When skill count > 200 |
| Category pagination | Future | For 20+ categories |
| Keyboard navigation | Future | Arrow keys + enter for skill selection |
| List/grid view toggle | Future | Grid (current) and compact list view |

---

## 6. Search Philosophy

The Skill Center search is designed to work **without embeddings, vector DB, or RAG**.

### Search mechanism

- `filterAndSortSkills()` in `renderer/components/skills/skillSearchMatcher.ts`
- Uses **fuzzy + typo + alias matching**.

### How it works

| Technique | Implementation | Status |
|-----------|---------------|--------|
| Fuzzy matching | Character-level similarity, typo tolerance | ✅ Current |
| Alias matching | Predefined aliases for common skill names | ✅ Current |
| Case-insensitive search | `.toLowerCase()` on input and searchable fields | ✅ Current |
| Multi-field search | Searches name, description, category | ✅ Current |
| Sort by relevance | Matched skills sorted by match quality | ✅ Current |
| Embeddings/Vector DB | **Not used** | ❌ Intentionally excluded |
| RAG | **Not used** | ❌ Intentionally excluded |

### Why no vector search

- Skill Center is a **fixed capability catalog**, not a document corpus.
- Skills have structured metadata (name, description, category) that is well-suited to string matching.
- Fuzzy + alias matching provides excellent UX for a catalog of < 500 items.
- Adding vector search would introduce:
  - Embedding infrastructure (model, storage, updates)
  - Vector database dependency
  - Cold-start and sync complexity
  - No meaningful UX improvement for structured search

### Search priority

```
1. Exact name match (highest priority)
2. Prefix match on name
3. Alias match (configured aliases)
4. Fuzzy match on name/description
5. Category match (lowest priority)
```

---

## 7. Category Filtering

- Categories are derived from skill metadata (`skill.category`).
- A `filterAndSortSkills()` function applies both search query and category filter.
- Category selector is a native `<select>` element in the search bar area.
- **"全部" (All)** is always the first option — selecting it shows all categories.
- A "管理分类" (Manage Categories) option opens the `CategoryManagementPanel` component.
- Category filtering is **client-side only** — no server-side category queries.

### Category filter UX

```
[Search input]  [Category dropdown: 全部 | 产品 | 工程 | ... | 管理分类]
```

| Category option | Behavior |
|----------------|----------|
| 全部 (default) | Shows all skills |
| Specific category | Filters to that category only |
| 管理分类 | Opens `CategoryManagementPanel` modal |

---

## 8. Skill Tab System

When a Skill is opened, the UI transitions from the skill list to a tabbed workspace.

### Tab behavior

- Fixed "技能列表" (Skill List) tab — always first, cannot be closed.
- Dynamic skill project tabs — each opened skill project gets a tab with:
  - Skill icon
  - Skill name (truncated if too long)
  - × close button
- "+" button to create a new blank project for the first skill.
- Tabs are draggable? **No** (future possibility).
- Max open tabs: **unbounded** (UI handles overflow with horizontal scroll).

### Tab states

| State | Visual |
|-------|--------|
| Inactive | Subtle background, muted text |
| Active (selected) | Highlighted background, full-opacity text, active indicator |
| Closing | Removed from list instantly (no animation in current phase) |

---

## 9. Skill Form Renderer UX

`SkillFormRenderer.tsx` renders the dynamic form for a Skill.

### UX rules

| Rule | Implementation |
|------|---------------|
| Mode switcher | Build/Analyze toggle at top of form |
| Field rendering | Textarea for all fields (current phase) |
| Auto-save | 500ms debounce on form change → IPC → SQLite |
| "生成 Prompt" button | Fills prompt template with variables, copies to clipboard |
| "发送到 AI 工作台" button | Navigates to `/ai` route with prompt |
| Loading state | Spinner during AI analysis |
| Result display | AI output shown in Skill workspace |

---

## 10. AI Workspace UX

`AIWorkspaceWindow.tsx` provides the workspace-scoped AI chat interface.

### Key UX rules

| Feature | Behavior |
|---------|----------|
| Conversation sidebar | Left panel listing conversations, filtered by workspaceId |
| Streaming | Real-time stream chunks displayed as they arrive |
| Token tracking | Token count displayed per message |
| Model selector | Dropdown to switch model for the conversation |
| Export | Export conversation to file |
| Markdown rendering | AI replies rendered with `MarkdownRenderer` |
| Copy button | Copy individual AI messages |
| Save to Vault | Save AI output to Knowledge Vault |
| Retry | Regenerate the last AI response |

---

## 11. Empty States

| Location | Empty state | Component |
|----------|-------------|-----------|
| Skills list (no match) | "没有匹配的 Skill" + "换一个关键词试试" | `WodenEmptyState` |
| Skills list (loading) | "正在加载 Skill..." | `WodenEmptyState` (small variant) |
| Skill unavailable | "Skill 不可用" | `WodenEmptyState` (small variant) |

---

## 12. Related Files

| File | Purpose |
|------|---------|
| `renderer/SkillsPage.tsx` | Main Skill Center page |
| `renderer/components/skills/SkillCard.tsx` | Skill card component |
| `renderer/components/skills/SkillTabBar.tsx` | Multi-tab bar |
| `renderer/components/skills/SkillTabContentViewer.tsx` | Tab content viewer |
| `renderer/components/skills/SkillFormRenderer.tsx` | Dynamic form renderer |
| `renderer/components/skills/SkillProjectPicker.tsx` | Project picker modal |
| `renderer/components/skills/CategoryManagementPanel.tsx` | Category manager |
| `renderer/components/skills/skillSearchMatcher.ts` | Fuzzy search + alias matcher |
| `renderer/components/WorkspaceCard.tsx` | Workspace card |
| `renderer/AIWorkspaceWindow.tsx` | AI Workspace chat UI |
| `renderer/components/ui/woden-empty-state.tsx` | Empty state component |