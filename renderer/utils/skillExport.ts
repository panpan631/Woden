/**
 * SkillExport — exports skill project data in multiple formats.
 * ≤ 300 lines as per project conventions.
 */

import type { SkillProjectRecord } from "../../database/skillProjectRepository";

interface ExportInput {
  skillName: string;
  modeLabel: string;
  steps: { label: string; fields: { label: string; value: string }[] }[];
  aiAnalysis: string | null;
}

function formatTime(): string {
  return new Date().toLocaleString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function buildExportData(input: ExportInput): {
  lines: string;
  mdLines: string;
  jsonObj: object;
} {
  const exportTime = formatTime();
  const title = `# ${input.skillName} - ${input.modeLabel}\n\n导出时间：${exportTime}\n\n`;
  const separator = "─".repeat(48);

  const mdLines: string[] = [title];
  const lines: string[] = [`${input.skillName} - ${input.modeLabel}`, `导出时间：${exportTime}`, ""];
  const stepsData: Record<string, Record<string, string>> = {};

  for (const step of input.steps) {
    mdLines.push(`## ${step.label}\n`);
    lines.push(separator);
    lines.push(`【${step.label}】`);
    lines.push(separator);
    const stepData: Record<string, string> = {};

    for (const field of step.fields) {
      const val = field.value.trim() || "（未填写）";
      mdLines.push(`**${field.label}**：${val}\n`);
      lines.push(`${field.label}：${val}`);
      stepData[field.label] = field.value;
    }

    lines.push("");
    mdLines.push("");
    stepsData[step.label] = stepData;
  }

  // AI analysis
  if (input.aiAnalysis) {
    mdLines.push(`## AI 分析报告\n\n${input.aiAnalysis}\n`);
    lines.push(separator);
    lines.push("【AI 分析报告】");
    lines.push(separator);
    lines.push(input.aiAnalysis);
    lines.push("");
  }

  const jsonObj = {
    title: input.skillName,
    mode: input.modeLabel,
    exportTime,
    steps: stepsData,
    aiAnalysis: input.aiAnalysis || null,
  };

  return { lines: lines.join("\n"), mdLines: mdLines.join("\n"), jsonObj };
}

// ── TXT export ──────────────────────────────────────────────────────────────

export function exportTxt(input: ExportInput): string {
  return buildExportData(input).lines;
}

// ── Markdown export ─────────────────────────────────────────────────────────

export function exportMarkdown(input: ExportInput): string {
  return buildExportData(input).mdLines;
}

// ── JSON export ─────────────────────────────────────────────────────────────

export function exportJson(input: ExportInput): string {
  return JSON.stringify(buildExportData(input).jsonObj, null, 2);
}

// ── PDF export (via print) ──────────────────────────────────────────────────

export async function exportPdf(input: ExportInput, fileName: string): Promise<void> {
  const md = exportMarkdown(input);
  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head><meta charset="utf-8"><title>${fileName}</title>
<style>
body{font-family:Inter,'Segoe UI',sans-serif;max-width:800px;margin:40px auto;padding:0 20px;color:#111;line-height:1.6}
h1{font-size:20px;border-bottom:2px solid #333;padding-bottom:8px}
h2{font-size:16px;margin-top:24px}
pre{white-space:pre-wrap;background:#f5f5f5;padding:12px;border-radius:6px;font-size:13px}
</style></head><body>${mdToHtml(md)}</body></html>`;
  const blob = new Blob([html], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const win = window.open(url, "_blank");
  if (win) {
    win.onload = () => {
      win.print();
      URL.revokeObjectURL(url);
    };
  }
}

function mdToHtml(md: string): string {
  return md
    .split("\n")
    .map((line) => {
      if (line.startsWith("# ")) return `<h1>${line.slice(2)}</h1>`;
      if (line.startsWith("## ")) return `<h2>${line.slice(3)}</h2>`;
      if (line.startsWith("**")) return `<p><strong>${line.replace(/\*\*/g, "")}</strong></p>`;
      if (line.trim() === "") return "<br>";
      if (line.startsWith("─")) return "<hr>";
      return `<p>${line}</p>`;
    })
    .join("\n");
}

// ── Word (.docx) export ────────────────────────────────────────────────────

export async function exportWord(input: ExportInput, fileName: string): Promise<void> {
  const md = exportMarkdown(input);
  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head><meta charset="utf-8"><title>${fileName}</title></head>
<body>${mdToHtml(md)}</body></html>`;
  const blob = new Blob([html], { type: "application/msword" });
  downloadBlob(blob, `${fileName}.doc`);
}

// ── Helpers ─────────────────────────────────────────────────────────────────

function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

// ── Convenience wrappers for SkillFormRenderer ────────────────────────────

export function exportSkillAsTxt(
  skillName: string,
  modeLabel: string,
  steps: { label: string; fields: { id: string; label: string; placeholder?: string; type?: string; required?: boolean }[] }[],
  formData: Record<string, string>,
  aiAnalysis: string,
): void {
  const input: ExportInput = {
    skillName,
    modeLabel,
    steps: steps.map((s) => ({
      label: s.label,
      fields: s.fields.map((f) => ({
        label: f.label,
        value: formData[f.id] || "",
      })),
    })),
    aiAnalysis: aiAnalysis || null,
  };
  const content = exportTxt(input);
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  downloadBlob(blob, `${skillName}-${modeLabel}.txt`);
}

export function exportSkillAsMarkdown(
  skillName: string,
  modeLabel: string,
  steps: { label: string; fields: { id: string; label: string; placeholder?: string; type?: string; required?: boolean }[] }[],
  formData: Record<string, string>,
  aiAnalysis: string,
): void {
  const input: ExportInput = {
    skillName,
    modeLabel,
    steps: steps.map((s) => ({
      label: s.label,
      fields: s.fields.map((f) => ({
        label: f.label,
        value: formData[f.id] || "",
      })),
    })),
    aiAnalysis: aiAnalysis || null,
  };
  const content = exportMarkdown(input);
  const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
  downloadBlob(blob, `${skillName}-${modeLabel}.md`);
}

export function exportSkillAsJson(
  skillName: string,
  modeLabel: string,
  steps: { label: string; fields: { id: string; label: string; placeholder?: string; type?: string; required?: boolean }[] }[],
  formData: Record<string, string>,
  aiAnalysis: string,
): void {
  const input: ExportInput = {
    skillName,
    modeLabel,
    steps: steps.map((s) => ({
      label: s.label,
      fields: s.fields.map((f) => ({
        label: f.label,
        value: formData[f.id] || "",
      })),
    })),
    aiAnalysis: aiAnalysis || null,
  };
  const content = exportJson(input);
  const blob = new Blob([content], { type: "application/json;charset=utf-8" });
  downloadBlob(blob, `${skillName}-${modeLabel}.json`);
}

export function exportSkillAsPdf(
  skillName: string,
  modeLabel: string,
  steps: { label: string; fields: { id: string; label: string; placeholder?: string; type?: string; required?: boolean }[] }[],
  formData: Record<string, string>,
  aiAnalysis: string,
): void {
  const input: ExportInput = {
    skillName,
    modeLabel,
    steps: steps.map((s) => ({
      label: s.label,
      fields: s.fields.map((f) => ({
        label: f.label,
        value: formData[f.id] || "",
      })),
    })),
    aiAnalysis: aiAnalysis || null,
  };
  exportPdf(input, `${skillName}-${modeLabel}`);
}

export function exportSkillAsWord(
  skillName: string,
  modeLabel: string,
  steps: { label: string; fields: { id: string; label: string; placeholder?: string; type?: string; required?: boolean }[] }[],
  formData: Record<string, string>,
  aiAnalysis: string,
): void {
  const input: ExportInput = {
    skillName,
    modeLabel,
    steps: steps.map((s) => ({
      label: s.label,
      fields: s.fields.map((f) => ({
        label: f.label,
        value: formData[f.id] || "",
      })),
    })),
    aiAnalysis: aiAnalysis || null,
  };
  exportWord(input, `${skillName}-${modeLabel}`);
}

// ── All-in-one trigger ─────────────────────────────────────────────────────

export interface ExportFormat {
  format: "pdf" | "word" | "txt" | "markdown" | "json";
  fileName: string;
}

export async function exportSkillProject(
  input: ExportInput,
  format: ExportFormat,
): Promise<void> {
  const { format: fmt, fileName } = format;

  switch (fmt) {
    case "txt": {
      const content = exportTxt(input);
      const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
      downloadBlob(blob, `${fileName}.txt`);
      break;
    }
    case "markdown": {
      const content = exportMarkdown(input);
      const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
      downloadBlob(blob, `${fileName}.md`);
      break;
    }
    case "json": {
      const content = exportJson(input);
      const blob = new Blob([content], { type: "application/json;charset=utf-8" });
      downloadBlob(blob, `${fileName}.json`);
      break;
    }
    case "pdf":
      await exportPdf(input, fileName);
      break;
    case "word":
      await exportWord(input, fileName);
      break;
  }
}
