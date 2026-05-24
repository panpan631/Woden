import { useEffect, useRef, useState, useCallback } from "react";
import { createPortal } from "react-dom";

// ── Types ─────────────────────────────────────────────────────────────────────

interface MenuPosition {
  x: number;
  y: number;
}

type EditableTarget = HTMLInputElement | HTMLTextAreaElement | HTMLElement;

// ── Helpers ───────────────────────────────────────────────────────────────────

function isEditable(el: EventTarget | null): el is EditableTarget {
  if (!el || !(el instanceof HTMLElement)) return false;
  const tag = el.tagName.toLowerCase();
  if (tag === "input" || tag === "textarea") {
    const input = el as HTMLInputElement;
    return !input.disabled && !input.readOnly;
  }
  if (el.isContentEditable) return true;
  return false;
}

function hasSelection(target: EditableTarget | null): boolean {
  if (!target) return false;
  if (target.isContentEditable) {
    const sel = window.getSelection();
    return sel !== null && !sel.isCollapsed;
  }
  const input = target as HTMLInputElement | HTMLTextAreaElement;
  const start = input.selectionStart;
  const end = input.selectionEnd;
  return start !== null && end !== null && start < end;
}

// ── Component ─────────────────────────────────────────────────────────────────

export function GlobalTextContextMenu() {
  const [target, setTarget] = useState<EditableTarget | null>(null);
  const [position, setPosition] = useState<MenuPosition>({ x: 0, y: 0 });
  const menuRef = useRef<HTMLDivElement>(null);

  // Close menu
  const close = useCallback(() => {
    setTarget(null);
  }, []);

  // ── Exec actions ──────────────────────────────────────────────────────────

  const execCut = useCallback(() => {
    const el = target;
    if (!el) return;
    if (el.isContentEditable) {
      document.execCommand("cut");
    } else {
      const input = el as HTMLInputElement | HTMLTextAreaElement;
      const start = input.selectionStart;
      const end = input.selectionEnd;
      if (start !== null && end !== null && start < end) {
        const text = input.value.slice(start, end);
        navigator.clipboard.writeText(text).catch(() => {});
        input.value = input.value.slice(0, start) + input.value.slice(end);
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.dispatchEvent(new Event("change", { bubbles: true }));
      }
    }
    close();
  }, [target, close]);

  const execCopy = useCallback(() => {
    const el = target;
    if (!el) return;
    if (el.isContentEditable) {
      document.execCommand("copy");
    } else {
      const input = el as HTMLInputElement | HTMLTextAreaElement;
      const start = input.selectionStart;
      const end = input.selectionEnd;
      if (start !== null && end !== null && start < end) {
        const text = input.value.slice(start, end);
        navigator.clipboard.writeText(text).catch(() => {});
      }
    }
    close();
  }, [target, close]);

  const execPaste = useCallback(() => {
    const el = target;
    if (!el) return;
    navigator.clipboard.readText().then((text) => {
      if (!text) return;
      if (el.isContentEditable) {
        document.execCommand("insertText", false, text);
      } else {
        const input = el as HTMLInputElement | HTMLTextAreaElement;
        const start = input.selectionStart ?? input.value.length;
        const end = input.selectionEnd ?? input.value.length;
        const before = input.value.slice(0, start);
        const after = input.value.slice(end);
        input.value = before + text + after;
        // Restore cursor position after the pasted text
        const newPos = start + text.length;
        input.setSelectionRange(newPos, newPos);
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.dispatchEvent(new Event("change", { bubbles: true }));
      }
    }).catch(() => {
      // Fallback for environments without clipboard API
      document.execCommand("paste");
    });
    close();
  }, [target, close]);

  const execSelectAll = useCallback(() => {
    const el = target;
    if (!el) return;
    if (el.isContentEditable) {
      const range = document.createRange();
      range.selectNodeContents(el);
      const sel = window.getSelection();
      if (sel) {
        sel.removeAllRanges();
        sel.addRange(range);
      }
    } else {
      const input = el as HTMLInputElement | HTMLTextAreaElement;
      input.select();
    }
    // Keep menu open so user can then copy/cut
  }, [target]);

  // ── Context menu handler ─────────────────────────────────────────────────

  useEffect(() => {
    function handleContextMenu(e: MouseEvent) {
      const el = e.target;
      if (!isEditable(el)) {
        close();
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      setTarget(el);
      setPosition({ x: e.clientX, y: e.clientY });
    }

    document.addEventListener("contextmenu", handleContextMenu, true);
    return () => {
      document.removeEventListener("contextmenu", handleContextMenu, true);
    };
  }, [close]);

  // ── Close on outside click / Escape / scroll / resize ────────────────────

  useEffect(() => {
    if (!target) return;

    function handleClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        close();
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") close();
    }

    function handleScroll() {
      close();
    }

    // Delay adding the click listener to avoid immediately closing
    const clickTimer = setTimeout(() => {
      document.addEventListener("mousedown", handleClick, true);
    }, 0);

    document.addEventListener("keydown", handleKeyDown, true);
    document.addEventListener("scroll", handleScroll, true);
    window.addEventListener("resize", close);

    return () => {
      clearTimeout(clickTimer);
      document.removeEventListener("mousedown", handleClick, true);
      document.removeEventListener("keydown", handleKeyDown, true);
      document.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("resize", close);
    };
  }, [target, close]);

  // ── No menu when no target ──────────────────────────────────────────────

  if (!target) return null;

  // ── Render portal menu ──────────────────────────────────────────────────

  return createPortal(
    <div
      ref={menuRef}
      role="menu"
      className="global-text-context-menu"
      style={{
        position: "fixed",
        left: position.x,
        top: position.y,
        zIndex: 999999,
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <button
        role="menuitem"
        disabled={!hasSelection(target)}
        onClick={execCut}
      >
        剪切
      </button>
      <button
        role="menuitem"
        disabled={!hasSelection(target)}
        onClick={execCopy}
      >
        复制
      </button>
      <button
        role="menuitem"
        onClick={execPaste}
      >
        粘贴
      </button>
      <div className="global-text-context-menu-divider" />
      <button
        role="menuitem"
        onClick={execSelectAll}
      >
        全选
      </button>
    </div>,
    document.body
  );
}