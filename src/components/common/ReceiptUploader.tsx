import { useRef, useState } from 'react';
import { Camera, Loader2, Trash2, ZoomIn, X } from 'lucide-react';
import { useModalBehavior } from '../../hooks/useModalBehavior';
import { compressImageFile } from '../../utils/imageCompression';

interface ReceiptUploaderProps {
  value?: string;
  onChange: (dataUrl: string | undefined) => void;
  label?: string;
  loading?: boolean;
}

export function ReceiptUploader({
  value,
  onChange,
  label = 'Receipt Photo (Optional)',
  loading = false,
}: ReceiptUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useModalBehavior(previewOpen, () => setPreviewOpen(false));

  const handleFile = async (file?: File) => {
    if (!file) return;
    setError(null);
    setCompressing(true);
    try {
      const compressed = await compressImageFile(file, 800, 0.72);
      onChange(compressed);
    } catch {
      setError('Could not process image. Please try another photo.');
    } finally {
      setCompressing(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div>
      <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
        {label}
      </label>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />

      {!value ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={compressing || loading}
          className="w-full flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 py-2.5 px-3 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-emerald-500 transition-colors disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-emerald-500" />
              Loading saved receipt...
            </>
          ) : compressing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-emerald-500" />
              Compressing receipt...
            </>
          ) : (
            <>
              <Camera className="w-4 h-4 text-emerald-500" />
              Attach or Snap Receipt Photo
            </>
          )}
        </button>
      ) : (
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 p-2">
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="relative w-14 h-14 rounded-lg overflow-hidden shrink-0 border border-slate-200 dark:border-slate-700 group"
          >
            <img src={value} alt="Receipt" className="w-full h-full object-cover" />
            <span className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
              <ZoomIn className="w-4 h-4 text-white" />
            </span>
          </button>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate">
              Compressed Receipt Ready
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              ~{Math.round((value.length * 3) / 4 / 1024)} KB • Tap photo to view
            </p>
          </div>
          <button
            type="button"
            onClick={() => onChange(undefined)}
            className="p-2 rounded-lg text-rose-500 hover:bg-rose-500/10"
            aria-label="Remove receipt photo"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      )}

      {error && <p className="mt-1 text-xs text-rose-500">{error}</p>}

      {previewOpen && value && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
          onClick={() => setPreviewOpen(false)}
        >
          <button
            type="button"
            className="absolute top-4 right-4 p-2 rounded-full bg-white/10 text-white"
            onClick={() => setPreviewOpen(false)}
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={value}
            alt="Receipt Preview"
            className="max-h-[85vh] max-w-full rounded-xl shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
