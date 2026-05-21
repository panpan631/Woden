import prdGenerator from "./prdGenerator";
import longformWriter from "./longformWriter";
import researchSynthesizer from "./researchSynthesizer";
import codeReviewAssistant from "./codeReviewAssistant";
import marketingCampaignPlanner from "./marketingCampaignPlanner";
import type { HubSkillDefinition } from "../types";

/**
 * All built-in Skills registered in the Skill Hub.
 * Add new built-ins here to make them available system-wide.
 */
export const builtInSkills: HubSkillDefinition[] = [
  prdGenerator,
  longformWriter,
  researchSynthesizer,
  codeReviewAssistant,
  marketingCampaignPlanner,
];

export {
  prdGenerator,
  longformWriter,
  researchSynthesizer,
  codeReviewAssistant,
  marketingCampaignPlanner,
};