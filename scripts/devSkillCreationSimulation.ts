#!/usr/bin/env tsx
/**
 * devSkillCreationSimulation.ts — Manual test CLI for the Skill Center AI button flow.
 *
 * SINGLE-TURN MODE:
 *   npm run dev:skill-creation-sim -- --user-message "..." --ai-response "..."
 *   npm run dev:skill-creation-sim -- --show-prompt   # also prints generated prompt
 *
 *   echo '{"userMessage":"...","aiResponse":"..."}' | npm run dev:skill-creation-sim
 *
 * CONVERSATION MODE:
 *   echo '{"userMessage":"...","aiResponse":"..."}' | npm run dev:skill-creation-sim -- --conversation
 *
 *   echo '{
 *     "existingConversation": { ... },
 *     "userMessage": "...",
 *     "aiResponse": "..."
 *   }' | npm run dev:skill-creation-sim -- --conversation
 *
 *   # Load a previous conversation from file and continue it:
 *   type conversation.json | npm run dev:skill-creation-sim -- --conversation
 *
 *   # Save the resulting conversation for later use:
 *   type input.json | npm run dev:skill-creation-sim -- --conversation --conversation-out result.json
 *
 * Exit codes:
 *   0 — Parse + state transition succeeded (draft_ready, clarification_required)
 *   1 — Parse failed or state became rejected
 *
 * No UI, no IPC, no real AI, no DB writes. Pure local test harness.
 */

import { existsSync, readFileSync, writeFileSync } from "fs";
import type { SkillCreationState } from "../shared/skillCreationState";
import { simulateSkillCreationTurn } from "../shared/skillCreationSimulation";
import type { SkillCreationSimulationResult } from "../shared/skillCreationSimulation";
import {
  startSkillCreationConversation,
  continueSkillCreationConversation,
} from "../shared/skillCreationConversation";
import type { SkillCreationConversationState } from "../shared/skillCreationConversation";

// ── Help ──────────────────────────────────────────────────────────────────────

function printHelp(): void {
  console.log(`
devSkillCreationSimulation.ts — Skill Creation flow manual test CLI

USAGE:
  npm run dev:skill-creation-sim -- [options]
  npx tsx scripts/devSkillCreationSimulation.ts [options]

OPTIONS:
  --user-message "<text>"     User's natural language request (required in CLI mode)
  --ai-response "<json>"      Simulated AI SkillIntent JSON response (required in CLI mode)
  --show-prompt               Print the generated prompt (default: hidden)
  --conversation              Enable multi-turn conversation mode (uses conversation module)
  --conversation-out <path>   Save the resulting conversation state to a JSON file
  --help                      Show this help message

STDIN MODE:
  If --user-message and --ai-response are omitted, reads JSON from stdin:
    {"userMessage":"...","aiResponse":"..."}

  In conversation mode, stdin JSON may include an existing conversation:
    {
      "existingConversation": { ... },
      "userMessage": "...",
      "aiResponse": "..."
    }

  If no existingConversation is provided, a new conversation is started.
  If an existingConversation is provided, the turn continues it.

EXIT CODES:
  0  Parse + state transition succeeded → draft_ready or clarification_required
  1  Parse failed or state became rejected
`);
}

// ── Arg parsing ───────────────────────────────────────────────────────────────

interface CliArgs {
  userMessage?: string;
  aiResponse?: string;
  showPrompt: boolean;
  conversation: boolean;
  conversationOut?: string;
  help: boolean;
}

function parseArgs(argv: string[]): CliArgs {
  const args: CliArgs = { showPrompt: false, conversation: false, help: false };

  for (let i = 2; i < argv.length; i++) {
    switch (argv[i]) {
      case "--user-message":
        args.userMessage = argv[++i];
        break;
      case "--ai-response":
        args.aiResponse = argv[++i];
        break;
      case "--show-prompt":
        args.showPrompt = true;
        break;
      case "--conversation":
        args.conversation = true;
        break;
      case "--conversation-out":
        args.conversationOut = argv[++i];
        break;
      case "--help":
        args.help = true;
        break;
      default:
        console.error(`Unknown option: ${argv[i]}`);
        process.exit(1);
    }
  }

  return args;
}

// ── Stdin reader ──────────────────────────────────────────────────────────────

function readStdin(): string {
  return readFileSync(process.stdin.fd, "utf-8");
}

// ── Shape guard for existingConversation ─────────────────────────────────────

/**
 * Validate that an unknown value is a well-formed SkillCreationConversationState.
 * Does NOT validate nested fields inside conversationHistory entries —
 * only top-level required fields with correct types.
 *
 * Required fields:
 *  - currentPhase: string
 *  - conversationHistory: array
 *  - clarificationCount: number
 *  - isComplete: boolean
 */
export function isValidConversationState(
  value: unknown,
): value is SkillCreationConversationState {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const obj = value as Record<string, unknown>;

  if (typeof obj.currentPhase !== "string") {
    return false;
  }
  if (!Array.isArray(obj.conversationHistory)) {
    return false;
  }
  if (typeof obj.clarificationCount !== "number") {
    return false;
  }
  if (typeof obj.isComplete !== "boolean") {
    return false;
  }

  return true;
}

/**
 * Shape-guard the parsed stdin for conversation mode.
 * If an existingConversation is present, it must pass the shape check.
 * Prints error and exits with code 1 on failure.
 */
function guardExistingConversation(
  parsed: Record<string, unknown>,
): void {
  if (!("existingConversation" in parsed)) {
    return; // optional — not present is fine
  }

  const existingConv = parsed.existingConversation;

  if (!isValidConversationState(existingConv)) {
    console.error(
      "Error: Malformed existingConversation in stdin JSON.\n" +
      "The existingConversation field must be a valid SkillCreationConversationState " +
      "with the following required fields:\n" +
      "  - currentPhase (string)\n" +
      "  - conversationHistory (array)\n" +
      "  - clarificationCount (number)\n" +
      "  - isComplete (boolean)",
    );
    process.exit(1);
  }
}

// ── Pretty printer — single turn ──────────────────────────────────────────────

function printResult(result: SkillCreationSimulationResult, showPrompt: boolean): void {
  console.log("");

  if (showPrompt) {
    console.log("── PROMPT ──");
    console.log(result.prompt);
    console.log("");
  }

  console.log("── PARSE STATUS ──");
  if (result.parseResult.success) {
    console.log("  ✓ Parse succeeded");
    console.log(`  Intent userGoal:      ${result.parseResult.intent?.userGoal}`);
    console.log(`  proposedSkillName:    ${result.parseResult.intent?.proposedSkillName ?? "(none)"}`);
    console.log(`  capabilityType:       ${result.parseResult.intent?.capabilityType}`);
    console.log(`  riskLevel:            ${result.parseResult.intent?.riskLevel}`);
  } else {
    console.log("  ✗ Parse failed");
    console.log(`  Error: ${result.parseResult.error}`);
  }

  console.log("");
  console.log("── STATE TRANSITION ──");
  console.log(`  Current phase:  ${result.nextState.phase}`);
  console.log(`  User message:   ${result.nextState.userMessage ?? "(none)"}`);
  console.log(`  Parse error:    ${result.nextState.parseError ?? "(none)"}`);

  console.log("");
  console.log("── VISIBLE MESSAGE ──");
  console.log(`  ${result.userVisibleMessage}`);

  console.log("");
  console.log("── DEBUG SUMMARY ──");
  console.log(`  accepted:           ${result.debugSummary.accepted}`);
  console.log(`  reason:             ${result.debugSummary.reason}`);
  console.log(`  capabilityType:     ${result.debugSummary.capabilityType ?? "(none)"}`);
  console.log(`  riskLevel:          ${result.debugSummary.riskLevel ?? "(none)"}`);
  console.log(`  missingInfoCount:   ${result.debugSummary.missingInfoCount}`);
}

// ── Pretty printer — conversation ─────────────────────────────────────────────

function printConversationResult(
  conv: SkillCreationConversationState,
  showPrompt: boolean,
): void {
  const lastTurn =
    conv.conversationHistory.length > 0
      ? conv.conversationHistory[conv.conversationHistory.length - 1]
      : undefined;

  console.log("");
  console.log("── CONVERSATION STATE ──");
  console.log(`  currentPhase:       ${conv.currentPhase}`);
  console.log(`  clarificationCount: ${conv.clarificationCount}`);
  console.log(`  isComplete:         ${conv.isComplete}`);
  console.log(`  totalTurns:         ${conv.conversationHistory.length}`);

  if (conv.latestIntent) {
    console.log(`  latestIntent:`);
    console.log(`    userGoal:           ${conv.latestIntent.userGoal}`);
    console.log(`    proposedSkillName:  ${conv.latestIntent.proposedSkillName ?? "(none)"}`);
    console.log(`    capabilityType:     ${conv.latestIntent.capabilityType}`);
    console.log(`    riskLevel:          ${conv.latestIntent.riskLevel}`);
    console.log(`    missingInfo:        [${conv.latestIntent.missingInfo.join(", ")}]`);
    console.log(`    canProceedToDraft:  ${conv.latestIntent.canProceedToDraft}`);
  }

  console.log("");
  console.log("── LAST TURN ──");
  if (lastTurn) {
    console.log(`  userMessage:        ${lastTurn.userMessage}`);
    console.log(`  resultingPhase:     ${lastTurn.resultingPhase}`);
    console.log(`  parseSuccess:       ${lastTurn.parseResult.success}`);

    if (showPrompt) {
      console.log("");
      console.log(`  simulatedAiResponse (raw):`);
      console.log(`    ${lastTurn.simulatedAiResponse.replace(/\n/g, "\n    ")}`);
    }
  }

  console.log("");
  console.log("── ALL TURN PHASES ──");
  conv.conversationHistory.forEach((turn, i) => {
    console.log(`  Turn ${i + 1}: "${truncate(turn.userMessage, 50)}" → ${turn.resultingPhase}`);
  });
}

function truncate(text: string, maxLen: number): string {
  if (text.length <= maxLen) {
    return text;
  }
  return text.slice(0, maxLen) + "...";
}

// ── Main ──────────────────────────────────────────────────────────────────────

function main(): void {
  const args = parseArgs(process.argv);

  if (args.help) {
    printHelp();
    process.exit(0);
  }

  // ── Conversation mode ─────────────────────────────────────────────────
  if (args.conversation) {
    let stdinData: string;
    let existingConversation: SkillCreationConversationState | undefined;
    let userMessage: string;
    let aiResponse: string;

    if (args.userMessage !== undefined && args.aiResponse !== undefined) {
      userMessage = args.userMessage;
      aiResponse = args.aiResponse;
      // No existing conversation in CLI args mode — start fresh
    } else {
      try {
        stdinData = readStdin();
      } catch {
        console.error("Error: No input provided. Pipe JSON via stdin or use --user-message and --ai-response.");
        console.error("");
        printHelp();
        process.exit(1);
      }

      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(stdinData);
      } catch {
        console.error("Error: Stdin input must be valid JSON.");
        process.exit(1);
      }

      // Validate existingConversation shape before trusting it
      guardExistingConversation(parsed);

      if (typeof parsed.userMessage !== "string" || typeof parsed.aiResponse !== "string") {
        console.error("Error: Stdin JSON must include both 'userMessage' and 'aiResponse' string fields.");
        process.exit(1);
      }

      existingConversation = parsed.existingConversation as SkillCreationConversationState | undefined;
      userMessage = parsed.userMessage as string;
      aiResponse = parsed.aiResponse as string;
    }

    // Check for --conversation-out overwrite before running the conversation
    if (args.conversationOut && existsSync(args.conversationOut)) {
      console.error(
        `Error: Output file already exists: ${args.conversationOut}\n` +
        "Use a different path or remove the existing file first.",
      );
      process.exit(1);
    }

    let conv: SkillCreationConversationState;

    if (existingConversation) {
      // Continue existing conversation
      try {
        conv = continueSkillCreationConversation(
          existingConversation,
          userMessage,
          aiResponse,
        );
      } catch (err) {
        console.error(`Error: ${(err as Error).message}`);
        process.exit(1);
      }
    } else {
      // Start new conversation
      conv = startSkillCreationConversation(userMessage, aiResponse);
    }

    // Print result
    printConversationResult(conv, args.showPrompt);

    // Save conversation output if requested
    if (args.conversationOut) {
      try {
        writeFileSync(args.conversationOut, JSON.stringify(conv, null, 2), "utf-8");
        console.log(`\nConversation state saved to: ${args.conversationOut}`);
      } catch (err) {
        console.error(`Error writing conversation out file: ${(err as Error).message}`);
      }
    }

    // Exit code — clarification_required is healthy protocol flow, not an error
    const success =
      conv.currentPhase === "draft_ready" ||
      conv.currentPhase === "clarification_required";
    process.exit(success ? 0 : 1);
  }

  // ── Single-turn mode (original behavior) ──────────────────────────────
  let userMessage: string;
  let aiResponse: string;

  if (args.userMessage !== undefined && args.aiResponse !== undefined) {
    userMessage = args.userMessage;
    aiResponse = args.aiResponse;
  } else if (args.userMessage !== undefined || args.aiResponse !== undefined) {
    console.error("Error: Both --user-message and --ai-response must be provided together.");
    process.exit(1);
  } else {
    // Read from stdin
    let stdinData: string;
    try {
      stdinData = readStdin();
    } catch {
      console.error("Error: No input provided. Provide --user-message and --ai-response, or pipe JSON via stdin.");
      console.error("");
      printHelp();
      process.exit(1);
    }

    let parsed: { userMessage?: string; aiResponse?: string };
    try {
      parsed = JSON.parse(stdinData);
    } catch {
      console.error("Error: Stdin input must be valid JSON: { \"userMessage\": \"...\", \"aiResponse\": \"...\" }");
      process.exit(1);
    }

    if (!parsed.userMessage || !parsed.aiResponse) {
      console.error("Error: Stdin JSON must include both 'userMessage' and 'aiResponse' string fields.");
      process.exit(1);
    }

    userMessage = parsed.userMessage;
    aiResponse = parsed.aiResponse;
  }

  // Initial state
  const currentState: SkillCreationState = { phase: "idle" };

  // Run simulation
  const result = simulateSkillCreationTurn({
    currentState,
    userMessage,
    simulatedAiResponse: aiResponse,
  });

  // Print results
  printResult(result, args.showPrompt);

  // Exit code — clarification_required is healthy protocol flow, not an error
  const success =
    (result.nextState.phase === "draft_ready" || result.nextState.phase === "clarification_required") &&
    result.parseResult.success;
  process.exit(success ? 0 : 1);
}

// Only run main() when executed directly, not when imported by tests
const isDirectExecution =
  process.argv.length >= 2 &&
  (process.argv[1]?.endsWith("devSkillCreationSimulation.ts") ||
   process.argv[1]?.endsWith("devSkillCreationSimulation.js") ||
   process.argv[1]?.endsWith("/devSkillCreationSimulation"));

if (isDirectExecution) {
  main();
}