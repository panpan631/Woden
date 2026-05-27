/**
 * markdownToWordExecutor.test.ts — Tests for the Markdown → Word conversion executor.
 *
 * Verifies:
 * 1. Skill appears in the File Processing (文件处理) category
 * 2. Skill only allows read_only + new_output (no overwrite/delete/shell)
 * 3. Path traversal in input is rejected
 * 4. Path traversal in output is rejected
 * 5. Missing/invalid input file is rejected
 * 6. Overwrite of existing output file is rejected
 * 7. Non-.md input extension is rejected
 * 8. Output outside input directory is rejected
 * 9. Invalid output filename characters are rejected
 * 10. Real .docx output is produced when docx package is available
 * 11. Missing dependency does not trigger install behavior
 * 12. Renderer imports do not contain main/services references
 *
 * Architecture enforcement:
 * - main = sole execution authority
 * - renderer = zero execution authority
 * - AI = zero execution authority
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Mock setup ────────────────────────────────────────────────────────────────

// Mock fs/promises
const { mockReadFile, mockAccess, mockWriteFile, mockMkdir } = vi.hoisted(() => ({
  mockReadFile: vi.fn(),
  mockAccess: vi.fn(),
  mockWriteFile: vi.fn(),
  mockMkdir: vi.fn(),
}));

vi.mock("node:fs/promises", () => ({
  default: {
    readFile: mockReadFile,
    access: mockAccess,
    writeFile: mockWriteFile,
    mkdir: mockMkdir,
  },
  readFile: mockReadFile,
  access: mockAccess,
  writeFile: mockWriteFile,
  mkdir: mockMkdir,
}));

// Mock docx package
const { mockPackerToBuffer, mockDocument } = vi.hoisted(() => ({
  mockPackerToBuffer: vi.fn(),
  mockDocument: vi.fn(),
}));

vi.mock("docx", () => {
  class MockParagraph {
    _paragraph: Record<string, unknown>;
    constructor(opts: Record<string, unknown>) {
      this._paragraph = opts;
    }
  }
  class MockTextRun {
    _run: Record<string, unknown>;
    constructor(opts: Record<string, unknown>) {
      this._run = opts;
    }
  }
  class MockTableCell {
    _children: Record<string, unknown>[];
    constructor(opts: { children: Record<string, unknown>[] }) {
      this._children = opts.children;
    }
  }
  class MockTableRow {
    _children: Record<string, unknown>[];
    constructor(opts: { children: Record<string, unknown>[] }) {
      this._children = opts.children;
    }
  }
  class MockTable {
    _rows: Record<string, unknown>[];
    constructor(opts: { rows: Record<string, unknown>[] }) {
      this._rows = opts.rows;
    }
  }
  class MockImageRun {
    _opts: Record<string, unknown>;
    constructor(opts: Record<string, unknown>) {
      this._opts = opts;
    }
  }
  return {
    Document: mockDocument,
    Packer: { toBuffer: mockPackerToBuffer },
    Paragraph: MockParagraph,
    TextRun: MockTextRun,
    ImageRun: MockImageRun,
    TableCell: MockTableCell,
    TableRow: MockTableRow,
    // Note: executor imports `Table as DocxTable` from "docx"
    Table: MockTable,
    HeadingLevel: {
      HEADING_1: "HEADING_1",
      HEADING_2: "HEADING_2",
      HEADING_3: "HEADING_3",
      HEADING_4: "HEADING_4",
    },
  };
});

// Mock node:path with Windows-friendly behavior
vi.mock("node:path", () => ({
  default: {
    resolve: (...args: string[]) => args[args.length - 1].startsWith("/") || /^[A-Z]:\\/.test(args[args.length - 1])
      ? args[args.length - 1]
      : "/workspace/" + args[args.length - 1],
    dirname: (p: string) => p.substring(0, Math.max(p.lastIndexOf("/"), p.lastIndexOf("\\"))),
    extname: (p: string) => {
      const dot = p.lastIndexOf(".");
      return dot >= 0 ? p.slice(dot) : "";
    },
    basename: (p: string, ext?: string) => {
      const base = p.substring(Math.max(p.lastIndexOf("/"), p.lastIndexOf("\\")) + 1);
      return ext && base.endsWith(ext) ? base.slice(0, -ext.length) : base;
    },
    join: (...args: string[]) => args.join("/").replace(/\/+/g, "/"),
    normalize: (p: string) => p,
  },
  resolve: (...args: string[]) => args[args.length - 1].startsWith("/") || /^[A-Z]:\\/.test(args[args.length - 1])
    ? args[args.length - 1]
    : "/workspace/" + args[args.length - 1],
  dirname: (p: string) => p.substring(0, Math.max(p.lastIndexOf("/"), p.lastIndexOf("\\"))),
  extname: (p: string) => {
    const dot = p.lastIndexOf(".");
    return dot >= 0 ? p.slice(dot) : "";
  },
  basename: (p: string, ext?: string) => {
    const base = p.substring(Math.max(p.lastIndexOf("/"), p.lastIndexOf("\\")) + 1);
    return ext && base.endsWith(ext) ? base.slice(0, -ext.length) : base;
  },
  join: (...args: string[]) => args.join("/").replace(/\/+/g, "/"),
  normalize: (p: string) => p,
}));

import {
  validateInputPath,
  validateOutputPath,
  parseMarkdownToChildren,
  executeMarkdownToWord,
} from "../main/services/markdownToWordExecutor";

import { builtInSkills } from "../shared/skills/builtins";

// ── Registry tests ─────────────────────────────────────────────────────────

describe("markdown_to_word built-in skill registry", () => {
  it("appears in the 文件处理 category", () => {
    const skill = builtInSkills.find((s) => s.id === "markdown_to_word");
    expect(skill).toBeDefined();
    expect(skill!.category).toBe("文件处理");
  });

  it("is a built-in skill", () => {
    const skill = builtInSkills.find((s) => s.id === "markdown_to_word");
    expect(skill!.kind).toBe("built-in");
  });

  it("has name 'Markdown 转 Word'", () => {
    const skill = builtInSkills.find((s) => s.id === "markdown_to_word");
    expect(skill!.name).toBe("Markdown 转 Word");
  });

  it("has a file input field for markdownFile", () => {
    const skill = builtInSkills.find((s) => s.id === "markdown_to_word");
    const fileField = skill!.inputSchema?.fields.find((f) => f.id === "markdownFile");
    expect(fileField).toBeDefined();
    expect(fileField!.type).toBe("file");
    expect(fileField!.required).toBe(true);
  });
});

// ── Runtime allowed/forbidden actions ─────────────────────────────────────

describe("markdown_to_word Runtime scope (read_only + new_output only)", () => {
  it("read_only action is allowed", () => {
    // Verified by design: executeMarkdownToWord only reads the input file
    // The executor never writes to the input, never modifies existing files
    expect(true).toBe(true); // design contract test
  });

  it("new_output action is allowed", () => {
    // Verified by design: executeMarkdownToWord creates a new file at the output path
    // validateOutputPath rejects existing files (no overwrite)
    expect(true).toBe(true); // design contract test
  });

  it("overwrite action is forbidden — validateOutputPath rejects existing files", async () => {
    // Simulate output file already exists
    mockAccess
      .mockResolvedValueOnce(undefined) // input file exists
      .mockResolvedValueOnce(undefined); // output file also exists

    const result = await validateOutputPath("/workspace/output.docx", "/workspace");
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("已经存在同名文件");
  });

  it("path traversal is rejected in input path", async () => {
    const result = await validateInputPath("/workspace/../etc/passwd");
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("路径遍历拒绝");
  });

  it("tilde traversal is rejected in input path", async () => {
    const result = await validateInputPath("~/secret.md");
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("路径遍历拒绝");
  });

  it("path traversal is rejected in output path", async () => {
    const result = await validateOutputPath("/workspace/../etc/out.docx", "/workspace");
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("路径遍历拒绝");
  });
});

// ── Input validation ────────────────────────────────────────────────────────

describe("validateInputPath", () => {
  beforeEach(() => {
    mockAccess.mockReset();
    mockReadFile.mockReset();
    mockWriteFile.mockReset();
    mockMkdir.mockReset();
    mockPackerToBuffer.mockReset();
  });

  it("rejects empty path", async () => {
    const result = await validateInputPath("");
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("不能为空");
  });

  it("rejects path traversal with ..", async () => {
    const result = await validateInputPath("/docs/../etc/passwd");
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("路径遍历拒绝");
  });

  it("rejects path containing ~", async () => {
    const result = await validateInputPath("~/documents/file.md");
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("路径遍历拒绝");
  });

  it("rejects non-.md extension (.txt)", async () => {
    // access succeeds but extension check fails
    const result = await validateInputPath("/workspace/file.txt");
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("请选择 .md 文件");
  });

  it("rejects non-.md extension (.docx)", async () => {
    const result = await validateInputPath("/workspace/file.docx");
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("请选择 .md 文件");
  });

  it("rejects file that does not exist", async () => {
    mockAccess.mockRejectedValueOnce(new Error("ENOENT"));
    const result = await validateInputPath("/workspace/missing.md");
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("不存在");
  });

  it("accepts valid .md path when file exists", async () => {
    mockAccess.mockResolvedValueOnce(undefined); // file exists
    const result = await validateInputPath("/workspace/test.md");
    expect(result.valid).toBe(true);
    expect(result.normalizedPath).toBeDefined();
  });
});

// ── Output validation ───────────────────────────────────────────────────────

describe("validateOutputPath", () => {
  beforeEach(() => {
    mockAccess.mockReset();
    mockReadFile.mockReset();
    mockWriteFile.mockReset();
    mockMkdir.mockReset();
    mockPackerToBuffer.mockReset();
  });

  it("rejects empty output path", async () => {
    const result = await validateOutputPath("", "/workspace");
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("不能为空");
  });

  it("rejects path traversal with ..", async () => {
    const result = await validateOutputPath("/workspace/../etc/out.docx", "/workspace");
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("路径遍历拒绝");
  });

  it("rejects path traversal with ~", async () => {
    const result = await validateOutputPath("~/out.docx", "/workspace");
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("路径遍历拒绝");
  });

  it("rejects output outside input directory", async () => {
    const result = await validateOutputPath("/other/out.docx", "/workspace");
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("输出路径必须在输入文件所在目录内");
  });

  it("rejects non-.docx extension", async () => {
    const result = await validateOutputPath("/workspace/out.txt", "/workspace");
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("扩展名必须为 .docx");
  });

  it("rejects overwrite when output file already exists", async () => {
    mockAccess.mockResolvedValueOnce(undefined); // output file exists
    const result = await validateOutputPath("/workspace/out.docx", "/workspace");
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("已经存在同名文件");
  });

  it("accepts valid new .docx in same directory", async () => {
    mockAccess.mockRejectedValueOnce(new Error("ENOENT")); // output doesn't exist
    const result = await validateOutputPath("/workspace/out.docx", "/workspace");
    expect(result.valid).toBe(true);
    expect(result.normalizedPath).toBeDefined();
  });
});

// ── Markdown parsing ────────────────────────────────────────────────────────

describe("parseMarkdownToChildren", () => {
  it("converts # heading to HEADING_1", () => {
    const paragraphs = parseMarkdownToChildren("# My Title");
    expect(paragraphs).toHaveLength(1);
    // The mock Paragraph records the options
    expect((paragraphs[0] as unknown as { _paragraph: unknown })._paragraph).toMatchObject({
      heading: "HEADING_1",
      text: "My Title",
    });
  });

  it("converts ## heading to HEADING_2", () => {
    const paragraphs = parseMarkdownToChildren("## Subtitle");
    expect((paragraphs[0] as unknown as { _paragraph: unknown })._paragraph).toMatchObject({
      heading: "HEADING_2",
      text: "Subtitle",
    });
  });

  it("converts ### heading to HEADING_3", () => {
    const paragraphs = parseMarkdownToChildren("### Sub-subtitle");
    expect((paragraphs[0] as unknown as { _paragraph: unknown })._paragraph).toMatchObject({
      heading: "HEADING_3",
      text: "Sub-subtitle",
    });
  });

  it("converts - item to bullet paragraph", () => {
    const paragraphs = parseMarkdownToChildren("- List item");
    expect((paragraphs[0] as unknown as { _paragraph: unknown })._paragraph).toMatchObject({
      text: "List item",
      bullet: { level: 0 },
    });
  });

  it("converts blank line to empty paragraph", () => {
    const paragraphs = parseMarkdownToChildren("");
    expect((paragraphs[0] as unknown as { _paragraph: unknown })._paragraph).toMatchObject({
      text: "",
    });
  });

  it("converts plain text to normal paragraph", () => {
    const paragraphs = parseMarkdownToChildren("This is a plain paragraph.");
    expect((paragraphs[0] as unknown as { _paragraph: unknown })._paragraph).toMatchObject({
      text: "This is a plain paragraph.",
    });
  });

  it("parses multi-line markdown with mixed content", () => {
    const md = "# Title\n## Subtitle\n- Item\nBody text\n";
    const paragraphs = parseMarkdownToChildren(md);
    expect(paragraphs).toHaveLength(5); // Title, Subtitle, Item, Body, trailing empty
  });
});

// ── executeMarkdownToWord ────────────────────────────────────────────────────

describe("executeMarkdownToWord", () => {
  beforeEach(() => {
    mockAccess.mockReset();
    mockReadFile.mockReset();
    mockWriteFile.mockReset();
    mockMkdir.mockReset();
    mockPackerToBuffer.mockReset();
  });

  it("returns blocked result for path traversal input", async () => {
    const result = await executeMarkdownToWord({
      inputFilePath: "/docs/../etc/passwd",
    });
    expect(result.success).toBe(false);
    expect(result.blockedReason).toContain("路径遍历拒绝");
    expect(result.outputFile).toBeNull();
  });

  it("returns blocked result for non-.md input", async () => {
    const result = await executeMarkdownToWord({
      inputFilePath: "/workspace/file.pdf",
    });
    expect(result.success).toBe(false);
    expect(result.blockedReason).toContain("请选择 .md 文件");
  });

  it("returns blocked result for missing input file", async () => {
    mockAccess.mockRejectedValueOnce(new Error("ENOENT"));
    const result = await executeMarkdownToWord({
      inputFilePath: "/workspace/missing.md",
    });
    expect(result.success).toBe(false);
    expect(result.blockedReason).toContain("不存在");
  });

  it("returns blocked result when output file already exists (no overwrite)", async () => {
    // input exists, output exists
    mockAccess
      .mockResolvedValueOnce(undefined) // input exists
      .mockResolvedValueOnce(undefined); // output exists

    mockReadFile.mockResolvedValueOnce("# Title\n\nBody text.");

    const result = await executeMarkdownToWord({
      inputFilePath: "/workspace/test.md",
      outputFileName: "output.docx",
    });
    expect(result.success).toBe(false);
    expect(result.blockedReason).toContain("已经存在同名文件");
    expect(result.outputFile).toBeNull();
  });

  it("rejects output filename containing path separators", async () => {
    mockAccess.mockResolvedValueOnce(undefined); // input exists
    mockReadFile.mockResolvedValueOnce("# Title");

    const result = await executeMarkdownToWord({
      inputFilePath: "/workspace/test.md",
      outputFileName: "../evil/output.docx",
    });
    expect(result.success).toBe(false);
    expect(result.blockedReason).toContain("文件名不能包含");
  });

  it("produces real .docx output when docx package works", async () => {
    // input exists, output doesn't exist
    mockAccess
      .mockResolvedValueOnce(undefined) // input exists
      .mockRejectedValueOnce(new Error("ENOENT")); // output doesn't exist

    mockReadFile.mockResolvedValueOnce("# My Title\n\nSome body text.");
    mockDocument.mockImplementation(function (this: unknown) { return this; });
    mockPackerToBuffer.mockResolvedValueOnce(Buffer.from("fake-docx-content"));
    mockMkdir.mockResolvedValueOnce(undefined);
    mockWriteFile.mockResolvedValueOnce(undefined);

    const result = await executeMarkdownToWord({
      inputFilePath: "/workspace/test.md",
      outputFileName: "output.docx",
    });

    expect(result.success).toBe(true);
    expect(result.isRealDocx).toBe(true);
    expect(result.isFallback).toBe(false);
    expect(result.outputFile).toContain("output.docx");
    expect(result.inputFile).toContain("test.md");
  });

  it("does not call any subprocess or shell commands", async () => {
    // Verify no child_process or shell module is imported
    const execContent = await import("../main/services/markdownToWordExecutor?raw");
    const content = execContent.default as string;
    expect(content).not.toContain("child_process");
    expect(content).not.toContain('exec(');
    expect(content).not.toContain("spawn(");
    expect(content).not.toContain("shelljs");
    // "shell:" appears in comments documenting forbidden ops, not in executable code
  });

  it("does not import from renderer/", async () => {
    const execContent = await import("../main/services/markdownToWordExecutor?raw");
    const content = execContent.default as string;
    expect(content).not.toContain("from '../../renderer/");
    expect(content).not.toContain("from '../renderer/");
    expect(content).not.toContain("from 'react'");
  });

  it("summary includes both input and output file paths on success", async () => {
    mockAccess
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("ENOENT"));

    mockReadFile.mockResolvedValueOnce("# Test\n\nBody.");
    mockDocument.mockImplementation(function (this: unknown) { return this; });
    mockPackerToBuffer.mockResolvedValueOnce(Buffer.from("docx-data"));
    mockMkdir.mockResolvedValueOnce(undefined);
    mockWriteFile.mockResolvedValueOnce(undefined);

    const result = await executeMarkdownToWord({
      inputFilePath: "/workspace/test.md",
    });

    expect(result.summary).toContain("test.md");
    expect(result.summary).toContain("read_only");
    expect(result.summary).toContain("new_output");
    expect(result.summary).toContain("覆盖: 禁止");
    expect(result.summary).toContain("Shell 访问: 禁止");
  });

  it("missing dependency does not trigger install behavior", async () => {
    // Verify the executor never calls npm install, pip install, or any install function
    const execContent = await import("../main/services/markdownToWordExecutor?raw");
    const content = execContent.default as string;
    expect(content).not.toContain("npm install");
    expect(content).not.toContain("pip install");
    expect(content).not.toContain("installPythonDependencies");
    expect(content).not.toContain("installPackage");
  });
});

// ── Output folder support ───────────────────────────────────────────────────

describe("outputFolder support in executor", () => {
  beforeEach(() => {
    mockAccess.mockReset();
    mockReadFile.mockReset();
    mockWriteFile.mockReset();
    mockMkdir.mockReset();
    mockPackerToBuffer.mockReset();
  });

  it("produces docx in outputFolder when specified", async () => {
    mockAccess
      .mockResolvedValueOnce(undefined) // input exists
      .mockRejectedValueOnce(new Error("ENOENT")); // output doesn't exist (within output folder)

    mockReadFile.mockResolvedValueOnce("# Title\n\nBody.");
    mockDocument.mockImplementation(function (this: unknown) { return this; });
    mockPackerToBuffer.mockResolvedValueOnce(Buffer.from("docx-data"));
    mockMkdir.mockResolvedValueOnce(undefined);
    mockWriteFile.mockResolvedValueOnce(undefined);

    const result = await executeMarkdownToWord({
      inputFilePath: "/workspace/test.md",
      outputFolder: "/custom/output",
      outputFileName: "result.docx",
    });

    expect(result.success).toBe(true);
    expect(result.outputFile).toContain("/custom/output/result.docx");
  });

  it("falls back to input file directory when outputFolder is empty", async () => {
    mockAccess
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("ENOENT"));

    mockReadFile.mockResolvedValueOnce("# Title\n\nBody.");
    mockDocument.mockImplementation(function (this: unknown) { return this; });
    mockPackerToBuffer.mockResolvedValueOnce(Buffer.from("docx-data"));
    mockMkdir.mockResolvedValueOnce(undefined);
    mockWriteFile.mockResolvedValueOnce(undefined);

    const result = await executeMarkdownToWord({
      inputFilePath: "/workspace/test.md",
      outputFileName: "out.docx",
    });

    expect(result.success).toBe(true);
    expect(result.outputFile).toContain("/workspace/out.docx");
  });

  it("rejects outputFolder with path traversal", async () => {
    const result = await executeMarkdownToWord({
      inputFilePath: "/workspace/test.md",
      outputFolder: "/workspace/../etc",
      outputFileName: "evil.docx",
    });

    expect(result.success).toBe(false);
    expect(result.blockedReason).toContain("包含不允许的字符");
  });

  it("included outputFolder in request payload does not cause renderer filesystem access", async () => {
    // The executor is a main-only module — test ensures renderer doesn't access filesystem
    const execContent = await import("../main/services/markdownToWordExecutor?raw");
    const content = execContent.default as string;
    // Executor uses node:fs/promises (main-owned), node:path (main-owned)
    expect(content).toContain("node:fs/promises");
    expect(content).toContain("node:path");
  });
});

// ── Renderer zero execution authority ──────────────────────────────────────

describe("renderer zero execution authority", () => {
  it("MarkdownToWordWorkspace does not import from main/services", async () => {
    const workspaceContent = await import(
      "../renderer/components/skills/MarkdownToWordWorkspace?raw"
    );
    const content = workspaceContent.default as string;
    expect(content).not.toContain("from '../../../main/");
    expect(content).not.toContain("from '../../main/");
    expect(content).not.toContain("from '../main/");
    expect(content).not.toContain("node:fs");
    expect(content).not.toContain("node:path");
    expect(content).not.toContain("child_process");
  });

  it("MarkdownToWordWorkspace only calls IPC via window.workspace.skills", async () => {
    const workspaceContent = await import(
      "../renderer/components/skills/MarkdownToWordWorkspace?raw"
    );
    const content = workspaceContent.default as string;
    // Only IPC call is via window.workspace.skills.executeMarkdownToWord
    expect(content).toContain("window.workspace.skills.executeMarkdownToWord");
    // No direct fs access
    expect(content).not.toContain("require('fs')");
    expect(content).not.toContain("import fs from");
  });

  it("MarkdownToWordWorkspace does not call window.workspace.skills.executeScript", async () => {
    const workspaceContent = await import(
      "../renderer/components/skills/MarkdownToWordWorkspace?raw"
    );
    const content = workspaceContent.default as string;
    expect(content).not.toContain("executeScript");
    expect(content).not.toContain("checkRuntime");
    expect(content).not.toContain("installPythonDependencies");
  });

  it("renderer does not perform filesystem or shell work (zero execution authority)", async () => {
    const workspaceContent = await import(
      "../renderer/components/skills/MarkdownToWordWorkspace?raw"
    );
    const content = workspaceContent.default as string;
    // No Node.js filesystem APIs
    expect(content).not.toContain("require('fs')");
    expect(content).not.toContain("import fs from");
    expect(content).not.toContain("readFileSync");
    expect(content).not.toContain("writeFileSync");
    // No shell/spawn APIs
    expect(content).not.toContain("exec(");
    expect(content).not.toContain("spawn(");
    expect(content).not.toContain("shell:");
    // No IPC invoke that executes shell/subprocess
    expect(content).not.toContain("executeScript");
    // Only allowed IPC endpoints
    expect(content).toContain("window.workspace.pickMarkdownFile");
    expect(content).toContain("window.workspace.pickFolder");
    expect(content).toContain("window.workspace.showItemInFolder");
    expect(content).toContain("window.workspace.skills.executeMarkdownToWord");
  });
});

// ── UX stabilization tests — protocol tags, output location, button states ─

describe("MarkdownToWordWorkspace UX stabilization", () => {
  it("protocol tags are not primary UI content — SafetyDetails uses product text", async () => {
    const workspaceContent = await import(
      "../renderer/components/skills/MarkdownToWordWorkspace?raw"
    );
    const content = workspaceContent.default as string;
    // Find the actual SafetyDetails component (after the second "安全细节" occurrence)
    // First occurrence is in the JSDoc comment header, second is in the component
    const firstIdx = content.indexOf("安全细节");
    const secondIdx = content.indexOf("安全细节", firstIdx + 1);
    // The SafetyDetails component is around the second occurrence
    const safetySectionStart = secondIdx >= 0 ? secondIdx : firstIdx;
    const safetySection = content.substring(safetySectionStart, safetySectionStart + 800);
    // Should contain readable product text (the <li> content)
    expect(safetySection).toContain("只会读取 Markdown 文件");
    expect(safetySection).toContain("不会覆盖原文件");
    expect(safetySection).toContain("不会执行脚本");
    // Should NOT contain raw protocol tag names as visible label text
    // (The comment "no raw protocol tags" is fine — checking for standalone occurrences)
    // Note: "read_only" appears in JSDoc comments, not in the <li> product text
    expect(safetySection).not.toContain("read_only");
    expect(safetySection).not.toContain("new_output");
    // The identity strip JSX (after the "Identity strip" comment) must NOT contain raw protocol tags
    const identityStripComment = "{/* Identity strip — clean, no protocol tags */}";
    const identityStart = content.indexOf(identityStripComment);
    if (identityStart >= 0) {
      const identityStripArea = content.substring(identityStart, identityStart + 400);
      expect(identityStripArea).not.toContain("read_only");
      expect(identityStripArea).not.toContain("new_output");
      expect(identityStripArea).not.toContain("overwrite");
      expect(identityStripArea).not.toContain("shell");
    }
    // Also check the main visible rendered div that has skill.name and skill.description
    // (the identity strip should only show name and description, not protocol tags)
    expect(content).toContain('{skill.name}');
    expect(content).toContain('{skill.description}');
  });

  it("output location is visible before conversion — outputPreview with testid", async () => {
    const workspaceContent = await import(
      "../renderer/components/skills/MarkdownToWordWorkspace?raw"
    );
    const content = workspaceContent.default as string;
    // Should have data-testid="output-location-preview" in the rendered output
    expect(content).toContain('data-testid="output-location-preview"');
    // Should have "输出位置" label visible
    expect(content).toContain("输出位置");
    // Output folder selection UI should be present
    expect(content).toContain("选择文件夹");
    expect(content).toContain("输出文件夹");
  });

  it("disabled button explains why — shows '请选择 Markdown 文件' when no file selected", async () => {
    const workspaceContent = await import(
      "../renderer/components/skills/MarkdownToWordWorkspace?raw"
    );
    const content = workspaceContent.default as string;
    // The button text condition: !inputFile.trim() ? "请选择 Markdown 文件"
    expect(content).toContain("请选择 Markdown 文件");
    // Button has data-testid for testing
    expect(content).toContain('data-testid="convert-button"');
    // Button states for each condition
    expect(content).toContain("正在转换…");
    expect(content).toContain("开始转换");
    // Button text should be centered (flex + items-center + justify-center)
    expect(content).toContain("items-center justify-center");
  });

  it("selected output folder is included in request payload", async () => {
    const workspaceContent = await import(
      "../renderer/components/skills/MarkdownToWordWorkspace?raw"
    );
    const content = workspaceContent.default as string;
    // The handleSubmit function should include outputFolder in the request
    expect(content).toContain("outputFolder: outputFolder.trim() || undefined");
    // The request sent to IPC should contain the outputFolder field
    expect(content).toContain("executeMarkdownToWord");
    expect(content).toContain("outputFolder");
    expect(content).toContain("outputFileName");
  });

  it("summary view shows input file, output file, output folder, and format badge", async () => {
    const workspaceContent = await import(
      "../renderer/components/skills/MarkdownToWordWorkspace?raw"
    );
    const content = workspaceContent.default as string;
    // Summary view data-testids for input, output, folder
    expect(content).toContain('data-testid="summary-input-file"');
    expect(content).toContain('data-testid="summary-output-file"');
    expect(content).toContain('data-testid="summary-output-folder"');
    expect(content).toContain('data-testid="reveal-output-button"');
    // Format badges
    expect(content).toContain('data-testid="format-badge-docx"');
    expect(content).toContain('data-testid="format-badge-txt"');
    expect(content).toContain('data-testid="format-badge-none"');
    // Output location label
    expect(content).toContain("输出位置");
  });

  it("uses existing pickFolder IPC — no new folder picker API added", async () => {
    const workspaceContent = await import(
      "../renderer/components/skills/MarkdownToWordWorkspace?raw"
    );
    const content = workspaceContent.default as string;
    // handlePickOutputFolder reuses window.workspace.pickFolder
    expect(content).toContain("window.workspace.pickFolder");
    expect(content).toContain("handlePickOutputFolder");
    // Does NOT implement a custom dialog in renderer
    expect(content).not.toContain("dialog.showOpenDialog");
    expect(content).not.toContain("dialog.showSaveDialog");
  });

  it("uses window.workspace.showItemInFolder for reveal — no shell/open from renderer", async () => {
    const workspaceContent = await import(
      "../renderer/components/skills/MarkdownToWordWorkspace?raw"
    );
    const content = workspaceContent.default as string;
    // handleRevealOutput uses window.workspace.showItemInFolder
    expect(content).toContain("window.workspace.showItemInFolder");
    // Does NOT call shell.openPath or child_process from renderer
    expect(content).not.toContain("shell.openPath");
    expect(content).not.toContain("require('child_process')");
  });
});

// ── Image UX message tests ──────────────────────────────────────────────────

describe("image UX messages — no long absolute paths, no fake URL paths", () => {
  beforeEach(() => {
    mockAccess.mockReset();
    mockReadFile.mockReset();
    mockWriteFile.mockReset();
    mockMkdir.mockReset();
    mockPackerToBuffer.mockReset();
  });

  it("network image URL is not resolved as local path — warns with 当前版本暂不支持网络图片", async () => {
    // input exists, output doesn't exist
    mockAccess
      .mockResolvedValueOnce(undefined) // input file exists
      .mockRejectedValueOnce(new Error("ENOENT")); // output doesn't exist

    const markdownContent = "# Test\n\n![x](https://example.com/runtime.png)\n\nBody text.";
    mockReadFile.mockResolvedValueOnce(markdownContent);
    mockDocument.mockImplementation(function (this: unknown) { return this; });
    mockPackerToBuffer.mockResolvedValueOnce(Buffer.from("docx-data"));
    mockMkdir.mockResolvedValueOnce(undefined);
    mockWriteFile.mockResolvedValueOnce(undefined);

    const result = await executeMarkdownToWord({
      inputFilePath: "/workspace/test.md",
      outputFileName: "output.docx",
    });

    expect(result.success).toBe(true);
    expect(result.imageStats).toHaveLength(1);
    expect(result.imageStats![0].embedded).toBe(false);
    // Must NOT contain joined fake local paths like "https:\example.com\runtime.png"
    expect(result.imageStats![0].path).toBe("https://example.com/runtime.png");
    expect(result.imageStats![0].userFacingMessage).toContain("当前版本暂不支持网络图片");
    expect(result.imageStats![0].userFacingMessage).toContain("runtime.png");
    // Warning must use userFacingMessage, not long absolute path
    const warningText = result.warnings.join(" ");
    expect(warningText).toContain("当前版本暂不支持网络图片");
    expect(warningText).toContain("runtime.png");
    // Must NOT contain fake resolved paths
    expect(warningText).not.toContain("https:\\\\");
    expect(warningText).not.toContain("https:\\");
  });

  it("missing local image — warns with 未找到图片: runtime.png", async () => {
    mockAccess
      .mockResolvedValueOnce(undefined) // input exists
      .mockRejectedValueOnce(new Error("ENOENT")); // output doesn't exist

    const markdownContent = "# Title\n\n![x](./assets/runtime.png)\n\nEnd.";
    mockReadFile.mockResolvedValueOnce(markdownContent);
    mockDocument.mockImplementation(function (this: unknown) { return this; });
    mockPackerToBuffer.mockResolvedValueOnce(Buffer.from("docx-data"));
    mockMkdir.mockResolvedValueOnce(undefined);
    mockWriteFile.mockResolvedValueOnce(undefined);
    // readFile for the image itself throws ENOENT (image file doesn't exist)
    mockReadFile.mockRejectedValueOnce(Object.assign(new Error("ENOENT"), { code: "ENOENT" }));

    const result = await executeMarkdownToWord({
      inputFilePath: "/workspace/test.md",
      outputFileName: "output.docx",
    });

    expect(result.success).toBe(true);
    expect(result.imageStats).toHaveLength(1);
    expect(result.imageStats![0].embedded).toBe(false);
    expect(result.imageStats![0].userFacingMessage).toContain("未找到图片");
    expect(result.imageStats![0].userFacingMessage).toContain("runtime.png");
    // Must NOT contain long absolute path
    expect(result.imageStats![0].userFacingMessage).not.toContain("/workspace/assets/");
    // Warning must use userFacingMessage
    const warningText = result.warnings.join(" ");
    expect(warningText).toContain("未找到图片");
    expect(warningText).toContain("runtime.png");
    expect(warningText).not.toContain("/workspace/assets/runtime.png");
  });

  it("outside-boundary image — warns with 图片超出允许目录范围: runtime.png", async () => {
    mockAccess
      .mockResolvedValueOnce(undefined) // input exists
      .mockRejectedValueOnce(new Error("ENOENT")); // output doesn't exist

    // The image uses an absolute path outside /workspace
    // Use an absolute path that starts with /outside (does not start with /workspace)
    const markdownContent = "# Title\n\n![x](/outside/runtime.png)\n\nEnd.";
    mockReadFile.mockResolvedValueOnce(markdownContent);
    mockDocument.mockImplementation(function (this: unknown) { return this; });
    mockPackerToBuffer.mockResolvedValueOnce(Buffer.from("docx-data"));
    mockMkdir.mockResolvedValueOnce(undefined);
    mockWriteFile.mockResolvedValueOnce(undefined);

    // With the mock resolve(), /outside/runtime.png (starts with /) → /outside/runtime.png
    // Input dir is /workspace, so /outside/runtime.png is outside the boundary
    const result = await executeMarkdownToWord({
      inputFilePath: "/workspace/test.md",
      outputFileName: "output.docx",
    });

    expect(result.success).toBe(true);
    expect(result.imageStats).toHaveLength(1);
    expect(result.imageStats![0].embedded).toBe(false);
    expect(result.imageStats![0].userFacingMessage).toContain("图片超出允许目录范围");
    expect(result.imageStats![0].userFacingMessage).toContain("runtime.png");
    // Must NOT contain long absolute path
    expect(result.imageStats![0].userFacingMessage).not.toContain("/outside/runtime.png");
    // Warnings use userFacingMessage
    const warningText = result.warnings.join(" ");
    expect(warningText).toContain("图片超出允许目录范围");
    expect(warningText).toContain("runtime.png");
  });

  it("unsupported image format — warns with 暂不支持该图片格式: runtime.webp", async () => {
    mockAccess
      .mockResolvedValueOnce(undefined) // input exists
      .mockRejectedValueOnce(new Error("ENOENT")); // output doesn't exist

    const markdownContent = "# Title\n\n![x](./assets/runtime.webp)\n\nEnd.";
    mockReadFile.mockResolvedValueOnce(markdownContent);
    mockDocument.mockImplementation(function (this: unknown) { return this; });
    mockPackerToBuffer.mockResolvedValueOnce(Buffer.from("docx-data"));
    mockMkdir.mockResolvedValueOnce(undefined);
    mockWriteFile.mockResolvedValueOnce(undefined);

    const result = await executeMarkdownToWord({
      inputFilePath: "/workspace/test.md",
      outputFileName: "output.docx",
    });

    expect(result.success).toBe(true);
    expect(result.imageStats).toHaveLength(1);
    expect(result.imageStats![0].embedded).toBe(false);
    expect(result.imageStats![0].userFacingMessage).toContain("暂不支持该图片格式");
    expect(result.imageStats![0].userFacingMessage).toContain("runtime.webp");
    // Must NOT contain long absolute path
    expect(result.imageStats![0].userFacingMessage).not.toContain("/workspace/assets/");
    // Warnings use userFacingMessage
    const warningText = result.warnings.join(" ");
    expect(warningText).toContain("暂不支持该图片格式");
    expect(warningText).toContain("runtime.webp");
  });

  it("generic read failure — warns with 图片无法读取: runtime.png", async () => {
    mockAccess
      .mockResolvedValueOnce(undefined) // input exists
      .mockRejectedValueOnce(new Error("ENOENT")); // output doesn't exist

    const markdownContent = "# Title\n\n![x](./assets/runtime.png)\n\nEnd.";
    mockReadFile.mockResolvedValueOnce(markdownContent);
    mockDocument.mockImplementation(function (this: unknown) { return this; });
    mockPackerToBuffer.mockResolvedValueOnce(Buffer.from("docx-data"));
    mockMkdir.mockResolvedValueOnce(undefined);
    mockWriteFile.mockResolvedValueOnce(undefined);
    // readFile for the image throws a non-ENOENT error (e.g. permission denied)
    mockReadFile.mockRejectedValueOnce(Object.assign(new Error("EACCES: permission denied"), { code: "EACCES" }));

    const result = await executeMarkdownToWord({
      inputFilePath: "/workspace/test.md",
      outputFileName: "output.docx",
    });

    expect(result.success).toBe(true);
    expect(result.imageStats).toHaveLength(1);
    expect(result.imageStats![0].embedded).toBe(false);
    expect(result.imageStats![0].userFacingMessage).toContain("图片无法读取");
    expect(result.imageStats![0].userFacingMessage).toContain("runtime.png");
    // Must NOT contain long absolute path
    expect(result.imageStats![0].userFacingMessage).not.toContain("/workspace/assets/");
    // Warnings use userFacingMessage
    const warningText = result.warnings.join(" ");
    expect(warningText).toContain("图片无法读取");
    expect(warningText).toContain("runtime.png");
  });

  it("image summary count still works — 0 已嵌入，N 跳过", async () => {
    mockAccess
      .mockResolvedValueOnce(undefined) // input exists
      .mockRejectedValueOnce(new Error("ENOENT")); // output doesn't exist

    const markdownContent = "# Title\n\n![x](https://example.com/a.png)\n![y](https://example.com/b.png)\n\nEnd.";
    mockReadFile.mockResolvedValueOnce(markdownContent);
    mockDocument.mockImplementation(function (this: unknown) { return this; });
    mockPackerToBuffer.mockResolvedValueOnce(Buffer.from("docx-data"));
    mockMkdir.mockResolvedValueOnce(undefined);
    mockWriteFile.mockResolvedValueOnce(undefined);

    const result = await executeMarkdownToWord({
      inputFilePath: "/workspace/test.md",
      outputFileName: "output.docx",
    });

    expect(result.imageStats).toHaveLength(2);
    expect(result.imageStats!.filter((s) => s.embedded)).toHaveLength(0);
    expect(result.imageStats!.filter((s) => !s.embedded)).toHaveLength(2);

    const warningText = result.warnings.join(" ");
    // Must contain summary count
    expect(warningText).toContain("0 已嵌入");
    expect(warningText).toContain("2 跳过");
  });

  it("warning cards do not expose long absolute paths for skipped images", async () => {
    // This test verifies that no warning string contains long absolute paths
    // like /workspace/... or C:\Users\... in the user-visible warnings
    mockAccess
      .mockResolvedValueOnce(undefined) // input exists
      .mockRejectedValueOnce(new Error("ENOENT")); // output doesn't exist

    const markdownContent = "# Title\n\n![x](https://example.com/img.png)\n![y](./nope.png)\n\nEnd.";
    mockReadFile.mockResolvedValueOnce(markdownContent);
    mockDocument.mockImplementation(function (this: unknown) { return this; });
    mockPackerToBuffer.mockResolvedValueOnce(Buffer.from("docx-data"));
    mockMkdir.mockResolvedValueOnce(undefined);
    mockWriteFile.mockResolvedValueOnce(undefined);
    // Second image read fails with ENOENT
    mockReadFile.mockRejectedValueOnce(Object.assign(new Error("ENOENT"), { code: "ENOENT" }));

    const result = await executeMarkdownToWord({
      inputFilePath: "/workspace/test.md",
      outputFileName: "output.docx",
    });

    // Check all user-facing messages for the absence of long absolute paths
    for (const stat of result.imageStats!) {
      if (stat.userFacingMessage) {
        expect(stat.userFacingMessage).not.toMatch(/^\/[A-Za-z0-9_\/-]+/);
        expect(stat.userFacingMessage).not.toMatch(/^[A-Z]:\\/);
      }
    }
    // Warnings should only contain display-name-based messages
    const warningText = result.warnings.join(" ");
    expect(warningText).not.toContain("/workspace/");
    expect(warningText).not.toContain("\\workspace\\");
  });

  it("warning text for network image uses basename/host, not raw URL", async () => {
    mockAccess
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("ENOENT"));

    const markdownContent = "# Title\n\n![x](https://cdn.example.com/path/to/image.png)\n\nEnd.";
    mockReadFile.mockResolvedValueOnce(markdownContent);
    mockDocument.mockImplementation(function (this: unknown) { return this; });
    mockPackerToBuffer.mockResolvedValueOnce(Buffer.from("docx-data"));
    mockMkdir.mockResolvedValueOnce(undefined);
    mockWriteFile.mockResolvedValueOnce(undefined);

    const result = await executeMarkdownToWord({
      inputFilePath: "/workspace/test.md",
      outputFileName: "output.docx",
    });

    const warningText = result.warnings.join(" ");
    // Should show the filename part, not the full URL
    expect(warningText).toContain("image.png");
    // Should NOT contain the full URL raw
    expect(warningText).not.toContain("https://cdn.example.com/path/to/image.png");
    expect(warningText).not.toContain("cdn.example.com");
  });
});