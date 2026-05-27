/**
 * pendingPrompt.ts — Shared renderer-side state for AI Workspace handoff.
 *
 * This module provides a simple module-level store for passing a prompt
 * from PromptWorkflowBuilderWorkspace to AIWorkspaceWindow without IPC.
 *
 * Authority constraints:
 *   - renderer-side only (no IPC, no main process)
 *   - zero shell / zero subprocess / zero filesystem
 *   - no AI API calls
 */

export type PendingPromptMode = 'new' | 'current';

interface PendingPromptState {
  text: string;
  mode: PendingPromptMode;
}

let _pending: PendingPromptState | null = null;

/**
 * Store a prompt for handoff to AI Workspace.
 * Called from PromptWorkflowBuilderWorkspace before navigation.
 */
export function setPendingPrompt(text: string, mode: PendingPromptMode): void {
  _pending = { text, mode };
}

/**
 * Consume (read and clear) the pending prompt.
 * Called from AIWorkspaceWindow after mount is complete.
 * Returns null if no prompt is pending.
 */
export function consumePendingPrompt(): PendingPromptState | null {
  const state = _pending;
  _pending = null;
  return state;
}

/**
 * Peek at pending prompt without consuming (for testing).
 */
export function peekPendingPrompt(): PendingPromptState | null {
  return _pending;
}