import { useState } from "react";
import { Bot, CheckCircle2, ChevronRight, FileJson, FileText, Settings, Sparkles } from "lucide-react";
import { Button } from "../ui/button";

const STEPS = [
  {
    icon: Sparkles,
    title: "欢迎使用 Woden",
    description:
      "Woden 是您的 AI 驱动工作空间管理器，帮助您组织项目、管理文件并与 AI 协作。",
  },
  {
    icon: Bot,
    title: "AI 助手",
    description:
      "为每个工作空间配备专属 AI 助手，支持 DeepSeek 等多种模型。拖入文件即可让 AI 分析 Excel、CSV、PDF、Word 等内容。",
  },
  {
    icon: Settings,
    title: "配置 API",
    description:
      "开始使用前，您需要配置 AI API 密钥。在「设置」页面输入您的 DeepSeek API Key，即可开启 AI 对话功能。",
  },
  {
    icon: FileText,
    title: "对话管理",
    description:
      "AI 对话记录自动保存，支持历史回顾、Token 用量统计和成本追踪。您还可以将对话导出为 Markdown、纯文本或 JSON 格式。",
  },
  {
    icon: FileJson,
    title: "开始使用",
    description:
      "点击「开始使用」进入主界面。您随时可以在「设置」页面调整 AI 配置，或创建第一个工作空间开始探索。",
  },
] as const;

interface FirstRunOnboardingProps {
  onComplete: () => void;
}

export function FirstRunOnboarding({ onComplete }: FirstRunOnboardingProps) {
  const [currentStep, setCurrentStep] = useState(0);

  const isLastStep = currentStep === STEPS.length - 1;
  const StepIcon = STEPS[currentStep].icon;

  const handleNext = () => {
    if (isLastStep) {
      onComplete();
    } else {
      setCurrentStep((s) => s + 1);
    }
  };

  const handleSkip = () => {
    onComplete();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ backgroundColor: "#f8fafc" }}>
      {/* Background decoration */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-40 -top-40 h-80 w-80 rounded-full" style={{ backgroundColor: "var(--primary-accent)", opacity: 0.04 }} />
        <div className="absolute -bottom-40 -right-40 h-80 w-80 rounded-full" style={{ backgroundColor: "var(--primary-accent)", opacity: 0.04 }} />
      </div>

      <div className="relative w-full max-w-lg px-6">
        {/* Step indicator */}
        <div className="mb-10 flex items-center justify-center gap-2">
          {STEPS.map((_, index) => (
            <div
              key={index}
              className={`h-1.5 rounded-full transition-all duration-500 ${
                index === currentStep
                  ? "w-8"
                  : index < currentStep
                  ? "w-2"
                  : "w-2"
              }`}
              style={{
                backgroundColor:
                  index === currentStep
                    ? "var(--primary-accent)"
                    : index < currentStep
                    ? "var(--primary-accent)"
                    : "#cbd5e1"
              }}
            />
          ))}
        </div>

        {/* Step card */}
        <div className="rounded-2xl border p-8 bg-white shadow-sm" style={{ borderColor: "var(--border-color)" }}>
          <div className="mb-6 flex items-center justify-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-xl" style={{ backgroundColor: "rgba(14,165,233,0.1)" }}>
              <StepIcon size={32} style={{ color: "var(--primary-accent)" }} />
            </div>
          </div>

          <h2 className="mb-3 text-center text-xl font-semibold" style={{ color: "var(--text-primary)" }}>
            {STEPS[currentStep].title}
          </h2>

          <p className="mb-8 text-center text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            {STEPS[currentStep].description}
          </p>

          <div className="flex items-center justify-between">
            <button
              onClick={handleSkip}
              className="text-sm transition-colors hover:opacity-80"
              style={{ color: "var(--text-secondary)" }}
            >
              跳过引导
            </button>

            <Button
              onClick={handleNext}
              variant="primary"
              className="flex items-center gap-2"
            >
              {isLastStep ? (
                <>
                  <CheckCircle2 size={16} />
                  开始使用
                </>
              ) : (
                <>
                  下一步
                  <ChevronRight size={16} />
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
