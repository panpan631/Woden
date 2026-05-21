import { useState, useRef, useEffect, useCallback } from "react";
import type { ExportFormat } from "../components/ai/workspace/types";

interface UseAIWorkspaceExportOptions {
  activeConversationId: string | null;
  onError: (error: string | null) => void;
}

export function useAIWorkspaceExport({
  activeConversationId,
  onError,
}: UseAIWorkspaceExportOptions) {
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportSuccess, setExportSuccess] = useState<string | null>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  const clearExportSuccess = useCallback(() => {
    setExportSuccess(null);
  }, []);

  const openExportMenu = useCallback(() => setExportMenuOpen(true), []);
  const closeExportMenu = useCallback(() => setExportMenuOpen(false), []);
  const toggleExportMenu = useCallback(
    () => setExportMenuOpen((prev) => !prev),
    []
  );

  const handleExport = useCallback(
    async (format: ExportFormat, conversationId = activeConversationId) => {
      if (!conversationId) return;
      setExportMenuOpen(false);
      setExportSuccess(null);
      setExporting(true);

      try {
        const result = await window.workspace.aiConversation.export(
          conversationId,
          format
        );

        if (result.success && result.filePath) {
          setExportSuccess(`对话已导出到: ${result.filePath}`);
          setTimeout(() => setExportSuccess(null), 8000);
        } else {
          onError(result.error ?? "导出失败");
        }
      } catch (err) {
        onError(err instanceof Error ? err.message : "导出对话时发生错误");
      } finally {
        setExporting(false);
      }
    },
    [activeConversationId, onError]
  );

  // Close export menu on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        exportMenuRef.current &&
        !exportMenuRef.current.contains(event.target as Node)
      ) {
        setExportMenuOpen(false);
      }
    }
    if (exportMenuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      return () =>
        document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [exportMenuOpen]);

  return {
    state: {
      exportMenuOpen,
      exporting,
      exportSuccess,
    },
    refs: {
      exportMenuRef,
    },
    actions: {
      openExportMenu,
      closeExportMenu,
      toggleExportMenu,
      clearExportSuccess,
      handleExport,
    },
  };
}