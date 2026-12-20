// Real PDF Export Modal: separate Digital Reading PDF and Print-Ready Press PDF downloads,
// showing live preflight print specs (trim size, bleed, margins, color profile, crop marks).
import { useState } from 'react';
import { downloadPdfBlob, exportPublicationPdf } from '../../utils/editorialPdf.js';
import { PRINT_PAGE_DIMENSIONS_MM } from '../../utils/editorialTemplates.js';
import Button from '../ui/Button.jsx';
import ErrorMessage from '../ui/ErrorMessage.jsx';
import Modal from '../ui/Modal.jsx';

export default function PdfExportModal({ open, onClose, publication }) {
  const [busyMode, setBusyMode] = useState(null); // 'digital' | 'print' | null
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState('');
  const [lastExport, setLastExport] = useState(null);

  const spec = publication?.printSpec || {};
  const dim = PRINT_PAGE_DIMENSIONS_MM[spec.pageSize] || PRINT_PAGE_DIMENSIONS_MM.ArtBook;

  async function runExport(mode) {
    setBusyMode(mode);
    setError('');
    setLastExport(null);
    setProgress({ current: 0, total: publication.pages?.length || 1 });
    try {
      const result = await exportPublicationPdf(publication, {
        mode,
        onProgress: (p) => setProgress(p),
      });
      downloadPdfBlob(result.blob, result.filename);
      setLastExport({
        filename: result.filename,
        sizeKb: Math.max(1, Math.round(result.byteLength / 1024)),
        pageCount: result.pageCount,
      });
    } catch (err) {
      setError(err?.message || 'PDF export failed. Please try again.');
    } finally {
      setBusyMode(null);
      setProgress(null);
    }
  }

  return (
    <Modal open={open} onClose={() => !busyMode && onClose()} title="Export Publication PDF">
      <div className="space-y-5">
        <p className="text-sm text-ink-soft">
          Generate a real, multi-page PDF directly from your current layout and embedded artwork
          plates.
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          {/* Digital Reading PDF */}
          <div className="flex flex-col rounded-xl border border-ink/15 bg-cream/70 p-4">
            <p className="text-[10px] font-medium tracking-[0.22em] text-antique-gold uppercase">
              Screen Edition
            </p>
            <h3 className="mt-1 font-serif text-xl text-ink">Digital Reading PDF</h3>
            <p className="mt-1.5 flex-1 text-xs leading-relaxed text-ink-soft">
              sRGB color profile, clean trim edges without bleed or crop marks, and balanced image
              compression for tablets, desktops, and sharing.
            </p>
            <dl className="mt-3 space-y-1 border-t border-ink/10 pt-2.5 text-[11px] text-ink-soft">
              <div className="flex justify-between">
                <dt>Format</dt>
                <dd className="font-medium text-ink">{dim.label}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Color</dt>
                <dd className="font-medium text-ink">sRGB Digital</dd>
              </div>
              <div className="flex justify-between">
                <dt>Bleed / Marks</dt>
                <dd className="font-medium text-ink">None</dd>
              </div>
            </dl>
            <Button
              variant="secondary"
              size="sm"
              className="mt-4 w-full"
              loading={busyMode === 'digital'}
              disabled={Boolean(busyMode)}
              onClick={() => runExport('digital')}
            >
              Download Digital PDF
            </Button>
          </div>

          {/* Print-Ready Press PDF */}
          <div className="flex flex-col rounded-xl border border-ink/25 bg-sand/40 p-4">
            <p className="text-[10px] font-medium tracking-[0.22em] text-ink uppercase">
              Press Production
            </p>
            <h3 className="mt-1 font-serif text-xl text-ink">Print-Ready PDF</h3>
            <p className="mt-1.5 flex-1 text-xs leading-relaxed text-ink-soft">
              Includes physical trim &amp; bleed boxes, corner crop marks, press slug metadata,
              high-resolution plates, and CMYK vector color operators.
            </p>
            <dl className="mt-3 space-y-1 border-t border-ink/10 pt-2.5 text-[11px] text-ink-soft">
              <div className="flex justify-between">
                <dt>Trim Size</dt>
                <dd className="font-medium text-ink">{dim.label}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Bleed / Margin</dt>
                <dd className="font-medium text-ink">
                  {spec.bleedMm ?? 3} mm / {spec.marginMm ?? 18} mm
                </dd>
              </div>
              <div className="flex justify-between">
                <dt>Profile</dt>
                <dd className="font-medium text-ink">{spec.colorProfile || 'CMYK-FOGRA39'}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Crop Marks</dt>
                <dd className="font-medium text-ink">
                  {spec.cropMarks !== false ? 'Included' : 'Off'}
                </dd>
              </div>
            </dl>
            <Button
              size="sm"
              className="mt-4 w-full"
              loading={busyMode === 'print'}
              disabled={Boolean(busyMode)}
              onClick={() => runExport('print')}
            >
              Download Print-Ready PDF
            </Button>
          </div>
        </div>

        {progress && (
          <div role="status" className="rounded-lg border border-ink/15 bg-ivory px-4 py-3 text-xs text-ink">
            Composing page {progress.current} of {progress.total}
            {progress.label ? ` — ${progress.label}` : ''}…
          </div>
        )}

        {lastExport && (
          <p role="status" className="text-xs font-medium text-olive">
            Downloaded {lastExport.filename} ({lastExport.pageCount} pages, {lastExport.sizeKb} KB).
          </p>
        )}

        <ErrorMessage message={error} />
      </div>
    </Modal>
  );
}
