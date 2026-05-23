import { useCallback, useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  FolderOpen,
  Plus,
  RefreshCw,
  X,
} from "lucide-react";
import type { WorkspaceFormState } from "../../workspaceForm";
import { STEPS, type StepId, WizardStepper, Step1, Step2, Step3, Step4 } from "../../WorkspaceFormPage";
import { Button } from "../ui/button";
import { cn } from "../../lib/utils";

interface WorkspaceFormDialogProps {
  open: boolean;
  mode: "create" | "edit";
  value: WorkspaceFormState;
  saving: boolean;
  onOpenChange: (open: boolean) => void;
  onChange: (next: WorkspaceFormState) => void;
  onSubmit: () => void;
}

function deepEqual(a: WorkspaceFormState, b: WorkspaceFormState): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function WorkspaceFormDialog({
  open,
  mode,
  value,
  saving,
  onOpenChange,
  onChange,
  onSubmit,
}: WorkspaceFormDialogProps) {
  const [step, setStep] = useState<StepId>(1);
  const [nameError, setNameError] = useState(false);

  const initialRef = useRef<WorkspaceFormState | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  // Snapshot initial form state when dialog opens
  useEffect(() => {
    if (open) {
      initialRef.current = JSON.parse(JSON.stringify(value));
      setStep(1);
      setNameError(false);
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  // Focus name input after dialog animation
  useEffect(() => {
    if (open) {
      const timer = setTimeout(() => {
        const input = document.querySelector(
          '[data-workspace-form-dialog] input[placeholder*="例如："]'
        ) as HTMLInputElement | null;
        input?.focus();
        nameInputRef.current = input;
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [open]);

  // Clear name error as user types
  useEffect(() => {
    if (nameError && value.name.trim()) setNameError(false);
  }, [value.name, nameError]);

  const isDirty = useCallback(() => {
    if (!initialRef.current) return false;
    return !deepEqual(initialRef.current, value);
  }, [value]);

  function requestClose() {
    if (isDirty()) {
      const confirmed = window.confirm("当前修改尚未保存，确定关闭吗？");
      if (!confirmed) return;
    }
    onOpenChange(false);
  }

  function handleOpenChange(open: boolean) {
    if (!open) {
      // Closing
      if (isDirty()) {
        const confirmed = window.confirm("当前修改尚未保存，确定关闭吗？");
        if (!confirmed) return;
      }
    }
    onOpenChange(open);
  }

  const isFirst = step === 1;
  const isLast = step === 4;

  function goTo(target: StepId) {
    if (target < step) setStep(target);
  }

  function next() {
    if (step === 1 && !value.name.trim()) {
      setNameError(true);
      return;
    }
    setNameError(false);
    if (!isLast) setStep((s) => (s + 1) as StepId);
  }

  function prev() {
    if (!isFirst) setStep((s) => (s - 1) as StepId);
  }

  const stepProps = { value, onChange };

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange} modal>
      <Dialog.Portal>
        {/* Scoped focus override: suppress orange ring only inside this dialog */}
        <style>{`
          [data-workspace-form-dialog] input:focus,
          [data-workspace-form-dialog] textarea:focus,
          [data-workspace-form-dialog] select:focus {
            outline: none !important;
            box-shadow: none !important;
          }
        `}</style>
        {/* Backdrop */}
        <Dialog.Overlay className="fixed inset-0 z-[10000] bg-zinc-950/30" />

        {/* Dialog content */}
        <Dialog.Content
          data-workspace-form-dialog
          onEscapeKeyDown={(e) => {
            if (isDirty()) {
              e.preventDefault();
              const confirmed = window.confirm("当前修改尚未保存，确定关闭吗？");
              if (confirmed) onOpenChange(false);
            }
          }}
          onInteractOutside={(e) => {
            // Never allow closing by clicking outside the dialog
            e.preventDefault();
          }}
          className={cn(
            "fixed left-1/2 top-1/2 z-[10001] -translate-x-1/2 -translate-y-1/2",
            "flex flex-col overflow-hidden",
            "w-[min(1100px,calc(100vw-48px))]",
            "rounded-2xl border border-zinc-200 bg-white shadow-lg",
            "outline-none"
          )}
          style={{ maxHeight: "88vh" }}
          aria-describedby={undefined}
        >
          {/* ── Header ── */}
          <div className="shrink-0 border-b border-zinc-200 px-8 py-3">
            <div className="mb-3 flex items-start justify-between">
              <div>
                <Dialog.Title className="text-base font-semibold text-zinc-950">
                  {mode === "create"
                    ? "新建工作空间"
                    : `编辑工作空间 · ${value.name || "—"}`}
                </Dialog.Title>
                <p className="mt-0.5 text-xs text-zinc-400">
                  步骤 {step} / {STEPS.length} — {STEPS[step - 1].title}
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={requestClose}
                className="shrink-0"
                aria-label="关闭"
              >
                <X size={14} />
              </Button>
            </div>

            <WizardStepper current={step} onNavigate={goTo} />
          </div>

          {/* ── Step content ── */}
          <div className="min-h-0 flex-1 overflow-auto px-8 py-5">
            {step === 1 && <Step1 {...stepProps} nameError={nameError} />}
            {step === 2 && <Step2 {...stepProps} />}
            {step === 3 && <Step3 {...stepProps} />}
            {step === 4 && <Step4 {...stepProps} />}
          </div>

          {/* ── Footer nav (sticky) ── */}
          <div className="shrink-0 border-t border-zinc-200 bg-white px-8 py-4">
            <div className="flex items-center justify-between">
              {/* Left: back or cancel */}
              <Button variant="ghost" onClick={isFirst ? requestClose : prev}>
                {isFirst ? (
                  "取消"
                ) : (
                  <>
                    <ChevronLeft size={14} />
                    上一步
                  </>
                )}
              </Button>

              {/* Right: step dots + next/save */}
              <div className="flex items-center gap-4">
                {/* Mini progress dots */}
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  {STEPS.map((s) => (
                    <div
                      key={s.id}
                      className={cn(
                        "h-1.5 rounded-full transition-all duration-200",
                        s.id === step
                          ? "w-5 bg-zinc-950"
                          : s.id < step
                            ? "w-1.5 bg-zinc-400"
                            : "w-1.5 bg-zinc-200"
                      )}
                    />
                  ))}
                </div>

                {isLast ? (
                  <Button variant="primary" onClick={onSubmit} disabled={saving}>
                    {saving && <RefreshCw size={14} className="animate-spin" />}
                    保存工作空间
                  </Button>
                ) : (
                  <Button variant="primary" onClick={next}>
                    下一步
                    <ChevronRight size={14} />
                  </Button>
                )}
              </div>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}