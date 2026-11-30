export interface PdfJobData {
  title: string;
  content: string;
}

export interface PdfJobResult {
  bucket: string;
  key: string;
  contentType: string;
  size: number;
}

export type PdfJobName = "generate-pdf";