import { useMemo, useState } from 'react';
import { MessageSquareText, Search, Star } from 'lucide-react';
import { TEAM_PROFILES } from '../data/initialData';
import type {
  IdeaItem,
  MemberId,
  PreselectionStatus,
  PreselectionsState,
} from '../types';
import { RiskIndicator } from './RiskIndicator';

interface PreselectionSheetProps {
  ideas: IdeaItem[];
  preselections: PreselectionsState;
  activeVoter: MemberId;
  onUpdate: (
    ideaId: string,
    status: PreselectionStatus,
    favorita: boolean
  ) => void;
  onOpenDetail: (ideaId: string) => void;
  onOpenChat: (ideaId: string | null) => void;
}

const STATUS_OPTIONS: Array<{
  value: PreselectionStatus;
  label: string;
  selectedClass: string;
}> = [
  { value: 'atrae', label: 'Me atrae', selectedClass: 'bg-emerald-700 text-white' },
  { value: 'neutral', label: 'Neutral', selectedClass: 'bg-slate-800 text-white' },
  { value: 'descartada', label: 'Descartada', selectedClass: 'bg-rose-700 text-white' },
];

const DEFAULT_SELECTION = { status: 'neutral' as const, favorita: false };

export function PreselectionSheet({
  ideas,
  preselections,
  activeVoter,
  onUpdate,
  onOpenDetail,
  onOpenChat,
}: PreselectionSheetProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<
    'all' | 'atrae' | 'favoritas' | 'descartadas'
  >('all');

  const memberSelections = preselections[activeVoter] ?? {};
  const stats = useMemo(() => {
    let attracted = 0;
    let favorites = 0;
    let discarded = 0;
    let selectedByGroup = 0;
    for (const idea of ideas) {
      const ownSelection = memberSelections[idea.id] ?? DEFAULT_SELECTION;
      if (ownSelection.status === 'atrae') attracted += 1;
      if (ownSelection.status === 'descartada') discarded += 1;
      if (ownSelection.favorita) favorites += 1;
      if (
        TEAM_PROFILES.some(
          (profile) =>
            preselections[profile.id]?.[idea.id]?.status === 'atrae' ||
            preselections[profile.id]?.[idea.id]?.favorita
        )
      ) {
        selectedByGroup += 1;
      }
    }
    return { attracted, favorites, discarded, selectedByGroup };
  }, [ideas, memberSelections, preselections]);

  const filteredIdeas = useMemo(() => {
    const query = search.trim().toLowerCase();
    return ideas.filter((idea) => {
      const selection = memberSelections[idea.id] ?? DEFAULT_SELECTION;
      if (filter === 'atrae' && selection.status !== 'atrae') return false;
      if (filter === 'favoritas' && !selection.favorita) return false;
      if (filter === 'descartadas' && selection.status !== 'descartada') return false;
      return (
        !query ||
        idea.title.toLowerCase().includes(query) ||
        idea.sector.toLowerCase().includes(query) ||
        idea.dataset.toLowerCase().includes(query) ||
        idea.code.toLowerCase().includes(query)
      );
    });
  }, [ideas, memberSelections, filter, search]);

  const toggleFavorite = (idea: IdeaItem) => {
    const selection = memberSelections[idea.id] ?? DEFAULT_SELECTION;
    if (!selection.favorita && stats.favorites >= 2) return;
    onUpdate(
      idea.id,
      selection.status === 'neutral' ? 'atrae' : selection.status,
      !selection.favorita
    );
  };

  const updateStatus = (idea: IdeaItem, status: PreselectionStatus) => {
    const selection = memberSelections[idea.id] ?? DEFAULT_SELECTION;
    if (
      status === 'atrae' &&
      selection.status !== 'atrae' &&
      stats.attracted >= 6
    ) {
      return;
    }
    onUpdate(idea.id, status, selection.favorita);
  };

  const activeProfile =
    TEAM_PROFILES.find((profile) => profile.id === activeVoter) ?? TEAM_PROFILES[0];

  return (
    <div className="space-y-6">
      <section className="page-hero flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wider text-[#7C1D30] uppercase">
            Paso previo a la votación · Compartido en tiempo real
          </p>
          <h1 className="mt-1.5 font-display text-2xl font-semibold text-slate-950 sm:text-3xl">
            Preselección de propuestas
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-slate-600">
            Indica qué temas te atraen, cuáles descartarías y hasta dos favoritos.
            Estas preferencias ayudan a conversar, pero no cambian las puntuaciones
            ni el ranking MCDA.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOpenChat(null)}
          className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C1D30] to-[#5F1423] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:brightness-110"
        >
          <MessageSquareText className="h-4 w-4" aria-hidden="true" />
          Chat general de ideas
        </button>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Perfil activo', value: activeProfile.shortLabel },
          { label: 'Me atraen', value: `${stats.attracted} · hasta 6` },
          { label: 'Favoritas', value: `${stats.favorites} · hasta 2` },
          { label: 'En shortlist del equipo', value: `${stats.selectedByGroup} / ${ideas.length}` },
        ].map(({ label, value }) => (
          <article key={label} className="surface-panel rounded-lg border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">{label}</p>
            <p className="mt-1 font-mono text-lg font-semibold text-slate-950 tabular-nums">
              {value}
            </p>
          </article>
        ))}
      </section>

      <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar propuesta..."
            className="w-full rounded-md border border-slate-300 bg-white py-2.5 pr-3 pl-9 text-sm focus:border-[#7C1D30] focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'all', label: `Todas (${ideas.length})` },
            { id: 'atrae', label: `Me atraen (${stats.attracted})` },
            { id: 'favoritas', label: `Favoritas (${stats.favorites})` },
            { id: 'descartadas', label: `Descartadas (${stats.discarded})` },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id as typeof filter)}
              className={`min-h-[38px] rounded-md px-3 py-1.5 text-xs font-medium ${
                filter === item.id
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </section>

      <section className="grid gap-3 lg:grid-cols-2">
        {filteredIdeas.length === 0 ? (
          <p className="rounded-lg border border-slate-200 bg-white px-5 py-8 text-center text-sm text-slate-500 lg:col-span-2">
            No hay propuestas en este filtro.
          </p>
        ) : (
          filteredIdeas.map((idea) => {
            const selection = memberSelections[idea.id] ?? DEFAULT_SELECTION;
            const otherMembers = TEAM_PROFILES.filter(
              (profile) =>
                profile.id !== activeVoter &&
                (preselections[profile.id]?.[idea.id]?.status === 'atrae' ||
                  preselections[profile.id]?.[idea.id]?.favorita)
            );
            return (
              <article
                key={idea.id}
                className={`rounded-2xl border bg-white p-4 shadow-sm ${
                  selection.favorita
                    ? 'border-[#7C1D30]/50'
                    : 'border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                      <span className="font-mono font-semibold">#{idea.code}</span>
                      <span>{idea.sector}</span>
                      <RiskIndicator level={idea.dataRisk} compact />
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenDetail(idea.id)}
                      className="mt-2 text-left font-display text-base font-semibold leading-snug text-slate-950 hover:text-[#7C1D30]"
                    >
                      {idea.title}
                    </button>
                    <p className="mt-1 text-xs leading-5 text-slate-600">
                      {idea.overview || idea.dataset}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleFavorite(idea)}
                    aria-pressed={selection.favorita}
                    aria-label={
                      selection.favorita
                        ? `Quitar ${idea.title} de favoritas`
                        : `Marcar ${idea.title} como favorita`
                    }
                    title={stats.favorites >= 2 && !selection.favorita
                      ? 'Puedes marcar hasta 2 favoritas'
                      : 'Marcar como una de tus dos favoritas'}
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border ${
                      selection.favorita
                        ? 'border-[#7C1D30] bg-[#7C1D30] text-white'
                        : 'border-slate-300 bg-white text-slate-500 hover:text-[#7C1D30]'
                    }`}
                  >
                    <Star className="h-4 w-4" fill={selection.favorita ? 'currentColor' : 'none'} />
                  </button>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-1.5 rounded-md bg-slate-50 p-1">
                  {STATUS_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={selection.status === option.value}
                      onClick={() => updateStatus(idea, option.value)}
                      className={`min-h-9 rounded px-2 py-1.5 text-xs font-medium ${
                        selection.status === option.value
                          ? option.selectedClass
                          : 'text-slate-600 hover:bg-white'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
                {(otherMembers.length > 0 || idea.isCustom) && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500">
                    <span>
                      {otherMembers.length > 0
                        ? `También atrae a: ${otherMembers.map((profile) => profile.shortLabel).join(', ')}`
                        : 'Aún sin preferencias de otros miembros'}
                    </span>
                    {idea.isCustom && <span>Idea propuesta por el equipo</span>}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => onOpenChat(idea.id)}
                  className="mt-3 inline-flex min-h-9 items-center gap-1.5 text-xs font-medium text-[#7C1D30] hover:underline"
                >
                  <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" />
                  Conversar sobre esta idea
                </button>
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
