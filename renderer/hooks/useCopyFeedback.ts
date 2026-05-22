import { useState, useCallback } from "react";

/**
 * useCopyFeedback — reusable clipboard copy hook with timed feedback state.
 *
 * Extracts the repeated pattern:
 *   1. navigator.clipboard.writeText(text)
 *   2. Set copied state keyed by an identifier
 *   3. Show Check / "已复制" UI
 *   4. Auto-reset after a configurable timeout
 *
 * Call sites:
 *   - AIWorkspaceWindow   (keyed by message ID)
 *   - ChapterChat          (keyed by message index)
 *   - AIBlockToolbar       (default key or block-specific key)
 */
export function useCopyFeedback(resetMs = 2000) {
  const [copiedKey, setCopiedKey] = useState<string | number | null>(null);

  const copy = useCallback(
    async (text: string, key: string | number = "default") => {
      try {
        await navigator.clipboard.writeText(text);
        setCopiedKey(key);
        window.setTimeout(() => {
          setCopiedKey((current) => (current === key ? null : current));
        }, resetMs);
      } catch {
        // Clipboard may be unavailable. Fail silently.
      }
    },
    [resetMs],
  );

  const isCopied = useCallback(
    (key: string | number = "default") => copiedKey === key,
    [copiedKey],
  );

  return { copiedKey, copy, isCopied } as const;
}