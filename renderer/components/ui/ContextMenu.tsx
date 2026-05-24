/**
 * ContextMenu — lightweight renderer-side right-click menu.
 *
 * Renders at a given (x, y) coordinate; closes on action, click outside,
 * or Escape key. Does NOT use Electron main-process native menus.
 */

import { useEffect, useRef, useCallback } from "react";

export interface ContextMenuItem {
  label: string;
  action: () => void;
  disabled?: boolean;
}

interface ContextMenuProps {
  x: number;
  y: number;
  items: ContextMenuItem[];
  onClose: () => void;
}

export function ContextMenu({ x, y, items, onClose }: ContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);

  // Close on Escape
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    },
    [onClose]
  );

  // Close on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    // Use capture phase to close before other handlers can interfere
    window.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("mousedown", handleClickOutside, true);

    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("mousedown", handleClickOutside, true);
    };
  }, [onClose, handleKeyDown]);

  // Adjust position to keep menu within viewport
  const adjustedX = Math.min(x, window.innerWidth - 160);
  const adjustedY = Math.min(y, window.innerHeight - 40 - items.length * 34);

  return (
    <div
      ref={menuRef}
      className="fixed z-[9999] min-w-[140px] rounded-lg border border-zinc-200 bg-white py-1 shadow-lg"
      style={{ left: adjustedX, top: adjustedY }}
      role="menu"
      aria-label="Context menu"
    >
      {items.map((item, i) => (
        <button
          key={i}
          type="button"
          disabled={item.disabled}
          className="flex w-full items-center px-3 py-1.5 text-left text-[13px] text-zinc-700 hover:bg-zinc-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors bg-transparent border-none cursor-pointer"
          onClick={(e) => {
            e.stopPropagation();
            e.preventDefault();
            if (!item.disabled) {
              item.action();
              onClose();
            }
          }}
          onMouseDown={(e) => {
            // Prevent mousedown from blurring active element before action
            e.preventDefault();
          }}
          role="menuitem"
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}