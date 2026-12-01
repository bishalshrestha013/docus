
import PDFDocument from "pdfkit";
import { buffer } from "node:stream/consumers";

import type { PdfJobData } from "@docus/shared";

export async function generatePdf(
  data: PdfJobData
): Promise<Buffer> {
  const doc = new PDFDocument({
    size: "A4",
    margin: 50,

    info: {
      Title: data.title,
      Author: "DOCUS",
      Subject: "Generated PDF document",
    },
  });

  const output = buffer(doc);

  try {
    doc
      .font("Helvetica-Bold")
      .fontSize(10)
      .fillColor("#64748b")
      .text("DOCUS PDF SERVICE");

    doc.moveDown(1.5);

    doc
      .font("Helvetica-Bold")
      .fontSize(26)
      .fillColor("#0f172a")
      .text(data.title);

    doc.moveDown(0.5);

    doc
      .moveTo(50, doc.y)
      .lineTo(doc.page.width - 50, doc.y)
      .strokeColor("#cbd5e1")
      .stroke();

    doc.moveDown(1);

    doc
      .font("Helvetica")
      .fontSize(10)
      .fillColor("#64748b")
      .text(`Generated: ${new Date().toISOString()}`);

    doc.moveDown(2);

    doc
      .font("Helvetica")
      .fontSize(12)
      .fillColor("#334155")
      .text(data.content, {
        align: "left",
        lineGap: 5,
      });

    doc.end();

    return await output;
  } catch (error) {
    doc.destroy();

    await output.catch(() => undefined);

    throw error;
  }
}
