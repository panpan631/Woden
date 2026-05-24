#!/usr/bin/env tsx
/**
 * devSkillCreationSimulation.ts — Manual test CLI for the Skill Center AI button flow.
 *
 * Usage:
 *   npm run dev:skill-creation-sim -- --user-message "..." --ai-response "..."
 *   npm run dev:skill-creation-sim -- --show-prompt   # also prints generated prompt
 *
 * Stdin (JSON):
 *   echo '{"userMessage":"...","aiResponse":"..."}' | npm run dev:skill-creation-sim
 *
 * Exit codes:
 *   0 — Parse + state transition succeeded (draft_ready, clarification_required)
 *   1 — Parse failed or state became rejected
 *
 * No UI, no IPC, no real AI, no DB writes. Pure local test harness.
 */

import { readFileSync } from "fs";
import type { SkillCreationState } from "../shared/skillCreationState";
import { simulateSkillCreationTurn } from "../shared/skillCreationSimulation";
import type { SkillCreationSimulationResult } from "../shared/skillCreationSimulation";

// ── Help ──────────────────────────────────────────────────────────────────────

function printHelp(): void {
  console.log(`
devSkillCreationSimulation.ts — Skill Creation flow manual test CLI

USAGE:
  npm run dev:skill-creation-sim -- [options]
  npx tsx scripts/devSkillCreationSimulation.ts [options]   (for --show-prompt)

OPTIONS:
  --user-message "<text>"     User's natural language request (required)
  --ai-response "<json>"      Simulated AI SkillIntent JSON response (required)
  --show-prompt               Print the generated prompt (default: hidden)
  --help                      Show this help message

STDIN MODE:
  If --user-message and --ai-response are omitted, reads JSON from stdin:
    {"userMessage":"...","aiResponse":"..."}

NOTE:
  The --show-prompt flag must be passed directly to tsx, not through npm run.
  Use: npx tsx scripts/devSkillCreationSimulation.ts --show-prompt < input.json
  or: type input.json | npx tsx scripts/devSkillCreationSimulation.ts --show-prompt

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
  help: boolean;
}

function parseArgs(argv: string[]): CliArgs {
  const args: CliArgs = { showPrompt: false, help: false };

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

// ── Pretty printer ────────────────────────────────────────────────────────────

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

// ── Main ──────────────────────────────────────────────────────────────────────

function main(): void {
  const args = parseArgs(process.argv);

  if (args.help) {
    printHelp();
    process.exit(0);
  }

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

main();