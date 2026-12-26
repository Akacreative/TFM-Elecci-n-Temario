import { BarChart3, BookOpen, CheckSquare, FileText, FolderKanban, LogOut, Presentation, Star } from 'lucide-react';
import type { ComponentType } from 'react';

export type NavTab = 'resumen' | 'preseleccion' | 'votacion' | 'catalogo' | 'guia';

interface TopBarProps {
  activeTab: NavTab;
  onChangeTab: (tab: NavTab) => void;
  onOpenProposalModal: () => void;
  onOpenPresentationModal: () => void;
  pendingCount: number;
  userName: string;
  onLogout: () => void;
}

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  mobileLabel: string;
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}> = [
  { id: 'resumen', label: 'Dashboard', mobileLabel: 'Dashboard', icon: BarChart3 },
  { id: 'preseleccion', label: 'Preselección', mobileLabel: 'Elegir', icon: Star },
  { id: 'votacion', label: 'Votación', mobileLabel: 'Votación', icon: CheckSquare },
  { id: 'catalogo', label: 'Catálogo', mobileLabel: 'Catálogo', icon: FolderKanban },
  { id: 'guia', label: 'Guía UNIE', mobileLabel: 'Guía', icon: BookOpen },
];

export function TopBar({
  activeTab,
  onChangeTab,
  onOpenProposalModal,
  onOpenPresentationModal,
  pendingCount,
  userName,
  onLogout,
}: TopBarProps) {
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-[54px] max-w-[1440px] items-center justify-between gap-3 px-4 md:h-16 md:gap-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => onChangeTab('resumen')}
            className="flex min-w-0 shrink items-baseline gap-2.5 text-left whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7C1D30]/40"
          >
            <span className="font-display truncate text-base font-semibold tracking-tight text-slate-950 sm:text-lg">
              Matriz TFM UNIE
            </span>
            <span className="hidden text-xs font-medium text-slate-500 lg:inline">
              Analítica de Negocio
            </span>
          </button>

          <nav
            aria-label="Navegación principal"
            className="hidden items-center gap-1 lg:flex lg:gap-2"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeTab(item.id)}
                  className={`relative whitespace-nowrap px-3 py-1.5 text-sm font-medium transition-colors lg:px-3.5 ${
                    isActive
                      ? 'text-[#7C1D30]'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  {item.label}
                  {item.id === 'votacion' && pendingCount > 0 && (
                    <span
                      className="ml-1.5 font-mono text-[11px] font-medium text-amber-800 tabular-nums"
                      title={`${pendingCount} ${pendingCount === 1 ? 'miembro falta' : 'miembros faltan'} por confirmar sus votos`}
                    >
                      ({pendingCount} pend.)
                    </span>
                  )}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute right-3 -bottom-[17px] left-3 h-[2px] bg-[#7C1D30] lg:right-3.5 lg:left-3.5"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onOpenPresentationModal}
              title="Crear, descargar o enviar una presentación de propuestas"
              className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7C1D30]/50 sm:px-3"
            >
              <Presentation className="h-4 w-4" aria-hidden="true" />
              <span className="hidden xl:inline">Presentación</span>
            </button>
            <button
              type="button"
              onClick={onOpenProposalModal}
              title="Ver, copiar o descargar el resumen listo para entregar el 13 de enero"
              className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-md bg-[#7C1D30] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#5F1423] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7C1D30]/50 sm:gap-2 sm:px-3.5 sm:py-2 sm:text-sm"
            >
              <FileText className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
              <span className="sm:hidden">13 ene</span>
              <span className="hidden sm:inline">Resumen 13 ene</span>
            </button>
            <span
              title={`Sesión activa: ${userName}`}
              aria-label={`Sesión activa: ${userName}`}
              className="inline-flex max-w-[88px] items-center gap-1.5 truncate rounded-full bg-[#FAF2F4] px-2 py-1 text-[11px] font-semibold text-[#7C1D30] sm:max-w-[150px] sm:px-2.5 sm:text-xs"
            >
              <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-600" aria-hidden="true" />
              <span className="truncate">{userName}</span>
            </span>
            <button
              type="button"
              onClick={onLogout}
              title={`Cerrar sesión de ${userName}`}
              aria-label={`Cerrar sesión de ${userName}`}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-slate-300 px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7C1D30]/50 sm:px-3"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span className="hidden lg:inline">Salir</span>
            </button>
          </div>
        </div>
      </header>

      <nav
        aria-label="Navegación móvil"
        className="pb-safe fixed right-0 bottom-0 left-0 z-30 grid grid-cols-5 border-t border-slate-200 bg-white/95 backdrop-blur-md lg:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeTab(item.id)}
              className={`relative flex min-h-[54px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 transition-colors active:bg-slate-100 ${
                isActive ? 'text-[#7C1D30]' : 'text-slate-500'
              }`}
              aria-current={isActive ? 'page' : undefined}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 right-5 left-5 h-[2px] rounded-b bg-[#7C1D30]"
                />
              )}
              <span className="relative inline-flex">
                <Icon className="h-[19px] w-[19px]" aria-hidden={true} />
                {item.id === 'votacion' && pendingCount > 0 && (
                  <span
                    className="absolute -top-1.5 -right-2.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-700 px-1 font-mono text-[10px] leading-none font-semibold text-white tabular-nums"
                    aria-label={`${pendingCount} pendientes`}
                  >
                    {pendingCount}
                  </span>
                )}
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
