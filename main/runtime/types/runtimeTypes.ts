export type RuntimePattern =
  | "environment_check"
  | "markdown_to_word";

export type RuntimePermission =
  | "read_input_file"
  | "write_new_output_file";

export interface RuntimePlan {
  runtimePattern: RuntimePattern;
  permissions: RuntimePermission[];
  input?: unknown;
}

export interface RuntimeExecutionResult {
  success: boolean;
  output?: unknown;
  error?: string;
  logs?: string[];
}