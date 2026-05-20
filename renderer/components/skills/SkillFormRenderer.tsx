import React, { useState } from "react";
import {
  Lightbulb,
  Target,
  Users,
  Search,
  BarChart3,
  PenTool,
  ClipboardList,
  ChevronRight,
  CheckCircle,
} from "lucide-react";
import type { FormStep } from "../../../shared/skills/types";

interface SkillFormRendererProps {
  steps: FormStep[];
  formData: Record<string, string>;
  onFormChange: (data: Record<string, string>) => void;
  readOnly?: boolean;
}

const iconMap: Record<string, React.ReactNode> = {
  lightbulb: <Lightbulb size={16} />,
  target: <Target size={16} />,
  users: <Users size={16} />,
  search: <Search size={16} />,
  chart: <BarChart3 size={16} />,
  pen: <PenTool size={16} />,
  list: <ClipboardList size={16} />,
};

export function SkillFormRenderer({
  steps,
  formData,
  onFormChange,
  readOnly = false,
}: SkillFormRendererProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set());

  if (steps.length === 0) {
    return (
      <div className="flex items-center justify-center h-32 text-sm text-gray-400">
        暂无可用的表单步骤
      </div>
    );
  }

  const step = steps[currentStep];
  const handleInput = (fieldKey: string, value: string) => {
    onFormChange({ ...formData, [fieldKey]: value });
  };

  const handleStepComplete = () => {
    setCompletedSteps((prev) => new Set(prev).add(currentStep));
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Step indicator */}
      <div className="flex items-center gap-1 px-3 py-2 bg-gray-50 border-b border-gray-200 overflow-x-auto flex-shrink-0">
        {steps.map((s, i) => {
          const isActive = i === currentStep;
          const isCompleted = completedSteps.has(i);
          return (
            <React.Fragment key={s.id}>
              {i > 0 && <ChevronRight size={12} className="text-gray-300 flex-shrink-0" />}
              <button
                className={`flex items-center gap-1 px-2 py-1 text-xs rounded whitespace-nowrap transition-colors ${
                  isActive
                    ? "bg-blue-50 text-blue-700 font-medium"
                    : isCompleted
                    ? "text-green-600 hover:bg-gray-100"
                    : "text-gray-400 hover:text-gray-600"
                }`}
                onClick={() => setCurrentStep(i)}
              >
                {isCompleted ? (
                  <CheckCircle size={12} />
                ) : (
                  iconMap[s.icon] || <ClipboardList size={12} />
                )}
                <span>{s.label}</span>
              </button>
            </React.Fragment>
          );
        })}
      </div>

      {/* Form content */}
      <div className="flex-1 overflow-y-auto p-4">
        <h3 className="text-sm font-medium text-gray-800 mb-3">{step.label}</h3>
        {step.fields.map((field) => {
          const fieldKey = `${step.id}.${field.id}`;
          const value = formData[fieldKey] || "";
          return (
            <div key={field.id} className="mb-3">
              <label className="block text-xs text-gray-500 mb-1">
                {field.label}
                {field.required && <span className="text-red-400 ml-0.5">*</span>}
              </label>
              {field.type === "textarea" ? (
                <textarea
                  className="w-full border border-gray-200 rounded px-2.5 py-1.5 text-sm outline-none focus:border-blue-300 focus:ring-1 focus:ring-blue-100 transition-colors resize-none"
                  rows={3}
                  value={value}
                  onChange={(e) => handleInput(fieldKey, e.target.value)}
                  readOnly={readOnly}
                  placeholder={field.placeholder || ""}
                />
              ) : (
                <input
                  className="w-full border border-gray-200 rounded px-2.5 py-1.5 text-sm outline-none focus:border-blue-300 focus:ring-1 focus:ring-blue-100 transition-colors"
                  type="text"
                  value={value}
                  onChange={(e) => handleInput(fieldKey, e.target.value)}
                  readOnly={readOnly}
                  placeholder={field.placeholder || ""}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Navigation buttons */}
      <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200 bg-white flex-shrink-0">
        <button
          className="px-3 py-1.5 text-xs text-gray-500 hover:text-gray-700 disabled:text-gray-300 transition-colors"
          disabled={currentStep === 0}
          onClick={() => setCurrentStep(currentStep - 1)}
        >
          上一步
        </button>
        <button
          className="px-4 py-1.5 text-xs bg-blue-500 text-white rounded hover:bg-blue-600 transition-colors"
          onClick={handleStepComplete}
        >
          {currentStep < steps.length - 1 ? "下一步" : "完成"}
        </button>
      </div>
    </div>
  );
}
