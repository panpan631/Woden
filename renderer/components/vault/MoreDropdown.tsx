import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "../ui/button";
import { ChevronDown } from "lucide-react";

/**
 * MoreDropdown — a minimal dropdown menu for secondary actions.
 *
 * Closes on:
 * - selecting an item
 * - clicking outside
 * - pressing Escape
 */
export function MoreDropdown({
  children,
}: {
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") close();
    }
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        close();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [open, close]);

  return (
    <div ref={containerRef} className="relative inline-block">
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setOpen((prev) => !prev)}
      >
        更多 <ChevronDown size={12} />
      </Button>
      {open && (
        <div
          className="absolute right-0 top-full z-50 mt-1 min-w-[120px] overflow-hidden rounded-lg border border-zinc-200 bg-white py-1 shadow-lg"
          onClick={close}
        >
          {children}
        </div>
      )}
    </div>
  );
}

/**
 * MoreMenuItem — a single item inside MoreDropdown.
 * Use variant="danger" for destructive actions (e.g. delete).
 */
export function MoreMenuItem({
  children,
  onClick,
  variant = "default",
}: {
  children: React.ReactNode;
  onClick: () => void;
  variant?: "default" | "danger";
}) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs transition-colors ${
        variant === "danger"
          ? "text-red-600 hover:bg-red-50"
          : "text-zinc-700 hover:bg-zinc-50"
      }`}
    >
      {children}
    </button>
  );
}