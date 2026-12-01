import type { PDF_JOB_NAME } from "../constants/queue.constants.js";

export interface PdfJobData {
  title: string;
  content: string;
}

export interface PdfFileResult {
  bucket: string;
  key: string;
  contentType: string;
  size: number;
}

export interface SimulatedPdfResult {
  simulated: true;
  message: string;
}

export interface LocalPdfResult {
  storage: "local";
  fileName: string;
  contentType: "application/pdf";
  size: number;
}

export type PdfJobResult = PdfFileResult | SimulatedPdfResult | LocalPdfResult;

export type PdfJobName = typeof PDF_JOB_NAME;
