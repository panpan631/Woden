import { writeFileSync } from "node:fs";
import { BrowserWindow } from "electron";
import {
  AlignmentType,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun
} from "docx";
import type { ChatMessage } from "../shared/types";

function roleLabel(role: ChatMessage["role"]): string {
  if (role === "assistant") return "AI 助手";
  if (role === "system") return "系统";
  return "用户";
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildChatMarkdown(workspaceName: string, messages: ChatMessage[]): string {
  const lines = [
    `# ${workspaceName} 聊天记录`,
    "",
    `导出时间：${new Date().toLocaleString("zh-CN")}`,
    ""
  ];

  messages.forEach((message, index) => {
    lines.push(`## ${index + 1}. ${roleLabel(message.role)}`);
    lines.push("");
    lines.push(message.content.trim() || "（空消息）");
    lines.push("");
  });

  return lines.join("\n");
}

export async function exportChatToWord(
  workspaceName: string,
  messages: ChatMessage[],
  outputPath: string
): Promise<void> {
  const children: Paragraph[] = [
    new Paragraph({
      text: `${workspaceName} 聊天记录`,
      heading: HeadingLevel.TITLE,
      alignment: AlignmentType.CENTER
    }),
    new Paragraph({
      children: [new TextRun({ text: `导出时间：${new Date().toLocaleString("zh-CN")}`, color: "71717A" })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 360 }
    })
  ];

  messages.forEach((message, index) => {
    children.push(
      new Paragraph({
        text: `${index + 1}. ${roleLabel(message.role)}`,
        heading: HeadingLevel.HEADING_2
      }),
      ...message.content.split(/\r?\n/).map((line) =>
        new Paragraph({
          children: [new TextRun({ text: line || " " })],
          spacing: { after: 120 }
        })
      )
    );
  });

  const doc = new Document({ sections: [{ properties: {}, children }] });
  writeFileSync(outputPath, await Packer.toBuffer(doc));
}

export async function exportChatToPdf(
  workspaceName: string,
  messages: ChatMessage[],
  outputPath: string
): Promise<void> {
  const html = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(workspaceName)} 聊天记录</title>
  <style>
    body { margin: 0; padding: 32px; font-family: "Microsoft YaHei", "Segoe UI", sans-serif; color: #18181b; background: #fafafa; }
    h1 { margin: 0 0 6px; font-size: 24px; }
    .meta { color: #71717a; font-size: 12px; margin-bottom: 24px; }
    .message { background: #fff; border: 1px solid #e4e4e7; border-radius: 14px; padding: 16px 18px; margin-bottom: 14px; page-break-inside: avoid; }
    .role { font-size: 13px; font-weight: 700; color: #2563eb; margin-bottom: 8px; }
    .content { white-space: pre-wrap; line-height: 1.7; font-size: 13px; }
  </style>
</head>
<body>
  <h1>${escapeHtml(workspaceName)} 聊天记录</h1>
  <div class="meta">导出时间：${new Date().toLocaleString("zh-CN")}</div>
  ${messages.map((message, index) => `
    <section class="message">
      <div class="role">${index + 1}. ${roleLabel(message.role)}</div>
      <div class="content">${escapeHtml(message.content || "（空消息）")}</div>
    </section>
  `).join("")}
</body>
</html>`;

  await new Promise<void>((resolve, reject) => {
    const win = new BrowserWindow({
      show: false,
      webPreferences: { nodeIntegration: false, contextIsolation: true }
    });
    win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
    win.webContents.once("did-finish-load", () => {
      win.webContents
        .printToPDF({
          printBackground: true,
          pageSize: "A4",
          margins: { marginType: "custom", top: 0.5, bottom: 0.5, left: 0.5, right: 0.5 }
        })
        .then((buffer) => {
          writeFileSync(outputPath, buffer);
          win.destroy();
          resolve();
        })
        .catch((error: unknown) => {
          win.destroy();
          reject(error);
        });
    });
  });
}
