/**
 * Phase Skill-Hub-v1: Skill Result Renderer
 *
 * Renders structured AI output from Skill execution.
 * Supports:
 * - Loading spinner
 * - Error display with retry
 * - Empty state
 * - Markdown + structured metadata rendering
 * - Save to Workspace conversation history
 * - Save to Knowledge Vault (Phase Skill-Result-Vault-v0)
 * - Script preview & execution for supported code blocks
 */
import { useCallback } from "react";
import { CheckCircle, AlertTriangle, RefreshCw, FileText, Save, Brain, Archive, Loader2, XCircle } from "lucide-react";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { MarkdownRenderer } from "../ai/MarkdownRenderer";
import { ScriptPreview, detectScriptBlocks } from "./ScriptPreview";
import type { ScriptCandidate } from "./ScriptPreview";

// ── Public types ──────────────────────────────────────────────────────────

export interface SkillResultMetadata {
  skillId: string;
  skillName: string;
  /** ISO timestamp of generation */
  generatedAt: string;
  /** Any structured metadata from the skill output */
  properties?: Record<string, string>;
}

export interface SkillResultRendererProps {
  content: string | null;
  metadata?: SkillResultMetadata | null;
  loading?: boolean;
  error?: string | null;
  saved?: boolean;
  /** Phase Skill-Result-Vault-v0: Vault save state */
  savedToVault?: boolean;
  /** Phase Skill-Result-Vault-v0: True while save-to-vault is in progress */
  savingToVault?: boolean;
  /** Phase Skill-Result-Vault-v0: Non-null when a vault save has failed */
  vaultSaveError?: string | null;
  onRetry?: () => void;
  onSave?: () => void;
  onSaveToVault?: () => void;
  executeScript?: (input: {
    code: string;
    language: "python" | "powershell" | "bat";
  }) => Promise<{
    success: boolean;
    output: string;
    error?: string;
  }>;
}

type VaultSaveState = "unsaved" | "saving" | "saved" | "error";

function getVaultSaveState(props: SkillResultRendererProps): VaultSaveState {
  if (props.savingToVault) return "saving";
  if (props.savedToVault) return "saved";
  if (props.vaultSaveError) return "error";
  return "unsaved";
}

export function SkillResultRenderer({
  content,
  metadata,
  loading = false,
  error = null,
  saved = false,
  savedToVault = false,
  savingToVault = false,
  vaultSaveError = null,
  onRetry,
  onSave,
  onSaveToVault,
  executeScript,
}: SkillResultRendererProps) {
  // ── Detect script candidates from content ──────────────────────────────
  const scriptCandidates = content ? detectScriptBlocks(content) : [];

  const handleScriptExecute = useCallback(
    async (candidate: Omit<ScriptCandidate, "cancelled" | "executing" | "result">) => {
      if (!executeScript) {
        return { success: false, output: "", error: "脚本执行不可用" };
      }
      return executeScript({ code: candidate.code, language: candidate.language });
    },
    [executeScript],
  );

  const handleScriptCancel = useCallback(
    (_candidate: Omit<ScriptCandidate, "cancelled" | "executing" | "result">) => {
      // No-op: execution state is managed locally in ScriptPreview
    },
    [],
  );

  // ── Loading State ───────────────────────────────────────────────────────
  if (loading) {
    return (
      <Card className="flex flex-col items-center justify-center gap-4 py-12">
        <RefreshCw size={28} className="animate-spin" style={{ color: "var(--accent)" }} />
        <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
          正在生成结果…
        </p>
      </Card>
    );
  }

  // ── Error State ─────────────────────────────────────────────────────────
  if (error) {
    return (
      <Card className="flex flex-col items-center gap-3 py-10 px-6">
        <AlertTriangle size={28} className="text-red-500" />
        <p className="text-sm font-semibold text-red-700">生成失败</p>
        <p className="text-xs text-center leading-relaxed" style={{ color: "var(--text-secondary)" }}>
          {error}
        </p>
        {onRetry && (
          <Button variant="secondary" size="sm" onClick={onRetry} className="mt-2 gap-1.5">
            <RefreshCw size={13} />
            重试
          </Button>
        )}
      </Card>
    );
  }

  // ── Empty State ─────────────────────────────────────────────────────────
  if (!content) {
    return (
      <Card className="flex flex-col items-center justify-center gap-3 py-10">
        <FileText size={28} style={{ color: "var(--text-secondary)" }} />
        <p className="text-xs text-center leading-relaxed" style={{ color: "var(--text-secondary)" }}>
          填写表单后点击「生成」查看结果
        </p>
      </Card>
    );
  }

  // ── Vault save state rendering ──────────────────────────────────────────
  const vaultState = getVaultSaveState({
    content,
    metadata,
    loading,
    error,
    saved,
    savedToVault,
    savingToVault,
    vaultSaveError,
    onRetry,
    onSave,
    onSaveToVault,
    executeScript,
  });

  function renderVaultSaveIndicator() {
    switch (vaultState) {
      case "saving":
        return (
          <span className="flex items-center gap-1 text-[11px]" style={{ color: "var(--text-secondary)" }}>
            <Loader2 size={12} className="animate-spin" />
            保存中…
          </span>
        );
      case "saved":
        return (
          <span className="flex items-center gap-1 text-[11px] text-emerald-600">
            <CheckCircle size={12} />
            已存入知识库
          </span>
        );
      case "error":
        return (
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1 text-[11px] text-red-500">
              <XCircle size={12} />
              保存失败
            </span>
            {onSaveToVault && (
              <Button
                variant="secondary"
                size="sm"
                onClick={onSaveToVault}
                className="gap-1 text-[11px] h-6 px-2"
              >
                <RefreshCw size={10} />
                重试
              </Button>
            )}
          </div>
        );
      case "unsaved":
      default:
        return onSaveToVault ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={onSaveToVault}
            disabled={savingToVault}
            className="gap-1 text-[11px]"
          >
            <Archive size={12} />
            存入知识库
          </Button>
        ) : null;
    }
  }

  // ── Result Display ──────────────────────────────────────────────────────
  return (
    <Card className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Brain size={15} style={{ color: "var(--accent)" }} />
          <span className="text-xs font-semibold" style={{ color: "var(--text-primary)" }}>
            {metadata?.skillName ?? "执行结果"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {/* Vault save section */}
          {renderVaultSaveIndicator()}

          {/* Conversation save section */}
          {saved ? (
            <span className="flex items-center gap-1 text-[11px] text-emerald-600">
              <CheckCircle size={12} />
              已保存
            </span>
          ) : (
            onSave && (
              <Button
                variant="secondary"
                size="sm"
                onClick={onSave}
                className="gap-1 text-[11px]"
              >
                <Save size={12} />
                保存到对话
              </Button>
            )
          )}
        </div>
      </div>

      {/* Metadata */}
      {metadata?.properties && Object.keys(metadata.properties).length > 0 && (
        <div
          className="flex flex-wrap gap-2 rounded-lg border px-3 py-2"
          style={{ borderColor: "var(--content-border)", backgroundColor: "var(--input-bg)" }}
        >
          {Object.entries(metadata.properties).map(([key, value]) => (
            <div key={key} className="flex items-center gap-1 text-[11px]">
              <span style={{ color: "var(--text-secondary)" }}>{key}:</span>
              <span className="font-medium" style={{ color: "var(--text-primary)" }}>
                {value}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Content */}
      <div className="prose prose-sm max-w-none">
        <MarkdownRenderer content={content} />
      </div>

      {/* Script Preview — shown below markdown if code blocks detected */}
      {scriptCandidates.length > 0 && (
        <ScriptPreview
          candidates={scriptCandidates}
          onExecute={handleScriptExecute}
          onCancel={handleScriptCancel}
        />
      )}
    </Card>
  );
}