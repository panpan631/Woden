import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SkillPatternRenderer } from "../renderer/components/skills/SkillPatternRenderer";
import type { HubSkillDefinition } from "../shared/skills/types";
import type { SkillRuntimePattern } from "../shared/skillRuntimePattern";

const mockPickFiles = vi.fn();
const mockPickFolder = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  mockPickFiles.mockResolvedValue(["C:/input/test.md"]);
  mockPickFolder.mockResolvedValue("C:/output");

  Object.defineProperty(window, "workspace", {
    value: {
      pickFiles: mockPickFiles,
      pickFolder: mockPickFolder,
      skills: {
        getHubDefinition: vi.fn(),
      },
    },
    writable: true,
    configurable: true,
  });
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

function createSkill(overrides: Partial<HubSkillDefinition> = {}): HubSkillDefinition {
  return {
    id: "test-skill",
    name: "测试技能",
    description: "这是一个测试技能",
    category: "文档处理",
    version: "1.0.0",
    kind: "built-in",
    icon: "file-text",
    ...overrides,
  };
}

const FILE_PIPELINE_PATTERN: SkillRuntimePattern = "file_pipeline";

function renderFilePipelineSkill(skillOverrides: Partial<HubSkillDefinition> = {}) {
  const skill = createSkill(skillOverrides);
  return render(<SkillPatternRenderer skill={skill} pattern={FILE_PIPELINE_PATTERN} />);
}

function getLatestFormCard(): HTMLElement {
  const headers = screen.getAllByTestId("runtime-request-form-header");
  const header = headers[headers.length - 1];
  const card = header.parentElement;
  expect(card).toBeTruthy();
  return card as HTMLElement;
}

function getEditFormButtons(): HTMLButtonElement[] {
  return within(getLatestFormCard()).getAllByRole("button") as HTMLButtonElement[];
}

async function pickFile() {
  const [fileButton] = getEditFormButtons();
  expect(fileButton).toBeTruthy();
  await act(async () => {
    fireEvent.click(fileButton);
  });
}

async function pickFolder() {
  const [, folderButton] = getEditFormButtons();
  expect(folderButton).toBeTruthy();
  await act(async () => {
    fireEvent.click(folderButton);
  });
}

async function clickGenerate() {
  const buttons = getEditFormButtons();
  const generateButton = buttons[buttons.length - 1];
  expect(generateButton).toBeTruthy();
  await act(async () => {
    fireEvent.click(generateButton);
  });
}

async function advanceGateTimer() {
  await act(async () => {
    vi.advanceTimersByTime(600);
  });
}

function expectGateReviewVisible() {
  expect(screen.queryAllByTestId("gate-review-top-back").length).toBeGreaterThan(0);
  expect(screen.queryAllByTestId("gate-review-confirm-run").length).toBeGreaterThan(0);
}

function expectGateReviewHidden() {
  expect(screen.queryAllByTestId("gate-review-top-back").length).toBe(0);
  expect(screen.queryAllByTestId("gate-review-confirm-run").length).toBe(0);
}

describe("FilePipelineSkeleton Gate Review integration", () => {
  it("renders with disabled generate button when no file selected", () => {
    renderFilePipelineSkill();

    const buttons = getEditFormButtons();
    const generateButton = buttons[buttons.length - 1];

    expect(generateButton).toBeDisabled();
    expect(screen.getAllByTestId("runtime-request-form-header").length).toBeGreaterThan(0);
  });

  it("stays in edit mode when output directory is missing", async () => {
    renderFilePipelineSkill();

    await pickFile();
    await clickGenerate();

    expect(screen.getAllByTestId("runtime-request-form-header").length).toBeGreaterThan(0);
    expectGateReviewHidden();
  });

  it("shows Gate Review panel when generating with valid inputs", async () => {
    renderFilePipelineSkill();

    await pickFile();
    await pickFolder();
    await clickGenerate();
    await advanceGateTimer();

    expectGateReviewVisible();
    expect(screen.getAllByText("Skill 信息").length).toBeGreaterThan(0);
    expect(screen.getAllByText("输入摘要").length).toBeGreaterThan(0);
    expect(screen.getAllByText("将要做什么").length).toBeGreaterThan(0);
    expect(screen.getAllByText("安全边界").length).toBeGreaterThan(0);
    expect(screen.getAllByText("需要的工具").length).toBeGreaterThan(0);
    expect(screen.getAllByText("权限预览").length).toBeGreaterThan(0);
  });

  it("returns to input form when clicking footer back button", async () => {
    renderFilePipelineSkill();

    await pickFile();
    await pickFolder();
    await clickGenerate();
    await advanceGateTimer();

    const backButtons = screen.getAllByTestId("gate-review-back-edit");
    await act(async () => {
      fireEvent.click(backButtons[backButtons.length - 1]);
    });

    expectGateReviewHidden();
    expect(screen.getAllByTestId("runtime-request-form-header").length).toBeGreaterThan(0);
  });

  it("moves to placeholder summary after confirm", async () => {
    renderFilePipelineSkill();

    await pickFile();
    await pickFolder();
    await clickGenerate();
    await advanceGateTimer();

    const confirmButtons = screen.getAllByTestId("gate-review-confirm-run");
    await act(async () => {
      fireEvent.click(confirmButtons[confirmButtons.length - 1]);
    });

    expectGateReviewHidden();
    expect(screen.getAllByText((text) => text.includes("C:/input/test.md")).length).toBeGreaterThan(0);
    expect(screen.getAllByText((text) => text.includes("C:/output")).length).toBeGreaterThan(0);
  });

  it("returns to edit form via top header back button", async () => {
    renderFilePipelineSkill();

    await pickFile();
    await pickFolder();
    await clickGenerate();
    await advanceGateTimer();

    const topBackButtons = screen.getAllByTestId("gate-review-top-back");
    await act(async () => {
      fireEvent.click(topBackButtons[0]);
    });

    expectGateReviewHidden();
    expect(screen.getAllByTestId("runtime-request-form-header").length).toBeGreaterThan(0);
  });

  it("renders tools with unknown status when skill has requiredTools", async () => {
    renderFilePipelineSkill({
      requiredTools: ["python", "custom-tool"],
    });

    await pickFile();
    await pickFolder();
    await clickGenerate();
    await advanceGateTimer();

    expectGateReviewVisible();
    expect(screen.getAllByText("需要的工具").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Python").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Custom-tool").length).toBeGreaterThan(0);
    expect(screen.queryAllByText("缺少工具，暂不能继续").length).toBe(0);
  });
});
