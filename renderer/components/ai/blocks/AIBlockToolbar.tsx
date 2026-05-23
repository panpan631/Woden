/**
 * AIBlockToolbar — per-block action bar.
 *
 * Actions:
 * - Copy: copies block text to clipboard (feedback via useCopyFeedback)
 * - Bookmark: local visual state only (not persisted)
 * - Save to Vault: wired to window.workspace.vaultAddNote (renderer-safe)
 * - Save as Skill Candidate: saves block to Vault as a skill candidate
 *
 * Requirements:
 * - No IPC, no database access
 * - Supports disabled states for unavailable/deferred actions
 * - Stays under 400 lines
 */

import { Archive, Bookmark, Check, ClipboardCopy, Wand2 } from "lucide-react";
import { type FC, useState, useCallback } from "react";
import { cn } from "../../../lib/utils";
import { useCopyFeedback } from "../../../hooks/useCopyFeedback";

export interface AIBlockToolbarProps {
  blockId: string;
  blockContent: string;
  blockType: string;
  bookmarked: boolean;
  onToggleBookmark: (blockId: string) => void;
}

type VaultActionState = "idle" | "saving" | "saved";

/**
 * AIBlockToolbar — floating action bar for a single content block.
 *
 * Renders as a row of small icon buttons. Appears on hover/focus of the parent
 * block container. All visual feedback is local.
 */
const AIBlockToolbar: FC<AIBlockToolbarProps> = ({
  blockId,
  blockContent,
  blockType,
  bookmarked,
  onToggleBookmark,
}) => {
  const { copy: handleCopyAction, isCopied } = useCopyFeedback(1500);
  const [vaultState, setVaultState] = useState<VaultActionState>("idle");
  const [skillCandidateState, setSkillCandidateState] = useState<VaultActionState>("idle");

  const handleCopy = useCallback(async () => {
    await handleCopyAction(blockContent, blockId);
  }, [blockContent, blockId, handleCopyAction]);

  const handleSaveToVault = useCallback(async () => {
    try {
      setVaultState("saving");
      const title = `${blockType} — ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
      const preview = blockContent.slice(0, 80).replace(/\n/g, " ");
      await window.workspace.vaultAddNote(
        `${title}: ${preview}`,
        blockContent,
      );
      setVaultState("saved");
      setTimeout(() => setVaultState("idle"), 2000);
    } catch {
      setVaultState("idle");
    }
  }, [blockContent, blockType]);

  const handleSaveAsSkillCandidate = useCallback(async () => {
    try {
      setSkillCandidateState("saving");
      const preview = blockContent.slice(0, 40).replace(/\n/g, " ");
      const title = `Skill Candidate — ${preview}`;
      await window.workspace.vaultAddNote(title, blockContent);
      setSkillCandidateState("saved");
      setTimeout(() => setSkillCandidateState("idle"), 2000);
    } catch {
      setSkillCandidateState("idle");
    }
  }, [blockContent]);

  const isAnyBusy = isCopied(blockId) || vaultState !== "idle" || skillCandidateState !== "idle";
  const isSaving = vaultState === "saving";
  const isSaved = vaultState === "saved";
  const isCopying = isCopied(blockId);
  const isSavingCandidate = skillCandidateState === "saving";
  const isSavedCandidate = skillCandidateState === "saved";

  return (
    <div
      className={cn(
        "flex items-center gap-1",
        "transition-opacity duration-150",
      )}
      role="toolbar"
      aria-label="Block actions"
    >
      {/* Copy */}
      <button
        type="button"
        onClick={handleCopy}
        disabled={isAnyBusy}
        className={cn(
          "flex items-center gap-1 rounded px-2 py-1 text-xs",
          "hover:bg-zinc-100 text-zinc-500 hover:text-zinc-700",
          "disabled:opacity-50 disabled:cursor-not-allowed",
          "transition-colors duration-100",
        )}
        title={isCopying ? "已复制" : "复制此块内容"}
      >
        {isCopying ? (
          <>
            <Check size={12} className="text-green-600" />
            <span className="text-green-600 text-[11px]">已复制</span>
          </>
        ) : (
          <>
            <ClipboardCopy size={12} />
            <span className="text-[11px]">复制</span>
          </>
        )}
      </button>

      {/* Bookmark */}
      <button
        type="button"
        onClick={() => onToggleBookmark(blockId)}
        disabled={isAnyBusy}
        className={cn(
          "flex items-center gap-1 rounded px-2 py-1 text-xs",
          "hover:bg-zinc-100 transition-colors duration-100",
          bookmarked
            ? "text-amber-500 hover:text-amber-600"
            : "text-zinc-500 hover:text-zinc-700",
          "disabled:opacity-50 disabled:cursor-not-allowed",
        )}
        title={bookmarked ? "取消收藏此块" : "收藏此块（仅本地）"}
      >
        <Bookmark size={12} fill={bookmarked ? "currentColor" : "none"} />
        <span className="text-[11px]">{bookmarked ? "已收藏" : "收藏"}</span>
      </button>

      {/* Save to Vault */}
      <button
        type="button"
        onClick={handleSaveToVault}
        disabled={isAnyBusy}
        className={cn(
          "flex items-center gap-1 rounded px-2 py-1 text-xs",
          "hover:bg-zinc-100 transition-colors duration-100",
          isSaved
            ? "text-green-600"
            : "text-zinc-500 hover:text-zinc-700",
          "disabled:opacity-50 disabled:cursor-not-allowed",
        )}
        title={isSaving ? "保存中…" : isSaved ? "已保存到知识库" : "保存到知识库"}
      >
        {isSaved ? (
          <>
            <Check size={12} className="text-green-600" />
            <span className="text-[11px] text-green-600">已保存</span>
          </>
        ) : (
          <>
            <Archive size={12} />
            <span className="text-[11px]">
              {isSaving ? "保存中…" : "存入知识库"}
            </span>
          </>
        )}
      </button>

      {/* Save as Skill Candidate — saves block to Vault */}
      <button
        type="button"
        onClick={handleSaveAsSkillCandidate}
        disabled={isAnyBusy}
        className={cn(
          "flex items-center gap-1 rounded px-2 py-1 text-xs",
          "hover:bg-zinc-100 transition-colors duration-100",
          isSavedCandidate
            ? "text-green-600"
            : "text-zinc-500 hover:text-zinc-700",
          "disabled:opacity-50 disabled:cursor-not-allowed",
        )}
        title={isSavingCandidate ? "保存中…" : isSavedCandidate ? "已保存为Skill候选" : "保存为Skill候选（保存到知识库）"}
      >
        {isSavedCandidate ? (
          <>
            <Check size={12} className="text-green-600" />
            <span className="text-[11px] text-green-600">已保存</span>
          </>
        ) : (
          <>
            <Wand2 size={12} />
            <span className="text-[11px]">
              {isSavingCandidate ? "保存中…" : "保存为Skill候选"}
            </span>
          </>
        )}
      </button>
    </div>
  );
};

export default AIBlockToolbar;