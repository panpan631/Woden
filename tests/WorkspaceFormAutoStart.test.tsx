import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { WorkspaceFormPage } from "../renderer/WorkspaceFormPage";
import { emptyFormState, type WorkspaceFormState } from "../renderer/workspaceForm";

function Wrapper({ onSubmit }: { onSubmit: (state: WorkspaceFormState) => void }) {
  const React = require("react") as typeof import("react");
  const [state, setState] = React.useState<WorkspaceFormState>({
    ...emptyFormState(),
    name: "Test Workspace",
    tools: [
      {
        id: "tool_1",
        name: "Dev Server",
        type: "command",
        target: "npm run dev",
        createdAt: "2026-05-22T00:00:00.000Z"
      }
    ]
  });

  return (
    <WorkspaceFormPage
      mode="edit"
      value={state}
      saving={false}
      onCancel={() => {}}
      onChange={setState}
      onSubmit={() => onSubmit(state)}
    />
  );
}

describe("WorkspaceFormPage tool autoStart", () => {
  it("includes autoStart in submitted tool payload after checking 自动运行", () => {
    const onSubmit = vi.fn();
    render(<Wrapper onSubmit={onSubmit} />);

    fireEvent.click(screen.getByRole("button", { name: /下一步/i }));
    fireEvent.click(screen.getByRole("button", { name: /下一步/i }));

    const checkboxes = screen.getAllByRole("checkbox");
    const autoStartCheckbox = checkboxes[0];
    fireEvent.click(autoStartCheckbox);

    fireEvent.click(screen.getByRole("button", { name: /下一步/i }));
    fireEvent.click(screen.getByRole("button", { name: /保存工作空间/i }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    const submitted = onSubmit.mock.calls[0][0] as WorkspaceFormState;
    expect(submitted.tools).toHaveLength(1);
    expect(submitted.tools[0].autoStart).toBe(true);
  });
});
