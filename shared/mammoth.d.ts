/**
 * Minimal type declarations for mammoth (optional dependency).
 */
declare module "mammoth" {
  interface ExtractResult {
    value: string;
    messages: unknown[];
  }
  interface ExtractOptions {
    buffer: Buffer;
  }
  export function extractRawText(options: ExtractOptions): Promise<ExtractResult>;
}
