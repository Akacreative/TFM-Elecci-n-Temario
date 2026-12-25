import { useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';
import type {
  DiagnosisResponse,
  MemberId,
  ScoredIdea,
  Weights,
} from '../types';
import { downloadTextFile, generateProposalMarkdown } from '../utils/export';

interface ProposalExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  ranked: ScoredIdea[];
  weights: Weights;
  useZScore: boolean;
  memberConfirmed: Record<MemberId, boolean>;
  diagnosis: DiagnosisResponse | null;
}

export function ProposalExportModal({
  isOpen,
  onClose,
  ranked,
  weights,
  useZScore,
  memberConfirmed,
  diagnosis,
}: ProposalExportModalProps) {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const markdown = generateProposalMarkdown({
    ranked,
    weights,
    useZScore,
    memberConfirmed,
    diagnosis,
  });

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = markdown;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownload = () => {
    downloadTextFile(
      'propuesta_tfm_unie_13_enero_2027.md',
      markdown,
      'text/markdown;charset=utf-8'
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="proposal-modal-title"
      onClick={onClose}
    >
      <div
        className="animate-sheet-up flex max-h-[92dvh] w-full max-w-3xl flex-col rounded-t-2xl border border-slate-200 bg-white shadow-xl sm:max-h-[88vh] sm:rounded-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-slate-300 sm:hidden"
          aria-hidden="true"
        />
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 py-3.5 sm:gap-4 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <h2
              id="proposal-modal-title"
              className="font-display text-lg font-semibold leading-snug text-slate-950 sm:text-xl"
            >
              Resumen listo para el 13 de enero
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
              Texto preparado para copiar y pegar en un correo a José Luis Matarranz o en vuestro documento de grupo.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="-mr-1.5 -mt-1 flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 sm:mr-0 sm:mt-0 sm:min-h-0 sm:min-w-0 sm:p-1.5"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto bg-slate-50 px-4 py-3.5 sm:px-6 sm:py-4">
          <pre className="whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed text-slate-800 sm:text-xs">
            {markdown}
          </pre>
        </div>

        <div className="pb-safe flex flex-col items-stretch gap-3 border-t border-slate-200 bg-white px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-4">
          <span className="text-xs text-slate-500">
            Incluye quién ha confirmado, la importancia de cada criterio, las 3 mejores ideas y las fechas clave.
          </span>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0 sm:items-center">
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 sm:min-h-0"
            >
              <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">Descargar</span>
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-[#7C1D30] px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-[#5F1423] sm:min-h-0"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">¡Copiado!</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">Copiar texto</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
