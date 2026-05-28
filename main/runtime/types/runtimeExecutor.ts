import type {
  RuntimeExecutionResult,
  RuntimePlan,
} from "./runtimeTypes";

export interface RuntimeExecutor {
  execute(plan: RuntimePlan): Promise<RuntimeExecutionResult>;
}