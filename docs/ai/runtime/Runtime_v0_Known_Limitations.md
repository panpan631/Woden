# Runtime v0 Known Limitations

> **Phase:** Post-Phase 4 — Controlled Runtime Execution v0 Validation Readiness
> **Scope:** `read_only`, `new_output`
> **Last Updated:** 2026-05-26

---

## 1. Execution Scope Limitations

### 1.1 read_only

| # | Limitation | Impact | Resolution Path |
|---|-----------|--------|-----------------|
| 1 | **No symlink resolution**: `readFile` follows symlinks; no symlink boundary check | Could read files outside workspace via symlink | Add `realpath` comparison in Phase 5 |
| 2 | **No binary file handling**: Only text-based extensions allowed (.txt, .md, .ts, .json, etc.) | Cannot inspect images, PDFs, or other binary formats | Extend `ALLOWED_EXTENSIONS` per skill need |
| 3 | **Content snippet capped at 2000 chars**: Larger files are truncated | Long files returned incomplete to renderer | Tunable limit; increase in config |
| 4 | **No streaming**: Entire file content loaded into memory | Large files at 1 MB boundary consume memory | Add streaming read for Phase 6 |
| 5 | **No maximum file count**: No cap on total inspected files | Could exhaust memory if hundreds of files requested | Add `maxFiles` config in Phase 5 |
| 6 | **No `.gitignore` awareness**: Hidden directories skipped via hardcoded list (`.`, `node_modules`, `dist`) | May include unintended files or skip valid ones | Make skip-list configurable |
| 7 | **No glob pattern support**: Must specify explicit files or folders | Cannot use `**/*.ts` patterns | Add glob resolution in Phase 5 |
| 8 | **Folder recursion depth unlimited**: No max-depth guard | Recursion could hang on deeply nested folders | Add `maxDepth` config in Phase 5 |
| 9 | **No encoding detection**: Assumes UTF-8 | Non-UTF-8 files may read as garbled text | Add encoding detection in Phase 6 |
| 10 | **No file hash**: No SHA/content integrity digest | Cannot verify files unchanged between calls | Add optional hash in Phase 5 |

### 1.2 new_output

| # | Limitation | Impact | Resolution Path |
|---|-----------|--------|-----------------|
| 1 | **No append mode**: Only creates new files; cannot append to existing | Overwrite protection prevents incremental writes | Add `append` action in Phase 5 |
| 2 | **No directory creation failure handling**: `mkdir` failures produce unhelpful error | User gets generic "EACCES" without context | Improve error messages in Phase 5 |
| 3 | **No content validation**: Writes content as-is without schema/type checks | Invalid content may break downstream parsers | Add optional content validation in Phase 5 |
| 4 | **No atomic writes**: No temp-file + rename pattern | Partial write if process crashes mid-write | Add atomic write pattern in Phase 6 |
| 5 | **No encoding parameter**: Content written as UTF-8 string | Cannot write binary or non-UTF-8 content | Add encoding option in Phase 6 |
| 6 | **No max output count**: No cap on number of output files | Could flood workspace with many small files | Add `maxOutputFiles` config in Phase 5 |
| 7 | **No max total bytes**: No aggregate size limit on outputs | Could exhaust disk space across multiple requests | Add `maxOutputBytes` config in Phase 5 |
| 8 | **No file extension validation**: Any path extension accepted for write | Could create `.exe` files inside workspace | Add extension allowlist for Phase 5 |
| 9 | **No output path sanitization**: Only checks traversal, not special chars | Filenames with `?`, `*`, `<` etc. may cause issues | Add filename sanitization in Phase 5 |
| 10 | **No output size limit per file**: Large content written without truncation | Could write multi-MB files that overflow workspace | Add per-file size limit in Phase 5 |

---

## 2. Platform Limitations

### 2.1 macOS

| # | Limitation | Impact | Resolution Path |
|---|-----------|--------|-----------------|
| 1 | **No sandbox entitlement**: File access may fail if app is sandboxed | read_only fails with EACCES; manual override needed | Add sandbox entitlements before production release |
| 2 | **`~` home directory not resolved in all paths**: `resolve()` does not expand `~` | User-provided paths starting with `~` may fail | Add `path.resolve(process.env.HOME, ...)` fallback |
| 3 | **No `.DS_Store` filtering**: macOS metadata files may appear in folder enumeration | results.txt shows in folder listing | Add `ignoreMetaFiles` config in Phase 5 |
| 4 | **No resource fork handling**: macOS extended attributes not filtered | Could read `.`: zone identifier data | Add attribute filtering in Phase 5 |
| 5 | **No APFS snapshot support**: Cannot verify file at point-in-time | File may change between stat and read | Add snapshot support in Phase 6 |

### 2.2 Windows

| # | Limitation | Impact | Resolution Path |
|---|-----------|--------|-----------------|
| 1 | **No long path support (`\\?\` prefix)**: Paths > 260 chars may fail | Users with deeply nested workspaces get ENOENT | Add `\\?\` prefix normalization in Phase 5 |
| 2 | **No drive letter normalization**: Mixed drive letter casing not handled | `C:` and `c:` treated as different paths | Add drive letter normalization in Phase 5 |
| 3 | **No junction/symlink resolution**: NTFS reparse points not tracked | Could escape workspace via junction | Add `realpath` boundary check in Phase 5 |
| 4 | **No ACL permission check**: No file-level permission verification | May succeed/fail with confusing messages | Add permission pre-check in Phase 6 |
| 5 | **No SMB/network path handling**: UNC paths (`\\server\share`) not tested | May fail or behave unexpectedly | Add UNC path testing in Phase 6 |
| 6 | **No reserved name filtering**: Files named `CON`, `NUL`, `LPT1` not filtered | Write to reserved names will fail with platform error | Add reserved name filter in Phase 5 |
| 7 | **No backslash-to-forward-slash normalization for extension check**: Platform separator vs. extension check | Paths with `\` and extension parsing may be inconsistent | Use `path.parse()` for extension extraction |

---

## 3. Security & Boundary Limitations

| # | Limitation | Impact | Resolution Path |
|---|-----------|--------|-----------------|
| 1 | **No request expiry**: Execute requests never time out | Stale requests could be replayed | Add TTL-based expiry in Phase 5 |
| 2 | **No request idempotency check**: Same `id` can be submitted multiple times | Duplicate outputs created for originals | Add idempotency cache in Phase 5 |
| 3 | **No rate limiting**: Unlimited execution requests | Rapid requests could DoS the main process | Add per-session rate limiter in Phase 6 |
| 4 | **No audit log**: Execution requests not persisted | Cannot trace which skills read/wrote which files | Add structured audit log in Phase 5 |
| 5 | **No path canonicalization check**: Only `isPathWithinWorkspace` via `relative()` | Edge cases where normalized path differs from workspace | Add `realpath` canonical comparison in Phase 5 |
| 6 | **No input size validation**: `inputs` object not checked for excessive size | Malformed large request could overwhelm parser | Add `maxInputSize` check in Phase 5 |
| 7 | **No `forbiddenActions` override check**: `forbiddenActions` list not cross-checked vs. `allowedActions` | Contradictory action lists could be confusing | Add overlap validation in Phase 5 |
| 8 | **No pattern-specific validation**: `pattern` field parsed but not validated per action type | `file_pipeline` with `launcher` actions passes validation | Add pattern-action matrix check in Phase 6 |

---

## 4. Protocol & API Limitations

| # | Limitation | Impact | Resolution Path |
|---|-----------|--------|-----------------|
| 1 | **No partial failure mode**: Entire request fails on first error | Could fail due to one bad path among many valid | Add per-path error tolerance in Phase 5 |
| 2 | **No cancellation**: Once submitted, request cannot be cancelled | User must wait for completion even if wrong | Add cancellation token in Phase 6 |
| 3 | **No progress events**: No per-file progress streaming | User sees only final result; no loading indicator | Add progress stream in Phase 6 |
| 4 | **No pre/post hooks**: No mechanism to run cleanup after execution | Output files remain if truncated | Add cleanup hooks in Phase 6 |
| 5 | **No timeout per file**: Single large file could block the event loop | Main process UI may become unresponsive | Add per-file timeout in Phase 5 |
| 6 | **No structured error codes for all failures**: Only `ACTION_NOT_ALLOWED` and `REQUEST_BLOCKED` are typed | Other errors have generic `message` string | Standardize error codes in Phase 5 |

---

## 5. Test Coverage Gaps

| # | Gap | What should be tested | Priority |
|---|-----|----------------------|----------|
| 1 | **Content exactly at 2000-character boundary** | `read_only` file content is exactly 2000 chars; should not show truncation suffix | Medium |
| 2 | **Content at 2001 characters** | Shows "[截断]" suffix | Medium |
| 3 | **Empty file with 0 characters** | Line count should be 1, content `""` | Low |
| 4 | **Binary-file-extension in folder enumeration** | `.png`, `.jpg` in folder should be skipped silently | Medium |
| 5 | **Dot-file in folder (`.env`)** | Should be included (`.env` is in allowed list) | Low |
| 6 | **Hidden directory in sub-folder (`.config/`)** | Should be skipped by recursor | Low |
| 7 | **new_output: content > 1 MB** | Should be written, but performance impact unknown | Low |
| 8 | **new_output: existing directory at target path** | Should fail cleanly or create file inside it | Low |
| 9 | **Boundary: Windows long path (260+ chars)** | Should fail with clear error | Medium |
| 10 | **Boundary: forward-slash path on Windows** | `isPathWithinWorkspace` should normalize | Medium |

---

## 6. Scope Roadmap (Not in v0)

The following capabilities are explicitly **out of scope** for Runtime v0:

- `overwrite` mutation
- `delete` mutation
- Shell/subprocess execution
- Autonomous runtime execution
- Multi-step agent runtime
- Dependency install
- `write_files` (existing-file mutation)
- `modify_system`
- `unrestricted_subprocess`
- `freeform_shell`
- Final UI polish
- Branding polish
- Onboarding polish

These will be considered for future phases based on validation feedback.