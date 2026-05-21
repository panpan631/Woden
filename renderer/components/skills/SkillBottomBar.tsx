import { Check, Save, Sparkles } from "lucide-react";
import { Button } from "../ui/button";

interface SkillBottomBarProps {
  analyzing: boolean;
  hasApiKey: boolean;
  checkingKey: boolean;
  saved: boolean;
  onAnalyze: () => void;
  onSave: () => void;
  onFinish: () => void;
}

export function SkillBottomBar({
  analyzing,
  hasApiKey,
  checkingKey,
  saved,
  onAnalyze,
  onSave,
  onFinish,
}: SkillBottomBarProps) {
  return (
    <div
      style={{
        flexShrink: 0,
        borderTop: '1px solid var(--content-border)',
        padding: '16px 24px',
        backgroundColor: 'var(--content-bg)',
        display: 'flex',
        justifyContent: 'flex-end',
        gap: '8px',
        alignItems: 'center'
      }}
    >
      <Button
        onClick={onAnalyze}
        disabled={!hasApiKey || checkingKey || analyzing}
        title={!hasApiKey ? "请先在 AI 配置页面填写 API Key" : undefined}
      >
        <Sparkles size={15} />
        {analyzing ? "分析中..." : "✦ AI分析"}
      </Button>
      <Button variant="primary" onClick={onSave}>
        {saved ? <Check size={15} /> : <Save size={15} />}
        {saved ? "已保存" : "保存"}
      </Button>
      <Button variant="primary" onClick={onFinish}>
        完成并查看结果 →
      </Button>
    </div>
  );
}