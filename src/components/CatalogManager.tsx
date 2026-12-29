import { Fragment, useMemo, useState } from 'react';
import { AlertTriangle, ArrowDown, ArrowUp, ChevronDown, ChevronUp, Download, Edit3, FileJson, FileText, MessageSquareText, Plus, Presentation, Search, Sparkles, Trash2, X } from 'lucide-react';
import { INITIAL_IDEAS } from '../data/initialData';
import type { DataRiskLevel, IdeaChatDraft, IdeaItem } from '../types';
import { downloadTextFile } from '../utils/export';
import { IdeaDossierPanel } from './IdeaDossierPanel';
import { RiskIndicator } from './RiskIndicator';

interface CatalogManagerProps {
  ideas: IdeaItem[];
  onSaveIdea: (idea: IdeaItem, isNew: boolean) => void;
  onDeleteIdea: (id: string) => void;
  onReorderIdea: (id: string, direction: 'up' | 'down') => void;
  onImportWithAI: (text: string) => Promise<IdeaChatDraft | null>;
  onOpenDetail: (id: string) => void;
  onOpenChat: (ideaId: string | null) => void;
  onOpenPresentation: () => void;
}

type FormState = {
  id: string;
  code: string;
  title: string;
  academicTitle: string;
  sector: string;
  dataset: string;
  datasetNotes: string;
  dataRisk: DataRiskLevel;
  dataRiskReason: string;
  hypothesis: string;
  overview: string;
  problemToSolve: string;
  masterFit: string;
  curiosity: string;
  interestingQuestions: string;
  stack: string;
  kpi: string;
  roleA: string;
  roleB: string;
  roleC: string;
  limitations: string;
  planB: string;
  sharedDatasetGroup: string;
  isCustom: boolean;
  origin: IdeaItem['origin'];
  referenceScore: number | null;
  referenceLabel: string;
  recommendedShortlist: boolean;
};

function emptyForm(nextCode: string): FormState {
  return {
    id: `custom-${Date.now()}`,
    code: nextCode,
    title: '',
    academicTitle: '',
    sector: '',
    dataset: 'Pendiente de validar',
    datasetNotes: 'Pendiente de validar licencia, volumen y acceso.',
    dataRisk: 'ambar',
    dataRiskReason: 'Pendiente de validar fiabilidad y acceso real a las variables necesarias.',
    hypothesis: '',
    overview: '',
    problemToSolve: '',
    masterFit: '',
    curiosity: '',
    interestingQuestions: '',
    stack: 'Python, SQL, Power BI / Streamlit',
    kpi: '',
    roleA: 'Pipeline de datos, modelado y prototipo reproducible.',
    roleB: 'Estructura de costes, riesgo y análisis financiero.',
    roleC: 'Enfoque comercial, operación digital y decisiones de negocio.',
    limitations: 'Pendiente de validar antes de la tutoría del 13 de enero.',
    planB: 'Pendiente de validar alternativa con dataset público estable.',
    sharedDatasetGroup: '',
    isCustom: true,
    origin: 'propuesta_equipo',
    referenceScore: null,
    referenceLabel: 'Propuesta del equipo',
    recommendedShortlist: false,
  };
}

function ideaToForm(idea: IdeaItem): FormState {
  return {
    id: idea.id,
    code: idea.code,
    title: idea.title,
    academicTitle: idea.academicTitle,
    sector: idea.sector,
    dataset: idea.dataset,
    datasetNotes: idea.datasetNotes,
    dataRisk: idea.dataRisk,
    dataRiskReason: idea.dataRiskReason,
    hypothesis: idea.hypothesis,
    overview: idea.overview || '',
    problemToSolve: idea.problemToSolve || '',
    masterFit: idea.masterFit || '',
    curiosity: idea.curiosity || '',
    interestingQuestions: (idea.interestingQuestions || []).join('\n'),
    stack: idea.stack,
    kpi: idea.kpi,
    roleA: idea.roleSplit.A,
    roleB: idea.roleSplit.B,
    roleC: idea.roleSplit.C,
    limitations: idea.limitations,
    planB: idea.planB,
    sharedDatasetGroup: idea.sharedDatasetGroup || '',
    isCustom: Boolean(idea.isCustom),
    origin: idea.origin,
    referenceScore: idea.referenceScore ?? null,
    referenceLabel: idea.referenceLabel || '',
    recommendedShortlist: Boolean(idea.recommendedShortlist),
  };
}

function draftToForm(draft: IdeaChatDraft, nextCode: string): FormState {
  const base = emptyForm(nextCode);
  return {
    ...base,
    id: `custom-${crypto.randomUUID()}`,
    code: nextCode,
    title: draft.title,
    academicTitle: draft.academicTitle,
    sector: draft.sector,
    dataset: draft.dataset,
    datasetNotes: draft.datasetNotes,
    dataRisk: draft.dataRisk,
    dataRiskReason: draft.dataRiskReason,
    hypothesis: draft.hypothesis,
    overview: draft.overview,
    stack: draft.stack,
    kpi: draft.kpi,
    roleA: draft.roleSplit.A,
    roleB: draft.roleSplit.B,
    roleC: draft.roleSplit.C,
    limitations: draft.limitations,
    planB: draft.planB,
  };
}

export function CatalogManager({
  ideas,
  onSaveIdea,
  onDeleteIdea,
  onReorderIdea,
  onImportWithAI,
  onOpenDetail,
  onOpenChat,
  onOpenPresentation,
}: CatalogManagerProps) {
  const [search, setSearch] = useState('');
  const [originFilter, setOriginFilter] = useState<'all' | IdeaItem['origin']>('all');
  const [riskFilter, setRiskFilter] = useState<'all' | DataRiskLevel>('all');
  const [editing, setEditing] = useState<{ mode: 'new' | 'edit'; form: FormState } | null>(null);
  const [formError, setFormError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [aiImportOpen, setAiImportOpen] = useState(false);
  const [aiImportText, setAiImportText] = useState('');
  const [aiImportLoading, setAiImportLoading] = useState(false);
  const [aiImportError, setAiImportError] = useState('');
  const [exportOpen, setExportOpen] = useState(false);
  const [exportCopied, setExportCopied] = useState<'report' | 'json' | null>(null);
  const editingIdentityLocked = Boolean(
    editing && INITIAL_IDEAS.some((idea) => idea.id === editing.form.id)
  );

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ideas.filter((idea) => {
      if (originFilter !== 'all' && idea.origin !== originFilter) return false;
      if (riskFilter !== 'all' && idea.dataRisk !== riskFilter) return false;
      if (!q) return true;
      return (
        idea.title.toLowerCase().includes(q) ||
        idea.sector.toLowerCase().includes(q) ||
        idea.dataset.toLowerCase().includes(q) ||
        idea.code.toLowerCase().includes(q) ||
        (idea.overview?.toLowerCase().includes(q) ?? false) ||
        (idea.problemToSolve?.toLowerCase().includes(q) ?? false) ||
        (idea.curiosity?.toLowerCase().includes(q) ?? false) ||
        (idea.masterFit?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [ideas, search, originFilter, riskFilter]);

  const catalogReport = useMemo(() => {
    return [
      'CATÁLOGO DE IDEAS DE TFM · UNIE',
      `Exportado: ${new Date().toLocaleString('es-ES')}`,
      `Total: ${ideas.length} ideas`,
      '',
      ...ideas.flatMap((idea, index) => [
        `${index + 1}. #${idea.code} · ${idea.title}`,
        `Sector: ${idea.sector}`,
        `Datos: ${idea.dataset}`,
        `Hipótesis: ${idea.hypothesis}`,
        `Stack: ${idea.stack}`,
        `KPI: ${idea.kpi}`,
        `Reparto A: ${idea.roleSplit.A}`,
        `Reparto B: ${idea.roleSplit.B}`,
        `Reparto C: ${idea.roleSplit.C}`,
        `Limitaciones: ${idea.limitations}`,
        `Plan B: ${idea.planB}`,
        '',
      ]),
    ].join('\n');
  }, [ideas]);

  const catalogJson = useMemo(
    () => JSON.stringify({ program: 'Máster Universitario en Analítica de Negocio · UNIE Universidad', exportedAt: new Date().toISOString(), ideas }, null, 2),
    [ideas]
  );

  const openNew = () => {
    const nextNum = String(ideas.length + 1).padStart(2, '0');
    setFormError('');
    setEditing({ mode: 'new', form: emptyForm(nextNum) });
  };

  const openEdit = (idea: IdeaItem) => {
    setFormError('');
    setEditing({ mode: 'edit', form: ideaToForm(idea) });
  };

  const handleAiImport = async () => {
    const text = aiImportText.trim();
    if (!text) {
      setAiImportError('Pega o escribe la idea antes de pedirle a Gemini que la interprete.');
      return;
    }
    setAiImportLoading(true);
    setAiImportError('');
    try {
      const draft = await onImportWithAI(text);
      if (!draft) throw new Error('Gemini no devolvió una propuesta interpretable.');
      const nextNum = String(ideas.length + 1).padStart(2, '0');
      setEditing({ mode: 'new', form: draftToForm(draft, nextNum) });
      setAiImportOpen(false);
      setAiImportText('');
    } catch (error) {
      setAiImportError(error instanceof Error ? error.message : 'No se pudo interpretar la idea.');
    } finally {
      setAiImportLoading(false);
    }
  };

  const copyText = async (text: string, kind: 'report' | 'json') => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setExportCopied(kind);
    window.setTimeout(() => setExportCopied(null), 1800);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const f = editing.form;
    if (!f.title.trim()) {
      setFormError('El título de la propuesta es obligatorio.');
      return;
    }
    if (!f.sector.trim()) {
      setFormError('Indica el sector o dominio.');
      return;
    }
    const parsedQuestions = f.interestingQuestions
      .split('\n')
      .map((item) => item.trim())
      .filter(Boolean);
    const saved: IdeaItem = {
      id: f.id,
      code:
        INITIAL_IDEAS.find((idea) => idea.id === f.id)?.code ??
        f.code.trim() ??
        String(ideas.length + 1).padStart(2, '0'),
      title:
        INITIAL_IDEAS.find((idea) => idea.id === f.id)?.title ??
        f.title.trim(),
      academicTitle: f.academicTitle.trim() || f.title.trim(),
      sector: f.sector.trim(),
      origin: f.origin,
      recommendedShortlist: f.recommendedShortlist,
      referenceScore: f.referenceScore,
      referenceLabel: f.referenceLabel || undefined,
      dataset: f.dataset.trim() || 'Pendiente de validar',
      datasetNotes: f.datasetNotes.trim() || 'Pendiente de validar.',
      sharedDatasetGroup: f.sharedDatasetGroup.trim() || undefined,
      dataRisk: f.dataRisk,
      dataRiskReason: f.dataRiskReason.trim() || 'Pendiente de validar.',
      hypothesis: f.hypothesis.trim() || 'Pendiente de validar.',
      overview: f.overview.trim() || undefined,
      problemToSolve: f.problemToSolve.trim() || undefined,
      masterFit: f.masterFit.trim() || undefined,
      curiosity: f.curiosity.trim() || undefined,
      interestingQuestions: parsedQuestions.length > 0 ? parsedQuestions : undefined,
      stack: f.stack.trim() || 'Pendiente de validar',
      kpi: f.kpi.trim() || 'Pendiente de validar',
      roleSplit: {
        A: f.roleA.trim() || 'Pendiente de definir',
        B: f.roleB.trim() || 'Pendiente de definir',
        C: f.roleC.trim() || 'Pendiente de definir',
      },
      limitations: f.limitations.trim() || 'Pendiente de validar.',
      planB: f.planB.trim() || 'Pendiente de validar.',
      isCustom: f.isCustom,
    };
    onSaveIdea(saved, editing.mode === 'new');
    setEditing(null);
  };

  return (
    <div className="space-y-6">
      <div className="page-hero flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wider text-[#7C1D30] uppercase">
            Base de propuestas · {ideas.length} ideas
          </p>
          <h1 className="mt-1.5 font-display text-2xl font-semibold leading-tight text-slate-950 sm:text-3xl">
            Catálogo de ideas de TFM
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
            Los tres miembros pueden editar, eliminar y reordenar cualquier idea. Las propuestas nuevas se añaden al final y conservan su número.
          </p>
        </div>
        <div className="flex w-full shrink-0 flex-col gap-2 sm:w-auto sm:flex-row">
          <button
            type="button"
            onClick={() => setExportOpen(true)}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 sm:min-h-0"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Exportar catálogo
          </button>
          <button
            type="button"
            onClick={() => onOpenChat(null)}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 sm:min-h-0"
          >
            <MessageSquareText className="h-4 w-4" aria-hidden="true" />
            Chat general
          </button>
          <button
            type="button"
            onClick={() => {
              setAiImportError('');
              setAiImportOpen(true);
            }}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md border border-[#7C1D30]/30 bg-[#FAF2F4] px-4 py-2 text-sm font-semibold text-[#7C1D30] transition-colors hover:bg-[#F7E4E8] sm:min-h-0"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Añadir con IA
          </button>
          <button
            type="button"
            onClick={openNew}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C1D30] to-[#5F1423] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:brightness-110 sm:min-h-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Añadir propuesta</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por título, datos o sector..."
            className="w-full rounded-md border border-slate-300 bg-white py-2.5 pr-3 pl-9 text-base text-slate-900 placeholder:text-slate-400 focus:border-[#7C1D30] focus:ring-1 focus:ring-[#7C1D30] focus:outline-none sm:py-2 sm:text-sm"
          />
        </div>

        <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <div className="flex flex-wrap gap-1.5" aria-label="Filtrar por origen">
            {[
              { value: 'all', label: 'Todos' },
              { value: 'comparativa_14', label: 'Comparativa 14' },
              { value: 'pdf_10_ideas', label: 'PDF 10 ideas' },
              { value: 'propuesta_equipo', label: 'Del equipo' },
            ].map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={originFilter === option.value}
                onClick={() => setOriginFilter(option.value as 'all' | IdeaItem['origin'])}
                className={`min-h-10 rounded-full px-3 text-xs font-semibold ${
                  originFilter === option.value
                    ? 'bg-slate-900 text-white'
                    : 'border border-slate-200 bg-white text-slate-700'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filtrar por facilidad de datos"
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value as 'all' | DataRiskLevel)}
            className="min-h-[44px] w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-base font-medium text-slate-700 focus:border-[#7C1D30] focus:outline-none sm:min-h-0 sm:w-auto sm:text-xs"
          >
            <option value="all">Datos: Todos</option>
            <option value="verde">Verde · Fáciles y públicos</option>
            <option value="ambar">Ámbar · Requieren limpieza o cruce</option>
            <option value="rojo">Rojo · Permiso externo difícil</option>
          </select>
        </div>
      </div>

      {/* Table / Mobile Cards */}
      <div className="surface-panel overflow-hidden rounded-lg border border-slate-200 bg-white">
        {/* Mobile catalog cards */}
        <div className="divide-y divide-slate-100 md:hidden">
          {filtered.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-slate-500">
              No hay propuestas que coincidan con el filtro actual.
            </div>
          ) : (
            filtered.map((idea) => {
              const isExpanded = Boolean(expandedIds[idea.id]);
              return (
                <article key={idea.id} className="space-y-3 p-4">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-slate-700 tabular-nums">
                        #{idea.code}
                      </span>
                      <RiskIndicator level={idea.dataRisk} compact />
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenDetail(idea.id)}
                      className="mt-1.5 text-left font-display text-lg font-semibold leading-snug text-slate-950 active:text-[#7C1D30]"
                    >
                      {idea.title}
                    </button>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {idea.sector}
                      {' · '}
                      {idea.origin === 'comparativa_14'
                        ? idea.referenceLabel || 'Comparativa 14'
                        : idea.origin === 'pdf_10_ideas'
                        ? idea.referenceLabel || 'PDF 10 ideas'
                        : 'Propuesta del equipo'}
                    </p>
                    {idea.overview && (
                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600">
                        {idea.overview}
                      </p>
                    )}
                    <p className="mt-2 text-xs text-slate-700">
                      <span className="font-medium text-slate-900">Datos:</span> {idea.dataset}
                    </p>
                    {idea.sharedDatasetGroup && (
                      <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-amber-800">
                        <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>{idea.sharedDatasetGroup}</span>
                      </p>
                    )}
                  </div>

                  {isExpanded && (
                    <div className="space-y-2.5">
                      <IdeaDossierPanel idea={idea} variant="embedded" />
                      <p className="text-xs text-slate-600">
                        <span className="font-semibold text-slate-800">Plan B:</span> {idea.planB}
                      </p>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5">
                    <button
                      type="button"
                      onClick={() => onOpenChat(idea.id)}
                      className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-md border border-[#7C1D30]/25 bg-[#FAF2F4] px-3 py-1.5 text-xs font-medium text-[#7C1D30]"
                    >
                      <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" />
                      Preguntar a la IA
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleExpanded(idea.id)}
                      aria-expanded={isExpanded}
                      className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-[#7C1D30]"
                    >
                      {isExpanded ? (
                        <>
                          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Ocultar ficha</span>
                        </>
                      ) : (
                        <>
                          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Ver ficha</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(idea)}
                      className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800"
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Editar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onReorderIdea(idea.id, 'up')}
                      aria-label={`Subir ${idea.title}`}
                      className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-md border border-slate-200 text-slate-500 active:bg-slate-100"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onReorderIdea(idea.id, 'down')}
                      aria-label={`Bajar ${idea.title}`}
                      className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-md border border-slate-200 text-slate-500 active:bg-slate-100"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    {confirmDeleteId === idea.id ? (
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteIdea(idea.id);
                            setConfirmDeleteId(null);
                          }}
                          className="min-h-[42px] rounded-md bg-rose-700 px-3 py-1.5 text-xs font-medium text-white"
                        >
                          Confirmar
                        </button>
                    ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(idea.id)}
                          aria-label={`Eliminar ${idea.title}`}
                          className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-md border border-slate-200 text-slate-500 active:bg-rose-50 active:text-rose-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>

        <div className="hidden clean-scroll overflow-x-auto md:block">
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <th className="py-3 pr-3 pl-4 w-14">N.º</th>
                <th className="px-3 py-3">Idea y sector</th>
                <th className="px-3 py-3">Fuente de datos</th>
                <th className="px-3 py-3 w-48">Facilidad de datos</th>
                <th className="py-3 pr-4 pl-3 text-right w-36">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-sm text-slate-500">
                    No hay propuestas que coincidan con el filtro actual.
                  </td>
                </tr>
              ) : (
                filtered.map((idea) => {
                  const isExpanded = Boolean(expandedIds[idea.id]);
                  return (
                    <Fragment key={idea.id}>
                      <tr className="align-top transition-colors hover:bg-slate-50/80">
                        <td className="py-3.5 pr-3 pl-4 font-mono text-xs text-slate-500 tabular-nums">
                          #{idea.code}
                        </td>
                        <td className="px-3 py-3.5">
                          <button
                            type="button"
                            onClick={() => onOpenDetail(idea.id)}
                            className="text-left font-medium text-slate-950 transition-colors hover:text-[#7C1D30]"
                          >
                            {idea.title}
                          </button>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {idea.sector}
                            {' · '}
                            {idea.origin === 'comparativa_14'
                              ? idea.referenceLabel || 'Comparativa 14'
                              : idea.origin === 'pdf_10_ideas'
                              ? idea.referenceLabel || 'PDF 10 ideas'
                              : 'Propuesta del equipo'}
                          </p>
                          {idea.overview && (
                            <p className="mt-1.5 line-clamp-2 max-w-xl text-xs leading-relaxed text-slate-600">
                              {idea.overview}
                            </p>
                          )}
                          {idea.sharedDatasetGroup && (
                            <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-amber-800">
                              <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span>{idea.sharedDatasetGroup}</span>
                            </p>
                          )}
                          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
                            <button
                              type="button"
                              onClick={() => toggleExpanded(idea.id)}
                              aria-expanded={isExpanded}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#7C1D30] underline-offset-2 hover:underline"
                            >
                              {isExpanded ? (
                                <>
                                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Ocultar ficha</span>
                                </>
                              ) : (
                                <>
                                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Leer ficha completa</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenChat(idea.id)}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#7C1D30] underline-offset-2 hover:underline"
                            >
                              <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" />
                              Preguntar a la IA
                            </button>
                          </div>
                        </td>
                        <td className="px-3 py-3.5 text-xs leading-relaxed text-slate-700">
                          <p className="font-medium text-slate-800">{idea.dataset}</p>
                          <p className="mt-0.5 text-slate-500 line-clamp-2">{idea.dataRiskReason}</p>
                        </td>
                        <td className="px-3 py-3.5">
                          <RiskIndicator level={idea.dataRisk} />
                        </td>
                        <td className="py-3.5 pr-4 pl-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button type="button" onClick={() => onReorderIdea(idea.id, 'up')} aria-label={`Subir ${idea.title}`} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button type="button" onClick={() => onReorderIdea(idea.id, 'down')} aria-label={`Bajar ${idea.title}`} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEdit(idea)}
                              className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-200/70 hover:text-slate-950"
                            >
                              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Editar</span>
                            </button>
                            {confirmDeleteId === idea.id ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteIdea(idea.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="rounded-md bg-rose-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-rose-800"
                                >
                                  Confirmar
                                </button>
                            ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(idea.id)}
                                  aria-label={`Eliminar ${idea.title}`}
                                  className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-700"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                            )}
                          </div>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="bg-slate-50/40">
                          <td colSpan={5} className="px-4 py-4">
                            <IdeaDossierPanel idea={idea} variant="embedded" />
                            <div className="mt-3 flex flex-col gap-2 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between">
                              <p className="min-w-0">
                                <span className="font-semibold text-slate-800">Plan B:</span> {idea.planB}
                              </p>
                              <button
                                type="button"
                                onClick={() => onOpenDetail(idea.id)}
                                className="shrink-0 self-start font-medium text-[#7C1D30] underline-offset-2 hover:underline sm:self-auto"
                              >
                                Ver cálculo y votos →
                              </button>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {aiImportOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ai-import-title"
          onClick={() => !aiImportLoading && setAiImportOpen(false)}
        >
          <section
            className="animate-sheet-up w-full max-w-2xl rounded-t-2xl border border-slate-200 bg-white shadow-xl sm:rounded-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-4 py-4 sm:px-6">
              <div>
                <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[#7C1D30] uppercase">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Gemini interpreta la idea
                </p>
                <h2 id="ai-import-title" className="mt-1 font-display text-lg font-semibold text-slate-950">
                  Añadir una idea como venga
                </h2>
                <p className="mt-1 text-sm leading-5 text-slate-600">
                  Pega texto, notas, una descripción de chat o cualquier borrador. Gemini lo adaptará al formato del catálogo; después revisarás y aprobarás la ficha.
                </p>
              </div>
              <button type="button" onClick={() => setAiImportOpen(false)} disabled={aiImportLoading} aria-label="Cerrar" className="rounded-md p-2 text-slate-500 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </header>
            <div className="space-y-3 px-4 py-4 sm:px-6">
              {aiImportError && <p role="alert" className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-800">{aiImportError}</p>}
              <label className="block">
                <span className="text-xs font-semibold text-slate-800">Idea original, texto o notas</span>
                <textarea
                  value={aiImportText}
                  onChange={(event) => setAiImportText(event.target.value)}
                  rows={10}
                  disabled={aiImportLoading}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-base leading-6 focus:border-[#7C1D30] focus:outline-none sm:text-sm"
                  placeholder="Pega aquí la idea tal como está..."
                />
              </label>
            </div>
            <footer className="flex justify-end gap-2 border-t border-slate-200 px-4 py-3 sm:px-6">
              <button type="button" onClick={() => setAiImportOpen(false)} disabled={aiImportLoading} className="min-h-11 rounded-md border border-slate-300 px-4 text-sm font-medium text-slate-700">
                Cancelar
              </button>
              <button type="button" onClick={() => void handleAiImport()} disabled={aiImportLoading} className="inline-flex min-h-11 items-center gap-2 rounded-md bg-[#7C1D30] px-4 text-sm font-semibold text-white disabled:opacity-60">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                {aiImportLoading ? 'Interpretando con Gemini…' : 'Interpretar y preparar ficha'}
              </button>
            </footer>
          </section>
        </div>
      )}

      {exportOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="catalog-export-title"
          onClick={() => setExportOpen(false)}
        >
          <section
            className="animate-sheet-up w-full max-w-xl rounded-t-2xl border border-slate-200 bg-white shadow-xl sm:rounded-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-4 py-4 sm:px-6">
              <div>
                <p className="text-xs font-semibold tracking-wide text-[#7C1D30] uppercase">Exportar catálogo</p>
                <h2 id="catalog-export-title" className="mt-1 font-display text-lg font-semibold text-slate-950">
                  Informe, JSON o texto para otra IA
                </h2>
                <p className="mt-1 text-sm leading-5 text-slate-600">
                  Copia el catálogo completo o descarga archivos para compartirlo con otra IA.
                </p>
              </div>
              <button type="button" onClick={() => setExportOpen(false)} aria-label="Cerrar" className="rounded-md p-2 text-slate-500 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </header>
            <div className="grid gap-3 px-4 py-4 sm:grid-cols-2 sm:px-6">
              <button type="button" onClick={() => void copyText(catalogReport, 'report')} className="flex min-h-20 items-start gap-3 rounded-xl border border-slate-200 p-3 text-left hover:bg-slate-50">
                <FileText className="mt-0.5 h-5 w-5 shrink-0 text-[#7C1D30]" />
                <span><span className="block text-sm font-semibold text-slate-900">{exportCopied === 'report' ? 'Informe copiado' : 'Copiar informe'}</span><span className="mt-1 block text-xs text-slate-500">Texto legible para otra IA.</span></span>
              </button>
              <button type="button" onClick={() => void copyText(catalogJson, 'json')} className="flex min-h-20 items-start gap-3 rounded-xl border border-slate-200 p-3 text-left hover:bg-slate-50">
                <FileJson className="mt-0.5 h-5 w-5 shrink-0 text-[#7C1D30]" />
                <span><span className="block text-sm font-semibold text-slate-900">{exportCopied === 'json' ? 'JSON copiado' : 'Copiar JSON'}</span><span className="mt-1 block text-xs text-slate-500">Formato estructurado para interpretar.</span></span>
              </button>
              <button type="button" onClick={() => downloadTextFile('catalogo_tfm_unie.txt', catalogReport, 'text/plain;charset=utf-8')} className="flex min-h-20 items-start gap-3 rounded-xl border border-slate-200 p-3 text-left hover:bg-slate-50">
                <Download className="mt-0.5 h-5 w-5 shrink-0 text-[#7C1D30]" />
                <span><span className="block text-sm font-semibold text-slate-900">Descargar informe TXT</span><span className="mt-1 block text-xs text-slate-500">Texto plano editable.</span></span>
              </button>
              <button type="button" onClick={() => downloadTextFile('catalogo_tfm_unie.json', catalogJson, 'application/json;charset=utf-8')} className="flex min-h-20 items-start gap-3 rounded-xl border border-slate-200 p-3 text-left hover:bg-slate-50">
                <FileJson className="mt-0.5 h-5 w-5 shrink-0 text-[#7C1D30]" />
                <span><span className="block text-sm font-semibold text-slate-900">Descargar JSON</span><span className="mt-1 block text-xs text-slate-500">Datos completos del catálogo.</span></span>
              </button>
              <button type="button" onClick={() => { setExportOpen(false); onOpenPresentation(); }} className="flex min-h-20 items-start gap-3 rounded-xl border border-slate-200 p-3 text-left hover:bg-slate-50 sm:col-span-2">
                <Presentation className="mt-0.5 h-5 w-5 shrink-0 text-[#7C1D30]" />
                <span><span className="block text-sm font-semibold text-slate-900">Crear informe PDF visual</span><span className="mt-1 block text-xs text-slate-500">Selecciona las ideas; puedes incluir las 18.</span></span>
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Add / Edit modal */}
      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="catalog-modal-title"
        >
          <form
            onSubmit={handleSubmit}
            className="animate-sheet-up flex max-h-[92dvh] w-full max-w-3xl flex-col rounded-t-2xl border border-slate-200 bg-white shadow-xl sm:max-h-[90vh] sm:rounded-lg"
          >
            <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-slate-300 sm:hidden" aria-hidden="true" />
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5 sm:px-6 sm:py-4">
              <h2
                id="catalog-modal-title"
                className="font-display text-lg font-semibold text-slate-950 sm:text-xl"
              >
                {editing.mode === 'new' ? 'Nueva propuesta de TFM' : `Editar propuesta #${editing.form.code}`}
              </h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                aria-label="Cerrar formulario"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 sm:min-h-0 sm:min-w-0 sm:p-1.5"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 text-sm sm:px-6 sm:py-5">
              {formError && (
                <div className="rounded-md bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                  {formError}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-4">
                <label className="block sm:col-span-3">
                  <span className="text-xs font-semibold text-slate-800">Título corto *</span>
                  <input
                    type="text"
                    value={editing.form.title}
                    disabled={editingIdentityLocked}
                    onChange={(e) =>
                      setEditing({ ...editing, form: { ...editing.form, title: e.target.value } })
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-base focus:border-[#7C1D30] focus:outline-none disabled:bg-slate-100 disabled:text-slate-500 sm:text-sm"
                    placeholder="Ej. Optimización de merma y stock en cafetería urbana"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-slate-800">Código</span>
                  <input
                    type="text"
                    value={editing.form.code}
                    disabled={editingIdentityLocked}
                    onChange={(e) =>
                      setEditing({ ...editing, form: { ...editing.form, code: e.target.value } })
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-base focus:border-[#7C1D30] focus:outline-none disabled:bg-slate-100 disabled:text-slate-500 sm:text-sm"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-semibold text-slate-800">Título académico sugerido</span>
                <input
                  type="text"
                  value={editing.form.academicTitle}
                  onChange={(e) =>
                    setEditing({ ...editing, form: { ...editing.form, academicTitle: e.target.value } })
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-base focus:border-[#7C1D30] focus:outline-none sm:text-sm"
                />
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-semibold text-slate-800">Sector / Dominio *</span>
                  <input
                    type="text"
                    value={editing.form.sector}
                    onChange={(e) =>
                      setEditing({ ...editing, form: { ...editing.form, sector: e.target.value } })
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-base focus:border-[#7C1D30] focus:outline-none sm:text-sm"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-semibold text-slate-800">Semáforo de riesgo de datos</span>
                  <select
                    value={editing.form.dataRisk}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        form: { ...editing.form, dataRisk: e.target.value as DataRiskLevel },
                      })
                    }
                    className="mt-1 min-h-[44px] w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-base focus:border-[#7C1D30] focus:outline-none sm:min-h-0 sm:text-sm"
                  >
                    <option value="verde">Verde · Público y estable</option>
                    <option value="ambar">Ámbar · Requiere cruce o anonimización</option>
                    <option value="rojo">Rojo · Permiso externo crítico</option>
                  </select>
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-semibold text-slate-800">Dataset principal</span>
                  <input
                    type="text"
                    value={editing.form.dataset}
                    onChange={(e) =>
                      setEditing({ ...editing, form: { ...editing.form, dataset: e.target.value } })
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-base focus:border-[#7C1D30] focus:outline-none sm:text-sm"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-slate-800">Justificación del semáforo</span>
                  <input
                    type="text"
                    value={editing.form.dataRiskReason}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        form: { ...editing.form, dataRiskReason: e.target.value },
                      })
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-base focus:border-[#7C1D30] focus:outline-none sm:text-sm"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-semibold text-slate-800">Notas sobre licencia / origen</span>
                <input
                  type="text"
                  value={editing.form.datasetNotes}
                  onChange={(e) =>
                    setEditing({ ...editing, form: { ...editing.form, datasetNotes: e.target.value } })
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-base focus:border-[#7C1D30] focus:outline-none sm:text-sm"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-800">Hipótesis / pregunta de negocio</span>
                <textarea
                  rows={2}
                  value={editing.form.hypothesis}
                  onChange={(e) =>
                    setEditing({ ...editing, form: { ...editing.form, hypothesis: e.target.value } })
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-base focus:border-[#7C1D30] focus:outline-none sm:text-sm"
                />
              </label>

              <div className="space-y-4 rounded-md border border-slate-200 bg-slate-50/70 p-3.5 sm:p-4">
                <p className="text-xs font-semibold tracking-wide text-[#7C1D30] uppercase">
                  Ficha explicativa de la propuesta
                </p>

                <label className="block">
                  <span className="text-xs font-semibold text-slate-800">En qué consiste</span>
                  <textarea
                    rows={2}
                    value={editing.form.overview}
                    onChange={(e) =>
                      setEditing({ ...editing, form: { ...editing.form, overview: e.target.value } })
                    }
                    placeholder="Explica de forma clara qué se construye y qué se analiza..."
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-base focus:border-[#7C1D30] focus:outline-none sm:text-xs"
                  />
                </label>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="text-xs font-semibold text-slate-800">Problema a resolver</span>
                    <textarea
                      rows={2}
                      value={editing.form.problemToSolve}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          form: { ...editing.form, problemToSolve: e.target.value },
                        })
                      }
                      placeholder="Qué dolor real o decisión de negocio aborda..."
                      className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-base focus:border-[#7C1D30] focus:outline-none sm:text-xs"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-semibold text-slate-800">Adecuación al Máster UNIE</span>
                    <textarea
                      rows={2}
                      value={editing.form.masterFit}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          form: { ...editing.form, masterFit: e.target.value },
                        })
                      }
                      placeholder="Cómo encaja con la Plenaria 0, asignaturas o defensa..."
                      className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-base focus:border-[#7C1D30] focus:outline-none sm:text-xs"
                    />
                  </label>
                </div>

                <label className="block">
                  <span className="text-xs font-semibold text-slate-800">Qué es lo curioso / Diferencial</span>
                  <textarea
                    rows={2}
                    value={editing.form.curiosity}
                    onChange={(e) =>
                      setEditing({ ...editing, form: { ...editing.form, curiosity: e.target.value } })
                    }
                    placeholder="Qué ángulo original evita que parezca un trabajo trillado..."
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-base focus:border-[#7C1D30] focus:outline-none sm:text-xs"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-semibold text-slate-800">
                    Curiosidades y cuestiones interesantes (una por línea)
                  </span>
                  <textarea
                    rows={3}
                    value={editing.form.interestingQuestions}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        form: { ...editing.form, interestingQuestions: e.target.value },
                      })
                    }
                    placeholder={'¿Qué pasa si...?\n¿Por qué varía según...?\n¿Qué dato sorprendería al tribunal?'}
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-base focus:border-[#7C1D30] focus:outline-none sm:text-xs"
                  />
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-semibold text-slate-800">Stack técnico</span>
                  <input
                    type="text"
                    value={editing.form.stack}
                    onChange={(e) =>
                      setEditing({ ...editing, form: { ...editing.form, stack: e.target.value } })
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-base focus:border-[#7C1D30] focus:outline-none sm:text-sm"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-slate-800">KPI económico principal</span>
                  <input
                    type="text"
                    value={editing.form.kpi}
                    onChange={(e) =>
                      setEditing({ ...editing, form: { ...editing.form, kpi: e.target.value } })
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-base focus:border-[#7C1D30] focus:outline-none sm:text-sm"
                  />
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block">
                  <span className="text-xs font-semibold text-slate-800">Rol Miembro A</span>
                  <textarea
                    rows={2}
                    value={editing.form.roleA}
                    onChange={(e) =>
                      setEditing({ ...editing, form: { ...editing.form, roleA: e.target.value } })
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-base focus:border-[#7C1D30] focus:outline-none sm:text-xs"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-slate-800">Rol Miembro B</span>
                  <textarea
                    rows={2}
                    value={editing.form.roleB}
                    onChange={(e) =>
                      setEditing({ ...editing, form: { ...editing.form, roleB: e.target.value } })
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-base focus:border-[#7C1D30] focus:outline-none sm:text-xs"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-slate-800">Rol Miembro C</span>
                  <textarea
                    rows={2}
                    value={editing.form.roleC}
                    onChange={(e) =>
                      setEditing({ ...editing, form: { ...editing.form, roleC: e.target.value } })
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-base focus:border-[#7C1D30] focus:outline-none sm:text-xs"
                  />
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-semibold text-slate-800">Limitaciones honestas</span>
                  <textarea
                    rows={2}
                    value={editing.form.limitations}
                    onChange={(e) =>
                      setEditing({ ...editing, form: { ...editing.form, limitations: e.target.value } })
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-base focus:border-[#7C1D30] focus:outline-none sm:text-xs"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-slate-800">Plan B</span>
                  <textarea
                    rows={2}
                    value={editing.form.planB}
                    onChange={(e) =>
                      setEditing({ ...editing, form: { ...editing.form, planB: e.target.value } })
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-base focus:border-[#7C1D30] focus:outline-none sm:text-xs"
                  />
                </label>
              </div>
            </div>

            <div className="pb-safe flex flex-col-reverse gap-2 border-t border-slate-200 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-end sm:px-6 sm:py-4">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="min-h-[44px] w-full rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 sm:min-h-0 sm:w-auto"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="min-h-[44px] w-full rounded-md bg-[#7C1D30] px-4 py-2 text-sm font-medium text-white hover:bg-[#5F1423] sm:min-h-0 sm:w-auto"
              >
                Guardar propuesta
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
