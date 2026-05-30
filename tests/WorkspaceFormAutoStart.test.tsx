import { beforeAll, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { emptyFormState, type WorkspaceFormState } from "../renderer/workspaceForm";
import { WorkspaceFormDialog } from "../renderer/components/app/WorkspaceFormDialog";

// ── Test via WorkspaceFormDialog (single-page form) ───────────────────────────

// Note: Props renamed: value→initialValue, onChange removed, onSubmit kept.

function createMockFormState(overrides: Partial<WorkspaceFormState> = {}): WorkspaceFormState {
  return {
    ...emptyFormState(),
    name: "Test Workspace",
    ...overrides,
  };
}

// Helper: find the save/submit button in the dialog's footer
function getSubmitButton() {
  const buttons = screen.getAllByRole("button", { name: /创建工作空间|保存工作空间/ });
  return buttons[buttons.length - 1];
}

// Helper: find all buttons with a given accessible name
function getButtonsByName(name: string | RegExp) {
  return screen.getAllByRole("button", { name });
}

// We need to mock window.workspace.pickFolder since the dialog references it
beforeAll(() => {
  // @ts-ignore
  window.workspace = window.workspace || {};
  // @ts-ignore
  window.workspace.pickFolder = window.workspace.pickFolder || vi.fn().mockResolvedValue(null);
});

describe("WorkspaceFormDialog single-page form", () => {
  it("renders create form on one page", () => {
    const state = createMockFormState();
    render(
      <WorkspaceFormDialog
        open={true}
        mode="create"
        initialValue={state}
        saving={false}
        onOpenChange={() => {}}
        onSubmit={() => {}}
      />
    );

    // Title should be "新建工作空间"
    expect(screen.getByText("新建工作空间")).toBeTruthy();

    // Key sections should be present
    expect(screen.getByText("工具")).toBeTruthy();
    expect(screen.getByText(/工作空间名称/)).toBeTruthy();
    expect(screen.getByText(/项目根目录/)).toBeTruthy();

    // Footer should have create button
    const createBtn = getSubmitButton();
    expect(createBtn).toBeTruthy();
    expect(screen.getByText("取消")).toBeTruthy();
  });

  it("renders edit form on one page", () => {
    const state = createMockFormState({ name: "My Project" });
    render(
      <WorkspaceFormDialog
        open={true}
        mode="edit"
        initialValue={state}
        saving={false}
        onOpenChange={() => {}}
        onSubmit={() => {}}
      />
    );

    // Title should include workspace name
    const titleElement = screen.getByText(/编辑工作空间/);
    expect(titleElement).toBeTruthy();

    // Footer should have save button
    const saveBtn = getSubmitButton();
    expect(saveBtn).toBeTruthy();
  });

  it("validates required name field", () => {
    const state = createMockFormState({ name: "" });
    const onSubmit = vi.fn();

    render(
      <WorkspaceFormDialog
        open={true}
        mode="create"
        initialValue={state}
        saving={false}
        onOpenChange={() => {}}
        onSubmit={onSubmit}
      />
    );

    // Submit with empty name
    fireEvent.click(getSubmitButton());

    // Should not call onSubmit
    expect(onSubmit).not.toHaveBeenCalled();

    // Should show error message
    expect(screen.getByText("名称不能为空，请填写后继续")).toBeTruthy();
  });

  it("calls onSubmit with valid name", () => {
    const state = createMockFormState({ name: "Valid Project" });
    const onSubmit = vi.fn();

    render(
      <WorkspaceFormDialog
        open={true}
        mode="create"
        initialValue={state}
        saving={false}
        onOpenChange={() => {}}
        onSubmit={onSubmit}
      />
    );

    fireEvent.click(getSubmitButton());

    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("renders existing tools in the tool section", () => {
    const state = createMockFormState({
      tools: [
        {
          id: "tool_1",
          name: "Dev Server",
          type: "command",
          target: "npm run dev",
          order: 0,
          createdAt: "2026-01-01T00:00:00.000Z",
        },
        {
          id: "tool_2",
          name: "Docs",
          type: "url",
          target: "https://docs.example.com",
          order: 1,
          createdAt: "2026-01-01T00:00:00.000Z",
        }
      ]
    });

    render(
      <WorkspaceFormDialog
        open={true}
        mode="edit"
        initialValue={state}
        saving={false}
        onOpenChange={() => {}}
        onSubmit={() => {}}
      />
    );

    expect(screen.getByText("Dev Server")).toBeTruthy();
    expect(screen.getByText("Docs")).toBeTruthy();
    expect(screen.getByText("npm run dev")).toBeTruthy();
    expect(screen.getByText("https://docs.example.com")).toBeTruthy();
  });

  it("shows auto-run checkbox for command-type tools", () => {
    const state = createMockFormState({
      tools: [
        {
          id: "tool_1",
          name: "Dev Server",
          type: "command",
          target: "npm run dev",
          autoStart: true,
          order: 0,
          createdAt: "2026-01-01T00:00:00.000Z",
        }
      ]
    });

    render(
      <WorkspaceFormDialog
        open={true}
        mode="edit"
        initialValue={state}
        saving={false}
        onOpenChange={() => {}}
        onSubmit={() => {}}
      />
    );

    // "自动运行" appears in both the tool row and the add-tool form
    const autoRunLabels = screen.getAllByText("自动运行");
    expect(autoRunLabels.length).toBeGreaterThan(0);
    // "等待" now appears instead of "启动延时" in tool row(s) and add-tool form
    const delayLabels = screen.getAllByText("等待");
    expect(delayLabels.length).toBeGreaterThan(0);
    // "秒" unit label also present
    const secLabels = screen.queryAllByText("秒");
    expect(secLabels.length).toBeGreaterThan(0);
  });

  it("shows launchDelaySeconds can be edited", () => {
    const state = createMockFormState({
      tools: [
        {
          id: "tool_1",
          name: "Dev Server",
          type: "command",
          target: "npm run dev",
          autoStart: true,
          launchDelaySeconds: 5,
          order: 0,
          createdAt: "2026-01-01T00:00:00.000Z",
        }
      ]
    });

    render(
      <WorkspaceFormDialog
        open={true}
        mode="edit"
        initialValue={state}
        saving={false}
        onOpenChange={() => {}}
        onSubmit={() => {}}
      />
    );

    // The input should show 5 as the delay value
    const delayInput = screen.getByDisplayValue("5") as HTMLInputElement;
    expect(delayInput).toBeTruthy();
    expect(delayInput.type).toBe("number");
  });

  it("disables launch delay input when auto-run is unchecked", () => {
    const state = createMockFormState({
      tools: [
        {
          id: "tool_1",
          name: "Dev Server",
          type: "command",
          target: "npm run dev",
          autoStart: false,
          launchDelaySeconds: 0,
          order: 0,
          createdAt: "2026-01-01T00:00:00.000Z",
        }
      ]
    });

    render(
      <WorkspaceFormDialog
        open={true}
        mode="edit"
        initialValue={state}
        saving={false}
        onOpenChange={() => {}}
        onSubmit={() => {}}
      />
    );

    // Find the disabled delay input among all inputs with value 0
    const delayInputs = screen.getAllByDisplayValue("0") as HTMLInputElement[];
    const disabledInput = delayInputs.find((input) => input.disabled);
    expect(disabledInput).toBeTruthy();
  });

  it("missing launchDelaySeconds defaults to 0", () => {
    const state = createMockFormState({
      tools: [
        {
          id: "tool_1",
          name: "Dev Server",
          type: "command",
          target: "npm run dev",
          autoStart: true,
          order: 0,
          createdAt: "2026-01-01T00:00:00.000Z",
        }
      ]
    });

    render(
      <WorkspaceFormDialog
        open={true}
        mode="edit"
        initialValue={state}
        saving={false}
        onOpenChange={() => {}}
        onSubmit={() => {}}
      />
    );

    // Find the enabled delay input (from tool row, autoStart is true so it's enabled)
    const delayInputs = screen.getAllByDisplayValue("0") as HTMLInputElement[];
    const enabledInput = delayInputs.find((input) => !input.disabled);
    expect(enabledInput).toBeTruthy();
  });

  it("shows AI context textarea when advanced settings are expanded", () => {
    const state = createMockFormState({
      aiContext: "This is a test project for demo purposes.",
    });

    render(
      <WorkspaceFormDialog
        open={true}
        mode="edit"
        initialValue={state}
        saving={false}
        onOpenChange={() => {}}
        onSubmit={() => {}}
      />
    );

    // AI Context is now inside collapsed "高级设置" section — expand it first
    const advancedBtn = screen.getByRole("button", { name: /高级设置/ });
    fireEvent.click(advancedBtn);

    // Now AI context textarea should be visible
    expect(screen.getByDisplayValue("This is a test project for demo purposes.")).toBeTruthy();
  });
});