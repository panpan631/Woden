import { useState, useRef, useEffect, useCallback } from "react";

export function useAIWorkspaceContextMenu() {
  const [contextMenuOpen, setContextMenuOpen] = useState(false);
  const contextMenuRef = useRef<HTMLDivElement>(null);

  const openContextMenu = useCallback(() => setContextMenuOpen(true), []);
  const closeContextMenu = useCallback(() => setContextMenuOpen(false), []);
  const toggleContextMenu = useCallback(
    () => setContextMenuOpen((prev) => !prev),
    []
  );

  // Close context menu on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        contextMenuRef.current &&
        !contextMenuRef.current.contains(event.target as Node)
      ) {
        setContextMenuOpen(false);
      }
    }
    if (contextMenuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      return () =>
        document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [contextMenuOpen]);

  return {
    contextMenuOpen,
    contextMenuRef,
    openContextMenu,
    closeContextMenu,
    toggleContextMenu,
  };
}