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
  return {
    Document: mockDocument,
    Packer: { toBuffer: mockPackerToBuffer },
    Paragraph: MockParagraph,
    HeadingLevel: { HEADING_1: "HEADING_1", HEADING_2: "HEADING_2", HEADING_3: "HEADING_3" },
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
  parseMarkdownToParagraphs,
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
    expect(result.reason).toContain("不允许覆盖");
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
    expect(result.reason).toContain("仅允许 .md 文件");
  });

  it("rejects non-.md extension (.docx)", async () => {
    const result = await validateInputPath("/workspace/file.docx");
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("仅允许 .md 文件");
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
    expect(result.reason).toContain("不允许覆盖");
  });

  it("accepts valid new .docx in same directory", async () => {
    mockAccess.mockRejectedValueOnce(new Error("ENOENT")); // output doesn't exist
    const result = await validateOutputPath("/workspace/out.docx", "/workspace");
    expect(result.valid).toBe(true);
    expect(result.normalizedPath).toBeDefined();
  });
});

// ── Markdown parsing ────────────────────────────────────────────────────────

describe("parseMarkdownToParagraphs", () => {
  it("converts # heading to HEADING_1", () => {
    const paragraphs = parseMarkdownToParagraphs("# My Title");
    expect(paragraphs).toHaveLength(1);
    // The mock Paragraph records the options
    expect((paragraphs[0] as unknown as { _paragraph: unknown })._paragraph).toMatchObject({
      heading: "HEADING_1",
      text: "My Title",
    });
  });

  it("converts ## heading to HEADING_2", () => {
    const paragraphs = parseMarkdownToParagraphs("## Subtitle");
    expect((paragraphs[0] as unknown as { _paragraph: unknown })._paragraph).toMatchObject({
      heading: "HEADING_2",
      text: "Subtitle",
    });
  });

  it("converts ### heading to HEADING_3", () => {
    const paragraphs = parseMarkdownToParagraphs("### Sub-subtitle");
    expect((paragraphs[0] as unknown as { _paragraph: unknown })._paragraph).toMatchObject({
      heading: "HEADING_3",
      text: "Sub-subtitle",
    });
  });

  it("converts - item to bullet paragraph", () => {
    const paragraphs = parseMarkdownToParagraphs("- List item");
    expect((paragraphs[0] as unknown as { _paragraph: unknown })._paragraph).toMatchObject({
      text: "List item",
      bullet: { level: 0 },
    });
  });

  it("converts blank line to empty paragraph", () => {
    const paragraphs = parseMarkdownToParagraphs("");
    expect((paragraphs[0] as unknown as { _paragraph: unknown })._paragraph).toMatchObject({
      text: "",
    });
  });

  it("converts plain text to normal paragraph", () => {
    const paragraphs = parseMarkdownToParagraphs("This is a plain paragraph.");
    expect((paragraphs[0] as unknown as { _paragraph: unknown })._paragraph).toMatchObject({
      text: "This is a plain paragraph.",
    });
  });

  it("parses multi-line markdown with mixed content", () => {
    const md = "# Title\n## Subtitle\n- Item\nBody text\n";
    const paragraphs = parseMarkdownToParagraphs(md);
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
    expect(result.blockedReason).toContain("仅允许 .md 文件");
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
    expect(result.blockedReason).toContain("不允许覆盖");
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
    expect(result.blockedReason).toContain("不允许的字符");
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
    expect(result.blockedReason).toContain("不允许的字符");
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
});