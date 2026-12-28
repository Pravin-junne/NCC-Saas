export type ExportCell = string | number | boolean | null | undefined;

export interface ExportSection {
  sheetName?: string;
  heading: string;
  columns: string[];
  rows: ExportCell[][];
}

export interface DocumentExportOptions {
  fileName: string;
  title: string;
  subtitle?: string;
  unitName?: string | null;
  metadata?: Array<{ label: string; value: string }>;
  sections: ExportSection[];
  orientation?: 'portrait' | 'landscape';
}

function sanitizePdfText(value: ExportCell): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value).replace(/[^\x20-\x7E\n]/g, ' ');
}

function sanitizeSpreadsheetCell(value: ExportCell): string | number {
  if (value === null || value === undefined) return '';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number') return Number.isFinite(value) ? value : '';
  const str = String(value);
  return /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
}

function sanitizeSheetName(raw: string, usedNames: Set<string>): string {
  const cleaned = (raw || 'Sheet')
    .replace(/[[\]*:?/\\]/g, ' ')
    .trim()
    .slice(0, 31) || 'Sheet';
  let candidate = cleaned;
  let counter = 2;
  while (usedNames.has(candidate.toLowerCase())) {
    const suffix = ` ${counter}`;
    candidate = `${cleaned.slice(0, 31 - suffix.length)}${suffix}`;
    counter += 1;
  }
  usedNames.add(candidate.toLowerCase());
  return candidate;
}

function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportToExcel(options: DocumentExportOptions): Promise<void> {
  const ExcelJS = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'NCCDesk';
  workbook.created = new Date();

  const usedSheetNames = new Set<string>();
  const generatedAt = new Date().toLocaleString();

  for (const section of options.sections) {
    const sheetName = sanitizeSheetName(
      section.sheetName || section.heading || options.title,
      usedSheetNames,
    );
    const worksheet = workbook.addWorksheet(sheetName);
    const colCount = Math.max(1, section.columns.length);

    // Title row
    const titleRow = worksheet.addRow([options.title]);
    titleRow.font = { bold: true, size: 14, color: { argb: 'FF0F203D' } };
    if (colCount > 1) {
      worksheet.mergeCells(1, 1, 1, colCount);
    }

    // Subtitle / Unit row
    const infoParts = [
      options.unitName ? `Unit: ${options.unitName}` : null,
      options.subtitle ?? null,
      `Generated: ${generatedAt}`,
    ].filter(Boolean);
    const subRow = worksheet.addRow([infoParts.join('  |  ')]);
    subRow.font = { size: 10, color: { argb: 'FF475569' } };
    if (colCount > 1) {
      worksheet.mergeCells(2, 1, 2, colCount);
    }

    if (options.metadata && options.metadata.length > 0) {
      const metaText = options.metadata.map((m) => `${m.label}: ${m.value}`).join('  |  ');
      const metaRow = worksheet.addRow([metaText]);
      metaRow.font = { size: 10, italic: true, color: { argb: 'FF334155' } };
      if (colCount > 1) {
        worksheet.mergeCells(metaRow.number, 1, metaRow.number, colCount);
      }
    }

    if (section.heading && section.heading !== options.title) {
      const headingRow = worksheet.addRow([section.heading]);
      headingRow.font = { bold: true, size: 11, color: { argb: 'FFD94E14' } };
      if (colCount > 1) {
        worksheet.mergeCells(headingRow.number, 1, headingRow.number, colCount);
      }
    }

    worksheet.addRow([]);

    // Table header
    const headerRow = worksheet.addRow(section.columns.map((c) => sanitizeSpreadsheetCell(c)));
    headerRow.height = 22;
    headerRow.eachCell((cell) => {
      cell.font = { bold: true, size: 10, color: { argb: 'FFFFFFFF' } };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF0F203D' },
      };
      cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      };
    });

    worksheet.views = [{ state: 'frozen', ySplit: headerRow.number }];

    const colMaxLens = section.columns.map((col) => Math.max(10, col.length + 4));

    if (section.rows.length === 0) {
      const emptyRow = worksheet.addRow(['No records available.']);
      emptyRow.font = { italic: true, color: { argb: 'FF64748B' } };
    } else {
      section.rows.forEach((rowData, rowIndex) => {
        const sanitized = section.columns.map((_, colIdx) => {
          const val = sanitizeSpreadsheetCell(rowData[colIdx]);
          const len = String(val).length + 3;
          if (len > colMaxLens[colIdx]) {
            colMaxLens[colIdx] = Math.min(44, len);
          }
          return val;
        });
        const row = worksheet.addRow(sanitized);
        const isEven = rowIndex % 2 === 1;
        row.eachCell((cell) => {
          cell.font = { size: 10, color: { argb: 'FF0F172A' } };
          cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
          if (isEven) {
            cell.fill = {
              type: 'pattern',
              pattern: 'solid',
              fgColor: { argb: 'FFF8FAFC' },
            };
          }
          cell.border = {
            top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          };
        });
      });
    }

    worksheet.columns = colMaxLens.map((width) => ({ width }));
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerBlobDownload(blob, `${options.fileName}.xlsx`);
}

export async function exportToPdf(options: DocumentExportOptions): Promise<void> {
  const [{ jsPDF }, autoTableModule] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const autoTable = autoTableModule.default;

  const maxCols = Math.max(1, ...options.sections.map((s) => s.columns.length));
  const orientation = options.orientation ?? (maxCols >= 6 ? 'landscape' : 'portrait');

  const doc = new jsPDF({
    orientation,
    unit: 'pt',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 36;
  const generatedAt = new Date().toLocaleString();

  // Header band
  doc.setFillColor(15, 32, 61);
  doc.rect(0, 0, pageWidth, 68, 'F');
  doc.setFillColor(234, 88, 12);
  doc.rect(0, 68, pageWidth, 3, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(sanitizePdfText(options.title), marginX, 30);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(226, 232, 240);
  const subParts = [
    options.unitName ? `Unit: ${options.unitName}` : 'NCCDesk Official Record',
    options.subtitle ?? null,
  ].filter(Boolean);
  doc.text(sanitizePdfText(subParts.join('  •  ')), marginX, 49);

  doc.setFontSize(8.5);
  doc.text(`Generated: ${generatedAt}`, pageWidth - marginX, 49, { align: 'right' });

  let cursorY = 88;

  if (options.metadata && options.metadata.length > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);
    const metaLine = options.metadata.map((m) => `${m.label}: ${m.value}`).join('   |   ');
    const wrapped = doc.splitTextToSize(sanitizePdfText(metaLine), pageWidth - marginX * 2);
    doc.text(wrapped, marginX, cursorY);
    cursorY += wrapped.length * 12 + 8;
  }

  for (let i = 0; i < options.sections.length; i += 1) {
    const section = options.sections[i];
    if (cursorY > pageHeight - 90) {
      doc.addPage();
      cursorY = 44;
    }

    if (section.heading && (options.sections.length > 1 || section.heading !== options.title)) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(15, 32, 61);
      doc.text(sanitizePdfText(section.heading), marginX, cursorY);
      cursorY += 10;
    }

    const bodyRows =
      section.rows.length > 0
        ? section.rows.map((row) =>
            section.columns.map((_, idx) => sanitizePdfText(row[idx])),
          )
        : [[...section.columns.map((_, idx) => (idx === 0 ? 'No records available.' : ''))]];

    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX, bottom: 38 },
      head: [section.columns.map((c) => sanitizePdfText(c))],
      body: bodyRows,
      showHead: 'everyPage',
      styles: {
        font: 'helvetica',
        fontSize: maxCols >= 9 ? 7.5 : 8.5,
        cellPadding: 5,
        textColor: [15, 23, 42],
        lineColor: [226, 232, 240],
        lineWidth: 0.4,
        overflow: 'linebreak',
      },
      headStyles: {
        fillColor: [15, 32, 61],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      didDrawPage: () => {
        const pageNum = doc.getNumberOfPages();
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.text(
          `${options.unitName || 'NCCDesk'} — ${sanitizePdfText(options.title)}`,
          marginX,
          pageHeight - 18,
        );
        doc.text(`Page ${pageNum}`, pageWidth - marginX, pageHeight - 18, { align: 'right' });
      },
    });

    const lastAutoTable = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable;
    cursorY = (lastAutoTable?.finalY ?? cursorY) + 22;
  }

  doc.save(`${options.fileName}.pdf`);
}
