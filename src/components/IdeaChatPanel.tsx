import { useEffect, useRef, useState } from 'react';
import { LoaderCircle, MessageSquareText, Send, Sparkles, X } from 'lucide-react';
import type { IdeaChatDraft, IdeaItem } from '../types';

interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

interface IdeaChatPanelProps {
  isOpen: boolean;
  idea: IdeaItem | null;
  onClose: () => void;
  onSendMessage: (
    message: string,
    history: ChatTurn[]
  ) => Promise<{ answer: string; ideaDraft: IdeaChatDraft | null }>;
  onAddDraft: (draft: IdeaChatDraft) => void;
}

export function IdeaChatPanel({
  isOpen,
  idea,
  onClose,
  onSendMessage,
  onAddDraft,
}: IdeaChatPanelProps) {
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [message, setMessage] = useState('');
  const [draft, setDraft] = useState<IdeaChatDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [isOpen, turns, isSending]);

  useEffect(() => {
    setTurns([]);
    setDraft(null);
    setError(null);
  }, [idea?.id]);

  if (!isOpen) return null;

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    const cleanMessage = message.trim();
    if (!cleanMessage || isSending) return;
    const userTurn: ChatTurn = { role: 'user', content: cleanMessage };
    const nextTurns = [...turns, userTurn];
    setTurns(nextTurns);
    setMessage('');
    setError(null);
    setIsSending(true);
    try {
      const response = await onSendMessage(cleanMessage, turns.slice(-8));
      setTurns([...nextTurns, { role: 'assistant', content: response.answer }]);
      setDraft(response.ideaDraft);
    } catch (sendError) {
      setError(
        sendError instanceof Error
          ? sendError.message
          : 'No se pudo enviar el mensaje.'
      );
      setTurns(turns);
      setMessage(cleanMessage);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="idea-chat-title"
      onClick={onClose}
    >
      <section
        className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-xl sm:max-h-[86vh] sm:rounded-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-4 py-4 sm:px-6">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[#7C1D30] uppercase">
              <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" />
              Asesor de ideas · solo texto
            </p>
            <h2 id="idea-chat-title" className="mt-1 font-display text-lg font-semibold text-slate-950">
              {idea ? `Conversación: ${idea.title}` : 'Chat general de ideas'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar chat"
            className="rounded-md p-2 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>

        <div className="min-h-48 flex-1 space-y-3 overflow-y-auto bg-slate-50 px-4 py-4 sm:px-6">
          {turns.length === 0 && (
            <p className="max-w-lg rounded-lg border border-slate-200 bg-white p-3 text-sm leading-6 text-slate-600">
              Pregunta sobre el tema, los datos, el alcance o cómo comparar alternativas.
              Para preparar una propuesta nueva, pídeme explícitamente un borrador; podrás
              revisarlo antes de añadirlo al catálogo.
            </p>
          )}
          {turns.map((turn, index) => (
            <div
              key={`${index}-${turn.role}`}
              className={`max-w-[90%] whitespace-pre-wrap rounded-lg px-3.5 py-2.5 text-sm leading-6 ${
                turn.role === 'user'
                  ? 'ml-auto bg-[#7C1D30] text-white'
                  : 'border border-slate-200 bg-white text-slate-800'
              }`}
            >
              {turn.content}
            </div>
          ))}
          {isSending && (
            <p className="flex items-center gap-2 text-xs text-slate-500" role="status">
              <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
              Preparando respuesta…
            </p>
          )}
          {error && <p className="rounded-md bg-rose-50 p-3 text-sm text-rose-800" role="alert">{error}</p>}
          {draft && (
            <article className="rounded-lg border border-amber-300 bg-amber-50 p-4">
              <p className="flex items-center gap-2 text-xs font-semibold text-amber-900">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Borrador pendiente de tu revisión
              </p>
              <h3 className="mt-2 font-semibold text-slate-950">{draft.title}</h3>
              <p className="mt-1 text-sm text-slate-700">{draft.academicTitle}</p>
              <p className="mt-2 text-xs leading-5 text-slate-600">{draft.overview}</p>
              <p className="mt-2 text-xs text-slate-600">
                Datos: {draft.dataset} · Riesgo: {draft.dataRisk}
              </p>
              <button
                type="button"
                onClick={() => {
                  onAddDraft(draft);
                  setDraft(null);
                  setTurns([]);
                  onClose();
                }}
                className="mt-3 min-h-10 rounded-md bg-[#7C1D30] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#5F1423]"
              >
                Revisado: añadir al catálogo
              </button>
            </article>
          )}
          <div ref={bottomRef} />
        </div>

        <form onSubmit={send} className="flex items-end gap-2 border-t border-slate-200 bg-white p-3 sm:p-4">
          <textarea
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            maxLength={1500}
            rows={2}
            aria-label="Mensaje para el asesor"
            placeholder="Escribe tu pregunta…"
            className="min-h-11 flex-1 resize-y rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-[#7C1D30] focus:outline-none"
          />
          <button
            type="submit"
            disabled={isSending || !message.trim()}
            className="inline-flex min-h-11 items-center gap-2 rounded-md bg-[#7C1D30] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#5F1423] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Enviar</span>
          </button>
        </form>
      </section>
    </div>
  );
}
