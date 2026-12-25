import { AlertTriangle, CheckCircle2, OctagonAlert } from 'lucide-react';
import type { DataRiskLevel } from '../types';

interface RiskIndicatorProps {
  level: DataRiskLevel;
  compact?: boolean;
}

const RISK_CONFIG: Record<
  DataRiskLevel,
  {
    label: string;
    shortLabel: string;
    description: string;
    textClass: string;
    icon: typeof CheckCircle2;
  }
> = {
  verde: {
    label: 'Verde · Datos públicos fáciles',
    shortLabel: 'Fácil',
    description: 'Datos públicos, gratuitos y listos para descargar sin permisos especiales.',
    textClass: 'text-emerald-800',
    icon: CheckCircle2,
  },
  ambar: {
    label: 'Ámbar · Requiere limpieza o cruce',
    shortLabel: 'Medio',
    description: 'Hay que combinar varias fuentes, limpiar datos o quitar información personal.',
    textClass: 'text-amber-800',
    icon: AlertTriangle,
  },
  rojo: {
    label: 'Rojo · Permiso externo difícil',
    shortLabel: 'Difícil',
    description: 'Depende de un permiso externo o datos privados que pueden retrasar el TFM.',
    textClass: 'text-rose-800',
    icon: OctagonAlert,
  },
};

export function RiskIndicator({ level, compact = false }: RiskIndicatorProps) {
  const cfg = RISK_CONFIG[level];
  const Icon = cfg.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${cfg.textClass}`}
      title={`${cfg.label}: ${cfg.description}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{compact ? cfg.shortLabel : cfg.label}</span>
    </span>
  );
}
