import { useEffect, useState } from "react";
import { Cpu, Edit3, RefreshCw } from "lucide-react";
import type { AiProviderRecord } from "../../shared/types";
import { Button } from "./ui/button";
import { Card, CardContent, CardHeader } from "./ui/card";

const PROVIDER_LABELS: Record<string, string> = {
  deepseek: "DeepSeek",
  openai: "OpenAI",
  anthropic: "Anthropic",
  gemini: "Gemini",
  openrouter: "OpenRouter",
  ollama: "Ollama",
  azure: "Azure",
  custom: "自定义",
};

export function AIConfigPanel({
  onOpenAiProviders,
}: {
  onOpenAiProviders?: () => void;
}) {
  const [providers, setProviders] = useState<AiProviderRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    window.workspace.aiProviders
      .list()
      .then(setProviders)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const activeProvider = providers.find((p) => p.isActive);
  const hasProviders = providers.length > 0;

  return (
    <Card className="border-[var(--content-border)]">
      <CardHeader>
        <h3 className="text-sm font-semibold text-[var(--text-primary)]">AI 配置</h3>
      </CardHeader>
      <CardContent className="grid gap-4">
        {loading ? (
          <div className="flex items-center gap-2 py-2 text-sm text-[var(--text-secondary)]">
            <RefreshCw size={14} className="animate-spin" />
            加载中...
          </div>
        ) : !hasProviders ? (
          <div className="flex flex-col items-center gap-3 py-4 text-center">
            <Cpu size={24} className="text-[var(--text-secondary)]" />
            <div>
              <p className="text-sm font-medium text-[var(--text-primary)]">暂无 AI 配置</p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                添加 Provider 后即可在 AI 对话中使用
              </p>
            </div>
            {onOpenAiProviders && (
              <Button variant="primary" size="sm" onClick={onOpenAiProviders}>
                <Edit3 size={13} />
                管理 AI 配置
              </Button>
            )}
          </div>
        ) : (
          <>
            {/* Active provider info */}
            {activeProvider && (
              <div className="rounded-xl border border-[var(--content-border)] bg-[var(--input-bg)] px-4 py-3">
                <div className="flex items-center justify-between">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-[var(--text-primary)]">
                        {activeProvider.name}
                      </span>
                      <span className="rounded-full bg-[var(--sidebar-active)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]">
                        {PROVIDER_LABELS[activeProvider.provider] || activeProvider.provider}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                      模型：{activeProvider.model}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-[var(--text-tertiary)]">
                      {activeProvider.baseUrl}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Provider count summary */}
            <p className="text-xs text-[var(--text-secondary)]">
              共 {providers.length} 个 Provider
              {activeProvider && " · 当前使用 " + activeProvider.name}
            </p>

            {/* Manage button */}
            {onOpenAiProviders && (
              <Button variant="secondary" size="sm" onClick={onOpenAiProviders}>
                <Edit3 size={13} />
                管理 AI 配置
              </Button>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}