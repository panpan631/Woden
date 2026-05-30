import { type ReactNode } from "react";
import { FolderOpen } from "lucide-react";
import type { WorkspaceFormState } from "./workspaceForm";
import { Button } from "./components/ui/button";
import { Checkbox } from "./components/ui/checkbox";
import { Field } from "./components/ui/field";
import { Input } from "./components/ui/input";
import { Textarea } from "./components/ui/textarea";
import { ToolBuilder } from "./components/ToolBuilder";
import { cn } from "./lib/utils";

// ── Shared: StepHeading ───────────────────────────────────────────────────────

function StepHeading({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="mb-4">
      <h3 className="text-base font-semibold text-zinc-950">{title}</h3>
      <p className="mt-1 text-sm text-[#6b7280] no-underline">{desc}</p>
    </div>
  );
}

// ── Step 1: 基本信息 ──────────────────────────────────────────────────────────

export function Step1({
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

export function Step2({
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
        <div className="rounded-xl border border-[#e5e7eb] bg-[#f9fafb] px-4 py-3 text-xs leading-relaxed text-[#6b7280] no-underline">
          <p className="font-semibold mb-1">项目路径的作用</p>
          <ul className="grid gap-0.5 list-disc pl-4">
            <li>点击「启动」时可自动在资源管理器中打开此文件夹</li>
            <li>工具（脚本/命令）默认在此目录下执行</li>
            <li>AI 助手会将此路径注入对话上下文，方便回答路径相关问题</li>
          </ul>
        </div>

        <Field label="文件夹路径" hint="可选，可手动输入或点击「浏览」选择。留空不会影响保存。">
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

// ── Step 4: AI 上下文 ─────────────────────────────────────────────────────────

export function Step4({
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