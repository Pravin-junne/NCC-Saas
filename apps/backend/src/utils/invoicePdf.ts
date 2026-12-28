function sanitizePdfText(text: string): string {
  return text.replace(/[()\\]/g, '').replace(/[^\x20-\x7E]/g, ' ');
}

/**
 * Generates a single-page PDF receipt for a unit subscription invoice.
 */
export function generateInvoicePdf(input: {
  invoiceNumber: string;
  unitName: string;
  institutionName: string;
  planName: string;
  amountInPaise: number;
  taxInPaise: number;
  totalInPaise: number;
  status: string;
  issuedAt: Date;
  paidAt: Date | null;
}): Buffer {
  const lines = [
    { size: 16, text: 'NCC Management System - Tax Invoice / Receipt' },
    { size: 11, text: `Invoice Number: ${input.invoiceNumber}` },
    { size: 11, text: `Status: ${input.status}` },
    { size: 11, text: `Unit: ${input.unitName}` },
    { size: 11, text: `Institution: ${input.institutionName}` },
    { size: 11, text: `Subscription Plan: ${input.planName}` },
    { size: 11, text: `Subtotal: INR ${(input.amountInPaise / 100).toFixed(2)}` },
    { size: 11, text: `Tax: INR ${(input.taxInPaise / 100).toFixed(2)}` },
    { size: 12, text: `Total Amount: INR ${(input.totalInPaise / 100).toFixed(2)}` },
    { size: 10, text: `Issued On: ${input.issuedAt.toISOString().slice(0, 10)}` },
    ...(input.paidAt ? [{ size: 10, text: `Paid On: ${input.paidAt.toISOString().slice(0, 10)}` }] : []),
  ];

  const streamOps: string[] = ['BT', '50 750 Td'];
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (i > 0) {
      streamOps.push('0 -24 Td');
    }
    streamOps.push(`/F1 ${line.size} Tf (${sanitizePdfText(line.text)}) Tj`);
  }
  streamOps.push('ET');
  const stream = streamOps.join(' ');

  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n',
    `4 0 obj << /Length ${stream.length} >> stream\n${stream}\nendstream endobj\n`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n',
  ];

  let body = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(body, 'utf8'));
    body += obj;
  }
  const xrefPos = Buffer.byteLength(body, 'utf8');
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  const trailer = `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  return Buffer.from(body + xref + trailer, 'utf8');
}
