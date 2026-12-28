import { useState } from 'react';
import { FileSpreadsheet, FileText } from 'lucide-react';
import { useToast } from '@/contexts/ToastContext';
import { DocumentExportOptions, exportToExcel, exportToPdf } from '@/lib/exportDocuments';
import { Button } from '@/components/ui/button';

interface ExportButtonsProps {
  getOptions: () => DocumentExportOptions;
  disabled?: boolean;
  size?: 'sm' | 'default';
  pdfLabel?: string;
  excelLabel?: string;
}

export function ExportButtons({
  getOptions,
  disabled = false,
  size = 'sm',
  pdfLabel = 'Export PDF',
  excelLabel = 'Export Excel',
}: ExportButtonsProps) {
  const toast = useToast();
  const [busyType, setBusyType] = useState<'pdf' | 'excel' | null>(null);

  const handleExport = async (type: 'pdf' | 'excel') => {
    setBusyType(type);
    try {
      const options = getOptions();
      if (type === 'pdf') {
        await exportToPdf(options);
      } else {
        await exportToExcel(options);
      }
      toast.success(`Downloaded ${options.fileName}.${type === 'pdf' ? 'pdf' : 'xlsx'}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to generate document export.');
    } finally {
      setBusyType(null);
    }
  };

  return (
    <div className="no-print inline-flex flex-wrap items-center gap-2">
      <Button
        type="button"
        size={size}
        variant="outline"
        disabled={disabled || busyType !== null}
        onClick={() => void handleExport('pdf')}
      >
        <FileText className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
        <span>{busyType === 'pdf' ? 'Generating PDF...' : pdfLabel}</span>
      </Button>
      <Button
        type="button"
        size={size}
        variant="outline"
        disabled={disabled || busyType !== null}
        onClick={() => void handleExport('excel')}
      >
        <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
        <span>{busyType === 'excel' ? 'Generating Excel...' : excelLabel}</span>
      </Button>
    </div>
  );
}
