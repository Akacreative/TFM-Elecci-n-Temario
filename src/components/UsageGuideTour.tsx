import { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CheckSquare,
  CircleHelp,
  ClipboardList,
  MessageSquareText,
  Presentation,
  Sparkles,
  Star,
  type LucideIcon,
} from 'lucide-react';

interface GuideStep {
  title: string;
  description: string;
  note: string;
  Icon: LucideIcon;
}

interface UsageGuideTourProps {
  memberName: string;
  onComplete: () => void;
}

const GUIDE_STEPS: GuideStep[] = [
  {
    title: 'Bienvenido a la decisión del equipo',
    description:
      'Esta aplicación reúne las ideas de TFM, las preferencias de los tres miembros y una recomendación común. Los votos y cambios compartidos se actualizan para todo el equipo.',
    note: 'Usa «Siguiente» para conocer cada sección. La aplicación se desbloquea al terminar.',
    Icon: Sparkles,
  },
  {
    title: 'Dashboard: resultados y consenso',
    description:
      'Aquí ves el estado de las votaciones, los porcentajes, las propuestas mejor valoradas, las diferencias entre Aimane, Stalin y José, y la recomendación del equipo.',
    note: 'Pulsa una propuesta para consultar cómo se calculó su puntuación.',
    Icon: BarChart3,
  },
  {
    title: 'Preselección: expresa qué te interesa',
    description:
      'Marca las ideas que te atraen, tus favoritas o las que descartarías. Sirve para orientar la conversación antes de puntuar, pero no modifica el ranking de votos.',
    note: 'Las preferencias se comparten y puedes cambiarlas más adelante.',
    Icon: Star,
  },
  {
    title: 'Votación: puntúa y confirma',
    description:
      'Valora cada propuesta del 1 al 5 según los criterios indicados. Si das una nota extrema o marcas un veto, explica el motivo y confirma tu votación cuando la hayas revisado.',
    note: 'Cada persona vota con su propia cuenta; los votos de los demás no se pueden editar.',
    Icon: CheckSquare,
  },
  {
    title: 'Catálogo: consulta las propuestas',
    description:
      'Explora las fichas, filtra por sector o riesgo de datos, abre el detalle y, si lo necesitas, añade o edita una propuesta para el equipo.',
    note: 'Desde aquí también puedes abrir el chat general o preguntar por una idea concreta.',
    Icon: ClipboardList,
  },
  {
    title: 'Asesor IA: pregunta sobre las ideas',
    description:
      'El chat general ayuda a comparar temas y el chat de cada propuesta permite profundizar en sus datos, alcance, riesgos y posibles preguntas del tribunal.',
    note: 'La IA solo prepara un borrador si se lo pides expresamente; tú decides si lo añades al catálogo.',
    Icon: MessageSquareText,
  },
  {
    title: 'Presentación y resumen',
    description:
      'Usa «Presentación» para preparar, descargar o enviar las ideas. «Resumen 13 ene» reúne la recomendación y el estado de la decisión para compartirlo.',
    note: 'Revisa el contenido antes de enviarlo por correo o utilizarlo fuera de la aplicación.',
    Icon: Presentation,
  },
  {
    title: 'Guía UNIE y ayuda',
    description:
      'La sección «Guía UNIE» reúne calendario, normativa y referencias del TFM. Puedes volver a abrir este recorrido en cualquier momento con el botón de ayuda de la cabecera.',
    note: '¡Listo! Pulsa «Empezar a usar la app» para acceder a las secciones.',
    Icon: BookOpen,
  },
];

export function UsageGuideTour({ memberName, onComplete }: UsageGuideTourProps) {
  const [activeStep, setActiveStep] = useState(0);
  const dialogRef = useRef<HTMLDivElement>(null);
  const primaryButtonRef = useRef<HTMLButtonElement>(null);
  const step = GUIDE_STEPS[activeStep];
  const StepIcon = step.Icon;

  useEffect(() => {
    primaryButtonRef.current?.focus();
  }, [activeStep]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      return;
    }
    if (event.key !== 'Tab') return;

    const buttons = dialogRef.current?.querySelectorAll<HTMLButtonElement>(
      'button:not([disabled])'
    );
    if (!buttons?.length) return;
    const firstButton = buttons[0];
    const lastButton = buttons[buttons.length - 1];
    if (event.shiftKey && document.activeElement === firstButton) {
      event.preventDefault();
      lastButton.focus();
    } else if (!event.shiftKey && document.activeElement === lastButton) {
      event.preventDefault();
      firstButton.focus();
    }
  };

  const advance = () => {
    if (activeStep === GUIDE_STEPS.length - 1) {
      onComplete();
      return;
    }
    setActiveStep((current) => current + 1);
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-slate-950/55 p-4 backdrop-blur-sm sm:p-6">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="usage-guide-title"
        aria-describedby="usage-guide-description"
        onKeyDown={handleKeyDown}
        className="max-h-[calc(100dvh-2rem)] w-full max-w-xl overflow-y-auto overflow-x-hidden rounded-3xl border border-white/70 bg-white shadow-[0_32px_100px_-35px_rgba(15,23,42,0.65)]"
      >
        <div className="h-1.5 bg-slate-100" aria-hidden="true">
          <div
            className="h-full rounded-r-full bg-gradient-to-r from-[#7C1D30] to-[#B85C6E] transition-[width]"
            style={{ width: `${((activeStep + 1) / GUIDE_STEPS.length) * 100}%` }}
          />
        </div>
        <div className="p-6 sm:p-9">
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#FAF2F4] px-3 py-1.5 text-[11px] font-bold tracking-wide text-[#7C1D30] uppercase">
              <CircleHelp className="h-3.5 w-3.5" aria-hidden="true" />
              Manual inicial
            </span>
            <span className="text-xs font-medium text-slate-500">
              Paso {activeStep + 1} de {GUIDE_STEPS.length}
            </span>
          </div>

          <div className="mt-8 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FAF2F4] to-[#F2E2E7] text-[#7C1D30]">
            <StepIcon className="h-7 w-7" aria-hidden="true" />
          </div>
          <p className="mt-6 text-xs font-semibold tracking-[0.14em] text-[#7C1D30] uppercase">
            {activeStep === 0 ? `Hola, ${memberName}` : 'Cómo usar la aplicación'}
          </p>
          <h1
            id="usage-guide-title"
            className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl"
          >
            {step.title}
          </h1>
          <p id="usage-guide-description" className="mt-4 text-sm leading-7 text-slate-600 sm:text-base">
            {step.description}
          </p>
          <p className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-700">
            {step.note}
          </p>

          <div className="mt-8 flex items-center justify-between gap-3 border-t border-slate-100 pt-5">
            {activeStep > 0 ? (
              <button
                type="button"
                onClick={() => setActiveStep((current) => current - 1)}
                className="min-h-11 rounded-xl px-4 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7C1D30]/40"
              >
                Anterior
              </button>
            ) : (
              <span className="text-xs text-slate-400">Recorrido obligatorio</span>
            )}
            <button
              ref={primaryButtonRef}
              type="button"
              onClick={advance}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C1D30] to-[#5F1423] px-5 text-sm font-semibold text-white shadow-sm transition hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7C1D30]/50 focus-visible:ring-offset-2"
            >
              {activeStep === GUIDE_STEPS.length - 1 ? 'Empezar a usar la app' : 'Siguiente'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
