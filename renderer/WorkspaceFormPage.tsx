import { useEffect, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  FilePlus,
  FolderOpen,
  Plus,
  RefreshCw,
  X
} from "lucide-react";
import type { WorkspaceFormState } from "./workspaceForm";
import { Button } from "./components/ui/button";
import { Checkbox } from "./components/ui/checkbox";
import { Field } from "./components/ui/field";
import { Input } from "./components/ui/input";
import { Textarea } from "./components/ui/textarea";
import { ToolBuilder } from "./components/ToolBuilder";
import { cn } from "./lib/utils";

// ── Step definitions ──────────────────────────────────────────────────────────

const STEPS = [
  { id: 1 as const, title: "基本信息",  hint: "名称与描述" },
  { id: 2 as const, title: "项目路径",  hint: "文件夹与启动" },
  { id: 3 as const, title: "启动资源",  hint: "链接、文件与命令" },
  { id: 4 as const, title: "本地工具",  hint: "卡片快捷运行" },
  { id: 5 as const, title: "AI 上下文", hint: "项目背景知识" },
];

type StepId = 1 | 2 | 3 | 4 | 5;

// ── Wizard stepper ────────────────────────────────────────────────────────────

function WizardStepper({
  current,
  onNavigate
}: {
  current: StepId;
  onNavigate: (step: StepId) => void;
}) {
  return (
    <nav aria-label="表单步骤" className="flex items-start justify-center">
      {STEPS.map((step, index) => {
        const done      = step.id < current;
        const active    = step.id === current;
        const clickable = step.id < current; // only already-completed steps

        return (
          <div key={step.id} className="flex items-start">
            {index > 0 && (
              <div
                className={cn(
                  "mt-3.5 h-px w-10 shrink-0 transition-colors duration-200",
                  done ? "bg-zinc-800" : "bg-zinc-200"
                )}
              />
            )}

            <button
              type="button"
              onClick={() => clickable && onNavigate(step.id)}
              disabled={!clickable}
              className={cn(
                "flex w-[72px] flex-col items-center gap-1.5 rounded-lg px-1 py-1 transition-opacity",
                clickable ? "hover:opacity-70 cursor-pointer" : "cursor-default",
                !active && !done && "opacity-40"
              )}
            >
              <div
                className={cn(
                  "flex h-7 w-7 items-center justify-center rounded-full border-2 text-xs font-bold transition-colors duration-200",
                  done
                    ? "border-zinc-950 bg-zinc-950 text-white"
                    : active
                    ? "border-zinc-950 bg-white text-zinc-950"
                    : "border-zinc-300 bg-white text-zinc-400"
                )}
              >
                {done ? <Check size={11} strokeWidth={3} /> : step.id}
              </div>
              <div className="text-center">
                <p
                  className={cn(
                    "text-xs font-semibold leading-tight",
                    active ? "text-zinc-950" : done ? "text-zinc-700" : "text-zinc-400"
                  )}
                >
                  {step.title}
                </p>
                <p className="mt-0.5 text-[10px] leading-tight text-zinc-400">{step.hint}</p>
              </div>
            </button>
          </div>
        );
      })}
    </nav>
  );
}

// ── Shared: ItemList ──────────────────────────────────────────────────────────

function ItemList({
  items,
  onRemove,
  empty,
  rtlPath = false
}: {
  items: string[];
  onRemove: (index: number) => void;
  empty: string;
  rtlPath?: boolean;
}) {
  if (items.length === 0) {
    return (
      <div className="flex items-center justify-center rounded-xl border border-dashed border-zinc-200 bg-zinc-50 py-4">
        <p className="text-xs text-zinc-400">{empty}</p>
      </div>
    );
  }

  return (
    <ul className="max-h-44 divide-y divide-zinc-100 overflow-y-auto rounded-xl border border-zinc-200 bg-white">
      {items.map((item, index) => (
        <li key={`${item}-${index}`} className="flex items-center gap-2 px-3 py-2.5">
          <span
            className="min-w-0 flex-1 truncate text-xs text-zinc-700"
            title={item}
            style={rtlPath ? { direction: "rtl", textAlign: "left" } : undefined}
          >
            {item}
          </span>
          <Button
            variant="icon"
            size="icon"
            onClick={() => onRemove(index)}
            className="h-6 w-6 shrink-0 text-zinc-400 hover:text-red-600"
            title="移除"
          >
            <X size={11} />
          </Button>
        </li>
      ))}
    </ul>
  );
}

// ── Shared: StepHeading ───────────────────────────────────────────────────────

function StepHeading({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="mb-7">
      <h3 className="text-base font-semibold text-zinc-950">{title}</h3>
      <p className="mt-1 text-sm text-zinc-500">{desc}</p>
    </div>
  );
}

// ── Step 1: 基本信息 ──────────────────────────────────────────────────────────

function Step1({
  value,
  onChange,
  nameError
}: {
  value: WorkspaceFormState;
  onChange: (next: WorkspaceFormState) => void;
  nameError: boolean;
}) {
  function set<K extends keyof WorkspaceFormState>(field: K, val: WorkspaceFormState[K]) {
    onChange({ ...value, [field]: val });
  }

  return (
    <div className="max-w-lg">
      <StepHeading title="基本信息" desc="为工作空间起一个名字，让自己一眼就能认出它。" />
      <div className="grid gap-5">
        <div>
          <Field
            label={
              <>
                工作空间名称{" "}
                <span className="font-normal text-red-500">*</span>
              </>
            }
          >
            <Input
              value={value.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="例如：客户门户、后台管理、API 服务…"
              autoFocus
              className={nameError ? "border-red-400 ring-1 ring-red-400" : ""}
            />
          </Field>
          {nameError && (
            <p className="mt-1.5 text-xs text-red-600">名称不能为空，请填写后继续</p>
          )}
        </div>

        <Field label="描述" hint="可选，简短说明此工作空间的用途">
          <Textarea
            value={value.description}
            onChange={(e) => set("description", e.target.value)}
            placeholder="关于此工作空间的简短说明…"
            rows={3}
          />
        </Field>
      </div>
    </div>
  );
}

// ── Step 2: 项目路径 ──────────────────────────────────────────────────────────

function Step2({
  value,
  onChange
}: {
  value: WorkspaceFormState;
  onChange: (next: WorkspaceFormState) => void;
}) {
  function set<K extends keyof WorkspaceFormState>(field: K, val: WorkspaceFormState[K]) {
    onChange({ ...value, [field]: val });
  }

  async function pickFolder() {
    const picked = await window.workspace.pickFolder();
    if (picked) set("projectFolder", picked);
  }

  return (
    <div className="max-w-lg">
      <StepHeading title="项目路径" desc="绑定本地项目文件夹——这是工作空间的根目录。" />
      <div className="grid gap-5">
        {/* Explanation callout */}
        <div className="rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-xs leading-relaxed text-blue-800">
          <p className="font-semibold mb-1">项目路径的作用</p>
          <ul className="grid gap-0.5 list-disc pl-4">
            <li>点击「启动」时可自动在资源管理器中打开此文件夹</li>
            <li>工具（脚本/命令）默认在此目录下执行</li>
            <li>AI 助手会将此路径注入对话上下文，方便回答路径相关问题</li>
          </ul>
        </div>

        <Field label="文件夹路径" hint="可手动输入或点击「浏览」选择">
          <div className="flex gap-2">
            <Input
              value={value.projectFolder}
              onChange={(e) => set("projectFolder", e.target.value)}
              placeholder="C:\Projects\MyApp"
              className="flex-1 font-mono text-xs"
            />
            <Button onClick={() => void pickFolder()}>
              <FolderOpen size={14} />
              浏览
            </Button>
          </div>
        </Field>

        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3.5 transition hover:bg-zinc-50">
          <Checkbox
            checked={value.openProjectFolderOnLaunch}
            onChange={(e) => set("openProjectFolderOnLaunch", e.target.checked)}
            className="mt-0.5 shrink-0"
          />
          <div>
            <p className="text-sm font-medium text-zinc-800">启动时自动打开文件夹</p>
            <p className="mt-0.5 text-xs text-zinc-500">
              点击「启动」时在文件资源管理器中打开此路径
            </p>
          </div>
        </label>
      </div>
    </div>
  );
}

// ── Step 3: 启动资源 ──────────────────────────────────────────────────────────

function Step3({
  value,
  onChange
}: {
  value: WorkspaceFormState;
  onChange: (next: WorkspaceFormState) => void;
}) {
  const [newUrl, setNewUrl] = useState("");

  function set<K extends keyof WorkspaceFormState>(field: K, val: WorkspaceFormState[K]) {
    onChange({ ...value, [field]: val });
  }

  function addUrl() {
    let next = newUrl.trim();
    if (!next) return;
    if (!/^https?:\/\//i.test(next)) next = `https://${next}`;
    set("urls", [...value.urls, next]);
    setNewUrl("");
  }

  async function pickFiles() {
    const picked = await window.workspace.pickFiles();
    if (picked.length > 0) {
      const existing = new Set(value.files);
      set("files", [...value.files, ...picked.filter((f) => !existing.has(f))]);
    }
  }

  return (
    <div className="max-w-2xl">
      <StepHeading title="启动资源" desc="点击「启动」时将自动打开这里配置的链接、文件和 shell 命令。" />
      <div className="grid gap-7">

        {/* 链接 */}
        <div className="grid gap-2.5">
          <p className="text-xs font-semibold uppercase tracking-widest text-zinc-400">链接</p>
          <div className="flex gap-2">
            <Input
              value={newUrl}
              onChange={(e) => setNewUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addUrl();
                }
              }}
              placeholder="github.com/… 或完整 URL，按回车添加"
            />
            <Button onClick={addUrl}>
              <Plus size={14} />
              添加
            </Button>
          </div>
          <ItemList
            items={value.urls}
            onRemove={(i) => set("urls", value.urls.filter((_, idx) => idx !== i))}
            empty="暂无链接，添加后将在启动时自动打开"
          />
        </div>

        {/* 文件 */}
        <div className="grid gap-2.5">
          <p className="text-xs font-semibold uppercase tracking-widest text-zinc-400">文件</p>
          <Button onClick={() => void pickFiles()} className="w-fit">
            <FilePlus size={14} />
            选择文件
          </Button>
          <ItemList
            items={value.files}
            onRemove={(i) => set("files", value.files.filter((_, idx) => idx !== i))}
            empty="暂无文件"
            rtlPath
          />
        </div>

        {/* Shell 命令 */}
        <div className="grid gap-2.5">
          <p className="text-xs font-semibold uppercase tracking-widest text-zinc-400">
            Shell 命令
          </p>
          <Field
            label=""
            hint="每行一条，启动时按顺序执行"
          >
            <Textarea
              value={value.commands}
              onChange={(e) => set("commands", e.target.value)}
              placeholder={"npm run dev\ncode ."}
              rows={4}
              className="font-mono text-xs"
            />
          </Field>
        </div>
      </div>
    </div>
  );
}

// ── Step 4: 本地工具 ──────────────────────────────────────────────────────────

function Step4({
  value,
  onChange
}: {
  value: WorkspaceFormState;
  onChange: (next: WorkspaceFormState) => void;
}) {
  return (
    <div className="max-w-2xl">
      <StepHeading
        title="本地工具"
        desc="配置常用操作，在工作空间卡片上一键运行——打开程序、网址、运行命令等。"
      />
      <ToolBuilder
        tools={value.tools}
        onToolsChange={(tools) => onChange({ ...value, tools })}
      />
    </div>
  );
}

// ── Step 5: AI 上下文 ─────────────────────────────────────────────────────────

function Step5({
  value,
  onChange
}: {
  value: WorkspaceFormState;
  onChange: (next: WorkspaceFormState) => void;
}) {
  function set<K extends keyof WorkspaceFormState>(field: K, val: WorkspaceFormState[K]) {
    onChange({ ...value, [field]: val });
  }

  const charCount = value.aiContext.length;

  return (
    <div className="max-w-2xl">
      <StepHeading
        title="AI 上下文"
        desc="这段文字会作为 AI 对话的系统背景，帮助 AI 更好地理解你的项目。"
      />
      <div className="grid gap-2.5">
        <Textarea
          value={value.aiContext}
          onChange={(e) => set("aiContext", e.target.value)}
          placeholder={
            "描述此项目的技术栈、主要模块、开发约定…\n\n示例：\n- 技术栈：React 19 + TypeScript + Tailwind CSS\n- 后端：Node.js + Express + PostgreSQL\n- 规范：ESLint + Prettier，提交信息遵循 Conventional Commits\n- 注意：不使用 any 类型，所有异步函数须处理错误"
          }
          rows={11}
          className="resize-y"
        />
        <div className="flex items-center justify-between text-xs text-zinc-400">
          <span>仅在本设备本地保存，不会发送到任何第三方</span>
          <span>{charCount.toLocaleString()} 字符</span>
        </div>
      </div>
    </div>
  );
}

// ── WorkspaceFormPage ─────────────────────────────────────────────────────────

export function WorkspaceFormPage({
  mode,
  value,
  saving,
  onCancel,
  onChange,
  onSubmit
}: {
  mode: "create" | "edit";
  value: WorkspaceFormState;
  saving: boolean;
  onCancel: () => void;
  onChange: (next: WorkspaceFormState) => void;
  onSubmit: () => void;
}) {
  const [step,      setStep]      = useState<StepId>(1);
  const [nameError, setNameError] = useState(false);

  // Clear name error as soon as user types something
  useEffect(() => {
    if (nameError && value.name.trim()) setNameError(false);
  }, [value.name, nameError]);

  const isFirst = step === 1;
  const isLast  = step === 5;

  function goTo(target: StepId) {
    if (target < step) setStep(target); // only allow going back via stepper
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
    <section className="flex min-h-0 flex-1 flex-col overflow-hidden bg-zinc-50">

      {/* ── Header ── */}
      <div className="shrink-0 border-b border-zinc-200 bg-white px-8 py-5">
        <div className="mb-5 flex items-start justify-between">
          <div>
            <h2 className="text-base font-semibold text-zinc-950">
              {mode === "create"
                ? "新建工作空间"
                : `编辑 · ${value.name || "—"}`}
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              步骤 {step} / {STEPS.length} — {STEPS[step - 1].title}
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={onCancel} className="shrink-0">
            <X size={14} />
            取消
          </Button>
        </div>

        <WizardStepper current={step} onNavigate={goTo} />
      </div>

      {/* ── Step content ── */}
      <div className="min-h-0 flex-1 overflow-auto px-8 py-8">
        {step === 1 && <Step1 {...stepProps} nameError={nameError} />}
        {step === 2 && <Step2 {...stepProps} />}
        {step === 3 && <Step3 {...stepProps} />}
        {step === 4 && <Step4 {...stepProps} />}
        {step === 5 && <Step5 {...stepProps} />}
      </div>

      {/* ── Footer nav ── */}
      <div className="shrink-0 border-t border-zinc-200 bg-white px-8 py-4">
        <div className="flex items-center justify-between">

          {/* Left: back or cancel */}
          <Button variant="ghost" onClick={isFirst ? onCancel : prev}>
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
    </section>
  );
}
