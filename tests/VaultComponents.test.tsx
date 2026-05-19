/**
 * Tests for extracted Knowledge Vault UI components.
 *
 * Verifies components render correctly with sample data.
 * Avoids fragile DOM streaming assertions.
 */

import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { ContentPreview } from "../renderer/components/vault/ContentPreview";
import { VaultItemList } from "../renderer/components/vault/VaultItemList";
import type { VaultItem } from "../shared/types";

// ── Cleanup between tests ──────────────────────────────────────────────────

afterEach(() => {
  cleanup();
});

// ── Sample data ──────────────────────────────────────────────────────────────

const sampleItem: VaultItem = {
  id: "item-1",
  title: "Test Document",
  type: "note",
  pathOrUrl: "/path/to/doc",
  tags: ["ai", "testing"],
  extractedText: "This is some extracted text content for testing purposes.",
  createdAt: "2025-01-01T00:00:00.000Z",
  updatedAt: "2025-06-01T00:00:00.000Z",
};

const sampleItems: VaultItem[] = [
  sampleItem,
  {
    id: "item-2",
    title: "Research Paper",
    type: "file",
    pathOrUrl: "/path/to/paper.pdf",
    tags: ["research"],
    extractedText: "Paper content here.",
    createdAt: "2025-02-01T00:00:00.000Z",
    updatedAt: "2025-06-15T00:00:00.000Z",
  },
  {
    id: "item-3",
    title: "Web Resource",
    type: "url",
    pathOrUrl: "https://example.com",
    tags: ["web", "reference"],
    extractedText: "Web page content.",
    createdAt: "2025-03-01T00:00:00.000Z",
    updatedAt: "2025-05-20T00:00:00.000Z",
  },
];

// ── ContentPreview Tests ─────────────────────────────────────────────────────

describe("ContentPreview", () => {
  it("renders text content", () => {
    render(<ContentPreview text="Hello world" query="" />);
    expect(screen.getByText("Hello world")).toBeDefined();
  });

  it("highlights matching query text", () => {
    const { container } = render(<ContentPreview text="The quick brown fox jumps over the lazy dog" query="fox" />);
    const marks = container.querySelectorAll("mark");
    expect(marks.length).toBeGreaterThanOrEqual(1);
    expect(marks[0].textContent).toBe("fox");
  });

  it("truncates text longer than 5000 characters", () => {
    const longText = "a".repeat(6000);
    render(<ContentPreview text={longText} query="" />);
    expect(screen.getByText(/内容过长，已截断/)).toBeDefined();
  });

  it("does not show truncation notice for short text", () => {
    const { container } = render(<ContentPreview text="short text" query="" />);
    const notice = container.querySelector('[class*="text-zinc-400"]');
    expect(notice).toBeNull();
  });
});

// ── VaultItemList Tests ──────────────────────────────────────────────────────

describe("VaultItemList", () => {
  it("renders nothing when items array is empty", () => {
    const { container } = render(
      <VaultItemList
        items={[]}
        selectedId={null}
        onSelect={() => {}}
        onDelete={() => {}}
      />
    );
    expect(container.innerHTML).toBe("");
  });

  it("renders a list of vault items", () => {
    render(
      <VaultItemList
        items={sampleItems}
        selectedId={null}
        onSelect={() => {}}
        onDelete={() => {}}
      />
    );
    expect(screen.getByText("Test Document")).toBeDefined();
    expect(screen.getByText("Research Paper")).toBeDefined();
    expect(screen.getByText("Web Resource")).toBeDefined();
  });

  it("renders correct count of items", () => {
    const { container } = render(
      <VaultItemList
        items={sampleItems}
        selectedId={null}
        onSelect={() => {}}
        onDelete={() => {}}
      />
    );
    const listItems = container.querySelectorAll("li");
    expect(listItems.length).toBe(3);
  });

  it("highlights selected item with bg-zinc-100 class", () => {
    const { container } = render(
      <VaultItemList
        items={sampleItems}
        selectedId="item-1"
        onSelect={() => {}}
        onDelete={() => {}}
      />
    );
    const allItems = container.querySelectorAll("li");
    expect(allItems[0].className).toContain("bg-zinc-100");
  });

  it("renders delete button with correct aria-label for each item", () => {
    const { container } = render(
      <VaultItemList
        items={sampleItems.slice(0, 1)}
        selectedId={null}
        onSelect={() => {}}
        onDelete={() => {}}
      />
    );
    const deleteBtns = container.querySelectorAll('button[aria-label*="删除"]');
    expect(deleteBtns.length).toBe(1);
  });
});
