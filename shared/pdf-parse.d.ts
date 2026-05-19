/**
 * Minimal type declarations for pdf-parse (optional dependency).
 */
declare module "pdf-parse" {
  interface PdfData {
    text: string;
    numpages: number;
    info: Record<string, unknown>;
    metadata: Record<string, unknown>;
    version: string;
  }
  function pdfParse(dataBuffer: Buffer): Promise<PdfData>;
  export = pdfParse;
}
