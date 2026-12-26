import { BarChart3, BookOpen, CircleHelp, ClipboardCopy, FileText, FolderKanban, LogOut } from 'lucide-react';
import type { ComponentType } from 'react';

export type NavTab = 'turno' | 'catalogo' | 'guia';

interface TopBarProps {
  activeTab: NavTab;
  onChangeTab: (tab: NavTab) => void;
  onOpenProposalModal: () => void;
  onCopyTutorSummary: () => void;
  onExportOwnVotes: () => void;
  onOpenUsageGuide: () => void;
  userName: string;
  onLogout: () => void;
}

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  mobileLabel: string;
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}> = [
  { id: 'turno', label: 'Tu turno', mobileLabel: 'Tu turno', icon: BarChart3 },
  { id: 'catalogo', label: 'Catálogo', mobileLabel: 'Catálogo', icon: FolderKanban },
  { id: 'guia', label: 'Guía UNIE', mobileLabel: 'Guía', icon: BookOpen },
];

export function TopBar({
  activeTab,
  onChangeTab,
  onOpenProposalModal,
  onCopyTutorSummary,
  onExportOwnVotes,
  onOpenUsageGuide,
  userName,
  onLogout,
}: TopBarProps) {
  return (
    <>
      <header className="sticky top-0 z-40 border-b border-white/70 bg-white/85 shadow-[0_8px_32px_-28px_rgba(15,23,42,0.45)] backdrop-blur-xl">
        <div className="mx-auto flex h-[64px] max-w-[1600px] items-center justify-between gap-3 px-3 sm:h-[72px] sm:gap-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => onChangeTab('turno')}
            aria-label="Matriz TFM UNIE: ir a tu turno"
            className="flex min-w-0 shrink-0 items-center gap-2.5 rounded-xl text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7C1D30]/40"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#8B2945] to-[#5F1423] text-white shadow-[0_6px_14px_-8px_rgba(95,20,35,0.8)]">
              <BarChart3 className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="hidden min-w-0 flex-col leading-tight sm:flex">
              <span className="truncate text-sm font-bold tracking-tight text-slate-950 sm:text-base">
                Matriz TFM UNIE
              </span>
              <span className="hidden text-[10px] font-semibold tracking-[0.12em] text-slate-500 uppercase sm:inline">
                Analítica de negocio
              </span>
            </span>
          </button>

          <nav
            aria-label="Navegación principal"
            className="hidden items-center gap-0.5 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-1 xl:flex"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeTab(item.id)}
                  className={`relative inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 text-xs font-semibold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7C1D30]/40 2xl:px-3 ${
                    isActive
                      ? 'bg-white text-[#7C1D30] shadow-sm ring-1 ring-slate-200/80'
                      : 'text-slate-600 hover:bg-white/70 hover:text-slate-950'
                  }`}
                  aria-current={isActive ? 'page' : undefined}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden={true} />
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={onOpenUsageGuide}
              title="Abrir el manual de uso"
              aria-label="Abrir el manual de uso"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:border-[#7C1D30]/30 hover:bg-[#FAF2F4] hover:text-[#7C1D30] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7C1D30]/50 sm:h-10 sm:w-10"
            >
              <CircleHelp className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onExportOwnVotes}
              title="Descargar tus votos en una tabla CSV compatible con Excel"
              aria-label="Descargar mis votos en Excel"
              className="inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7C1D30]/50 sm:px-3"
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              <span className="hidden 2xl:inline">Votos Excel</span>
            </button>
            <button
              type="button"
              onClick={onCopyTutorSummary}
              title="Copiar un resumen en texto plano para el tutor"
              className="inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 sm:px-3"
            >
              <ClipboardCopy className="h-4 w-4" aria-hidden="true" />
              <span className="hidden 2xl:inline">Copiar resumen para el tutor</span>
              <span className="hidden sm:inline 2xl:hidden">Copiar resumen</span>
            </button>
            <button
              type="button"
              onClick={onOpenProposalModal}
              title="Ver, copiar o descargar el resumen listo para entregar el 13 de enero"
              className="inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#7C1D30] to-[#5F1423] px-3 text-xs font-semibold text-white shadow-[0_8px_18px_-12px_rgba(95,20,35,0.9)] transition hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7C1D30]/50 sm:gap-2 sm:px-3.5 sm:text-sm"
            >
              <FileText className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
              <span className="sm:hidden">13 ene</span>
              <span className="hidden 2xl:inline">Resumen 13 ene</span>
              <span className="hidden sm:inline 2xl:hidden">Resumen</span>
            </button>
            <span
              title={`Sesión activa: ${userName}`}
              aria-label={`Sesión activa: ${userName}`}
              className="inline-flex max-w-[30px] items-center gap-1.5 truncate rounded-xl border border-emerald-100 bg-emerald-50/80 px-2 py-2 text-[11px] font-semibold text-slate-700 sm:max-w-[110px] sm:px-2.5 sm:text-xs 2xl:max-w-[150px]"
            >
              <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500 ring-2 ring-emerald-100" aria-hidden="true" />
              <span className="hidden truncate sm:inline">{userName}</span>
            </span>
            <button
              type="button"
              onClick={onLogout}
              title={`Cerrar sesión de ${userName}`}
              aria-label={`Cerrar sesión de ${userName}`}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7C1D30]/50 sm:h-10 sm:w-10"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <nav
        aria-label="Navegación móvil"
        className="pb-safe fixed right-3 bottom-2 left-3 z-30 mx-auto grid max-w-[480px] grid-cols-3 rounded-2xl border border-slate-200/90 bg-white/95 px-1.5 pt-1.5 shadow-[0_16px_40px_-18px_rgba(15,23,42,0.28)] backdrop-blur-xl xl:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeTab(item.id)}
              className={`relative flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 transition-colors active:bg-slate-100 ${
                isActive ? 'bg-[#FAF2F4] text-[#7C1D30]' : 'text-slate-500 hover:bg-slate-50'
              }`}
              aria-current={isActive ? 'page' : undefined}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-1 right-5 left-5 h-0.5 rounded-full bg-[#7C1D30]"
                />
              )}
              <span className="relative inline-flex">
                <Icon className="h-[19px] w-[19px]" aria-hidden={true} />
              </span>
              <span className="text-[11px] leading-tight font-medium">
                {item.mobileLabel}
              </span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
