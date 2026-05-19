/**
 * AI Provider error class with typed error codes.
 *
 * Used by providers to signal structured error information
 * that the AI client can relay to callers.
 */

import type { AIErrorCode, AIErrorInfo } from "../../../shared/ai/types";

export class AIProviderError extends Error {
  public readonly code: AIErrorCode;
  public readonly statusCode: number;

  constructor(code: AIErrorCode, message: string, statusCode = 0) {
    super(message);
    this.name = "AIProviderError";
    this.code = code;
    this.statusCode = statusCode;
  }

  /** Get a serialisable error info object. */
  toInfo(): AIErrorInfo {
    return {
      code: this.code,
      message: this.message,
      statusCode: this.statusCode,
    };
  }
}
